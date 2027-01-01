// beom-city.js — 코리아 아일랜드의 가장 큰 도시 범 시티. 땅 모양, 길, 궁궐, 물길, 성벽의 자리를 지형, 규칙, 화면, 지도가 같이 쓴다.
// 라이트 시티보다 조금 더 크다. 가운데 광장 북쪽에 궁궐이 있고, 네온 물길이 도시를 가로지르며, 기와를 얹은 성벽이 둘레를 두른다.
import { makeWay,alongWay } from './ways.js';
const X=-1320,Z=-190,FLOOR=67;
// 가운데에서 가장자리까지의 거리. 15도마다 하나이고 0은 동쪽, 6은 남쪽이다.
const SHAPE=[142,143,148,154,156,152,148,148,152,157,155,148,143,143,149,158,163,158,153,153,161,160,151,144];
export const BEOM=Object.freeze({id:13,name:'범 시티',english:'BEOM CITY',x:X,z:Z,reach:164,floor:FLOOR,camp:Object.freeze({x:X+.5,y:FLOOR+1,z:Z+.5,radius:12,name:'범 광장'})});
export function beomEdge(angle){const k=((angle/(Math.PI*2)*24)%24+24)%24,i=Math.floor(k),f=k-i,e=f*f*(3-2*f);return SHAPE[i]*(1-e)+SHAPE[(i+1)%24]*e;}
// 도시 가장자리까지의 거리. 안이면 0보다 작다.
export function beomGap(x,z){const dx=x-X,dz=z-Z,d=Math.hypot(dx,dz);return d>240?d-BEOM.reach:d-beomEdge(Math.atan2(dz,dx));}
export const inBeom=p=>beomGap(p.x,p.z)<=0;
export const BEOM_SHAPE=Array.from({length:96},(_,i)=>{const a=i/96*Math.PI*2,r=beomEdge(a);return {x:X+Math.cos(a)*r,z:Z+Math.sin(a)*r};});
// ---------- 길 ---------- 도시 가운데에서 잰 [옆(동쪽 +), 앞뒤(남쪽 +), 굽은 곳의 반지름]
const ring={name:'종루 로터리',closed:true,corners:[[-26,-26,26],[26,-26,26],[26,26,26],[-26,26,26]]};
const loop={name:'성곽 순환로',closed:true,corners:[[-110,-104,56],[0,-136,70],[110,-104,56],[122,0,70],[104,106,56],[0,128,70],[-106,104,56],[-124,0,70]]};
const shift=corners=>corners.map(([x,z,r=0])=>[X+x,Z+z,r]),make=p=>makeWay({...p,corners:shift(p.corners),steps:[FLOOR]});
function onto(way,[x,z]){let best=null,d=Infinity;const p={};for(let s=0;s<way.length;s+=.25){alongWay(way,s,p);const q=Math.hypot(p.x-X-x,p.z-Z-z);if(q<d){d=q;best=[p.x-X,p.z-Z];}}return best;}
const R=make(ring),L=make(loop);
const A={name:'궁궐 앞길',corners:[onto(L,[-118,-44]),[-62,-47,30],[62,-47,30],onto(L,[118,-44])]},a=make(A);
const B={name:'해태길',corners:[onto(R,[0,-26]),onto(a,[0,-47])]};
const C={name:'종로',corners:[onto(R,[26,0]),[72,-7,34],onto(L,[118,4])]},D={name:'호랑이 꼬리길',corners:[onto(R,[-26,0]),[-74,9,34],onto(L,[-120,-2])]};
const E={name:'물길 거리',corners:[onto(L,[-112,62]),[-52,67,40],[52,67,40],onto(L,[112,62])]},e=make(E);
const F={name:'육조 대로',corners:[onto(R,[0,26]),onto(L,[0,122])]};
const G={name:'야시장길',corners:[onto(R,[19,18]),[38,40,18],onto(e,[43,67])]},H={name:'호롱불 골목길',corners:[onto(R,[-19,18]),[-44,42,20],onto(e,[-50,67])]};
const I={name:'북촌길',corners:[onto(a,[-62,-47]),[-60,-86,30],onto(L,[-66,-116])]},J={name:'비단길',corners:[onto(a,[62,-47]),[64,-84,30],onto(L,[62,-116])]};
const K={name:'달토끼길',corners:[onto(e,[-58,67]),[-66,90,24],onto(L,[-54,116])]},M={name:'도깨비불길',corners:[onto(e,[56,67]),[62,92,24],onto(L,[54,116])]};
export const BEOM_STREETS=[ring,loop,A,B,C,D,E,F,G,H,I,J,K,M].map(p=>({...p,corners:shift(p.corners),from:13,to:13,steps:[FLOOR]}));
export const beomPoint=pt=>{const q=onto(L,pt);return [X+q[0],Z+q[1]];}; // 성 밖으로 나가는 길이 시작하는 자리
// ---------- 궁궐 ---------- 가운데에서 잰 자리. 담장 안은 안전한 구경거리다.
export const PALACE=Object.freeze({x:X,z:Z-85,w:38,d:27,gate:Object.freeze({x:X+.5,z:Z-57.5})});
export const inPalace=(x,z,pad=0)=>Math.abs(x-PALACE.x)<=PALACE.w+pad&&Math.abs(z-PALACE.z)<=PALACE.d+pad;
// ---------- 물길 ---------- 서쪽에서 동쪽으로 흐르는 네온 물길. 길이 지나는 곳은 다리가 된다.
export const CANAL=Object.freeze({x0:X-96,x1:X+96,half:4});
export const canalZ=x=>Z+50+Math.sin((x-X)*.045)*2.4;
// 물길 가운데에서 잰 거리. 물길 밖이면 큰 값이다.
export const canalDistance=(x,z)=>Math.hypot(Math.max(0,CANAL.x0-x,x-CANAL.x1),z-canalZ(x));
// 범 타워: 아홉 층 네온 탑
export const PAGODA=Object.freeze({x:X+68,z:Z+27,radius:12});
// 성문: 밖으로 나가는 길이 성벽을 지나는 곳
export const WALL_IN=3.4; // 가장자리에서 안쪽으로 이만큼 들어온 곳이 성벽의 가운데다
