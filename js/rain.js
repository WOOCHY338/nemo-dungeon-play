// rain.js — 카메라 둘레에 내리는 비. 빗줄기 하나하나의 자리는 셰이더가 시각으로 계산하고, 둘레 상자를 벗어나면 반대쪽에서 다시 나온다. 그리기 한 번이다.
// 오다 그치다 한다. 지붕 밑에 서면 눈앞의 비는 걷히고 소리만 작게 남는다.
// 달리면 빗줄기가 카메라에게 보이는 대로 앞에서 비스듬히 날아들고, 상자도 달리는 쪽으로 옮겨 가서 빗속을 뚫고 나가지 않는다.
import { isSolid } from './blocks.js';
import * as T from '../lib/three.module.js';
import { reducedMotion } from './effects.js';
import { HANDHELD } from './device.js';
const MANY=HANDHELD?1000:1500,smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
// 시각(초)마다의 비의 세기 0~1. 7분쯤을 한 바퀴로 절반 남짓 내린다
export const rainAt=t=>smooth(-.15,.45,Math.sin(t*.0151+.55)+.25*Math.sin(t*.041));
const _v=new T.Vector3();
export class Rain{
  constructor(scene){
    const g=new T.InstancedBufferGeometry(),spot=new Float32Array(MANY*4);for(let i=0;i<spot.length;i++)spot[i]=Math.random();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aSpot',new T.InstancedBufferAttribute(spot,4));g.instanceCount=0;
    this.uniforms={uTime:{value:0},uEye:{value:new T.Vector3()},uMid:{value:new T.Vector3()},uGo:{value:new T.Vector3()},uAlpha:{value:0}};this.time=0;this.amount=0;this.open=1;this.look=0;this.under=0;this.last=null;this.go=new T.Vector3();
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,toneMapped:false,
      vertexShader:`attribute vec4 aSpot;uniform float uTime;uniform vec3 uEye,uMid,uGo;varying float vK,vTint,vY;const vec3 BOX=vec3(30.0,20.0,30.0);
void main(){vec3 drift=vec3(2.6,-17.0-aSpot.w*7.0,1.2),p=mod(aSpot.xyz*BOX+drift*uTime-uMid,BOX)-BOX*.5,edge=abs(p)/(BOX*.5);p+=uMid;
vec3 seen=drift-uGo;float fast=length(seen);seen/=fast;vec3 tail=p-seen*position.y*(.5+.5*aSpot.w)*clamp(fast/21.0,1.0,2.4);float d=distance(p,uEye);
vec3 side=cross(seen,tail-uEye);p=tail+side/(length(side)+.0001)*position.x*(.008+d*.0015);
vY=position.y;vK=smoothstep(1.0,3.0,d)*(1.0-smoothstep(.72,1.0,max(edge.x,max(edge.y,edge.z))));vTint=aSpot.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`,
      fragmentShader:`uniform float uAlpha;varying float vK,vTint,vY;void main(){gl_FragColor=vec4(mix(vec3(.45,.75,1.0),vec3(1.0,.5,.85),step(.72,vTint)),vK*vY*(1.0-vY)*4.0*uAlpha);}`}));
    this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;this.mesh.renderOrder=900;this.mesh.visible=false;scene.add(this.mesh);
  }
  // slim: 느린 기기에서 1보다 작다
  update(dt,camera,gfx,world,slim=1){
    const at=camera.position,go=this.go;
    // 카메라의 빠르기. 순간이동은 셈하지 않는다.
    if(this.last&&dt>0){_v.subVectors(at,this.last).divideScalar(dt);if(_v.length()<90)go.lerp(_v,1-Math.exp(-dt*9));else go.set(0,0,0);}(this.last??=new T.Vector3()).copy(at);const speed=go.length();
    // 머리 위 열두 칸 안에 지붕이 있으면 비를 걷는다. 달리며 다리나 간판 밑을 스칠 때는 그대로 둔다.
    if((this.look-=dt)<=0){this.look=.2;const x=Math.floor(at.x),y=Math.floor(at.y),z=Math.floor(at.z);this.roof=false;for(let h=1;h<13&&!this.roof;h++)this.roof=isSolid(world.getBlock(x,y+h,z));}
    this.under=this.roof?this.under+dt:0;this.time+=dt;const on=!gfx.indoor,fall=on?rainAt(this.time):0;this.amount=fall;this.open+=((this.under>.3+Math.min(2.5,speed*.12)?0:1)-this.open)*Math.min(1,dt*4);gfx.uniforms.uNwRain.value=fall;
    const k=fall*this.open*(reducedMotion()?.35:1);this.mesh.visible=k>.02;if(!this.mesh.visible)return;
    const u=this.uniforms,e=camera.matrixWorld.elements;u.uTime.value=this.time%600;u.uEye.value.copy(at);u.uGo.value.copy(go);u.uMid.value.set(at.x-e[8]*8+go.x*.1,at.y-e[9]*5,at.z-e[10]*8+go.z*.1);u.uAlpha.value=.6*k;this.mesh.geometry.instanceCount=Math.ceil(MANY*(gfx.quality==='high'?1:.6)*(.4+.6*fall)*slim);
  }
}
