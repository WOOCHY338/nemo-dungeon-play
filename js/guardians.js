// guardians.js — 직접 지은 기계 짐승(수호 호랑이, 기계상어, 이무기)과, 다른 몬스터에 입히는 코리아 아일랜드의 꾸밈(갓, 탈, 뿔, 등불).
// 몸은 뼈마다 딱딱하게 붙은 덩이 하나라서 한 번에 그린다. 앞은 +z, 왼쪽은 +x다.
import * as T from '../lib/three.module.js';
import { Kit,Paint,NEON } from './rides.js';
import { softBox } from './toon-shape.js';
const PI=Math.PI,sin=Math.sin,INK=0x1b1d2e,GOLD=0xffc64a,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),wave=(k,o=0)=>sin((k+o)*PI*2);
class Rig extends Kit{
  constructor(){super();this.list=[{name:'root',at:[0,0,0],up:-1}];this.now=0;this.b=[];}
  bone(name,up,x,y,z){this.list.push({name,at:[x,y,z],up:this.list.findIndex(b=>b.name===up)});this.now=this.list.length-1;return this;}
  on(name){this.now=this.list.findIndex(b=>b.name===name);return this;}
  geo(g,c,o={}){super.geo(g,c,o);while(this.b.length<this.p.length/3)this.b.push(this.now);return this;}
  lump(x,y,z,w,h,d,c,o={}){return this.geo(softBox(w,h,d,o.power??4,o.seg??4),c,{x,y,z,...o});}
  make(){
    const n=this.b.length,g=this.build(),s=new Uint8Array(n*4),w=new Uint8Array(n*4);this.b.forEach((b,i)=>{s[i*4]=b;w[i*4]=255;});g.setAttribute('skinIndex',new T.BufferAttribute(s,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4,true));return {geometry:g,list:this.list};
  }
}
const SKINS={
  beom:{main:0xf5922a,stripe:INK,belly:0xf8ecd2,neon:0x2ff0e0,eye:0xff2a3c,joint:0x3a3f62},friend:{main:0xf5922a,stripe:INK,belly:0xf8ecd2,neon:0x2ff0e0,eye:0xffd84a,joint:0x3a3f62},
  whitetiger:{main:0xf2f6ff,stripe:0x2c3a5e,belly:0xffffff,neon:0x5cd8ff,eye:0x48c8ff,joint:0x6a7898}};
