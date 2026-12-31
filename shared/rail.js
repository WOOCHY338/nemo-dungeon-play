// rail.js — 하늘을 도는 전철 노선 두 개의 선로, 역, 개찰구, 시간표. 규칙, 지형(역과 기둥), 화면이 같이 쓴다.
// 역의 자리는 실제 지형에서 찾은 값이다. 지형 생성기의 씨앗이나 도시 자리를 바꾸면 다시 찾아야 한다.
// 역 안의 자리는 (a,b)로 적는다. a는 열차가 가는 방향이 +, b는 선로 가운데(0)에서 승강장 쪽이 +이다.
import { zoneOf } from './regions.js';
const R=36,GAP=24; // 굽은 길의 반지름, 역 가운데에서 앞뒤로 곧은 길이
export const FARE=10; // 한 번 타는 값(크레딧)
const NET=[
 {id:1,name:'순환선',color:'#ff3d96',trains:3,stops:[1,3,5,4,6,2]},
 {id:2,name:'하늘선',color:'#26e2ff',trains:2,stops:[7,8,9,10]},
];
// transfer가 있는 두 역은 한 건물의 아래층과 위층이다. ground가 없는 역은 위층이라 땅과 닿지 않는다.
const SPOTS=[
 {id:1,name:'네온 광장',x:-40,z:2,ground:68,platform:99,dir:[0,-1],side:[1,0],transfer:7,hall:{a0:-18,a1:16,b1:24}},
 {id:2,name:'궤도 정거장',x:-158,z:-4,ground:67,platform:95,dir:[0,1],side:[1,0]},
 {id:3,name:'의체 골목',x:-36,z:-73,ground:73,platform:102,dir:[0,-1],side:[1,0],transfer:8},
 {id:4,name:'데이터 성채',x:-67,z:-160,ground:84,platform:106,dir:[0,-1],side:[1,0],hall:{a0:-18,a1:10,b1:26}},
 {id:5,name:'코어 시티',x:124,z:-57,ground:69,platform:98,dir:[1,0],side:[0,-1],hall:{a0:-18,a1:18,b1:23}},
 {id:6,name:'수상 도시',x:-123,z:-399,ground:68,platform:95,dir:[0,-1],side:[1,0],hall:{a0:-18,a1:18,b1:23}},
 {id:7,name:'네온 광장',x:-40,z:2,platform:113,dir:[0,-1],side:[1,0],transfer:1},
 {id:8,name:'의체 골목',x:-36,z:-73,platform:116,dir:[0,-1],side:[1,0],transfer:3},
 {id:9,name:'전망대',x:80,z:-144,ground:75,platform:120,dir:[1,0],side:[0,1],kind:'view'},
 {id:10,name:'하늘정원',x:38,z:6,ground:67,platform:108,dir:[0,1],side:[1,0],kind:'garden'},
];
// 역 건물이 차지하는 칸: A는 a0~a1, B는 1~b1(입구 줄). 길, 도시, 강에 닿는 역만 SPOTS의 hall로 줄인다.
const HALL={a0:-18,a1:18,b1:26};
// 5x5 유리 승강기의 가운데. 건물과 승강장을 잇는 것이 둘이고, 갈아타는 것은 환승역에만 있다. 승강장에서는 선로 쪽(LIFT_B-LIFT_OUT), 역 건물에서는 입구 쪽(LIFT_B+LIFT_OUT)에 선다.
export const LIFT_B=12.5,LIFT_OUT=3.5,LIFTS_A=Object.freeze([-3.5,4.5]),SWAP_A=12.5;
export const GATES_A=Object.freeze([-2.5,.5,3.5]),gateRow=s=>s.hall.b1-5; // 개찰구 세 칸과 그 줄의 칸 번호. 이 줄은 천장까지 막혀 있다
export const FOOT={a:21,b0:-3,b1:27}; // 역이 차지하는 네모
export const stationPoint=(s,a,b,y)=>({x:s.x+a*s.dir[0]+b*s.side[0],y,z:s.z+a*s.dir[1]+b*s.side[1]});
export const STATIONS=Object.freeze(SPOTS.map(s=>{
 const line=NET.findIndex(l=>l.stops.includes(s.id)),over=SPOTS.find(o=>o.id===s.transfer),lifts=[],hall=a=>stationPoint(s,a,LIFT_B+LIFT_OUT,s.ground),deck=(q,a)=>stationPoint(s,a,LIFT_B-LIFT_OUT,q.platform);
 if(s.ground)for(const a of LIFTS_A)lifts.push({a,from:hall(a),to:deck(s,a),text:'승강장으로 올라가기'},{a,from:deck(s,a),to:hall(a),text:'역 건물로 내려가기'});
 if(over)lifts.push({a:SWAP_A,from:deck(s,SWAP_A),to:deck(over,SWAP_A),text:NET[1-line].name+'으로 갈아타기'});
 return Object.freeze({kind:'town',hall:HALL,...s,ground:s.ground??0,transfer:s.transfer??0,line,region:zoneOf(s),lifts});}));
