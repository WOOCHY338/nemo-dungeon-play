// beom-build.js — 범 시티의 건물, 거리의 물건, 줄에 매단 등. 처음 가까이 갔을 때 한 번 만든다(beom()). 건물 자리는 beom-plots.js에 적혀 있다.
import { BEOM,beomGap,beomEdge,inPalace,canalDistance,canalZ,CANAL,PAGODA,PALACE,WALL_IN } from '../shared/beom-city.js';
import { ROADS,alongWay,roadDistance,LAMPS } from '../shared/roads.js';
import { raise,setBeom } from './city.js';
import { PLOTS } from './beom-plots.js';
import { KINDS } from './light-props.js';
import { NEONS } from './building-shapes.js';
import { KOREA_KINDS } from './korea-props.js';
const KOREAN=['hanok','nuri','pagoda','hall','pavilion','gate','sliver','nurigyo'];
let made=null;
export const beom=()=>made??=build();
setBeom(beom);
// 땅에서부터 선 건물이 있는가
export const beomBuilt=(x,z,pad=0)=>beom().buildings.some(b=>{if(b.hang)return false;const dx=x-b.cx,dz=z-b.cz;return Math.abs(dx)<b.reach+pad&&Math.abs(dz)<b.reach+pad&&Math.abs(dx*b.face[1]-dz*b.face[0])<b.spec.w+pad&&Math.abs(dx*b.face[0]+dz*b.face[1])<b.spec.d+pad;});
// 성벽이 서는 자리인가. 길과 작은 문이 지나는 곳은 비운다.
export function wallAt(x,z){const g=beomGap(x,z)+WALL_IN;if(Math.abs(g)>1.5||roadDistance(x,z)<11.5)return false;const a=Math.atan2(z-BEOM.z,x-BEOM.x),n=a/(Math.PI*2)*12,k=Math.abs(n-Math.round(n))*Math.PI/6*BEOM.reach;return k>2.6;}
// 궁궐 담장. 남쪽은 광화문이 막고 동쪽과 서쪽에 작은 문이 있다.
export function fenceAt(x,z){const dx=Math.abs(x-PALACE.x),dz=z-PALACE.z;if(dx>PALACE.w+.6||Math.abs(dz)>PALACE.d+.6)return false;const side=dx>PALACE.w-.6,end=Math.abs(dz)>PALACE.d-.6;if(!side&&!end)return false;return !(side&&Math.abs(dz-4)<2.6||dz>0&&end&&dx<12.2);}
function build(){
  const buildings=PLOTS.map(([x,z,a,w,d,kind,H,crown,spec],i)=>raise({cx:BEOM.x+x,cz:BEOM.z+z,floor:BEOM.floor,kind,w,d,H,seed:90+i,face:[Math.sin(a),Math.cos(a)],extra:{beom:true,light:!KOREAN.includes(kind),crown:!!crown,hang:kind==='nurigyo',spec}}));
  let seed=20270101;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},pick=l=>l[rnd()*l.length|0];
  const grid=new Map(),cell=(x,z)=>(x>>4)+','+(z>>4);for(const b of buildings)if(!b.hang)for(let x=(b.cx-b.reach-4)>>4;x<=(b.cx+b.reach+4)>>4;x++)for(let z=(b.cz-b.reach-4)>>4;z<=(b.cz+b.reach+4)>>4;z++){const k=x+','+z;(grid.get(k)??grid.set(k,[]).get(k)).push(b);}
  const built=(x,z,pad)=>(grid.get(cell(Math.floor(x),Math.floor(z)))??[]).some(b=>{const dx=x-b.cx,dz=z-b.cz;return Math.abs(dx*b.face[1]-dz*b.face[0])<b.spec.w+pad&&Math.abs(dx*b.face[0]+dz*b.face[1])<b.spec.d+pad;});
  const props=[],spots=new Map(),K={...KINDS,...KOREA_KINDS},lamps=LAMPS.filter(l=>beomGap(l.x,l.z)<4);
  const busy=(x,z,r)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const p of spots.get(cell(Math.floor(x)+a*16,Math.floor(z)+b*16))??[])if(Math.hypot(p.x-x,p.z-z)<p.r+r+.35)return true;return false;};
  const put=(kind,x,z,face,o={})=>{const k=K[kind],r=k.r;if(busy(x,z,r)||!o.force&&(beomGap(x,z)>-6-r||roadDistance(x,z)<6.55+r*.55||built(x,z,r*.6)||canalDistance(x,z)<5+r*.8||lamps.some(l=>Math.hypot(l.x+.5-x,l.z+.5-z)<r+.9)||Math.hypot(x-BEOM.x,z-BEOM.z)<12+r))return false;
    const n=pick(NEONS),p={kind,x,z,r,h:k.h,face,q:{r:rnd(),neon:n,main:0x1a1c30,n,n2:pick(NEONS.filter(c=>c!==n)),c:pick([0x8e2a2c,0x2f5a7a,0x5d4a8c,0xc9a45a,0x2aa08a,0xe9e4da]),k:rnd()*7|0},draw:k.draw};props.push(p);const c=cell(Math.floor(x),Math.floor(z));(spots.get(c)??spots.set(c,[]).get(c)).push(p);return true;};
  const X=BEOM.x,Z=BEOM.z,at={x:0,y:0,z:0,yaw:0};
  // 궁궐 안과 앞: 해태, 석등, 나무
  for(const s of[-1,1]){put('haetae',X+s*14.5,Z-50.9,[0,1],{force:true});for(const z of[-64,-69,-79,-83])put('stonelamp',X+s*(z<-75?8:5.5),Z+z,[0,1],{force:true});put('blossom',X+s*18,Z-81,[0,1],{force:true});put('drum',X+s*15.5,Z-80.5,[0,1],{force:true});}
  for(const [x,z]of[[-33,-62],[-20,-66],[15,-64],[33,-65],[34,-98],[12,-109],[-10,-109],[-33,-109],[-15,-86],[-32,-87]])put('blossom',X+x,Z+z,[0,1],{force:true});
  // 범 타워 둘레
  for(let i=0;i<8;i++){const a=(i+.5)/8*Math.PI*2;put(i%2?'stonelamp':'haetae',PAGODA.x+Math.cos(a)*13.4,PAGODA.z+Math.sin(a)*13.4,[Math.cos(a),Math.sin(a)]);}
  // 물길 둘레: 벚나무와 평상, 등
  for(const s of[-1,1])for(let x=CANAL.x0+3;x<CANAL.x1-2;x+=5.6){const z=canalZ(x)+s*6.6;put(pick(['blossom','blossom','stonelamp','pyeongsang','blossom']),x+rnd()*1.4,z+s*rnd()*.5,[0,-s]);}
  const WALK=['pojang','pojang','vending','jangseung','stonelamp','blossom','onggi','soban','totem','stall','bins','scooter','drum','booth','planter','lanternpost','lanternpost','pyeongsang','blossom'];
  for(const way of ROADS.filter(w=>w.from===13&&w.to===13))for(const side of[1,-1])for(let s=3+rnd()*3;s<way.length-3;s+=way.name==='종루 로터리'&&side<0?7+rnd()*4:1.5+rnd()*1.3){alongWay(way,s,at);const kind=pick(WALK),r=K[kind].r,rx=Math.cos(at.yaw)*side,rz=-Math.sin(at.yaw)*side,v=6.75+r*.62+rnd()*.5;put(kind,at.x+rx*v,at.z+rz*v,[-rx,-rz]);}
  for(let i=0;i<11000&&props.length<1500;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*BEOM.reach,x=X+Math.cos(a)*d,z=Z+Math.sin(a)*d;if(d<33||beomGap(x,z)>-8||inPalace(x,z,2))continue;const open=!built(x,z,3.4),kind=pick(open?['pojang','soban','pyeongsang','blossom','blossom','statue','scooter','drum','haetae']:['onggi','bins','power','vending','scooter','lanternpost','stonelamp','stonelamp','bins']);put(kind,x,z,[Math.cos(a),Math.sin(a)]);}
  // 길을 가로지르는 청사초롱 줄과 건물 사이의 등
  const wires=[],F=BEOM.floor;
  for(const way of ROADS.filter(w=>w.from===13&&w.to===13))for(let s=9;s<way.length-6;s+=11){alongWay(way,s,at);const c=Math.cos(at.yaw),n=-Math.sin(at.yaw),a=[at.x-c*8.3,11.4,at.z-n*8.3],b=[at.x+c*8.3,11.4,at.z+n*8.3];wires.push({a,b,x:at.x,z:at.z,neon:pick(NEONS),pole:true});}
  {const list=buildings.filter(b=>!b.hang&&!['gate','hall','pavilion'].includes(b.kind)&&b.H>10);let n=0;for(const [i,a]of list.entries())for(const b of list.slice(i+1)){if(n>300)break;const dx=b.cx-a.cx,dz=b.cz-a.cz,l=Math.hypot(dx,dz);if(l>30||l<7)continue;const ra=Math.min(a.spec.w,a.spec.d)*.9,rb=Math.min(b.spec.w,b.spec.d)*.9,top=Math.min(a.H,b.H)-1;if(l-ra-rb<2||top<8)continue;const mx=(a.cx+b.cx)/2,mz=(a.cz+b.cz)/2;if(built(mx,mz,.5))continue;const y=7+rnd()*Math.min(9,top-7);wires.push({a:[a.cx+dx/l*ra,y,a.cz+dz/l*ra],b:[b.cx-dx/l*rb,y+rnd()-.5,b.cz-dz/l*rb],x:mx,z:mz,neon:pick(NEONS)});n++;}}
  const cells=new Map();for(const p of props)if(p.h)for(let x=Math.floor(p.x-p.r);x<=Math.floor(p.x+p.r);x++)for(let z=Math.floor(p.z-p.r);z<=Math.floor(p.z+p.r);z++)if(Math.hypot(x+.5-p.x,z+.5-p.z)<Math.max(.72,p.r*(K[p.kind].thin??.72))&&roadDistance(x+.5,z+.5)>6.2)cells.set(x+','+z,Math.max(p.h,cells.get(x+','+z)??0));
  for(const w of wires)if(w.pole)for(const e of[w.a,w.b]){const x=Math.floor(e[0]),z=Math.floor(e[2]);if(!built(e[0],e[2],.3)&&roadDistance(e[0],e[2])>7.4&&canalDistance(e[0],e[2])>4.5)w['p'+(e===w.a?0:1)]=true;}
  return {buildings,props,wires,cells,built};
}
