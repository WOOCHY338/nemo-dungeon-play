// roads.js — 도시와 도시를 잇는 큰길. 지형(까는 블록, 가로등), 몬스터 자리, 지도가 같이 쓴다. 하늘 고속도로(highway.js)도 여기의 makeWay와 Net을 쓴다.
// corners는 길이 꺾이는 자리 [x, z, 굽은 곳의 반지름]이고, steps는 [처음 바닥 높이, 한 칸 오르는 곳, -한 칸 내려가는 곳, …](길을 따라 잰 거리)이다.
// 자리와 높이는 실제 지형에서 찾은 값이다. 지형 생성기의 씨앗이나 도시 자리를 바꾸면 다시 찾아야 한다.
import { STREETS,lightGap } from './light-city.js';
const PLANS=[
 {from:1,to:2,corners:[[1,-14],[1,-29,12],[-70,-29,24],[-82,-21,20],[-96,-21,20],[-107,-31,17],[-121.5,-31,7.5],[-121.5,-16]],steps:[66,7,11,96,100,-120,-124,-128,-133]},
 {from:1,to:3,corners:[[1,-14],[1,-34,18],[36,-60,18],[36,-104,14],[12,-104]],steps:[66,7,12,30,44,77,81,86,93,99,-118]},
 {from:3,to:4,corners:[[12,-104],[12,-140,40],[20,-160,30],[20,-184,12],[-5,-184]],steps:[74,11,15,19,23,27,31,35,39,43,47,51,55,59,63,67,71,75,79,83,87,91]},
 {from:3,to:5,corners:[[12,-104],[48,-104,100],[104,-101]],steps:[74,6,-38,-52,-76,-80,-84,-88]},
 {from:1,to:5,corners:[[1,-14],[1,-34,12],[155,-34,20],[155,-101,14],[134,-101]],steps:[66,7,12,29,-99,-109,-121,174,183,187,191,195,199,203,207,211,-217,-221,-225,-229,-233,-237]},
 {from:4,to:6,corners:[[-5,-184],[-18,-184,20],[-41,-206,20],[-41,-285,40],[-57,-310,40],[-57,-404,12],[-66,-418,12],[-81,-418]],steps:[95,11,15,19,23,-41,-45,-49,-56,-60,-64,-68,-72,-77,-82,-86,-90,-94,-98,-102,-106,-110,-114,-118,-122,-126,-130,-134,-138,-142,-146,-150,-156,-200,-222,-229,-235]},
 {from:2,to:6,corners:[[-121.5,-16],[-121.5,-190,70],[-142,-225,70],[-142,-338,40],[-112,-368,30],[-57,-368,10],[-57,-404,12],[-66,-418,12],[-81,-418]],steps:[66,24,28,38,55,105,135,139,-181,-196,-205,-315,-320,-324,346,384,398,-429,-436,-442]},
 {from:7,to:5,corners:[[142,-198],[142,-118,16],[149,-101]],steps:[67,9,13,26,-45,-50,54,66,85,89]},
 ...STREETS,
];
export const ROAD_HALF=4.5,VERGE=6.5; // 차가 다니는 너비의 반, 평평한 갓길까지의 너비
// 꺾이는 자리를 둥글게 편 점들로 바꾼다. 굽은 곳은 2칸마다 점을 찍는다.
export function curve(corners,closed=false){
 const out=[],n=corners.length,put=(x,z)=>{const l=out[out.length-1];if(!l||Math.hypot(l.x-x,l.z-z)>.01)out.push({x,z});};
 for(let i=0;i<n;i++){
  const [x,z,r]=corners[i];if(!closed&&(i===0||i===n-1)){put(x,z);continue;}
  const a=corners[(i+n-1)%n],b=corners[(i+1)%n],la=Math.hypot(x-a[0],z-a[1]),lb=Math.hypot(b[0]-x,b[1]-z),ax=(x-a[0])/la,az=(z-a[1])/la,bx=(b[0]-x)/lb,bz=(b[1]-z)/lb;
  const turn=Math.atan2(ax*bz-az*bx,ax*bx+az*bz),t=r*Math.tan(Math.abs(turn)/2);if(Math.abs(turn)<.01){put(x,z);continue;}
  const s=Math.sign(turn),cx=x-ax*t-az*r*s,cz=z-az*t+ax*r*s,from=Math.atan2(z-az*t-cz,x-ax*t-cx),k=Math.max(2,Math.ceil(Math.abs(turn)*r/2));
  for(let j=0;j<=k;j++)put(cx+Math.cos(from+turn*j/k)*r,cz+Math.sin(from+turn*j/k)*r);
 }
 if(closed)out.push({...out[0]});return out;
}
// 길 하나. y는 바닥 블록의 높이라서 서는 높이는 y+1이다.
export function makeWay({corners,steps,half,closed=false,...rest}){
 const points=curve(corners,closed),at=[0];for(let i=1;i<points.length;i++)at.push(at[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const length=at[at.length-1],heights=new Int16Array(Math.ceil(length)+2);let y=steps[0];for(let s=0,k=1;s<heights.length;s++){while(k<steps.length&&Math.abs(steps[k])<=s){y+=Math.sign(steps[k]);k++;}heights[s]=y;}
 return Object.freeze({...rest,half,closed,points,at,length,height:s=>heights[Math.max(0,Math.min(heights.length-1,Math.round(s)))]});
}
// 길 위 s 자리. y는 서는 높이. out을 주면 새 객체를 만들지 않는다.
export function alongWay(w,s,out={x:0,y:0,z:0,yaw:0}){
 s=w.closed?((s%w.length)+w.length)%w.length:Math.max(0,Math.min(w.length,s));let a=0,b=w.at.length-1;while(b-a>1){const m=(a+b)>>1;if(w.at[m]<=s)a=m;else b=m;}
 const p=w.points[a],q=w.points[b],k=(s-w.at[a])/(w.at[b]-w.at[a]);out.x=p.x+(q.x-p.x)*k;out.z=p.z+(q.z-p.z)*k;out.y=w.height(s)+1;out.yaw=Math.atan2(p.x-q.x,p.z-q.z);return out;
}
// 여러 길에서 가까운 자리를 빨리 찾는 표. far칸보다 멀면 못 찾을 수 있다.
const BIN=32;
export class Net{
 constructor(ways,far){this.ways=ways;this.bins=new Map();ways.forEach((w,n)=>{for(let i=1;i<w.points.length;i++){const a=w.points[i-1],b=w.points[i],seg={n,x:a.x,z:a.z,ex:b.x-a.x,ez:b.z-a.z,len:w.at[i]-w.at[i-1],s:w.at[i-1]};
  for(let x=Math.floor((Math.min(a.x,b.x)-far)/BIN);x<=Math.floor((Math.max(a.x,b.x)+far)/BIN);x++)for(let z=Math.floor((Math.min(a.z,b.z)-far)/BIN);z<=Math.floor((Math.max(a.z,b.z)+far)/BIN);z++){const k=x*4096+z,l=this.bins.get(k);if(l)l.push(seg);else this.bins.set(k,[seg]);}}});}
 near(x,z){return this.bins.get(Math.floor(x/BIN)*4096+Math.floor(z/BIN))??[];}
 distance(x,z){let best=Infinity;for(const g of this.near(x,z)){const u=Math.max(0,Math.min(1,((x-g.x)*g.ex+(z-g.z)*g.ez)/(g.len*g.len)));best=Math.min(best,Math.hypot(x-g.x-g.ex*u,z-g.z-g.ez*u));}return best;}
 // 길마다 가장 가까운 자리 {way, d: 가운데까지, s: 길을 따라 잰 거리, v: 오른쪽이 +, y: 바닥 높이}. reach보다 먼 길은 뺀다.
 hits(x,z,reach=Infinity){
  const out=[];for(const g of this.near(x,z)){const u=Math.max(0,Math.min(1,((x-g.x)*g.ex+(z-g.z)*g.ez)/(g.len*g.len))),dx=x-g.x-g.ex*u,dz=z-g.z-g.ez*u,d=Math.hypot(dx,dz);if(d>reach)continue;
   let h=out.find(o=>o.n===g.n);if(!h)out.push(h={n:g.n,way:this.ways[g.n],d:Infinity});if(d<h.d){h.d=d;h.s=g.s+u*g.len;h.v=(g.ex*dz-g.ez*dx)/g.len;}}
  for(const h of out)h.y=h.way.height(h.s);return out.sort((a,b)=>a.d-b.d);
 }
}
// 지나는 점(points), 길이, 높이(height)를 가진 길. 도시 사이의 큰길 뒤에 라이트 시티의 거리가 온다.
export const ROADS=PLANS.map(p=>makeWay({...p,half:ROAD_HALF}));
const net=new Net(ROADS,26);
// 가장 가까운 길 가운데까지의 거리. 26칸보다 멀면 Infinity일 수 있다.
export const roadDistance=(x,z)=>net.distance(x,z);
export const roadsIn=(x,z)=>net.near(x,z).length>0; // 이 자리가 든 32칸 안팎에 길이 있는가
export const roadHits=(x,z,reach)=>net.hits(x,z,reach);
// 가로등: 길을 따라 24칸마다 왼쪽과 오른쪽 갓길에 번갈아 선다. 다른 길을 막는 자리는 뺀다. out은 등이 뻗는 쪽(길 쪽)이다.
const posts=new Map(),near=(x,z)=>(x>>4)*4096+(z>>4),_p={};
export const LAMPS=[];
for(const r of ROADS)for(let s=16,side=1;s<r.length-6;s+=24,side=-side){alongWay(r,s,_p);const rx=Math.cos(_p.yaw)*side,rz=-Math.sin(_p.yaw)*side,x=Math.floor(_p.x+rx*5.8),z=Math.floor(_p.z+rz*5.8);
 if(roadDistance(x+.5,z+.5)<5.1||LAMPS.some(l=>Math.hypot(l.x-x,l.z-z)<12))continue;const lamp={x,z,y:_p.y-1,out:Math.abs(rx)>Math.abs(rz)?[-Math.sign(rx),0]:[0,-Math.sign(rz)]};LAMPS.push(lamp);const k=near(x,z);posts.set(k,[...posts.get(k)??[],lamp]);}
// 그 칸에 서 있거나(0) 팔이 뻗은(1, 2) 가로등. 없으면 null
export function lampAt(x,z){for(const [a,b]of[[0,0],[-3,0],[3,0],[0,-3],[0,3]])for(const l of posts.get(near(x+a,z+b))??[])for(let k=0;k<3;k++)if(l.x+l.out[0]*k===x&&l.z+l.out[1]*k===z)return {lamp:l,arm:k};return null;}
export const postAt=(x,z)=>lampAt(x,z)?.arm===0;
