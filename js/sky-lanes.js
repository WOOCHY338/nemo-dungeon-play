// sky-lanes.js — 라이트 시티와 범 시티 하늘의 찻길. 높이마다 건물, 하늘 다리, 고가도로를 피해 거리와 바다 위를 도는 고리 하나씩을 찾아 둔다.
// 4칸 격자에서 가장 짧은 길을 잇고 매끈하게 편 뒤 1칸마다 자리와 방향을 적어 둔다. 달릴 때는 표만 읽으므로 차가 많아도 가볍다.
import { LIGHT,LIGHT_WHEEL,lightGap } from '../shared/light-city.js';
import { ROADS,alongWay } from '../shared/roads.js';
import { highwayHits } from '../shared/highway.js';
import { LIGHT_BUILDINGS } from './city.js';
import { BEOM } from '../shared/beom-city.js';
import { beom } from './beom-build.js';
import { PYLONS } from './light-bridge.js';
const G=4,R=216,N=R*2/G+1,ROOMY=4.9;
const ring=ROADS.find(w=>w.name==='네온 순환로'),on=k=>{const p=alongWay(ring,ring.length*k);return [p.x-LIGHT.x,p.z-LIGHT.z];};
// 바닥 위 높이와 차례로 들르는 곳(도시 가운데에서 잰 자리)
export const LANES=[
  {y:31.5,stops:[on(.02),on(.27),on(.52),on(.77)]},
  {y:36,stops:[[168,20],on(.95),[-10,-150],on(.45)]},
  {y:45,stops:[on(.12),[150,-110],on(.6),on(.85)]},
  {y:55,stops:[[20,-160],on(.8),on(.55),[185,60]]},
  {y:66,stops:[[120,-140],on(0),on(.72),[150,90]]},
  {y:79,stops:[on(.2),[190,-40],on(.5),on(.9)]},
  {y:40.5,stops:[on(.35),on(.1),on(.85),on(.6)]},
  {y:93,stops:[[40,-170],on(.65),on(.4),[170,0]]},
];
// 도시마다 다른 것: 가운데, 바닥 높이, 건물, 하늘 길로 쓸 수 없는 칸
const LIGHT_SKY={x:LIGHT.x,z:LIGHT.z,floor:LIGHT.floor,buildings:()=>LIGHT_BUILDINGS,shut(gen,wx,wz,y){
  const gap=lightGap(wx,wz);if(gap>6){const q=gen.columnInfo(Math.floor(wx),Math.floor(wz));if(q.waterTop<=q.h)return true;}
  return y<34&&highwayHits(wx,wz,10).some(h=>Math.abs(h.y+1.5-LIGHT.floor-y)<8);},more(stamp,y){for(const p of PYLONS)stamp(p.x-LIGHT.x,p.z-LIGHT.z,15);if(y<LIGHT_WHEEL.radius*2+10)stamp(LIGHT_WHEEL.x-LIGHT.x,LIGHT_WHEEL.z-LIGHT.z,LIGHT_WHEEL.radius+6);}};
const around=(r,n,turn=0)=>Array.from({length:n},(_,i)=>{const a=(i/n+turn)*Math.PI*2;return [Math.cos(a)*r,Math.sin(a)*r];});
export const BEOM_SKY={x:BEOM.x,z:BEOM.z,floor:BEOM.floor,buildings:()=>beom().buildings,shut:()=>false,more(){},lanes:[
  {y:24,stops:around(112,5,.1)},{y:34,stops:[[0,40],[-118,-10],[-70,-120],[0,-40],[112,-30]]},{y:43,stops:around(95,4,.02)},{y:53,stops:around(150,6)},{y:64,stops:[[-130,60],[0,40],[130,60],[20,-60]]},{y:78,stops:around(128,5,.3)},{y:95,stops:around(80,4,.13)}]};