function tiger(look){
  const c=SKINS[look],r=new Rig();r.bone('spine','root',0,1.3,-.1);
  r.lump(0,1.36,.52,1.12,1.02,1.3,c.main).lump(0,1.3,-.72,1,.94,1.2,c.main).lump(0,1.32,-.1,.94,.84,1.1,c.joint).lump(0,1.02,.2,.72,.5,1.9,c.belly);
  // 등에서 옆으로 내려오는 줄무늬와 그 사이의 빛
  for(const [z,w,h]of[[.96,1.1,.8],[.62,1.16,.9],[.26,1.1,.84],[-.42,1,.8],[-.76,1.04,.84],[-1.1,.94,.72]]){r.lump(0,1.5,z,w,h,.13,c.stripe,{power:5,seg:3});r.box(0,1.5+h/2-.005,z,w*.3,.03,.05,c.neon,{g:NEON});for(const s of[-1,1])r.box(s*(w/2-.015),1.52,z,.03,h*.34,.05,c.neon,{g:NEON});}
  // 목걸이와 노리개
  r.bone('head','spine',0,1.72,1.02);r.tube(0,1.66,1.1,.44,.2,0xd8342e,{sides:16,rx:1.1}).tube(0,1.67,1.1,.455,.05,GOLD,{sides:16,rx:1.1}).lump(0,1.24,1.42,.24,.24,.16,GOLD,{power:2.5}).box(0,1.02,1.44,.05,.3,.05,0xd8342e).box(0,.84,1.44,.1,.16,.08,0x2f8f6a);
  r.lump(0,1.98,1.4,1.06,.94,.9,c.main,{power:3.2}).lump(0,1.78,1.86,.58,.4,.44,c.belly,{power:3}).lump(0,1.93,2.08,.2,.13,.1,0x2a1a22,{power:2.6});
  for(const s of[-1,1]){r.lump(s*.5,1.78,1.34,.26,.5,.5,c.belly,{power:2.6}).lump(s*.36,2.46,1.28,.3,.34,.16,c.main,{power:2.4}).lump(s*.36,2.45,1.35,.16,.2,.08,0xff8fa8,{power:2.4});
    r.lump(s*.25,2.06,1.82,.28,.17,.12,INK,{rz:s*.28,power:3}).box(s*.25,2.06,1.885,.2,.085,.03,c.eye,{g:NEON,rz:s*.28}).box(s*.43,2.2,1.72,.2,.05,.1,c.stripe,{rz:s*.5}).box(s*.5,2.0,1.62,.05,.05,.3,c.stripe).box(s*.5,1.9,1.6,.05,.05,.26,c.stripe);
    for(const q of[0,1])r.box(s*.42,1.78-q*.08,1.94,.44,.014,.014,0xffffff,{rz:s*(.1-q*.2),ry:s*.4});}
  // 이마의 임금 왕(王)
  for(const [y,w]of[[2.36,.3],[2.27,.24],[2.18,.3]])r.box(0,y,1.79-(y-2.18)*.5,w,.045,.05,c.neon,{g:NEON});r.box(0,2.27,1.75,.05,.2,.05,c.neon,{g:NEON});
  r.bone('jaw','head',0,1.66,1.6).lump(0,1.6,1.82,.46,.14,.42,c.belly,{power:3});for(const s of[-1,1])r.box(s*.14,1.7,2.0,.05,.12,.05,0xffffff);
  for(const [n,x,z]of[['fl',.44,.78],['fr',-.44,.78],['bl',.42,-.86],['br',-.42,-.86]]){const back=n[0]==='b',s=Math.sign(x);
    r.bone(n+'1','spine',x,1.24,z).lump(x+s*.08,1.02,z,.46,back?.9:.8,back?.7:.56,c.main,{power:3.4}).box(x+s*.315,1.16,z,.03,.08,.34,c.stripe).box(x+s*.315,.98,z,.03,.08,.3,c.stripe).geo(new T.TorusGeometry(.13,.03,6,16),c.neon,{x:x+s*.3,y:.72,z,ry:PI/2,g:NEON});
    r.bone(n+'2',n+'1',x,.66,z+(back?-.1:0)).lump(x+s*.04,.42,z+(back?-.06:0),.3,.66,.32,c.joint,{power:4}).lump(x+s*.04,.36,z+(back?-.06:0),.33,.3,.35,c.main,{power:4}).lump(x+s*.04,.13,z+.08,.44,.26,.6,c.main,{power:3}).box(x+s*.04,.27,z+.1,.3,.04,.2,c.stripe);for(const q of[-1,0,1])r.box(x+s*.04+q*.12,.06,z+.39,.05,.07,.08,0xffffff);}
  let y=1.56,z=-1.24;for(let i=0;i<5;i++){r.bone('tail'+i,i?'tail'+(i-1):'spine',0,y,z);const ny=y+[.02,.14,.24,.28,.2][i],nz=z-[.36,.34,.24,.1,-.06][i],a=Math.atan2(ny-y,z-nz);r.lump(0,(y+ny)/2,(z+nz)/2,.2-i*.01,.2-i*.01,.46,i%2?c.stripe:c.main,{rx:a,power:3});y=ny;z=nz;}r.lump(0,y+.04,z+.02,.17,.24,.17,c.neon,{g:NEON,power:2.6});return r.make();
}
function shark(){
  const r=new Rig(),A=0x3f6ea8,B=0xe8eef8,N=0x36f0ff;r.bone('body','root',0,.75,0);r.lump(0,.78,.3,.96,.92,2.1,A,{power:2.6,seg:5}).lump(0,.6,.42,.8,.62,1.9,B,{power:2.6}).lump(0,.92,1.2,.62,.42,.9,A,{power:2.4});
  r.geo(new T.ConeGeometry(.34,.95,4),A,{y:1.5,z:-.05,rx:-.5,sx:.3}).geo(new T.ConeGeometry(.1,.5,4),N,{y:1.52,z:-.02,rx:-.5,sx:1.2,g:NEON});
  for(const s of[-1,1]){r.geo(new T.ConeGeometry(.28,1.1,4),A,{x:s*.78,y:.58,z:.35,rz:-s*1.9,ry:s*.5,sz:.3}).lump(s*.4,.94,1.05,.1,.16,.2,0x10182c).box(s*.455,.95,1.06,.03,.07,.15,0xff2c40,{g:NEON}).box(s*.475,.8,.2,.03,.05,1,N,{g:NEON});for(let i=0;i<3;i++)r.box(s*.47,.7,.78-i*.13,.04,.26,.04,INK);}
  r.bone('jaw','body',0,.55,.9).lump(0,.5,1.24,.56,.2,.66,B,{power:3});for(let i=-2;i<=2;i++)r.geo(new T.ConeGeometry(.05,.14,4),0xffffff,{x:i*.1,y:.65,z:1.5-Math.abs(i)*.05}).geo(new T.ConeGeometry(.05,.14,4),0xffffff,{x:i*.1+.05,y:.74,z:1.52-Math.abs(i)*.05,rx:PI});
  r.bone('tail','body',0,.78,-.7).lump(0,.78,-1.05,.5,.52,.9,A,{power:2.6}).box(0,.78,-1.05,.52,.04,.5,N,{g:NEON});r.bone('fin','tail',0,.8,-1.4).geo(new T.ConeGeometry(.3,1.1,4),A,{y:1.2,z:-1.7,rx:-.6,sx:.25}).geo(new T.ConeGeometry(.24,.8,4),A,{y:.45,z:-1.66,rx:PI+.7,sx:.25}).tube(0,.8,-1.5,.2,.24,0x59608c,{rx:PI/2,sides:12}).tube(0,.8,-1.63,.14,.04,N,{rx:PI/2,sides:12,g:NEON});return r.make();
}
const LINKS=17;
const DA=0x1f8f78,DB=0xf2e2a8,DN=0x58ffd0,DR=0xd83a34;
function dragonHead(r){
  r.lump(0,.1,.3,1.3,.96,1.5,DA,{power:3}).lump(0,-.02,1.2,.86,.6,1.2,DA,{power:3}).lump(0,-.06,1.3,.7,.4,1.2,DB,{power:3}).lump(0,.24,1.72,.56,.2,.3,DA,{power:2.4});
  for(const s of[-1,1]){r.lump(s*.42,.42,.78,.34,.28,.3,INK,{power:2.6}).lump(s*.46,.44,.88,.2,.18,.18,0xff3040,{g:NEON,power:2.4}).tube(s*.38,1,-.1,.08,1.1,DB,{rx:-.7,rz:-s*.25,top:.05,sides:7}).tube(s*.5,1.32,-.55,.05,.5,DB,{rx:.5,rz:-s*.5,top:.02,sides:6}).tube(s*.62,-.02,1.4,.03,1.5,GOLD,{rx:1.2,rz:-s*.7,sides:5}).lump(s*.62,.1,-.1,.18,.7,.9,DR,{power:2.6,ry:s*.3});for(let i=0;i<3;i++)r.geo(new T.ConeGeometry(.06,.18,4),0xffffff,{x:s*(.3-i*.05),y:-.3,z:1.1+i*.24,rx:PI});}return r;
}
const dragonJaw=r=>r.lump(0,-.4,1.1,.66,.2,1.1,DB,{power:3}).lump(0,-.56,.9,.2,.4,.3,DR,{power:2.4});
const dragonLink=(r,w,c)=>r.lump(0,0,0,w,w*.98,1.12,c,{power:3,seg:3}).lump(0,-w*.16,0,w*.8,w*.74,1.13,DB,{power:3.4,seg:3}).geo(new T.ConeGeometry(.16,.5,4),DR,{y:w*.62,z:0,rx:-.4,sx:.4}).box(w*.49,.06,0,.04,.07,.5,DN,{g:NEON}).box(-w*.49,.06,0,.04,.07,.5,DN,{g:NEON});
function dragon(){
  const r=new Rig();dragonHead(r.bone('head','root',0,0,0));dragonJaw(r.bone('jaw','head',0,-.3,.5));
  for(let i=0;i<LINKS;i++)dragonLink(r.bone('link'+i,'root',0,0,0),1.06*(1-i/LINKS*.62),i%2?0x1a7c68:DA);
  r.geo(new T.ConeGeometry(.4,1.2,4),DR,{z:-.9,rx:-PI/2,sx:.3});return r.make();
}
// 범 타워를 감고 도는 용의 머리와 몸 마디(beom-view.js)
export const dragonParts=()=>{const h=new Rig(),l=new Rig();dragonJaw(dragonHead(h));dragonLink(l,1.06,DA);return {head:h.build(),link:l.build()};};
export const guardPaint=gfx=>paintsOf(gfx)[0];
// 자세. b(이름)은 그 뼈이고 회전은 제자리에서 잰다.
const POSE={
  tiger(b,clip,k){
    const legs=(f,a,knee)=>{for(const [n,o]of f){const s=wave(k,o);b(n+'1').rotation.x=-s*a;b(n+'2').rotation.x=Math.max(0,wave(k,o+.25))*knee;}},root=b('root'),sp=b('spine'),hd=b('head'),breathe=wave(k)*.02;
    for(let i=0;i<5;i++)b('tail'+i).rotation.set(.08*wave(k,-i*.1),.22*wave(k*(clip==='idle'?1:2),-i*.12),0);b('jaw').rotation.x=.06;
    if(clip==='walk'){legs([['fl',0],['br',.06],['fr',.5],['bl',.56]],.5,.7);root.position.y=Math.abs(wave(k*2))*.03;sp.rotation.z=wave(k)*.04;hd.rotation.set(wave(k*2)*.04,wave(k)*.08,0);}
    else if(clip==='run'){legs([['fl',0],['fr',.1],['bl',.5],['br',.6]],.95,1.1);root.position.y=.1+wave(k)*.16;sp.rotation.x=wave(k,.2)*.16;hd.rotation.x=-wave(k,.2)*.16;}
    else if(clip==='attack'){const up=clamp(k/.5),hit=clamp((k-.58)/.14),r=up*(1-hit);sp.rotation.x=-.5*r+.12*hit*(1-clamp((k-.8)/.2));root.position.y=-.12*r;hd.rotation.x=.3*r;b('jaw').rotation.x=.15+.55*(r+hit*.6);for(const n of['fl','fr']){b(n+'1').rotation.x=-1.5*r+.5*hit;b(n+'2').rotation.x=.9*r;}for(const n of['bl','br']){b(n+'1').rotation.x=.45*r;b(n+'2').rotation.x=.3*r;}}
    else if(clip==='jump'){sp.rotation.x=-.2;for(const n of['fl','fr'])b(n+'1').rotation.x=-.9;for(const n of['bl','br'])b(n+'1').rotation.x=.9;root.position.y=.1;b('jaw').rotation.x=.4;}
    else if(clip==='hit'){const s=sin(k*PI);sp.rotation.set(-.12*s,0,.1*s);hd.rotation.set(-.2*s,.3*s,0);b('jaw').rotation.x=.4*s;}
    else if(clip==='death'){const e=k*k*(3-2*k);root.position.y=-.72*e;hd.rotation.set(.5*e,.1*e,0);for(const n of['fl','fr']){b(n+'1').rotation.x=-1.35*e;b(n+'2').rotation.x=.1*e;}for(const n of['bl','br']){b(n+'1').rotation.x=-1*e;b(n+'2').rotation.x=1.6*e;}}
    else{hd.rotation.set(breathe*2,wave(k,.2)*.1,0);root.position.y=breathe*.5-.02;}
  },
  shark(b,clip,k,t){const w=clip==='attack'?2.2:clip==='walk'?1.4:1,s=sin(t*5*w);b('root').rotation.set(clip==='death'?0:sin(t*1.7)*.06,-s*.09,clip==='death'?PI*clamp(k*1.4):s*.05);b('tail').rotation.y=s*.34;b('fin').rotation.y=sin(t*5*w-.9)*.5;b('jaw').rotation.x=clip==='attack'?.55*sin(clamp(k/.6)*PI):.08+.05*sin(t*2);b('root').position.y=clip==='death'?-.8*k:0;},
  // 머리는 물 위로 높이 들고 몸은 물결처럼 솟았다 잠긴다
  dragon(b,clip,k,t){
    const dead=clip==='death'?k:0,lunge=clip==='attack'?sin(clamp(k/.62)*PI/2)*(1-clamp((k-.7)/.3)):0,at=s=>{const neck=Math.exp(-s*.42),y=neck*(4.1-lunge*1.2)+(1-neck)*(1.15*sin(s*.95-t*2.1)-.1);return [sin(s*.62-t*1.6)*(.2+s*.1),y-dead*4,2.3+lunge*2.2-s*.92+neck*.3];};
    const set=(o,p,q)=>{o.position.set(...p);const dx=p[0]-q[0],dy=p[1]-q[1],dz=p[2]-q[2];o.rotation.set(-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,'YXZ');};
    for(let i=0;i<LINKS;i++)set(b('link'+i),at(.9+i*.86),at(1.35+i*.86));const p=at(0);p[2]+=.55;const h=b('head');h.position.set(...p);h.rotation.set(.16+lunge*.25+sin(t*1.3)*.08,sin(t*.8)*.22,sin(t*1.1)*.06,'YXZ');b('jaw').rotation.x=clip==='attack'?.6:.12+.08*sin(t*2);
  }};
