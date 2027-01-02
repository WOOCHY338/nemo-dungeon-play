// game-worldgen.js — 네모네모월드에서 가져온 지형 생성기(worldgen.js)는 그대로 두고, 이 게임에만 있는 것을 덧붙인다.
// (1) 도시와 던전 문 자리를 고르고 구조물을 세운다 (2) 폐기체 언덕, 핵융합 지대, 가라앉은 해안 구역의 땅을 바꾼다 (3) 섬 밖에 던전을 만든다.
// 서버 충돌(server terrain.mjs)과 클라이언트 화면이 같은 이 파일을 쓴다.
import { WorldGen, CHUNK, HEIGHT } from './worldgen.js';
import { AIR, GRASS, DIRT, STONE, COBBLE, LOG, LEAVES, PLANKS, SNOW, GRAVEL, WATER, GLASS, STONE_BRICKS, CUT_SANDSTONE, BRICK, ICE, SNOW_GRASS, SPRUCE_LOG, SPRUCE_LEAVES, SAND, SANDSTONE, BASALT, MAGMA, SEA_BRICKS, CORAL, CITY_ROOF, CITY_BRASS, CITY_GREEN, CITY_PURPLE, BUILDING } from './blocks.js';
import { REGIONS,AREAS,KOREA,regionOf } from '../shared/regions.js';
import { BEOM,beomGap,canalDistance,inPalace,PALACE,PAGODA } from '../shared/beom-city.js';
import { beom,wallAt,fenceAt } from './beom-build.js';
import { DUNGEON_Z, dungeonNear, lampsNear, lampLight } from '../shared/dungeons.js';
import { protectedDistance } from './plaza.js';
import { buildingsIn } from './city.js';
import { townBlock,townFloor,TOWN_TOP } from './town-blocks.js';
import { roadsIn,roadDistance,roadHits,lampAt,alongWay,ROAD_HALF,VERGE } from '../shared/roads.js';
import { highwaysIn,highwayHits,highwayGap,RING_HALF,RAMP_HALF,BRIDGE,SEA_BRIDGE } from '../shared/highway.js';
import { bed } from '../shared/pavement.js';
import { townOf } from '../shared/towns.js';
import { LIGHT,lightGap,LIGHT_PARK } from '../shared/light-city.js';
import { BRIDGE_CELLS,SPAN } from './light-bridge.js';
import { SEA_BRIDGE_CELLS,SEA_SPAN } from './sea-bridge.js';
import { PROP_CELLS } from './light-props.js';
import { stationBlock,stationCell,stationsNear,inHall,HALL_TOP,CANOPY,APRON,pylonsNear,pylonBlock,isTree } from './station-blocks.js';
import { stationOf,LINES,poseAt,FOOT } from '../shared/rail.js';
import { TOWER_GATE } from '../shared/tower.js';
export const DOCKS=Object.freeze([{x0:-224,x1:-203,z:0,end:-222},{x0:-1031,x1:-1008,z:-82,end:-1010}]); // 빈센트 아일랜드 서쪽과 달빛 나루 동쪽
const idx=(x,y,z)=>x+z*CHUNK+y*CHUNK*CHUNK;
const GATE_BLOCKS=[[COBBLE,LOG],[STONE_BRICKS,LEAVES],[CUT_SANDSTONE,BRICK],[ICE,SNOW],[BASALT,MAGMA],[SEA_BRICKS,CORAL],[SEA_BRICKS,PLANKS],[LOG,CITY_GREEN],[STONE_BRICKS,SNOW],[CUT_SANDSTONE,CITY_PURPLE]];
// 구조물 자리: 반지름 안은 평평하게, 그 밖은 한 칸 멀어질 때마다 한 칸까지만 높이가 달라지게 깎거나 채워 걸어서 오갈 수 있게 한다.
const BLEND=9,SLOPE=9,_c={};
// 길바닥 블록은 검은 바닥과 돌 갓길뿐이다. 차선과 매끈한 노면은 road-mesh.js가 그 위에 덮는다.
const roadTop=d=>d<ROAD_HALF+1.3?BASALT:STONE_BRICKS;
export const SITES=AREAS.flatMap((r,i)=>[...(r.camp.radius?[{kind:'camp',region:r.id,x:Math.floor(r.camp.x),z:Math.floor(r.camp.z),floor:r.camp.y-1,radius:r.camp.radius,town:townOf(r.id)}]:[]),
 {kind:'gate',region:r.id,x:Math.floor(r.gate.x),z:Math.floor(r.gate.z),floor:r.gate.y-1,radius:5,facing:r.gate.facing,blocks:GATE_BLOCKS[i]}]);