function blocked(gen,y,city){
  const no=new Uint8Array(N*N),at=(x,z)=>Math.round((x+R)/G)*N+Math.round((z+R)/G),stamp=(x,z,r)=>{for(let i=Math.ceil((x-r+R)/G);i<=Math.floor((x+r+R)/G);i++)for(let j=Math.ceil((z-r+R)/G);j<=Math.floor((z+r+R)/G);j++)if(i>=0&&j>=0&&i<N&&j<N&&Math.hypot(i*G-R-x,j*G-R-z)<=r)no[i*N+j]=1;};
  for(let i=0;i<N;i++)for(let j=0;j<N;j++)if(i<1||j<1||i>N-2||j>N-2||city.shut(gen,city.x+i*G-R,city.z+j*G-R,y))no[i*N+j]=1;
  for(const b of city.buildings()){const lo=b.hang?b.H-4:0,hi=b.hang?b.H+7:b.top+2;if(y<lo||y>hi)continue;const [fx,fz]=b.face,w=b.spec.w+ROOMY,d=b.spec.d+ROOMY,r=Math.hypot(w,d),cx=b.cx-city.x,cz=b.cz-city.z;
    for(let i=Math.max(0,Math.ceil((cx-r+R)/G));i<=Math.min(N-1,(cx+r+R)/G);i++)for(let j=Math.max(0,Math.ceil((cz-r+R)/G));j<=Math.min(N-1,(cz+r+R)/G);j++){const dx=i*G-R-cx,dz=j*G-R-cz;if(Math.abs(dx*fz-dz*fx)<w&&Math.abs(dx*fx+dz*fz)<d)no[i*N+j]=1;}}
  city.more(stamp,y);
  return {no,at};
}
// 가장 가까운 빈 칸
const open=(no,k)=>{if(!no[k])return k;let best=-1,far=1e9;const i=k/N|0,j=k%N;for(let n=0;n<no.length;n++)if(!no[n]){const d=Math.hypot((n/N|0)-i,n%N-j);if(d<far){far=d;best=n;}}return best;};
function find(no,worn,from,to){
  const cost=new Float32Array(N*N).fill(1e9),back=new Int32Array(N*N).fill(-1),heap=[[0,from]];cost[from]=0;
  const push=e=>{let i=heap.push(e)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p;}heap[i]=e;},pop=()=>{const top=heap[0],e=heap.pop(),n=heap.length;if(n){let i=0;for(;;){let c=i*2+1;if(c>=n)break;if(c+1<n&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=e[0])break;heap[i]=heap[c];i=c;}heap[i]=e;}return top;};
  while(heap.length){const [,k]=pop();if(k===to)break;const i=k/N|0,j=k%N,g=cost[k];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b)continue;const q=(i+a)*N+j+b;if(no[q]||a&&b&&(no[i*N+j+b]||no[(i+a)*N+j]))continue;const c=g+(a&&b?1.414:1)*(1+worn[q]);if(c<cost[q]-1e-4){cost[q]=c;back[q]=k;push([c+Math.hypot(i+a-(to/N|0),j+b-to%N),q]);}}}
  if(back[to]<0)return null;const out=[];for(let k=to;k!==from;k=back[k])out.push(k);return out.reverse();
}
// 높이 하나의 고리 {y,n,x,z,yaw}. 길을 찾지 못하면 null
export function lane(gen,{y,stops},city=LIGHT_SKY){
  const {no,at}=blocked(gen,y,city),worn=new Float32Array(N*N),ks=stops.map(([x,z])=>open(no,at(x,z)));let path=[];
  for(let i=0;i<ks.length;i++){const p=find(no,worn,ks[i],ks[(i+1)%ks.length]);if(!p)continue;for(const k of p)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)worn[k+a*N+b]=3;path.push(...p);}
  if(path.length<20)return null;let pts=path.filter((_,i)=>i%2===0).map(k=>[(k/N|0)*G-R,k%N*G-R]);
  for(let r=0;r<3;r++)pts=pts.flatMap((p,i)=>{const q=pts[(i+1)%pts.length];return [[p[0]*.75+q[0]*.25,p[1]*.75+q[1]*.25],[p[0]*.25+q[0]*.75,p[1]*.25+q[1]*.75]];});
  const X=[],Z=[];let left=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let s=left;for(;s<l;s+=1){X.push(city.x+a[0]+(b[0]-a[0])*s/l);Z.push(city.z+a[1]+(b[1]-a[1])*s/l);}left=s-l;}
  const n=X.length,yaw=new Float32Array(n),bank=new Float32Array(n);for(let i=0;i<n;i++){const a=(i+n-5)%n,b=(i+5)%n;yaw[i]=Math.atan2(X[a]-X[b],Z[a]-Z[b]);}
  for(let i=0;i<n;i++){const d=yaw[(i+6)%n]-yaw[(i+n-6)%n];bank[i]=Math.max(-.5,Math.min(.5,Math.atan2(Math.sin(d),Math.cos(d))*.55));}
  return {y:city.floor+1+y,n,x:Float32Array.from(X),z:Float32Array.from(Z),yaw,bank};
}
