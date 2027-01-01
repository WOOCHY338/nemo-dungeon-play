// arms.js — 무기 네 가지, 가게 값, 몬스터가 떨어뜨리는 부품. 규칙과 화면이 같이 쓴다.
import { config } from './balance-config.js';
export const WEAPONS=['sword','axe','spear','hammer'];
export const WEAPON_NAMES={sword:'검',axe:'도끼',spear:'창',hammer:'망치'};
// 가게에서 사는 값. 검은 처음부터 있고 팔 수 없다(무기가 하나도 없으면 안 되므로).
export const WEAPON_PRICE={axe:120,spear:300,hammer:700};
// 구역 번호 순서. 그 구역과 던전의 몬스터가 떨어뜨리고, 암시장에 판다.
export const LOOT=[{name:'깨진 칩',price:4},{name:'구리 전선',price:9},{name:'광섬유 다발',price:13},{name:'냉각 팬',price:18},{name:'과열 코어',price:60},{name:'양자 칩',price:75},{name:'달빛 진주',price:90},{name:'도깨비 방울',price:100},{name:'호랑이 톱니',price:115},{name:'옛 기와 조각',price:130},{name:'바다 철비늘',price:110}];
// 구역(던전) 번호가 떨어뜨리는 부품의 번호
export const lootOf=id=>id==='sea'?10:id>=13?9:id>=9?id-3:Math.min(5,Math.max(0,id-1));
export const LOOT_CHANCE=.3,BOSS_LOOT=3;
// 되팔 때는 산 값과 올리는 데 드는 값을 더한 것의 절반을 받는다.
export const sellPrice=(weapon,tier)=>weapon==='sword'?0:Math.floor((WEAPON_PRICE[weapon]+config.upgrade.weapon.slice(0,tier).reduce((a,b)=>a+b,0))/2);
export const lootValue=loot=>loot.reduce((sum,n,i)=>sum+n*LOOT[i].price,0);
export const owns=(owned,weapon)=>weapon==='sword'||!!owned?.[weapon];
