// people.js — 사람의 몸. tools/people.mjs가 구운 assets/models/people.bin(도형·동작)과 people.webp(살결·가죽 결)를 읽어
// 고른 얼굴·옷·장비대로 한 덩이의 도형을 짓는다. 한 사람이 그리기 두 번(몸, 빛나는 곳)이면 되고, 멀리서 쓸 가벼운 모양이 두 단계 더 있다.
// 자리는 미터: 위 +y, 앞 +z, 오른팔(R)은 -x. 발바닥이 0, 키가 1.8쯤이다.
import * as T from '../lib/three.module.js';
import { OUTFITS,HEADS,OUTFIT_SHADE } from './player-style.js';

const UNIT=8192,lin=c=>new T.Color(c);
export const TALL=1.8;            // 사람의 키. 모델의 크기 값(entry.bounds)도 이 값이다
export const TEXEL=2.1;           // 그림은 어둡게 눌러 담았다. 셰이더가 이만큼 되돌린다
const WIDE=/^(arm|forearm|hand|fingers|tips)_/;
// 장비 단계(1~4)의 쇠 색과 가죽 색
const PLATE=[null,{metal:0x8a5a34,leather:0x4a2f20},{metal:0xc07a48,leather:0x50301c},{metal:0x9aa6ba,leather:0x3a3440},{metal:0xd8c078,leather:0x2c2a3a}];

