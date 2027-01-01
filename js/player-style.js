// player-style.js — 주인공의 사이버펑크 옷. 옷 색(0~9)마다 다른 옷 한 벌이고, 얼굴 번호가 몸집과 머리의 네온 줄을 정한다.
// 옷 전체를 뼈대에 묶인 메시 둘(천·금속, 빛나는 곳)로 만들어 캐릭터 하나에 그리기가 두 번만 든다. 뼈 이름과 동작은 건드리지 않는다.
// 여기 숫자는 모델 좌표다: 위 +y, 앞 +z, 오른팔(R)은 -x. 발바닥이 0, 정수리가 1.9쯤이다.
import * as T from '../lib/three.module.js';
import { hull } from './toon-shape.js';
import { HEADS } from './toon-heads.js';

// 기본 화질에 굽는 면 음영. cyber.js와 rides.js의 SHADE와 같은 값이어야 오토바이에 탔을 때도 밝기가 같다. 고화질은 litMaterial이 이 값을 나눠 낸다.
export const OUTFIT_SHADE={hero:true,base:.82,y:.18,z:.06};
const INK=0x161827,STEEL=0x8fa3c4,PALE=0xd9e4f2,GREY=0x454d68,CYAN=0x2ee6ff,PINK=0xff3fa4,LIME=0x8dff4a,GOLD=0xffd23e,ORANGE=0xff8a2b,RED=0xff4050,VIOLET=0xb06bff,ICE=0x9ff3ff;

// 등에 켜지는 무늬: 굵은 선 몇 개. [빛(0·1), 닫힘, 점…]. 점은 -1~1.
const ring=(r,n=14,from=0,to=1)=>Array.from({length:n+1},(_,i)=>{const a=(from+(to-from)*i/n)*Math.PI*2;return [Math.sin(a)*r,Math.cos(a)*r];});
const SIGNS={
  up:[[0,[-.8,-.1],[0,.75],[.8,-.1]],[1,[-.8,-.75],[0,.1],[.8,-.75]]],
  bolt:[[0,[.35,.95],[-.45,.05],[.35,.05],[-.3,-.95]],[1,...ring(1,8,.55,.95)],[1,...ring(1,8,.05,.45)]],
  tree:[[0,[0,-.95],[0,.9]],[0,[-.75,.7],[-.75,.2],[0,-.3],[.75,.2],[.75,.7]],[1,[-.8,-.5],[0,-.95],[.8,-.5]]],
  ring:[[0,...ring(.95,18)],[1,...ring(.5,12)],[0,[-.08,0],[.08,0]]],
  beat:[[0,[-.95,0],[-.5,0],[-.25,.8],[.1,-.8],[.35,.35],[.5,0],[.95,0]],[1,[-.9,-.95],[.9,-.95]]],
  gear:[[0,...ring(.62,12)],...[0,1,2,3,4,5].map(i=>[0,...[.68,1].map(r=>[Math.sin(i*1.047)*r,Math.cos(i*1.047)*r])]),[1,...ring(.22,8)]],
  go:[[0,[-.9,.7],[-.2,0],[-.9,-.7]],[0,[-.25,.7],[.45,0],[-.25,-.7]],[1,[.4,.7],[1.05,0],[.4,-.7]]],
  heart:[[0,[0,-.9],[-.9,.1],[-.75,.7],[-.3,.8],[0,.4],[.3,.8],[.75,.7],[.9,.1],[0,-.9]],[1,[-.45,.1],[-.1,-.2],[.1,.15],[.45,-.1]]],
  wings:[[0,[0,-.3],[-.5,.1],[-1,.8]],[0,[0,-.3],[.5,.1],[1,.8]],[1,[0,-.7],[-.5,-.35],[-.9,.15]],[1,[0,-.7],[.5,-.35],[.9,.15]]],
  star:[[0,[0,1],[-.6,-.8],[.95,.3],[-.95,.3],[.6,-.8],[0,1]],[1,...ring(1.12,18)]],
};
// 옷 색 번호 순서(남색·붉은색·초록색·청록색·보라색·금색·주황색·분홍색·흰색·검은색). 색을 고른 사람이 알아보도록 천의 색은 단추 색과 같은 계열이다.
// coat: 허벅지까지 오는 긴 옷, hood: 등 뒤로 넘긴 모자, puff: 부푼 소매, vest: 소매 없는 조끼, mech: 기계 팔, plates: 무릎 보호대, pack: 등짐, boots: 목이 긴 신발
export const OUTFITS=[
  {id:'patrol', cloth:0x2f5f9e,trim:0x1c2f52,legs:0x2a3148,a:CYAN,sign:'up',mech:'R',head:'none',collar:1},
  {id:'rider',  cloth:0xb83a3e,trim:0x2a2430,legs:0x2c2833,a:GOLD,sign:'bolt',plates:1,head:'headset',collar:1,boots:1,gloves:1},
  {id:'scout',  cloth:0x3f7f56,trim:0x24443a,legs:0x3a4040,a:LIME,sign:'tree',coat:1,hood:1,mech:'L',head:'none',boots:1},
  {id:'hacker', cloth:0x23808a,trim:0x153a48,legs:0x232c3a,a:0x3dffd2,sign:'ring',coat:1,collar:2,head:'phones'},
  {id:'dj',     cloth:0x7650ac,trim:0x33245a,legs:0x2a2640,a:PINK,sign:'beat',puff:1,head:'phones',collar:1},
  {id:'fixer',  cloth:0xc4933a,trim:0x54402a,legs:0x484438,a:GOLD,sign:'gear',vest:1,mech:'RL',head:'goggles',shirt:0x2f3446,boots:1},
  {id:'courier',cloth:0xd8703a,trim:0x2c3044,legs:0x30344a,a:0xfff04a,sign:'go',head:'headset',pack:'box',straps:1,collar:1,gloves:1},
  {id:'pop',    cloth:0xdc8cb0,trim:0xfdeef6,legs:0x3a3350,a:0xff5fc0,sign:'heart',puff:1,head:'cat',collar:1,warm:1},
  {id:'pilot',  cloth:0xdde2ea,trim:0x56647f,legs:0x515c76,a:CYAN,sign:'wings',coat:1,collar:2,pads:1,head:'none',boots:1},
  {id:'shadow', cloth:0x363a4c,trim:0x1a1c28,legs:0x20222e,a:RED,sign:'star',coat:1,hood:1,mech:'R',head:'none',boots:1,gloves:1},
];

