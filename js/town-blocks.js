// town-blocks.js — 도시 한 곳의 건물. (u,v)는 shared/towns.js의 좌표, h는 바닥 위 높이(1부터)다.
// 내 자리가 아니면 undefined, 비워 둘 칸이면 AIR를 돌려준다. 광장(1구역)과 나머지 도시, 라이트 시티의 광장이 같은 배치를 쓴다.
// 건물 칸은 막기만 하고 보이지 않는다(BUILDING). 겉모습은 townHouses와 shopsOf를 buildings.js가 그린다.
import { AIR, COBBLE, STONE_BRICKS, CUT_SANDSTONE, SNOW, CITY_BRASS, BUILDING } from './blocks.js';
import { KOREAN,giwa,TILE_COLORS } from './korea-shapes.js';
import { MAKERS,tier,RIBBON,FLATS,FINS,GLASSY,NEONS } from './building-shapes.js';
export const TOWN_TOP=20;
// 구역마다 벽과 네온 색이 다르다: [벽, 네온, 둘째 네온]
const LOOKS={1:[0x70727e,0,1],2:[0x7a8494,0,2],3:[0x84604e,1,2],4:[0x8c98a8,3,0],5:[0x5c5058,1,2],6:[0x587078,0,1],7:[0xa6a29c,2,1],9:[0x4c6c70,0,2],10:[0x5c664c,1,0],11:[0x949cac,0,3],12:[0x7a4a3a,2,1],13:[0x8a3430,2,1]};
// 코리아 아일랜드의 마을은 기와를 얹은 한옥이다.
const old=region=>region>7;
const look=id=>{const [main,a,b]=LOOKS[id];return {main,neon:NEONS[a],neon2:NEONS[b]};};
// 네 칸짜리 건물 [u, v, 높이, 큰길 쪽을 보는 방향, 창 무늬]. 자리는 첫 칸이다.
// 다섯째 자리 (5,5)에는 탈것 가게가 있다.
const HOUSES=[[5,-8,16,RIBBON],[-8,-8,10,FINS],[-8,5,7,RIBBON]];
const housesOf=region=>region===1?HOUSES.slice(0,1):HOUSES;
// 가게: a는 옆(-4~4), b는 안쪽으로 들어간 깊이(0~4). 앞은 계산대가 놓인 창구다.
function shop(a,b,h){const A=Math.abs(a);if(b<0||b>4||A>4)return undefined;return h>8||A<=2&&b<=1&&h<=3&&!(h===1&&b===0)?AIR:BUILDING;}
// 탈것 가게: u는 5~8, v는 5~8. 앞(u=5)은 계산대가 놓인 창구다.
const dealer=(u,v,h)=>u<5||u>8||v<5||v>8?undefined:h>4||u<=6&&v>5&&v<8&&h<=3&&!(h===1&&u===5)?AIR:BUILDING;
export function townBlock(u,v,h,region){
  const d=dealer(u,v,h);if(d!==undefined)return d;
  const b=shop(u,-7-v,h)??shop(v,u-7,h);if(b!==undefined)return b;
  for(const [x,z,H]of housesOf(region))if(u>=x&&u<x+4&&v>=z&&v<z+4)return h<=H?BUILDING:AIR;
  return region!==1&&u===0&&v===0&&h===1?CITY_BRASS:undefined; // 가운데는 화로
}
export const townFloor=(u,v,n,region)=>{const r=Math.hypot(u,v);return Math.abs(u)<=1||Math.abs(v)<=1?CUT_SANDSTONE:r>3.5&&r<4.6?CITY_BRASS:region===4&&n<.3?SNOW:n<.35?COBBLE:STONE_BRICKS;};
// ---------- 겉모습 ----------
export function townHouses(town){
  return housesOf(town.region).map(([x,z,H,kind],i)=>{const c=town.at(x+1.5,z+1.5),spec={w:2,d:2,H:old(town.region)?i===0?24:i*5+2:H,kind,r:((town.region*7+i*5)%16)/16,...look(town.region)};return {cx:c.x,cz:c.z,floor:c.y-1,face:[-town.out[0],-town.out[1]],spec,...(old(town.region)?(i===0?KOREAN.pagoda:KOREAN.hanok)(i?{...spec,w:2.6,d:2.6}:{...spec,w:2.7,d:2.7}):MAKERS.house(spec))};});
}
// 가게 겉모습을 그리는 함수들. 창구 앞이 v가 +인 쪽이고 몸통은 v .5에서 -4.5까지다.
export function shopsOf(town){
  const q={r:town.region/16,...look(town.region)};
  return town.shops.map(s=>shell=>{
    const c=town.at(s.u,s.v),smith=s.kind==='smith',neon=smith?q.neon:q.neon2,DARK=0x1b1d28,STEEL=0x5c6278;shell.at(c.x,c.y,c.z,s.facing,{...q,neon});
    if(old(town.region))giwa(shell,{y:s.kind==='rides'?4.35:8.5,v:s.kind==='rides'?-1.5:-2,w:s.kind==='rides'?3.1:5.9,d:s.kind==='rides'?3:3.9,rise:s.kind==='rides'?.5:2.6,stop:s.kind==='rides'?.3:1,lift:.8,color:TILE_COLORS[town.region%4],neon});
    if(s.kind==='rides'){ // 제트 모터스: 낮은 진열장. 지붕의 둥근 받침에서 팔고 있는 탈것이 돈다(keepers.js).
      shell.tier(tier(0,3.7,2,.95,.3,{v:-2.5,kind:GLASSY})).tier(tier(3.6,4,2.15,2.1,.35,{v:-1.5,color:STEEL})).tier(tier(3.74,3.86,2.2,2.15,.4,{v:-1.5,color:q.neon,glow:.95,slim:true}));
      for(const e of[-1,1])shell.box(e*1.75,1.8,-.5,.5,3.6,1.9,0x8e929e).box(e*1.75,.16,-.5,.62,.32,2.02,0x343a4e).box(e*1.75,1.8,.48,.14,3.4,.08,q.neon2,{glow:.95});
      shell.box(0,.5,0,3,1,.8,STEEL).box(0,1.03,.05,3.1,.1,1,0xf4f2ff).box(0,.55,.42,2.7,.1,.04,q.neon,{glow:.95}).tube(0,4.15,-1.5,1.7,.3,DARK,{sides:28}).hoop(0,4.3,-1.5,1.62,.07,q.neon2);return;
    }
    for(const e of[-1,1])for(const k of[-.82,.82])shell.box(e*3.5+k,2,.55,.26,4,.2,0x343a4e);for(const e of[-1,1])shell.box(e*3.5,.2,.56,1.9,.4,.16,0x50545f).box(e*3.5,2.3,.53,1.3,1.5,.08,0x1a1c26).box(e*3.5,2.3,.58,1.16,1.34,.02,0xb98a54,{glow:.55}).box(e*3.5,2.3,.6,.05,1.4,.04,0x1a1c26).box(e*3.5,2.5,.6,1.2,.05,.04,0x1a1c26).box(e*3.5,1.5,.64,1.5,.08,.24,0x50545f);
    for(const e of[-1,1])shell.tier(tier(0,4,1,2.5,.35,{u:e*3.5,v:-2})).box(e*2.62,2,.42,.14,3.4,.14,neon,{glow:.95});
    shell.tier(tier(0,4,2.6,1.5,.1,{v:-3,color:DARK})).tier(tier(4,8,4.5,2.5,.7,{v:-2,kind:GLASSY})).tier(tier(3.85,4.3,4.66,2.66,.8,{v:-2,color:0x343a4e})).tier(tier(4.02,4.14,4.72,2.72,.8,{v:-2,color:neon,glow:.95,slim:true})).tier(tier(8,8.5,4.65,2.65,.8,{v:-2,color:STEEL}));
    shell.box(0,.5,0,4.9,1,.8,STEEL).box(0,1.03,.05,5,.1,1,0xf4f2ff).box(0,.55,.42,4.4,.1,.04,neon,{glow:.95});
    for(let i=-3;i<=3;i++)shell.box(i*1.05,3.72,1.15,1.05,.06,1.5,i%2?0xcfcbc2:q.cloth??0x8c3a40,{rx:.3}).box(i*1.05,3.42,1.86,1.05,.26,.05,i%2?0xcfcbc2:q.cloth??0x8c3a40); // 줄무늬 차양
    if(old(town.region)){for(let i=-3;i<=3;i++)shell.tube(i*1.3,7.4,.95,.2,.44,i%2?0xff4a5a:0x36a8ff,{sides:8,glow:.9});return;}
    if(smith){shell.tube(-2.8,10,-3.2,.42,4,STEEL).tube(-2.8,12,-3.2,.55,.4,neon,{glow:.9}).tube(2.9,9.4,-3,.34,2.6,STEEL).hoop(0,10,-1.8,1.35,.24,neon,1);}
    else shell.tube(0,8.9,-2,1.9,.8,STEEL,{sides:16}).ball(0,10,-2,1.75,neon,.8).hoop(0,10,-2,2.4,.12,0xf4f2ff).tube(3.2,10.4,-3.4,.07,4,0x9aa4d0);
  });
}