// 눌러 담은 파일을 푼다. 오래된 브라우저에서는 작은 도구(lib/fflate.js)를 그때 불러 쓴다.
export async function unpack(response){if(globalThis.DecompressionStream)return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();const {gunzipSync}=await import('../lib/fflate.js'),d=gunzipSync(new Uint8Array(await response.arrayBuffer()));return d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength);}
export class People{
  constructor(buffer,map){
    const size=new DataView(buffer).getUint32(0,true),meta=this.meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size))),base=4+size;this.map=map;this.made=new Map();this.bones=meta.bones;this.stride=meta.stride;
    const view=(K,at,n)=>new K(buffer,base+at,n);this.parts={};
    for(const k in meta.parts){const p=meta.parts[k],n=p.n;this.parts[k]={n,p:view(Int16Array,p.p,n*3),m:view(Int8Array,p.m,n*3),j:view(Uint8Array,p.j,n*4),w:view(Uint8Array,p.w,n*4),c:view(Uint8Array,p.c,n*2),u:p.u===undefined?null:view(Uint16Array,p.u,n*2),l:p.l.map(([at,c])=>view(Uint16Array,at,c))};}
    // 쉬는 자세는 팔을 내린 차렷, 살을 묶은 자세는 팔을 벌린 T자다. 뼈대는 남녀 둘이고 뼈의 이름과 수는 같다.
    const wide=meta.bones.map(b=>WIDE.test(b)?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),(b.endsWith('L')?1:-1)*Math.PI/2):new T.Quaternion()),one=new T.Vector3(1,1,1);
    this.rigs=meta.rigs.map((r,g)=>{const at=r.map(p=>new T.Vector3(...p)),local=at.map((p,i)=>{const up=meta.parent[i];return up<0?p.clone():p.clone().sub(at[up]).applyQuaternion(wide[up].clone().invert());});return {at,local,eye:meta.eyes[g],inverses:at.map((p,i)=>new T.Matrix4().compose(p,wide[i],one).invert()),bone:name=>at[meta.bones.indexOf(name)],length:(a,b)=>at[meta.bones.indexOf(a)].distanceTo(at[meta.bones.indexOf(b)])};});
    this.clips=Object.entries(meta.clips).map(([name,c])=>{const B=meta.bones.length,q=view(Int16Array,c.q,c.n*B*4),p=view(Float32Array,c.p,c.n*3),times=Float32Array.from({length:c.n},(_,i)=>c.t*i/(c.n-1)),hip=this.rigs[0].at[0],tracks=meta.bones.map((b,j)=>{const v=new Float32Array(c.n*4);for(let i=0;i<c.n;i++)for(let k=0;k<4;k++)v[i*4+k]=q[(i*B+j)*4+k]/32767;return new T.QuaternionKeyframeTrack(b+'.quaternion',times,v);}),move=new Float32Array(c.n*3);
      for(let i=0;i<c.n;i++){move[i*3]=p[i*3]+hip.x;move[i*3+1]=p[i*3+1]+hip.y;move[i*3+2]=p[i*3+2]+hip.z;}tracks.push(new T.VectorKeyframeTrack('root.position',times,move));return new T.AnimationClip(name,c.t,tracks);});
  }
  // 뼈대 하나. 남녀는 뼈의 자리와 묶은 자세만 다르므로 나중에 바꿀 수 있다.
  skeleton(root){
    const bones=this.bones.map((name,i)=>{const b=new T.Bone();b.name=name;return b;});this.meta.parent.forEach((up,i)=>(up<0?root:bones[up]).add(bones[i]));
    const kinds=this.rigs.map(r=>new T.Skeleton(bones,r.inverses));return {bones,kinds,pick:g=>{const r=this.rigs[g];bones.forEach((b,i)=>{if(i)b.position.copy(r.local[i]);});if(!bones[0].userData.set){bones[0].position.copy(r.local[0]);bones[0].userData.set=true;}return kinds[g];}};
  }
  // 색 자리마다 칠할 색. tone은 살빛을 어둡게 하는 색(제로와 회장)이다.
  palette(face,color,gear,tone){
    const h=HEADS[face],o=OUTFITS[color],armor=PLATE[Math.min(4,gear.chest||0)],c={raw:0xffffff,skin:h.skin,hair:h.hair,tipped:h.tip??h.hair,brow:lin(h.hair).multiplyScalar(.42),cloth:o.cloth,trim:o.trim,legs:o.legs,boots:o.boots??0x1c1e28,shirt:o.shirt??0x2c3040,metal:o.metal??0x6c7888,leather:o.leather??0x3a2c2a,dark:0x12141c,glow:o.a,lip:h.skin},r={};
    if(armor)Object.assign(c,armor);for(const k in c)r[k]=lin(c[k]);if(tone){const t=lin(tone);for(const k of['skin','raw'])r[k].multiply(t);}return r;
  }
  // look: {face,color}, gear: {head,chest,feet}. 돌려주는 것: {solid:[가까이,중간,멀리], glow:[…], girl, whole:[…]}
  // whole은 몸과 빛을 한 덩이로 합친 것이다(탈것에 탄 사람과 행인). aGlow가 1인 꼭짓점은 빛난다.
  build(look,gear={},tone=0){
    const girl=look.face>=10?1:0,key=[look.face,look.color,gear.head?1:0,Math.min(4,gear.chest||0),tone].join();let made=this.made.get(key);if(made)return made;
    const h=HEADS[look.face],[body,sign]=this.meta.wear[look.color],armor=gear.chest>0?'exo':body,names=['head'+girl,...(gear.head>0?['hair:helmet'+girl]:['hair:'+h.cut,'hair:brow'+girl,...(h.beard?['hair:beard']:[])]),'body:'+armor+girl],lights=[...(gear.chest>0?[]:[`sign:${body}${girl}:${sign}`]),...(gear.head>0||!h.mark?[]:[`mark:${h.mark}${girl}`])];
    made={girl,...this.pack(names,lights,this.palette(look.face,look.color,gear,tone),h,girl)};this.made.set(key,made);return made;
  }
  pack(names,lights,colors,h,girl){
    const slots=this.meta.slots,tint=slots.map(s=>colors[s]??colors.cloth),all=[...names,...lights].map(n=>{const p=this.parts[n];if(!p)throw Error('Unknown part '+n);return p;}),n=all.reduce((t,p)=>t+p.n,0),P=new Int16Array(n*4),N=new Int8Array(n*4),C=new Uint16Array(n*4),U=new Uint16Array(n*2),J=new Uint8Array(n*4),W=new Uint8Array(n*4),G=new Uint8Array(n),white=this.meta.white.map(v=>Math.round(v*65535)),step=Math.round((h.eyes??0)*this.meta.eyeStep[girl]*65535),glow=slots.indexOf('glow'),raw=0,{base,y,z}=OUTFIT_SHADE;
    let at=0;const starts=[];
    for(const p of all){starts.push(at);J.set(p.j,at*4);W.set(p.w,at*4);
      for(let i=0;i<p.n;i++){const k=at+i,s=p.c[i*2],c=tint[s],lit=s===glow;P[k*4]=p.p[i*3];P[k*4+1]=p.p[i*3+1];P[k*4+2]=p.p[i*3+2];const ny=p.m[i*3+1]/127,nz=p.m[i*3+2]/127;N[k*4]=p.m[i*3];N[k*4+1]=p.m[i*3+1];N[k*4+2]=p.m[i*3+2];
        const q=lit?1:p.c[i*2+1]/200*(base+y*ny+z*nz);C[k*4]=Math.min(65535,c.r*q*65535);C[k*4+1]=Math.min(65535,c.g*q*65535);C[k*4+2]=Math.min(65535,c.b*q*65535);C[k*4+3]=65535;if(lit)G[k]=1;
        U[k*2]=p.u?p.u[i*2]+(s===raw?step:0):white[0];U[k*2+1]=p.u?p.u[i*2+1]:white[1];}at+=p.n;}
    const attr={position:new T.BufferAttribute(P,4),normal:new T.BufferAttribute(N,4,true),color:new T.BufferAttribute(C,4,true),uv:new T.BufferAttribute(U,2,true),skinIndex:new T.BufferAttribute(J,4),skinWeight:new T.BufferAttribute(W,4,true),aGlow:new T.BufferAttribute(G,1)},sphere=new T.Sphere(new T.Vector3(0,.95*UNIT,0),1.3*UNIT);
    const make=index=>{const g=new T.BufferGeometry();for(const k in attr)g.setAttribute(k,attr[k]);g.setIndex(new T.BufferAttribute(n>65535?Uint32Array.from(index):Uint16Array.from(index),1));g.boundingSphere=sphere;return g;},solid=[],shine=[],whole=[];
    for(const level of[0,1,2]){const a=[],b=[];all.forEach((p,i)=>{const l=p.l[level],s=starts[i];for(let f=0;f<l.length;f+=3)(p.c[l[f]*2]===glow?b:a).push(l[f]+s,l[f+1]+s,l[f+2]+s);});solid.push(make(a));shine.push(make(b));whole.push(make([...a,...b]));}
    return {solid,glow:shine,whole};
  }
}
// 몸 도형은 1/8192m 단위의 정수라서 묶을 때 크기를 되돌린다
export const SHRINK=new T.Matrix4().makeScale(1/UNIT,1/UNIT,1/UNIT);

