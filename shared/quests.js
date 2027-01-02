// quests.js — 길라잡이: 지금 할 이야기 한 가지와, 여러 사람이 맡기는 부탁들. 규칙(js/solo-game.js)이 세고 화면(js/quest-view.js, js/travel.js)이 보여 준다.
import { REGIONS,KOREA,regionOf,openSea,inKorea } from './regions.js';
import { dungeonOf } from './dungeons.js';
import { overStrait } from './highway.js';
import { TOWER_GATE,HQ_GATE,ORB_DUNGEONS,orbs } from './tower.js';
import { BEOM,PALACE,PAGODA,CANAL,canalZ } from './beom-city.js';
import { SCENES,SCENES2 } from './story.js';
import { josa,toward } from '../js/words.js';
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// 배를 띄우는 자리(빈센트 아일랜드 서쪽 바닷가와 달빛 나루 앞바다)
export const PIERS=Object.freeze({vincent:{x:-219.5,y:64,z:.5,name:'서쪽 부두'},korea:{x:-1012.5,y:64,z:-81.5,name:'달빛 나루 부두'}});
// 이야기에서 지금 할 일: {part, title, text, target, done(이번 단계까지 한 수), all}
export function mainQuest(p,pos,region,hunt=null){
 const level=d=>p.level<d.recommend-1?{text:`몬스터를 잡아 레벨 ${d.recommend}까지 올리세요`,target:hunt}:null;
 if(p.cleared<REGIONS.length){
  const q={part:'1부 빈센트 아일랜드',title:'기억 조각 여섯 개',done:p.cleared,all:REGIONS.length};
  // 순서는 자유다. 지금 있는 구역이 할 만하면 여기 일을, 아니면 아직 못 깬 던전 가운데 가장 쉬운 곳을 알려 준다.
  const here=REGIONS.find(r=>r.id===region),r=here&&!p.done[region-1]&&p.level+3>=here.levels[0]?here:REGIONS.find(r=>!p.done[r.id-1]),d=dungeonOf(r.id);
  if(r.id!==region)return {...q,text:p.found[r.id-1]?`${toward(r.camp.name)} 가세요`:`길을 따라 ${toward(r.camp.name)} 가 보세요`,target:r.camp,town:r.id};
  return {...q,...(level(d)??{text:`${d.name}의 우두머리에게서 기억 조각을 되찾으세요`,target:r.gate})};
 }
 if(!p.zero){const d=dungeonOf(7);return {part:'1부 빈센트 아일랜드',title:'제로의 탑',done:0,all:1,...(level(d)??{text:'라이트 시티 옆 가장 높은 탑으로 가세요',target:TOWER_GATE})};}
 if(p.seen<SCENES.length||!p.ending)return {part:'1부 빈센트 아일랜드',title:'마지막 이야기',done:0,all:1,text:'안전한 곳에 있으면 이야기가 이어져요'};
 const q={part:'2부 코리아 아일랜드',done:p.seen2,all:SCENES2.length},west=!inKorea(pos),naru=regionOf(9);
 if(p.seen2>=SCENES2.length)return {...q,part:'모든 이야기',title:'이야기를 모두 봤어요',text:'두 섬을 마음껏 돌아다녀 보세요'};
 const s=SCENES2[p.seen2];if(s.need(p))return {...q,title:s.title,text:'안전한 곳에 있으면 이야기가 이어져요'};
 const sail=overStrait(pos)?{text:'다리를 따라 서쪽으로 가세요',target:naru.camp}:{text:openSea(pos)?'서쪽으로 바다를 건너세요':flat(pos,PIERS.vincent)<26?'물가에서 배를 불러 타세요':'무너진 우주항 서쪽의 부두로 가세요',target:openSea(pos)?PIERS.korea:PIERS.vincent,town:p.found[8]?9:0};
 switch(s.id){
  case 'naru':return {...q,title:'바다 건너기',...(west?{...sail,note:'우주항 북쪽의 해협 대교로 달려가거나 배, 잠수정, 하늘 차로 건널 수 있어요'}:{text:`${toward(naru.camp.name)} 가세요`,target:naru.camp})};
  case 'orb1':case 'orb2':case 'orb3':{
   const n=orbs(p.done),head={...q,title:`수호 구슬 ${n}/3`};if(west)return {...head,...sail};
   const here=KOREA.find(r=>r.id===region&&ORB_DUNGEONS.includes(r.id)&&!p.done[r.id-1]),r=here??regionOf(ORB_DUNGEONS.find(id=>!p.done[id-1])),d=dungeonOf(r.id);
   if(r.id!==region)return {...head,text:p.found[r.id-1]?`${toward(r.camp.name)} 가세요`:`길을 따라 ${toward(r.camp.name)} 가 보세요`,target:r.camp,town:r.id};
   return {...head,...(level(d)??{text:`${josa(d.name,'이','가')} 구슬을 숨기고 있어요`,target:r.gate})};}
  case 'beom':return {...q,title:'범 시티로',...(west?sail:{text:`섬 가운데의 ${toward(BEOM.name)} 가세요`,target:BEOM.camp,town:p.found[12]?13:0})};
  case 'memory':return {...q,title:'범의 기억 되찾기',...(west?sail:level(dungeonOf(13))??{text:'기억 회사 본사로 들어가세요',target:HQ_GATE,town:13})};
  default:return {...q,title:'마지막 싸움',...(west?sail:level(dungeonOf(13))??{text:'본사 꼭대기에서 회장을 막으세요',target:HQ_GATE,town:13})};
 }
}
// 부탁: 그 마을을 찾으면 저절로 맡고, 다 하면 그 자리에서 보답을 받는다. 순서는 저장에 들어가지 않고 id로 저장한다.
// kind: kill(zone이나 base가 맞는 몬스터), sea(바다 몬스터), visit(places에 모두 들르기), clear(던전 깨기)
const ask=(id,town,who,title,text,kind,need,reward,more={})=>Object.freeze({id,town,who,title,text,kind,need,reward,...more});
const spot=(name,x,z,r=13)=>({name,x,z,r});
export const FAVORS=Object.freeze([
 ask('plaza',1,'기술자 볼트','광장 청소','하층 구역의 몬스터를 쫓아 주세요','kill',10,{gold:60,xp:20},{zone:1}),
 ask('port',2,'정거장 기관사','선로 위의 덩굴','우주항의 몬스터가 선로를 막고 있어요','kill',12,{gold:180,xp:45},{zone:2}),
 ask('hill',3,'고철 장수','부품 모으기','언덕의 몬스터를 잡아 부품을 모아 주세요','kill',14,{gold:320,xp:70},{zone:3}),
 ask('cold',4,'성채 연구원','얼어붙은 서버','냉각 구역의 몬스터를 물리쳐 주세요','kill',14,{gold:520,xp:100},{zone:4}),
 ask('coast',6,'수상 도시 어부','그물 지키기','해안의 몬스터가 그물을 찢어요','kill',15,{gold:1100,xp:160},{zone:6}),
 ask('strait',6,'수상 도시 선장','바닷길 열기','두 섬 사이의 바다 몬스터를 물리쳐 주세요','sea',6,{gold:1600,xp:200},{}),
 ask('serpent',9,'나루 뱃사공','해협의 이무기','바다 한가운데의 이무기를 쫓아 주세요','sea',1,{gold:4200,xp:420},{base:'sea-dragon'}),
 ask('song',9,'나루 할머니','노래를 담은 등불','등불해파리가 노래를 삼켰대요. 되찾아 주세요','kill',6,{gold:1300,xp:180},{base:'lantern-jelly'}),
 ask('dragon',9,'용궁지기','잠긴 용궁','용궁의 거북장군을 잠재워 주세요','clear',1,{gold:2600,xp:260},{dungeon:9}),
 ask('prank',10,'장터 엿장수','엿을 훔친 도깨비','장난 도깨비를 혼내 주세요','kill',7,{gold:1700,xp:220},{base:'dokkaebi'}),
 ask('cub',11,'산장지기','길 잃은 아기 백호','아기 백호가 나쁜 명령에 걸렸어요. 멈춰 주세요','kill',6,{gold:2000,xp:250},{base:'tiger-cub'}),
 ask('gate',12,'궁궐 악사','다시 여는 궁궐','고장 난 수문장들을 멈춰 주세요','kill',8,{gold:2400,xp:280},{base:'palace-guard'}),
 ask('tour',13,'범 시티 안내 로봇','범 시티 구경','이름난 곳 네 군데를 둘러보세요','visit',4,{gold:1500,xp:200},{places:[spot('근정전',PALACE.x,PALACE.z+4,26),spot('범 타워',PAGODA.x,PAGODA.z,18),spot('청계 수로',(CANAL.x0+CANAL.x1)/2,canalZ((CANAL.x0+CANAL.x1)/2),14),spot('기억 회사 앞',HQ_GATE.x,HQ_GATE.z,12)]}),
 ask('round',13,'여행 작가 나리','코리아 한 바퀴','섬의 마을 네 곳에 모두 들르세요','visit',4,{gold:2000,xp:240},{places:KOREA.map(r=>spot(r.camp.name,r.camp.x,r.camp.z,14))}),
]);
export const favorOf=id=>FAVORS.find(f=>f.id===id);
export const readFavors=raw=>Object.fromEntries(FAVORS.map(f=>{const v=raw?.[f.id];return [f.id,f.kind==='visit'?Number.isInteger(v)&&v>=0?v&(1<<f.places.length)-1:0:Number.isFinite(v)?Math.max(0,Math.min(f.need,Math.floor(v))):0];}));
const bits=n=>{let c=0;for(;n;n&=n-1)c++;return c;};
export const favorCount=(f,p)=>f.kind==='visit'?bits(p.favors?.[f.id]??0):p.favors?.[f.id]??0;
export const favorDone=(f,p)=>favorCount(f,p)>=f.need;
export const favorOpen=(f,p)=>!!p.found?.[f.town-1];
// 부탁을 하러 갈 자리. 들를 곳은 아직 안 간 곳 가운데 가장 가까운 곳이다.
export function favorTarget(f,p,pos){
 if(f.kind==='visit')return f.places.filter((_,i)=>!(p.favors[f.id]>>i&1)).sort((a,b)=>flat(a,pos)-flat(b,pos))[0]??null;
 if(f.kind==='sea'){const x=(PIERS.vincent.x+PIERS.korea.x)/2;return openSea(pos)?null:{x:f.base?x:inKorea(pos)?PIERS.korea.x:PIERS.vincent.x,z:-180,name:'두 섬 사이의 바다'};}
 if(f.dungeon)return regionOf(f.dungeon).gate;const r=regionOf(f.zone??f.town);return flat(pos,r.center)<r.radius?null:r.center;
}
