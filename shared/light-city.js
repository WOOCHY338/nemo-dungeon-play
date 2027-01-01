// light-city.js — 섬 북동쪽의 대도시 라이트 시티. 땅 모양, 길 자리, 안전한 곳을 지형, 규칙, 화면, 지도가 같이 쓴다.
// 도시는 네모가 아니라 바다를 메워 넓힌 둥그스름한 터다. 한가운데 광장을 둥근 길이 돌고, 거기서 휘어진 길이 사방으로 뻗어 바깥 순환로에 닿는다.
// 건물 자리는 js/city.js, 들어가는 건물은 light-venues.js, 거리의 물건은 js/light-props.js에 있다.
import { makeWay,alongWay } from './ways.js';
const X=196,Z=-288,FLOOR=67;
// 가운데에서 가장자리까지의 거리. 15도마다 하나이고 0은 동쪽, 6은 남쪽이다. 서쪽은 하늘 고속도로 때문에 좁다.
const SHAPE=[138,136,137,138,140,133,127,122,132,132,108,96,97,107,123,136,137,138,138,141,140,137,135,136];
export const LIGHT=Object.freeze({id:7,name:'라이트 시티',english:'LIGHT CITY',x:X,z:Z,reach:141,floor:FLOOR,camp:Object.freeze({x:X+.5,y:FLOOR+1,z:Z+.5,radius:12,name:'라이트 스퀘어'})});
// 그 방향의 가장자리까지 거리
export function lightEdge(angle){const k=((angle/(Math.PI*2)*24)%24+24)%24,i=Math.floor(k),f=k-i,e=f*f*(3-2*f);return SHAPE[i]*(1-e)+SHAPE[(i+1)%24]*e;}
// 도시 가장자리까지의 거리. 안이면 0보다 작다.
export function lightGap(x,z){const dx=x-X,dz=z-Z,d=Math.hypot(dx,dz);return d>230?d-LIGHT.reach:d-lightEdge(Math.atan2(dz,dx));}
export const inLight=p=>lightGap(p.x,p.z)<=0;
export const LIGHT_SHAPE=Array.from({length:96},(_,i)=>{const a=i/96*Math.PI*2,r=lightEdge(a);return {x:X+Math.cos(a)*r,z:Z+Math.sin(a)*r};});
// ---------- 길 ----------
// 도시 가운데에서 잰 [옆(동쪽 +), 앞뒤(남쪽 +), 굽은 곳의 반지름]
const ring={name:'광장 로터리',closed:true,corners:[[-26,-26,26],[26,-26,26],[26,26,26],[-26,26,26]]};
const loop={name:'네온 순환로',closed:true,corners:[[-62,-64,34],[-6,-108,40],[70,-90,44],[108,-26,40],[94,62,44],[30,104,40],[-46,92,40],[-74,24,36]]};
const shift=corners=>corners.map(([x,z,r=0])=>[X+x,Z+z,r]);
const make=p=>makeWay({...p,corners:shift(p.corners),steps:[FLOOR]});
// 길 끝을 다른 길의 한가운데에 꼭 붙인다.
function onto(way,[x,z]){let best=null,d=Infinity;const p={};for(let s=0;s<way.length;s+=.25){alongWay(way,s,p);const q=Math.hypot(p.x-X-x,p.z-Z-z);if(q<d){d=q;best=[p.x-X,p.z-Z];}}return best;}
const R=make(ring),L=make(loop);
const A={name:'라이트 대로',corners:[[-90,-90],[-56,-90,26],[-42,-52,30],onto(R,[-18,-19])]},B={name:'항구길',corners:[onto(R,[2,-26]),[8,-54,26],[-14,-78,26],onto(L,[-8,-108])]};
const M={name:'비단뱀 거리',corners:[onto(L,[-76,-16]),[-44,-30,24],[-24,-66,24],[22,-76,40],[56,-42,30],onto(L,[108,-16])]},m=make(M);
const C={name:'네온 거리',corners:[onto(R,[19,-18]),[46,-26,20],onto(m,[46,-52])]};
const E={name:'노을길',corners:[onto(R,[26,4]),[58,12,26],[74,34,26],onto(L,[98,44])]},e=make(E);
const F={name:'시장길',corners:[onto(R,[4,26]),[-8,54,22],[14,78,24],onto(L,[8,102])]},f=make(F);
const G={name:'남문길',corners:[onto(R,[-19,18]),[-46,40,24],[-54,74,34],[-54,116]]};
const N={name:'고양이 골목길',corners:[onto(e,[68,22]),[52,56,24],onto(f,[8,70])]},H={name:'서쪽길',corners:[onto(R,[-26,2]),[-50,-6,30],onto(L,[-74,12])]};
const P={name:'지름길',corners:[onto(m,[66,-34]),[78,-62,18],onto(L,[80,-84])]};
// roads.js의 길 적는 법. 모두 평평하다.
export const STREETS=[ring,loop,A,M,B,C,E,F,G,N,H,P].map(p=>({...p,corners:shift(p.corners),from:7,to:7,steps:[FLOOR]}));
// 도시로 들어오는 문 두 곳: 북서쪽 고속도로와 남쪽 큰길. turn은 간판이 보는 쪽이다.
export const LIGHT_GATES=[{x:X-54,z:Z+110,turn:0},{x:X-86,z:Z-90,turn:-Math.PI/2}];
// 공원과 관람차의 자리
export const LIGHT_PARK=Object.freeze({x:X+25,z:Z+39,radius:10});
export const LIGHT_WHEEL=Object.freeze({x:X+88,z:Z+88,radius:17,yaw:Math.PI/4});
