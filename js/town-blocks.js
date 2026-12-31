// town-blocks.js — 도시 한 곳의 건물. (u,v)는 shared/towns.js의 좌표, h는 바닥 위 높이(1부터)다.
// 내 자리가 아니면 undefined, 비워 둘 칸이면 AIR를 돌려준다. 광장(1구역)과 나머지 도시가 같은 배치를 쓴다.
import { AIR, LOG, SPRUCE_LOG, PLANKS, STONE_BRICKS, CUT_SANDSTONE, BRICK, BASALT, SEA_BRICKS, COBBLE, SNOW, CITY_WINDOW, CITY_ROOF, CITY_BRASS, CITY_GEAR, CITY_GREEN, CITY_PURPLE } from './blocks.js';
export const TOWN_TOP=20;
// 구역마다 벽돌과 유리 색이 다르다.
const LOOKS={1:[BRICK,CITY_GREEN],2:[STONE_BRICKS,CITY_GREEN],3:[CUT_SANDSTONE,CITY_PURPLE],4:[STONE_BRICKS,CITY_PURPLE],5:[BASALT,CITY_PURPLE],6:[SEA_BRICKS,CITY_GREEN]};
// 가게: a는 옆(-4~4), b는 안쪽으로 들어간 깊이(0~4). 앞은 계산대가 놓인 창구다.
function shop(a,b,h,kind,main,glass){
  const A=Math.abs(a);
  if(b===-1)return A<=3&&h===4?(a&1?CITY_ROOF:BRICK):undefined; // 차양
  if(b<0||b>4||A>4)return undefined;
  if(A<=2&&b<=1&&h<=3)return h===1&&b===0?(A===2?CITY_BRASS:PLANKS):AIR;
  if(A<=2&&b===2&&h<=3)return PLANKS;
  if(h<=7){const edge=A===4||b===0||b===4;if(!edge)return main;if(h===4||h===7)return CITY_BRASS;if(A===4&&(b===0||b===4))return CUT_SANDSTONE;return h>4&&(A===4?b===2:A%2===1)?CITY_WINDOW:main;}
  if(h===8)return A===4||b===0||b===4?AIR:CITY_ROOF;
  if(kind==='smith'){for(const [x,top]of[[-3,14],[3,11]])if(a===x&&b===3&&h<=top)return h===top?CITY_BRASS:LOG;return a===0&&b===1&&h<=10?(h===10?CITY_BRASS:CITY_GEAR):AIR;}
  const r=a*a+(b-2)**2;if(r<=5&&h<=13)return h===9||h===13?CITY_BRASS:glass;if(r<=2&&h===14)return CITY_ROOF;return a===3&&b===3&&h<=12?LOG:AIR;
}
// 네 칸짜리 네모 건물. p,q는 0~3. clock이면 환풍기가 달린 높은 탑이다.
function house(p,q,h,H,main,glass,clock){
  if(p<0||p>3||q<0||q>3)return undefined;const edge=p===0||p===3||q===0||q===3,corner=(p===0||p===3)&&(q===0||q===3);
  if(h<=H){if(!edge)return main;if(h===H||h%5===0)return CITY_BRASS;if(corner)return CUT_SANDSTONE;if(clock&&h>=H-3)return CITY_GEAR;return h%5===3||h%5===2&&clock?CITY_WINDOW:main;}
  if(h===H+1)return CITY_ROOF;if(edge)return AIR;if(h===H+2)return CITY_ROOF;if(h===H+3)return clock?glass:AIR;return clock&&h<=H+5&&p===1&&q===1?LOG:AIR;
}
export function townBlock(u,v,h,region){
  const [main,glass]=LOOKS[region],plaza=region===1;
  const b=shop(u,-7-v,h,'smith',main,glass)??shop(v,u-7,h,'store',main,glass)??house(u-5,v+8,h,14,main,glass,true)??house(u-5,v-5,h,7,main,glass,false);if(b!==undefined)return b;
  if(!plaza){const c=house(u+8,v+8,h,8,main,glass,false)??house(u+8,v-5,h,5,main,glass,false);if(c!==undefined)return c;if(u===0&&v===0&&h===1)return CITY_BRASS;} // 가운데는 화로
  // 사냥터로 나가는 도시 문
  if(u===-10&&Math.abs(v)<=5){const V=Math.abs(v);if(V===5&&h<=7)return h===7?glass:h===1||h===6?CITY_BRASS:SPRUCE_LOG;if(h===6)return CITY_BRASS;if(h===7&&V<=2)return V===0?CITY_GEAR:CITY_ROOF;}
  return undefined;
}
export const townFloor=(u,v,n,region)=>{const r=Math.hypot(u,v);return Math.abs(u)<=1||Math.abs(v)<=1?CUT_SANDSTONE:r>3.5&&r<4.6?CITY_BRASS:region===4&&n<.3?SNOW:n<.35?COBBLE:STONE_BRICKS;};