export const stationOf=id=>STATIONS[id-1];
export const GATES=Object.freeze(STATIONS.filter(s=>s.ground).flatMap(s=>GATES_A.map(a=>({station:s.id,outside:stationPoint(s,a,gateRow(s)+2,s.ground),inside:stationPoint(s,a,gateRow(s)-1,s.ground)}))));

const TAU=Math.PI*2,mod=(a,m)=>((a%m)+m)%m,arcOf=a=>{const m=mod(a,TAU);return TAU-m<1e-6?0:m;};
// 원호, 곧은 길, 원호로 두 자리를 잇는 가장 짧은 길. p는 {x,z,t:방향 각}
function link(p,q){
 let best=null;for(const s of[1,-1])for(const e of[1,-1]){
  const ax=p.x-s*R*Math.sin(p.t),az=p.z+s*R*Math.cos(p.t),bx=q.x-e*R*Math.sin(q.t),bz=q.z+e*R*Math.cos(q.t),dx=bx-ax,dz=bz-az,D=Math.hypot(dx,dz);if(s!==e&&D<2*R)continue;
  const len=s===e?D:Math.sqrt(D*D-4*R*R),phi=Math.atan2(dz,dx)+(s===e?0:s*Math.atan2(2*R,len)),u=arcOf(s*(phi-p.t)),w=arcOf(e*(q.t-phi)),total=(u+w)*R+len;if(!best||total<best.total)best={s,e,ax,az,bx,bz,len,phi,u,w,total};}
 return best;
}
const ease=t=>{const k=.28,m=1/(1-k);return t<k?m*t*t/(2*k):t>1-k?1-m*(1-t)*(1-t)/(2*k):m*(t-k/2);}; // 천천히 기울기 시작해서 천천히 끝난다
const blur=(p,w)=>{const n=p.length,o=new Float64Array(n);let sum=0;for(let i=-w;i<=w;i++)sum+=p[mod(i,n)];for(let i=0;i<n;i++){o[i]=sum/(2*w+1);sum+=p[(i+w+1)%n]-p[mod(i-w,n)];}return o;};
export function layTrack(stops,GRID=.5){
 let X=[],Y=[],Z=[];const n=stops.length,put=(x,y,z)=>{X.push(x);Y.push(y);Z.push(z);};
 for(let i=0;i<n;i++){
  const a=stops[i],b=stops[(i+1)%n],[ax,az]=a.dir,[bx,bz]=b.dir,p={x:a.x+ax*GAP,z:a.z+az*GAP,t:Math.atan2(az,ax)},q={x:b.x-bx*GAP,z:b.z-bz*GAP,t:Math.atan2(bz,bx)},c=link(p,q),ya=a.platform,yb=b.platform,N=Math.round(c.total);
  for(let k=-GAP;k<GAP;k++)put(a.x+ax*k,ya,a.z+az*k);
  for(let k=0;k<N;k++){const s=k/N*c.total;let x,z;
   if(s<c.u*R){const t=p.t+c.s*s/R;x=c.ax+c.s*R*Math.sin(t);z=c.az-c.s*R*Math.cos(t);}
   else if(s<c.u*R+c.len){const d=s-c.u*R;x=c.ax+c.s*R*Math.sin(c.phi)+Math.cos(c.phi)*d;z=c.az-c.s*R*Math.cos(c.phi)+Math.sin(c.phi)*d;}
   else{const t=c.phi+c.e*(s-c.u*R-c.len)/R;x=c.bx+c.e*R*Math.sin(t);z=c.bz-c.e*R*Math.cos(t);}
   put(x,ya+(yb-ya)*ease(s/c.total),z);}
 }
 // 곧은 길에서 굽은 길로 넘어갈 때 갑자기 꺾이지 않게 고르게 편 뒤, 길이가 일정한 점으로 다시 찍는다.
 X=blur(blur(X,4),4);Y=blur(blur(Y,4),4);Z=blur(blur(Z,4),4);
 const m=X.length,at=new Float64Array(m+1);for(let i=0;i<m;i++){const j=(i+1)%m;at[i+1]=at[i]+Math.hypot(X[j]-X[i],Y[j]-Y[i],Z[j]-Z[i]);}
 const length=at[m],count=Math.round(length/GRID),step=length/count,data=new Float64Array((count+1)*5);
 for(let i=0,j=0;i<=count;i++){const s=Math.min(i*step,length);while(j<m-1&&at[j+1]<s)j++;const k=(s-at[j])/(at[j+1]-at[j]),e=(j+1)%m,h=i*5;data[h]=X[j]+(X[e]-X[j])*k;data[h+1]=Y[j]+(Y[e]-Y[j])*k;data[h+2]=Z[j]+(Z[e]-Z[j])*k;}
 for(let i=0;i<=count;i++){const w=3,e=mod(i+w,count)*5,f=mod(i-w,count)*5,dx=data[e]-data[f],dy=data[e+1]-data[f+1],dz=data[e+2]-data[f+2];let yaw=Math.atan2(-dx,-dz);if(i){const b=data[i*5-2];yaw=b+mod(yaw-b+Math.PI,TAU)-Math.PI;}data[i*5+3]=yaw;data[i*5+4]=Math.atan2(dy,Math.hypot(dx,dz));}
 return {length,count,step,data};
}
const TRACKS=NET.map(l=>layTrack(l.stops.map(stationOf)));
export const LINES=Object.freeze(NET.map((l,i)=>Object.freeze({...l,length:TRACKS[i].length})));
export const LENGTH=TRACKS[0].length;
// 선로 위 s 자리의 열차 바닥. line은 LINES의 번호. out을 주면 새 객체를 만들지 않는다.
export function poseAt(s,line=0,out={x:0,y:0,z:0,yaw:0,pitch:0}){
 const {data:P,count,step,length}=TRACKS[line],f=mod(s,length)/step,i=Math.min(count-1,Math.floor(f)),k=f-i,h=i*5;
 out.x=P[h]+(P[h+5]-P[h])*k;out.y=P[h+1]+(P[h+6]-P[h+1])*k;out.z=P[h+2]+(P[h+7]-P[h+2])*k;out.yaw=P[h+3]+(P[h+8]-P[h+3])*k;out.pitch=P[h+4]+(P[h+9]-P[h+4])*k;return out;
}
// 역의 가운데가 그 노선 선로의 몇 번째 자리인가 (id로 찾는다)
export const STOP_AT=[];for(const t of STATIONS){const {data:P,count,step}=TRACKS[t.line];let h=0,d=Infinity;for(let i=0;i<count;i++){const e=Math.hypot(P[i*5]-t.x,P[i*5+2]-t.z);if(e<d){d=e;h=i*5;}}STOP_AT[t.id]=h/5*step+(t.x-P[h])*t.dir[0]+(t.z-P[h+2])*t.dir[1];}

