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
// coat: 무릎까지 오는 긴 옷, hood: 등 뒤로 넘긴 모자, puff: 부푼 소매, vest: 소매 없는 조끼, mech: 기계 팔, plates: 다리 판, pack: 등 장치
export const OUTFITS=[
  {id:'patrol', cloth:0x2f5f9e,trim:0x1d3258,legs:0x232b42,a:CYAN,b:PINK,sign:'up',mech:'R',head:'band',pack:'flat',collar:1},
  {id:'rider',  cloth:0xc23a3c,trim:PALE,legs:0x26222c,a:GOLD,b:RED,sign:'bolt',pads:1,plates:1,head:'headset',pack:'none',stripes:1,collar:1},
  {id:'scout',  cloth:0x3c8a55,trim:0x24493a,legs:0x3a4238,a:LIME,b:CYAN,sign:'tree',coat:1,hood:1,mech:'L',head:'eye',pack:'low',antenna:1},
  {id:'hacker', cloth:0x1f8f98,trim:0x153f4c,legs:0x1f2a38,a:0x3dffd2,b:VIOLET,sign:'ring',coat:1,collar:2,head:'scouter',pack:'low',cable:1},
  {id:'dj',     cloth:0x8150bd,trim:0x3a2563,legs:0x2a2440,a:PINK,b:CYAN,sign:'beat',puff:1,head:'phones',pack:'none',collar:1,plates:0},
  {id:'fixer',  cloth:0xd6a035,trim:0x5a4326,legs:0x4a4438,a:GOLD,b:CYAN,sign:'gear',vest:1,mech:'RL',head:'goggles',pack:'tanks',straps:1,shirt:0x2f3446},
  {id:'courier',cloth:0xe0742e,trim:0x2c3044,legs:0x2c3044,a:0xfff04a,b:ORANGE,sign:'go',head:'headset',pack:'box',stripes:1,straps:1,collar:1},
  {id:'pop',    cloth:0xe88ab4,trim:0xfdeef6,legs:0x3a3150,a:0xff5fc0,b:CYAN,sign:'heart',puff:1,head:'cat',pack:'flat',collar:1,warm:1},
  {id:'pilot',  cloth:0xe4e8ee,trim:0x5d6b88,legs:0x59647e,a:CYAN,b:0x4f8dff,sign:'wings',coat:1,collar:2,plates:1,pads:1,head:'band',pack:'fins'},
  {id:'shadow', cloth:0x343849,trim:0x1a1c28,legs:0x1c1e2a,a:RED,b:VIOLET,sign:'star',coat:1,hood:1,mech:'R',head:'eye',pack:'low',straps:1,plates:1},
];

