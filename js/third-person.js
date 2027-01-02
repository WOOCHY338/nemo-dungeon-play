// third-person.js — 3인칭 조종과 카메라. 보는 쪽(player.yaw)과 몸이 향한 쪽(face)을 따로 둔다.
// Pilot: 누른 키를 "보는 쪽 기준의 방향"으로 읽어 몸을 그쪽으로 돌리고, 규칙에는 몸의 방향과 키를 보낸다. 규칙(shared)은 그대로다.
// ChaseCam: 어깨 너머에서 따라가고 벽에 닿으면 당겨진다. 탈것은 보는 쪽으로 몰고, 카메라는 그 뒤에 곧게 붙는다.
import { rideSpec } from '../shared/vehicles.js';
import { config } from '../shared/balance-config.js';
export const VIEWS=[['near','3인칭'],['first','1인칭']];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=(dt,k)=>1-Math.exp(-dt*k);
const toward=(a,b,step)=>{const d=wrap(b-a);return wrap(a+clamp(d,-step,step));};
const NONE={forward:false,back:false,left:false,right:false};
// 몸(face)에서 본 방향 ang을 여덟 쪽의 키로 바꾼다
function eight(rel){const f=Math.cos(rel),s=Math.sin(rel);return {forward:f>.38,back:f<-.38,left:s>.38,right:s<-.38};}
export class Pilot{
  constructor(){this.face=0;this.fight=0;this.foe=null;this.moving=false;}
  reset(yaw){this.face=yaw;this.fight=0;this.foe=null;}
  // 칠 상대: 가까우면서, 가려는 쪽(서 있으면 보는 쪽)에 있는 몬스터
  pick(p,dir,list,reach){
    let best=null,low=Infinity;for(const m of list??[]){if(m.hp<=0||m.sea||m.phase==='dead')continue;const dx=m.x-p.x,dz=m.z-p.z,d=Math.hypot(dx,dz)-(m.width??1)/2;if(d>reach+2.2||Math.abs(m.y-p.y)>2.6)continue;const off=Math.abs(wrap(Math.atan2(-dx,-dz)-dir));if(off>1.9&&d>1.2)continue;const cost=Math.max(0,d)+off*1.5-(m===this.foe||m.id===this.foe?.id?.8:0);if(cost<low){low=cost;best=m;}}return best;
  }
  // 1/60초마다 한 번. keys는 누른 키, tilt는 손가락 스틱의 기울기(없으면 null), first는 걸을 때 1인칭인가. 규칙에 보낼 {yaw,keys}를 돌려준다.
  step(dt,player,keys,{first=false,tilt=null,list=null,weapon='sword',free=true}={}){
    const k=player.ride;if(k||first||!free){this.face=k&&rideSpec(player)?player.heading:player.yaw;this.moving=false;this.foe=null;return {yaw:player.yaw,keys};}
    const mf=(keys.forward?1:0)-(keys.back?1:0),ms=(keys.right?1:0)-(keys.left?1:0),moving=this.moving=!!(mf||ms),going=moving?wrap(player.yaw+(tilt?Math.atan2(-tilt.x,-tilt.y):Math.atan2(-ms,mf))):this.face;
    const want=moving?going:player.yaw,reach=config.weapons[weapon]?.arc?.reach??2.6;
    if(keys.attack||keys.charge)this.fight=.4;else this.fight=Math.max(0,this.fight-dt);
    if(this.fight>0){
      if(keys.attack||keys.charge||this.foe?.hp>0)this.foe=this.pick(player.pos,want,list,reach);
      const m=this.foe,dx=m?m.x-player.pos.x:0,dz=m?m.z-player.pos.z:0;if(keys.attack||keys.charge||m)this.face=m?wrap(Math.atan2(-dx,-dz)):toward(this.face,want,26*dt);
      let move=moving?eight(wrap(going-this.face)):NONE;
      // 팔이 조금 모자라면 한 걸음 다가가며 친다
      if(m&&!moving&&keys.attack&&!keys.charge&&Math.hypot(dx,dz)-(m.width??1)/2>reach*.72)move={...NONE,forward:true};
      return {yaw:this.face,keys:{...keys,...move}};
    }
    this.foe=null;if(!moving)return {yaw:this.face,keys};
    this.face=keys.dash&&!player.dashHeld?going:toward(this.face,going,(player.onGround?13:6)*dt);
    return {yaw:this.face,keys:{...keys,...NONE,forward:true}};
  }
}

