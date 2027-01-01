// sea-rules.js — 두 섬 사이 바다의 규칙: 길을 막는 바다 몬스터와 탈것의 포. solo-game.js가 부른다.
// 몬스터는 타고 있는 것의 높이에 나온다: 배는 물 위, 잠수정은 물속, 하늘 차는 하늘. 물이라서 지형은 바닥만 본다.
import { STEP } from '../shared/protocol.js';
import { monsterSpec } from '../shared/catalog.js';
import { rawDamage,xpAt,goldFor } from '../shared/monster-balance.js';
import { covers,forward,along,REACH_Y } from '../shared/attacks.js';
import { openSea,inWorld,CROSSERS,KOREA_ISLAND } from '../shared/regions.js';
import { rideSpec } from '../shared/vehicles.js';
const SEA_TOP=63,MIDDLE=KOREA_ISLAND.x/2,MOST=4,AHEAD=[46,74],GONE=125,DRAGON_REST=60*60*8;
const KINDS={boat:['iron-shark','sea-octopus','mine-puffer','iron-shark'],sub:['iron-shark','mine-puffer','storm-jelly'],car:['storm-jelly','mine-puffer','storm-jelly']};
export const GUN={wait:20,range:48,half:.5,power:.95}; // 포: 쏘는 간격(틱), 닿는 거리, 겨눈 쪽에서 벗어나도 되는 각도
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),far3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),face=(a,b)=>Math.atan2(-(b.x-a.x),-(b.z-a.z)),turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class SeaRules{
  constructor(game){this.game=game;this.next=0;this.wait=0;this.shots=0;this.shot=null;this.dragonAt=-DRAGON_REST;this.dragon=null;}
  // 바다 몬스터가 노리는 상태인가
  get open(){const g=this.game;return g.hp>0&&g.place.k==='field'&&CROSSERS.includes(g.body.ride)&&openSea(g.body.pos);}
  spec(id){
    const g=this.game,L=clamp(g.progress.level,12,36),big=id==='sea-dragon',s=monsterSpec(id);
    return {...s,level:big?L+1:L,hp:Math.round(g.progress.attack*(big?24:{'mine-puffer':1.8,'sea-octopus':4.4}[id]??3.3)),armor:0,damage:rawDamage(L)*(big?1.25:1),xp:Math.round(xpAt(L)*(big?14:1.6)),gold:Math.round(goldFor(L)*(big?16:1.6)),respawn:1e9};
  }
  // 타고 있는 것의 높이에 맞춘 자리
  height(m,y){const g=this.game,ride=g.body.ride;if(ride==='boat')return SEA_TOP-m.spec.targetHeight*(m.spec.base==='storm-jelly'?-.3:m.big?.3:.42);return Math.max(y,this.bed(m)+1);}
  bed(m){if(m.bedAt===undefined||flat(m,m.bedAt)>6)m.bedAt={x:m.x,z:m.z,h:Math.min(SEA_TOP,this.game.terrain.gen.columnInfo(Math.floor(m.x),Math.floor(m.z)).h)};return m.bedAt.h;}
  add(id,ahead,side){
    const g=this.game,b=g.body,f=forward(b.heading),x=b.pos.x+f.x*ahead-f.z*side,z=b.pos.z+f.z*ahead+f.x*side;if(!openSea({x,z})||!inWorld(x,z))return null;
    const m=g.spawn(this.spec(id),{x,y:b.pos.y,z},{sea:true,engaged:true,big:id==='sea-dragon',cool:30+g.random()*60,yaw:b.heading+Math.PI});m.y=this.height(m,b.pos.y);return m;
  }
  step(){
    const g=this.game;if(this.wait>0)this.wait--;const mine=g.monsters.some(m=>m.sea);
    if(!this.open){if(mine&&(g.place.k!=='field'||g.tick%30===0))g.monsters=g.monsters.filter(m=>!m.sea||g.place.k==='field'&&m.hp>0&&far3(m,g.body.pos)<60&&openSea(g.body.pos));return;}
    if(mine)g.monsters=g.monsters.filter(m=>!m.sea||(m.hp>0?flat(m,g.body.pos)<GONE:m.dead<70));
    if(Math.abs(g.body.pos.x-MIDDLE)<70&&g.tick-this.dragonAt>DRAGON_REST){const m=this.add('sea-dragon',58,0);if(m){this.dragonAt=g.tick;g.city.tell('해협의 이무기','붉은 자국을 피하고, 공격을 눌러 포를 쏘세요','roar');}}
    if(g.tick<this.next)return;this.next=g.tick+80+g.random()*70;if(g.monsters.filter(m=>m.sea&&m.hp>0).length>=MOST)return;
    const list=KINDS[g.body.ride],id=list[Math.floor(g.random()*list.length)];this.add(id,AHEAD[0]+g.random()*(AHEAD[1]-AHEAD[0]),(g.random()-.5)*(id==='mine-puffer'?18:50));
  }
  // 공격을 누르면 보는 쪽에서 가장 가까운 바다 몬스터에게 쏜다. 맞을 것이 없으면 그대로 날아간다.
  fire(){
    const g=this.game,b=g.body;if(this.wait>0||b.ride==='car'&&!openSea(b.pos)||!CROSSERS.includes(b.ride))return;this.wait=GUN.wait;
    const aim=m=>Math.abs(turn(face(b.pos,m),b.yaw))+Math.abs(m.y-b.pos.y)*.008,m=g.monsters.filter(m=>m.sea&&m.hp>0&&flat(m,b.pos)<GUN.range+m.spec.targetWidth&&Math.abs(turn(face(b.pos,m),b.yaw))<GUN.half+Math.atan2(m.spec.targetWidth,flat(m,b.pos))).sort((p,q)=>aim(p)-aim(q))[0];
    this.shot={n:++this.shots,id:m?.id??null};if(!m)return;
    const record=g.strike(m,{heavy:false,step:0,power:GUN.power,far:0});m.shove=null;g.lastHit={n:(g.lastHit?.n??0)+1,heavy:false,step:0,shot:true,...record};if(m.hp<=0)g.slain(m);
  }
  // 1/60초마다 한 마리
  move(m){
    const g=this.game,b=g.body,me=b.pos;if(m.hp<=0){m.dead++;return;}m.time++;if(m.cool>0)m.cool--;if(!this.open){m.phase='idle';m.tele=null;m.dash=null;return;}
    if(m.phase==='windup'){if(m.time>=m.wind)this.release(m);return;}
    if(m.phase==='dash'){
      const q=m.dash,f=forward(q.part.yaw);q.at+=q.speed*STEP;const at=Math.min(q.at,q.part.len);m.x=q.part.x+f.x*at;m.z=q.part.z+f.z*at;
      if(!q.hit){const p=along(q.part,me);if(Math.abs(p.side)<=q.part.w/2+.6&&p.at<=at+2&&p.at>=at-3&&Math.abs(me.y-m.ty)<REACH_Y+.6){q.hit=true;this.bite(m);}}
      if(q.at>=q.part.len)this.finish(m);return;}
    if(m.phase==='recovery'){if(m.time<m.recovery)return;if(m.left>0){m.left--;this.attack(m,m.again);return;}g.phase(m,'idle');}
    const soon=m.big?1.9:1.1,lead={x:me.x+b.vel.x*soon,z:me.z+b.vel.z*soon},d=flat(m,me),still=m.spec.base==='mine-puffer',close=m.big?30:still?10:22;
    if(m.cool<=0&&d<close){this.choose(m);return;}
    if(!still){ // 앞길로 헤엄쳐 온다. 부스트로 달리면 따돌릴 수 있다
      const r=rideSpec(b),want=face(m,lead),pace=Math.max(12,Math.min(r.top*(m.big?1.45:1.12),Math.abs(b.speed)+(m.big?11:5)))*STEP,gap=flat(m,lead);m.yaw+=clamp(turn(want,m.yaw),-.06,.06);
      if(gap>(m.big?16:9)){const f=forward(m.yaw);m.x+=f.x*pace;m.z+=f.z*pace;}g.phase(m,'walk');
    }else{m.yaw+=.01;g.phase(m,'idle');}
    const y=this.height(m,me.y+(m.big?-1:0));m.y+=clamp(y-m.y,-.14,.14);
    for(const o of g.monsters)if(o!==m&&o.sea&&o.hp>0){const q=flat(m,o),s=(m.spec.targetWidth+o.spec.targetWidth)*.7;if(q<s&&q>.01){m.x+=(m.x-o.x)/q*.05;m.z+=(m.z-o.z)/q*.05;}}
  }
  choose(m){
    const id=m.spec.base;if(m.big){m.turnNo=(m.turnNo??-1)+1;const kind=['rain','charge','lob','charge','spines'][m.turnNo%5];m.again=kind;m.left=kind==='lob'?2:kind==='charge'?1:0;this.attack(m,kind);return;}
    m.left=0;this.attack(m,id==='iron-shark'?'charge':id==='mine-puffer'?'shock':'lob');
  }
  // 자국은 탄 사람의 높이에 그려지고, 지금 빠르기로 그대로 가면 맞는 자리를 겨눈다.
  attack(m,kind){
    const g=this.game,b=g.body,me=b.pos,y=b.ride==='boat'?SEA_TOP+.05:me.y+.4,wind={charge:m.big?64:50,lob:m.big?52:62,shock:46,rain:78,spines:66}[kind],t=wind*STEP,at={x:me.x+b.vel.x*t,y,z:me.z+b.vel.z*t},circle=(p,r)=>({s:'circle',x:p.x,y,z:p.z,r}),lane=(yaw,len,w)=>({s:'lane',x:m.x,y,z:m.z,y1:y,len,w,yaw});let parts;
    m.ty=me.y;m.yaw=face(m,at);
    if(kind==='charge'){parts=[lane(m.yaw,flat(m,at)+14,m.big?6:3)];m.dash={speed:m.big?44:38,part:parts[0],at:0,hit:false};}
    else if(kind==='shock')parts=[circle(m,8)];
    else if(kind==='lob')parts=[circle(at,m.big?5.4:4.2)];
    else if(kind==='rain')parts=[circle(at,4.4),...[0,1,2,3,4,5].map(i=>circle({x:at.x+Math.cos(i*Math.PI/3)*13,z:at.z+Math.sin(i*Math.PI/3)*13},4))];
    else parts=Array.from({length:10},(_,i)=>lane(m.yaw+i*Math.PI/5,34,2.6));
    m.cool=(m.big?70:130)+g.random()*60;g.begin(m,kind,wind,m.big?45:70,m.spec.damage*(kind==='charge'?1.1:1),parts);
  }
  release(m){const me=this.game.body.pos;if(m.dash){this.game.phase(m,'dash');return;}if(covers(m.tele,me))this.bite(m);this.finish(m);if(m.spec.base==='mine-puffer'){m.hp=0;m.phase='dead';m.dead=40;}}
  finish(m){m.landed++;m.tele=null;m.dash=null;this.game.phase(m,'recovery');}
  bite(m){const g=this.game;g.hurt(m.power);g.body.speed*=.45;}
}
