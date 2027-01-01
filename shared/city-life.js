// city-life.js — 라이트 시티에서만 하는 일의 자료: 네온칩, 의체, 음료와 라면, 반려 로봇, 탈것 색, 레이스 문, 투기장. 규칙(js/city-rules.js)과 화면(js/venue.js, js/city-view.js)이 같이 쓴다.
import { LIGHT } from './light-city.js';
import { ROADS,alongWay } from './roads.js';
import { RIDE_KINDS } from './vehicles.js';
import { venueOf } from './light-venues.js';
export const START_CHIPS=20,SHARD_COUNT=30,SHARD_CHIPS=8,MILESTONES=Object.freeze({10:60,20:120,30:300}); // 데이터 조각: 하나 찾을 때와 열 개마다
// 의체. gain은 단계마다 더해지는 비율이다.
export const IMPLANTS=Object.freeze({
 legs:{name:'스프링 다리',gain:.07,effect:n=>`걷고 달리는 빠르기 +${n}%`},heart:{name:'보조 심장',gain:.08,effect:n=>`체력 +${n}%`},
 skin:{name:'나노 피부',gain:.08,effect:n=>`방어 +${n}%`},arms:{name:'파워 팔',gain:.06,effect:n=>`공격 +${n}%`}});
export const IMPLANT_COST=[50,110,220],IMPLANT_MAX=3;
// 잠깐 이어지는 힘. 하나만 걸리고 새로 마시면 바뀐다. 값은 크레딧, time은 초
export const TREATS=Object.freeze({
 punch:{at:'bar',name:'체리 펀치 소다',price:25,time:300,mod:{attack:.15},note:'5분 동안 공격 +15%'},
 rush:{at:'bar',name:'번개 레몬 소다',price:20,time:300,mod:{speed:.15},note:'5분 동안 빠르기 +15%'},
 shield:{at:'bar',name:'블루 아머 소다',price:25,time:300,mod:{armor:.2},note:'5분 동안 방어 +20%'},
 lucky:{at:'bar',name:'별사탕 소다',price:40,time:300,mod:{gold:.3},note:'5분 동안 몬스터 크레딧 +30%'},
 ramen:{at:'ramen',name:'별라면 곱빼기',price:30,time:480,mod:{hp:.2},note:'체력을 가득 채우고 8분 동안 체력 +20%'},
 dumpling:{at:'ramen',name:'네온 만두',price:12,time:0,mod:{},note:'체력을 가득 채워요'}});
export const REST={price:20,time:600,mod:{xp:.2}}; // 캡슐에서 자고 나면 경험치를 더 얻는다
export const PETS=Object.freeze({koi:{name:'홀로 잉어',price:90},cat:{name:'로봇 고양이',price:120},drone:{name:'꼬마 드론',price:70}});
export const PAINTS=Object.freeze([['기본',0xffffff],['체리',0xff2e62],['라임',0x7dff4a],['하늘',0x35c8ff],['보라',0xa65cff],['오렌지',0xff8a1e],['먹색',0x3a3d58],['금색',0xffcf3a]]),PAINT_COST=25,GOLD_PAINT=7; // 금색은 조각을 모두 찾아야 열린다
// 거리 레이스: 네온 순환로 한 바퀴. 첫 문을 지날 때부터 잰다. 시간은 초
const loop=ROADS.find(w=>w.name==='네온 순환로'),g=venueOf('garage'),from=(()=>{let best=0,d=1e9;for(let s=0;s<loop.length;s+=2){const p=alongWay(loop,s),q=Math.hypot(p.x-g.cx,p.z-g.cz);if(q<d){d=q;best=s;}}return best;})(),GATES=12;
export const RACE=Object.freeze({start:alongWay(loop,from-2,{}),gates:Array.from({length:GATES+1},(_,i)=>alongWay(loop,from+14+(loop.length-18)*i/GATES,{})),reach:7.5,limit:80,medals:[['금메달',36,60],['은메달',46,35],['동메달',80,15]]});
export const ARENA=8; // 투기장의 던전 번호
export const ARENA_GATE=(()=>{const v=venueOf('arena'),p=v.at(0,1.6);return Object.freeze({x:p.x,y:p.y,z:p.z,region:5});})();
export const GAMES=Object.freeze({run:{name:'네온 러너',per:100,best:'점'},hack:{name:'보안 해킹',per:2,best:'단계'},dance:{name:'네온 댄스',per:400,best:'점'}}),GAME_MAX=15; // per점마다 칩 하나, 한 판에 GAME_MAX개까지
export function readCity(raw){
 const s=raw&&typeof raw==='object'?raw:{},n=(v,hi,or=0)=>Number.isFinite(v)?Math.max(0,Math.min(hi,Math.floor(v))):or,own=(table,list)=>Object.keys(table).filter(k=>Array.isArray(list)&&list.includes(k)),pets=own(PETS,s.pets),paints=PAINTS.map((_,i)=>!i||!!s.paints?.[i]);
 return {chips:n(s.chips,1e8,START_CHIPS),implants:Object.fromEntries(Object.keys(IMPLANTS).map(k=>[k,n(s.implants?.[k],IMPLANT_MAX)])),found:Array.from({length:SHARD_COUNT},(_,i)=>!!s.found?.[i]),best:{run:n(s.best?.run,1e7),hack:n(s.best?.hack,1e4),dance:n(s.best?.dance,1e7),race:n(s.best?.race,1e6)},
  pets,pet:pets.includes(s.pet)?s.pet:'',paints,paint:Object.fromEntries(RIDE_KINDS.map(k=>[k,paints[n(s.paint?.[k],7)]?n(s.paint?.[k],7):0])),wins:n(s.wins,1e6),jobs:n(s.jobs,1e6)};
}
export const inCityLimits=p=>Math.hypot(p.x-LIGHT.x,p.z-LIGHT.z)<LIGHT.reach+6;
