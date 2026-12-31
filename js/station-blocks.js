// station-blocks.js — 전철역 건물과 선로를 받치는 기둥. 모두 보통 블록이라 서거나 부딪히는 규칙은 다른 땅과 같다.
// 역 안의 자리는 (A,B)칸으로 적는다. A는 열차가 가는 쪽, B는 선로 가운데에서 승강장 쪽이 +이고 h는 바닥 위 높이(1부터)다. 자리의 뜻은 shared/rail.js에 있다.
import { AIR, GRASS, LEAVES, LOG, SPRUCE_LOG, SPRUCE_LEAVES, STONE_BRICKS, CUT_SANDSTONE, PLANKS, GLASS, BASALT, CITY_WINDOW, CITY_ROOF, CITY_BRASS, CITY_GEAR, CITY_GREEN, CITY_PURPLE, DOORWAY } from './blocks.js';
import { STATIONS,LINES,FOOT,LIFTS_A,LIFT_B,SWAP_A,gateRow,poseAt,stationOf } from '../shared/rail.js';
import { REGIONS } from '../shared/regions.js';
import { roadDistance } from '../shared/roads.js';
import { highwayGap } from '../shared/highway.js';
import { protectedDistance } from './plaza.js';
export const HALL_TOP=12,CANOPY=10,APRON=6; // 역 건물의 지붕, 승강장 지붕의 높이. 역 앞 땅을 고르는 너비
const neon=s=>s.line?CITY_GREEN:CITY_PURPLE;
const SHAFTS=LIFTS_A.map(Math.floor),SWAP=Math.floor(SWAP_A),MID=Math.floor(LIFT_B); // 승강기 통 가운데의 칸
// 5x5 유리 승강기 통. 모서리는 네온 기둥이고 안은 비어 있다
const shaft=(A,B,a)=>{const x=Math.abs(A-a),z=Math.abs(B-MID);return x>2||z>2?undefined:x===2&&z===2?CITY_BRASS:x===2||z===2?GLASS:AIR;};
const shafts=(A,B)=>{for(const a of SHAFTS){const b=shaft(A,B,a);if(b!==undefined)return b;}return undefined;};
const doorway=(A,a,h)=>Math.abs(A-a)<=1&&h>=1&&h<=3; // 승강기 문이 열리는 3x3칸
const column=(A,B)=>{const U=A<0?-1-A:A;return U>=16&&U<=17&&(B===4||B===5||B===14||B===15);}; // 승강장을 받치는 굵은 기둥
// 땅에 있는 건물. 개찰구 줄은 천장까지 막혀 있어서 승강기 쪽으로는 표를 내야 들어간다.
function hall(A,B,h,s){
 const {a0,a1,b1}=s.hall,G=gateRow(s),X=Math.abs(A),lit=neon(s);if(!inHall(s,A,B)||h>HALL_TOP)return undefined;
 const side=A===a0||A===a1,rim=side||B===1||B===b1,lift=shafts(A,B);if(B===MID+2&&SHAFTS.some(a=>doorway(A,a,h)))return DOORWAY;if(lift!==undefined)return h%6===0&&lift!==AIR?CITY_BRASS:lift;
 if(h===HALL_TOP)return rim?lit:AIR;
 if(h===HALL_TOP-1)return rim||X%6===3&&B%6===3?CITY_BRASS:X%6<3&&B%6<3?GLASS:CITY_ROOF; // 천창이 있는 지붕
 if(B===b1){if(X<=7)return h===9?lit:h===10?BASALT:AIR;return X===8||side?CITY_BRASS:h===1||h===10?BASALT:h===9?lit:GLASS;} // 입구 15칸은 완전히 열려 있다
 if(side)return B===1?CITY_BRASS:h===1||h===10?BASALT:h===6?CITY_BRASS:B%4===0?CUT_SANDSTONE:CITY_WINDOW;
 if(B===1)return h===1||h===10?BASALT:h===6||X%5===0?CITY_BRASS:CITY_WINDOW;
 if(column(A,B))return undefined;
 if(B===G){if(X>=5)return X===5?CITY_BRASS:h===1||h===7?BASALT:h===8?lit:h<=6&&A>5&&A<=a1-1?BASALT:GLASS;return h<=3?DOORWAY:h===5?lit:h===10?CITY_BRASS:GLASS;}
 if(B>=b1-2&&B<b1&&X===11&&h===1)return PLANKS;                       // 기다리는 의자
 if(B===b1-3&&A>=8&&A<=Math.min(10,a1-1))return h===1?CUT_SANDSTONE:h===2?CITY_GEAR:h===5?lit:AIR; // 표 파는 곳
 if(X===9&&(B===5||B===G-3))return h===1||h===10?CITY_BRASS:h===6?lit:LOG; // 안쪽 기둥
 if(h===1&&B===4&&X>=3&&X<=7)return X===5?CITY_BRASS:PLANKS;
 if(B>=7&&B<=8&&X>=11&&X<=13)return h===1?GRASS:h===2?LEAVES:AIR;     // 화단
 return AIR;
}
// 승강장. h=0이 바닥이고 열차 바닥과 높이가 같다. B가 2인 줄은 열차 쪽으로 트여 있다.
const EDGE=16,WING=22; // 승강장의 뒤 끝 줄, 전망대에서 더 튀어나온 자리의 끝 줄
function deck(A,B,h,s){
 const lit=neon(s),U=A<0?-1-A:A,over=stationOf(s.transfer),upper=over&&!s.ground; // U는 앞뒤 끝에서 같은 모양을 내는 자리(0~19)
 const view=s.kind==='view'&&B>EDGE&&B<=WING&&U<=11;
 if(s.ground){const l=shafts(A,B);if(B===MID-2&&SHAFTS.some(a=>doorway(A,a,h)))return DOORWAY;if(l!==undefined&&h<=6)return h===6?lit:h===0&&l!==AIR?CITY_BRASS:l;}
 if(over){const l=shaft(A,B,SWAP),low=upper?over.platform-s.platform:0;if(B===MID-2&&(doorway(A,SWAP,h)||doorway(A,SWAP,h-low)))return DOORWAY;if(l!==undefined&&h>=(upper?-13:0)&&h<=6)return h===6&&upper?lit:h===0&&!(upper&&l===AIR)?CITY_BRASS:l;}
 if(U>19)return undefined;
 if(h===0){if(view)return U===11||B===WING?CITY_BRASS:CUT_SANDSTONE;if(B<2||B>EDGE)return undefined;return B===2?lit:B===3?CITY_BRASS:B===EDGE||U===19?BASALT:(A+B)%2?CUT_SANDSTONE:STONE_BRICKS;}
 if(h===-1){if(view)return U===11||B===WING?lit:STONE_BRICKS;return B>=3&&B<=EDGE?(U%6===5?CITY_BRASS:B===EDGE?lit:STONE_BRICKS):undefined;}
 if(h===-2)return B>=4&&B<EDGE&&U%6===5?BASALT:undefined;
 if(h===CANOPY||h===CANOPY+1){if(U>17||B<-3||B>EDGE)return undefined;const edge=B===-3||U===17;if(h===CANOPY+1)return B===EDGE||U%8===0&&B>=-1?CITY_BRASS:undefined;return edge?lit:U%4===2?CITY_BRASS:B>=1&&B<=12?GLASS:CITY_ROOF;}
 if(h<1||h>CANOPY)return undefined;
 if(view){if(h===1&&(U===11||B===WING))return U===11&&B===WING||A%4===0&&B===WING?CITY_BRASS:GLASS;if(h===2&&B===WING-1&&U===4)return CITY_GEAR;if(h===1&&B===WING-1&&U===4)return LOG;return undefined;}
 if(B===EDGE-1&&(U===17||U===8))return h===5?lit:LOG;                 // 지붕 기둥이자 등
 if(h===1&&(B===EDGE&&!(s.kind==='view'&&U<=10)||U===19&&B>=3))return U%5===4||B===3?CITY_BRASS:GLASS; // 낮은 난간
 const free=!(over&&A>0);
 if(B===EDGE-1&&U>=9&&U<=16&&free&&h<=6)return h===1||h===6||U===9||U===16?BASALT:STONE_BRICKS; // 노선도와 이름판을 거는 벽
 if(B===EDGE-2&&h===1&&U>=10&&U<=15&&free||B===8&&h===1&&A<0&&U>=9&&U<=12)return U===12?CITY_BRASS:PLANKS; // 의자
 if(s.kind==='garden'&&B>=6&&B<=7&&U>=9&&U<=14)return h===1?GRASS:h===2||h===3&&U%3===0?LEAVES:undefined;
 return undefined;
}
// 역 한 칸의 블록. y는 세상 높이. 내 자리가 아니면 undefined
export function stationBlock(s,A,B,y){
 if(s.ground){const h=y-s.ground+1;if(h>=1){const b=hall(A,B,h,s);if(b!==undefined)return b;}
  if(h>HALL_TOP&&y<s.platform-1){const l=shafts(A,B);if(l!==undefined)return h%6===0&&l!==AIR?CITY_BRASS:l;}}
 const d=deck(A,B,y-s.platform+1,s);if(d!==undefined)return d;
 // 위층 승강장은 아래층의 뒤쪽 끝에서 올라온 기둥이 받친다.
 const over=stationOf(s.transfer),from=s.ground?-Infinity:over.platform,U=A<0?-1-A:A;
 if(y<s.platform-1&&y>=from&&(s.ground?column(A,B):U>=16&&U<=17&&B===EDGE))return (U+B+y)%9===0?neon(s):BASALT;
 return undefined;
}
export const inHall=(s,A,B)=>A>=s.hall.a0&&A<=s.hall.a1&&B>=1&&B<=s.hall.b1;
// 칸의 가운데가 역의 어느 (A,B)칸인가
export const stationCell=(s,x,z)=>{const dx=x+.5-s.x,dz=z+.5-s.z;return [Math.floor(dx*s.dir[0]+dz*s.dir[1]),Math.floor(dx*s.side[0]+dz*s.side[1])];};
export const stationsNear=(x0,z0,x1,z1,pad=APRON)=>STATIONS.filter(s=>{const r=Math.max(FOOT.a,FOOT.b1)+pad;return s.x+r>=x0&&s.x-r<=x1&&s.z+r>=z0&&s.z-r<=z1;});

