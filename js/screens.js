// screens.js — 건물 벽에서 영상이 나오는 큰 화면. 작은 캔버스 하나에 채널 네 개를 1초에 열 번 그리고, 모든 화면이 그 그림을 나눠 쓴다.
import * as T from '../lib/three.module.js';
import { reducedMotion } from './effects.js';
const W=96,H=144,N=4,CY='#26e2ff',PK='#ff3d96',YE='#fade34',WH='#e8f6ff';
const text=(c,s,x,y,size,color)=>{c.font=`900 ${size}px "Malgun Gothic",sans-serif`;c.fillStyle=color;c.fillText(s,x,y);};
const CHANNELS=[
  // 말하는 안드로이드
  (c,t)=>{
    c.fillStyle='#1a0838';c.fillRect(0,0,W,H);for(let i=0;i<9;i++){c.fillStyle=i%2?'#3a1064':'#5a1478';c.fillRect(0,(i*18+t*9)%162-18,W,7);}
    const bob=Math.round(Math.sin(t*1.6)*2);c.fillStyle='#10142e';c.fillRect(20,98+bob,56,30);c.fillStyle='#c9d6f4';c.fillRect(28,34+bob,40,58);c.fillRect(24,44+bob,48,34);c.fillStyle='#8ea2cc';c.fillRect(28,84+bob,40,8);c.fillRect(38,92+bob,20,10);
    c.fillStyle=PK;c.fillRect(22,24+bob,52,14);c.fillRect(18,32+bob,10,44);c.fillRect(68,32+bob,10,44);
    c.fillStyle='#070817';c.fillRect(26,48+bob,44,14);const look=Math.round(Math.sin(t*.7)*5),blink=t%4<.15;c.fillStyle=CY;if(!blink){c.fillRect(34+look,51+bob,8,7);c.fillRect(54+look,51+bob,8,7);}else c.fillRect(32,55+bob,32,1);
    const talk=2+Math.round(Math.abs(Math.sin(t*9)*Math.sin(t*2.3))*6);c.fillStyle='#070817';c.fillRect(40,72+bob,16,talk);text(c,'새 몸을 고르세요',48,136,11,WH);
  },
  // 어두운 물속을 헤엄치는 홀로그램 잉어
  (c,t)=>{
    c.fillStyle='#04183a';c.fillRect(0,0,W,H);c.fillStyle='#0b3a66';for(let i=0;i<16;i++)c.fillRect((i*37+Math.sin(t+i)*6)%W,(i*29-t*12+1600)%H,10,2);
    for(const [ox,oy,s,col]of[[0,46,1,PK],[60,96,.7,YE]])for(let i=0;i<16;i++){const x=((t*16*s+ox)%(W+60))-20-i*3*s,y=oy+Math.sin(t*4-i*.42)*7*s,h=(i<3?5+i*3:14-i*.8)*s;c.fillStyle=i%5===2?WH:col;c.fillRect(x,y-h/2,4*s,h);if(i===6){c.fillRect(x,y-h/2-6*s,5*s,6*s);c.fillRect(x-3,y+h/2,5*s,5*s);}if(i>13)c.fillRect(x-4*s,y-8*s,4*s,16*s);if(!i){c.fillStyle='#070817';c.fillRect(x,y-2,2,2);}}
    text(c,'꿈을 저장합니다',48,136,11,CY);
  },
  // 고리 달린 행성과 우주선
  (c,t)=>{
    c.fillStyle='#070720';c.fillRect(0,0,W,H);for(let i=0;i<30;i++){c.fillStyle=(i+Math.floor(t*2))%5?'#5a6cb0':WH;c.fillRect((i*53)%W,(i*31)%118,1,1);}
    const cx=48,cy=62,r=27;for(let y=-r;y<=r;y+=3){const w=Math.sqrt(r*r-y*y),k=Math.floor((y+r)/6+t*.6)%4;c.fillStyle=['#ff7a3c','#ff3d96','#c02a8a','#ffb056'][k];c.fillRect(cx-w,cy+y,w*2,3);c.fillStyle='#07072088';c.fillRect(cx+w*.25,cy+y,w*.75,3);}
    c.fillStyle=CY;for(let i=0;i<44;i++){const a=i/44*Math.PI*2+t*.3,x=Math.cos(a)*43,y=Math.sin(a)*9;if(y<0&&Math.abs(x)<r)continue;c.fillRect(cx+x,cy+y+x*.18,3,2);}
    const k=(t*.16)%1;c.fillStyle=WH;c.fillRect(8+k*84,108-k*84,5,3);c.fillStyle=YE;c.fillRect(2+k*84,111-k*84,6,2);text(c,'화성행 곧 출발',48,136,12,YE);
  },
  // 사람을 살피는 눈
  (c,t)=>{
    c.fillStyle='#200418';c.fillRect(0,0,W,H);const open=t%5<.2?.12:1,lx=Math.sin(t*.9)*13,ly=Math.sin(t*.6)*4;
    for(let x=-40;x<=40;x+=2){const h=25*Math.sqrt(1-(x/42)**2)*open;c.fillStyle='#f4dcec';c.fillRect(48+x,62-h,2,h*2);const d=Math.abs(x-lx);if(d<17){const q=Math.min(h,Math.sqrt(289-d*d));c.fillStyle=PK;c.fillRect(48+x,62+ly-q,2,q*2);}if(d<8){const q=Math.min(h,Math.sqrt(64-d*d));c.fillStyle='#070817';c.fillRect(48+x,62+ly-q,2,q*2);}c.fillStyle=PK;c.fillRect(48+x,60-h,2,3);c.fillRect(48+x,62+h,2,2);}
    c.fillStyle=CY;const s=(t*30)%104;c.fillRect(6,12+s,84,2);for(let i=0;i<8;i++)c.fillRect(8+i*10,18,2+((i*7+Math.floor(t*6))%7),3);text(c,'기억 삽니다',48,136,14,WH);
  },
];
// 빛나는 화면은 안개 색으로 물들지 않고 멀어질수록 투명해진다.
export function fadeAway(material){
  material.transparent=true;material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>','#ifdef USE_FOG\ngl_FragColor.a*=1.0-smoothstep(fogNear,fogFar*.92,vFogDepth);if(gl_FragColor.a<.04)discard;\n#endif');};
  material.customProgramCacheKey=()=>'nd-fade-away';return material;
}
// 움직임을 줄여 달라고 한 컴퓨터에서는 천천히 움직이고 신호가 튀지 않는다.
let calm=false;
let shared=null;
function board(){
  if(shared)return shared;calm=reducedMotion();const cv=document.createElement('canvas');cv.width=W*N;cv.height=H;const c=cv.getContext('2d');c.textAlign='center';
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false;
  shared={c,map,at:-1,material:fadeAway(new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}))};paint(0);return shared;
}
function paint(t){
  const {c,map}=shared;for(let i=0;i<N;i++){c.save();c.translate(i*W,0);c.beginPath();c.rect(0,0,W,H);c.clip();CHANNELS[i](c,t+i*3.7);
    c.fillStyle='#07081738';for(let y=0;y<H;y+=3)c.fillRect(0,y,W,1);c.strokeStyle=[PK,CY,YE,PK][i];c.lineWidth=4;c.strokeRect(1,1,W-2,H-2);c.restore();
    // 가끔 신호가 튀어 한 줄이 옆으로 밀린다
    if(!calm&&(t+i*1.9)%6<.18){const y=30+(i*23)%60;c.drawImage(c.canvas,i*W+4,y,W-14,8,i*W+10,y,W-14,8);}}
  map.needsUpdate=true;
}
export function updateScreens(time){if(!shared)return;const k=Math.floor(time*(calm?4:10));if(k===shared.at)return;shared.at=k;paint(calm?k/8:k/10);}
// spots: {x,y,z,f:[바깥 방향],w:반 너비,h:반 높이,channel}. 한 구역의 화면을 도형 하나로 합친다.
export function screenMesh(spots){
  const p=[],uv=[];for(const {x,y,z,f:[fx,fz],w,h,channel}of spots){const u=(channel%N)/N,v=1/N,q=(a,b)=>[x+fz*a*w,y+b*h,z-fx*a*w],A=q(-1,-1),B=q(1,-1),C=q(1,1),D=q(-1,1);p.push(...A,...B,...C,...A,...C,...D);uv.push(u,0,u+v,0,u+v,1,u,0,u+v,1,u,1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();return new T.Mesh(g,board().material);
}
