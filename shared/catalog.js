import { fieldMonsterStats, monsterCombat } from './monster-balance.js';
import { SPECIALS } from './attacks.js';
export const FIELD_SPECIES=Object.freeze({
 'mine-slime':{name:'형광 슬라임',targetHeight:.85,targetWidth:1},
 'vine-beast':{name:'케이블짐승',targetHeight:1.29,targetWidth:1.1},
 'vine-alpha':{name:'케이블짐승 우두머리',targetHeight:1.82,targetWidth:1.25},
 'stone-guard':{name:'경비 로봇',targetHeight:1.85,targetWidth:.9},
 'stone-captain':{name:'경비대장 로봇',targetHeight:2.06,targetWidth:1.1},
 'tunnel-archer':{name:'저격 로봇',targetHeight:1.69,targetWidth:.85},
 'cave-bat':{name:'감시 박쥐',targetHeight:1.44,targetBase:.8,targetWidth:1.35},
});
export const REGIONAL_SPECIES=Object.freeze({
 'sprout-hare':{name:'배터리토끼',targetHeight:1.2,targetWidth:.9},
 'acorn-ram':{name:'볼트산양',targetHeight:1.25,targetWidth:1.1},
 'mushroom-scout':{name:'정찰 로봇',targetHeight:1.45,targetWidth:1},
 'moss-boar':{name:'고철멧돼지',targetHeight:1.05,targetWidth:1.1},
 'crystal-crab':{name:'광섬유게',targetHeight:1.05,targetWidth:1.55},
 'pebble-tortoise':{name:'장갑거북',targetHeight:1.05,targetWidth:1.2},
 'frost-cub':{name:'냉각곰',targetHeight:1.35,targetWidth:1.2},
 'icicle-penguin':{name:'냉매펭귄',targetHeight:1.35,targetWidth:1},
 'coral-crab':{name:'안테나게',targetHeight:1.05,targetWidth:1.55},
 'shell-turtle':{name:'잠수거북',targetHeight:1,targetWidth:1.2},
 'ember-lizard':{name:'과열도마뱀',targetHeight:1.05,targetWidth:1.1},
 'basalt-beetle':{name:'회로딱정벌레',targetHeight:1.2,targetWidth:1.45},
 // 필드 5. 상위 개체로만 나오던 파이어 모델을 기본 종으로 쓴다.
 'fire-mine-slime':{name:'과열 슬라임',targetHeight:.85,targetWidth:1},
 'fire-cave-bat':{name:'과열 박쥐',targetHeight:1.44,targetBase:.8,targetWidth:1.35},
 'fire-vine-beast':{name:'과열 케이블짐승',targetHeight:1.29,targetWidth:1.1},
 'fire-tunnel-archer':{name:'과열 저격 로봇',targetHeight:1.69,targetWidth:.85},
 'fire-stone-guard':{name:'과열 경비 로봇',targetHeight:1.85,targetWidth:.9},
 // 필드 6과 던전 6. 모델은 tools/nemonemo-models/build-coast.mjs가 만든다.
 'conch-crab':{name:'깡통게',targetHeight:1.35,targetWidth:1.6},
 'jellyfish':{name:'전기해파리',targetHeight:1.9,targetWidth:1.3},
 'spike-puffer':{name:'기뢰복어',targetHeight:1.5,targetWidth:1.6},
 'sand-scorpion':{name:'용접전갈',targetHeight:1.6,targetWidth:2.1},
 'king-octopus':{name:'메가 문어',targetHeight:1.4,targetWidth:1.7},
});

