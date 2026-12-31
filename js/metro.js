// metro.js — 하늘 전철의 사람들: 역 건물과 승강장에서 기다리는 사람, 열차에 앉거나 서서 가는 사람. 문이 열리면 내리고 탄다.
// 걷기와 그리기, 몸(body)은 traffic.js가 맡고 여기서는 어디에 있을지만 정한다. 눈에 보이기만 하고 규칙에는 영향을 주지 않는다.
// 역의 자리는 (a,b)로 적는다. 열차가 서 있을 때 열차 안의 (u,v)와 a=u, b=v*doorSide로 바로 이어진다(shared/rail.js).
import { STATIONS,TRAINS,CARS,CAR_PITCH,DOORS,SEAT,LIFT_B,gateRow,trainAt,insidePoint,doorSide,stationOf,stationPoint } from '../shared/rail.js';
const any=list=>list[Math.random()*list.length|0],between=(a,b)=>a+Math.random()*(b-a),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const INSIDE=44; // 이보다 먼 열차는 안을 그리지 않는다(train.js의 NEAR_INSIDE)
const PACE=1.7;
// 열차 안의 자리: 의자와 기둥 옆. 가운데 통로는 비워 둔다.
const PLACES=[];
for(let j=0;j<CARS;j++){const end=1-j,mid=end*CAR_PITCH;
  for(const [a,b]of SEAT.zones){if(end&&(end>0?a>4:b<-4))continue;const n=Math.max(1,Math.round((b-a)/.62));for(let i=0;i<n;i++)for(const s of[-1,1])PLACES.push({u:mid+a+(b-a)*(i+.5)/n,v:s*1.08,seat:true});}
  for(const l of[-2.35,2.35])for(const s of[-1,1])PLACES.push({u:mid+l,v:s*.68,seat:false});}
const doorOf=u=>{let best=0,d=Infinity;for(let j=-1;j<=1;j++)for(const k of DOORS){const a=j*CAR_PITCH+k,e=Math.abs(a-u);if(e<d){d=e;best=a;}}return best;};
export const METRO_LINES=['다음 열차 곧 온대요.','하늘선은 전망이 끝내줘요.','퇴근길이라 피곤하네요.','노란 선 안쪽에서 기다리세요.','순환선은 한 바퀴 다 돌아요.','하늘정원역 가 보셨어요? 예뻐요.','저는 코어 시티까지 가요.','열차에서 보는 야경이 최고죠.'];