// 옷과 머리카락을 짓는 도구. 뼈는 이름 하나이거나 [뼈, 뼈, 둘째 뼈의 몫]이다.
class Cloth{
  constructor(index){this.index=index;this.p=[];this.n=[];this.c=[];this.s=[];this.w=[];this.i=[];}
  vertex(p,n,color,bone,flat){
    const k=flat?1:OUTFIT_SHADE.base+OUTFIT_SHADE.y*n.y+OUTFIT_SHADE.z*n.z,[a,b,t]=Array.isArray(bone)?bone:[bone,bone,0];this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.c.push(color.r*k,color.g*k,color.b*k);this.s.push(this.index(a),this.index(b),0,0);this.w.push(1-t,t,0,0);return this.p.length/3-1;
  }
  // 꼭짓점 넷의 앞면이 법선을 향하게 한다
  quad(v,n,color,bones,flat){
    const e=new T.Vector3().subVectors(v[2],v[0]).cross(new T.Vector3().subVectors(v[3],v[1])),m=n[0].clone().add(n[2]),at=v.map((p,i)=>this.vertex(p,n[i],Array.isArray(color)?color[i]:color,Array.isArray(bones[0])||bones.length===4?bones[i]:bones,flat)),o=e.dot(m)<0?[0,2,1,0,3,2]:[0,1,2,0,2,3];for(const i of o)this.i.push(at[i]);return this;
  }
  // 고리를 이어 만든 관: rings는 [y,rx,rz,뼈,x,z]. 각도 0은 앞이다. color는 색이거나 (칸, 고리)=>색(null이면 비운다).
  tube(rings,color,{sides=10,from=0,to=1,flat=false,both=false,cap=true}={}){
    const R=rings.map(([y,rx,rz,b,x=0,z=0])=>({y,rx,rz,b,x,z})),paint=typeof color==='function'?color:()=>color,shut=to-from===1;
    const point=(r,a)=>new T.Vector3(r.x+Math.sin(a)*r.rx,r.y,r.z+Math.cos(a)*r.rz),normal=(i,a)=>{const p=R[Math.max(0,i-1)],q=R[Math.min(R.length-1,i+1)],h=(p.y-q.y)||1e-4,k=((q.rx+q.rz)-(p.rx+p.rz))/2/h;return new T.Vector3(Math.sin(a)/R[i].rx,0,Math.cos(a)/R[i].rz).normalize().setY(Math.max(-1.5,Math.min(1.5,k))).normalize();};
    for(let i=0;i+1<R.length;i++)for(let s=0;s<sides;s++){const c=paint(s,i);if(c==null)continue;const C=new T.Color(c),a=(from+(to-from)*(s-(shut?.5:0))/sides)*Math.PI*2,b=(from+(to-from)*(s+1-(shut?.5:0))/sides)*Math.PI*2,p=R[i],q=R[i+1],v=[point(p,a),point(p,b),point(q,b),point(q,a)],n=[normal(i,a),normal(i,b),normal(i+1,b),normal(i+1,a)],bones=[p.b,p.b,q.b,q.b];this.quad(v,n,C,bones,flat);if(both)this.quad(v.map(o=>o.clone()),n.map(o=>o.clone().negate()),C.clone().multiplyScalar(.6),bones,flat);}
    if(cap&&shut)for(const [r,up]of[[R[0],1],[R.at(-1),-1]]){const C=new T.Color(paint(0,up>0?0:R.length-2)??0),n=new T.Vector3(0,up,0);for(let s=1;s+1<sides;s+=2){const v=[0,s,s+1,Math.min(sides-1,s+2)].map(k=>point(r,(k-.5)/sides*Math.PI*2));this.quad(v,[n,n,n,n],C,[r.b,r.b,r.b,r.b],flat);}}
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
  // 뿌리에서 끝으로 가며 뾰족해지는 머리카락 다발. out은 가운데가 불룩해지는 쪽이다.
  lock(a,b,out,width,thick,color,tip,steps=4){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),O=new T.Vector3(...out),c0=new T.Color(color),c1=new T.Color(tip),bone='head',along=t=>A.clone().lerp(B,t).addScaledVector(O,Math.sin(t*Math.PI)*.9+t*(1-t)),rows=[];
    for(let i=0;i<=steps;i++){const t=i/steps,p=along(t),d=along(Math.min(1,t+.05)).sub(along(Math.max(0,t-.05))).normalize(),f=p.clone().setY(p.y-1.62).normalize(),side=new T.Vector3().crossVectors(d,f).normalize(),up=new T.Vector3().crossVectors(side,d).normalize(),w=width*(t<.35?.75+t*.72:1-((t-.35)/.65)**1.5)/2+.0015,k=c0.clone().lerp(c1,Math.max(0,t*1.5-.5));rows.push({w,side,up,k,v:[p.clone().addScaledVector(side,w),p.clone().addScaledVector(up,thick*w/width*1.6),p.clone().addScaledVector(side,-w),p.clone().addScaledVector(up,-thick*w/width*.7)]});}
    for(let i=0;i<steps;i++){const p=rows[i],q=rows[i+1];for(let s=0;s<4;s++){const e=(s+1)%4,n=(r,j)=>j===1?r.up:j===3?r.up.clone().negate():r.side.clone().multiplyScalar(j?-1:1).addScaledVector(r.up,.5).normalize();this.quad([p.v[s],p.v[e],q.v[e],q.v[s]],[n(p,s),n(p,e),n(q,e),n(q,s)],[p.k,p.k,q.k,q.k],[bone,bone,bone,bone]);}}
    return this;
  }
  build(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.s,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.w,4));g.setIndex(this.i);return g;}
}
const dim=(c,k)=>new T.Color(c).multiplyScalar(k).getHex(),SIDES=[['R',-1],['L',1]];