const BUILD={beom:[()=>tiger('beom'),'tiger',2.66,1.5],friend:[()=>tiger('friend'),'tiger',2.66,1.5],whitetiger:[()=>tiger('whitetiger'),'tiger',2.66,1.5],shark:[shark,'shark',1.9,2.2],dragon:[dragon,'dragon',5.6,4]};
const made=new Map(),uniforms={uScan:{value:1e6},uBrake:{value:1},uHot:{value:1}};
export const GUARDIANS=Object.keys(BUILD);
let paints=null;
const paintsOf=gfx=>paints??=[new Paint(gfx,uniforms,'guard',undefined,true),new Paint(gfx,uniforms,'guard',undefined,true)];
// 모델 라이브러리의 배우와 같은 방법으로 쓴다. even은 가로세로를 같이 줄이라는 뜻이다.
export function guardian(library,look,material=null){
  const [make,pose,height,wide]=BUILD[look];if(!made.has(look))made.set(look,make());const {geometry,list}=made.get(look),root=new T.Group(),bones=list.map(b=>{const o=new T.Bone();o.name=b.name;o.at=b.at;return o;}),by=new Map(bones.map(b=>[b.name,b]));
  list.forEach((b,i)=>{const u=b.up<0?[0,0,0]:list[b.up].at;bones[i].position.set(b.at[0]-u[0],b.at[1]-u[1],b.at[2]-u[2]);if(b.up>=0)bones[b.up].add(bones[i]);});const home=bones.map(b=>b.position.clone());
  const pair=paintsOf(library.gfx),mesh=new T.SkinnedMesh(geometry,material??pair[0].basic),skeleton=new T.Skeleton(bones,list.map(b=>new T.Matrix4().makeTranslation(-b.at[0],-b.at[1],-b.at[2])));root.add(bones[0],mesh);mesh.bind(skeleton,new T.Matrix4());mesh.frustumCulled=false;mesh.receiveShadow=!material;
  const get=n=>by.get(n),actor={root,meshes:[mesh],entry:{bounds:{min:[-wide/2,0,-wide/2],max:[wide/2,height,wide/2]}},clip:'idle',even:true,pose,bones:by,
    sample(clip,k){bones.forEach((b,i)=>{b.position.copy(home[i]);b.rotation.set(0,0,0);});POSE[pose](get,clip,k,performance.now()/1000);actor.clip=clip;},
    glide(clip,k){actor.sample(clip,k);},
    updateMaterial(brightness=1,hit=false){if(material)return;const p=pair[hit?1:0],high=library.high;mesh.material=high?p.high:p.basic;for(const m of[p.basic,p.high])m.color.setHex(0xffffff);if(typeof brightness==='number')p.basic.color.multiplyScalar(brightness);else p.basic.color.multiply(brightness);if(hit)for(const m of[p.basic,p.high])m.color.multiplyScalar(1.7).addScalar(.1);},
    dispose(){root.removeFromParent();skeleton.dispose();}};
  actor.sample('idle',0);return actor;
}