// 코리아 아일랜드와 바다의 몬스터. model은 몸으로 쓰는 모델, look은 화면이 입히는 꾸밈(js/korea-monsters.js), land는 사는 곳이다.
export const KOREA_SPECIES=Object.freeze({
 'net-crab':{name:'그물게',targetHeight:1.15,targetWidth:1.7,model:'coral-crab',look:'net',land:'korea'},
 'lantern-jelly':{name:'등불해파리',targetHeight:2,targetWidth:1.4,model:'jellyfish',look:'lantern',land:'korea'},
 'iron-turtle':{name:'철갑거북',targetHeight:1.25,targetWidth:1.5,model:'pebble-tortoise',look:'turtle',land:'korea'},
 'tide-puffer':{name:'밀물복어',targetHeight:1.5,targetWidth:1.6,model:'spike-puffer',look:'tide',land:'korea'},
 'ghost-flame':{name:'도깨비불',targetHeight:1.44,targetBase:.8,targetWidth:1.3,model:'fire-cave-bat',look:'flame',land:'korea'},
 'dokkaebi':{name:'장난 도깨비',targetHeight:1.9,targetWidth:1,model:'stone-guard',look:'dokkaebi',land:'korea'},
 'bamboo-boar':{name:'대숲멧돼지',targetHeight:1.25,targetWidth:1.3,model:'moss-boar',look:'bamboo',land:'korea'},
 'mask-dancer':{name:'탈춤 로봇',targetHeight:1.7,targetWidth:1.1,model:'mushroom-scout',look:'mask',land:'korea'},
 'moon-hare':{name:'달토끼 로봇',targetHeight:1.4,targetWidth:1,model:'sprout-hare',look:'moon',land:'korea'},
 'snow-ram':{name:'눈산양',targetHeight:1.5,targetWidth:1.3,model:'acorn-ram',look:'snow',land:'korea'},
 'stone-elder':{name:'돌하르방',targetHeight:2.1,targetWidth:1.15,model:'stone-guard',look:'elder',land:'korea'},
 'tiger-cub':{name:'아기 백호',targetHeight:1.5,targetWidth:1.5,model:'frost-cub',look:'whitecub',land:'korea'},
 'palace-archer':{name:'궁궐 궁수',targetHeight:1.8,targetWidth:.95,model:'tunnel-archer',look:'archer',land:'korea'},
 'palace-guard':{name:'궁궐 수문장',targetHeight:2.1,targetWidth:1.1,model:'stone-guard',look:'guard',land:'korea'},
 'fire-haetae':{name:'고장 난 해태',targetHeight:1.7,targetWidth:1.6,model:'frost-cub',look:'haetae',land:'korea'},
 'egg-ghost':{name:'달걀귀신',targetHeight:1.35,targetWidth:1.1,model:'mine-slime',look:'egg',land:'korea'},
 // 우두머리에만 쓴다
 'guard-tiger':{name:'수호 호랑이',targetHeight:2.2,targetWidth:1.9,model:'frost-cub',look:'tiger',land:'boss'},
 'chairman':{name:'기억 회사 회장',targetHeight:1.9,targetWidth:1,model:'stone-captain',look:'chairman',land:'boss'},
 // 바다: 물 위, 물속, 하늘. 세기는 만난 사람의 레벨에 맞춘다(js/sea-rules.js)
 'iron-shark':{name:'기계상어',targetHeight:1.5,targetWidth:2.2,model:'spike-puffer',look:'shark',land:'sea'},
 'storm-jelly':{name:'폭풍해파리',targetHeight:3,targetWidth:2.2,model:'jellyfish',look:'storm',land:'sea'},
 'mine-puffer':{name:'폭탄복어',targetHeight:2,targetWidth:2.1,model:'spike-puffer',look:'mine',land:'sea'},
 'sea-octopus':{name:'먹물문어',targetHeight:2.2,targetWidth:2.7,model:'king-octopus',look:'ink',land:'sea'},
 'sea-dragon':{name:'해협의 이무기',targetHeight:5,targetWidth:5,model:'king-octopus',look:'dragon',land:'sea'},
});
export const SPECIES={...FIELD_SPECIES,...REGIONAL_SPECIES,...KOREA_SPECIES};
export const MODELS=Object.keys(SPECIES);
// upper: 상위 개체(파이어·우두머리·"상위"). 공격력과 크레딧만 여기서 달라지고 체력·크기·경험치는 fire와 종이 정한다.
export function monsterSpec(id,fire=false,upper=fire){const dimensions=SPECIES[id];return {id:(fire?'fire-':'')+id,base:id,name:(fire?'파이어 ':'')+dimensions.name,...dimensions,...fieldMonsterStats(id,dimensions,fire),...monsterCombat(id,upper),fire,armor:30,aggro:SPECIALS[id]?.aggro??6,leash:16,respawn:900};}