// ---------- 선로 기둥 ----------
// 28칸마다 하나. 역, 길, 도시, 던전 문을 피하고, 다른 노선이 아래로 지나가면 두 다리로 벌려 선다.
const STEP=28,_p={},_q={},clearOf=(line,x,z,y)=>{for(let s=0;s<LINES[line].length;s+=2){poseAt(s,line,_q);if(_q.y<y+1&&Math.hypot(_q.x-x,_q.z-z)<3.6)return false;}return true;};
export const PYLONS=[];
LINES.forEach((l,line)=>{const n=Math.round(l.length/STEP);for(let i=0;i<n;i++)for(const slip of[0,5,-5,9,-9]){
 poseAt(i*l.length/n+slip,line,_p);const {x,y,z,yaw}=_p,rx=Math.cos(yaw),rz=-Math.sin(yaw);
 if(STATIONS.some(s=>{const dx=x-s.x,dz=z-s.z;return Math.abs(dx*s.dir[0]+dz*s.dir[1])<FOOT.a+3&&Math.abs(dx*s.side[0]+dz*s.side[1])<FOOT.b1+APRON;}))continue;
 if(REGIONS.some(r=>Math.hypot(x-r.camp.x,z-r.camp.z)<(r.camp.radius||16)+4||Math.hypot(x-r.gate.x,z-r.gate.z)<10)||protectedDistance(Math.floor(x),Math.floor(z))<4)continue;
 const wide=!clearOf(1-line,x,z,y),legs=(wide?[-5,5]:[0]).map(o=>({x:Math.floor(x+rx*o),z:Math.floor(z+rz*o)}));
 if(legs.some(q=>roadDistance(q.x+.5,q.z+.5)<6||highwayGap(q.x+.5,q.z+.5)<2||!clearOf(1-line,q.x+.5,q.z+.5,y)))continue;
 PYLONS.push({x,z,line,wide,legs,rx,rz,top:Math.floor(y-1.6)});break;}});
