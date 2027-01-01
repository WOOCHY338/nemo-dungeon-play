// roads.js — 도시와 도시를 잇는 큰길. 지형(까는 블록, 가로등), 몬스터 자리, 지도가 같이 쓴다. 하늘 고속도로(highway.js)도 여기의 makeWay와 Net을 쓴다.
// corners는 길이 꺾이는 자리 [x, z, 굽은 곳의 반지름]이고, steps는 [처음 바닥 높이, 한 칸 오르는 곳, -한 칸 내려가는 곳, …](길을 따라 잰 거리)이다.
// 자리와 높이는 실제 지형에서 찾은 값이다. 지형 생성기의 씨앗이나 도시 자리를 바꾸면 다시 찾아야 한다.
import { STREETS } from './light-city.js';
import { makeWay,alongWay,Net } from './ways.js';
export { curve,makeWay,alongWay,Net } from './ways.js';
const PLANS=[
 {from:1,to:2,corners:[[1,-14],[1,-29,12],[-70,-29,24],[-82,-21,20],[-96,-21,20],[-107,-31,17],[-121.5,-31,7.5],[-121.5,-16]],steps:[66,7,11,96,100,-120,-124,-128,-133]},
 {from:1,to:3,corners:[[1,-14],[1,-34,18],[36,-60,18],[36,-104,14],[12,-104]],steps:[66,7,12,30,44,77,81,86,93,99,-118]},
 {from:3,to:4,corners:[[12,-104],[12,-140,40],[20,-160,30],[20,-184,12],[-5,-184]],steps:[74,11,15,19,23,27,31,35,39,43,47,51,55,59,63,67,71,75,79,83,87,91]},
 {from:3,to:5,corners:[[12,-104],[48,-104,100],[104,-101]],steps:[74,6,-38,-52,-76,-80,-84,-88]},
 {from:1,to:5,corners:[[1,-14],[1,-34,12],[155,-34,20],[155,-101,14],[134,-101]],steps:[66,7,12,29,-99,-109,-121,174,183,187,191,195,199,203,207,211,-217,-221,-225,-229,-233,-237]},
 {from:4,to:6,corners:[[-5,-184],[-18,-184,20],[-41,-206,20],[-41,-285,40],[-57,-310,40],[-57,-404,12],[-66,-418,12],[-81,-418]],steps:[95,11,15,19,23,-41,-45,-49,-56,-60,-64,-68,-72,-77,-82,-86,-90,-94,-98,-102,-106,-110,-114,-118,-122,-126,-130,-134,-138,-142,-146,-150,-156,-200,-222,-229,-235]},
 {from:2,to:6,corners:[[-121.5,-16],[-121.5,-190,70],[-142,-225,70],[-142,-338,40],[-112,-368,30],[-57,-368,10],[-57,-404,12],[-66,-418,12],[-81,-418]],steps:[66,24,28,38,55,105,135,139,-181,-196,-205,-315,-320,-324,346,384,398,-429,-436,-442]},
 {from:7,to:5,corners:[[142,-172],[142,-118,16],[149,-101]],steps:[67,24,28,40,59,63]},
 ...STREETS,
];
export const ROAD_HALF=4.5,VERGE=6.5; // 차가 다니는 너비의 반, 평평한 갓길까지의 너비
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
