import { SPECIALS } from './attacks.js';
// 필드 몬스터 수치. 체력은 2026-10-31 값 그대로이고, 레벨과 유형은 2026-12-28에 정했다.
// 공격력, 크레딧, 경험치는 레벨과 유형에서 계산한다(아래 xpAt·MONSTER_TYPES·monsterCombat).
// 몬스터 레벨마다 주는 경험치(1~42). 필드와 던전이 같이 쓴다. 필요 경험치(config.xp)는 저장된 레벨이 달라지므로 바꾸지 않고 이 표로 성장 속도를 정한다.
// 2026-12-28 사용자 지시: 5레벨까지 30분, 6~10레벨 1시간, 11~20레벨 2시간. 21~30레벨도 2시간에 맞췄다. tools/pace.mjs로 재고 test/growth.test.mjs가 검사한다.
export const XP_BY_LEVEL=Object.freeze([2,2,3,3,4, 4,4,4,5,5, 6,6,7,7,7, 8,8,9,9,10, 14,14,15,15,16, 17,18,19,19,20, 26,27,29,30,32, 34,36,38,40,42, 44,46]);
export const xpAt=level=>XP_BY_LEVEL[level-1];
export const FIELD_MONSTER_BALANCE=Object.freeze({
 'sprout-hare':{level:1,type:'fast',hp:35},
 'mine-slime':{level:2,type:'normal',hp:50},
 'cave-bat':{level:4,type:'fast',hp:60},
 'acorn-ram':{level:5,type:'normal',hp:75},
 'coral-crab':{level:7,type:'heavy',hp:95},
 'mushroom-scout':{level:8,type:'normal',hp:85},
 'vine-beast':{level:9,type:'fast',hp:100},
 'vine-alpha':{level:9,type:'fast',hp:200,xpScale:1.75,sizeScale:1.1},
 'shell-turtle':{level:10,type:'heavy',hp:150},
 'moss-boar':{level:11,type:'fast',hp:140},
 'tunnel-archer':{level:12,type:'normal',hp:120},
 'stone-guard':{level:13,type:'heavy',hp:160},
 'stone-captain':{level:13,type:'heavy',hp:320,xpScale:1.75,sizeScale:1.85*1.25/2.06},
 'crystal-crab':{level:14,type:'heavy',hp:200},
 'icicle-penguin':{level:16,type:'fast',hp:220},
 'pebble-tortoise':{level:17,type:'heavy',hp:240},
 'ember-lizard':{level:18,type:'fast',hp:260},
 'basalt-beetle':{level:19,type:'normal',hp:300},
 'frost-cub':{level:20,type:'heavy',hp:360,sizeScale:2},
 'fire-mine-slime':{level:21,type:'normal',hp:370,sizeScale:1.25},
 'fire-cave-bat':{level:22,type:'fast',hp:350,sizeScale:1.2},
 'fire-vine-beast':{level:23,type:'fast',hp:390,sizeScale:1.2},
 'fire-tunnel-archer':{level:24,type:'normal',hp:400,sizeScale:1.15},
 'fire-stone-guard':{level:25,type:'heavy',hp:480,sizeScale:1.2},
 'conch-crab':{level:26,type:'heavy',hp:490},
 'jellyfish':{level:27,type:'normal',hp:460},
 'spike-puffer':{level:28,type:'normal',hp:500},
 'sand-scorpion':{level:30,type:'heavy',hp:590},
 // 던전에만 나온다. 우두머리 수치는 dungeons.js가 정하고 여기서는 크기와 유형만 쓴다.
 'king-octopus':{level:30,type:'heavy',hp:590},
 // 코리아 아일랜드와 바다
 'net-crab':{level:28,type:'heavy',hp:540},
 'lantern-jelly':{level:29,type:'normal',hp:540},
 'iron-turtle':{level:30,type:'heavy',hp:640},
 'tide-puffer':{level:31,type:'normal',hp:610},
 'ghost-flame':{level:31,type:'fast',hp:560},
 'dokkaebi':{level:32,type:'normal',hp:680},
 'bamboo-boar':{level:33,type:'fast',hp:690},
 'mask-dancer':{level:34,type:'normal',hp:730},
 'moon-hare':{level:34,type:'fast',hp:700},
 'snow-ram':{level:35,type:'normal',hp:800},
 'stone-elder':{level:36,type:'heavy',hp:920},
 'tiger-cub':{level:37,type:'fast',hp:860},
 'palace-archer':{level:37,type:'normal',hp:860},
 'palace-guard':{level:38,type:'heavy',hp:1020},
 'fire-haetae':{level:39,type:'heavy',hp:1080},
 'egg-ghost':{level:40,type:'fast',hp:990},
 'guard-tiger':{level:38,type:'fast',hp:1000},
 'chairman':{level:42,type:'normal',hp:1100},
 'iron-shark':{level:20,type:'fast',hp:300},
 'storm-jelly':{level:20,type:'normal',hp:300},
 'mine-puffer':{level:20,type:'normal',hp:300},
 'sea-octopus':{level:20,type:'heavy',hp:340},
 'sea-dragon':{level:30,type:'heavy',hp:3200},
});
// 유형: 피해 배수, 이동 속도(m/s), 공격 준비·회복(틱), 닿는 거리(m). 준비 시간이 짧으면 피해가 작다.
export const MONSTER_TYPES=Object.freeze({
 fast:{power:.75,speed:2.2,windup:32,recovery:70,range:2.2},
 normal:{power:1,speed:1.6,windup:43,recovery:90,range:2.34},
 heavy:{power:1.5,speed:1.4,windup:58,recovery:105,range:2.6},
});
export const UPPER_BALANCE=Object.freeze({power:1.25,gold:2});
export const FIRE_BALANCE=Object.freeze({sizeScale:1.25,hp:1.5,xp:1.75});
export const rawDamage=level=>4+1.3*level;
// 21레벨부터는 세 배를 준다. 4등급부터 장비 값이 커서, 그대로 두면 새 등급을 사기 전에 레벨 30이 된다.
export const goldFor=level=>(2+Math.floor(level/2))*(level>30?4:level>20?3:1);
// 큰 몬스터는 몸이 커서 닿는 거리도 조금 길다. 멈춰서 공격을 시작하는 거리는 판정 거리보다 .4 짧다.
export function monsterCombat(model,upper=false){
 const {level,type}=FIELD_MONSTER_BALANCE[model],t=MONSTER_TYPES[type];
 return {level,type,damage:Math.round(rawDamage(level)*t.power*(upper?UPPER_BALANCE.power:1)*10)/10,gold:goldFor(level)*(upper?UPPER_BALANCE.gold:1),
  speed:t.speed,windup:t.windup,recovery:t.recovery,range:t.range,startRange:t.range-.39,special:SPECIALS[model]??null};
}
export function fieldMonsterStats(model,dimensions,fire=false){
 const values=FIELD_MONSTER_BALANCE[model];
 if(!values)throw new RangeError('Unknown field monster: '+model);
 const scale=(values.sizeScale??1)*(fire?FIRE_BALANCE.sizeScale:1);
 return {hp:Math.round(values.hp*(fire?FIRE_BALANCE.hp:1)),xp:Math.round(xpAt(values.level)*(values.xpScale??1)*(fire?FIRE_BALANCE.xp:1)),
  sizeScale:scale,targetHeight:dimensions.targetHeight*scale,targetWidth:dimensions.targetWidth*scale,targetBase:(dimensions.targetBase??0)*scale};
}