// 한 사람의 옷과 몸. 배우(model-library.js의 actor) 하나에 하나씩 붙는다.
export class Outfit{
  constructor(people,root,pairs){
    this.people=people;this.pairs=pairs;this.level=0;this.key='';this.rigging=people.skeleton(root);this.bones=this.rigging.bones;
    const make=(name,material)=>{const m=new T.SkinnedMesh(new T.BufferGeometry(),material);m.name=name;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;root.add(m);m.bind(this.rigging.kinds[0],SHRINK);return m;};
    this.solid=make('Outfit_Solid',pairs.plain.basic);this.glow=make('Outfit_Glow',pairs.glow);
  }
  get rig(){return this.people.rigs[this.girl];}
  wear(look,gear={},tone=0){
    const key=[look.face,look.color,gear.head?1:0,gear.chest||0,tone].join();if(key===this.key)return;this.key=key;this.shape=this.people.build(look,gear,tone);this.girl=this.shape.girl;
    const s=this.rigging.pick(this.girl);for(const m of[this.solid,this.glow])m.skeleton=s;this.detail(this.level);
  }
  // 0은 가까이, 1은 중간, 2는 멀리
  detail(level){this.level=level;this.solid.geometry=this.shape.solid[level];this.glow.geometry=this.shape.glow[level];this.glow.visible=this.shape.glow[level].index.count>0;}
  // 카메라까지의 거리에 맞는 모양을 고른다. 경계에서 왔다 갔다 하지 않게 돌아올 때는 조금 더 가까워야 한다.
  from(d){const want=d<8?0:d<24?1:2;if(want>this.level||want<this.level&&d<(this.level>1?21:6.5))this.detail(want);}
  // 물건을 뼈에 매단다. 자리는 팔을 벌리고 선 모델 좌표로 적는다.
  pin(name,object){const i=this.people.bones.indexOf(name),pivot=new T.Group();pivot.matrixAutoUpdate=false;pivot.matrix.copy(this.rig.inverses[i]);pivot.add(object);this.bones[i].add(pivot);return pivot;}
  // 오른손에 무기를 쥔다. 무기는 손잡이가 +Y인 모양이다.
  hold(object,size=.92){object.position.set(.032,-.085,.012);object.rotation.set(Math.PI/2,0,0);object.scale.setScalar(size);this.bones[this.people.bones.indexOf('hand_R')].add(object);}
  shade(high,hit){const p=hit?this.pairs.flash:this.pairs.plain;this.solid.material=high?p.high:p.basic;}
  dispose(){for(const s of this.rigging.kinds)s.dispose();}
}
