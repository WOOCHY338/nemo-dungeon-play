// ally-rules.js — 함께 다니는 친구의 규칙: 제로는 이야기에 따라 늘 곁에 있고, 기억을 되찾은 범은 회장과 싸울 때 함께한다.
// 친구는 내가 걸어온 자리를 따라오므로 벽에 걸리지 않는다. 싸우는 몬스터가 있으면 뛰어들어 때리고 돌아온다.
import { zeroJoined } from '../shared/story.js';
import { HQ_DUNGEON as HQ } from '../shared/tower.js';
import { dungeonOf } from '../shared/dungeons.js';
const FRIENDS={zero:{back:2.6,power:.35,wait:80,reach:9,speed:.17},beom:{back:4.4,power:.55,wait:110,reach:16,speed:.26}},STRIDE=.5,KEEP=24,LUNGE=34;
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),face=(a,b)=>Math.atan2(-(b.x-a.x),-(b.z-a.z));
export class AllyRules{
  constructor(game){this.game=game;this.list=[];this.trail=[];this.hit=null;}
  reset(){this.trail=[];this.list=[];}
  here(kind){const g=this.game,p=g.progress;return kind==='zero'?p.partner&&zeroJoined(p):p.freed&&g.place.k==='dungeon'&&g.place.id===HQ&&g.run.opened>=dungeonOf(HQ).monsters.length;}
  step(){
    const g=this.game,me=g.body.pos;if(g.body.ride||g.hp<=0){if(this.list.length)this.reset();return;}
    const last=this.trail.at(-1);if(!last||flat(last,me)>STRIDE||Math.abs(last.y-me.y)>1){if(last&&flat(last,me)>6)this.trail=[];this.trail.push({x:me.x,y:me.y,z:me.z});if(this.trail.length>KEEP)this.trail.shift();}
    if(g.tick%15===0)for(const kind in FRIENDS){const i=this.list.findIndex(a=>a.kind===kind),on=this.here(kind);if(on&&i<0&&g.body.onGround)this.list.push({kind,x:me.x,y:me.y,z:me.z,yaw:g.body.yaw,cool:60,lunge:0,clip:'idle',n:0});else if(!on&&i>=0)this.list.splice(i,1);}
    for(const a of this.list)this.move(a,FRIENDS[a.kind]);
  }
  move(a,f){
    const g=this.game,me=g.body.pos;if(a.cool>0)a.cool--;
    if(a.lunge>0){const m=a.foe;a.lunge--;if(m){const d=flat(a,m),stop=m.spec.targetWidth/2+.9;if(a.lunge>LUNGE*.45&&d>stop){const k=Math.min(1,(d-stop)*.22/d);a.x+=(m.x-a.x)*k;a.z+=(m.z-a.z)*k;a.y+=(m.y-a.y)*k;}a.yaw=face(a,m);if(a.lunge===Math.round(LUNGE*.45)&&m.hp>0)this.strike(a,f,m);}a.clip=a.lunge>LUNGE*.6?'run':'attack';return;}
    if(a.cool<=0){const foe=g.monsters.filter(m=>m.hp>0&&m.engaged&&!m.sea&&g.awake(m)&&flat(m,me)<f.reach&&Math.abs(m.y-me.y)<3).sort((p,q)=>flat(p,a)-flat(q,a))[0];if(foe){a.foe=foe;a.lunge=LUNGE;a.cool=f.wait;return;}}
    // 걸어온 길에서 내 뒤 back만큼 떨어진 자리로 간다
    let to=this.trail[0]??me,left=f.back;for(let i=this.trail.length-1,p=me;i>=0;i--){const q=this.trail[i],d=flat(p,q);if(d>=left){const k=left/d;to={x:p.x+(q.x-p.x)*k,y:q.y,z:p.z+(q.z-p.z)*k};break;}left-=d;p=q;to=q;}
    const d=flat(a,to);if(d>14){Object.assign(a,{x:to.x,y:to.y,z:to.z});return;}if(d<.25){a.clip='idle';if(flat(a,me)>1)a.yaw+=Math.atan2(Math.sin(face(a,me)-a.yaw),Math.cos(face(a,me)-a.yaw))*.06;}
    else{const n=Math.min(d,Math.max(.07,Math.min(f.speed,d*.09)));a.x+=(to.x-a.x)/d*n;a.z+=(to.z-a.z)/d*n;const w=face(a,to);a.yaw+=Math.atan2(Math.sin(w-a.yaw),Math.cos(w-a.yaw))*.2;a.clip=n>.095?'run':'walk';}
    a.y+=(to.y-a.y)*.25;
  }
  strike(a,f,m){const g=this.game,amount=Math.max(1,Math.round(g.progress.attack*f.power));m.hp=Math.max(0,m.hp-amount);a.n++;this.hit={n:(this.hit?.n??0)+1,id:m.id,amount,kind:a.kind,kill:m.hp<=0};if(m.hp<=0){g.slain(m);if(g.run&&g.place.k==='dungeon')g.checkRoom();}}
  snapshot(){return this.list.map(({kind,x,y,z,yaw,clip,n})=>({kind,x,y,z,yaw,clip,n}));}
}