// 옷과 머리카락을 짓는 도구. 뼈는 이름 하나이거나 [뼈, 뼈, 둘째 뼈의 몫]이다.
class Cloth{
  constructor(index){this.index=index;this.p=[];this.n=[];this.c=[];this.s=[];this.w=[];this.i=[];}
  vertex(p,n,color,bone,flat){
    const k=flat?1:OUTFIT_SHADE.base+OUTFIT_SHADE.y*n.y+OUTFIT_SHADE.z*n.z,w=(typeof bone==='string'?[[bone,1]]:Object.entries(bone)).filter(e=>e[1]>.001).sort((x,y)=>y[1]-x[1]).slice(0,4),all=w.reduce((t,e)=>t+e[1],0);
    this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.c.push(color.r*k,color.g*k,color.b*k);for(let i=0;i<4;i++){this.s.push(w[i]?this.index(w[i][0]):0);this.w.push(w[i]?w[i][1]/all:0);}return this.p.length/3-1;
  }
  // 꼭짓점 넷의 앞면이 법선을 향하게 한다
  quad(v,n,color,bones,flat){
    const e=new T.Vector3().subVectors(v[2],v[0]).cross(new T.Vector3().subVectors(v[3],v[1])),m=n[0].clone().add(n[2]),at=v.map((p,i)=>this.vertex(p,n[i],Array.isArray(color)?color[i]:color,Array.isArray(bones[0])||bones.length===4?bones[i]:bones,flat)),o=e.dot(m)<0?[0,2,1,0,3,2]:[0,1,2,0,2,3];for(const i of o)this.i.push(at[i]);return this;
  }
  // 마디를 부드러운 곡선으로 이은 관. 마디는 [x,y,z,옆 반지름,앞뒤 반지름,뼈의 몫]이고 뼈의 몫은 {뼈:몫}이거나 각도를 받는 함수다.
  // 각도 0은 앞(+z)이다. from~to로 둘레의 한쪽만 만들 수 있다. color는 색이거나 (둘레 0~1, 마디)=>색이다.
  pipe(keys,color,{sides=12,from=0,to=1,both=false,flat=false,fine=2}={}){
    const n=keys.length,last=(n-1)*fine,shut=to-from===1,paint=typeof color==='function'?color:()=>color,cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
    const ring=u=>{const i=Math.min(n-2,Math.floor(u)),t=u-i,K=j=>keys[Math.max(0,Math.min(n-1,j))];return {v:[0,1,2,3,4].map(k=>n===2?K(0)[k]+(K(1)[k]-K(0)[k])*t:cr(K(i-1)[k],K(i)[k],K(i+1)[k],K(i+2)[k],t)),i,t};};
    const rows=[...Array(last+1)].map((_,i)=>ring(i/fine)),front=new T.Vector3(0,0,1),spot=r=>new T.Vector3(r.v[0],r.v[1],r.v[2]);
    rows.forEach((r,i)=>{const d=spot(rows[Math.min(last,i+1)]).sub(spot(rows[Math.max(0,i-1)])).setZ(0);r.u=d.lengthSq()<1e-12?new T.Vector3(1,0,0):new T.Vector3().crossVectors(front,d).normalize();});
    const at=(i,q)=>{const r=rows[i];return spot(r).addScaledVector(r.u,Math.sin(q)*r.v[3]).addScaledVector(front,Math.cos(q)*r.v[4]);},turn=j=>(from+(to-from)*j/sides)*Math.PI*2;
    const normal=(i,q)=>{const e=at(i,q+.03).sub(at(i,q-.03)),d=at(Math.min(last,i+1),q).sub(at(Math.max(0,i-1),q)),m=d.cross(e).normalize();return m.dot(at(i,q).sub(spot(rows[i])))<0?m.negate():m;};
    const weight=(r,q)=>{const pick=k=>typeof k==='function'?k(q):k,A=pick(keys[r.i][5]),B=pick(keys[r.i+1][5]),w={};for(const k in A)w[k]=A[k]*(1-r.t);for(const k in B)w[k]=(w[k]??0)+B[k]*r.t;return w;};
    for(const side of both?[1,-1]:[1]){const made=new Map(),C=new Map(),put=(i,j,c)=>{const key=i+','+(shut?j%sides:j)+','+c;let id=made.get(key);if(id===undefined){let col=C.get(c);if(!col)C.set(c,col=new T.Color(c).multiplyScalar(side<0?.55:1));const q=turn(j);made.set(key,id=this.vertex(at(i,q).addScaledVector(normal(i,q),side<0?-.004:0),normal(i,q).multiplyScalar(side),col,weight(rows[i],q),flat));}return id;};
      const flip=new T.Vector3().subVectors(at(1,turn(0)),at(0,turn(0))).cross(new T.Vector3().subVectors(at(0,turn(1)),at(0,turn(0)))).dot(normal(0,turn(.5)))*side<0;
      for(let i=0;i<last;i++)for(let j=0;j<sides;j++){const c=paint((j+.5)/sides,(i+.5)/fine),a=put(i,j,c),b=put(i+1,j,c),d=put(i+1,j+1,c),e=put(i,j+1,c);this.i.push(...(flip?[a,d,b,a,e,d]:[a,b,d,a,d,e]));}}
    if(shut)for(const [i,up]of[[0,-1],[last,1]]){const r=rows[i],c=new T.Color(paint(0,i/fine)),d=spot(rows[i?last:1]).sub(spot(rows[i?last-1:0])).normalize().multiplyScalar(up),mid=this.vertex(spot(r).addScaledVector(d,Math.min(r.v[3],r.v[4])*.45),d,c,weight(r,0),flat),rim=[...Array(sides)].map((_,j)=>this.vertex(at(i,turn(j)),normal(i,turn(j)).add(d).normalize(),c,weight(r,turn(j)),flat));
      const f=at(i,turn(0)).sub(spot(r)).cross(at(i,turn(1)).sub(spot(r))).dot(d)>0;for(let j=0;j<sides;j++){const a=rim[j],b=rim[(j+1)%sides];this.i.push(mid,...(f?[a,b]:[b,a]));}}
    return this;
  }
  // 모서리를 깎은 덩이. power가 클수록 상자에 가깝다.
  blob(bone,x,y,z,w,h,d,color,{rx=0,ry=0,rz=0,power=5,n=2,flat=false}={}){
    const turn=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),C=new T.Color(color);if(Math.min(w,h,d)<.03){n=1;power=60;}
    for(const f of hull(n,power)){const at=f.at.map(v=>this.vertex(new T.Vector3(v.p[0]*w/2,v.p[1]*h/2,v.p[2]*d/2).applyQuaternion(turn).add(new T.Vector3(x,y,z)),(n===1?new T.Vector3().setComponent(f.a,f.s):new T.Vector3(v.m[0]/w,v.m[1]/h,v.m[2]/d).normalize()).applyQuaternion(turn),C,bone,flat));for(const [a,b,c,e]of f.quads)this.i.push(at[a],at[b],at[c],at[a],at[c],at[e]);}
    return this;
  }
  // 점을 잇는 납작한 선(등 무늬). 뒤(-z)를 본다.
  stroke(bone,points,width,color,z){const C=new T.Color(color),n=new T.Vector3(0,0,-1);for(let i=0;i+1<points.length;i++){const a=new T.Vector3(...points[i],z(points[i][0])),b=new T.Vector3(...points[i+1],z(points[i+1][0])),e=b.clone().sub(a).setZ(0).normalize(),q=new T.Vector3(-e.y,e.x,0).multiplyScalar(width/2);a.addScaledVector(e,-width/2);b.addScaledVector(e,width/2);this.quad([a.clone().add(q),b.clone().add(q),b.clone().sub(q),a.clone().sub(q)],[n,n,n,n],C,[bone,bone,bone,bone],true);}return this;}
  // 머리카락 덩어리: 가운데가 도톰하고 끝이 뾰족하다. out은 불룩해지는 쪽이고, 뿌리 가까이에 밝은 띠(shine)가 한 줄 있다.
  lock(a,b,out,width,thick,color,tip,shine,steps=5){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),O=new T.Vector3(...out),c0=new T.Color(color),c1=new T.Color(tip),c2=new T.Color(shine),N=6,along=t=>A.clone().lerp(B,t).addScaledVector(O,Math.sin(t*Math.PI)*.9+t*(1-t)),ids=[];
    for(let i=0;i<=steps;i++){const t=i/steps,p=along(t),d=along(Math.min(1,t+.05)).sub(along(Math.max(0,t-.05))).normalize(),f=p.clone().setY(p.y-1.62).normalize(),side=new T.Vector3().crossVectors(d,f).normalize(),up=new T.Vector3().crossVectors(side,d).normalize(),w=width*(t<.4?.72+t*.7:1-((t-.4)/.6)**1.9)/2+.001,h=thick*w/width*1.5,k=c0.clone().lerp(c1,Math.max(0,(t-.45)/.55));if(i===1)k.lerp(c2,.55);
      ids.push([...Array(N)].map((_,j)=>{const q=j/N*Math.PI*2,C=Math.cos(q),S=Math.sin(q);return this.vertex(p.clone().addScaledVector(side,C*w).addScaledVector(up,S*h),side.clone().multiplyScalar(C*h).addScaledVector(up,S*w).normalize(),k,'head');}));}
    const V=i=>new T.Vector3(this.p[i*3],this.p[i*3+1],this.p[i*3+2]),q=ids[2],r=ids[3],flip=V(r[0]).sub(V(q[0])).cross(V(q[1]).sub(V(q[0]))).dot(new T.Vector3(this.n[q[0]*3],this.n[q[0]*3+1],this.n[q[0]*3+2]))<0;
    for(let i=0;i<steps;i++)for(let j=0;j<N;j++){const e=(j+1)%N,a=ids[i][j],b=ids[i+1][j],c=ids[i+1][e],d=ids[i][e];this.i.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]));}
    return this;
  }
  build(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.s,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.w,4));g.setIndex(this.i);return g;}
}
const dim=(c,k)=>new T.Color(c).multiplyScalar(k).getHex(),SIDES=[['R',-1],['L',1]];

