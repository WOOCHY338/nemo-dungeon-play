// beasts.js — 몬스터의 몸. tools/beasts.mjs가 구운 assets/models/beasts.bin(도형·동작)과 beasts.webp(쇠와 고무의 결)를 읽는다.
// 몸 하나가 메시 하나, 재질 하나라서 한 번에 그린다. 멀리서는 삼각형이 적은 둘째 단계를 쓴다.
import * as T from '../lib/three.module.js';
import { SHRINK } from './people.js';

const FACE={base:.82,y:.18,z:.06}; // cyber.js가 굽는 면 음영과 같은 값
export const BEAST_SHADE={...FACE,gloss:true};
export class Beasts{
  constructor(buffer,map){
    const size=new DataView(buffer).getUint32(0,true);this.meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));this.buffer=buffer;this.base=4+size;this.map=map;this.shapes=new Map();
  }
  view(K,at,n){return new K(this.buffer,this.base+at,n);}
  // 뼈와 동작은 모양마다 한 벌이다
  shape(id){
    let s=this.shapes.get(id);if(s)return s;const p=this.meta.shapes[id],B=p.bones.length,view=(...a)=>this.view(...a);
    const clips=Object.entries(p.clips).map(([name,c])=>{
      const q=view(Int16Array,c.q,c.n*B*4),times=Float32Array.from({length:c.n},(_,i)=>c.t*i/(c.n-1)),tracks=[];
      for(let j=0;j<B;j++){const v=new Float32Array(c.n*4);let still=true;for(let i=0;i<c.n;i++)for(let k=0;k<4;k++){const x=v[i*4+k]=q[(i*B+j)*4+k]/32767;if(Math.abs(x-v[k])>.002)still=false;}tracks.push(still?new T.QuaternionKeyframeTrack('b'+j+'.quaternion',[0],v.slice(0,4)):new T.QuaternionKeyframeTrack('b'+j+'.quaternion',times,v));}
      // 다른 동작에서 움직인 자리가 남지 않게, 자리가 움직이는 뼈는 모든 동작에 적는다
      const at=new Map(c.p);for(const j of this.movers(p)){const a=at.get(j);if(a===undefined)tracks.push(new T.VectorKeyframeTrack('b'+j+'.position',[0],this.home(p,j)));else tracks.push(new T.VectorKeyframeTrack('b'+j+'.position',times,Float32Array.from(view(Int16Array,a,c.n*3),x=>x/8192)));}
      return new T.AnimationClip(name,c.t,tracks);});
    s={clips,inverses:p.bones.map(([,,x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z))};this.shapes.set(id,s);return s;
  }
  movers(p){return p.movers??=[...new Set(Object.values(p.clips).flatMap(c=>c.p.map(x=>x[0])))];}
  home(p,j){const [,up,...at]=p.bones[j];return up<0?at:at.map((v,k)=>v-p.bones[up][k+2]);}
  // 한 종의 도형: 모양은 같이 쓰고 꼭짓점 색만 종마다 다르다
  template(id){
    const m=this.meta.models[id],p=this.meta.shapes[m.shape],n=p.n,view=(...a)=>this.view(...a),P=view(Int16Array,p.p,n*3),N=view(Int8Array,p.m,n*3),C=view(Uint8Array,p.c,n*2);let at=this.shapes.get('g'+m.shape);
    if(!at){const pos=new Int16Array(n*4),nor=new Int8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++){pos[i*4+k]=P[i*3+k];nor[i*4+k]=N[i*3+k];}at={position:new T.BufferAttribute(pos,4),normal:new T.BufferAttribute(nor,4,true),uv:new T.BufferAttribute(view(Uint16Array,p.u,n*2),2,true),skinIndex:new T.BufferAttribute(view(Uint8Array,p.j,n*4),4),skinWeight:new T.BufferAttribute(view(Uint8Array,p.w,n*4),4,true),index:p.l.map(([a,c])=>new T.BufferAttribute(view(Uint16Array,a,c),1))};this.shapes.set('g'+m.shape,at);}
    // 색의 넷째 값이 0이면 빛나는 곳이다
    const tint=m.colors.map(([c])=>new T.Color(c)),color=new Uint16Array(n*4);for(let i=0;i<n;i++){const s=C[i*2],lit=m.colors[s][1],q=lit?1:C[i*2+1]/200*(FACE.base+FACE.y*N[i*3+1]/127+FACE.z*N[i*3+2]/127);color[i*4]=Math.min(65535,tint[s].r*q*65535);color[i*4+1]=Math.min(65535,tint[s].g*q*65535);color[i*4+2]=Math.min(65535,tint[s].b*q*65535);color[i*4+3]=lit?0:65535;}
    const paint=new T.BufferAttribute(color,4,true),geometries=at.index.map(index=>{const g=new T.BufferGeometry();for(const k of['position','normal','uv','skinIndex','skinWeight'])g.setAttribute(k,at[k]);g.setAttribute('color',paint);g.setIndex(index);return g;});
    const [min,max]=m.box;return {geometries,animations:this.shape(m.shape).clips,shape:m.shape,anchors:m.anchors,entry:{id,real:true,texture:'beasts.webp',bounds:{min,max}}};
  }
  // 몸 하나: 뼈는 b0, b1… 순서고 b0이 뿌리다
  body(template){
    const p=this.meta.shapes[template.shape],root=new T.Group(),bones=p.bones.map((b,j)=>{const o=new T.Bone();o.name='b'+j;o.position.fromArray(this.home(p,j));return o;});p.bones.forEach(([,up],j)=>(up<0?root:bones[up]).add(bones[j]));
    const mesh=new T.SkinnedMesh(template.geometries[0],undefined),skeleton=new T.Skeleton(bones,this.shape(template.shape).inverses);root.add(mesh);mesh.bind(skeleton,SHRINK);mesh.frustumCulled=false;mesh.receiveShadow=true;
    return {root,mesh,skeleton,bone:name=>bones[p.bones.findIndex(b=>b[0]===name)]};
  }
}
// 빛나는 곳은 그늘도 낮밤도 타지 않고 제 색으로 빛난다
export function neon(m){const before=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=shader=>{before.call(m,shader);shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>','gl_FragColor.rgb=mix(vColor.rgb*1.15,gl_FragColor.rgb,step(.5,vColor.a));\n#include <colorspace_fragment>');};m.customProgramCacheKey=()=>key+'-neon';return m;}