// ---------- 머리카락 ----------
// 머리통 위의 자리: 옆으로 돈 각도(0은 앞)와 높이
const skull=(a,y,k=0)=>{const t=Math.max(-1,Math.min(1,(y-1.63)/.2)),r=Math.sqrt(1-t*t*.98),x=Math.sin(a)*(.158+k)*r,z=Math.cos(a)*(Math.cos(a)>0?.152+k:.176+k)*r;return [x,y+(t>.9?k:0),z-.006];};
function comb(s,l,face){
  const {hair,tip,cut}=HEADS[face],shine=new T.Color(hair).lerp(new T.Color(0xffffff),.32).getHex(),deep=dim(hair,.72),jit=i=>Math.sin(i*12.9898+face*4.1)*.5,add=(a,b,o,w,t=.05,c=hair,e=tip)=>s.lock(a,b,o,w,t,c,e);
  const shaved=cut.includes('shaved'),long=cut.includes('long'),bob=cut.includes('bob'),tail=cut.includes('tail'),twin=cut.includes('twin'),spiky=cut.includes('spiky'),slick=cut.includes('slick'),hawk=cut.includes('hawk'),bun=cut.includes('bun');
  // 머리통을 덮는 바탕. 위쪽에 밝은 띠가 한 줄 돈다.
  const edge=a=>{const f=Math.cos(a);return f>.55?1.735:f>-.1?1.655+(f>.2?.05:0):1.5;},rows=[1,.9,.72,.5,.25,0],n=16;
  for(let i=0;i<n;i++){const a0=i/n*Math.PI*2,a1=(i+1)/n*Math.PI*2;for(let j=0;j<rows.length-1;j++){const at=(a,t)=>{const low=edge(a),y=low+(1.838-low)*t;return new T.Vector3(...skull(a,y,.017));},v=[at(a0,rows[j]),at(a1,rows[j]),at(a1,rows[j+1]),at(a0,rows[j+1])],m=v.map(p=>new T.Vector3(p.x/.17,(p.y-1.63)/.2,p.z/.17).normalize());s.quad(v,m,new T.Color(shaved&&j>2&&Math.abs(Math.sin(a0+.2))>.35?dim(hair,.55):j===1&&i%3?shine:j>3?deep:hair),['head','head','head','head']);}}
  if(shaved)for(const m of[-1,1])for(const [y,len]of[[1.685,.55],[1.66,.35]]){const p=[...Array(5)].map((_,i)=>skull(m*(1.25+i/4*len),y,.014));for(let i=0;i<4;i++){const q=p[i],w=p[i+1],nrm=new T.Vector3(m,0,0);l.quad([[...q],[...w],[w[0],w[1]-.007,w[2]],[q[0],q[1]-.007,q[2]]].map(v=>new T.Vector3(...v)),[nrm,nrm,nrm,nrm],new T.Color(tip),['head','head','head','head'],true);}}
  // 앞머리: 이마를 덮고 눈썹까지 내려온다
  const sweep=cut.includes('left')?-1:cut.includes('right')?1:0;
  if(slick)for(let i=0;i<7;i++){const a=(i-3)*.24;add(skull(a,1.75,.01),[Math.sin(a)*.12,1.875+jit(i)*.012,-.09],[0,.05,.035],.075,.05);}
  else if(hawk)for(let i=0;i<8;i++){const t=i/7,z=.12-t*.29;for(const m of[-.6,.6])add([m*.03,1.79-Math.max(0,t-.6)*.35,z],[m*.05,2.0-t*.13+jit(i)*.03,z-.06-t*.07],[m*.02,.02,.02],.075,.05);}
  else{const k=cut.includes('blunt')?9:7;for(let i=0;i<k;i++){const u=i/(k-1)*2-1,a=u*.95,reach=cut.includes('blunt')?1.685:1.668+Math.abs(u)*-.03+(i%2?.028:0)+(sweep&&u*sweep<0?.02:0);add(skull(a*.62-sweep*.3,1.812,.012),skull(a+sweep*.22,reach,.034),[Math.sin(a)*.022,.012,.03],cut.includes('blunt')?.058:.074,.042);}}
  // 정수리의 삐죽한 다발
  const tuft=spiky?11:hawk?0:long||bob||slick?3:6;for(let i=0;i<tuft;i++){const a=i*2.4+face,r=.035+(i%4)*.022,h=(spiky?.075:.03)+Math.abs(jit(i))*(spiky?.09:.03);add([Math.sin(a)*r,1.815,Math.cos(a)*r-.02],[Math.sin(a)*(r+.07)+sweep*.03,1.845+h,Math.cos(a)*(r+.06)-.05],[0,.02,0],.066,.06);}
  // 옆머리
  if(!shaved&&!hawk)for(const m of[-1,1]){const low=long?1.4:bob?1.475:face>=10?1.5:1.57;add(skull(m*1.02,1.79,.012),[...skull(m*1.12,1.62,.03)].map((v,i)=>i===1?low:i===2?v+.015:v*1.02),[m*.03,0,.02],.062,.045);add(skull(m*1.45,1.79,.012),[m*(long||bob?.165:.172),low+(long||bob?-.03:.03),-.005],[m*.032,0,0],.082,.05);}
  // 뒷머리
  const back=long?[1.12,9]:bob?[1.44,9]:shaved||slick?[1.52,6]:[1.475,8];if(!hawk)for(let i=0;i<back[1];i++){const u=i/(back[1]-1)*2-1,a=Math.PI+u*1.35,p=skull(a,1.60,.02),flare=long?.055:bob?.03:.045,y=back[0]+Math.abs(jit(i))*.05+(long?Math.abs(u)*.08:0);add(skull(a,1.79,.014),[p[0]+Math.sin(a)*flare,y,p[2]+Math.cos(a)*flare],[Math.sin(a)*.035,.01,Math.cos(a)*.035],long?.1:.088,.055);if(spiky||cut.includes('messy'))add(skull(a+.15,1.75,.016),[p[0]*1.05+Math.sin(a)*.075,1.63+jit(i+3)*.05,p[2]+Math.cos(a)*.075],[0,.03,0],.07,.05);}
  if(tail){s.blob('head',0,1.755,-.185,.075,.06,.06,0x161827);l.blob('head',0,1.755,-.185,.082,.018,.066,tip,{flat:true});for(let i=0;i<5;i++){const u=(i-2)/2;add([u*.02,1.76,-.19],[u*.09,1.24+Math.abs(u)*.09,-.27-Math.abs(jit(i))*.05],[u*.03,.06,-.1],.085,.07);}}
  if(twin)for(const m of[-1,1]){s.blob('head',m*.15,1.77,-.05,.06,.07,.07,0x161827);l.blob('head',m*.153,1.77,-.05,.02,.076,.076,tip,{flat:true});for(let i=0;i<4;i++){const u=(i-1.5)/1.5;add([m*.16,1.77,-.05],[m*(.25+Math.abs(u)*.03),1.3+Math.abs(u)*.08,-.05+u*.075],[m*.1,.07,u*.03],.09,.07);}}
  if(bun)for(const m of[-1,1]){s.blob('head',m*.105,1.865,-.05,.11,.105,.11,hair,{power:2.4,n:3});l.blob('head',m*.1,1.828,-.048,.075,.014,.075,tip,{flat:true});}
}

