// vehicles.js — 오토바이, 하늘 차, 기차를 탔을 때의 움직임. 서버 몫과 화면이 똑같이 부른다(Player.update가 부른다).
// heading은 탈것이 향한 쪽이고 yaw는 보는 쪽이다. 탈것은 보는 쪽으로 정해진 빠르기만큼씩 돌아간다.
import { isSolid, isLiquid, waterHeight } from '../js/blocks.js';
import { trainAt, poseAt, insidePoint, solidInside, STATIONS, GATES, LIFT_B, stationPoint, TRAINS, TRAIN_HALF, CAR_HALF } from './rail.js';
// 등급마다 빠르기(m/s)와 힘이 다르고, 크기는 같다. top은 그냥 달릴 때, boost는 Shift를 누를 때다. 빠르기 차이는 주로 boost에 두어 좁은 길에서도 몰 만하게 한다.
// boost는 60(한 번에 한 칸)보다 작아야 벽을 뚫지 않는다. 등급의 순서는 저장에 들어가므로 바꾸지 않는다.
const grades=(base,list)=>Object.freeze(list.map(g=>Object.freeze({...base,...g})));
export const RIDES=Object.freeze({
 bike:{name:'오토바이',half:.5,tall:1.9,grades:grades({half:.5,tall:1.9,back:5},[
  {name:'일반 오토바이',price:250,top:16,boost:23,gain:13,turn:3.3,jump:10},{name:'스포츠 오토바이',price:1200,top:18,boost:28,gain:17,turn:3.5,jump:10.5},
  {name:'슈퍼 오토바이',price:4000,top:20,boost:35,gain:22,turn:3.7,jump:11.5},{name:'하이퍼 오토바이',price:10000,top:23,boost:44,gain:29,turn:3.9,jump:13}])},
 car:{name:'하늘 차',half:1.1,tall:1.7,grades:grades({half:1.1,tall:1.7,back:8},[
  {name:'일반 하늘 차',price:900,top:20,boost:27,gain:15,turn:2.1,lift:12},{name:'스포츠 하늘 차',price:2800,top:22,boost:33,gain:19,turn:2.3,lift:14},
  {name:'슈퍼 하늘 차',price:7500,top:25,boost:42,gain:25,turn:2.45,lift:17},{name:'하이퍼 하늘 차',price:18000,top:28,boost:54,gain:34,turn:2.6,lift:21}])},
 boat:{name:'배',half:1.1,tall:1.9,grades:grades({half:1.1,tall:1.9,back:7},[
  {name:'통통배',price:500,top:19,boost:27,gain:12,turn:1.9},{name:'스포츠 보트',price:2000,top:21,boost:33,gain:17,turn:2.1},
  {name:'슈퍼 보트',price:6000,top:24,boost:42,gain:23,turn:2.3},{name:'하이퍼 거북선',price:15000,top:27,boost:52,gain:31,turn:2.45}])},
 sub:{name:'잠수정',half:1.1,tall:1.7,grades:grades({half:1.1,tall:1.7,back:7},[
  {name:'꼬마 잠수정',price:1200,top:17,boost:24,gain:12,turn:2,lift:8},{name:'스포츠 잠수정',price:3600,top:19,boost:30,gain:16,turn:2.2,lift:10},
  {name:'슈퍼 잠수정',price:8500,top:22,boost:39,gain:22,turn:2.35,lift:12},{name:'하이퍼 고래',price:19000,top:25,boost:49,gain:30,turn:2.5,lift:15}])},
});
export const RIDE_KINDS=Object.freeze(Object.keys(RIDES));
export const WATERCRAFT=Object.freeze(['boat','sub']);
// 물에서 부르면 배를 타는 자리의 물높이. 발밑이나 앞 몇 칸 안에 배를 띄울 물이 있으면 그 자리를 준다. 없으면 null.
export function waterNear(b,world,deep=2){
 const y0=Math.floor(b.pos.y),fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 for(const d of[0,2,4,6,8,10])for(const a of[0,.5,-.5,1,-1,1.6,-1.6,2.4,-2.4,Math.PI]){
  const c=Math.cos(a),s=Math.sin(a),x=b.pos.x+(fx*c-fz*s)*d,z=b.pos.z+(fz*c+fx*s)*d;let top=null;
  for(let y=y0+2;y>=y0-7&&top===null;y--)if(isLiquid(world.getBlock(Math.floor(x),y,Math.floor(z)))&&!isLiquid(world.getBlock(Math.floor(x),y+1,Math.floor(z))))top=y+waterHeight(world.getBlock(Math.floor(x),y,Math.floor(z)));
  if(top===null)continue;const wet=(q,w)=>{for(let h=0;h<2;h++)if(isSolid(world.getBlock(Math.floor(x+q),Math.floor(top+.1)+h,Math.floor(z+w))))return false;for(let k=1;k<=deep;k++)if(!isLiquid(world.getBlock(Math.floor(x+q),Math.floor(top-.5)-k+1,Math.floor(z+w))))return false;return true;};
  if([[0,0],[1.3,1.3],[-1.3,1.3],[1.3,-1.3],[-1.3,-1.3]].every(([q,w])=>wet(q,w)))return {x,y:top,z};if(!d)break;
 }
 return null;
}
export const rideSpec=b=>RIDES[b.ride]?.grades[b.grade]??RIDES[b.ride]?.grades[0];
// 저장에서 읽은 탈것: 가진 등급의 번호들과 부를 때 나오는 것. 등급이 없던 때의 저장(true)은 그때와 모습과 빠르기가 같은 스포츠까지 준다.
export function readRides(rides,pick){
 const own={},use={};for(const k of Object.keys(RIDES)){const r=rides?.[k];own[k]=r===true?[0,1]:Array.isArray(r)?RIDES[k].grades.map((_,i)=>i).filter(i=>r.includes(i)):[];use[k]=own[k].includes(pick?.[k])?pick[k]:own[k].at(-1)??0;}return {rides:own,pick:use};
}
// 벽을 똑바로 이 빠르기(m/s)보다 빠르게 들이받으면 사고가 난다. 보통 속도(top)로는 나지 않고, 빠르게 달리다(boost) 정면으로 박을 때만 난다.
export const crashAt=r=>r.top*1.2;
export const carCrashAt=r=>r.top*1.33; // 다른 차와 마주 다가가는 빠르기가 이보다 크면 사고, 작으면 서로 밀리기만 한다
export const SKY=182; // 하늘 차가 올라갈 수 있는 높이
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),near=(v,to,step)=>v<to?Math.min(to,v+step):Math.max(to,v-step);
// 가려는 쪽 벽까지의 거리(없으면 Infinity). 벽과 나란할수록 멀어지므로, 모서리가 들쭉날쭉한 난간을 비스듬히 스쳤는지 똑바로 박았는지 가린다.
function ahead(b,world,dx,dz){for(let q=0;q<=b.hw*4+.4;q+=.12)for(const v of[0,-.2,.2])for(const h of[.5,1.4])if(isSolid(world.getBlock(Math.floor(b.pos.x+dx*q-dz*v),Math.floor(b.pos.y+h),Math.floor(b.pos.z+dz*q+dx*v))))return Math.max(q,b.hw);return Infinity;}
// 배는 물결 위에 떠 있고, 잠수정은 뛰기로 떠오르고 대시로 가라앉는다. 물이 얕은 곳이나 뭍에 닿으면 멈출 뿐 부서지지 않는다.
export const DRAFT=.35,SUB_TOP=1.05; // 수면에서 배 바닥까지, 잠수정이 떠 있을 때 바닥까지
function float(b,dt,keys,world,r){
 const top=b._waterTop(world);if(top===-Infinity){b.vel.y=Math.max(-30,b.vel.y-26*dt);return;}
 if(b.ride==='boat'){b.vel.y=Math.max(-6,Math.min(6,(top-DRAFT-b.pos.y)*9));return;}
 let sky=top;const X=Math.floor(b.pos.x),Z=Math.floor(b.pos.z);for(let y=Math.floor(top-.01)+1;y<top+30&&isLiquid(world.getBlock(X,y,Z));y++)sky=y+waterHeight(world.getBlock(X,y,Z));
 const gap=sky-SUB_TOP-b.pos.y,up=(keys.jump?1:0)-(keys.dash?1:0);b.vel.y=near(b.vel.y,up*r.lift,dt*26);if(gap<=.02&&b.vel.y>=0)b.vel.y=Math.max(-6,gap*8);else if(b.vel.y>0)b.vel.y=Math.min(b.vel.y,gap*6+.4);
}
export function drive(b,dt,keys,world){
 const r=rideSpec(b),steer=(keys.left?1:0)-(keys.right?1:0),back=keys.back&&!keys.forward,car=b.ride==='car',wet=b.ride==='boat'||b.ride==='sub';
 const off=wrap(b.yaw+steer*.9*(back?-1:1)-b.heading),grip=r.turn*Math.min(1,.35+Math.abs(b.speed)/9),step=Math.max(-grip*dt,Math.min(grip*dt,off));
 b.heading=wrap(b.heading+step);b.turn+=(step/(r.turn*dt)-b.turn)*Math.min(1,dt*9);b.boost=!!keys.sprint&&!!keys.forward;
 const want=keys.forward?b.boost?r.boost:r.top:back?-r.back:0;b.speed=near(b.speed,want,dt*(want*b.speed<0||!want?r.gain*1.5:r.gain));
 const dx=-Math.sin(b.heading),dz=-Math.cos(b.heading),x=b.pos.x,z=b.pos.z,y=b.pos.y;
 const fast=b.speed;let bang=0;b.crash=0;const slide=()=>{bang=0;b.vel.x=dx*b.speed;b.vel.z=dz*b.speed;b.pos.x+=b.vel.x*dt;const hitX=b._resolveX(world);b.pos.z+=b.vel.z*dt;const hitZ=b._resolveZ(world);bang=Math.hypot(hitX?dx*fast:0,hitZ?dz*fast:0);return hitX||hitZ;};
 let hit=slide();
 // 달리다가 한 칸짜리 턱은 저절로 넘는다. 넘지 못하면 처음 부딪힌 세기로 사고를 따진다.
 const force=wet?0:bang;if(hit&&(b.ride==='sub'||!wet&&(car||b.onGround))){const at={x:b.pos.x,z:b.pos.z};b.pos.x=x;b.pos.z=z;b.pos.y=y+1.01;const gone=()=>Math.hypot(b.pos.x-x,b.pos.z-z),far=Math.hypot(at.x-x,at.z-z);if(b.inside(world)||(slide(),gone()<=far+1e-4)){b.pos.x=at.x;b.pos.y=y;b.pos.z=at.z;}else hit=false;}
 if(hit&&force>=crashAt(r)){const real=fast*Math.min(1,(b.hw+.12)/ahead(b,world,dx*Math.sign(fast),dz*Math.sign(fast)));if(real>=crashAt(r))b.crash=real;}
 if(hit)b.speed=Math.sign(b.speed)*Math.min(Math.abs(b.speed),Math.hypot(b.pos.x-x,b.pos.z-z)/dt+1);
 if(wet)float(b,dt,keys,world,r);
 else if(car){b.vel.y=near(b.vel.y,((keys.jump?1:0)-(keys.dash?1:0))*r.lift,dt*34);if(b.pos.y>SKY&&b.vel.y>0)b.vel.y=0;}
 else{b.vel.y=Math.max(-55,b.vel.y-30*dt);if(keys.jump&&b.onGround&&!b.jumpHeld){b.vel.y=r.jump;b.onGround=false;}}
 b.jumpHeld=!!keys.jump;b.dashHeld=!!keys.dash;b.pos.y+=b.vel.y*dt;b._resolveY(world);
}
const at={x:0,y:0,z:0,yaw:0,pitch:0};
const place=(b,t)=>{const p=insidePoint(t.s,t.line,b.u,b.v,0,at);b.pos.x=p.x;b.pos.y=p.y;b.pos.z=p.z;};
const blocked=(u,v)=>[[.27,.27],[.27,-.27],[-.27,.27],[-.27,-.27]].some(([a,c])=>solidInside(u+a,v+c,.5));
// 기차 안에서는 기차를 기준으로 한 자리(u: 앞뒤, v: 오른쪽)를 걷는다. 기차가 달리거나 휘어도 바닥에서 미끄러지지 않는다.
export function walkTrain(b,dt,keys){
 const t=trainAt(b.clock,b.train),p=insidePoint(t.s,t.line,b.u,b.v,0,at),f=(keys.forward?1:0)-(keys.back?1:0),r=(keys.right?1:0)-(keys.left?1:0),n=Math.hypot(f,r)||1,a=b.yaw-p.yaw,pace=(keys.sprint?5.4:3.4)*dt/n;
 const du=(f*Math.cos(a)+r*Math.sin(a))*pace,dv=(r*Math.cos(a)-f*Math.sin(a))*pace,u=Math.max(-TRAIN_HALF+.4,Math.min(TRAIN_HALF-.4,b.u+du)),v=Math.max(-CAR_HALF+.35,Math.min(CAR_HALF-.35,b.v+dv));
 if(!blocked(u,b.v))b.u=u;if(!blocked(b.u,v))b.v=v;
 b.vel.x=b.vel.y=b.vel.z=0;b.onGround=true;b.jumpHeld=!!keys.jump;b.dashHeld=!!keys.dash;b.speed=t.speed;place(b,t);
}
// 문이 열린 기차 옆 승강장에 서 있으면 그 기차의 번호를, 아니면 -1을 준다.
export function trainNear(p,clock){
 for(let i=0;i<TRAINS;i++){const t=trainAt(clock,i);if(!t.station||t.doors<.5)continue;const q=poseAt(t.s,t.line),x=p.x-q.x,z=p.z-q.z,u=-x*Math.sin(q.yaw)-z*Math.cos(q.yaw),v=x*Math.cos(q.yaw)-z*Math.sin(q.yaw);if(Math.abs(u)<TRAIN_HALF+2&&Math.abs(v)<CAR_HALF+4.5&&Math.abs(p.y-q.y)<2.5)return i;}
 return -1;
}
export function board(b,i){const t=trainAt(b.clock,i),q=poseAt(t.s,t.line),x=b.pos.x-q.x,z=b.pos.z-q.z;b.halt();b.ride='train';b.train=i;b.u=Math.max(-TRAIN_HALF+1,Math.min(TRAIN_HALF-1,-x*Math.sin(q.yaw)-z*Math.cos(q.yaw)));b.v=0;place(b,t);}
// 내릴 수 있으면 승강장에 세우고 true
export function alight(b){
 const t=trainAt(b.clock,b.train);if(!t.station||t.doors<.5)return false;const s=STATIONS.find(s=>s.id===t.station),p=poseAt(t.s+b.u,t.line);b.setPosition(p.x+s.side[0]*(CAR_HALF+1.6),s.platform,p.z+s.side[1]*(CAR_HALF+1.6));return true;
}
// ---------- 승강기와 개찰구 ----------
// 지나는 동안 ride는 'lift'나 'gate', train은 PASSES의 번호, v는 순서(0 문 앞으로, 1 문이 열리면 걷기, 2 승강기가 움직이기, 3 내리기), u는 그 순서에서 지난 시간(1/60초)이다.
export const PASSES=Object.freeze([
 ...STATIONS.flatMap(s=>s.lifts.map(l=>({...l,kind:'lift',station:s,mid:stationPoint(s,l.a,LIFT_B,l.from.y),time:Math.round(60*(1+Math.abs(l.to.y-l.from.y)/12))}))),
 ...GATES.flatMap(g=>[{kind:'gate',enter:true,station:g.station,from:g.outside,to:g.inside,gate:g},{kind:'gate',enter:false,station:g.station,from:g.inside,to:g.outside,gate:g}])]);