// ---------- 머리카락 ----------
// 머리통 위의 자리: 옆으로 돈 각도(0은 앞)와 높이
const skull=(a,y,k=0)=>{const t=Math.max(-1,Math.min(1,(y-1.63)/.2)),r=Math.sqrt(1-t*t*.98),x=Math.sin(a)*(.158+k)*r,z=Math.cos(a)*(Math.cos(a)>0?.152+k:.176+k)*r;return [x,y+(t>.9?k:0),z-.006];};
// 가는 가닥을 여럿 심지 않고 굵은 덩어리 몇 개로 나눈다. 멀리서도 머리 모양이 한눈에 읽힌다.
function comb(s,l,face){
  const {hair,tip,cut}=HEADS[face],shine=new T.Color(hair).multiplyScalar(1.7).lerp(new T.Color(0xffffff),.07).getHex(),end=new T.Color(hair).lerp(new T.Color(tip),.45).getHex(),deep=dim(hair,.7),jit=i=>Math.sin(i*12.9898+face*4.1)*.5,add=(a,b,o,w,t=.05)=>s.lock(a,b,o,w,t,hair,end,shine);
  const has=k=>cut.includes(k),shaved=has('shaved'),long=has('long'),bob=has('bob'),slick=has('slick'),hawk=has('hawk'),spiky=has('spiky'),messy=has('messy'),blunt=has('blunt'),sweep=has('left')?-1:has('right')?1:0;
  // 머리통을 덮는 바탕
  const edge=a=>{const f=Math.cos(a);return f>.5?1.74:f>-.1?1.66:1.5;},rows=[1,.88,.7,.48,.24,0],n=20,C=new T.Color(hair),D=new T.Color(deep);
  for(let i=0;i<n;i++){const a0=i/n*Math.PI*2,a1=(i+1)/n*Math.PI*2;for(let j=0;j<rows.length-1;j++){const at=(a,t)=>{const low=edge(a);return new T.Vector3(...skull(a,low+(1.84-low)*t,.018));},v=[at(a0,rows[j]),at(a1,rows[j]),at(a1,rows[j+1]),at(a0,rows[j+1])],m=v.map(p=>new T.Vector3(p.x/.17,(p.y-1.63)/.2,p.z/.17).normalize());s.quad(v,m,shaved&&j>1&&Math.abs(Math.sin(a0+.16))>.3||j>3?D:C,['head','head','head','head']);}}
  // 앞머리
  if(slick)for(let i=0;i<5;i++){const a=(i-2)*.34;add(skull(a,1.755,.008),[Math.sin(a)*.13,1.85+jit(i)*.01,-.13],[0,.075,.02],.12,.055);}
  else if(hawk)for(let i=0;i<5;i++){const t=i/4,z=.11-t*.25;add([0,1.8-Math.max(0,t-.6)*.3,z],[0,1.99-t*.12,z-.09-t*.05],[0,.02,.03],.13,.09);}
  else{const k=blunt?6:5;for(let i=0;i<k;i++){const u=i/(k-1)*2-1,a=u*.92,low=blunt?1.692:1.672+(i%2?.03:0)-Math.abs(u)*.03+(sweep&&u*sweep<0?.025:0);add(skull(a*.55-sweep*.32,1.818,.01),skull(a+sweep*.2,low,.036),[Math.sin(a)*.02,.018,.032],blunt?.098:.112,.05);}}
  // 정수리: 뒤로 흐르는 덩어리. 뿔처럼 서지 않게 낮게 눕힌다.
  if(spiky||messy&&!slick)for(let i=0;i<(spiky?7:4);i++){const a=Math.PI*(.25+i/(spiky?6:3)*1.5),h=spiky?.07+Math.abs(jit(i))*.05:.012;add([Math.sin(a)*.03,1.825,Math.cos(a)*.03+.03],[Math.sin(a)*(spiky?.2:.17),1.82+h,Math.cos(a)*(spiky?.2:.17)-.05],[0,spiky?.012:.022,0],.12,.06);}
  // 옆머리와 뒷머리
  if(!shaved&&!hawk)for(const m of[-1,1]){const low=long?1.36:bob?1.475:face>=10?1.5:1.575;add(skull(m*1.15,1.79,.012),[m*(long||bob?.168:.176),low,.05],[m*.035,0,.02],.105,.055);if(long||bob)add(skull(m*1.75,1.78,.012),[m*.17,low-.02,-.04],[m*.04,0,0],.12,.06);}
  const back=long?[1.1,6]:bob?[1.43,6]:shaved||slick?[1.5,5]:[1.455,6];if(!hawk)for(let i=0;i<back[1];i++){const u=i/(back[1]-1)*2-1,a=Math.PI+u*1.3,p=skull(a,1.6,.02),flare=long?.05:bob?.02:.05,y=back[0]+Math.abs(u)*(long?.1:.03)+(i%2?.03:0);add(skull(a,1.79,.012),[p[0]+Math.sin(a)*flare,y,p[2]+Math.cos(a)*flare],[Math.sin(a)*.04,.01,Math.cos(a)*.04],long?.15:.135,.065);}
  if(has('tail')){s.blob('head',0,1.755,-.19,.08,.07,.07,INK,{power:3,n:3});for(const [u,y]of[[-.5,1.3],[.5,1.3],[0,1.2]])add([u*.03,1.76,-.2],[u*.11,y,-.3],[u*.04,.07,-.1],.13,.09);}
  if(has('twin'))for(const m of[-1,1]){s.blob('head',m*.158,1.775,-.05,.06,.07,.07,INK,{power:3,n:3});for(const [u,y]of[[-.5,1.34],[.5,1.27]])add([m*.165,1.775,-.05],[m*(.25+u*.03),y,-.05+u*.08],[m*.1,.07,u*.03],.13,.09);}
  if(has('bun'))for(const m of[-1,1])s.blob('head',m*.105,1.875,-.05,.125,.12,.125,hair,{power:2.3,n:4});
}

