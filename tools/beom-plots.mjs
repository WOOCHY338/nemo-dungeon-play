// 범 시티의 건물 자리를 찾아 js/beom-plots.js에 적는다. 도시 모양이나 길(shared/beom-city.js)을 바꾸면 다시 돌린다: node tools/beom-plots.mjs
// 자리 찾기는 오래 걸리므로 게임이 켜질 때 하지 않고 미리 해 둔다.
import { writeFileSync } from 'node:fs';
import { BEOM,beomGap,beomEdge,inPalace,canalDistance,PAGODA,WALL_IN } from '../shared/beom-city.js';
import { ROADS,roadDistance,roadHits,alongWay } from '../shared/roads.js';
import { boxOf,crowded,rand } from '../js/city.js';
const ALLEY=1.9,SIDEWALK=7.9,taken=[],out=[],at={x:0,y:0,z:0,yaw:0};let seed=11;const next=()=>rand(seed++,1377,61),mid=(x,z)=>Math.hypot(x-BEOM.x,z-BEOM.z),put=(q,kind,H,o={})=>out.push({...q,kind,H:Math.round(H*2)/2,...o});
const fixHq=()=>fixed(-72,27.6,[0,-1],9,8,'mega',118,{crowned:true});
// 궁궐, 범 타워, 성문: 자리를 정해 둔 건물
const fixed=(x,z,face,w,d,kind,H,spec)=>put(boxOf(BEOM.x+x,BEOM.z+z,face,w,d),kind,H,{spec});
fixed(0,-94,[0,1],13,8.5,'hall',16);fixed(0,-58,[0,1],12,3,'gate',12,{hole:3});fixed(0,-74,[0,1],8,2.2,'gate',9,{hole:2.4});fixed(-24,-97,[1,0],6.5,8.5,'pavilion',12);
fixed(24,-102,[0,1],7.5,4.4,'hanok',7);fixed(29,-84,[-1,0],7.5,4.2,'hanok',12);fixed(-29,-76,[1,0],6.5,4,'hanok',7);fixed(24,-67,[0,1],6,3.6,'hanok',7);
fixed(PAGODA.x-BEOM.x,PAGODA.z-BEOM.z,[0,1],10,10,'pagoda',112,{big:true});fixHq();
for(const w of ROADS.filter(w=>(w.from===13)!==(w.to===13)))for(let s=0;s<w.length;s+=.25){alongWay(w,s,at);if(beomGap(at.x,at.z)>=-WALL_IN){put(boxOf(at.x,at.z,[-Math.sin(at.yaw),-Math.cos(at.yaw)],12.5,3),'gate',17,{spec:{hole:7}});break;}}
taken.push(...out.map(({cx,cz,fx,fz,w,d,r})=>({cx,cz,fx,fz,w,d,r})));
const free=q=>{if(taken.some(o=>crowded(q,o,ALLEY)))return false;if(Math.hypot(q.cx-PAGODA.x,q.cz-PAGODA.z)<15+q.r*.8)return false;
  for(const u of[-1,-.33,.33,1])for(const v of[-1,0,1]){const x=q.cx+u*q.w*q.fz+v*q.d*q.fx,z=q.cz-u*q.w*q.fx+v*q.d*q.fz;if(roadDistance(x,z)<SIDEWALK||beomGap(x,z)>-7.4||inPalace(x,z,3)||canalDistance(x,z)<8||mid(x,z)<33.5)return false;}return true;};