export const passing=ride=>ride==='lift'||ride==='gate';
export const DOOR_TIME=18; // 문이 열리거나 닫히는 시간
const PACE=4.6,soft=x=>x*x*(3-2*x);
export function pass(b,i){b.halt();b.vel.x=b.vel.y=b.vel.z=0;b.dashWait=0;b.ride=PASSES[i].kind;b.train=i;}
export function passThrough(b,dt,keys){
 const p=PASSES[b.train],lift=p.kind==='lift',next=()=>{b.v++;b.u=0;},walk=to=>{const x=to.x-b.pos.x,z=to.z-b.pos.z,d=Math.hypot(x,z),k=d>PACE*dt?PACE*dt/d:1;b.pos.x+=x*k;b.pos.z+=z*k;return k===1;};
 b.vel.x=b.vel.y=b.vel.z=0;b.onGround=true;b.jumpHeld=!!keys.jump;b.dashHeld=!!keys.dash;b.u++;
 if(b.v===0){b.pos.y=p.from.y;if(walk(p.from))next();}
 else if(b.v===1){if(b.u>DOOR_TIME&&walk(lift?p.mid:p.to)){if(lift)next();else b.setPosition(p.to.x,p.to.y,p.to.z);}}
 else if(b.v===2){b.pos.y=p.from.y+(p.to.y-p.from.y)*soft(Math.max(0,Math.min(1,(b.u-DOOR_TIME)/p.time)));if(b.u>=p.time+DOOR_TIME*2)next();}
 else if(walk(p.to))b.setPosition(p.to.x,p.to.y,p.to.z);
}
// 지나는 중이면 {p, from: 들어가는 문이 열렸나, to: 나가는 문이 열렸나}, 아니면 null. 문 그림이 쓴다.
export function passDoors(b){if(!passing(b.ride))return null;const p=PASSES[b.train];return {p,from:b.v<2,to:b.v===3||b.v===2&&b.u>p.time+DOOR_TIME};}
const close=(p,a,r)=>Math.hypot(p.x-a.x,p.z-a.z)<r&&Math.abs(p.y-a.y)<2;
// 승강기 앞이면 그 승강기의 PASSES 번호와 안내 글을 준다.
export function liftNear(p){const i=PASSES.findIndex(l=>l.kind==='lift'&&close(p,l.from,2.2));return i<0?null:{i,text:PASSES[i].text};}
// 가장 가까운 개찰구의 PASSES 번호를 준다. enter가 true면 들어가는 쪽이다.
export function turnstileNear(p){let best=null,d=1.8;PASSES.forEach((g,i)=>{if(g.kind!=='gate')return;const q=Math.hypot(p.x-g.from.x,p.z-g.from.z);if(q<d&&Math.abs(p.y-g.from.y)<2){d=q;best={i,enter:g.enter,station:g.station};}});return best;}
