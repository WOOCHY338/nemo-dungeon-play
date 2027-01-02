// glow-map.js — 네온 빛 지도. 간판, 가게, 가로등에서 나온 빛을 위에서 내려다본 작은 그림 한 장에 모아 둔다.
// 빛을 받는 재질(lighting.js의 nwGlowAt)은 이 그림을 한 번만 읽으므로 빛이 수천 개여도 무겁지 않다.
// 빨강·초록·파랑은 빛의 색(제곱근으로 적는다), 알파는 그 자리를 비추는 빛의 평균 높이다.
import * as T from '../lib/three.module.js';
export const CELL=1.5,EDGE=6,SIDE=64,SPREAD=128,TOP=128; // 한 칸의 크기(m), 구역 그림의 여분, 구역 그림과 전체 그림의 크기, 알파 1의 높이
const MOST=3,lum=(r,g,b)=>r*.3+g*.5+b*.2;
// 한 구역의 빛(lamps: [x,y,z,r,g,b] 줄줄이)을 그림으로 굽는다. 일꾼에서도 돈다.
export function bakeGlow(lamps,x0,z0){
  if(!lamps.length)return null;const sum=new Float32Array(SIDE*SIDE*4),out=new Uint8Array(SIDE*SIDE*4);
  for(let n=0;n<lamps.length;n+=6){const u=(lamps[n]-x0)/CELL+EDGE-.5,v=(lamps[n+2]-z0)/CELL+EDGE-.5,l=lum(lamps[n+3],lamps[n+4],lamps[n+5]),R=EDGE;
    for(let j=Math.max(0,Math.ceil(v-R));j<=Math.min(SIDE-1,v+R);j++)for(let i=Math.max(0,Math.ceil(u-R));i<=Math.min(SIDE-1,u+R);i++){const d=((i-u)**2+(j-v)**2)/(R*R);if(d>=1)continue;const w=(1-d)**2/(1+d*7),at=(j*SIDE+i)*4;sum[at]+=lamps[n+3]*w;sum[at+1]+=lamps[n+4]*w;sum[at+2]+=lamps[n+5]*w;sum[at+3]+=l*w*lamps[n+1];}}
  for(let i=0;i<sum.length;i+=4){const l=lum(sum[i],sum[i+1],sum[i+2]);for(let k=0;k<3;k++)out[i+k]=Math.round(Math.sqrt(Math.min(1,sum[i+k]/MOST))*255);out[i+3]=l>1e-5?Math.max(1,Math.min(255,Math.round(sum[i+3]/l/TOP*255))):0;}
  return out;
}
const BACK=Float32Array.from({length:256},(_,i)=>(i/255)**2);
export class GlowMap{
  constructor(){this.sum=new Float32Array(SPREAD*SPREAD*4);this.data=new Uint8Array(SPREAD*SPREAD*4);this.texture=new T.DataTexture(this.data,SPREAD,SPREAD,T.RGBAFormat);this.texture.minFilter=this.texture.magFilter=T.LinearFilter;this.at=new T.Vector3(0,0,0);this.key='';this.fresh=false;}
  // 둘레 구역의 그림을 더해 한 장으로 만든다. 열두 칸쯤 움직였거나 구역이 새로 생겼을 때만 다시 한다.
  update(eye,tiles,tile){
    const step=CELL*8,x=(Math.round(eye.x/step)-SPREAD/16)*step,z=(Math.round(eye.z/step)-SPREAD/16)*step,key=x+','+z;if(key===this.key&&!this.fresh)return;this.key=key;this.fresh=false;
    const {sum,data}=this;sum.fill(0);let any=false;
    for(const [k,t]of tiles){if(!t?.glow)continue;const [i,j]=k.split(',').map(Number),u=Math.round((i*tile-x)/CELL)-EDGE,v=Math.round((j*tile-z)/CELL)-EDGE;if(u>=SPREAD||v>=SPREAD||u<=-SIDE||v<=-SIDE)continue;any=true;
      for(let b=Math.max(0,-v);b<Math.min(SIDE,SPREAD-v);b++)for(let a=Math.max(0,-u);a<Math.min(SIDE,SPREAD-u);a++){const s=(b*SIDE+a)*4,g=t.glow;if(!g[s+3])continue;const d=((b+v)*SPREAD+a+u)*4,r=BACK[g[s]],e=BACK[g[s+1]],c=BACK[g[s+2]];sum[d]+=r;sum[d+1]+=e;sum[d+2]+=c;sum[d+3]+=lum(r,e,c)*g[s+3];}}
    for(let i=0;i<sum.length;i+=4){const l=lum(sum[i],sum[i+1],sum[i+2]);for(let k=0;k<3;k++)data[i+k]=Math.sqrt(Math.min(1,sum[i+k]))*255;data[i+3]=l>1e-6?sum[i+3]/l:134;}
    this.at.set(x,z,any?1:0);this.texture.needsUpdate=true;
  }
}
export const GLOW_GLSL=/* glsl */`
uniform sampler2D uNwGlow;
uniform vec3 uNwGlowAt;
// 둘레 간판과 등에서 온 빛. 면이 보는 쪽으로 조금 나간 자리를 읽어서 간판을 마주 본 면이 더 밝다.
vec3 nwGlowAt( vec3 p, vec3 n ) {
	if ( uNwGlowAt.z <= 0.0 ) return vec3( 0.0 );
	vec2 u = ( p.xz + n.xz * 2.2 - uNwGlowAt.xy ) / ${(SPREAD*CELL).toFixed(1)}, e = abs( u - 0.5 ); float side = max( e.x, e.y );
	if ( side >= 0.5 ) return vec3( 0.0 );
	vec4 g = texture2D( uNwGlow, u ); float h = ( p.y - g.a * ${TOP.toFixed(1)} ) / 5.0;
	return g.rgb * g.rgb * ( ${MOST.toFixed(1)} * uNwGlowAt.z * ( 0.8 + 0.2 * n.y ) * ( 1.0 - smoothstep( 0.4, 0.5, side ) ) / ( 1.0 + h * h ) );
}
`;
