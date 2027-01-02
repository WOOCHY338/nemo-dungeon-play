// road-mesh.js — 매끈한 길. 도시를 잇는 큰길, 라이트 시티의 거리, 하늘 고속도로의 노면, 차선, 갓길, 다리 난간을 블록 위에 덮는다.
// 높이는 shared/pavement.js에서 읽으므로 비탈에 계단이 보이지 않는다. 다른 길과 만나는 곳에서는 갓길과 차선을 잘라 내고 노면만 이어진다.
import * as T from '../lib/three.module.js';
import { ROADS,ROAD_HALF,VERGE,alongWay,roadHits } from '../shared/roads.js';
import { HIGHWAYS,highwayHits } from '../shared/highway.js';
import { paved } from '../shared/pavement.js';
import { protectedDistance } from './plaza.js';
import { NEONS } from './building-shapes.js';
const STEP=1.5,LANE=0x2b2d49,TRACK=0x242640,KERB=0xb4b6d4,WALK=0x666b94,WALK2=0x5a608a,DIRTY=0x474c74,RAIL=0x3a3f6c,DARK=0x1a1c30,WHITE=0xf4f2ff,GOLD=0xffc629;
const color=new T.Color(),inTile=(way,own)=>{for(let s=0;s<=way.length;s+=6){const p=alongWay(way,s);for(const [a,b]of[[0,0],[6,0],[-6,0],[0,6],[0,-6]])if(own(p.x+a,p.z+b))return true;}return false;};
class Pave{
  constructor(){this.p=[];this.n=[];this.c=[];this.g=[];this.i=[];}
  put([x,y,z],[a,b,c],col,glow){color.set(col);const k=glow?1:1;this.p.push(x,y,z);this.n.push(a,b,c);this.c.push(color.r*k,color.g*k,color.b*k);this.g.push(glow);return this.p.length/3-1;}
  // 점들을 위에서 보아 앞면이 되게 잇는다. up이 아니면 주어진 면의 방향을 따른다.
  poly(pts,n,col,glow=0){const [a,b,c]=pts,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],flip=m[0]*n[0]+m[1]*n[1]+m[2]*n[2]<0,id=pts.map(p=>this.put(p,n,col,glow));for(let j=2;j<id.length;j++)flip?this.i.push(id[0],id[j],id[j-1]):this.i.push(id[0],id[j-1],id[j]);}
  build(){const g=new T.BufferGeometry(),kind=new Float32Array(this.p.length/3*4);for(let i=0;i<kind.length;i+=4){kind[i+2]=this.g[i/4]?.9:.5;kind[i+3]=.6;}for(const [k,a,s]of[['position',this.p,3],['normal',this.n,3],['color',this.c,3],['aGlow',this.g,1],['nwKind',kind,4]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));g.setIndex(this.i);g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
function* draw(out,way,own,gen){
  const high=HIGHWAYS.includes(way),city=way.from===way.to,half=way.half,n=Math.ceil(way.length/STEP),pose=new Map(),at=i=>{let p=pose.get(i);if(!p){const s=way.length*i/n;p=alongWay(way,s);p.h=way.smooth(s)+1;const a=way.smooth(Math.max(0,s-.8)),b=way.smooth(Math.min(way.length,s+.8)),l=(b-a)/1.6;p.n=[Math.sin(p.yaw)*l,1,Math.cos(p.yaw)*l];p.c=Math.cos(p.yaw);p.s=Math.sin(p.yaw);pose.set(i,p);}return p;};
  // 길 위 (i번째 토막의 k, 가운데에서 v)의 자리
  const spot=(i,k,v)=>{const a=at(i),b=at(Math.min(n,i+1)),c=a.c+(b.c-a.c)*k,s=a.s+(b.s-a.s)*k;return {x:a.x+(b.x-a.x)*k+c*v,z:a.z+(b.z-a.z)*k-s*v,h:a.h+(b.h-a.h)*k};};
  const top=(q,up)=>[q.x,(paved(q.x,q.z,q.h)?.h??q.h)+up,q.z];
  // 다른 길의 노면 안인가
  const over=(q,cut)=>roadHits(q.x,q.z,cut).some(o=>o.way!==way&&Math.abs(o.way.smooth(o.s)+1-q.h)<1.6)||highwayHits(q.x,q.z,cut+2).some(o=>o.way!==way&&o.d<cut-ROAD_HALF+o.way.half&&Math.abs(o.way.smooth(o.s)+1-q.h)<1.6);
  const skip=i=>{if(high)return false;const p=at(i);return protectedDistance(Math.floor(p.x),Math.floor(p.z))<=-1;};
  const normal=i=>at(i).n;
  const strip=(i,v0,v1,up0,up1,col,{glow=0,cut=0,n:nn=null}={})=>{
    const c=[[0,v0],[0,v1],[1,v0],[1,v1]].map(([k,v])=>spot(i,k,v)),o=cut?c.map(q=>over(q,cut)):[0,0,0,0];if(o.every(Boolean))return;
    const edge=(v,a,b)=>{if(!a&&!b)return [0,1];if(a&&b)return null;let lo=0,hi=1;for(let k=0;k<6;k++){const t=(lo+hi)/2;over(spot(i,t,v),cut)===!!a?lo=t:hi=t;}return a?[hi,1]:[0,lo];},e0=edge(v0,o[0],o[2]),e1=edge(v1,o[1],o[3]),p=[];
    if(e0)p.push(top(spot(i,e0[0],v0),up0),top(spot(i,e0[1],v0),up0));if(e1)p.push(top(spot(i,e1[1],v1),up1),top(spot(i,e1[0],v1),up1));if(p.length>2)out.poly(p,nn??normal(i),col,glow);
  };
  const side=(i,s,up=.35)=>{const p=at(i);return [p.c*s,up,-p.s*s];};
  const nm=city?way.name?.length??ROADS.indexOf(way):0,left=city?NEONS[nm%4]:GOLD,right=city?NEONS[(nm+1)%4]:GOLD,wet=(q)=>{const c=gen.columnInfo(Math.floor(q.x),Math.floor(q.z));return c.waterTop>c.h;};
  for(let i=0;i<n;i++){
    const m=spot(i,.5,0);if(!own(m.x,m.z)||skip(i))continue;if(i%3===0)yield;
    // 노면: 바퀴가 지나는 자리는 조금 더 닳아 어둡다
    const lanes=half>5?[-half,-4.9,-3.2,-1.6,0,1.6,3.2,4.9,half]:[-half,-3.1,-1.4,0,1.4,3.1,half];for(let k=0;k+1<lanes.length;k++)strip(i,lanes[k],lanes[k+1],.03,.03,half<5&&(k===1||k===4)||half>5&&(k===1||k===3||k===4||k===6)?TRACK:LANE);
    // 차선
    const e=half-(high?1.35:.5);for(const s of[-1,1])strip(i,s*e,s*(e-.17),.045,.045,s<0?left:right,{glow:1,cut:ROAD_HALF});
    if(i%4<2)strip(i,-.09,.09,.045,.045,WHITE,{glow:.75,cut:ROAD_HALF+1.6});if(half>5&&i%4<2)for(const s of[-1,1])strip(i,s*2.7-.06,s*2.7+.06,.045,.045,0x8f93c4,{glow:.5,cut:ROAD_HALF+1.6});
    if(high)continue;
    for(const s of[-1,1]){
      const w=!city&&wet(spot(i,.5,s*5.2));
      if(w){ // 다리: 매끈한 난간과 옆면
        strip(i,s*half,s*4.62,.03,.03,LANE,{cut:ROAD_HALF});strip(i,s*4.62,s*4.7,0,.8,RAIL,{cut:ROAD_HALF+.4,n:side(i,-s)});strip(i,s*4.7,s*4.74,.8,.92,GOLD,{glow:1,cut:ROAD_HALF+.4,n:side(i,-s)});strip(i,s*4.74,s*5.5,.92,.92,WALK2,{cut:ROAD_HALF+.4});strip(i,s*5.5,s*6.05,.92,.3,RAIL,{cut:ROAD_HALF+.4,n:side(i,s)});strip(i,s*6.05,s*6.06,.3,-1.9,RAIL,{cut:ROAD_HALF+.4,n:side(i,s)});strip(i,s*6.06,s*4,-1.9,-2.3,DARK,{cut:ROAD_HALF+.4,n:[0,-1,0]});
      }else{
        const [a,b,c]=city?[KERB,WALK,WALK2]:[WALK,WALK2,DIRTY];
        strip(i,s*half,s*(half+.03),.03,.11,a,{cut:ROAD_HALF,n:side(i,-s)});strip(i,s*(half+.03),s*(half+.3),.11,.11,a,{cut:ROAD_HALF});strip(i,s*(half+.3),s*5.6,.1,.1,b,{cut:ROAD_HALF});strip(i,s*5.6,s*VERGE,.1,.1,c,{cut:ROAD_HALF});
        if(city)strip(i,s*VERGE,s*7.5,.1,.08,c,{cut:ROAD_HALF});else strip(i,s*VERGE,s*7.7,.1,-1.35,DIRTY,{cut:ROAD_HALF,n:side(i,s,1)});
      }
    }
  }
  // 횡단보도: 거리가 만나는 앞
  if(city&&!way.closed)for(const s of[8,way.length-8]){const p=alongWay(way,s),c=Math.cos(p.yaw),q=Math.sin(p.yaw);if(!own(p.x,p.z))continue;for(let k=-4;k<=4;k++){const pt=(v,e)=>({x:p.x+c*v-q*e,z:p.z-q*v-c*e,h:p.y}),l=[pt(k*.92-.26,-1.3),pt(k*.92+.26,-1.3),pt(k*.92+.26,1.3),pt(k*.92-.26,1.3)];if(!l.some(a=>over(a,ROAD_HALF)))out.poly(l.map(a=>[a.x,a.h+.05,a.z]),[0,1,0],0xe8e6fa,.42);}}
}
// 한 칸(own)의 길을 도형 하나로. 길이 없으면 null
export function* paveTile(gen,own){const out=new Pave();for(const way of[...ROADS,...HIGHWAYS]){if(!inTile(way,own))continue;yield;yield*draw(out,way,own,gen);}return out.p.length?out.build():null;}
export function roadMaterials(gfx){
  const glow=(m,basic)=>{const old=m.onBeforeCompile;m.onBeforeCompile=shader=>{if(!basic)old(shader);shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aGlow;varying float vGlow;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=aGlow;');
    if(!basic)shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>','float nwWorn=vGlow>.01&&min(vColor.r,min(vColor.g,vColor.b))>.25?smoothstep(.3,.56,nwFine.x*.35+nwMid*.25+texture2D(uNwSurface,vNwWorld.xz*.31).b*.5):1.0;totalEmissiveRadiance+=vColor*vGlow*mix(.06,.95,nwWorn);diffuseColor.rgb*=1.0-vGlow*mix(.72,.9,nwWorn);').replace('smoothstep( 0.25, 0.7, max( vColor.r, max( vColor.g, vColor.b ) ) )','1.0');};m.customProgramCacheKey=()=>'nd-road-'+(basic?'basic':'high');return m;};
  return {basic:glow(new T.MeshBasicMaterial({vertexColors:true}),true),high:glow(gfx.litMaterial({vertexColors:true},'face'),false)};
}
