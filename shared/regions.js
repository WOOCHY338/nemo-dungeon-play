// regions.js — 필드 구역 여섯 개. 서버와 클라이언트가 같이 쓴다.
// 오픈 월드: 구역 사이에 벽이 없고 섬 전체를 걸어서 다닌다. 구역의 원은 그 레벨의 몬스터가 많은 곳을 뜻하고, 원 밖의 땅은 가장 가까운 구역(zoneOf)에 속한다. camp는 가게가 있는 안전한 도시(towns.js), 문은 그 구역의 던전 입구다. y는 서는 높이다.
// 문은 도시 바로 옆에 둔다. 필드와 던전은 레벨을 올리는 순서로 번갈아 하는 것이고, 문까지 걷게 하려는 것이 아니다.
export const REGIONS=Object.freeze([
 {id:1,name:'하층 구역',levels:[1,5],center:{x:4,z:-24},radius:50,camp:{x:.5,y:67,z:.5,radius:0,name:'네온 광장'},gate:{x:-8.5,y:67,z:-19.5,facing:[0,1]}},
 {id:2,name:'무너진 우주항',levels:[7,10],center:{x:-148,z:-2},radius:50,camp:{x:-109.5,y:67,z:-3.5,radius:12,name:'궤도 정거장'},gate:{x:-109.5,y:67,z:-16.5,facing:[0,1]}},
 {id:3,name:'폐기체 언덕',levels:[11,14],center:{x:12,z:-116},radius:40,camp:{x:12.5,y:75,z:-84.5,radius:12,name:'의체 골목'},gate:{x:25.5,y:75,z:-84.5,facing:[-1,0]}},
 {id:4,name:'냉각 구역',levels:[16,20],center:{x:-5,z:-203},radius:46,camp:{x:-4.5,y:96,z:-165.5,radius:12,name:'데이터 성채'},gate:{x:8.5,y:96,z:-165.5,facing:[-1,0]}},
 {id:5,name:'핵융합 지대',levels:[21,25],center:{x:160,z:-100},radius:48,camp:{x:120.5,y:70,z:-100.5,radius:12,name:'코어 시티'},gate:{x:120.5,y:70,z:-113.5,facing:[0,1]}},
 {id:6,name:'가라앉은 해안',levels:[26,30],center:{x:-80,z:-440},radius:48,camp:{x:-80.5,y:68,z:-400.5,radius:12,name:'수상 도시'},gate:{x:-67.5,y:68,z:-400.5,facing:[-1,0]}},
]);
export const GATE_REACH=5;
export const regionOf=id=>REGIONS[id-1];
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// 광장 밖의 도시와 모든 던전 문의 앞. 광장은 plaza.js가 따로 판정한다.
export const inCamp=p=>REGIONS.some(r=>flat(p,r.camp)<=r.camp.radius||flat(p,r.gate)<=GATE_REACH+1);
export const atGate=(p,region)=>{const g=regionOf(region).gate;return flat(p,g)<=GATE_REACH&&Math.abs(p.y-g.y)<4;};
// 섬 둘레의 바다까지가 갈 수 있는 세상이다. 남쪽 바다 밖(z 272부터)의 던전이 보이지 않을 만큼 안쪽에 둔다.
export const WORLD=Object.freeze({x:0,z:-210,radius:412});
export const inWorld=(x,z)=>Math.hypot(x-WORLD.x,z-WORLD.z)<=WORLD.radius;
// 그 자리가 속한 구역. 도시와 던전 문 둘레는 반드시 그 구역이고, before를 주면 경계에서 이름이 자꾸 바뀌지 않게 조금 더 머문다.
export function zoneOf(p,before=0){
 const home=REGIONS.find(r=>{const stay=r.id===before?6:0;return flat(p,r.camp)<=(r.camp.radius||12)+4+stay||flat(p,r.gate)<=GATE_REACH+2+stay;});if(home)return home.id;
 let best=null,score=Infinity;for(const r of REGIONS){const d=flat(p,r.center)-r.radius-(r.id===before?6:0);if(d<score){score=d;best=r.id;}}return best;
}
// 이동한 뒤 갈 수 없는 곳이면 경계로 되돌린다. 필드는 바다 끝, 던전은 아직 열리지 않은 문 앞까지다.
// 서버와 클라이언트가 Player.update 바로 뒤에 똑같이 부른다.
export function confine(body,place){
 if(!place)return false;
 if(place.k==='dungeon'){if(place.limit!=null&&body.pos.z>place.limit){body.pos.z=place.limit;if(body.vel.z>0)body.vel.z=0;return true;}return false;}
 const {x,z,radius}=WORLD,dx=body.pos.x-x,dz=body.pos.z-z,d=Math.hypot(dx,dz);if(d<=radius)return false;
 body.pos.x=x+dx/d*radius;body.pos.z=z+dz/d*radius;return true;
}
// 던전 문 방향(왼쪽이 +)과 거리. 화면의 화살표에 쓴다.
export function bearing(pos,yaw,to){const dx=to.x-pos.x,dz=to.z-pos.z,a=Math.atan2(-dx,-dz)-yaw;return {distance:Math.hypot(dx,dz),angle:Math.atan2(Math.sin(a),Math.cos(a))};}
