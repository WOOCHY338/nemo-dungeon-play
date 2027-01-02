// sea-bridge.js — 해협 대교에 딸린 구조물: 주탑 다섯, 빛나는 케이블, 물속에 선 다릿발, 등불, 어귀의 문.
// 동쪽(빈센트 아일랜드)은 네온 주탑, 서쪽(코리아 아일랜드)은 붉은 기둥에 기와를 얹은 주탑이고, 가운데에는 커다란 네온 고리가 걸린다.
// 노면과 난간은 shared/highway.js의 길에서 나온다. 막히는 칸은 지형(game-worldgen.js)이, 겉모습은 buildings.js가 같은 목록을 읽는다.
import { SEA_BRIDGE as WAY } from '../shared/highway.js';
import { alongWay } from '../shared/ways.js';
import { NEONS } from './building-shapes.js';
import { giwa } from './korea-shapes.js';
const [CY,PK,YE]=NEONS,DARK=0x1b1d28,STEEL=0x5c6278,BODY=0x39406e,RED=0x9a2c2e,JADE=0x2aa08a,GOLD=0xffcf5a,PALE=0xdcdff6,half=WAY.half,LEG=half+2.2;
export const SEA_SPAN=[128,925]; // 바다 위 구간. 여기에는 보통 기둥을 세우지 않는다
const pose=s=>{const p=alongWay(WAY,s);return {s,x:p.x,z:p.z,yaw:p.yaw,y:WAY.smooth(s)+1,c:Math.cos(p.yaw),n:-Math.sin(p.yaw)};},off=(p,v)=>[p.x+p.c*v,p.z+p.n*v],face=p=>[Math.sin(p.yaw),Math.cos(p.yaw)];
// 주탑: 동쪽 둘(네온), 가운데(고리), 서쪽 둘(기와)
export const TOWERS=[240,373,506,639,772].map((s,k)=>({...pose(s),k,rise:k===2?46:36,style:k<2?'neon':k>2?'giwa':'ring'}));
// 주탑 사이의 다릿발과 뭍으로 내려가는 쪽의 다릿발
export const PIER_LEGS=[];for(let s=142;s<SEA_SPAN[1];s+=33.25)if(!TOWERS.some(t=>Math.abs(t.s-s)<16))PIER_LEGS.push(pose(s));
export const GATES=[{...pose(98),style:'neon'},{...pose(950),style:'giwa'}];
// 등: 26칸마다 양쪽에 번갈아. 서쪽 반은 청사초롱이다
const LIGHTS=[];for(let s=112,side=1;s<940;s+=26,side=-side)if(!TOWERS.some(t=>Math.abs(t.s-s)<4)&&!GATES.some(t=>Math.abs(t.s-s)<5))LIGHTS.push({...pose(s),side,west:s>506});
export const SEA_BRIDGE_CELLS=new Map();
const fill=(x,z,r,lo,hi)=>{for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++)for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)if(Math.abs(i+.5-x)<=r&&Math.abs(j+.5-z)<=r){const k=i+','+j,l=SEA_BRIDGE_CELLS.get(k),c=[Math.round(lo),Math.round(hi)];if(l)l.push(c);else SEA_BRIDGE_CELLS.set(k,[c]);}};
const bars=t=>t.style==='ring'?[38]:[17,t.rise-4];
for(const t of TOWERS){for(const e of[-1,1])fill(...off(t,e*LEG),1.1,38,t.y+t.rise);for(const h of bars(t))for(let v=-LEG;v<=LEG;v+=.7)fill(...off(t,v),.8,t.y+h-1,t.y+h+1);}
for(const p of PIER_LEGS)for(const e of[-1,1])fill(...off(p,e*(half-1.4)),.95,38,p.y-3);
for(const g of GATES)for(const e of[-1,1])fill(...off(g,e*(half+1.1)),.8,60,g.y+9);
// 케이블: 주탑마다 양쪽으로 아홉 가닥씩
const STAYS=TOWERS.flatMap(t=>[-1,1].flatMap(e=>[-1,1].flatMap(d=>Array.from({length:9},(_,i)=>{const q=pose(t.s+d*(8+i*6.7)),[ax,az]=off(t,e*(LEG-.4)),[bx,bz]=off(q,e*(half+.3));return {a:[ax,t.y+t.rise-4-(8-i)*2.3,az],b:[bx,q.y+.9,bz],x:bx,z:bz,i,e,west:t.k>2||t.k===2&&d>0};}))));
function lantern(b,u,y,v,c){b.box(u,y+.55,v,.05,.5,.05,DARK).tube(u,y+.28,v,.3,.12,GOLD,{sides:8}).tube(u,y,v,.27,.46,c,{sides:8,glow:.95}).tube(u,y-.28,v,.3,.1,GOLD,{sides:8}).box(u,y-.6,v,.06,.5,.06,RED);}
function footing(b,t){for(const e of[-1,1])b.box(e*LEG,-23.4,0,5,5,6.4,STEEL).box(e*LEG,-20.7,0,5.3,.4,6.7,t.style==='giwa'?JADE:CY,{glow:.9});}
function neonTower(b,t){
  const H=t.rise+48,mid=t.rise/2-24;for(const e of[-1,1]){const u=e*LEG;b.box(u,mid,0,2.1,H,2.7,BODY).box(u+e*1.09,t.rise/2,0,.08,t.rise-3,.4,t.k%2?CY:PK,{glow:.95}).box(u-e*1.09,t.rise/2+1,0,.08,t.rise-5,.24,t.k%2?PK:CY,{glow:.95});for(let y=2;y<t.rise;y+=6)b.box(u,y,0,2.28,.3,2.88,STEEL);b.box(u,t.rise+.8,0,2.7,1.6,3.3,DARK).box(u,t.rise+1.8,0,2.3,.4,2.9,YE,{glow:.95}).tube(u,t.rise+6,0,.1,8,STEEL).ball(u,t.rise+10.2,0,.45,0xff2440,1);}
  for(const h of bars(t))b.box(0,h,0,LEG*2,2,1.9,BODY).box(0,h-1.05,0,LEG*2-2,.14,1.4,h===17?PK:CY,{glow:.95});
  b.box(0,-3,0,LEG*2,1.8,2.4,BODY).box(0,22.4,0,9,5.2,.5,DARK).panel(0,22.4,.28,4.2,2.3,PK,CY).panel(0,22.4,-.28,4.2,2.3,CY,YE,Math.PI);
  for(const e of[-1,1])b.beam([e*(LEG-.8),t.rise-14,0],[0,t.rise-5,0],.45,STEEL);
}
function giwaTower(b,t){
  for(const e of[-1,1]){const u=e*LEG;b.lod(b=>b.tube(u,t.rise/2-24,0,1.15,t.rise+48,RED,{sides:14}),b=>b.tube(u,t.rise/2-24,0,1.15,t.rise+48,RED,{sides:6}));for(const [y,h,c]of[[.6,1.2,STEEL],[9,.5,GOLD],[t.rise-7,.9,JADE],[t.rise-5.9,.3,GOLD]])b.tube(u,y,0,1.3,h,c,{sides:12});b.box(u-e*1.2,8,0,.1,12,.3,GOLD,{glow:.9});}
  for(const h of bars(t))b.box(0,h,0,LEG*2+3,1.5,1.5,RED).box(0,h+.95,0,LEG*2+3.4,.4,1.8,JADE).box(0,h-.95,0,LEG*2+2,.16,1,GOLD,{glow:.9});
  for(let i=-5;i<=5;i++)b.box(i*1.5,t.rise-1.9,0,.3,2.2,.5,i%2?JADE:RED); // 홍살
  giwa(b,{y:t.rise+.6,w:LEG+4,d:4.2,rise:3.4,lift:1.5,color:0x2c3a5c,neon:t.k%2?PK:GOLD});giwa(b,{y:19.4,w:LEG+2,d:2.7,rise:1.9,lift:.8,color:0x473a63,neon:CY});
  b.box(0,-3,0,LEG*2,1.8,2.4,BODY);for(let i=-4;i<=4;i++)lantern(b,i*1.6,14.4,.0,i%2?0xff4a5a:0x36a8ff);
}
function ringTower(b,t){
  for(const e of[-1,1]){const u=e*LEG;b.box(u,t.rise/2-24,0,2.4,t.rise+48,3,e<0?BODY:0x6e2430).box(u-e*1.24,t.rise/2,0,.08,t.rise-4,.5,e<0?CY:GOLD,{glow:.95}).box(u+e*1.24,t.rise/2,0,.08,t.rise-4,.5,e<0?PK:0xff4a5a,{glow:.95});for(let y=3;y<t.rise;y+=6)b.box(u,y,0,2.6,.32,3.2,e<0?STEEL:JADE);}
  // 두 섬을 상징하는 고리 둘. 차들이 그 밑으로 지나간다
  const y=20,g=(r,w,c,v)=>{const q=new b.T.TorusGeometry(r,w,6,44);b.geo(q,c,{u:0,y,v,glow:.95});},solid=new b.T.TorusGeometry(10.2,.55,8,44);b.geo(solid,BODY,{u:0,y,v:0});for(const v of[-.62,.62]){g(10.2,.16,CY,v);g(9.2,.12,PK,v);g(11.1,.1,GOLD,v);}
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;b.beam([Math.cos(a)*9.2,y+Math.sin(a)*9.2,0],[Math.cos(a)*11.1,y+Math.sin(a)*11.1,0],.3,STEEL);}
  b.box(0,38,0,LEG*2+2,2,2,BODY).box(0,36.9,0,LEG*2-2,.16,1.4,GOLD,{glow:.95}).box(0,-3,0,LEG*2,1.8,2.8,BODY);giwa(b,{y:t.rise+.8,w:LEG+4.6,d:4.8,rise:4.2,lift:1.9,color:0x39415f,neon:CY});b.ball(0,t.rise+6.8,0,.7,GOLD,.95);
}
function gate(b,g){
  const u=half+1.1,giwaed=g.style==='giwa',low=-8;for(const e of[-1,1])giwaed?b.tube(e*u,(9+low)/2,0,.8,9-low,RED,{sides:12}).tube(e*u,.5,0,1.05,1,STEEL,{sides:12}):b.box(e*u,(9+low)/2,0,1.5,9-low,1.5,BODY).box(e*(u-.79),4.6,0,.08,8,.26,CY,{glow:.95});
  if(giwaed){b.box(0,8.6,0,u*2+2,1,1.1,RED).box(0,9.3,0,u*2+2.4,.4,1.5,JADE);giwa(b,{y:9.9,w:u+2.4,d:2.8,rise:2.2,lift:1.1,color:0x2c3a5c,neon:PK});for(let i=-3;i<=3;i++)lantern(b,i*1.9,6.9,0,i%2?0xff4a5a:0x36a8ff);}
  else b.box(0,9,0,u*2+1.5,1.6,1.6,BODY).box(0,8.14,0,u*2-1.6,.12,.7,PK,{glow:.95}).box(0,9,.84,u*2-1,.16,.06,YE,{glow:.95}).box(0,9,-.84,u*2-1,.16,.06,YE,{glow:.95});
}
// 한 칸(own)에 드는 것을 그린다. b는 buildings.js의 Shell
export function* drawSeaBridge(b,own){
  const put=(p,c=CY)=>b.at(p.x,p.y,p.z,face(p),{r:.5,neon:c,main:DARK});
  for(const t of TOWERS)if(own(t.x,t.z)){yield;put(t);footing(b,t);({neon:neonTower,giwa:giwaTower,ring:ringTower})[t.style](b,t);}
  for(const p of PIER_LEGS)if(own(p.x,p.z)){yield;put(p);for(const e of[-1,1]){const u=e*(half-1.4);b.box(u,-25,0,1.9,44,1.9,BODY).box(u,-24.6,0,3.4,2.6,3.4,STEEL);b.beam([u,-7,0],[e*(half-4.4),-2.6,0],.5,STEEL);}b.box(0,-2.6,0,half*2,1.1,1.9,BODY).box(0,-12,0,half*2-3,.9,1.1,STEEL).box(0,-3.2,0,half*2-4,.1,.5,p.s>506?GOLD:CY,{glow:.9});}
  for(const g of GATES)if(own(g.x,g.z)){yield;put(g);gate(b,g);}
  let n=0;b.at(0,0,0,[0,1],{r:.5,neon:CY,main:DARK});for(const t of STAYS)if(own(t.x,t.z)){b.beam(t.a,t.b,.17,t.i%2?PALE:t.west?t.e>0?GOLD:0xff5a50:t.e>0?CY:PK,t.i%2?0:.95);if(++n%8===0)yield;}
  // 바닥판 아래의 거더와 바다를 비추는 네온 줄
  for(let s=SEA_SPAN[0];s<SEA_SPAN[1];s+=8){const p=pose(s),q=pose(s+8);if(!own(p.x,p.z))continue;b.at(0,0,0,[0,1],{r:.5,neon:CY,main:DARK});for(const e of[-1,1]){const [ax,az]=off(p,e*(half-.9)),[cx,cz]=off(q,e*(half-.9));b.beam([ax,p.y-1.75,az],[cx,q.y-1.75,cz],.95,BODY);const [dx,dz]=off(p,e*(half-.35)),[fx,fz]=off(q,e*(half-.35));b.beam([dx,p.y-2.1,dz],[fx,q.y-2.1,fz],.12,s>506?GOLD:CY,.95);}}
  yield;
  for(const l of LIGHTS)if(own(l.x,l.z)){const [x,z]=off(l,l.side*(half+.55)),o=[-l.c*l.side,-l.n*l.side];b.at(x,l.y+.2,z,o,{r:.5,neon:l.west?PK:CY,main:0x4a5284});if(l.west){b.tube(0,2.6,0,.13,5.2,RED,{sides:7}).beam([0,5,0],[0,5.3,2],.14,RED).box(0,5.3,0,.5,.22,.5,GOLD);lantern(b,0,4.3,1.8,l.side>0?0xff4a5a:0x36a8ff);}else b.lamp(l.side>0?CY:PK);}
}
