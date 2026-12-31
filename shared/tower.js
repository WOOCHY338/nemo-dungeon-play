// tower.js — 가장 높은 건물(js/city.js, 가운데 x 64, z 64)의 입구. 마지막 던전(7)으로 들어가는 문이고 규칙과 화면이 같이 쓴다.
// 건물 앞벽은 z 58이고 앞은 북쪽(-z)이다. 문 틀은 js/game-worldgen.js가 세우고, 빛과 이름은 js/places.js가 그린다.
import { GATE_REACH,atGate } from './regions.js';
export const TOWER_DUNGEON=7;
export const TOWER_GATE=Object.freeze({x:64.5,y:67,z:54.5,facing:Object.freeze([0,-1])});
// 다른 던전 문(atGate)과 같은 거리에서 들어갈 수 있다.
export const nearTower=p=>Math.hypot(p.x-TOWER_GATE.x,p.z-TOWER_GATE.z)<=GATE_REACH&&Math.abs(p.y-TOWER_GATE.y)<4;
// 지금 앞에 선 던전 문의 번호. 문 앞이 아니면 0이다.
export const gateAt=(p,region)=>nearTower(p)?TOWER_DUNGEON:atGate(p,region)?region:0;