// ---------- 몸 ----------
// 몸을 이음새 없는 관 몇 개로 짓는다. 팔은 목 밑에서 시작해 어깨를 지나 손목까지 한 덩어리이고, 마디마다 뼈의 몫이 서서히 바뀌어 굽혀도 끊기지 않는다.
// 어깨 y 1.34, 팔꿈치 1.10, 손목 .85, 엉덩이 .87, 무릎 .47, 발목 .13은 뼈의 자리와 같다.
// 옷은 천, 덧댄 색, 바지의 세 가지 색이고 빛은 등의 무늬와 한 줄뿐이다.
function sew(index,spec,face,{helmet,armor,greaves}){
  const s=new Cloth(index),l=new Cloth(index),girl=face>=10,{cloth,trim,legs,a}=spec,mech=k=>!!spec.mech?.includes(k),skin=HEADS[face].skin,shirt=spec.shirt??INK,dark=dim(legs,.62),shade=dim(cloth,.68),pale=trim===PALE||trim===0xfdeef6;
  const W=girl?.9:1;
  // 다리
  for(const [k,m]of SIDES){const leg='leg_'+k,shin='shin_'+k,foot='foot_'+k,x=m*.092;
    s.pipe([[m*.07,.93,0,.09*W,.1,{root:1}],[m*.088,.85,-.004,.104*W,.118,{root:.45,[leg]:.55}],[x,.74,0,.1*W,.112,{[leg]:1}],[x,.6,.004,.086*W,.097,{[leg]:1}],[x,.5,.008,.073*W,.083,{[leg]:.75,[shin]:.25}],[x,.44,.006,.07*W,.079,{[leg]:.25,[shin]:.75}],[x,.34,-.01,.073*W,.086,{[shin]:1}],[x,.23,-.006,.06*W,.07,{[shin]:1}],[x,.17,0,.057,.066,{[shin]:1}]],legs,{sides:14});
    if(spec.plates)s.blob(shin,x,.47,.072,.12,.13,.06,pale?PALE:STEEL,{power:3,n:3});
    if(!greaves){const top=spec.boots?.33:.19;
      s.pipe([[x,top,-.006,.083*W,.096,{[shin]:1}],[x,(top+.12)/2,-.003,.074*W,.085,{[shin]:1}],[x,.12,.006,.068,.085,{[shin]:.4,[foot]:.6}],[x,.07,.01,.07,.09,{[foot]:1}]],INK,{sides:14});
      s.blob(foot,x,.082,.06,.142,.115,.285,spec.warm?trim:pale?PALE:GREY,{power:3,n:3});s.blob(foot,x,.026,.056,.155,.05,.315,pale||spec.warm?PALE:0xaab2c8,{power:4,n:3});}
  }
  // 몸통: 목, 셔츠, 허리, 골반
  const hip=girl?.178:.168,waist=girl?.118:.142,chest=girl?.158:.19,bust=girl?.03:.008;
  s.pipe([[0,1.47,-.006,.05,.055,{head:1}],[0,1.42,-.01,.052,.057,{head:.5,torso:.5}],[0,1.36,-.014,.062,.064,{torso:1}]],skin,{sides:14});
  s.pipe([[0,1.392,-.012,.066,.068,{torso:1}],[0,1.35,-.006,.13,.088,{torso:1}],[0,1.27,0,chest*1.02,.112,{torso:1}],[0,1.17,bust*.6,chest,.118+bust*.5,{torso:1}],[0,1.06,.004,waist*1.1,.1,{torso:1}],[0,.985,.002,waist,.096,{torso:.75,root:.25}]],shirt,{sides:18});
  s.pipe([[0,1.0,.002,waist+.004,.1,{torso:.7,root:.3}],[0,.93,0,hip*.94,.112,{root:1}],[0,.85,-.002,hip,.122,{root:1}],[0,.79,0,hip*.8,.1,{root:1}]],legs,{sides:18});
  s.pipe([[0,.965,.002,waist+.018,.112,{torso:.4,root:.6}],[0,.925,0,hip*.95+.008,.121,{root:1}]],dark,{sides:18});s.blob('root',0,.944,.118,.05,.036,.02,STEEL,{power:5});
  const long=spec.coat,open=spec.vest?.1:.075;
  if(!armor){
    const J=.018,part={sides:18,from:open,to:1-open,both:true},hem=long?{}:{band:trim};
    // 겉옷: 앞이 열리고 몸을 따라 떨어진다
    const body=[[0,1.392,-.014,.092,.092,{torso:1}],[0,1.345,-.006,.158,.11,{torso:1}],[0,1.265,0,chest*1.04+J,.132,{torso:1}],[0,1.15,bust*.5,chest+J+.006,.14+bust*.5,{torso:1}],[0,1.05,.003,waist+.044,.126,{torso:1}]];
    s.pipe([...body,[0,long?.97:1.0,.002,waist+(long?.03:.046),.124,{torso:.9,root:.1}]],cloth,part);
    if(!long)s.pipe([[0,1.012,.002,waist+.05,.13,{torso:.9,root:.1}],[0,.966,.002,waist+.042,.128,{torso:.8,root:.2}]],trim,part);
    else{const sway=(q,mix)=>{const x=Math.sin(q),t=Math.max(0,Math.min(1,x/1.1+.5)),f=t*t*(3-2*t);return {torso:0,root:1-mix,leg_L:mix*f,leg_R:mix*(1-f)};};
      s.pipe([[0,.98,.002,waist+.03,.124,{torso:.8,root:.2}],[0,.9,0,hip+.03,.142,q=>sway(q,.25)],[0,.76,0,hip+.055,.165,q=>sway(q,.6)],[0,.6,-.004,hip+.08,.19,q=>sway(q,.85)],[0,.46,-.008,hip+.1,.208,q=>sway(q,1)]],cloth,part);
      s.pipe([[0,.475,-.008,hip+.1015,.2095,q=>sway(q,1)],[0,.44,-.008,hip+.106,.214,q=>sway(q,1)]],trim,part);
      s.pipe([[0,1.0,.002,waist+.036,.128,{torso:.8,root:.2}],[0,.965,.002,waist+.036,.13,{torso:.8,root:.2}]],trim,part);}
    // 앞섶을 따라 덧댄 띠
    for(const q of[open,1-open-.045])s.pipe(body.map(([x,y,z,rx,rz,w])=>[x,y,z,rx+.005,rz+.005,w]),trim,{sides:2,from:q,to:q+.045});
    const h=spec.collar===2?.105:spec.collar?.075:.045;
    s.pipe([[0,1.385+h,-.022,.108+h*.25,.108+h*.25,{torso:1}],[0,1.385+h*.5,-.018,.1,.1,{torso:1}],[0,1.375,-.014,.1,.096,{torso:1}]],shade,{sides:18,from:.13,to:.87,both:true});
    if(spec.hood){s.blob('torso',0,1.375,-.14,.26,.15,.14,shade,{power:2.5,n:3});s.blob('torso',0,1.43,-.13,.17,.045,.085,dim(cloth,.4),{power:2.5,n:3});}
    if(spec.straps)for(const m of[-1,1])s.pipe([[m*.1,1.375,.06,.016,.016,{torso:1}],[m*.1,1.3,.135,.018,.01,{torso:1}],[m*.095,1.15,.155,.018,.01,{torso:1}],[m*.1,1.0,.14,.018,.01,{torso:1}]],INK,{sides:8});
  }
  // 팔
  for(const [k,m]of SIDES){const arm='arm_'+k,fore='forearm_'+k,hand='hand_'+k,X=girl?.218:.25,metal=mech(k),g=girl?.88:1,p=metal?.92:spec.puff?1.22:spec.vest||armor?.84:1,sleeve=metal?STEEL:spec.vest||armor?shirt:cloth;
    s.pipe([[m*.07,1.335,-.008,.05,.07,{torso:1}],[m*(X-.1),1.312,-.004,.062,.078,{torso:.8,[arm]:.2}],[m*(X-.035),1.275,0,.064*g*Math.max(1,p*.95),.076*g,{torso:.25,[arm]:.75}],[m*(X-.004),1.215,0,.063*p*g,.072*p*g,{[arm]:1}],[m*(X+.004),1.16,0,.061*p*g,.067*p*g,{[arm]:.9,[fore]:.1}],[m*(X+.008),1.1,-.002,.055*p*g,.061*p*g,{[arm]:.5,[fore]:.5}],[m*(X+.012),1.04,0,.056*p*g,.062*p*g,{[arm]:.1,[fore]:.9}],[m*(X+.016),.95,.002,.05*p*g,.055*p*g,{[fore]:1}],[m*(X+.018),.895,.003,.042*g,.047*g,{[fore]:1}]],
      metal?(q,i)=>i>3.6&&i<5.4?INK:i>1.2?STEEL:armor||spec.vest?shirt:cloth:(q,i)=>spec.stripes&&i>2&&i<3.35?(pale?PALE:0xfff0c8):sleeve,{sides:14});
    const x=m*(X+.019);s.pipe([[x,.925,.003,.05*g,.055*g,{[fore]:1}],[x,.885,.003,.049*g,.054*g,{[fore]:1}]],metal?GREY:trim,{sides:14});
    // 손: 손등, 가볍게 쥔 손가락, 엄지
    const palm=metal?STEEL:spec.gloves?INK:skin;s.pipe([[x,.9,.003,.03,.034,{[fore]:.5,[hand]:.5}],[x,.865,.005,.03,.039,{[hand]:1}],[x,.82,.008,.031,.043,{[hand]:1}],[x-m*.004,.78,.01,.028,.04,{[hand]:1}],[x-m*.014,.75,.01,.021,.033,{[hand]:1}]],palm,{sides:12});
    s.pipe([[x-m*.008,.85,.04,.016,.017,{[hand]:1}],[x-m*.018,.81,.056,.016,.016,{[hand]:1}],[x-m*.026,.775,.055,.012,.012,{[hand]:1}]],palm,{sides:8});
    if(!armor&&spec.pads)s.blob(arm,m*(X+.004),1.315,0,.165,.1,.19,pale?PALE:trim,{power:2.8,n:3,rz:-m*.35});
  }
  // 등: 배낭 하나와 빛나는 무늬 하나
  let z=-.158;if(armor)z=-.185;else if(spec.pack==='box'){s.blob('torso',0,1.17,-.235,.3,.34,.17,trim,{power:5,n:3});s.blob('torso',0,1.3,-.237,.305,.07,.176,shade,{power:5,n:3});z=-.324;}
  const size=.082,curve=spec.pack==='box'?()=>z:x=>z+x*x*1.4;for(const [t,...points]of SIGNS[spec.sign])if(!t)l.stroke('torso',points.map(([u,v])=>[-u*size,1.17+v*size]),.019,a,curve);
  if(!armor&&!long)l.pipe([[0,.9685,.002,waist+.0435,.1295,{torso:.8,root:.2}],[0,.9605,.002,waist+.0435,.1295,{torso:.8,root:.2}]],a,{sides:18,from:open,to:1-open,flat:true});
  // 머리
  if(!helmet){
    comb(s,l,face);
    const cups=glow=>{for(const m of[-1,1]){s.blob('head',m*.18,1.62,-.01,.05,.12,.12,INK,{power:2.4,n:3});l.blob('head',m*.205,1.62,-.01,.008,.055,.055,glow,{power:2.4,flat:true});}s.pipe([...Array(9)].map((_,i)=>{const t=(i/8-.5)*2.9;return [Math.sin(t)*.19,1.655+Math.cos(t)*.222,-.01,.013,.022,{head:1}];}),INK,{sides:8});};
    if(spec.head==='headset'||spec.head==='phones')cups(a);
    if(spec.head==='cat'){cups(a);for(const m of[-1,1])s.lock([m*.1,1.85,-.01],[m*.145,1.985,-.01],[m*.012,0,0],.12,.06,trim,trim,trim);}
    if(spec.head==='goggles'){s.pipe([[0,1.79,-.006,.176,.17,{head:1}],[0,1.75,-.006,.182,.178,{head:1}]],INK,{sides:18,both:true});for(const m of[-1,1]){s.blob('head',m*.062,1.768,.166,.105,.08,.05,STEEL,{power:2.6,n:3});l.blob('head',m*.062,1.768,.188,.072,.05,.014,a,{power:2.6,flat:true});}}
  }
  return {solid:s.build(),glow:l.build()};
}