export class Metro{
  constructor(traffic){this.crowd=traffic;this.trains=Array.from({length:TRAINS},()=>({}));this.sounds=new Map();this.point={};}
  get people(){return this.crowd.walkers.filter(w=>w.metro);}
  read(clock){this.trains.forEach((t,i)=>trainAt(clock,i,t));}
  where(i,u=0,v=0){const t=this.trains[i];return insidePoint(t.s,t.line,u,v,0,this.point);}
  // 플레이어 가까이의 역과 층. deck은 승강장, hall은 땅의 건물이다.
  floors(at,riding){
    const out=[];for(const s of STATIONS){const d=Math.hypot(s.x-at.x,s.z-at.z);if(d>(riding>=0?85:62))continue;
      if(Math.abs(at.y-s.platform)<16)out.push({s,kind:'deck',d});if(s.ground&&Math.abs(at.y-s.ground)<16&&d<50)out.push({s,kind:'hall',d});}
    return out.sort((a,b)=>a.d-b.d).slice(0,2);
  }
  // ---------- 채우기와 치우기 ----------
  // 사라져도 되는 사람. 탄 열차가 멀어졌거나 층이 달라졌을 때다.
  gone(w,at,riding){
    if(w.mode==='ride'){if(w.train===riding)return false;const p=this.where(w.train),d=Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z);return d>INSIDE+4&&!this.wanted?.has(w.train);}
    return Math.hypot(w.x-at.x,w.z-at.z)>100||Math.abs(w.y-at.y)>20;
  }
  hidden(x,y,z,eye,riding){const e=eye.position,dx=x-e.x,dz=z-e.z,d=Math.hypot(dx,dz);if(Math.abs(y-e.y)>9||d>(riding>=0?48:70))return true;const m=eye.matrixWorld.elements;return d>9&&-(dx*m[8]+dz*m[10])<-3;}
  fill(fresh,high,eye,riding){
    const c=this.crowd,at=c.at,floors=this.floors(at,riding),decks=floors.filter(f=>f.kind==='deck');
    // 가까운 역에 서 있거나 들어올 열차, 그리고 지금 탄 열차에 사람을 태운다.
    this.wanted=new Set(riding>=0?[riding]:this.trains.flatMap((t,i)=>decks.some(f=>f.s.id===t.station||f.s.id===t.next&&t.left<14)?[i]:[]).slice(0,2));
    c.walkers=c.walkers.filter(w=>{if(!w.metro||!w.lost&&!this.gone(w,at,riding))return true;c.rest(w);return false;});
    const total=high?18:11,crew=high?11:6;let left=total-this.people.length;
    for(const i of this.wanted){
      const p=this.where(i),d=Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z);if(!fresh&&d<INSIDE+3)continue;
      for(let n=this.people.filter(w=>w.mode==='ride'&&w.train===i).length;n<crew&&left>0&&c.idle.length;n++,left--){const spot=this.freePlace(i);if(!spot)break;const w=this.person();Object.assign(w,{mode:'ride',train:i,u:spot.u,v:spot.v,place:spot,hops:Math.random()*3|0});this.settle(w);this.carry(w,0);c.join(w);}
    }
    const per=high?7:4;
    for(const f of floors)for(let tries=fresh?60:10,n=this.people.filter(w=>w.station===f.s&&w.floorKind===f.kind).length;tries--&&n<per&&left>0&&c.idle.length;){
      const w=this.person();Object.assign(w,{mode:f.kind,floorKind:f.kind,station:f.s});w.zone=()=>this.goal(w);const g=this.goal(w);w.x=g.x;w.z=g.z;w.y=f.kind==='deck'?f.s.platform:f.s.ground;
      if(Math.hypot(w.x-at.x,w.z-at.z)<2.5&&Math.abs(w.y-at.y)<4||!fresh&&!this.hidden(w.x,w.y,w.z,eye,riding)||c.step(w.x,w.y,w.z,.6)===null||c.walkers.some(o=>Math.hypot(o.x-w.x,o.z-w.z)<1.2&&Math.abs(o.y-w.y)<2))continue;
      w.goal=null;w.pause=Math.random()*6;w.look=this.lookAtTrack(w);w.yaw=w.look;c.join(w);n++;left--;
    }
  }
  person(){return {metro:true,x:0,y:0,z:0,yaw:0,speed:0,pace:1.1+Math.random()*.5,phase:Math.random(),goal:null,pause:0,talked:-99,blocked:0,lost:false,path:[],docked:0};}
  // 걸어갈 자리. 승강장에서는 문 앞의 줄이나 노란 선 뒤, 건물에서는 개찰구 바깥이나 승강기 앞이다.
  goal(w){
    const s=w.station;let a,b;
    if(w.mode==='hall'){const {a0,a1,b1}=s.hall,G=gateRow(s);w.inner??=Math.random()<.35&&G-LIFT_B>7;a=w.inner?between(-6,7):between(a0+2.5,a1-2);b=w.inner?between(LIFT_B+4,G-1):between(G+2.2,b1+3);}
    else if(Math.random()<.65){a=(1-(Math.random()*CARS|0))*CAR_PITCH+any(DOORS)+(Math.random()<.5?-1:1)*between(.9,1.3);b=between(3.5,4.8);}
    else{a=between(-16,16);b=between(3.8,8.6);}
    w.look=this.lookAtTrack(w);return stationPoint(s,a,b,0);
  }
  lookAtTrack(w){const s=w.station;return Math.atan2(s.side[0],s.side[1])+(w.mode==='hall'?Math.random()*6.28:between(-.5,.5));}
  freePlace(i){const taken=this.people.filter(w=>w.mode==='ride'&&w.train===i).map(w=>w.place),free=PLACES.filter(p=>!taken.includes(p));const seats=free.filter(p=>p.seat);const from=seats.length&&Math.random()<.72?seats:free,p=this.crowd.at,near=from.filter(q=>{const o=this.where(i,q.u,q.v);return Math.hypot(o.x-p.x,o.z-p.z)<9;});return any(near.length&&Math.random()<.6?near:from);} // 플레이어가 있는 칸이 비어 보이지 않게 가까운 자리를 조금 더 고른다
  // ---------- 움직이기 ----------
  // 자리에 닿으면 앉거나 통로를 보고 선다.
  settle(w){w.path=[];w.sit=w.place.seat?Math.random()<.4?'phone':'seat':'';w.face=w.v>0?Math.PI/2:-Math.PI/2;}
  // 정해 둔 점들을 차례로 지난다. 다 지났으면 true
  follow(w,x,y,dt){
    let left=PACE*dt;w.speed=PACE;while(w.path.length){const [p,q]=w.path[0],dx=p-w[x],dy=q-w[y],d=Math.hypot(dx,dy);if(d>left){w[x]+=dx/d*left;w[y]+=dy/d*left;w.dx=dx/d;w.dy=dy/d;return false;}left-=d;w[x]=p;w[y]=q;w.path.shift();}
    w.speed=0;return true;
  }
  // 열차 안의 (u,v)를 세상 자리로 옮긴다.
  carry(w,dt){const p=this.where(w.train,w.u,w.v);w.x=p.x;w.y=p.y;w.z=p.z;w.floor=undefined;const want=p.yaw+(w.path.length?Math.atan2(-(w.dy??0),w.dx??1):w.face);w.yaw=w.sit||!dt?want:w.yaw+wrap(want-w.yaw)*Math.min(1,dt*9);}
  toPlace(w){const p=w.place;w.sit='';w.path=[[w.u,0],[p.u,0],[p.u,p.v]];}
  update(w,dt){
    const c=this.crowd;w.phase=(w.phase+dt*(w.speed>.15?w.speed/1.6:.4))%1;
    if(w.mode==='ride'){
      const t=this.trains[w.train];
      if(t.station&&t.doors>.7&&w.docked!==t.station){w.docked=t.station;if(!w.path.length&&w.hops--<=0&&t.left>5){w.leaving=true;w.sit='';const u=doorOf(w.u);w.path=[[w.u,0],[u,0]];}}
      if(!t.station)w.docked=0;
      if(w.path.length){if(this.follow(w,'u','v',dt)){if(!w.leaving)this.settle(w);}}
      if(w.leaving&&!w.path.length){
        w.leaving=false;if(t.station&&t.doors>.9&&t.left>2.6){const s=stationOf(t.station);Object.assign(w,{mode:'out',station:s,floorKind:'deck',a:w.u,b:w.v*doorSide(s.id)});w.path=[[w.a,3],[w.a+between(-1.5,1.5),between(4.6,6)]];w.place=null;}
        else{w.hops=1;this.toPlace(w);}
      }
      if(w.mode==='ride'){this.carry(w,dt);return;}
    }
    if(w.mode==='out'||w.mode==='in'){
      const s=w.station,done=this.follow(w,'a','b',dt),p=stationPoint(s,w.a,w.b,s.platform);w.x=p.x;w.z=p.z;w.y=s.platform;w.floor=w.b>2?s.platform:undefined;
      const fx=s.dir[0]*(w.dx??0)+s.side[0]*(w.dy??0),fz=s.dir[1]*(w.dx??0)+s.side[1]*(w.dy??0);w.yaw+=wrap(Math.atan2(-fx,-fz)-w.yaw)*Math.min(1,dt*9);
      const t=w.mode==='in'?this.trains[w.train]:null,shut=t&&(t.station!==s.id||t.doors<.85);
      if(shut&&w.b>2.2){w.mode='deck';w.path=[];w.goal=null;w.pause=0;w.place=null;} // 문이 닫히면 다음 열차를 기다린다
      else if(done){
        if(w.mode==='out'){w.mode='deck';w.zone=()=>this.goal(w);w.goal=null;w.pause=0;w.docked=s.id;w.floor=s.platform;}
        else{Object.assign(w,{mode:'ride',u:w.a,v:w.b*doorSide(s.id),docked:s.id,hops:Math.random()*3|0,station:null,floorKind:''});this.toPlace(w);w.path.shift();}
      }
      return;
    }
    if(w.mode==='deck'){
      // 문이 열린 열차가 있으면 내리는 사람이 나올 때까지 조금 기다렸다가 탄다.
      const i=this.trains.findIndex(t=>t.station===w.station.id&&t.doors>.95),t=this.trains[i];
      if(!t)w.docked=0;
      else if(w.docked!==t.station&&t.left<8-(w.wait??=Math.random()*1.2)){w.docked=t.station;w.wait=undefined;const p=stationPoint(w.station,0,0,0),s=w.station,a=(w.x-p.x)*s.dir[0]+(w.z-p.z)*s.dir[1],b=(w.x-p.x)*s.side[0]+(w.z-p.z)*s.side[1],door=doorOf(a);
        const spot=Math.random()<.6&&Math.hypot(door-a,b)<6.5&&this.people.filter(o=>o.train===i&&(o.mode==='ride'||o.mode==='in')).length<13&&this.freePlace(i);if(spot){Object.assign(w,{mode:'in',train:i,a,b,place:spot});w.path=[[door,3],[door,0]];return;}}
    }
    c.walk(w,dt,c.riding);if(w.speed<.1&&w.pause>0&&w.look!==undefined&&c.time-w.talked>4)w.yaw+=wrap(w.look-w.yaw)*Math.min(1,dt*3);
  }
  // 가까운 승강장에 열차가 들어올 때와 문이 여닫힐 때 소리를 낸다.
  listen(at,riding,play){
    this.trains.forEach((t,i)=>{const p=this.where(i),d=Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z),old=this.sounds.get(i),now={coming:!t.station&&t.left<4.5,open:t.doors>.05,closing:t.station&&t.left<1.6};this.sounds.set(i,now);if(!old)return;const vol=Math.min(1,1.25-Math.max(0,d-14)/36);
      const mine=riding===i,here=STATIONS.some(s=>s.id===t.next&&Math.hypot(s.x-at.x,s.z-at.z)<30&&Math.abs(s.platform-at.y)<8);
      if(!mine&&now.coming&&!old.coming&&here)play('incoming');if(!mine&&d>48)return;if(now.open&&!old.open)play('slide',mine?.9:vol);if(now.closing&&!old.closing)play('closing',mine?.9:vol);});
  }
}