const place=q=>{
  const x=q.cx-BEOM.x,z=q.cz-BEOM.z,k=mid(q.cx,q.cz),size=Math.min(q.w,q.d),r=next(),t=next(),old=Math.abs(x)>38&&z<-54||x<-20&&z>72; // 북촌과 장터: 낮은 기와집이 모인 곳
  if(size<3.1)return put(q,'hanok',r<.6?7:12);if(t<(old?.72:.14))return put(q,'hanok',r<.45?7:12);if(t<(old?.84:.2)&&Math.max(q.w,q.d)<size*1.3)return put(q,'pagoda',22+r*26);
  const core=Math.max(0,1-Math.max(0,k-42)/96),tall=Math.min(122,40+core*52+r*(36+core*8))*(old?.62:1);
  if(t<.58)return put(q,'nuri',size<5?tall*.72:tall);const long=Math.max(q.w,q.d)>size*1.35,list=long?['tower','slab','stack','mega','mega']:size>7?['tower','mega','twist','stack','round','mono','twins','halo','port','bulb']:['tower','slab','stack','mega','halo','round'];
  put(q,list[next()*list.length|0],size<5.4?tall*.75:tall,{crown:next()<.8});
};
const plots=[],claim=q=>{taken.push(q);plots.push(q);};
const grow=()=>{for(let n=0,moved=true;n<26&&moved;n++){moved=false;for(const q of plots)for(const [u,v]of[[1,0],[-1,0],[0,1],[0,-1]]){const w=q.w+Math.abs(u)*.25,d=q.d+Math.abs(v)*.25;if(Math.max(w,d)>8||Math.max(w,d)>Math.min(w,d)*2)continue;const big=boxOf(q.cx+(u*q.fz+v*q.fx)*.25,q.cz+(-u*q.fx+v*q.fz)*.25,[q.fx,q.fz],w,d),i=taken.indexOf(q);taken.splice(i,1);const ok=free(big);taken.push(q);if(ok){Object.assign(q,big);moved=true;}}}};
for(const way of ROADS.filter(w=>w.from===13&&w.to===13))for(const side of[1,-1])for(let s=2;s<way.length-4;){let done=0;
  for(const w of[5.2+next()*3.6,4.9,3.6]){alongWay(way,s+w,at);const rx=Math.cos(at.yaw)*side,rz=-Math.sin(at.yaw)*side,d=Math.max(3.2,w*(.75+next()*.4)),back=SIDEWALK+.3+next()*1.2+d,q=boxOf(at.x+rx*back,at.z+rz*back,[-rx,-rz],w,d);if(free(q)){claim(q);done=w;break;}}
  s+=done?done*2+ALLEY:1.5;}
for(const sizes of[[7.6,6.4,5.4,4.6,4],[3.4,2.9],[2.5,2.1]]){grow();for(const size of sizes)for(let z=BEOM.z-BEOM.reach;z<BEOM.z+BEOM.reach;z+=2.5)for(let x=BEOM.x-BEOM.reach;x<BEOM.x+BEOM.reach;x+=2.5){
  if(beomGap(x,z)>-9||roadDistance(x,z)<SIDEWALK+size*.7||inPalace(x,z))continue;const px=x+next()*2,pz=z+next()*2;let way=null,best=Infinity;for(const h of roadHits(px,pz))if(h.d<best){best=h.d;way=h;}const yaw=way?alongWay(way.way,way.s,at).yaw+(way.v<0?0:Math.PI):next()*6.28,q=boxOf(px,pz,[Math.cos(yaw),-Math.sin(yaw)],size,size*(.8+next()*.25));if(free(q))claim(q);}}
for(const q of plots)place(q);
const n=v=>Math.round(v*100)/100;
writeFileSync(new URL('../js/beom-plots.js',import.meta.url),`// tools/beom-plots.mjs가 적은 파일이다. 손으로 고치지 않는다. [가운데에서 옆, 앞뒤, 보는 방향(라디안), 반 너비, 반 깊이, 생김새, 높이, 기와 얹기, 덧붙임]\nexport const PLOTS=[\n${out.map(q=>JSON.stringify([n(q.cx-BEOM.x),n(q.cz-BEOM.z),Math.round(Math.atan2(q.fx,q.fz)*1e4)/1e4,n(q.w),n(q.d),q.kind,q.H,q.crown?1:0,...(q.spec?[q.spec]:[])])).join(',\n')}\n];\n`);
const kinds={};for(const q of out)kinds[q.kind]=(kinds[q.kind]??0)+1;console.log(out.length,kinds);