// ---------- 열차 ----------
export const TRAINS=NET.reduce((n,l)=>n+l.trains,0),CARS=3,CAR_LENGTH=12,CAR_PITCH=12.4,CAR_HALF=1.5,CAR_OUT=1.72,TRAIN_HALF=17,CEILING=2.35;
export const DOORS=Object.freeze([-3.2,3.2]),DOOR_HALF=.8; // 한 칸의 문 자리(칸 가운데에서)와 반 너비
const CRUISE=22,RAMP=6,WAIT=630,OPEN=45; // 속도, 속도를 다 내는 데 걸리는 초, 서 있는 시간과 문이 움직이는 시간(1/60초)
// 노선마다 시간표 하나. 같은 노선의 열차는 같은 시간만큼 떨어져서 같은 시간표를 따른다. 한 바퀴에서 남는 한두 틱은 마지막 구간 끝에서 쉰다.
const PLANS=NET.map((n,line)=>{const length=TRACKS[line].length;let from=0;
 const legs=n.stops.map((id,i)=>{const to=n.stops[(i+1)%n.stops.length],s=STOP_AT[id],L=mod(STOP_AT[to]-s,length),v=Math.min(CRUISE,CRUISE*Math.sqrt(L/(CRUISE*RAMP))),ramp=RAMP*v/CRUISE,exact=ramp*2+(L-v*ramp)/v,ticks=Math.round(exact*60),k=exact*60/ticks,leg={id,to,s,L,v:v*k,ramp:ramp/k,time:ticks/60,from};from+=WAIT+ticks;return leg;});
 return {legs,period:Math.ceil(from/n.trains)*n.trains};});
