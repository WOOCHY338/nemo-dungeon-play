// screens.js — 건물 벽에서 영상이 나오는 큰 화면. 작은 캔버스 하나에 광고 네 편을 1초에 열 번 그리고, 모든 화면이 그 그림을 나눠 쓴다.
import * as T from '../lib/three.module.js';
import { reducedMotion } from './effects.js';
const W=96,H=144,N=4,FINE=2,CY='#26e2ff',PK='#ff3d96',YE='#fade34',WH='#e8f6ff';
const text=(c,s,x,y,size,color)=>{c.font=`900 ${size}px "Malgun Gothic",sans-serif`;c.fillStyle=color;c.fillText(s,x,y);};
// 광고 넷의 그림(assets/entry/ads.webp, tools/illustrate.mjs로 그린 일러스트). 일꾼에서도 읽을 수 있게 비트맵으로 받는다.
const AW=240,AH=360;let art=null,asked=false;
const ask=()=>{if(asked)return;asked=true;fetch(new URL('../assets/entry/ads.webp',import.meta.url)).then(r=>r.ok?r.blob():Promise.reject()).then(b=>createImageBitmap(b)).then(i=>{art=i;if(shared)shared.at=-1;}).catch(()=>{asked=false;});};
// [큰 글, 작은 글, 색, 둘째 색]
const ADS=[['새 몸을 고르세요','의체 수리점',CY,PK],['밤을 앞질러라','제트 모터스',PK,CY],['하늘을 달린다','제트 모터스 GT',YE,PK],['기억 삽니다','지금 바로 현금',CY,YE]];
function advert(c,i,t){
  const [big,small,color,other]=ADS[i],k=1.07+.05*Math.sin(t*.35),w=AW/k,h=AH/k,x=(AW-w)*(.5+.5*Math.sin(t*.23)),y=(AH-h)*(.5+.4*Math.cos(t*.19));
  if(art)c.drawImage(art,i*AW+x,y,w,h,0,0,W,H);else{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#101a3a');g.addColorStop(1,'#3a1040');c.fillStyle=g;c.fillRect(0,0,W,H);}
  // 비스듬한 빛이 가끔 훑고 지나간다
  const s=(t*.22%1)*260-80,g=c.createLinearGradient(s,0,s+34,16);g.addColorStop(0,'#ffffff00');g.addColorStop(.5,'#ffffff30');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,W,H);
  const d=c.createLinearGradient(0,92,0,H);d.addColorStop(0,'#05060f00');d.addColorStop(.45,'#05060fcc');d.addColorStop(1,'#05060ff2');c.fillStyle=d;c.fillRect(0,92,W,H-92);
  c.fillStyle=color;c.fillRect(8,112,2,22);c.textAlign='left';text(c,big,14,122,10.5,WH);text(c,small,14,133,7.5,color);c.textAlign='center';c.fillStyle=other;c.fillRect(8,8,Math.round(14+10*Math.sin(t*2)),1.5);if(Math.floor(t*1.5)%3)c.fillRect(W-14,8,6,6);
}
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
  ask();
  for(let i=0;i<N;i++){c.save();c.translate(i*W,0);c.beginPath();c.rect(0,0,W,H);c.clip();advert(c,i,t+i*3.7);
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