export const pylonsNear=(x0,z0,x1,z1)=>PYLONS.filter(p=>p.x+8>=x0&&p.x-8<=x1&&p.z+8>=z0&&p.z-8<=z1);
// 기둥 한 칸. 다리는 십자 모양이고 꼭대기에 선로를 받는 가로대가 있다.
export function pylonBlock(p,x,z,y){
 if(y>=p.top)return undefined;const dx=x+.5-p.x,dz=z+.5-p.z,v=dx*p.rx+dz*p.rz,u=dx*p.rz-dz*p.rx,lit=p.line?CITY_GREEN:CITY_PURPLE,d=p.top-1-y;
 if(d<=1&&Math.abs(u)<=.95&&Math.abs(v)<=(p.wide?6:d?1.5:2.4))return d?BASALT:Math.abs(v)>1.6&&!p.wide?lit:CITY_BRASS;
 for(const l of p.legs){const e=Math.abs(x-l.x)+Math.abs(z-l.z);if(e<=1)return e===0?BASALT:y%8===0?lit:y%8===1?CITY_BRASS:STONE_BRICKS;}
 return undefined;
}
const TREE=new Set([LOG,LEAVES,SPRUCE_LOG,SPRUCE_LEAVES,CITY_ROOF]);
export const isTree=b=>TREE.has(b);
