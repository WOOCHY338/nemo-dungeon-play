// screens.js — 건물 벽에서 영상이 나오는 큰 화면. 작은 캔버스 하나에 채널 네 개를 1초에 열 번 그리고, 모든 화면이 그 그림을 나눠 쓴다.
import * as T from '../lib/three.module.js';
import { reducedMotion } from './effects.js';
const W=96,H=144,N=4,FINE=2,CY='#26e2ff',PK='#ff3d96',YE='#fade34',WH='#e8f6ff';
const text=(c,s,x,y,size,color)=>{c.font=`900 ${size}px "Malgun Gothic",sans-serif`;c.fillStyle=color;c.fillText(s,x,y);};
const path=(c,f,fill,stroke='',w=2)=>{c.beginPath();f(c);if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.lineJoin=c.lineCap='round';c.stroke();}if(fill){c.fillStyle=fill;c.fill();}},disc=(c,x,y,rx,ry,fill,stroke,w)=>path(c,()=>c.ellipse(x,y,rx,ry,0,0,7),fill,stroke,w),INK='#12061e';
const CHANNELS=[
  // 말하는 가수: 큰 눈과 분홍 단발
  (c,t)=>{
    c.fillStyle='#ffdc1c';c.fillRect(0,0,W,H);for(let i=0;i<9;i++)path(c,()=>{const a=i/9*6.283+t*.12;c.moveTo(48,64);c.lineTo(48+Math.cos(a)*150,64+Math.sin(a)*150);c.lineTo(48+Math.cos(a+.35)*150,64+Math.sin(a+.35)*150);},'#ffb020');
    const b=Math.sin(t*1.6)*1.6,look=Math.sin(t*.7)*2.4,blink=t%4<.15;c.save();c.translate(0,b);path(c,()=>{c.moveTo(16,128);c.quadraticCurveTo(20,100,48,98);c.quadraticCurveTo(76,100,80,128);},'#1b1c3a',INK,5);path(c,()=>{c.moveTo(41,84);c.lineTo(41,102);c.lineTo(55,102);c.lineTo(55,84);},'#f0b48e');
    path(c,()=>{c.moveTo(14,86);c.quadraticCurveTo(6,18,48,14);c.quadraticCurveTo(90,18,82,86);c.lineTo(70,92);c.lineTo(26,92);},'#d81a72',INK,5);path(c,()=>{c.moveTo(24,46);c.quadraticCurveTo(24,80,48,93);c.quadraticCurveTo(72,80,72,46);},'#ffdcc2',INK,2);
    path(c,()=>{c.moveTo(14,60);c.quadraticCurveTo(12,18,48,14);c.quadraticCurveTo(84,18,82,60);c.lineTo(72,52);c.lineTo(66,57);c.lineTo(58,46);c.lineTo(47,56);c.lineTo(38,45);c.lineTo(28,56);c.lineTo(24,51);},PK,INK,2);path(c,()=>{c.moveTo(28,30);c.quadraticCurveTo(44,20,64,26);c.quadraticCurveTo(46,25,30,37);},'#ffb0d4');
    for(const m of[-1,1]){const x=48+m*12;if(blink)path(c,()=>{c.moveTo(x-7,66);c.quadraticCurveTo(x,70,x+7,66);},'',INK,2.4);else{disc(c,x,65,7,8.4,WH);disc(c,x+look,66,5,7.4,'#128ac0');disc(c,x+look,67,2.4,4,INK);disc(c,x+look-2,62.5,2,2.4,WH);path(c,()=>{c.moveTo(x-m*7,62);c.quadraticCurveTo(x,54,x+m*9,60);},'',INK,2.8);}}
    const talk=1+Math.abs(Math.sin(t*9)*Math.sin(t*2.3))*5;disc(c,48,81,5,talk,'#8a1436',INK,1.4);path(c,()=>{c.moveTo(30,72);c.lineTo(27,82);c.lineTo(33,86);},'',CY,1.6);c.restore();c.fillStyle='#12061e';c.fillRect(0,120,W,24);text(c,'새 몸을 고르세요',48,136,11,YE);
  },
  // 어두운 물속을 헤엄치는 홀로그램 잉어
  (c,t)=>{
    const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a4a8a');g.addColorStop(1,'#05123a');c.fillStyle=g;c.fillRect(0,0,W,H);for(let i=0;i<14;i++)disc(c,(i*37+Math.sin(t+i)*6)%W,(i*29-t*12+1600)%H,1+i%3,1+i%3,'','#3a9ad8',.8);
    for(const [ox,oy,s,col,low]of[[0,42,1,PK,'#a81460'],[60,92,.75,YE,'#e07a1c']]){const x=((t*14*s+ox)%(W+80))-30,mid=[];for(let i=0;i<=12;i++)mid.push([x-i*4*s,oy+Math.sin(t*4-i*.42)*(2+i*.5)*s]);const r=i=>[3,8,10,10.5,10,9,8,6.8,5.4,4,3,2.2,1.8][i]*s,[tx,ty]=mid[12],flap=Math.sin(t*4-5)*5*s;
      path(c,()=>{c.moveTo(tx+3*s,ty);c.quadraticCurveTo(tx-8*s,ty-14*s+flap,tx-16*s,ty-12*s+flap);c.quadraticCurveTo(tx-9*s,ty,tx-16*s,ty+12*s+flap);c.quadraticCurveTo(tx-7*s,ty+10*s,tx+3*s,ty);},low,INK,3);path(c,()=>{const [a,b]=mid[3];c.moveTo(a+6*s,b-8*s);c.quadraticCurveTo(a-4*s,b-22*s,a-16*s,b-15*s);c.lineTo(a-9*s,b-6*s);},low,INK,3);
      path(c,()=>{mid.forEach(([a,b],i)=>i?c.lineTo(a,b-r(i)):c.moveTo(a,b-r(i)));[...mid].reverse().forEach(([a,b],i)=>c.lineTo(a,b+r(12-i)));c.closePath();},col,INK,3);path(c,()=>{const [a,b]=mid[4];c.ellipse(a,b-3*s,7*s,5*s,0,0,7);},WH);path(c,()=>{const [a,b]=mid[3];c.moveTo(a,b+4*s);c.quadraticCurveTo(a-6*s,b+18*s,a-14*s,b+15*s+flap*.4);c.lineTo(a-7*s,b+4*s);},low,INK,2);disc(c,mid[1][0]+1,mid[1][1]-2*s,2.6*s,2.6*s,WH);disc(c,mid[1][0]+1.6,mid[1][1]-2*s,1.4*s,1.4*s,INK);}
    text(c,'꿈을 저장합니다',48,136,11,CY);
  },
  // 고리 달린 행성과 우주선
  (c,t)=>{
    const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a0626');g.addColorStop(1,'#4a1470');c.fillStyle=g;c.fillRect(0,0,W,H);for(let i=0;i<30;i++)disc(c,(i*53)%W,(i*31)%118,(i+Math.floor(t*2))%5?.6:1.1,(i+Math.floor(t*2))%5?.6:1.1,WH);
    const ring=(a,b)=>{c.save();c.translate(48,62);c.rotate(-.24);for(const [r,w,q]of[[42,5.5,INK],[42,3.4,CY],[36,1.6,'#8cf4ff']]){c.beginPath();c.ellipse(0,0,r,r*.24,0,a,b);c.strokeStyle=q;c.lineWidth=w;c.stroke();}c.restore();};ring(Math.PI,Math.PI*2);
    c.save();disc(c,48,62,27,27,'#ff7a3c',INK,4);c.clip();for(let i=0;i<4;i++)path(c,()=>{const y=40+i*13+Math.sin(t*.5+i)*2;c.moveTo(18,y);c.quadraticCurveTo(48,y+9,78,y-2);c.lineTo(78,y+4);c.quadraticCurveTo(48,y+16,18,y+6);},[PK,'#ffb056','#d02a7a',YE][i]);path(c,()=>{c.arc(48,62,28,0,7);c.arc(38,54,29,0,7,true);},'#5a1266aa');disc(c,38,48,5,3.4,'#ffe6c0');c.restore();ring(0,Math.PI);
    const k=(t*.14)%1;c.save();c.translate(4+k*90,112-k*92);c.rotate(-.8);path(c,()=>{c.moveTo(-4,-1.6);c.lineTo(-13-Math.sin(t*30)*3,0);c.lineTo(-4,1.6);},YE);path(c,()=>{c.moveTo(9,0);c.quadraticCurveTo(3,-5,-5,-4);c.lineTo(-5,4);c.quadraticCurveTo(3,5,9,0);},WH,INK,2);disc(c,2,0,1.6,1.6,CY);c.restore();text(c,'화성행 곧 출발',48,136,12,YE);
  },
  // 사람을 살피는 눈
  (c,t)=>{
    c.fillStyle='#3a0626';c.fillRect(0,0,W,H);for(let i=0;i<6;i++)disc(c,48,62,96-i*14+(t*6)%14,96-i*14+(t*6)%14,i%2?'#5a0a3c':'#3a0626');const open=t%5<.2?.1:1,lx=Math.sin(t*.9)*12,ly=Math.sin(t*.6)*4,lid=()=>{c.moveTo(6,64);c.quadraticCurveTo(44,64-52*open,90,58);c.quadraticCurveTo(54,62+46*open,6,64);};
    path(c,lid,'#fff4fa',INK,7);c.save();c.beginPath();lid();c.clip();disc(c,48+lx,61+ly,19,20,'#8a0a4a');disc(c,48+lx,63+ly,17,17,PK);disc(c,48+lx,69+ly,11,9,'#ffb0d4');disc(c,48+lx,61+ly,7.5,10,INK);disc(c,42+lx,53+ly,5,6,WH);disc(c,56+lx,69+ly,2.4,2.4,WH);path(c,()=>{c.moveTo(0,20);c.lineTo(96,20);c.lineTo(96,62-20*open);c.quadraticCurveTo(44,72-52*open,0,70);},'#5a0a3c66');c.restore();path(c,()=>{c.moveTo(6,64);c.quadraticCurveTo(44,64-54*open,92,57);},'',INK,6);for(let i=0;i<4;i++)path(c,()=>{c.moveTo(56+i*9,38+i*4+(1-open)*20);c.lineTo(62+i*11,29+i*5+(1-open)*20);},'',INK,3.4);
    const s=(t*30)%104;c.fillStyle='#26e2ffcc';c.fillRect(4,10+s,88,1.6);text(c,'기억 삽니다',48,136,14,WH);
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
  if(shared)return shared;calm=reducedMotion();const cv=document.createElement('canvas');cv.width=W*N*FINE;cv.height=H*FINE;const c=cv.getContext('2d');c.scale(FINE,FINE);c.textAlign='center';
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.magFilter=map.minFilter=T.LinearFilter;map.generateMipmaps=false;
  shared={c,map,at:-1,material:fadeAway(new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}))};paint(0);return shared;
}
// 그림 그리기는 일꾼(build-worker.js)에게 맡길 수 있다. away(t)가 true면 맡은 것이고, 다 그리면 showScreens로 돌려받는다.
let away=null;export const screenSize=[W*N*FINE,H*FINE,FINE];
export function paintAway(f){away=f;}
export function showScreens(image){if(!shared){image.close();return;}const old=shared.map.image;shared.map.image=image;shared.map.flipY=false;shared.map.needsUpdate=true;old?.close?.();}
function paint(t){if(away?.(t,calm))return;const {c,map}=shared;if(map.image!==c.canvas){map.image.close?.();map.image=c.canvas;map.flipY=true;}paintScreens(c,t,calm);map.needsUpdate=true;}
export function paintScreens(c,t,calm){
  for(let i=0;i<N;i++){c.save();c.translate(i*W,0);c.beginPath();c.rect(0,0,W,H);c.clip();CHANNELS[i](c,t+i*3.7);
    c.fillStyle='#07081720';for(let y=0;y<H;y+=3)c.fillRect(0,y,W,1);c.strokeStyle=[PK,CY,YE,PK][i];c.lineWidth=4;c.strokeRect(1,1,W-2,H-2);c.restore();
    // 가끔 신호가 튀어 한 줄이 옆으로 밀린다
    if(!calm&&(t+i*1.9)%6<.18){const y=30+(i*23)%60;c.drawImage(c.canvas,(i*W+4)*FINE,y*FINE,(W-14)*FINE,8*FINE,i*W+10,y,W-14,8);}}
}
// 화면에 전광판이 하나도 없으면 새로 그리지 않는다.
export function updateScreens(time){if(!shared||!shared.seen)return;const k=Math.floor(time*(calm?4:10));if(k===shared.at)return;shared.at=k;shared.seen=false;paint(calm?k/8:k/10);}
// spots: {x,y,z,f:[바깥 방향],w:반 너비,h:반 높이,channel}. 한 구역의 화면을 도형 하나로 합친다.
export function screenMesh(spots){
  const p=[],uv=[];for(const {x,y,z,f:[fx,fz],w,h,channel}of spots){const u=(channel%N)/N,v=1/N,q=(a,b)=>[x+fz*a*w,y+b*h,z-fx*a*w],A=q(-1,-1),B=q(1,-1),C=q(1,1),D=q(-1,1);p.push(...A,...B,...C,...A,...C,...D);uv.push(u,0,u+v,0,u+v,1,u,0,u+v,1,u,1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();const mesh=new T.Mesh(g,board().material);mesh.onBeforeRender=()=>{shared.seen=true;};return mesh;
}