const FOOT={near:{far:2.3,side:.45,up:1.56,fov:60},first:{far:0,side:0,up:1.62,fov:72}},AIM={far:1.6,side:.56,up:1.57,fov:50};
export class ChaseCam{
  // solid(x,y,z)는 그 칸이 막혔는가
  constructor(camera,solid,store=null){Object.assign(this,{camera,solid,store});this.view='near';try{const v=store?.getItem('nd_view');if(VIEWS.some(([id])=>id===v))this.view=v;}catch{}
    this.now={...FOOT[this.view]};this.back=this.now.far;this.lag={x:0,y:0,z:0};this.at=null;this.fov=this.now.fov;}
  set(view){this.view=view;try{this.store?.setItem('nd_view',view);}catch{}}
  next(step=1){const i=VIEWS.findIndex(([id])=>id===this.view);this.set(VIEWS[(i+step+VIEWS.length)%VIEWS.length][0]);return VIEWS.find(([id])=>id===this.view)[1];}
  // 눈으로 보는가(기차와 승강기 안, 1인칭)
  inner(player){return player.ride?!rideSpec(player):this.view==='first';}
  snap(){this.at=null;}
  // 카메라가 들어갈 자리인가. 모서리까지 본다.
  clear(x,y,z){for(const a of[-.17,.17])for(const b of[-.17,.17])for(const c of[-.15,.15])if(this.solid(Math.floor(x+a),Math.floor(y+c),Math.floor(z+b)))return false;return true;}
  lens(dt,fov,k){this.fov+=(fov-this.fov)*ease(dt,k);if(Math.abs(this.camera.fov-this.fov)>.03){this.camera.fov=this.fov;this.camera.updateProjectionMatrix();}}
  // 탈것: 보는 쪽의 바로 뒤. 벽이 있으면 앞으로 당긴다.
  ride(dt,p,player,height,calm){
    const k=player.ride,wet=k==='boat'||k==='sub',big=player.grade===3,d=player.dir(),far=k==='car'?8.2:wet?big?12.5:9.6:5.6,x=p.x,y=height+(k==='car'?2.3:k==='boat'?big?3.9:3.1:wet?2.4:2),z=p.z;let room=far;
    for(let q=.4;q<=far+.3;q+=.2)if(this.solid(Math.floor(x-d.x*q),Math.floor(y-d.y*q),Math.floor(z-d.z*q))){room=Math.max(.6,q-.45);break;}
    this.back=room<this.back?room:this.back+(room-this.back)*ease(dt,6);this.camera.position.set(x-d.x*this.back,y-d.y*this.back,z-d.z*this.back);this.lens(dt,72+(calm?0:Math.min(14,Math.abs(player.speed)*.5)),12);this.at=null;this.side=0;this.now.far=Math.min(this.back,5);
  }
  // p는 이번 프레임에 그릴 발 자리, lag는 턱을 오르내린 만큼의 눈높이, aim은 모아치기를 모으는 정도
  place(dt,p,player,{aim=0,lag=0,calm=false,height=p.y}={}){
    if(rideSpec(player)){this.ride(dt,p,player,height,calm);return this.back;}
    const inner=this.inner(player),run=!player.ride&&Math.hypot(player.vel.x,player.vel.z)>6.2,to=inner?FOOT.first:aim>.08?AIM:{...FOOT.near,far:FOOT.near.far+(run?.3:0),fov:FOOT.near.fov+(calm?0:player.slipping||run?6:0)};
    const c=this.now,e=ease(dt,inner&&c.far<.05?30:7);for(const n of['far','side','up'])c[n]+=(to[n]-c[n])*e;this.lens(dt,to.fov,8);
    // 카메라는 몸보다 아주 조금 늦게 따라온다. 프레임 길이가 들쭉날쭉해도 늦는 거리는 같게 셈한다.
    const L=this.lag,q=this.at;if(!q||inner||calm||dt<=0||Math.hypot(p.x-q.x,height-q.y,p.z-q.z)>6)L.x=L.y=L.z=0;else for(const n of['x','y','z']){const d=(n==='y'?height:p[n])-q[n],w=n==='y'?12:13,f=Math.exp(-dt*w);L[n]=clamp(L[n]*f+d*(1-f)/(w*dt),-1.5,1.5);}
    this.at={x:p.x,y:height,z:p.z};
    const fade=Math.min(1,c.far/2),x=p.x-L.x*fade,y=height+c.up+lag-L.y*fade,z=p.z-L.z*fade,sin=Math.sin(player.yaw),cos=Math.cos(player.yaw),d=player.dir(),pos=this.camera.position;
    if(c.far<.06){this.back=c.far;pos.set(x,y,z);return 0;}
    let side=0;for(let s=.1;s<=c.side+.001;s+=.09){if(!this.clear(x+cos*s,y,z-sin*s))break;side=s;}side=Math.min(side+.03,c.side);this.side=(this.side??side)+(side-(this.side??side))*ease(dt,side<(this.side??0)?30:6);
    const sx=x+cos*this.side,sz=z-sin*this.side;let room=c.far;for(let s=.15;s<=c.far+.15;s+=.15)if(!this.clear(sx-d.x*s,y-d.y*s,sz-d.z*s)){room=Math.max(.12,s-.2);break;}
    this.back=room<this.back?Math.max(room,this.back+(room-this.back)*ease(dt,38)):this.back+(room-this.back)*ease(dt,5);pos.set(sx-d.x*this.back,y-d.y*this.back,sz-d.z*this.back);return this.back;
  }
}