const noise=(x,z)=>{let h=Math.imul(x,374761393)^Math.imul(z,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;};
// 구역의 땅을 바꾸는 규칙. n은 그 칸의 무늬 값(0~1)이고 구역 가장자리 8칸은 섞여서 끝난다.
// 잔디, 흙, 모래처럼 겉에 드러난 한 칸만 바꾸므로 높이와 걸을 수 있는 자리는 그대로다.
const VENT={x:166,z:-89}; // 핵융합 지대의 꼭대기
const PAINT={
 3:(n,x,z,b)=>b!==GRASS?null:n>.62?STONE:n>.42?GRAVEL:n>.3?COBBLE:DIRT,
 // 꼭대기는 용암이고, 여섯 줄기가 비탈을 따라 내려오다 평지에서 끊긴다.
 5:(n,x,z,b)=>{
  const dx=x-VENT.x,dz=z-VENT.z,d=Math.hypot(dx,dz),turn=Math.atan2(dz,dx)+Math.sin(d*.33)*.16,k=Math.abs(((turn/(Math.PI/3))%1+1.5)%1-.5)*(Math.PI/3)*d;
  if(d<4.5||(d<21&&k<1.1+n*.6))return MAGMA;
  return d<24||n>.45?BASALT:n>.3?GRAVEL:n>.2?COBBLE:DIRT;
 },
 6:(n,x,z,b)=>n>.93?CORAL:n>.8?SANDSTONE:SAND,
};
// 코리아 아일랜드: 나루의 모래밭, 대숲의 낙엽, 백호산의 눈, 궁궐 터의 박석
Object.assign(PAINT,{9:(n,x,z,b)=>n>.72?SAND:n>.66?GRAVEL:null,10:(n,x,z,b)=>n>.7?DIRT:n>.62?COBBLE:null,11:(n,x,z,b)=>n>.45?SNOW:n>.3?STONE:null,12:(n,x,z,b)=>n>.5?STONE_BRICKS:n>.38?CUT_SANDSTONE:n>.3?COBBLE:null});
const PAINTED=AREAS.filter(r=>PAINT[r.id]);
// 구조물 블록. h는 바닥 위 높이(1부터), 돌려주는 값이 null이면 비운다. 도시 건물은 town-blocks.js에 있다.
// 문: 뒤가 막힌 두꺼운 벽 가운데가 뚫려 있고 안쪽에 빛나는 면(클라이언트)이 있다. a는 옆 방향, b는 앞쪽이 +.
function gateBlock(a,b,h,[main,trim]){
 const side=Math.abs(a);
 if(b<=-2&&b>=-4&&side<=4){const top=side<=2?8:side===3?7:5;if(h>top)return null;if(side<=1&&h<=5&&b===-2)return null;return h===top||side===2&&h<=6?trim:main;}
 if(side===4&&b===2&&h<=3)return h===3?trim:main; // 문 앞 기둥 둘
 return null;
}
export class GameWorldGen extends WorldGen{
 *generateSteps(chunk){
  if(chunk.cz*CHUNK>=DUNGEON_Z){yield* this.dungeonSteps(chunk);return;}
  yield* super.generateSteps(chunk);yield* this.siteSteps(chunk);yield* this.lightSteps(chunk);yield* this.beomSteps(chunk);yield* this.roadSteps(chunk);yield* this.citySteps(chunk);yield* this.towerSteps(chunk);yield* this.highwaySteps(chunk);yield* this.bridgeSteps(chunk);yield* this.railSteps(chunk);this.pierStep(chunk);
 }
 // 배를 대는 나무 부두. 바닷가에서 물 쪽으로 곧게 나가고 끝이 넓다.
 pierStep({cx,cz,data}){
  const X=cx*CHUNK,Z=cz*CHUNK;for(const {x0,x1,z,end}of DOCKS){if(x1<X||x0>=X+CHUNK||z+6<Z||z-6>=Z+CHUNK)continue;
   for(let x=Math.max(x0,X);x<=Math.min(x1,X+CHUNK-1);x++)for(let w=-6;w<=6;w++){const wz=z+w;if(wz<Z||wz>=Z+CHUNK)continue;const tip=Math.abs(x-end)<5,half=tip?5:2;if(Math.abs(w)>half)continue;
    const i=y=>idx(x-X,y,wz-Z),post=Math.abs(w)===half&&x%4===0;data[i(63)]=PLANKS;for(let y=64;y<68;y++)data[i(y)]=AIR;if(post){for(let y=62;y>40&&(data[i(y)]===WATER||data[i(y)]===AIR);y--)data[i(y)]=LOG;data[i(64)]=LOG;}}}
 }
 *dungeonSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,d=dungeonNear(x0,z0)??dungeonNear(x0+CHUNK-1,z0);if(!d)return;
  for(let z=0;z<CHUNK;z++){yield;for(let x=0;x<CHUNK;x++){const c=d.column(x0+x,z0+z);if(c)c.blocks.forEach((b,i)=>{chunk.data[idx(x,c.from+i,z)]=b;});}}
 }
 // 길과 역 옆에는 나무를 심지 않고, 무너진 우주항의 나무는 열에 하나만 남긴다.
 treeScale(x,z){
  if(lightGap(x,z)<16||beomGap(x,z)<16)return 0;
  if(roadDistance(x+.5,z+.5)<VERGE+SLOPE+3||highwayGap(x+.5,z+.5)<4||stationsNear(x,z,x,z,15).some(s=>{const [A,B]=stationCell(s,x,z);return Math.abs(A)<=FOOT.a+3&&B>=FOOT.b0-3&&B<=FOOT.b1+12;}))return 0;
  const r=REGIONS[1];return Math.hypot(x-r.center.x,z-r.center.z)<r.radius+25?.1:1;
 }
 // 도시를 잇는 큰길. 길 너비와 갓길은 평평하게, 그 밖은 한 칸 멀어질 때마다 한 칸까지만 달라지게 깎거나 채운다. 물 위에는 다리를 놓는다.
 *roadSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data;
  if(!roadsIn(x0,z0))return; // 표 한 칸(32)이 청크(16)로 나누어떨어져 한 번만 보면 된다
  for(let z=0;z<CHUNK;z++)for(let x=0;x<CHUNK;x++){
   const wx=x0+x,wz=z0+z,hit=roadHits(wx+.5,wz+.5,VERGE+SLOPE)[0];if(!hit||protectedDistance(wx,wz)<=0)continue;yield;
   const site=Math.min(...SITES.map(s=>Math.hypot(wx-s.x,wz-s.z)-s.radius));if(site<=.3)continue;
   const light=lightGap(wx,wz)<=0||beomGap(wx,wz)<=0;if(light&&hit.d>VERGE)continue;const {h,waterTop}=this.columnInfo(wx,wz),wet=waterTop>h&&!light,{d,s}=hit,y=light?hit.y:bed(wx+.5,wz+.5,hit.y);let top=Math.min(HEIGHT-2,h+22);for(;top>1;top--){const b=data[idx(x,top,z)];if(b!==AIR&&b!==WATER&&!isTree(b))break;}
   if(top<h-1&&protectedDistance(wx,wz)>16&&site>BLEND+1)top=h;
   if(d>VERGE){ // 비탈
    if(wet)continue;const r=Math.floor(d-VERGE)+1,level=Math.max(y-r,Math.min(y+r-1,top));if(level===top)continue;
    const skin=data[idx(x,top,z)]||GRASS;for(let k=top;k<level;k++)data[idx(x,k,z)]=k>level-3?DIRT:STONE;for(let k=level+1;k<=top;k++)data[idx(x,k,z)]=AIR;data[idx(x,level,z)]=[STONE_BRICKS,CUT_SANDSTONE,CITY_BRASS].includes(skin)?GRASS:skin;continue;
   }
   for(let k=y+1;k<=Math.max(top,y+8);k++)data[idx(x,k,z)]=AIR;
   if(wet){if(d>ROAD_HALF+.7)continue;data[idx(x,y-1,z)]=BASALT;if(d>ROAD_HALF-.3)data[idx(x,y+1,z)]=BUILDING;else if(d<1&&s%20<2)for(let k=h;k<y-1;k++)data[idx(x,k,z)]=STONE_BRICKS;}
   else for(let k=Math.min(top,y-3);k<y;k++)if(k>0)data[idx(x,k,z)]=k>y-3?DIRT:STONE;
   data[idx(x,y,z)]=roadTop(d);
   const l=!wet&&lampAt(wx,wz);if(l&&highwayGap(l.lamp.x+.5,l.lamp.z+.5)>1.5){const f=l.lamp.y;if(l.arm===0)for(let k=y+1;k<=f+6;k++)data[idx(x,k,z)]=BUILDING;}
  }
 }
 // 하늘 고속도로와 오르내리는 길. 난간은 두 칸이라 오토바이가 넘어가지 않고, 두 길이 만나는 곳에서는 난간을 연다.
 *highwaySteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data,level=(a,b)=>Math.abs(a.y-b.y)<=1;
  if(!highwaysIn(x0,z0))return;
  for(let z=0;z<CHUNK;z++)for(let x=0;x<CHUNK;x++){
   const wx=x0+x,wz=z0+z,all=highwayHits(wx+.5,wz+.5,8);if(!all.length)continue;yield;
   const roads=roadHits(wx+.5,wz+.5,8),ring=all.find(o=>!o.n),on=all.filter(o=>o.d<=o.way.half&&!(o.n&&(o.s<=.01||o.s>=o.way.length-.01||ring&&ring.d<=RING_HALF&&level(o,ring)||roads.some(r=>r.d<=ROAD_HALF&&level(r,o))))).sort((p,q)=>p.y-q.y);
   if(!on.length)continue;let ground=HEIGHT-2;for(;ground>1;ground--){const b=data[idx(x,ground,z)];if(b!==AIR&&b!==WATER&&!isTree(b))break;}
   const wet=data[idx(x,ground+1,z)]===WATER;
   for(const o of on){
    const {d,s,n}=o,half=o.way.half,edge=half-.9,y=bed(wx+.5,wz+.5,o.y);
    for(let k=y+1;k<=Math.max(ground,y+5);k++)data[idx(x,k,z)]=AIR;
    data[idx(x,y,z)]=BASALT;if(y-1>ground)data[idx(x,y-1,z)]=BASALT;
    const open=n?ring&&ring.d<=RING_HALF+.5&&level(o,ring)||roads.some(r=>r.d<=VERGE&&level(r,o)):all.some(q=>q.n&&q.d<=RAMP_HALF-.9&&Math.abs(q.y-o.y)<=2);
    if(d>edge&&!open){data[idx(x,y+1,z)]=BUILDING;data[idx(x,y+2,z)]=BUILDING;} // 난간의 겉모습은 buildings.js의 sweep이 그린다
    if(y-ground<=5&&!wet&&!roads.some(r=>r.d<=VERGE)){for(let k=ground+1;k<y;k++)data[idx(x,k,z)]=STONE_BRICKS;continue;}
    // 24칸마다 받침 기둥. 아래로 다른 길이 지나가거나 역, 도시, 던전 문이 있으면 세우지 않는다.
    const q=s%24;if(q<2&&y-3>ground&&o===on[0]&&!(o.way===BRIDGE&&s>SPAN[0]&&s<SPAN[1]||o.way===SEA_BRIDGE&&s>SEA_SPAN[0]&&s<SEA_SPAN[1])){
     if(y-2>ground&&d<edge)data[idx(x,y-2,z)]=BASALT;
     const c=alongWay(o.way,s-q+1,_c);if(d>1.6||roadDistance(c.x,c.z)<VERGE+2||highwayHits(c.x,c.z,8).some(p=>p.n!==n&&p.y<y-2)||SITES.some(t=>Math.hypot(c.x-t.x,c.z-t.z)<t.radius+4)||protectedDistance(Math.floor(c.x),Math.floor(c.z))<3)continue;
     for(let k=ground+1;k<y-2;k++)data[idx(x,k,z)]=k%9===0?n?CITY_GREEN:CITY_PURPLE:STONE_BRICKS;
    }
   }
  }
 }
 // 라이트 대교와 해협 대교의 주탑, 다릿발
 *bridgeSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data;if(!highwaysIn(x0,z0))return;const all=lightGap(x0+CHUNK/2,z0+CHUNK/2)<=130?BRIDGE_CELLS:x0<-190&&x0>-1100?SEA_BRIDGE_CELLS:null;if(!all)return;yield;
  for(let z=0;z<CHUNK;z++)for(let x=0;x<CHUNK;x++){const list=all.get((x0+x)+','+(z0+z));if(list)for(const [lo,hi]of list)for(let y=lo;y<=Math.min(HEIGHT-2,hi);y++){const b=data[idx(x,y,z)];if(b===AIR||b===WATER)data[idx(x,y,z)]=BUILDING;}}
 }
 // 라이트 시티의 땅. 둥그스름한 터를 평평하게 고르고 바다 쪽은 부두로 메운다. 바깥 14칸은 한 칸씩 이어지는 비탈이다.
 *lightSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data,floor=LIGHT.floor,town=townOf(LIGHT.id),cx=Math.floor(LIGHT.camp.x),cz=Math.floor(LIGHT.camp.z);if(lightGap(x0+CHUNK/2,z0+CHUNK/2)>CHUNK+16)return;
  for(let z=0;z<CHUNK;z++){yield;for(let x=0;x<CHUNK;x++){
   const wx=x0+x,wz=z0+z,out=Math.ceil(lightGap(wx,wz));if(out>14)continue;const {h,waterTop}=this.columnInfo(wx,wz),wet=waterTop>h,at=y=>idx(x,y,z);if(out>0&&wet)continue;
   const level=out>0?Math.max(floor-out,Math.min(floor+out,h)):floor,skin=data[at(h)];if(out>0&&level===h)continue;
   for(let y=level+1;y<=Math.min(HEIGHT-2,Math.max(h,level)+20);y++)data[at(y)]=AIR;for(let y=Math.min(h,level);y<level;y++)data[at(y)]=wet?STONE_BRICKS:y>level-3?DIRT:STONE;
   if(out>0){data[at(level)]=skin||GRASS;continue;}
   // 가장자리 산책길. 바다 쪽에는 난간을 두른다.
   if(out>-6){data[at(level)]=out>-1?CITY_BRASS:out===-5?CITY_BRASS:(wx+wz)%5?CUT_SANDSTONE:STONE_BRICKS;if(out>-1&&wet)data[at(level+1)]=GLASS;const prop=PROP_CELLS.get(wx+','+wz);if(prop)for(let k=1;k<=prop;k++)data[at(level+k)]=BUILDING;continue;}
   const dx=wx-cx,dz=wz-cz,px=wx+.5-LIGHT_PARK.x,pz=wz+.5-LIGHT_PARK.z,ring=Math.round(Math.hypot(wx-LIGHT.x+Math.sin(wz*.09)*3,wz-LIGHT.z+Math.sin(wx*.08)*3))%9,prop=PROP_CELLS.get(wx+','+wz);data[at(level)]=ring?STONE_BRICKS:CUT_SANDSTONE;if(prop)for(let k=1;k<=prop;k++)data[at(level+k)]=BUILDING;
   if(Math.hypot(px,pz)<LIGHT_PARK.radius+.6){ // 공원: 잔디, 연못, 산책길, 나무
    const pond=Math.hypot(px/5.4,pz/4.2);data[at(level)]=pond<1?WATER:pond<1.35?SAND:Math.abs(Math.hypot(px,pz)-7.4)<.8||Math.abs(px)<1&&pz>4?CUT_SANDSTONE:GRASS;if(pond<1){data[at(level-1)]=WATER;data[at(level-2)]=SAND;}
    for(const [tx,tz]of[[-7,-7],[6,-7],[-7,6],[7,5],[0,-9],[-9,0],[9,0]]){const a=wx-Math.floor(LIGHT_PARK.x)-tx,b=wz-Math.floor(LIGHT_PARK.z)-tz,r=Math.hypot(a,b);if(!a&&!b)for(let k=1;k<=4;k++)data[at(level+k)]=LOG;if(r<2.6)for(let k=3;k<=6;k++)if(Math.hypot(r,(k-4.6)*1.1)<2.5&&!data[at(level+k)])data[at(level+k)]=LEAVES;}
   }
   if(Math.abs(dx)<=11&&Math.abs(dz)<=11){const {out:o,side:s}=town,u=dx*o[0]+dz*o[1],v=dx*s[0]+dz*s[1];data[at(level)]=townFloor(u,v,noise(wx,wz),7);for(let k=1;k<=TOWN_TOP;k++){const b=townBlock(u,v,k,7);if(b)data[at(level+k)]=b;}}
  }}
 }
 // 범 시티의 땅: 박석을 깐 평평한 터, 네온 물길, 성벽, 궁궐 담장과 거리의 물건
 *beomSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data,floor=BEOM.floor,town=townOf(BEOM.id),cx=Math.floor(BEOM.camp.x),cz=Math.floor(BEOM.camp.z);if(beomGap(x0+CHUNK/2,z0+CHUNK/2)>CHUNK+16)return;const {cells}=beom();
  for(let z=0;z<CHUNK;z++){yield;for(let x=0;x<CHUNK;x++){
   const wx=x0+x,wz=z0+z,px=wx+.5,pz=wz+.5,out=Math.ceil(beomGap(px,pz));if(out>14)continue;const {h,waterTop}=this.columnInfo(wx,wz),wet=waterTop>h,at=y=>idx(x,y,z);if(out>0&&wet)continue;
   const level=out>0?Math.max(floor-out,Math.min(floor+out,h)):floor,skin=data[at(h)];if(out>0&&level===h)continue;
   for(let y=level+1;y<=Math.min(HEIGHT-2,Math.max(h,level)+20);y++)data[at(y)]=AIR;for(let y=Math.min(h,level);y<level;y++)data[at(y)]=wet?STONE_BRICKS:y>level-3?DIRT:STONE;
   if(out>0){data[at(level)]=skin||GRASS;continue;}
   if(wallAt(px,pz)){data[at(level)]=STONE_BRICKS;for(let k=1;k<=7;k++)data[at(level+k)]=BUILDING;continue;}
   const dx=wx-cx,dz=wz-cz,canal=canalDistance(px,pz),palace=inPalace(px,pz),prop=cells.get(wx+','+wz),tower=Math.hypot(px-PAGODA.x,pz-PAGODA.z);
   const pond=palace&&Math.abs(px-BEOM.x+24)<10&&Math.abs(pz-BEOM.z+97)<11.5;
   if(pond||canal<4&&roadDistance(px,pz)>VERGE+.3){data[at(level)]=WATER;data[at(level-1)]=WATER;data[at(level-2)]=SAND;if(!pond)continue;}
   else if(palace){const mid=Math.abs(px-BEOM.x),path=mid<3.2&&pz<BEOM.z-58;data[at(level)]=path?mid<1.1?CUT_SANDSTONE:STONE_BRICKS:pz>BEOM.z-79||mid<16?noise(wx>>1,wz>>1)<.5?STONE_BRICKS:CUT_SANDSTONE:mid>34||pz<BEOM.z-106?GRASS:SAND;if(fenceAt(px,pz))for(let k=1;k<=4;k++)data[at(level+k)]=BUILDING;}
   else data[at(level)]=tower<14.5?Math.abs(tower-12.6)<.7?CITY_BRASS:CUT_SANDSTONE:canal<7.4?(wx&3)?CUT_SANDSTONE:PLANKS:out>-7?(wx+wz)%4?STONE_BRICKS:COBBLE:noise(wx>>1,wz)<.2?CUT_SANDSTONE:noise(wx,wz>>1)<.12?COBBLE:STONE_BRICKS;
   if(prop)for(let k=1;k<=prop;k++)data[at(level+k)]=BUILDING;
   if(Math.abs(dx)<=11&&Math.abs(dz)<=11){const {out:o,side:s}=town,u=dx*o[0]+dz*o[1],v=dx*s[0]+dz*s[1];data[at(level)]=townFloor(u,v,noise(wx,wz),BEOM.id);for(let k=1;k<=TOWN_TOP;k++){const b=townBlock(u,v,k,BEOM.id);if(b)data[at(level+k)]=b;}}
  }}
 }
 // 전철역, 선로 기둥, 열차가 지나갈 빈자리. 역 건물 둘레의 땅만 평평하게 고르고 나머지 땅은 그대로 둔다.
 *railSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,x1=x0+CHUNK-1,z1=z0+CHUNK-1,data=chunk.data,set=(x,y,z,b)=>{if(y>0&&y<HEIGHT)data[idx(x-x0,y,z-z0)]=b;};
  const topOf=(x,z,from=HEIGHT-1)=>{let y=Math.min(from,HEIGHT-1);for(;y>1;y--){const b=data[idx(x-x0,y,z-z0)];if(b!==AIR&&!isTree(b))break;}return y;};
  for(const s of stationsNear(x0,z0,x1,z1,15))for(let z=z0;z<=z1;z++){yield;for(let x=x0;x<=x1;x++){
   const [A,B]=stationCell(s,x,z),U=A<0?-1-A:A,under=U<=19&&B>=-3&&B<=(s.kind==='view'?22:16);let base=s.platform-14;
   if(s.ground){
    const {a0,a1,b1}=s.hall,d=Math.max(0,a0-A,A-a1,1-B,B-b1),floor=s.ground-1;
    // 고르는 땅이 큰길, 도시, 광장을 파고들지 않게 한다.
    if(d>0&&d<=APRON&&!under&&(roadDistance(x+.5,z+.5)<=VERGE||protectedDistance(x,z)<=0||SITES.some(q=>Math.hypot(x-q.x,z-q.z)<=q.radius+.3)))continue;
    if(d>APRON&&!under)continue;
    const h=topOf(x,z,s.ground+18);base=h+1;
    if(d<=APRON){
     const level=d?Math.max(floor-d,Math.min(floor+d,h)):floor,surface=data[idx(x-x0,h,z-z0)],wet=surface===WATER;
     if(!wet||!d){
      for(let y=h;y<level;y++)set(x,y,z,y>level-3?DIRT:STONE);for(let y=level+1;y<=Math.max(h,floor+HALL_TOP+(d?4:6));y++)set(x,y,z,AIR);
      if(!d)set(x,level,z,A===0&&B>=17||B===17&&A>=-4&&A<=4?s.line?CITY_GREEN:CITY_BRASS:(A+B)%3?STONE_BRICKS:CUT_SANDSTONE);else if(level!==h)set(x,level,z,surface===AIR||wet?GRASS:surface);
      if(d&&level===h&&isTree(data[idx(x-x0,h+1,z-z0)]))set(x,h+1,z,AIR);base=level+1;
      for(let k=1;k<=2;k++)if(level-k>0&&data[idx(x-x0,level-k,z-z0)]===AIR)set(x,level-k,z,STONE);
     }}
    if(under||d<=APRON)for(let y=base;y<s.platform-1;y++)if(isTree(data[idx(x-x0,Math.min(HEIGHT-1,y),z-z0)]))set(x,y,z,AIR);
   }else base=stationOf(s.transfer).platform;
   if(under||s.ground&&inHall(s,A,B))for(let y=base;y<=s.platform+CANOPY+1;y++){const b=stationBlock(s,A,B,y);if(b!==undefined)set(x,y,z,b);}
  }}
  for(const p of pylonsNear(x0,z0,x1,z1)){yield;for(let z=Math.max(z0,Math.floor(p.z)-8);z<=Math.min(z1,Math.floor(p.z)+8);z++)for(let x=Math.max(x0,Math.floor(p.x)-8);x<=Math.min(x1,Math.floor(p.x)+8);x++){if(pylonBlock(p,x,z,p.top-1)===undefined&&!p.legs.some(l=>Math.abs(x-l.x)+Math.abs(z-l.z)<=1))continue;
   for(let y=p.legs.some(l=>Math.abs(x-l.x)+Math.abs(z-l.z)<=1)?topOf(x,z,p.top-3)+1:p.top-2;y<p.top;y++){const b=pylonBlock(p,x,z,y);if(b!==undefined)set(x,y,z,b);}}}
  // 열차가 지나는 자리는 항상 비운다. 가까이 선 건물의 모서리가 걸리지 않게 하는 안전 장치다.
  const p={};for(let l=0;l<LINES.length;l++){yield;for(let s=0;s<LINES[l].length;s+=1.2){poseAt(s,l,p);if(p.x<x0-3||p.x>x1+4||p.z<z0-3||p.z>z1+4)continue;
   for(let z=Math.max(z0,Math.floor(p.z-2.6));z<=Math.min(z1,Math.floor(p.z+2.6));z++)for(let x=Math.max(x0,Math.floor(p.x-2.6));x<=Math.min(x1,Math.floor(p.x+2.6));x++){if(Math.abs((x+.5-p.x)*Math.cos(p.yaw)-(z+.5-p.z)*Math.sin(p.yaw))>=2.45)continue;for(let y=Math.ceil(p.y-1.6);y<=p.y+4;y++)set(x,y,z,AIR);}}}
 }
 // 구역 원 바깥의 네온 도시. 막힌 건물이라 사람과 몬스터는 사이의 골목으로 다닌다.
 *citySteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data;
  for(const b of buildingsIn(this,x0,z0,x0+CHUNK-1,z0+CHUNK-1)){yield;
   for(let z=Math.max(z0,b.z-b.reach);z<=Math.min(z0+CHUNK-1,b.z+b.reach);z++)for(let x=Math.max(x0,b.x-b.reach);x<=Math.min(x0+CHUNK-1,b.x+b.reach);x++){
    const top=Math.min(HEIGHT-2,b.floor+b.top);if(!b.hang&&!(b.venue?b.foot(x,z):b.solid(x,z,1)))continue; // 건물이 닿지 않는 칸은 땅을 그대로 둔다. 들어가는 건물은 1층이 비어 있어서 바닥 넓이를 보고, 하늘 다리는 땅에 닿지 않는다
    const {h}=this.columnInfo(x,z);if(!b.hang)for(let y=b.floor-12;y<=b.floor;y++)if(y>=Math.min(h,b.floor)||y>0&&data[idx(x-x0,y,z-z0)]===AIR)data[idx(x-x0,y,z-z0)]=STONE_BRICKS;
    for(let y=b.floor+1;y<=top;y++){const at=idx(x-x0,y,z-z0);if(b.solid(x,z,y-b.floor))data[at]=BUILDING;else if(isTree(data[at]))data[at]=AIR;}
   }}
 }
 // 가장 높은 건물의 입구. 문 틀을 건물 앞벽에 붙여 세우고, 비탈진 앞마당을 한 칸 차이로 이어지게 채운다. 건물 벽은 건드리지 않는다.
 *towerSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,gx=Math.floor(TOWER_GATE.x),gz=Math.floor(TOWER_GATE.z),floor=TOWER_GATE.y-1,data=chunk.data;
  if(gx+10<x0||gx-10>x0+CHUNK-1||gz+3<z0||gz-9>z0+CHUNK-1)return;yield;
  for(let z=Math.max(z0,gz-9);z<=Math.min(z0+CHUNK-1,gz+3);z++)for(let x=Math.max(x0,gx-10);x<=Math.min(x0+CHUNK-1,gx+10);x++){
   const a=x-gx,b=gz-z,side=Math.abs(a),d=Math.max(0,side-5,b-3),level=floor-d,{h}=this.columnInfo(x,z);
   for(let y=h;y<level;y++)data[idx(x-x0,y,z-z0)]=y>level-3?DIRT:STONE;if(h<level)data[idx(x-x0,level,z-z0)]=GRASS;
   if(d)continue;data[idx(x-x0,floor,z-z0)]=side===3?CITY_BRASS:side<3?BASALT:STONE_BRICKS;
   for(let k=1;k<=8;k++){const q=b>-4?gateBlock(a,b,k,[BASALT,CITY_PURPLE]):null;if(q)data[idx(x-x0,floor+k,z-z0)]=q;}
  }
 }
 *siteSteps(chunk){
  const x0=chunk.cx*CHUNK,z0=chunk.cz*CHUNK,data=chunk.data;
  const near=(x,z,r)=>Math.hypot(Math.max(x0-x,0,x-x0-CHUNK+1),Math.max(z0-z,0,z-z0-CHUNK+1))<=r;
  const sites=SITES.filter(s=>near(s.x,s.z,s.radius+BLEND+1)),paint=PAINTED.find(r=>near(r.center.x,r.center.z,r.radius+8));
  if(!sites.length&&!paint)return;if(paint?.id===5)this.burnTrees(chunk,paint);
  for(let z=0;z<CHUNK;z++){yield;for(let x=0;x<CHUNK;x++){
   const wx=x0+x,wz=z0+z,{h}=this.columnInfo(wx,wz);if(protectedDistance(wx,wz)<=0)continue;
   if(paint){const d=Math.hypot(wx-paint.center.x,wz-paint.center.z),ground=data[idx(x,h,z)];
    if(d<paint.radius+8&&(ground===GRASS||[5,6,11].includes(paint.id)&&[DIRT,STONE,SAND,GRAVEL].includes(ground))){const n=noise(wx>>1,wz>>1)*.6+noise(wx,wz)*.4,edge=Math.max(0,(d-paint.radius)/8),b=n>edge*.9+(paint.id>4&&paint.id<7?-.1:.12)?PAINT[paint.id](n,wx,wz,ground):null;if(b!==null)data[idx(x,h,z)]=b;}}
   // 도시와 문이 붙어 있으므로 한 칸은 가장 가까운 자리 하나만 다듬는다.
   const away=s=>Math.max(0,Math.hypot(wx-s.x,wz-s.z)-s.radius-.3),s=sites.reduce((a,b)=>!a||away(b)<away(a)||away(b)===away(a)&&b.kind==='gate'?b:a,null);
   if(s){
    const dx=wx-s.x,dz=wz-s.z,d=away(s);if(d>BLEND)continue;
    const reach=Math.floor(d),level=Math.max(s.floor-reach,Math.min(s.floor+reach,h)),surface=data[idx(x,h,z)];
    const wet=data[idx(x,Math.min(HEIGHT-1,h+1),z)]===WATER;if(d>0&&(level===h||wet))continue;
    const top=[GRASS,SNOW_GRASS,SNOW,STONE,GRAVEL,COBBLE,DIRT,SAND,SANDSTONE,BASALT,MAGMA,CORAL].includes(surface)?surface:GRASS;
    for(let y=level+1;y<HEIGHT;y++){const b=data[idx(x,y,z)];if(b!==AIR)data[idx(x,y,z)]=AIR;else if(y>h+16)break;}
    for(let y=Math.min(h,level);y<level;y++)data[idx(x,y,z)]=y>level-3?DIRT:STONE;
    data[idx(x,level,z)]=top;
    if(d>0)continue;
    if(s.kind==='camp'){const {out,side}=s.town,u=dx*out[0]+dz*out[1],v=dx*side[0]+dz*side[1];data[idx(x,s.floor,z)]=townFloor(u,v,noise(wx,wz),s.region);
     for(let k=1;k<=TOWN_TOP;k++){const b=townBlock(u,v,k,s.region);if(b)data[idx(x,s.floor+k,z)]=b;}}
    else{const [fx,fz]=s.facing,a=fz?dx:dz,b=fz?dz*fz:dx*fx;if(Math.abs(a)<=2)data[idx(x,s.floor,z)]=s.blocks[0];for(let k=1;k<=9;k++){const q=gateBlock(a,b,k,s.blocks);if(q)data[idx(x,s.floor+k,z)]=q;}}
   }
  }}
 }
 // 핵융합 지대의 나무는 잎이 모두 탔다. 줄기에 붙은 잎 몇 개만 가지로 남기고, 지나다닐 때 머리에 걸리는 높이에는 남기지 않는다.
 burnTrees(chunk,{center,radius}){
  const data=chunk.data,found=[];
  for(let i=data.indexOf(LEAVES,CHUNK*CHUNK);i>=0;i=data.indexOf(LEAVES,i+1)){
   const x=i%CHUNK,z=(i/CHUNK|0)%CHUNK,y=i/(CHUNK*CHUNK)|0,wx=chunk.cx*CHUNK+x,wz=chunk.cz*CHUNK+z;if(Math.hypot(wx-center.x,wz-center.z)>radius+3)continue;
   const trunk=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>x+a>=0&&x+a<CHUNK&&z+b>=0&&z+b<CHUNK&&data[idx(x+a,y,z+b)]===LOG);found.push([i,trunk&&noise(wx*7+y,wz*5-y)<.3&&y>this.columnInfo(wx,wz).h+3?LOG:AIR]);
  }
  for(const [i,b]of found)data[i]=b;
 }
 // 던전 청크의 꼭짓점 밝기 함수. 섬에서는 null(햇빛 규칙을 쓴다).
 lightFor(cx,cz){
  if(cz*CHUNK<DUNGEON_Z)return null;const x0=cx*CHUNK,z0=cz*CHUNK,d=dungeonNear(x0,z0)??dungeonNear(x0+CHUNK-1,z0);if(!d)return null;
  const lamps=lampsNear(d,x0,x0+CHUNK,z0,z0+CHUNK),out=[1,1,1];return (x,y,z)=>lampLight(d,lamps,x,y,z,out);
 }
}