const sewn=new Map();
// 파일 속 모델은 위가 +z, 앞이 -y다. 옷은 위 +y, 앞 +z로 지었으므로 묶을 때 돌려 준다.
const UPRIGHT=new T.Matrix4().makeRotationX(Math.PI/2);
// 원래 옷(Tint_, Base_Body)을 감추고 같은 뼈대에 새 옷을 입힌다.
export class Outfit{
  constructor(actor,pairs,glow){
    this.actor=actor;this.pairs=pairs;const body=actor.meshes.find(m=>/^Tint_Body/.test(m.name));this.hidden=actor.meshes.filter(m=>/^(Tint_|Base_|Hair_)/.test(m.name));
    const bones=body.skeleton.bones.map(b=>b.name.replace(/_\d+$/,''));this.index=name=>{const i=bones.indexOf(name);if(i<0)throw Error('Unknown bone '+name);return i;};
    const make=(name,material)=>{const m=new T.SkinnedMesh(new T.BufferGeometry(),material);m.name=name;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;m.position.copy(body.position);m.quaternion.copy(body.quaternion);m.scale.copy(body.scale);body.parent.add(m);m.bind(body.skeleton,body.bindMatrix.clone().multiply(UPRIGHT));return m;};
    this.solid=make('Outfit_Solid',pairs.plain.basic);this.glow=make('Outfit_Glow',glow);
  }
  wear(look,gear={}){
    const flags={helmet:gear.head>0,armor:gear.chest>0,greaves:gear.feet>0},key=[look.color,look.face,+flags.helmet,+flags.armor,+flags.greaves].join();
    for(const m of this.hidden)m.visible=false;if(key===this.key)return;this.key=key;
    if(!sewn.has(key)){sewn.set(key,sew(this.index,OUTFITS[look.color],look.face,flags));}
    const g=sewn.get(key);this.solid.geometry=g.solid;this.glow.geometry=g.glow;
  }
  shade(high,hit){const p=hit?this.pairs.flash:this.pairs.plain;this.solid.material=high?p.high:p.basic;}
}