// 등신을 만화처럼: 작은 머리, 긴 다리, 좁은 허리. 어깨 y 1.34, 팔꿈치 1.10, 손목 .85, 엉덩이 .87, 무릎 .47, 발목 .13은 뼈의 자리와 같다.
function sew(index,spec,face,{helmet,armor,greaves}){
  const s=new Cloth(index),l=new Cloth(index),girl=face>=10,{cloth,trim,legs,a,b}=spec,mech=k=>!!spec.mech?.includes(k),lit=(...v)=>{const o=typeof v.at(-1)==='object'?v.pop():{};return l.blob(...v,{...o,flat:true});};
  const shade=dim(cloth,.7),dark=dim(legs,.68),shirt=spec.shirt??INK,skin=HEADS[face].skin,pale=trim===PALE||trim===0xfdeef6;

  // ---------- 다리: 무릎 위는 넉넉하고 발목에서 조이는 바지, 큼직한 운동화 ----------
  for(const [k,m]of SIDES){
    const x=m*.1,leg='leg_'+k,shin='shin_'+k,foot='foot_'+k,w=girl?.93:1;
    s.tube([[.9,.098*w,.112,leg,x],[.78,.106*w,.116,leg,x],[.62,.094*w,.104,leg,x],[.5,.08*w,.09,[leg,shin,.35],x],[.44,.077*w,.086,[leg,shin,.65],x],[.34,.081*w,.094,shin,x,-.008],[.22,.066*w,.078,shin,x,-.004],[.15,.058,.07,shin,x]],(q,i)=>i===6?dark:(q===(m>0?3:7)||q===(m>0?2:8))&&!spec.plates&&i<5?(pale?dark:trim):legs);
    if(spec.plates){s.blob(shin,x,.46,.082,.115,.13,.05,STEEL,{power:4});s.blob(shin,x,.3,.075,.1,.2,.045,GREY,{power:5});lit(shin,x,.31,.1,.018,.13,.01,a);}
    else{s.blob(leg,m*.2,.66,-.005,.05,.15,.14,dark,{power:6});lit(leg,m*.226,.7,-.005,.01,.02,.1,b);}
    if(!greaves){s.tube([[.225,.075,.09,shin,x],[.15,.08,.098,foot,x,.005],[.1,.082,.11,foot,x,.02]],INK);s.blob(foot,x,.088,.052,.155,.12,.31,spec.warm?trim:pale?PALE:GREY,{power:4});s.blob(foot,x,.085,.17,.15,.085,.09,spec.warm?0xe88ab4:INK,{power:4});s.blob(foot,x,.022,.048,.168,.044,.335,PALE,{power:7});lit(foot,x,.047,.048,.171,.012,.338,a);lit(foot,x+m*.079,.1,.06,.006,.022,.11,b,{rx:.3});}
  }

  // ---------- 몸통 ----------
  const hip=girl?.185:.178,waist=girl?.128:.152,chest=girl?.172:.196,top=girl?.178:.21;
  s.tube([[1.45,.058,.062,'head',0,-.012],[1.37,.062,.066,'torso',0,-.012]],skin,{cap:false});
  s.tube([[1.4,.07,.074,'torso',0,-.01],[1.345,.13,.09,'torso'],[1.27,top*.94,.115,'torso'],[1.14,chest*.96,girl?.128:.122,'torso',0,girl?.01:0],[1.0,waist,.098,'torso'],[.9,hip*.95,.112,'root'],[.83,hip,.12,'root']],(q,i)=>i>=4?dark:shirt,{sides:12});
  s.tube([[.905,hip+.012,.126,'root'],[.862,hip+.014,.128,'root']],INK,{sides:12,cap:false});lit('root',0,.884,.128,.05,.03,.012,b);s.blob('root',-.13,.86,.09,.08,.09,.06,GREY,{ry:-.7});
  const long=spec.coat,Z=q=>q===0||q===13;
  if(!armor){
    // 짧은 재킷: 앞이 열려 있고 밑단이 허리에서 살짝 뜬다. 긴 코트는 허벅지까지 내려오고 다리를 따라 움직인다.
    const J=.02,open=long?.075:.07,part={sides:14,from:open,to:1-open,both:true},stripe=spec.stripes?(q,i)=>i===2?(pale?PALE:0xfff6c8):q%13===0?trim:cloth:(q,i)=>i===0?shade:Z(q)?trim:i===3&&!long?trim:cloth;
    s.tube([[1.395,.1,.098,'torso',0,-.012],[1.335,top*.86,.122,'torso',0,-.004],[1.25,top+J,.14,'torso'],[1.12,chest+J+.006,girl?.152:.146,'torso'],[1.0,waist+.046,.134,'torso'],[.965,waist+.038,.128,'torso']],stripe,part);
    if(long){for(const [k,m]of SIDES){const leg='leg_'+k,q=m>0?{from:open,to:.5}:{from:.5,to:1-open};s.tube([[.97,waist+.036,.127,'torso'],[.86,hip+.05,.155,['torso',leg,.35]],[.68,hip+.085,.19,['torso',leg,.8]],[.5,hip+.115,.215,leg],[.44,hip+.12,.22,leg]],(c,i)=>i===3?trim:cloth,{sides:7,both:true,...q});l.tube([[.447,hip+.124,.224,leg],[.436,hip+.125,.225,leg]],a,{sides:7,flat:true,...q});}s.tube([[1.0,waist+.05,.137,'torso'],[.965,waist+.044,.132,'torso']],INK,part);}
    else l.tube([[.986,waist+.045,.133,'torso'],[.976,waist+.044,.132,'torso']],a,{...part,both:false,flat:true});
    for(const m of[-1,1]){const x=m*(chest*.52);s.blob('torso',x,1.16,.139,.07,.065,.018,trim,{ry:m*.35});lit('torso',x,1.185,.151,.05,.008,.006,m<0?a:b,{ry:m*.35});}
    // 높이 세운 목깃: 뒤통수를 감싸며 벌어진다
    const h=spec.collar===2?.17:spec.collar?.125:.06;s.tube([[1.375+h,.175+h*.14,.16+h*.1,'torso',0,-.03],[1.385,.115,.108,'torso',0,-.014],[1.34,top*.8,.118,'torso',0,-.006]],(q,i)=>i?shade:q===0||q===11?trim:cloth,{sides:12,from:.12,to:.88,both:true});l.tube([[1.383+h,.177+h*.14,.162+h*.1,'torso',0,-.03],[1.37+h,.176+h*.14,.161+h*.1,'torso',0,-.03]],a,{sides:12,from:.12,to:.88,flat:true,both:true});
    if(spec.hood){s.blob('torso',0,1.36,-.16,.27,.17,.15,shade,{power:3,n:3});s.blob('torso',0,1.42,-.155,.22,.05,.11,cloth,{power:3});}
    if(spec.straps){for(const m of[-1,1])s.blob('torso',m*.09,1.2,.135,.035,.3,.03,INK,{rz:m*.12,rx:-.08});s.blob('torso',0,1.17,.142,.2,.03,.02,INK);lit('torso',0,1.17,.156,.035,.035,.008,b);}
  }

  // ---------- 팔: 어깨가 둥글고 소매가 넉넉하다 ----------
  const X=girl?.235:.27;
  for(const [k,m]of SIDES){
    const x=m*X,arm='arm_'+k,fore='forearm_'+k,hand='hand_'+k,p=spec.puff?1.25:spec.vest?.82:.94,g=girl?.84:.96,o=m*.02;
    if(mech(k)){ // 기계 팔: 매끈한 껍데기와 드러난 관절, 이음새마다 빛
      s.tube([[1.375,.03,.035,arm,x-m*.01],[1.35,.07,.075,arm,x],[1.28,.082,.088,arm,x],[1.17,.06,.066,arm,x+o*.3]],(q,i)=>q%5===2?GREY:STEEL);s.tube([[1.17,.046,.05,arm,x+o*.3],[1.06,.044,.048,fore,x+o*.5]],INK);l.tube([[1.142,.05,.054,arm,x+o*.4],[1.128,.05,.054,arm,x+o*.4]],a,{flat:true,cap:false});
      s.tube([[1.075,.052,.058,fore,x+o*.5],[1.03,.068,.076,fore,x+o*.6],[.93,.056,.062,fore,x+o],[.875,.044,.05,fore,x+o]],(q,i)=>i===1&&q%5!==2?STEEL:GREY);lit(fore,x+o+m*.06,.99,0,.012,.1,.022,b);l.tube([[.892,.05,.056,fore,x+o],[.88,.049,.055,fore,x+o]],a,{flat:true,cap:false});
    }else{
      const c=spec.vest?shirt:cloth;s.tube([[1.375,.03,.035,arm,x-m*.015],[1.35,.07*g,.076*g,arm,x],[1.27,.076*p*g,.084*p*g,arm,x],[1.16,.066*p*g,.072*p*g,arm,x+o*.3],[1.11,.056*g,.062*g,[arm,fore,.5],x+o*.5],[1.04,.066*p*g,.072*p*g,fore,x+o*.6],[.94,.064*p*g,.07*p*g,fore,x+o],[.9,.05,.056,fore,x+o],[.872,.052,.058,fore,x+o]],(q,i)=>i>=7?trim:spec.stripes&&i===2?(pale?PALE:0xfff6c8):i===4?shade:c);
      l.tube([[.957,.064*p*g+.003,.07*p*g+.003,fore,x+o],[.944,.064*p*g+.003,.07*p*g+.003,fore,x+o]],a,{flat:true,cap:false});if(spec.puff)l.tube([[1.277,.077*p*g+.002,.085*p*g+.002,arm,x],[1.265,.077*p*g+.002,.085*p*g+.002,arm,x]],b,{flat:true,cap:false});
      if(k==='L'){s.blob(fore,x+o,.965,.062,.075,.07,.03,INK);lit(fore,x+o,.965,.079,.055,.045,.006,b);}
    }
    // 손가락이 드러나는 장갑
    s.blob(hand,x+o,.825,.006,.074,.085,.092,mech(k)?STEEL:INK,{power:4});s.blob(hand,x+o,.775,.012,.062,.055,.08,mech(k)?GREY:skin,{power:4});s.blob(hand,x+o-m*.04,.81,.034,.03,.065,.034,mech(k)?GREY:skin,{rz:m*.25});
    if(!armor&&spec.pads){s.blob(arm,x+m*.012,1.345,0,.17,.075,.19,pale?PALE:trim,{power:3.4,rz:-m*.3});lit(arm,x+m*.05,1.315,0,.1,.012,.194,a,{rz:-m*.3});}
  }

  // ---------- 등 ----------
  const y=spec.hood?1.13:1.17;let z=-.153;
  if(armor)z=-.185;else if(spec.pack==='box'){s.blob('torso',0,1.16,z-.075,.33,.38,.17,cloth,{power:7,n:3});for(const q of[1.32,1.0])s.blob('torso',0,q,z-.075,.336,.028,.176,INK,{power:9});for(const m of[-1,1])lit('torso',m*.168,1.16,z-.07,.008,.2,.04,b);z-=.164;}
  else if(spec.pack!=='none'&&spec.pack!=='low'){s.blob('torso',0,1.17,z-.02,.25,.3,.07,GREY,{power:5,n:3});for(const m of[-1,1]){
      if(spec.pack==='tanks'){s.tube([[1.33,.03,.03,'torso',m*.15,z-.02],[1.3,.044,.044,'torso',m*.15,z-.02],[1.06,.044,.044,'torso',m*.15,z-.02],[1.03,.03,.03,'torso',m*.15,z-.02]],STEEL,{sides:8});for(const q of[1.1,1.24])l.tube([[q,.047,.047,'torso',m*.15,z-.02],[q-.02,.047,.047,'torso',m*.15,z-.02]],b,{flat:true,cap:false,sides:8});}
      if(spec.pack==='fins'){s.blob('torso',m*.2,1.26,z-.03,.2,.07,.03,PALE,{rz:m*.6});lit('torso',m*.205,1.222,z-.03,.19,.012,.032,a,{rz:m*.6});s.blob('torso',m*.17,1.1,z-.03,.14,.055,.028,trim,{rz:m*.35});}}
    z-=.058;}
  const size=.098,curve=spec.pack==='none'||spec.pack==='low'?x=>z-.004+x*x*1.1:()=>z-.004;for(const [t,...points]of SIGNS[spec.sign])l.stroke('torso',points.map(([u,v])=>[-u*size,y+v*size]),.021,t?b:a,curve);
  if(spec.pack==='low'&&!armor){s.blob('torso',0,.985,-.155,.22,.075,.07,GREY);for(const x of[-.06,0,.06])lit('torso',x,.985,-.192,.036,.024,.008,x?b:a);}
  if(spec.cable)for(const m of[-1,1])s.tube([[1.45,.012,.012,'torso',m*.05,-.16],[1.36,.012,.012,'torso',m*.09,-.2],[1.2,.012,.012,'torso',m*.13,-.19],[1.03,.012,.012,'torso',m*.1,-.16]],m<0?a:b,{sides:5});
  if(spec.antenna){s.blob('torso',.13,1.26,-.16,.04,.16,.04,GREY);s.tube([[1.62,.004,.004,'torso',.15,-.19],[1.3,.007,.007,'torso',.13,-.17]],STEEL,{sides:5});lit('torso',.15,1.63,-.19,.018,.018,.018,a);}

  // ---------- 머리 ----------
  if(!helmet){
    comb(s,l,face);
    const cups=(r,glow)=>{for(const m of[-1,1]){s.blob('head',m*.178,1.62,-.01,.045,r*2,r*2,INK,{power:3,n:3});lit('head',m*.202,1.62,-.01,.008,r,r,glow,{rx:.78});}const p=[...Array(9)].map((_,i)=>{const t=(i/8-.5)*2.9;return [Math.sin(t)*.192,1.655+Math.cos(t)*.225];});for(let i=0;i<8;i++){const [x0,y0]=p[i],[x1,y1]=p[i+1];s.blob('head',(x0+x1)/2,(y0+y1)/2,-.01,Math.hypot(x1-x0,y1-y0)+.012,.022,.045,INK,{rz:Math.atan2(y1-y0,x1-x0),power:9});}};
    if(spec.head==='band'){s.tube([[1.75,.174,.172,'head',0,-.006],[1.715,.178,.178,'head',0,-.006]],INK,{sides:16,cap:false,both:true});l.tube([[1.741,.178,.177,'head',0,-.006],[1.724,.18,.18,'head',0,-.006]],a,{sides:8,from:-.2,to:.2,flat:true,cap:false});}
    if(spec.head==='headset'){cups(.05,a);s.blob('head',-.15,1.535,.09,.012,.012,.13,INK,{ry:.35});lit('head',-.115,1.53,.155,.022,.018,.022,b);}
    if(spec.head==='phones')cups(.068,a);
    if(spec.head==='cat'){cups(.055,b);for(const m of[-1,1]){s.lock([m*.1,1.86,-.01],[m*.15,1.985,-.01],[m*.012,0,0],.11,.05,trim,trim,3);l.lock([m*.104,1.872,.014],[m*.142,1.955,.006],[m*.008,0,0],.06,.03,a,a,3);}}
    if(spec.head==='goggles'){s.tube([[1.775,.178,.17,'head',0,-.004],[1.74,.182,.176,'head',0,-.004]],trim,{sides:14,cap:false,both:true});for(const m of[-1,1]){s.blob('head',m*.065,1.758,.17,.1,.075,.04,STEEL,{power:3,n:3});lit('head',m*.065,1.758,.189,.07,.045,.01,m<0?a:b);}}
    if(spec.head==='eye'){s.blob('head',-.168,1.62,.03,.03,.06,.11,GREY);lit('head',-.184,1.625,.03,.006,.014,.08,a);lit('head',-.184,1.603,.02,.006,.01,.05,b);}
    if(spec.head==='scouter'){s.blob('head',.172,1.625,.03,.035,.08,.1,GREY);lit('head',.191,1.625,.02,.006,.04,.05,b);s.blob('head',.168,1.63,.11,.012,.018,.1,INK);for(const [x,y,w,h]of[[.072,1.642,.1,.006],[.072,1.566,.1,.006],[.024,1.604,.006,.08]])lit('head',x,y,.178,w,h,.004,a,{ry:.3});}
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
