// light-bridge.js — 라이트 시티의 스카이웨이와 라이트 대교에 딸린 구조물: 바다 위 주탑과 빛나는 케이블, 거리 위의 문 모양 다릿발, 길을 두르는 네온 테.
// 노면과 난간은 다른 고속도로와 똑같이 shared/highway.js의 길에서 나온다. 막히는 칸은 지형(game-worldgen.js)이, 겉모습은 buildings.js가 같은 목록을 읽는다.
import { LIGHT,LIGHT_PARK,LIGHT_WHEEL,lightGap } from '../shared/light-city.js';
import { BRIDGE } from '../shared/highway.js';
import { roadDistance,alongWay,LAMPS } from '../shared/roads.js';
import { VENUES } from '../shared/light-venues.js';
import { NEONS } from './building-shapes.js';
import { lightBuilt } from './city.js';
const DARK=0x1a1c30,STEEL=0x59608c,PALE=0xdcdff6,[CY,PK,YE]=NEONS,half=BRIDGE.half;
export const SPAN=[276,470]; // 바다 위에 떠 있는 구간. 여기에는 보통 기둥을 세우지 않는다
const pose=s=>{const p=alongWay(BRIDGE,s);return {s,x:p.x,z:p.z,yaw:p.yaw,y:BRIDGE.smooth(s)+1,c:Math.cos(p.yaw),n:-Math.sin(p.yaw)};},off=(p,v)=>[p.x+p.c*v,p.z+p.n*v];
// 주탑 셋. 다리 양옆에 선 두 기둥을 가로보 셋이 잇는다
const LEG=half+2,RISE=44;
export const PYLONS=[304,374,444].map((s,k)=>({...pose(s),k}));
// 거리 위를 지나는 곳의 다릿발. 길과 건물, 가로등을 피해 양옆에 세운다
const clear=(x,z)=>roadDistance(x,z)>6.9&&lightGap(x,z)<-2&&!lightBuilt(x,z,.9)&&!LAMPS.some(l=>Math.hypot(l.x+.5-x,l.z+.5-z)<1.3)&&Math.hypot(x-LIGHT_PARK.x,z-LIGHT_PARK.z)>5&&!VENUES.some(v=>{const [a,b]=v.local(x,z);return Math.abs(a)<2.6&&b>0&&b<v.d+5;});
export const PORTALS=[];
for(let s=22,last=-99;s<SPAN[0]-8;s+=1){if(s-last<17)continue;const p=pose(s),leg=side=>{for(let v=half+.9;v<11.5;v+=.4)if(clear(...off(p,v*side)))return v*side;return 0;},a=leg(-1),b=leg(1);if(!a||!b||roadDistance(p.x,p.z)>11)continue;PORTALS.push({...p,a,b,k:PORTALS.length});last=s;}
// 스카이웨이를 두르는 네온 테
export const RIBS=[];for(let s=30;s<SPAN[0]-6;s+=23)RIBS.push({...pose(s),k:RIBS.length});
// 막히는 칸: 'x,z' → [아래, 위] 들
export const BRIDGE_CELLS=new Map();
const fill=(x,z,r,lo,hi)=>{for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++)for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)if(Math.abs(i+.5-x)<=r&&Math.abs(j+.5-z)<=r){const k=i+','+j,l=BRIDGE_CELLS.get(k);if(l)l.push([lo,hi]);else BRIDGE_CELLS.set(k,[[lo,hi]]);}};
for(const p of PYLONS){for(const e of[-1,1])fill(...off(p,e*LEG),1.1,40,Math.round(p.y+RISE));for(const h of[15,29,42])for(let v=-LEG;v<=LEG;v+=.7)fill(...off(p,v),.8,Math.round(p.y+h-1),Math.round(p.y+h+1));}
for(const p of PORTALS)for(const v of[p.a,p.b])fill(...off(p,v),.75,LIGHT.floor+1,Math.round(p.y-3));
const STAYS=PYLONS.flatMap(p=>[-1,1].flatMap(e=>[-1,1].flatMap(d=>[0,1,2,3,4,5].map(i=>{const q=pose(p.s+d*(8+i*5)),[ax,az]=off(p,e*(LEG-.4)),[bx,bz]=off(q,e*(half+.25));return {a:[ax,p.y+RISE-3-(5-i)*3.2,az],b:[bx,q.y+.9,bz],x:bx,z:bz,i,e};}))));
// 한 칸(own)에 드는 것을 그린다. b는 buildings.js의 Shell
export function* drawBridge(b,own){
  const origin=()=>b.at(0,0,0,[0,1],{r:.5,neon:CY,main:DARK});
  for(const p of PYLONS)if(own(p.x,p.z)){yield;b.at(p.x,p.y,p.z,[Math.sin(p.yaw),Math.cos(p.yaw)],{r:.5,neon:CY,main:DARK});const H=RISE+22,mid=RISE/2-11;
    for(const e of[-1,1]){const u=e*LEG;b.box(u,mid,0,2,H,2.4,0x39406e).box(u,-20,0,3.6,6,4.4,STEEL).box(u+e*1.03,mid+12,0,.08,H-26,.34,PK,{glow:.95}).box(u-e*1.03,RISE/2+2,0,.08,RISE-4,.22,CY,{glow:.95});for(let y=2;y<RISE;y+=7)b.box(u,y,0,2.16,.3,2.56,STEEL);b.box(u,RISE+.7,0,2.5,1.4,2.9,DARK).box(u,RISE+1.6,0,2.2,.4,2.6,YE,{glow:.95}).tube(u,RISE+5.5,0,.1,7.5,STEEL).ball(u,RISE+9.4,0,.42,0xff2440,1);}
    for(const h of[15,29,42])b.box(0,h,0,LEG*2,2,1.7,0x39406e).box(0,h-1.05,0,LEG*2-2,.14,1.3,h===29?PK:CY,{glow:.95});
    b.box(0,-2.9,0,LEG*2,1.6,2,0x39406e).box(0,20.5,0,7.6,4.6,.5,DARK).panel(0,20.5,.28,3.5,2,PK,CY).panel(0,20.5,-.28,3.5,2,CY,YE,Math.PI);
    for(const e of[-1,1])b.beam([e*(LEG-.8),29,0],[0,41,0],.45,STEEL).beam([e*(LEG-.8),16,0],[0,28,0],.45,STEEL);}
  origin();let n=0;for(const t of STAYS)if(own(t.x,t.z)){b.beam(t.a,t.b,.15,t.i%2?PALE:t.e>0?CY:PK,t.i%2?0:.95);if(++n%8===0)yield;}
  for(const p of PORTALS)if(own(p.x,p.z)){yield;origin();const top=p.y-2.9,low=LIGHT.floor+1;for(const v of[p.a,p.b]){const [x,z]=off(p,v),s=Math.sign(v);b.box(x,(low+top)/2,z,1.1,top-low,1.1,0x39406e,{ry:p.yaw}).box(x,low+.5,z,1.7,1,1.7,STEEL,{ry:p.yaw}).box(x+p.c*-s*.58,(low+top)/2,z+p.n*-s*.58,.1,top-low-2,.26,NEONS[p.k%4],{ry:p.yaw,glow:.95});
      const [qx,qz]=off(p,v-s*3);b.beam([x,top-3.4,z],[qx,top,qz],.5,STEEL);}
    const m=(p.a+p.b)/2,[x,z]=off(p,m);b.box(x,top+.4,z,p.b-p.a+1.1,1,1.3,0x39406e,{ry:p.yaw}).box(x,top-.14,z,p.b-p.a-1.4,.1,.5,NEONS[(p.k+1)%4],{ry:p.yaw,glow:.95});}
  for(const p of RIBS)if(own(p.x,p.z)){origin();const L=[[half+.75,-.4],[half+1,3.6],[half-.6,6.4],[0,7.4],[-half+.6,6.4],[-half-1,3.6],[-half-.75,-.4]].map(([v,h])=>{const [x,z]=off(p,v);return [x,p.y+h,z];});for(let i=0;i<6;i++){b.beam(L[i],L[i+1],.42,DARK);const a=[...L[i]],c=[...L[i+1]];a[1]-=i===0||i===5?0:.26;c[1]-=i===0||i===5?0:.26;if(i>0&&i<5)b.beam(a,c,.13,NEONS[p.k%4],.95);}}
}
