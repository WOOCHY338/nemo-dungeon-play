// city-rules.js — 라이트 시티에서만 하는 일의 규칙: 네온칩, 의체, 음료, 오락, 배달, 현상금, 레이스, 데이터 조각, 투기장 상금. solo-game.js가 부르고 저장은 data.city에 들어간다.
import { AREAS,regionOf,zoneOf } from '../shared/regions.js';
import { VENUES,venueOf,spotNear } from '../shared/light-venues.js';
import { IMPLANTS,IMPLANT_COST,IMPLANT_MAX,TREATS,REST,PETS,PAINTS,PAINT_COST,GOLD_PAINT,RACE,GAMES,GAME_MAX,SHARD_CHIPS,MILESTONES,inCityLimits } from '../shared/city-life.js';
import { RIDE_KINDS } from '../shared/vehicles.js';
import { orbs } from '../shared/tower.js';
import { SHARDS } from './light-props.js';
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),fail=text=>{throw Error(text);},SEC=60;
export class CityRules{
  constructor(game){this.game=game;this.buff=null;this.event=null;this.mark=-1;this.news=null;this.count=0;}
  get data(){return this.game.data.city;}
  // 화면에 한 번 알릴 소식. n이 늘면 새 소식이다.
  tell(title,text,sound='found'){this.news={n:++this.count,title,text,sound};}
  mod(kind){return this.buff?.mod[kind]??0;}
  // 의체와 음료로 바뀐 능력치
  shape(s){const m=this.data.implants,up=k=>m[k]*IMPLANTS[k].gain,orb=orbs(this.game.data.done)*.06; // 수호 구슬은 하나마다 체력과 공격을 6% 올린다
    this.game.body.swift=up('legs')+this.mod('speed');return {...s,maxHp:Math.round(s.maxHp*(1+up('heart')+orb+this.mod('hp'))),attack:s.attack*(1+up('arms')+orb+this.mod('attack')),armor:s.armor*(1+up('skin')+this.mod('armor'))};}
  drink(name,time,mod){this.buff=time?{name,mod,until:this.game.tick+time*SEC}:this.buff;}
  pay(n){if(this.data.chips<n)fail('네온칩이 모자라요. 오락실, 배달, 레이스로 모을 수 있어요.');this.data.chips-=n;}
  cash(n){if(this.game.data.gold<n)fail('크레딧이 모자라요.');this.game.data.gold-=n;}
  // 1/60초마다
  step(){
    const g=this.game,p=g.body.pos,e=this.event;if(this.buff&&g.tick>=this.buff.until){this.buff=null;g.refresh();g.hp=Math.min(g.hp,g.progress.maxHp);}
    if(g.place.k!=='field'||g.hp<=0){if(e?.kind==='race'||e?.kind==='delivery'&&g.hp<=0)this.event=null;return;}
    if(g.tick%6===0&&inCityLimits(p))for(let i=0;i<SHARDS.length;i++)if(!this.data.found[i]&&Math.hypot(SHARDS[i].x-p.x,SHARDS[i].z-p.z)<1.7&&Math.abs(SHARDS[i].y-p.y)<2.5)this.pick(i);
    if(e?.kind==='delivery'){if(flat(p,e.target)<3.6&&Math.abs(p.y-e.target.y)<4){this.data.chips+=e.pay;this.data.jobs++;this.event=null;this.tell('배달 끝',`네온칩 ${e.pay}개를 받았어요`,'buy');g.refresh();}else if(g.tick>e.until){this.event=null;this.tell('배달이 늦었어요','라면이 다 불었어요. 별라면에서 다시 맡을 수 있어요','refuse');}}
    if(e?.kind==='race'){
      if(g.body.ride!=='bike'){this.event=null;this.tell('레이스를 그만뒀어요','오토바이에서 내리면 끝나요','refuse');return;}
      if(e.at&&g.tick-e.from>RACE.limit*SEC){this.event=null;this.tell('시간이 다 됐어요','터보 차고에서 다시 나갈 수 있어요','refuse');return;}
      if(flat(p,RACE.gates[e.at])<RACE.reach){if(!e.at)e.from=g.tick;e.at++;if(e.at===RACE.gates.length)this.finish(g.tick-e.from);}
    }
  }
  finish(ticks){
    const t=ticks/SEC,[medal,,pay]=RACE.medals.find(m=>t<=m[1])??RACE.medals.at(-1),best=!this.data.best.race||ticks<this.data.best.race,total=pay+(best?10:0);if(best)this.data.best.race=ticks;this.data.chips+=total;this.event=null;
    this.tell(`${medal}, ${t.toFixed(1)}초`,`네온칩 ${total}개를 받았어요${best?'. 새 기록이에요':''}`,'clear');this.game.refresh();
  }
  pick(i){
    this.data.found[i]=true;const n=this.data.found.filter(Boolean).length,more=MILESTONES[n]??0;this.data.chips+=SHARD_CHIPS+more;if(this.mark===i)this.mark=-1;if(n===SHARDS.length)this.data.paints[GOLD_PAINT]=true;
    this.tell(`데이터 조각 ${n}/${SHARDS.length}`,`네온칩 ${SHARD_CHIPS+more}개를 얻었어요${n===SHARDS.length?'. 금색 도색이 열렸어요':more?'. 열 개를 채운 상이에요':''}`,'found');this.game.refresh();
  }
  // 몬스터를 잡았을 때
  slain(m){const e=this.event;if(e?.kind!=='bounty'||this.game.place.k!=='field'||zoneOf(m)!==e.zone)return;if(--e.left>0)return;this.data.chips+=e.pay;this.data.jobs++;this.event=null;this.tell('현상금을 받았어요',`네온칩 ${e.pay}개`,'clear');}
  won(level){const pay=25+Math.round(level*1.5);this.data.chips+=pay;this.data.wins++;return pay;}
  act({do:what,id,score}){
    const g=this.game,d=this.data;if(g.hp<=0)fail('쓰러져 있어요.');if(what==='quit'){this.event=null;return;}if(what==='pet'&&!id){d.pet='';return;}
    const s=g.place.k==='field'&&!g.body.ride&&spotNear(g.body.pos),need=(venue,act)=>{if(!s||s.venue!==venue||act&&s.act!==act)fail('가게 안으로 들어가 주세요.');};
    switch(what){
      case 'move':{if(!s?.to)fail('승강기 앞으로 가 주세요.');const v=venueOf(s.venue),p=v.at(s.to[0],s.to[2],s.to[1]);g.body.setPosition(p.x,p.y,p.z);break;}
      case 'scope':{need('tower');const left=SHARDS.map((q,i)=>i).filter(i=>!d.found[i]).sort((a,b)=>flat(SHARDS[a],g.body.pos)-flat(SHARDS[b],g.body.pos));if(!left.length)fail('조각을 모두 찾았어요.');this.mark=left[(left.indexOf(this.mark)+1)%left.length];break;}
      case 'implant':{need('clinic');if(!Object.hasOwn(IMPLANTS,id))fail('없는 의체예요.');const n=d.implants[id];if(n>=IMPLANT_MAX)fail('이미 끝까지 올렸어요.');this.pay(IMPLANT_COST[n]);d.implants[id]++;break;}
      case 'treat':{const t=Object.hasOwn(TREATS,id)&&TREATS[id];if(!t)fail('없는 메뉴예요.');need(t.at);this.cash(t.price);this.drink(t.name,t.time,t.mod);g.refresh();if(t.at==='ramen')g.hp=g.progress.maxHp;break;}
      case 'sleep':need('hotel','sleep');this.cash(REST.price);this.drink('푹 쉼',REST.time,REST.mod);g.refresh();g.hp=g.progress.maxHp;break;
      case 'buy-pet':need('arcade','shop');if(!Object.hasOwn(PETS,id))fail('없는 상품이에요.');if(!d.pets.includes(id)){this.pay(PETS[id].price);d.pets.push(id);}d.pet=id;break;
      case 'pet':if(!d.pets.includes(id))fail('아직 없는 친구예요.');d.pet=id;break;
      case 'paint':{need('garage','shop');const [ride,i]=Array.isArray(id)?id:[];if(!RIDE_KINDS.includes(ride)||!PAINTS[i])fail('없는 색이에요.');if(!d.paints[i]){if(i===GOLD_PAINT)fail('데이터 조각을 모두 찾으면 열려요.');this.pay(PAINT_COST);d.paints[i]=true;}d.paint[ride]=i;break;}
      case 'score':{if(!s||s.act!=='game'||s.game!==id||!Number.isFinite(score))fail('오락기 앞으로 가 주세요.');score=Math.max(0,Math.floor(score));const best=score>d.best[id],pay=Math.min(GAME_MAX,Math.floor(score/GAMES[id].per))+(best&&score?3:0);if(best)d.best[id]=score;d.chips+=pay;g.refresh();return {pay,best};}
      case 'bounty':{
        need('bar','bounty');if(this.event)fail('하던 일을 먼저 끝내 주세요.');const level=g.progress.level,open=AREAS.filter(r=>g.data.found[r.id-1]),r=open.reduce((a,b)=>Math.abs((b.levels[0]+b.levels[1])/2-level)<Math.abs((a.levels[0]+a.levels[1])/2-level)?b:a),n=6+Math.floor(g.random()*4);
        this.event={kind:'bounty',zone:r.id,left:n,total:n,pay:n*5};break;}
      case 'delivery':{
        need('ramen','delivery');if(this.event)fail('하던 일을 먼저 끝내 주세요.');const to=VENUES.filter(v=>v.id!=='ramen'&&flat(v.door,g.body.pos)>45),v=to[Math.floor(g.random()*to.length)],far=flat(v.door,g.body.pos);
        this.event={kind:'delivery',name:v.name,target:v.door,until:g.tick+Math.round((14+far/4.4)*SEC),pay:12+Math.round(far/9)};break;}
      case 'race':{
        need('garage','race');if(this.event)fail('하던 일을 먼저 끝내 주세요.');const q=RACE.start,b=g.body;b.setPosition(q.x,q.y,q.z);b.yaw=q.yaw;if(!b.mount('bike',g.terrain,1))fail('출발선이 막혀 있어요. 잠시 뒤에 다시 해 주세요.');b.heading=q.yaw;g.charge=0;this.event={kind:'race',at:0,from:g.tick};break;} // 기록을 견줄 수 있게 누구나 차고가 빌려주는 스포츠 오토바이로 달린다
      default:fail('알 수 없는 요청이에요.');
    }
  }
  snapshot(){
    const e=this.event,tick=this.game.tick;let goal=null;
    if(e?.kind==='race')goal={text:e.at?`레이스 ${((tick-e.from)/SEC).toFixed(0)}초, 문 ${e.at}/${RACE.gates.length}`:'첫 번째 문을 지나면 시작해요',target:RACE.gates[e.at]};
    else if(e?.kind==='delivery')goal={text:`${e.name}에 라면 배달, ${Math.max(0,Math.ceil((e.until-tick)/SEC))}초 남음`,target:e.target};
    else if(e?.kind==='bounty'){const r=regionOf(e.zone);goal={text:`현상금: ${r.name}에서 몬스터 ${e.left}마리`,target:this.game.place.region===e.zone?null:r.camp,zone:e.zone};}
    else if(this.mark>=0&&!this.data.found[this.mark])goal={text:'망원경으로 본 데이터 조각',target:SHARDS[this.mark]};
    return {goal,event:e?.kind??'',gate:e?.kind==='race'?e.at:-1,mark:this.mark,news:this.news,buff:this.buff?{name:this.buff.name,left:Math.ceil((this.buff.until-tick)/SEC)}:null};
  }
}