const FLEET=NET.flatMap((n,line)=>Array.from({length:n.trains},(_,k)=>({line,shift:PLANS[line].period/n.trains*k})));
const gone=x=>x*x*x-x*x*x*x/2,smooth=x=>x*x*(3-2*x);
export function trainAt(clock,i,out={}){
 const {line,shift}=FLEET[i],{legs,period}=PLANS[line],t=mod(clock+shift,period);let j=legs.length-1;while(j&&legs[j].from>t)j--;const l=legs[j],u=t-l.from;
 out.line=line;out.next=l.to;out.from=l.id;out.total=l.time;out.left=u<WAIT?(WAIT-u)/60:l.time-(u-WAIT)/60; // left는 떠날 때나 다음 역에 닿을 때까지 남은 초
 if(u<WAIT){out.s=l.s;out.speed=0;out.station=l.id;out.doors=Math.max(0,Math.min(1,(u-15)/OPEN,(WAIT-15-u)/OPEN));return out;}
 const w=Math.min(l.time,(u-WAIT)/60),r=l.ramp,left=l.time-w;let d;
 if(w<r){d=l.v*r*gone(w/r);out.speed=l.v*smooth(w/r);}else if(left<r){d=l.L-l.v*r*gone(left/r);out.speed=l.v*smooth(left/r);}else{d=l.v*(w-r/2);out.speed=l.v;}
 out.s=mod(l.s+d,TRACKS[line].length);out.station=0;out.doors=0;return out;
}
// 그 역에 다음 열차가 설 때까지 남은 초. 서 있으면 0
export function waitFor(clock,id){
 const {line}=stationOf(id),{legs,period}=PLANS[line];let from=0,best=Infinity;for(const l of legs)if(l.id===id)from=l.from;
 for(const f of FLEET){if(f.line!==line)continue;const u=mod(clock+f.shift-from,period);if(u<WAIT-60)return 0;best=Math.min(best,period-u);}return best/60;
}
// 그 역에서 문이 열리는 쪽: 가는 방향의 오른쪽이면 1, 왼쪽이면 -1
const DOOR_SIDE=[];for(const {id,dir,side}of STATIONS)DOOR_SIDE[id]=Math.sign(side[0]*-dir[1]+side[1]*dir[0]);
export const doorSide=id=>DOOR_SIDE[id]??0;
// j번째 칸(0이 맨 앞)의 자리. 앞뒤 바퀴가 선로 위에 놓이게 잡는다.
const _a={},_b={};
export function carPose(s,line,j,out={x:0,y:0,z:0,yaw:0,pitch:0}){
 const c=s+(1-j)*CAR_PITCH;poseAt(c+4,line,_a);poseAt(c-4,line,_b);const dx=_a.x-_b.x,dy=_a.y-_b.y,dz=_a.z-_b.z;
 out.x=(_a.x+_b.x)/2;out.y=(_a.y+_b.y)/2;out.z=(_a.z+_b.z)/2;out.yaw=Math.atan2(-dx,-dz);out.pitch=Math.atan2(dy,Math.hypot(dx,dz));return out;
}
// 열차 안의 (u,v,h)를 세상 자리로 바꾼다. 칸을 넘을 때도 이어진다. s는 열차 가운데의 자리.
const _c={},_d={};
const place=(s,line,j,u,v,h,out)=>{const p=carPose(s,line,j,_c),l=u-(1-j)*CAR_PITCH,cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),f=l*cp-h*sp;out.x=p.x-sy*f+cy*v;out.y=p.y+l*sp+h*cp;out.z=p.z-cy*f-sy*v;out.yaw=p.yaw;out.pitch=p.pitch;return out;};
export function insidePoint(s,line,u,v,h,out={x:0,y:0,z:0,yaw:0,pitch:0}){
 const j=Math.max(0,Math.min(CARS-1,1-Math.round(u/CAR_PITCH)));place(s,line,j,u,v,h,out);
 for(let g=0;g<CARS-1;g++){const mid=(.5-g)*CAR_PITCH,k=(u-mid)/.8;if(Math.abs(k)>=.5)continue;
  const o=j===g?g+1:g;place(s,line,o,u,v,h,_d);const w=j===g?.5-k:.5+k,turn=mod(_d.yaw-out.yaw+Math.PI,TAU)-Math.PI;out.x+=(_d.x-out.x)*w;out.y+=(_d.y-out.y)*w;out.z+=(_d.z-out.z)*w;out.yaw+=turn*w;out.pitch+=(_d.pitch-out.pitch)*w;}
 return out;
}
// 칸 안의 물건. 문 앞과 가운데 통로는 비어 있다. 화면(train.js)도 이 자리를 그대로 그린다.
export const SEAT={from:.86,back:1.32,top:.48,backTop:1.15,zones:Object.freeze([[-1.85,1.85],[4.55,5.6],[-5.6,-4.55]])};
export const POLES=Object.freeze([-4.4,-2,2,4.4]),POLE_V=.86,NECK={u:5.75,v:.75,h:2.1};
export function solidInside(u,v,h){
 const V=Math.abs(v);if(V>=CAR_HALF||Math.abs(u)>=TRAIN_HALF||h>=CEILING)return true;
 const j=Math.max(-1,Math.min(1,Math.round(u/CAR_PITCH))),l=u-j*CAR_PITCH,L=Math.abs(l);
 if(L>NECK.u&&(V>NECK.v||h>NECK.h))return Math.abs(u)<TRAIN_HALF; // 칸과 칸 사이의 문틀
 for(const p of POLES)if(Math.abs(l-p)<.05&&Math.abs(V-POLE_V)<.05)return true;
 if(j&&Math.sign(l)===j&&L>=4.4)return V>SEAT.from&&h<1.05; // 앞뒤 끝 칸의 창가 탁자
 for(const [a,b]of SEAT.zones)if(l>=a&&l<=b){if(V>SEAT.from&&h<SEAT.top||V>SEAT.back&&h<SEAT.backTop)return true;}
 return h>1.95&&V>1.1&&L<1.85; // 선반
}
// ---------- 거리 ----------
const BIN=16,FAR=40,bins=new Map(),key=(x,z)=>x*4096+z;
for(const {data:P,count}of TRACKS)for(let i=0;i<count;i+=4){const h=i*5,e=Math.min(i+4,count)*5,k=key(Math.floor(P[h]/BIN),Math.floor(P[h+2]/BIN)),l=bins.get(k),seg=[P[h],P[h+2],P[e]-P[h],P[e+2]-P[h+2]];if(l)l.push(seg);else bins.set(k,[seg]);}
// 가장 가까운 선로나 역까지의 수평 거리. 40칸보다 멀면 Infinity
export function railDistance(x,z){
 let d=Infinity;const X=Math.floor(x/BIN),Z=Math.floor(z/BIN);
 for(const s of STATIONS){if(!s.ground)continue;const dx=x-s.x,dz=z-s.z,a=Math.abs(dx*s.dir[0]+dz*s.dir[1])-FOOT.a,b=dx*s.side[0]+dz*s.side[1];d=Math.min(d,Math.hypot(Math.max(0,a),Math.max(0,FOOT.b0-b,b-FOOT.b1)));}
 for(let r=0;r<=3;r++){if((r-1)*BIN>d)break;for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const l=bins.get(key(X+i,Z+j));if(l)for(const [ax,az,ex,ez]of l){const k=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez))),t=Math.hypot(x-ax-ex*k,z-az-ez*k);if(t<d)d=t;}}}
 return d>FAR?Infinity:d;
}
