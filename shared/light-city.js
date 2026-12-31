// light-city.js — 섬 북동쪽의 대도시 라이트 시티. 길 자리와 안전한 곳을 지형, 규칙, 화면, 지도가 같이 쓴다.
// 네모난 도시를 큰길 여섯 줄씩이 가로세로로 나눈다. 큰길 사이의 땅(블록)은 다섯 줄 다섯 칸이고 한가운데가 광장이다. 건물은 js/city.js에 있다.
const X=196,Z=-288,HALF=90,GAP=36;
export const LIGHT=Object.freeze({id:7,name:'라이트 시티',english:'LIGHT CITY',x:X,z:Z,half:HALF,edge:99,gap:GAP,lots:5,floor:67,camp:Object.freeze({x:X+.5,y:68,z:Z+.5,radius:12,name:'라이트 스퀘어'})});
const LINES=[0,1,2,3,4,5].map(i=>i*GAP-HALF);
// roads.js의 길 적는 법. 모두 평평하다.
export const STREETS=[...LINES.map(v=>({corners:[[X+v,Z-HALF],[X+v,Z+HALF]]})),...LINES.map(v=>({corners:[[X-HALF,Z+v],[X+HALF,Z+v]]}))].map(p=>({...p,from:7,to:7,steps:[LIGHT.floor]}));
// 도시 가장자리까지의 거리. 안이면 0보다 작다.
export const lightGap=(x,z)=>Math.max(Math.abs(x-X),Math.abs(z-Z))-LIGHT.edge;
export const inLight=p=>lightGap(p.x,p.z)<=0;
// (i,j) 블록의 가운데
export const lotAt=(i,j)=>({x:X+(i-2)*GAP,z:Z+(j-2)*GAP});
