// light-venues.js — 라이트 시티에서 안으로 들어갈 수 있는 건물 아홉 곳. 자리와 방 안에서 할 수 있는 일을 지형(부딪힘), 규칙(가까이 있는가), 화면이 같이 쓴다.
// 자리는 어느 길의 어디쯤(at, 0~1) 어느 쪽(side)인지로 적고, 건물은 그 길을 똑바로 본다. 방 안은 (u,v)로 적는다: v가 +인 쪽이 문이고 가운데가 (0,0)이다.
import { LIGHT } from './light-city.js';
import { ROADS,alongWay } from './roads.js';
export const ROOM_H=5,ROOM_WALL=1.5,DOOR_HALF=2.1,DOOR_H=4; // 방 높이, 벽 두께, 문의 반 너비와 높이
export const DECK=80; // 라이트 타워 전망대 바닥의 높이
const FRONT=10.4; // 길 가운데에서 건물 앞벽까지
// spots: 가까이 가서 F를 누르는 자리. act가 하는 일이고 solo-game.js와 venue.js가 맡는다. y는 방바닥에서의 높이다.
// boxes: 막힌 가구 [u, v, 반 너비, 반 깊이, 높이]. keepers: 서 있는 사람 [u, v, 바라보는 쪽(도), 얼굴, 옷 색, 몸짓]
const PLANS=[
 {id:'tower',name:'라이트 타워',tag:'전망대 무료',x:25,z:-50,w:9,d:9,kind:'light',H:104,neon:2,
  boxes:[[0,-6.6,3,1,5],[-5.5,1,1.2,3,1],[5.5,1,1.2,3,1]],keepers:[[-5.5,-1.8,60,4,7]],
  spots:[{act:'up',text:'전망대로 올라가기',u:0,v:-4.6,to:[0,DECK,4.6]},{act:'down',text:'로비로 내려가기',u:0,v:2.9,y:DECK,to:[0,0,-2.8]},{act:'scope',text:'망원경 보기',u:0,v:7.2,y:DECK},{act:'scope',text:'망원경 보기',u:0,v:-7.2,y:DECK}]},
 {id:'arcade',name:'픽셀 천국',tag:'오락실',way:'비단뱀 거리',at:.835,side:1,w:8,d:7.5,kind:'stack',H:58,neon:1,
  boxes:[[-5.4,-2.4,1,3.2,2],[5.4,-2.4,1,3.2,2],[0,-5,2.6,.8,1]],keepers:[[0,-5.9,0,11,2]],
  spots:[{act:'game',game:'run',text:'네온 러너 하기',u:-3.4,v:-2.4},{act:'game',game:'hack',text:'보안 해킹 하기',u:3.4,v:-2.4},{act:'shop',text:'상품 교환대 보기',u:0,v:-3}]},
 {id:'bar',name:'미드나이트 바',tag:'네온 소다',way:'광장 로터리',at:.465,side:-1,w:8,d:7.5,kind:'twins',H:66,neon:3,
  boxes:[[-1.5,-3.6,4,.8,1],[4.9,2.6,1.1,1.1,1],[-4.9,3,1.1,1.1,1]],keepers:[[-1.5,-5.2,0,7,8],[5.4,.2,-150,15,1]],
  spots:[{act:'shop',text:'음료 고르기',u:-1.5,v:-1.7},{act:'bounty',text:'해결사와 이야기하기',u:4.2,v:-1}]},
 {id:'clinic',name:'새몸 의체원',tag:'의체 시술',way:'광장 로터리',at:.945,side:-1,w:8,d:7.5,kind:'mono',H:78,neon:0,
  boxes:[[-3.5,-3.4,1.1,2.1,1],[4.9,-3.6,1.3,2,2],[4.6,3,1,1.4,1]],keepers:[[-1.5,-4,-60,2,3]],
  spots:[{act:'shop',text:'의체 시술 받기',u:-1.2,v:-1.4}]},
 {id:'ramen',name:'별라면',tag:'24시간',way:'시장길',at:.66,side:1,w:8,d:7.5,kind:'mega',H:46,neon:1,
  boxes:[[0,-2.8,4.6,.8,1],[-4.8,2.8,1.1,1.1,1],[4.8,2.8,1.1,1.1,1]],keepers:[[-1.6,-4.6,0,9,0],[2,-4.6,10,17,4]],
  spots:[{act:'shop',text:'라면 먹기',u:-1.6,v:-1},{act:'delivery',text:'배달 일 물어보기',u:2.4,v:-1}]},
 {id:'club',name:'네온 펄스',tag:'댄스 클럽',way:'네온 순환로',at:.15,side:-1,w:8,d:7.5,kind:'halo',H:62,neon:1,
  boxes:[[0,-4.8,2.2,.9,2],[-5.4,-4.6,.9,1,4],[5.4,-4.6,.9,1,4]],keepers:[[0,-5.6,0,18,9,'dance'],[-3.8,.4,40,6,1,'dance'],[3.6,1.2,-50,10,4,'dance'],[-2.6,3.6,150,13,6,'dance'],[4.4,-1.8,-100,1,2,'dance']],
  spots:[{act:'game',game:'dance',text:'무대에서 춤추기',u:0,v:-.6}]},
 {id:'garage',name:'터보 차고',tag:'도색과 레이스',way:'네온 순환로',at:.665,side:-1,w:8.6,d:8,kind:'mall',H:15,neon:2,
  boxes:[[-3.4,-2,1.3,2.6,1],[4.9,-4.6,1.7,1.4,2]],keepers:[[1.2,-3.6,20,3,5]],
  spots:[{act:'shop',text:'탈것 색 바꾸기',u:-1.2,v:-1.6},{act:'race',text:'거리 레이스 나가기',u:2.8,v:.6}]},
 {id:'hotel',name:'구름 캡슐 호텔',tag:'빈방 있음',way:'노을길',at:.5,side:-1,w:8,d:7.5,kind:'round',H:70,neon:0,
  boxes:[[-5.3,-1.6,1.1,4,4],[5.3,-3.4,1.1,2.2,4],[4.6,3.2,1.2,.9,1]],keepers:[[4.6,1.4,20,14,6]],
  spots:[{act:'sleep',text:'캡슐에서 자기',u:-3.2,v:-1.6},{act:'wardrobe',text:'옷장 열기',u:3.2,v:-3.2}]},
 {id:'arena',name:'홀로 투기장',tag:'매일 밤 결투',way:'네온 순환로',at:.335,side:-1,w:8.6,d:8,kind:'port',H:44,neon:1,
  boxes:[[-5.2,-1,1,3,1],[5.2,-1,1,3,1],[0,-6,3,.6,5]],keepers:[[-3,-4.6,30,8,3],[3,-4.6,-30,16,3]],
  spots:[{act:'arena',text:'투기장 들어가기',u:0,v:-3.4}]},
];
export const VENUES=PLANS.map(p=>{
 let cx,cz,face;if(p.way){const way=ROADS.find(w=>w.name===p.way),q=alongWay(way,way.length*p.at),rx=Math.cos(q.yaw)*p.side,rz=-Math.sin(q.yaw)*p.side;cx=q.x+rx*(FRONT+p.d);cz=q.z+rz*(FRONT+p.d);face=[-rx,-rz];}
 else{cx=LIGHT.x+p.x;cz=LIGHT.z+p.z;const l=Math.hypot(p.x,p.z);face=[-p.x/l,-p.z/l];}
 const [fx,fz]=face,y=LIGHT.floor+1,at=(u,v,h=0)=>({x:cx+u*fz+v*fx,y:y+h,z:cz-u*fx+v*fz}),turn=([u,v])=>[u*fz+v*fx,-u*fx+v*fz];
 return Object.freeze({...p,cx,cz,y,face,at,turn,door:at(0,p.d+1.6),spots:p.spots.map(s=>Object.freeze({...s,...at(s.u,s.v,s.y??0),venue:p.id})),
  // 건물 가운데에서 잰 자리
  local:(x,z)=>{const dx=x-cx,dz=z-cz;return [dx*fz-dz*fx,dx*fx+dz*fz];}});
});
export const venueOf=id=>VENUES.find(v=>v.id===id);
export const SPOT_REACH=2.1;
// 지금 할 수 있는 일이 있는 가장 가까운 자리. 없으면 null
export function spotNear(p){let best=null,d=SPOT_REACH;if(Math.hypot(p.x-LIGHT.x,p.z-LIGHT.z)>LIGHT.reach)return null;for(const v of VENUES)if(Math.hypot(p.x-v.cx,p.z-v.cz)<14)for(const s of v.spots){const q=Math.hypot(p.x-s.x,p.z-s.z);if(q<d&&Math.abs(p.y-s.y)<2.5){d=q;best=s;}}return best;}
// 지금 안에 들어와 있는 건물
export const venueAt=p=>VENUES.find(v=>{const [a,b]=v.local(p.x,p.z);return Math.abs(a)<v.w&&Math.abs(b)<v.d&&p.y>=v.y-1&&p.y<v.y+(v.id==='tower'?DECK+6:ROOM_H);})??null;
// 방 안의 (u,높이,v)가 막혔는가. 방 높이 위는 null이라서 건물의 겉모양이 정한다.
export function roomSolid(v,u,y,w){
 if(v.id==='tower'&&y>DECK&&y<DECK+5){const r=Math.hypot(u,w);return r>v.w?false:r<2||r>v.w-1.4&&y<DECK+1;}
 if(y>=ROOM_H||y<0)return null;const a=Math.abs(u);if(a>v.w||Math.abs(w)>v.d)return false;
 if(a>v.w-ROOM_WALL||w<ROOM_WALL-v.d)return true;if(w>v.d-ROOM_WALL)return !(a<DOOR_HALF&&y<DOOR_H);
 return v.boxes.some(([bu,bv,hw,hd,h])=>y<h&&Math.abs(u-bu)<hw&&Math.abs(w-bv)<hd);
}
