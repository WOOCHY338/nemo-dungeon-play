// light-props.js — 라이트 시티의 거리를 채우는 물건: 노점, 자판기, 홀로그램 광고판, 화분, 쓰레기통, 전화 부스, 세워 둔 차, 네온 아치, 건물 사이의 전선과 등.
// 자리와 막히는 칸은 지형(game-worldgen.js)이, 겉모습은 buildings.js가 같은 목록(PROPS)을 읽어 만든다. 건물 덩이에 합쳐 그리므로 아무리 많아도 그리는 횟수가 늘지 않는다.
// draw(b)의 b는 buildings.js의 Shell이고 앞(v)은 길 쪽이다. 높이 0이 바닥이다.
import { LIGHT,LIGHT_PARK,LIGHT_WHEEL,lightGap } from '../shared/light-city.js';
import { ROADS,alongWay,roadDistance,LAMPS } from '../shared/roads.js';
import { VENUES } from '../shared/light-venues.js';
import { NEONS,LED,GLASSY } from './building-shapes.js';
import { LIGHT_BUILDINGS,lightBuilt } from './city.js';
import { PORTALS } from './light-bridge.js';
const DARK=0x1a1c30,STEEL=0x59608c,PALE=0xe4e2f4,WOOD=0x8a5a3c,LEAF=0x2f8f6a,[CY,PK,YE,VI]=NEONS;
let seed=20261231;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},pick=l=>l[rnd()*l.length|0];
const legs=(b,w,d,h,c=STEEL)=>{for(const s of[-1,1])for(const e of[-1,1])b.box(s*w,h/2,e*d,.12,h,.12,c);};
// 물건의 생김새. r은 차지하는 반지름, h는 막히는 높이(0이면 지나갈 수 있다)
export const KINDS={
  // 라면, 꼬치 노점: 줄무늬 차양과 김 나는 솥, 등
  stall:{r:1.35,h:3,draw(b,q){b.box(0,.5,.2,2.5,1,1.1,q.c).box(0,1.04,.2,2.7,.1,1.3,PALE).box(0,.5,.78,2.4,.12,.06,q.n,{glow:.95});legs(b,1.2,.6,2.7);for(let i=-3;i<=3;i++)b.box(i*.42,2.85,.15,.42,.1,1.9,i%2?PALE:q.n2,{rx:.16});b.tube(-.6,1.3,.1,.32,.42,DARK,{sides:10}).tube(-.6,1.52,.1,.27,.05,0xffa040,{sides:10,glow:.7});for(let i=0;i<4;i++)b.box(.2+i*.24,1.22,.2,.14,.28,.14,[0xff7a3a,0xffd25a,0x7ae0a0,0xff5a7a][i]);
    for(const s of[-1,1])b.ball(s*1.05,2.42,.95,.17,0xffb04a,.95);b.box(0,3.35,.5,2,.7,.14,DARK).box(0,3.35,.58,1.8,.5,.04,q.n,{glow:.95}).tube(0,.36,1.35,.2,.72,STEEL).tube(.9,.36,1.35,.2,.72,STEEL).tube(-.9,.36,1.35,.2,.72,STEEL);}},
  // 자판기 두 대
  vending:{r:1.05,h:2,draw(b,q){for(const [u,c,n]of[[-.52,q.c,q.n],[.52,PALE,q.n2]]){b.box(u,1.05,-.1,.96,2.1,.8,c).box(u-.1,1.3,.32,.62,1.2,.04,n,{glow:.9}).box(u+.34,1.2,.32,.14,.6,.05,DARK).box(u,.35,.32,.7,.24,.05,DARK);for(let i=0;i<3;i++)for(let j=0;j<3;j++)b.box(u-.32+j*.21,.95+i*.34,.35,.13,.22,.04,[0xf4f4fa,0xffdc1c,0xff3a6a][(i+j)%3]);}}},
  // 홀로그램 광고 기둥
  totem:{r:.7,h:3,draw(b,q){b.tube(0,.2,0,.75,.4,DARK,{sides:10}).box(0,2.6,0,1.3,4.3,.3,DARK).panel(0,2.7,.17,.56,1.9,q.n,q.n2).panel(0,2.7,-.17,.56,1.9,q.n2,q.n,Math.PI).box(0,4.85,0,1.45,.14,.42,q.n,{glow:.95}).box(0,.52,0,1.45,.12,.42,q.n2,{glow:.95});}},
  // 네온 화분과 벤치
  planter:{r:1.2,h:1,draw(b,q){b.box(0,.35,0,2.2,.7,1,STEEL).box(0,.68,0,2.3,.08,1.1,q.n,{glow:.9});for(let i=0;i<5;i++){const u=-.8+i*.4,h=.6+((i*7+q.k)%5)*.16;b.geo(new b.T.ConeGeometry(.26,h*1.6,5),i%2?LEAF:0x4fc28a,{u,y:.7+h*.7,v:(i%3-1)*.2});}b.box(0,.4,.85,2,.1,.5,WOOD).box(-.8,.2,.85,.1,.4,.4,DARK).box(.8,.2,.85,.1,.4,.4,DARK);}},
  // 쓰레기통과 상자 더미
  bins:{r:1.1,h:1,draw(b,q){b.box(-.45,.6,0,1.1,1.2,.8,q.c).box(-.45,1.24,0,1.2,.12,.9,DARK,{rx:-.08}).box(-.45,.75,.42,.5,.3,.03,q.n,{glow:.8}).box(.6,.32,.1,.7,.64,.7,WOOD,{ry:.3}).box(.55,.86,.05,.5,.46,.5,0xa87848,{ry:-.2}).ball(.1,.25,.65,.28,DARK).ball(.42,.2,.72,.22,0x2a2d48);}},
  // 드럼통 모닥불 대신 홀로그램 불
  barrel:{r:.6,h:1,draw(b,q){b.tube(0,.5,0,.42,1,q.c,{sides:12}).tube(0,.3,0,.45,.08,DARK,{sides:12}).tube(0,.75,0,.45,.08,DARK,{sides:12}).tube(0,1.02,0,.36,.05,0xff8a2a,{sides:12,glow:.95});for(let i=0;i<4;i++)b.geo(new b.T.ConeGeometry(.12,.5+i*.12,5),i%2?0xffb02a:0xff5a2a,{u:Math.cos(i*1.7)*.16,y:1.25+i*.05,v:Math.sin(i*1.7)*.16,glow:.95});}},
  // 전화 부스 겸 접속 단말기
  booth:{r:.8,h:2,draw(b,q){b.box(0,1.25,-.42,1.1,2.5,.14,q.c).box(-.52,1.25,0,.08,2.5,.9,0x9ad8ff).box(.52,1.25,0,.08,2.5,.9,0x9ad8ff).box(0,2.58,0,1.25,.24,1.05,DARK).box(0,2.58,.54,1,.18,.04,q.n,{glow:.95}).panel(0,1.6,-.33,.36,.3,q.n,q.n2).box(0,1.1,-.25,.7,.1,.3,STEEL).box(0,.06,0,1.15,.12,1,DARK);}},
  // 세워 둔 오토바이
  scooter:{r:.95,h:0,draw(b,q){for(const u of[-.7,.7])b.geo(new b.T.TorusGeometry(.3,.1,6,14),DARK,{u,y:.34,v:0}).tube(u,.34,0,.14,.12,q.n,{rx:Math.PI/2,glow:.9});b.box(0,.62,0,1.1,.26,.3,q.c).box(-.4,.86,0,.62,.14,.34,DARK).box(.56,.9,0,.12,.7,.1,STEEL,{rz:.35}).box(.44,1.24,0,.1,.08,.7,DARK).ball(.72,.92,0,.12,0xfff2c8,1).box(-.86,.74,0,.06,.12,.24,0xff2440,{glow:1});}},
  // 세워 둔 작은 차
  parked:{r:2,h:1,draw(b,q){b.geo(b.soft(3.7,.62,1.7,.24),q.c,{y:.62}).geo(b.soft(2,.66,1.5,.26),0x141c34,{u:-.15,y:1.12}).box(1.8,.66,0,.08,.1,1.3,0xf4fbff,{glow:1}).box(-1.82,.7,0,.08,.1,1.3,0xff2440,{glow:1}).box(0,.3,.84,2.6,.05,.04,q.n,{glow:.9});for(const u of[-1.15,1.15])for(const s of[-1,1])b.tube(u,.34,s*.76,.34,.22,DARK,{rx:Math.PI/2,sides:14}).tube(u,.34,s*.88,.18,.04,q.n2,{rx:Math.PI/2,sides:10,glow:.6});}},
  // 위성 안테나와 배전함
  power:{r:.9,h:2,draw(b,q){b.box(0,.8,0,1.4,1.6,.7,STEEL).box(-.32,.9,.36,.5,1.1,.04,DARK).box(.36,1.2,.36,.4,.3,.05,q.n,{glow:.9}).box(.36,.7,.36,.4,.08,.05,0xff2440,{glow:.9}).tube(.4,2,-.1,.05,.9,PALE).geo(new b.T.SphereGeometry(.5,10,5,0,7,0,1.1),PALE,{u:.4,y:2.1,v:.1,rx:2.2}).beam([-.7,1.5,-.2],[-1.1,.05,-.4],.07,DARK).beam([-.6,1.6,0],[-1.2,.05,.3],.05,PK);}},
  // 자루 우산을 편 바깥 식탁
  table:{r:1.3,h:1,draw(b,q){b.tube(0,.78,0,.62,.08,PALE,{sides:14}).tube(0,1.35,0,.05,2.6,STEEL).geo(new b.T.ConeGeometry(1.45,.55,8),q.n2,{y:2.75}).geo(new b.T.TorusGeometry(1.38,.04,4,8).rotateX(Math.PI/2),q.n,{y:2.5,glow:.95});for(let i=0;i<3;i++){const a=i*2.1+q.k;b.tube(Math.cos(a)*1,.26,Math.sin(a)*1,.24,.5,q.c,{sides:10});}b.box(.2,.92,.1,.16,.2,.16,YE,{glow:.8}).box(-.2,.9,-.12,.14,.16,.14,PK,{glow:.8});}},
  // 네온 조각상: 고리와 공
  statue:{r:1.1,h:2,draw(b,q){b.tube(0,.35,0,1.1,.7,DARK,{sides:8}).tube(0,.72,0,1.16,.1,q.n,{sides:8,glow:.95}).tube(0,1.5,0,.16,1.6,PALE).ball(0,2.9,0,.55,q.n2,.95).hoop(0,2.9,0,1.05,.07,q.n,1).hoop(0,2.9,0,1.3,.05,PALE);}},
  // 컨테이너 가게
  container:{r:1.75,h:3,draw(b,q){b.box(0,1.35,-.3,3.3,2.7,1.8,q.c);for(let i=-7;i<=7;i++)b.box(i*.22,1.35,-1.22,.09,2.5,.06,DARK);b.box(0,1.35,.62,2.3,1.3,.06,0xffc27a,{glow:.8}).box(0,.68,.75,2.5,.1,.5,PALE).box(0,2.32,.95,2.6,.08,.8,q.n2,{rx:.25}).box(0,2.95,.3,2.6,.5,.12,DARK).box(0,2.95,.38,2.4,.34,.04,q.n,{glow:.95});for(let i=0;i<5;i++)b.box(-.8+i*.4,.95,.66,.22,.3,.1,[PK,CY,YE,VI,PALE][i]);b.ball(-1.5,2.5,.75,.13,YE,1).ball(1.5,2.5,.75,.13,YE,1);}},
};
export const PROPS=[];
const spots=PORTALS.flatMap(p=>[p.a,p.b].map(v=>({x:p.x+p.c*v,z:p.z+p.n*v,r:1}))),busy=(x,z,r)=>spots.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+r+.35);
function put(kind,x,z,face,o={}){
  const k=KINDS[kind],r=k.r;if(busy(x,z,r)||lightGap(x,z)>-1.5-r||roadDistance(x,z)<6.55+r*.55||lightBuilt(x,z,r*.75)||LAMPS.some(l=>Math.hypot(l.x+.5-x,l.z+.5-z)<r+.9)||VENUES.some(v=>{const [a,b]=v.local(x,z);return Math.abs(a)<3.4&&b>0&&b<v.d+7;}))return false;
  const n=pick(NEONS),p={kind,x,z,r,h:k.h,face,q:{r:rnd(),neon:n,main:DARK,n,n2:pick(NEONS.filter(c=>c!==n)),c:pick([0x4a4f86,0x8c2f58,0x2f6a80,0xc9c4e0,0x9a5548,0x5d4a8c,0xd8b13a]),k:rnd()*7|0},draw:k.draw,...o};PROPS.push(p);spots.push(p);return true;
}
// 길을 가로지르는 네온 아치: 큰길 가운데쯤에 하나씩
export const ARCHES=ROADS.filter(w=>w.from===7&&w.to===7&&!w.closed).flatMap((w,i)=>[.36,.7].map((k,j)=>{const p=alongWay(w,w.length*k);return {x:p.x,z:p.z,f:[-Math.sin(p.yaw),-Math.cos(p.yaw)],n:NEONS[(i+j)%4],n2:NEONS[(i+j+1)%4],k:i+j};})).filter(p=>{const rs=[-1,1].map(s=>[p.x+p.f[1]*s*6.9,p.z-p.f[0]*s*6.9]);return rs.every(([x,z])=>roadDistance(x,z)>6.4&&!lightBuilt(x,z,.4)&&!LAMPS.some(l=>Math.hypot(l.x+.5-x,l.z+.5-z)<1.2));});
for(const p of ARCHES)for(const s of[-1,1])spots.push({x:p.x+p.f[1]*s*6.9,z:p.z-p.f[0]*s*6.9,r:.6});
{
  const at={x:0,y:0,z:0,yaw:0},streets=ROADS.filter(w=>w.from===7&&w.to===7),WALK=['stall','vending','totem','planter','bins','booth','scooter','power','statue','table','container','barrel','stall','vending','totem'];
  // 갓길 바깥: 길을 따라 촘촘히. 길 쪽을 본다
  for(const way of streets)for(const side of[1,-1])for(let s=3+rnd()*3;s<way.length-3;s+=way.name==='광장 로터리'&&side<0?7+rnd()*4:2+rnd()*1.8){alongWay(way,s,at);const kind=pick(WALK),r=KINDS[kind].r,rx=Math.cos(at.yaw)*side,rz=-Math.sin(at.yaw)*side,v=6.75+r*.62+rnd()*.5;put(kind,at.x+rx*v,at.z+rz*v,[-rx,-rz]);}
  // 골목과 빈터: 건물 벽에 등을 대고 선다
  for(let i=0;i<9000;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*LIGHT.reach,x=LIGHT.x+Math.cos(a)*d,z=LIGHT.z+Math.sin(a)*d;if(d<33||lightGap(x,z)>-3||Math.hypot(x-LIGHT_PARK.x,z-LIGHT_PARK.z)<LIGHT_PARK.radius+2||Math.hypot(x-LIGHT_WHEEL.x,z-LIGHT_WHEEL.z)<9)continue;
    const near=LIGHT_BUILDINGS.reduce((m,b)=>{if(b.hang)return m;const q=Math.hypot(b.cx-x,b.cz-z);return q<m[0]?[q,b]:m;},[1e9,null])[1],f=Math.hypot(x-near.cx,z-near.cz),open=!lightBuilt(x,z,3.4),kind=pick(open?['parked','table','container','stall','statue','planter','scooter','parked','table']:['bins','barrel','power','vending','scooter','booth']);
    if(!open&&rnd()<.45)continue;put(kind,x,z,[(x-near.cx)/f,(z-near.cz)/f]);if(PROPS.length>1150)break;}
  // 산책길을 따라 선 화분과 식탁
  for(let i=0;i<54;i++){const a=i/54*6.283,k=lightGap(LIGHT.x+Math.cos(a)*120,LIGHT.z+Math.sin(a)*120),d=120-k-4.4;put(pick(['planter','table','statue','planter','stall']),LIGHT.x+Math.cos(a)*d,LIGHT.z+Math.sin(a)*d,[Math.cos(a),Math.sin(a)]);}
}
// ---------- 머리 위 ----------
// 건물 사이에 늘어진 전선과 등, 길 위의 네온 아치. 막지 않는다. a, b는 두 끝 [x, 높이, z]이다.
export const WIRES=[];
{
  const list=LIGHT_BUILDINGS.filter(b=>!b.hang&&b.kind!=='light');let n=0;
  for(const [i,a]of list.entries())for(const b of list.slice(i+1)){const dx=b.cx-a.cx,dz=b.cz-a.cz,l=Math.hypot(dx,dz);if(l>33||l<7||n>300)continue;const ra=Math.min(a.spec.w,a.spec.d)*.95,rb=Math.min(b.spec.w,b.spec.d)*.95,ux=dx/l,uz=dz/l,top=Math.min(a.H,b.H)-1;if(l-ra-rb<2||top<7)continue;
    const across=roadDistance((a.cx+b.cx)/2,(a.cz+b.cz)/2)<7,lo=across?8.5:6,mx=(a.cx+b.cx)/2,mz=(a.cz+b.cz)/2;if(lightBuilt(mx,mz,.5))continue;
    for(let k=0;k<(across?2:1);k++){const y=lo+rnd()*Math.min(9,top-lo);if(y>top)continue;WIRES.push({a:[a.cx+ux*ra,y,a.cz+uz*ra],b:[b.cx-ux*rb,y+rnd()*2-1,b.cz-uz*rb],kind:n%3,neon:pick(NEONS),x:mx,z:mz});n++;}}
}
export function drawWire(b,w){
  b.at(0,0,0,[0,1],{r:.5,neon:w.neon,main:DARK});const [ax,ay,az]=w.a,[bx,by,bz]=w.b,l=Math.hypot(bx-ax,bz-az),n=Math.max(5,Math.round(l/1.7)),sag=Math.min(2,l*.09),p=k=>[ax+(bx-ax)*k,LIGHT.floor+1+ay+(by-ay)*k-sag*4*k*(1-k),az+(bz-az)*k];
  for(let i=0;i<n;i++){const q=p(i/n),r=p((i+1)/n);b.beam(q,r,.05,DARK);if(!i)continue;
    if(w.kind===0)b.geo(new b.T.OctahedronGeometry(.24,0),i%2?0xffb04a:0xff5a4a,{u:q[0],y:q[1]-.36,v:q[2],glow:.95}); // 등
    else if(w.kind===1){const f=new b.T.BufferGeometry(),dx=(bx-ax)/l*.42,dz=(bz-az)/l*.42,c=[CY,PK,YE,VI,PALE][i%5];f.setAttribute('position',new b.T.Float32BufferAttribute([-dx,0,-dz,dx,0,dz,0,-.8,0,dx,0,dz,-dx,0,-dz,0,-.8,0],3));f.computeVertexNormals();b.geo(f,c,{u:q[0],y:q[1],v:q[2]});} // 깃발
    else b.ball(q[0],q[1]-.08,q[2],.1,i%2?w.neon:PALE,1);} // 전구
}
export function drawArch(b,p){
  b.at(p.x,LIGHT.floor+1,p.z,p.f,{r:.5,neon:p.n,main:DARK});for(const s of[-1,1])b.box(s*6.9,3.6,0,.5,7.2,.5,DARK).box(s*6.62,3.6,0,.08,6.6,.2,p.n,{glow:.95}).box(s*6.9,.3,0,.9,.6,.9,STEEL);
  let q=null;for(let i=0;i<=14;i++){const u=-6.9+i*.986,y=7.2+Math.sin(i/14*Math.PI)*2.2,r=[u,y,0];if(q)b.beam(q,r,.42,DARK).beam([q[0],q[1]-.26,0],[r[0],r[1]-.26,0],.12,p.n,.95).beam([q[0],q[1]+.3,0],[r[0],r[1]+.3,0],.1,p.n2,.95);q=r;}
  b.hoop(0,9.9,0,1.05,.12,p.n2,Math.PI/2).ball(0,9.9,0,.5,p.n,.95);
}
// 막히는 칸: 'x,z' → 바닥 위 높이
export const PROP_CELLS=new Map();
for(const p of PROPS)if(p.h)for(let x=Math.floor(p.x-p.r);x<=Math.floor(p.x+p.r);x++)for(let z=Math.floor(p.z-p.r);z<=Math.floor(p.z+p.r);z++)if(Math.hypot(x+.5-p.x,z+.5-p.z)<Math.max(.72,p.r*.72)&&roadDistance(x+.5,z+.5)>6.2)PROP_CELLS.set(x+','+z,Math.max(p.h,PROP_CELLS.get(x+','+z)??0));
for(const p of ARCHES)for(const s of[-1,1])PROP_CELLS.set(Math.floor(p.x+p.f[1]*s*6.9)+','+Math.floor(p.z-p.f[0]*s*6.9),7);
// ---------- 데이터 조각 ----------
// 골목, 지붕 없는 빈터, 건물 안에 숨은 서른 개의 빛나는 조각. 찾으면 네온칩을 준다. 순서(번호)는 저장되므로 자리를 바꾸면 이미 찾은 조각이 달라진다.
export const SHARDS=(()=>{
  const out=[],y=LIGHT.floor+1,far=(x,z,d)=>out.every(p=>Math.hypot(p.x-x,p.z-z)>d);
  for(const [id,u,v,h]of[['tower',-4.4,4.4,80],['arcade',0,4.6,0],['ramen',-5.6,-5.2,0],['club',5.4,4.8,0],['garage',6.2,5.4,0],['hotel',-.5,-5,0]]){const p=VENUES.find(q=>q.id===id).at(u,v,h);out.push({x:p.x,y:p.y,z:p.z,where:id});}
  for(let i=0;i<9000&&out.length<30;i++){const a=rnd()*6.283,d=32+Math.sqrt(rnd())*(LIGHT.reach-32),x=Math.floor(LIGHT.x+Math.cos(a)*d)+.5,z=Math.floor(LIGHT.z+Math.sin(a)*d)+.5;
    if(lightGap(x,z)>-2.5||roadDistance(x,z)<9||lightBuilt(x,z,.9)||!lightBuilt(x,z,3)||spots.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+.8)||!far(x,z,21)||Math.hypot(x-LIGHT_PARK.x,z-LIGHT_PARK.z)<9)continue;out.push({x,y,z,where:''});}
  return out;
})();
