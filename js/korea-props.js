// korea-props.js — 범 시티의 거리 물건(장승, 해태, 석등, 벚나무, 포장마차…)과 성벽, 궁궐 담장, 물길의 겉모습. 도형을 적는 법은 light-props.js와 같다.
import { BEOM,BEOM_SHAPE,beomEdge,CANAL,canalZ,canalDistance,PALACE,WALL_IN } from '../shared/beom-city.js';
import { roadDistance } from '../shared/roads.js';
import { NEONS } from './building-shapes.js';
import { giwa,TILE_COLORS } from './korea-shapes.js';
import { wallAt,fenceAt } from './beom-build.js';
const DARK=0x1a1c30,STONE=0xa7a3b6,PALE=0xe9e4da,WOOD=0x7a4a38,RED=0x8e2a2c,GOLD=0xffcf5a,[CY,PK,YE,VI]=NEONS;
const lantern=(b,u,y,v,c=0xff4a5a,s=1)=>b.tube(u,y,v,.19*s,.4*s,c,{sides:8,glow:.9}).tube(u,y+.24*s,v,.1*s,.08*s,DARK,{sides:6}).tube(u,y-.24*s,v,.1*s,.08*s,DARK,{sides:6});
export const KOREA_KINDS={
  // 포장마차: 주황 천막과 등
  pojang:{r:1.6,h:2,draw(b,q){const c=[0xff6a2a,0xe8344a,0x2a7ae0][q.k%3];for(const s of[-1,1])for(const e of[-1,1])b.box(s*1.45,1.2,e*.9,.09,2.4,.09,0xb9b5c4);for(const s of[-1,1])b.box(0,2.62,s*.52,3.1,.07,1.2,c,{rx:s*.38});b.box(0,2.2,1.06,3.1,.34,.05,c).box(0,1.15,-.92,2.9,1.9,.05,c).box(0,.5,.3,2.7,1,.8,WOOD).box(0,1.03,.3,2.9,.08,1,PALE).box(0,.55,.72,2.5,.1,.04,q.n,{glow:.95});b.tube(-.7,1.2,.25,.3,.3,DARK,{sides:10}).tube(-.7,1.37,.25,.25,.05,0xff8a40,{sides:10,glow:.8});for(let i=0;i<5;i++)b.box(.05+i*.2,1.15,.3,.05,.34,.05,[0xffb04a,0xff5a4a][i%2]);for(const s of[-1,1])lantern(b,s*1.25,1.95,1.1);b.tube(.8,.3,1.25,.19,.6,0xe8344a,{sides:8}).tube(-.3,.3,1.25,.19,.6,0x2a7ae0,{sides:8});}},
  // 장승: 눈이 빛나는 나무 기둥 얼굴 둘
  jangseung:{r:.9,h:2,draw(b,q){for(const s of[-1,1]){const u=s*.48,c=s<0?WOOD:0x5e3a30;b.tube(u,1.5,0,.3,3,c,{sides:8}).box(u,2.35,.24,.4,.14,.12,c).box(u,2.1,.3,.14,.34,.16,c).box(u,1.72,.27,.34,.12,.08,PALE).box(u,3.12,0,.72,.14,.66,DARK).box(u,3.3,0,.4,.3,.36,DARK);for(const e of[-1,1])b.ball(u+e*.13,2.42,.3,.09,s<0?PK:CY,1);b.box(u,.95,.3,.16,.9,.03,q.n,{glow:.9});}}},
  // 해태: 돌로 깎은 수호 짐승
  haetae:{r:1.15,h:2,draw(b,q){b.box(0,.4,0,1.7,.8,2.3,STONE).box(0,.82,0,1.8,.08,2.4,q.n,{glow:.95}).geo(b.soft(1,1.1,1.6,.4),0xc6c2cf,{y:1.45,v:-.15}).geo(b.soft(1.1,1,1,.4),0xd5d1de,{y:2.2,v:.5});for(const s of[-1,1]){b.box(s*.34,1.15,.6,.3,.7,.34,0xc6c2cf).ball(s*.24,2.36,.98,.11,q.n2,1).ball(s*.5,2.62,.3,.2,0xb9b5c4).ball(s*.34,1.9,.05,.34,0xc6c2cf);}b.ball(0,2.1,1.05,.2,0xb9b5c4).box(0,1.9,1,.5,.08,.1,DARK).ball(0,2.85,.45,.18,GOLD,.9).ball(0,1.9,-.95,.34,0xd5d1de);}},
  stonelamp:{r:.55,h:2,draw(b){b.tube(0,.15,0,.55,.3,STONE,{sides:8}).tube(0,.85,0,.2,1.2,STONE,{sides:8}).tube(0,1.5,0,.48,.18,STONE,{sides:8}).box(0,1.88,0,.56,.58,.56,0xffc27a,{glow:.9}).tube(0,2.34,0,.66,.34,STONE,{sides:4,top:.16,ry:Math.PI/4}).ball(0,2.58,0,.14,STONE);for(const s of[-1,1])for(const e of[-1,1])b.box(s*.28,1.88,e*.28,.1,.62,.1,STONE);}},
  // 빛나는 벚나무
  blossom:{r:1.3,h:3,thin:.3,draw(b,q){const c=[[0xff8ac0,0xffb8dc],[0xff5a9a,0xffa0d0],[0xffa04a,0xffd28a],[0xb08aff,0xd8c0ff]][q.k%4];b.beam([0,0,0],[.2,1.9,.1],.3,0x3a2638).beam([.2,1.8,.1],[-.9,3.2,.3],.18,0x3a2638).beam([.2,1.8,.1],[1,3.3,-.4],.18,0x3a2638).beam([.2,1.8,.1],[.1,3.5,.8],.16,0x3a2638);for(const [u,y,v,r,k]of[[-.95,3.5,.3,1.05,0],[1.05,3.55,-.4,1.1,1],[.1,4.2,.2,1.25,0],[.1,3.5,1,.85,1],[-.2,3.5,-.9,.9,1]])b.geo(b.soft(r*2,r*1.6,r*2,.6),c[k],{u,y,v,ry:u*3});for(let i=0;i<7;i++){const a=i*2.4+q.k;b.ball(Math.cos(a)*(1.1+i*.1),2.9+(i*1.7)%1.9,Math.sin(a)*(1.1+i*.1),.09,c[1],1);}b.tube(0,.06,0,.75,.1,q.n,{sides:16,glow:.9});}},
  pyeongsang:{r:1.35,h:0,draw(b,q){b.box(0,.42,0,2.3,.14,1.6,WOOD);for(const s of[-1,1])for(const e of[-1,1])b.box(s*1,.2,e*.65,.14,.4,.14,DARK);b.box(0,.5,0,2,.03,1.3,q.c).tube(0,.66,0,.42,.07,RED,{sides:12}).tube(0,.58,0,.16,.16,RED,{sides:8}).tube(-.14,.74,.05,.1,.12,PALE,{sides:8}).tube(.14,.76,-.06,.08,.18,0x3a8a7a,{sides:8});b.box(0,.34,.82,2.2,.05,.03,q.n,{glow:.95});}},
  soban:{r:1.2,h:0,draw(b,q){b.tube(0,.45,0,.55,.08,RED,{sides:14}).tube(0,.22,0,.3,.42,WOOD,{sides:6});for(let i=0;i<4;i++){const a=i*1.57+.5;b.geo(b.soft(.6,.16,.6,.5),[0xe8344a,0x2a7ae0,YE,0x2aa08a][i],{u:Math.cos(a)*.95,y:.1,v:Math.sin(a)*.95});}b.tube(-.15,.55,0,.1,.12,PALE,{sides:8}).tube(.15,.58,.1,.08,.2,PALE,{sides:8}).ball(0,.58,-.2,.1,q.n,.9);}},
  // 장독대
  onggi:{r:1.1,h:1,draw(b,q){for(const [u,v,s]of[[-.5,-.2,1],[.35,-.3,1.15],[-.05,.5,.72],[.7,.45,.6]])b.tube(u,.3*s,v,.34*s,.6*s,0x6a3a2c,{sides:10,top:.42*s}).tube(u,.78*s,v,.42*s,.38*s,0x6a3a2c,{sides:10,top:.3*s}).tube(u,1.02*s,v,.36*s,.1*s,0x4a2820,{sides:10,top:.28*s});b.box(0,.03,0,2,.06,1.6,STONE).box(0,.05,.82,2,.05,.04,q.n,{glow:.9});}},
  lanternpost:{r:.5,h:3,draw(b,q){b.box(0,1.9,0,.16,3.8,.16,RED).box(0,3.55,.45,.12,.12,1,RED).box(0,.2,0,.5,.4,.5,STONE).tube(0,3.05,.85,.3,.72,0xff4a5a,{sides:10,glow:.9}).tube(0,2.62,.85,.3,.16,0x36a8ff,{sides:10,glow:.9}).tube(0,3.46,.85,.34,.08,DARK,{sides:10}).box(0,1.7,.1,.1,1.5,.04,q.n,{glow:.95}).tube(0,2.34,.85,.03,.4,GOLD,{sides:5});}},
  // 큰북
  drum:{r:1,h:2,draw(b,q){b.geo(new b.T.CylinderGeometry(.85,.85,1,18).rotateX(Math.PI/2),RED,{y:1.5});for(const s of[-1,1])b.geo(new b.T.CylinderGeometry(.78,.78,.03,18).rotateX(Math.PI/2),PALE,{y:1.5,v:s*.51}).geo(new b.T.TorusGeometry(.8,.05,5,18),q.n,{y:1.5,v:s*.52,glow:.95}).geo(new b.T.CircleGeometry(.34,16),s>0?0xe8344a:0x2a5ae0,{y:1.5,v:s*.535,ry:s<0?Math.PI:0}).box(s*.8,.55,0,.16,1.1,.9,WOOD);b.box(0,.12,0,2,.2,1,DARK);}},
};
// 줄에 매단 청사초롱. 길을 가로지르는 줄은 양 끝에 기둥이 선다.
export function drawLanterns(b,w){
  b.at(0,0,0,[0,1],{r:.5,neon:w.neon,main:DARK});const F=BEOM.floor+1,[ax,ay,az]=w.a,[bx,by,bz]=w.b,l=Math.hypot(bx-ax,bz-az),n=Math.max(4,Math.round(l/1.7)),sag=Math.min(2,l*.085),p=k=>[ax+(bx-ax)*k,F+ay+(by-ay)*k-sag*4*k*(1-k),az+(bz-az)*k];
  for(let i=0;i<n;i++){const q=p(i/n);b.beam(q,p((i+1)/n),.05,DARK);if(!i)continue;const c=[0xff4a5a,0x36a8ff,0xffc24a][i%3];b.geo(new b.T.CylinderGeometry(.24,.24,.5,7),c,{u:q[0],y:q[1]-.42,v:q[2],glow:.95}).box(q[0],q[1]-.14,q[2],.34,.06,.34,DARK);}
  if(w.pole)for(const [e,on]of[[w.a,w.p0],[w.b,w.p1]])if(on)b.box(e[0],F+e[1]/2,e[2],.2,e[1],.2,RED).ball(e[0],F+e[1]+.15,e[2],.2,GOLD,.9);
}
// 성벽: 도시 둘레를 도는 돌벽과 기와 덮개, 그 아래 네온 줄
const N=420,ring=Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2,r=beomEdge(a)-WALL_IN;return {x:BEOM.x+Math.cos(a)*r,z:BEOM.z+Math.sin(a)*r,c:Math.cos(a),s:Math.sin(a)};});
export function drawWall(b,own){
  const y=BEOM.floor+1,H=6.2,put=(a,e,o0,h0,o1,h1,color,glow=0,kind=0)=>{const l=Math.hypot(o1-o0,h1-h0)||1,nu=(h1-h0)/l,ny=-(o1-o0)/l;const v=[[a,o0,h0,0],[e,o0,h0,1],[e,o1,h1,1],[a,o1,h1,0]].map(([q,o,h,k])=>b.put(q.x+q.c*o,y+h,q.z+q.s*o,nu*q.c,ny,nu*q.s,(a.i+k)*3.6,h>h0?1:0,color,kind,glow));b.i.push(v[0],v[2],v[1],v[0],v[3],v[2]);};
  for(let i=0;i<N;i++){const a=ring[i],e=ring[(i+1)%N];a.i=i;if(!own((a.x+e.x)/2,(a.z+e.z)/2)||!wallAt((a.x+e.x)/2,(a.z+e.z)/2))continue;b.at(0,0,0,[0,1],{r:.5,neon:i%40<20?CY:PK,main:STONE});
    const stone=i%2?STONE:0x9a97a8,neon=i%40<20?CY:PK;
    put(a,e,1.5,-3,1.2,H,stone);put(a,e,-1.2,H,-1.35,0,stone);put(a,e,1.28,H-1.1,1.28,H-.85,neon,.95);put(a,e,-1.3,H-.85,-1.3,H-1.1,neon,.95); // 바깥과 안쪽 벽, 네온 줄
    put(a,e,1.95,H+.05,0,H+1.25,TILE_COLORS[0],0,7);put(a,e,0,H+1.25,-1.95,H+.05,TILE_COLORS[0],0,7);put(a,e,1.2,H-.1,1.95,H+.05,0x2aa08a);put(a,e,-1.95,H+.05,-1.2,H-.1,0x2aa08a); // 기와 덮개
    const before=ring[(i+N-1)%N],next=ring[(i+2)%N];for(const [q,o,s]of[[a,before,-1],[e,next,1]])if(!wallAt((q.x+o.x)/2,(q.z+o.z)/2)){b.at(q.x,y,q.z,[q.c,q.s],{r:.5,neon,main:STONE}).box(0,H/2,0,.9,H+.8,3.2,0xb9b5c4).box(0,H+.55,0,1.3,.3,3.6,DARK).ball(0,H+1,0,.36,0xffc27a,1);}
  }
}
// 궁궐 담장
export function drawFence(b,own){
  const {x,z,w,d}=PALACE,y=BEOM.floor+1;
  const side=(x0,z0,x1,z1,f)=>{const l=Math.hypot(x1-x0,z1-z0),n=Math.round(l/2);for(let i=0;i<n;i++){const px=x0+(x1-x0)*(i+.5)/n,pz=z0+(z1-z0)*(i+.5)/n;if(!own(px,pz)||!fenceAt(px,pz))continue;b.at(px,y,pz,f,{r:.5,neon:YE,main:STONE}).box(0,.6,0,l/n,1.2,1,0xb9b5c4).box(0,2.1,0,l/n,1.9,.8,0xc9694a).box(0,2.1,.42,l/n*.7,1,.03,PALE).box(0,2.1,-.42,l/n*.7,1,.03,PALE).box(0,3.35,.4,l/n,.12,1,TILE_COLORS[0],{rx:.55}).box(0,3.35,-.4,l/n,.12,1,TILE_COLORS[0],{rx:-.55}).box(0,3.66,0,l/n,.22,.3,0x23283c).box(0,3,.62,l/n,.07,.05,YE,{glow:.95}).box(0,3,-.62,l/n,.07,.05,YE,{glow:.95});}};
  side(x-w,z+d,x+w,z+d,[0,1]);side(x-w,z-d,x+w,z-d,[0,-1]);side(x-w,z-d,x-w,z+d,[-1,0]);side(x+w,z-d,x+w,z+d,[1,0]);
}
// 물길 둑의 네온과 난간, 길이 지나는 다리의 난간
export function drawCanal(b,own){
  const y=BEOM.floor+1;for(let x=CANAL.x0;x<CANAL.x1;x+=2)for(const s of[-1,1]){const p=[x,canalZ(x)+s*4.5],q=[x+2,canalZ(x+2)+s*4.5];if(!own((p[0]+q[0])/2,(p[1]+q[1])/2))continue;b.at(0,0,0,[0,1],{r:.5,neon:CY,main:STONE});const n=s>0?CY:PK,mid=roadDistance(x+1,canalZ(x+1)+s*4.5);if(mid<6.9)continue;b.beam([p[0],y+.14,p[1]],[q[0],y+.14,q[1]],.34,STONE).beam([p[0],y+.34,p[1]],[q[0],y+.34,q[1]],.1,n,.95);if(Math.round(x-CANAL.x0)%8===0)b.box(p[0],y+.5,p[1],.34,1,.34,STONE).ball(p[0],y+1.12,p[1],.2,0xffc27a,1);}
}