// ---------- 모델에 입히는 꾸밈 ----------
// tint는 몸에 곱하는 색, parts는 [자리 이름, (k: Kit)=>도형]. 자리는 옛 몸의 좌표(위 +y, 앞 +z)로 적혀 있고, 새 몸의 어디에 얼마만 하게 붙일지는 beasts.bin의 anchors가 정한다.
const lump=(k,x,y,z,w,h,d,c,o={})=>k.geo(softBox(w,h,d,o.power??4,3),c,{x,y,z,...o});
const gat=(k,x,y,z,s=1,c=INK,band=0xd8342e)=>k.tube(x,y,z,.5*s,.04*s,c,{sides:20}).tube(x,y+.17*s,z,.2*s,.32*s,c,{sides:16,top:.17*s}).tube(x,y+.06*s,z,.212*s,.06*s,band,{sides:16}).tube(x,y-.03*s,z,.505*s,.018*s,0x2ff0e0,{sides:20,g:NEON});
const LOOKS={
  net:{tint:0xe8a878,parts:[['torso',k=>{k.tube(0,1.02,-.05,.05,.34,0x6a4a34,{sides:6});lump(k,0,1.34,-.05,.3,.34,.3,0xffb84a,{g:NEON,power:2.6});k.tube(0,1.53,-.05,.13,.05,0xb8302c,{sides:10}).tube(0,1.15,-.05,.11,.05,0xb8302c,{sides:10});for(let i=-2;i<=2;i++)k.box(i*.17,.97,-.05,.02,.02,.72,0xe8dcc0).box(0,.97,i*.15-.05,.74,.02,.02,0xe8dcc0);}]]},
  lantern:{tint:0xff8a66,parts:[['bell',k=>{k.tube(0,1.8,0,.3,.1,INK,{sides:12}).tube(0,1.9,0,.05,.18,GOLD,{sides:8});lump(k,0,1.45,0,.5,.44,.5,0xffc24a,{g:NEON,power:2.4});}],['mouth',k=>{k.box(0,.62,0,.07,.6,.07,0xd8342e).box(0,.3,0,.14,.14,.14,GOLD);}]]},
  turtle:{tint:0x6fb89a,parts:[['torso',k=>{for(let i=0;i<9;i++){const a=i/9*PI*2,r=i%2?.3:.16;k.geo(new T.ConeGeometry(.07,.24,5),0xd0d6e8,{x:Math.cos(a)*r,y:.98+(i%2?0:.07),z:sin(a)*r-.02});}k.tube(0,.62,-.02,.5,.05,GOLD,{sides:16}).tube(0,.66,-.02,.47,.03,0x2ff0e0,{sides:16,g:NEON});}],['head',k=>{for(const s of[-1,1])k.tube(s*.1,.98,.5,.03,.3,GOLD,{rx:-.5,rz:-s*.3,top:.012,sides:6});}]]},
  tide:{tint:0x62c8f0,parts:[['body',k=>k.geo(new T.TorusGeometry(.66,.04,6,24),0x2ff0e0,{y:.72,rx:PI/2,g:NEON})]]},
  mine:{tint:0x7a7f9e,parts:[['body',k=>{k.geo(new T.TorusGeometry(.67,.05,6,24),0xff3040,{y:.72,rx:PI/2,g:NEON}).tube(0,1.42,0,.16,.14,INK,{sides:10}).tube(0,1.52,0,.1,.08,0xff3040,{sides:10,g:NEON});}]]},
  flame:{tint:0x58b8ff,parts:[]},
  dokkaebi:{tint:0x5fb0a8,parts:[['head',k=>{for(const s of[-1,1])k.tube(s*.15,1.98,.02,.07,.36,GOLD,{rz:-s*.3,top:.015,sides:8});lump(k,0,1.86,-.04,.6,.16,.56,0x3a2030);for(const s of[-1,1])k.geo(new T.ConeGeometry(.04,.14,4),0xffffff,{x:s*.1,y:1.44,z:.25});}],['arm_R',k=>{lump(k,-.64,.58,.34,.2,.2,.5,0xb07a3e,{power:3});lump(k,-.64,.58,.74,.34,.34,.5,0xc98a44,{power:3});for(let i=0;i<8;i++){const a=i*PI/4;k.geo(new T.ConeGeometry(.045,.13,4),GOLD,{x:-.64+Math.cos(a)*.19,y:.58+sin(a)*.19,z:.64+(i%2)*.2,rz:a-PI/2,g:NEON});}}],['torso',k=>{k.box(0,.72,0,.78,.3,.44,0xe0a030);for(let i=0;i<5;i++)k.box(-.3+i*.15,.66,.225,.06,.16,.02,INK);}]]},
  bamboo:{tint:0x86b06a,parts:[['torso',k=>{for(const [x,z,h,a]of[[-.14,-.2,.9,.2],[.12,-.1,1.1,-.16],[0,.1,.8,.05],[.2,-.3,.7,-.4]]){k.tube(x,.9+h/2,z,.05,h,0x6cc24e,{rz:a,sides:8});for(let i=1;i<4;i++)k.tube(x-sin(a)*(i/4-.5)*h,.9+h*i/4,z,.058,.03,0xc8f08a,{rz:a,sides:8,g:NEON});k.geo(new T.ConeGeometry(.08,.4,4),0x4ea83e,{x:x-sin(a)*h*.6+.1,y:.9+h,z,rz:-1,sz:.3});}}]]},
  mask:{tint:0xf0e4d8,parts:[['head',k=>{lump(k,0,.86,.44,.62,.72,.12,0xf6e8cc,{power:3});for(const s of[-1,1]){k.box(s*.14,.94,.51,.15,.05,.02,INK,{rz:s*.25}).tube(s*.17,.78,.5,.06,.02,0xff5a5a,{rx:PI/2,sides:12});}k.box(0,.68,.51,.2,.05,.02,0xd8342e).box(0,.84,.52,.07,.16,.05,0xe8d0a8).box(0,1.08,.51,.05,.05,.02,0xd8342e);}],['arm_L',k=>k.box(.44,.5,.1,.1,.7,.06,0xff4a7a)],['arm_R',k=>k.box(-.44,.5,.1,.1,.7,.06,0x3ab0ff)]]},
  moon:{tint:0xffffff,parts:[['torso',k=>{k.geo(new T.TorusGeometry(.34,.05,6,20),0xfff0a0,{y:.72,z:-.42,g:NEON}).tube(0,.72,-.42,.28,.03,0xfff8d0,{rx:PI/2,sides:18,g:NEON});}]]},
  snow:{tint:0xf0f6ff,parts:[['head',k=>{for(const s of[-1,1])k.geo(new T.TorusGeometry(.2,.06,6,14,4.4),GOLD,{x:s*.34,y:1,z:.34,ry:PI/2,rx:s*.1});}]]},
  elder:{tint:0xa8a49c,parts:[['head',k=>{k.tube(0,1.86,0,.42,.08,0x77736c,{sides:16}).tube(0,2,0,.34,.24,0x77736c,{sides:16,top:.28});for(const s of[-1,1])lump(k,s*.14,1.62,.24,.16,.16,.1,0x8a867e,{power:2.4}),k.box(s*.14,1.62,.3,.06,.06,.02,0xffd050,{g:NEON});lump(k,0,1.5,.27,.12,.2,.12,0x8a867e,{power:2.4});}]]},
  whitecub:{tint:0xf4f8ff,parts:[['torso',k=>{for(const z of[.22,0,-.22])lump(k,0,.72,z,.84,.62,.07,0x2c3a5e,{power:5});}],['head',k=>{for(const [y,w]of[[1.24,.2],[1.18,.16],[1.12,.2]])k.box(0,y,.84-(y-1.12)*.5,w,.03,.03,0x5cd8ff,{g:NEON});}]]},
  archer:{tint:0xd8c4b4,parts:[['head',k=>gat(k,0,1.66,0,1)],['torso',k=>{k.box(0,.66,0,.5,.3,.32,0x3a5a9a);k.tube(-.2,1.1,-.24,.09,.6,0x8a3a30,{rz:.3,sides:8});for(const q of[0,1,2])k.box(-.3+q*.05,1.48,-.24,.02,.16,.02,0xffffff);}]]},
  guard:{tint:0xd86a5a,parts:[['head',k=>{gat(k,0,1.84,0,1.05,0x20243a,GOLD);k.tube(.16,2.2,0,.03,.4,0xff4a4a,{rz:-.5,top:.05,sides:6}).tube(0,2.24,0,.05,.12,GOLD,{sides:8});}],['torso',k=>{k.box(0,.7,0,.84,.34,.48,0x26406e).tube(0,.9,0,.4,.1,0x1a1c2c,{sides:12}).box(0,.9,.3,.16,.12,.14,GOLD);}],['arm_R',k=>{k.tube(-.66,.95,.2,.035,2,0x7a4a2e,{sides:7});lump(k,-.66,2.1,.3,.06,.62,.22,0xdfe8ff,{power:3});k.box(-.66,2.1,.42,.03,.5,.02,0x2ff0e0,{g:NEON});}]]},
  haetae:{tint:0x58b0a0,parts:[['head',k=>{k.geo(new T.ConeGeometry(.09,.36,8),GOLD,{y:1.5,z:.6,g:NEON});for(let i=0;i<9;i++){const a=i/8*PI;lump(k,Math.cos(a)*.5,1+sin(a)*.42,.28,.24,.24,.22,GOLD,{power:2.4});}}],['torso',k=>{k.tube(0,.72,.38,.1,.14,GOLD,{sides:10});for(const z of[.1,-.12,-.34])for(const x of[-.2,0,.2])lump(k,x,.98-Math.abs(x)*.2,z,.16,.1,.18,0x3a8c80,{power:2.6});}]]},
  egg:{tint:0xfff4ea,parts:[['root',k=>{lump(k,0,.62,0,.76,1,.7,0xfff8f0,{power:2.3});for(const s of[-1,1])k.tube(s*.14,.72,.34,.045,.02,INK,{rx:PI/2,sides:10});for(const s of[-1,1])k.box(s*.3,.5,.3,.14,.03,.02,0xff8fa8);lump(k,0,1.1,-.02,.5,.16,.46,INK,{power:2.6});}]]},
  storm:{tint:0x9a6aff,parts:[['bell',k=>{k.geo(new T.TorusGeometry(.5,.05,6,24),0xffe04a,{y:1.24,rx:PI/2,g:NEON}).geo(new T.TorusGeometry(.3,.04,6,20),0x58e8ff,{y:1.66,rx:PI/2,g:NEON});}]]},
  ink:{tint:0x7a5ac0,parts:[['head',k=>{k.tube(0,1.36,-.04,.5,.07,0x2a2d48,{sides:18}).tube(0,1.41,-.04,.44,.03,0xff3a8a,{sides:18,g:NEON}).tube(.3,1.52,-.04,.05,.4,0x59608c,{sides:8}).tube(.3,1.74,-.04,.07,.06,0xff3a8a,{sides:8,g:NEON});}]]},
};
const built=new Map();
// 종마다의 몸 모델에 색과 장식을 입힌 배우. 재질은 꾸밈마다 한 벌을 같이 쓴다.
export function dressed(library,model,look){
  const actor=library.actor(model),spec=LOOKS[look];if(!spec)return actor;const key=model+look;
  if(!built.has(look))built.set(look,spec.parts.map(([bone,make])=>{const k=new Kit();make(k);return [bone,k.build()];}));
  const store=library.lookPairs??=new Map();if(!store.has(key))store.set(key,[library.beastPair(),library.beastPair()]);
  const pairs=store.get(key),tint=new T.Color(spec.tint).lerp(new T.Color(0xffffff),.35),glaze=paintsLook(library.gfx);
  const size=actor.root.scale.clone(),at=actor.root.position.clone(),turn=actor.root.quaternion.clone();actor.root.scale.setScalar(1);actor.root.position.set(0,0,0);actor.root.quaternion.identity();actor.sample('idle',0);actor.root.updateMatrixWorld(true);
  const hung=built.get(look).map(([name,g])=>{const pivot=new T.Group(),mesh=new T.Mesh(g,glaze[0].basic),spot=actor.anchors?.[name],bone=spot&&actor.bone(spot.bone)||actor.root;pivot.matrixAutoUpdate=false;pivot.matrix.copy(bone.matrixWorld).invert();if(spot)pivot.matrix.multiply(new T.Matrix4().makeTranslation(...spot.to)).scale(new T.Vector3(spot.s,spot.s,spot.s)).multiply(new T.Matrix4().makeTranslation(...spot.from.map(v=>-v)));pivot.add(mesh);bone.add(pivot);mesh.frustumCulled=false;mesh.receiveShadow=true;return {pivot,mesh};});
  actor.root.scale.copy(size);actor.root.position.copy(at);actor.root.quaternion.copy(turn);
  const plain={update:actor.updateMaterial,drop:actor.dispose};
  actor.updateMaterial=(brightness=1,hit=false)=>{const p=pairs[hit?1:0],q=glaze[hit?1:0],high=library.high;library.tint(p,brightness,hit);p.basic.color.multiply(tint);p.high.color.multiply(tint);for(const m of actor.meshes)m.material=high?p.high:p.basic;
    for(const m of[q.basic,q.high])m.color.setHex(0xffffff);if(typeof brightness==='number')q.basic.color.multiplyScalar(brightness);else q.basic.color.multiply(brightness);if(hit)for(const m of[q.basic,q.high])m.color.multiplyScalar(1.7).addScalar(.1);for(const h of hung)h.mesh.material=high?q.high:q.basic;};
  // 몸은 다시 쓰는 통으로 돌아가므로 장식과 색을 벗긴다
  actor.dispose=()=>{for(const h of hung)h.pivot.removeFromParent();actor.updateMaterial=plain.update;actor.dispose=plain.drop;for(const m of actor.meshes)m.material=(library.high?actor.pair.high:actor.pair.basic);plain.drop();};
  return actor;
}
let glazes=null;const paintsLook=gfx=>glazes??=[new Paint(gfx,uniforms,'look'),new Paint(gfx,uniforms,'look')];
