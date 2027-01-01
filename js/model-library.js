import * as T from '../lib/three.module.js';
import { GLTFLoader } from '../lib/addons/loaders/GLTFLoader.js';
import { clone } from '../lib/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { appearance } from '../shared/appearance.js';
import { WeaponModels } from './weapon-models.js';
import { MetalMaterials,steelTexture } from './cyber.js';
import { Outfit,OUTFIT_SHADE } from './player-style.js';
import { puff,toonTexture,beastTexture } from './toon-shape.js';
import { CELL,drawFace,headShape } from './toon-heads.js';

const BASE = new URL('../assets/models/', import.meta.url);
const HERO_SKIN={base:1,y:0,z:0,hero:true}; // 주인공 살갗: 테두리 빛과 살 속으로 번지는 빛
const POOL=6; // 사라진 몬스터의 모델을 종마다 이만큼 남겨 두었다가 다시 쓴다
const stem=name=>name.replace(/_\d+$/,''),still=b=>b.position.lengthSq()<1e-12&&Math.abs(b.quaternion.w)>1-1e-9&&Math.abs(b.scale.x-1)+Math.abs(b.scale.y-1)+Math.abs(b.scale.z-1)<1e-6;
const skinned=root=>{const list=[];root.traverse(o=>{if(o.isSkinnedMesh)list.push(o);});return list;};
// 부위마다 뼈대가 따로인 모델은 같은 뼈가 제자리 값으로 겹겹이 들어 있다(플레이어는 15개가 63겹). 움직이는 뼈 하나만 남기고 뼈대를 같이 쓴다.
// join이면 한 뼈대를 쓰는 부위들을 한 메시로 합쳐 한 번에 그린다. 플레이어는 부위를 골라 보이므로 합치지 않는다. 자세와 모양은 그대로다.
function tidy({scene,animations},join){
  const moving=new Set(animations.flatMap(c=>c.tracks.map(t=>t.name.slice(0,t.name.lastIndexOf('.'))))),swap=new Map(),kinds=[];
  scene.traverse(o=>{if(o.isBone&&o.parent.isBone&&!moving.has(o.name)&&stem(o.name)===stem(o.parent.name)&&still(o))swap.set(o,o.parent);});
  const real=b=>{while(swap.has(b))b=swap.get(b);return b;},meshes=skinned(scene);
  for(const m of meshes){
    const bones=m.skeleton.bones.map(real),inverses=m.skeleton.boneInverses;let s=kinds.find(k=>k.bones.length===bones.length&&k.bones.every((b,i)=>b===bones[i])&&k.boneInverses.every((v,i)=>v.equals(inverses[i])));
    if(!s)kinds.push(s=new T.Skeleton(bones,inverses));m.skeleton=s;
  }
  for(const b of swap.keys()){const home=real(b);for(const c of [...b.children])if(!swap.has(c))home.add(c);}
  for(const b of swap.keys())b.removeFromParent();
  if(!join||meshes.length<2)return;const [first,...rest]=meshes;
  if(rest.some(m=>m.skeleton!==first.skeleton||m.parent!==first.parent||m.children.length||!m.matrix.equals(first.matrix)||!m.bindMatrix.equals(first.bindMatrix)))return;
  const merged=mergeGeometries(meshes.map(m=>m.geometry));if(!merged)return;first.geometry=merged;for(const m of rest)m.removeFromParent();
}
// 주인공 그림: 위는 원래 부위 그림, 아래는 새 얼굴 스무 칸. 원래 부위의 그림 자리는 그만큼 위로 줄인다.
const FACE_COLS=6,FACE_ROWS=4;let faceTop=1;
function heroTexture(map){
  const old=toonTexture(map,{vivid:1.1}),w=CELL*FACE_COLS,top=Math.round(old.image.height*w/old.image.width),cv=document.createElement('canvas');cv.width=w;cv.height=top+CELL*FACE_ROWS;const c=cv.getContext('2d');c.drawImage(old.image,0,0,w,top);
  for(let i=0;i<20;i++){c.save();c.translate(i%FACE_COLS*CELL,top+(i/FACE_COLS|0)*CELL);c.beginPath();c.rect(0,0,CELL,CELL);c.clip();drawFace(c,i);c.restore();}
  faceTop=top/cv.height;const out=new T.CanvasTexture(cv);out.flipY=old.flipY;out.colorSpace=T.SRGBColorSpace;out.anisotropy=4;old.dispose();return out;
}
// 주인공 모델에서 네모난 머리와 머리카락을 걷어내고 새 머리를 끼운다. 장비는 날씬한 몸에 맞춘다.
const UPRIGHT=new T.Matrix4().makeRotationX(Math.PI/2);
function remodel({scene}){
  scene.traverse(m=>{
    if(!m.isSkinnedMesh)return;const face=/^Face_(\d+)/.exec(m.name),uv=m.geometry.attributes.uv,own=/^Equip_(\w+?)_/.exec(m.name);
    if(face){const id=+face[1],h=(1-faceTop)/FACE_ROWS,g=headShape({u:id%FACE_COLS/FACE_COLS,v:faceTop+(id/FACE_COLS|0)*h,w:1/FACE_COLS,h},id>9).applyMatrix4(UPRIGHT),n=g.attributes.position.count,head=m.skeleton.bones.findIndex(b=>stem(b.name)==='head'),s=new Uint16Array(n*4),w=new Float32Array(n*4);for(let i=0;i<n;i++){s[i*4]=head;w[i*4]=1;}
      g.setAttribute('skinIndex',new T.BufferAttribute(s,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4));m.geometry=g;return;}
    if(/^(Hair_|Base_Head|Base_Body|Tint_)/.test(m.name)){const g=m.geometry,cut=new T.BufferGeometry();for(const k in g.attributes){const a=g.attributes[k];cut.setAttribute(k,new T.BufferAttribute(new a.array.constructor(a.itemSize*3),a.itemSize,a.normalized));}m.geometry=cut;return;}
    if(own){const g=m.geometry=puff(m.geometry,{n:2}),p=g.attributes.position,q=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),s=Math.sign(x)||1;p.setXYZ(i,own[1]==='hands'||/_Arm/.test(m.name)?s*(.28+(Math.abs(x)-.345)*.72):s*(.1+(Math.abs(x)-.126)*.86),p.getY(i)*.82,p.getZ(i));q.setY(i,1-(1-q.getY(i))*faceTop);}return;}
    if(uv)for(let i=0;i<uv.count;i++)uv.setY(i,1-(1-uv.getY(i))*faceTop);
  });
}
// 사람의 동작(assets/models/motions.json): KayKit 모험가 꾸러미(CC0)의 동작을 이 뼈대로 옮겨 구운 것. 이름이 같은 동작은 바꾸고 없는 동작은 더한다.
function motions(gltf,data){
  const bones={};gltf.scene.traverse(o=>{if(o.isBone)bones[stem(o.name)]??=o.name;});
  for(const [name,c]of Object.entries(data.clips)){
    const many=c.p.length/3,times=Float32Array.from({length:many},(_,i)=>c.t*i/(many-1)),wide=data.bones.length,tracks=data.bones.map((b,j)=>{const q=new Float32Array(many*4);for(let i=0;i<many;i++)for(let k=0;k<4;k++)q[i*4+k]=c.q[(i*wide+j)*4+k]/32767;return new T.QuaternionKeyframeTrack(bones[b]+'.quaternion',times,q);});
    tracks.push(new T.VectorKeyframeTrack(bones.root+'.position',times,Float32Array.from(c.p)));const clip=new T.AnimationClip(name,c.t,tracks),at=gltf.animations.findIndex(a=>a.name===name);if(at<0)gltf.animations.push(clip);else gltf.animations[at]=clip;
  }
}
export const STRIDE=1.2; // 걷기 한 번(두 걸음)에 나아가는 거리(m). 이만큼 가야 디딘 발이 미끄러지지 않는다
export class ModelLibrary {
  constructor(gfx) { this.gfx=gfx;this.templates=new Map();this.materials=new Set();this.shared=new Map();this.pool=new Map();this.geometries=new Map();this.textures=new Map();this.high=gfx.quality==='high';this.promise=null;this.weapons=new WeaponModels(gfx);this.metal=new MetalMaterials(gfx); }
  async load(report=()=>{}) {
    if(this.promise)return this.promise;
    this.promise=this._load(report).catch(e=>{this.promise=null;throw e;});return this.promise;
  }
  async _load(report) {
    const json=async file=>{const r=await fetch(new URL(file,BASE));if(!r.ok)throw Error('Asset '+r.status+': '+file);return r.json();};
    report(0);this.manifest=await json('manifest.json');let completed=1;
    const total=3+this.manifest.textures.length+this.manifest.models.length,done=()=>report(++completed/total);report(completed/total);
    let heroDone;const hero=this.textures.has('player-pixels.png')?null:new Promise(r=>heroDone=r),textures=new T.TextureLoader(),loader=new GLTFLoader(),errors=[];
    const queue=[async()=>{this.items=await json('items.json');},async()=>{this.heroCatalog=await json('hero-catalog.json');},
      ...this.manifest.textures.map(t=>async()=>{if(this.textures.has(t.file))return;let map=await textures.loadAsync(new URL(t.file,BASE).href);map.colorSpace=T.SRGBColorSpace;map=t.file==='player-pixels.png'?heroTexture(map):/^(roster|fire)-/.test(t.file)?beastTexture(map,t.file[0]==='f'):toonTexture(steelTexture(map,.16),{vivid:1.5});this.textures.set(t.file,map);if(t.file==='player-pixels.png')heroDone();}),
      ...this.manifest.models.map(entry=>async()=>{if(this.templates.has(entry.id))return;const gltf=await loader.loadAsync(new URL(entry.file,BASE).href);if(entry.id==='player')await hero;tidy(gltf,entry.id!=='player');if(entry.id==='player'){remodel(gltf);motions(gltf,await json('motions.json'));}else gltf.scene.traverse(m=>{if(m.isMesh)m.geometry=puff(m.geometry,{power:3,grow:1.12});});this.templates.set(entry.id,{...gltf,entry});})];
    await Promise.all(Array.from({length:4},async()=>{while(queue.length){try{await queue.shift()();done();}catch(e){errors.push(e);}}}));
    if(errors.length)throw errors[0];
  }
  material(texture) {
    const map=this.textures.get(texture);return this.skinnedPair({map},null,'nd-model-lit-r160');
  }
  skinnedPair(params,shade,key) {
    const basic=new T.MeshBasicMaterial(params),high=this.gfx.litMaterial(params,shade??(params.map===this.textures.get('player-pixels.png')?HERO_SKIN:null));
    // Recompute the world's custom ambient normal after skinning.
    const compile=high.onBeforeCompile;
    high.onBeforeCompile=shader=>{compile(shader);shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\nvNwNormal = normalize(mat3(modelMatrix) * objectNormal);');};
    high.customProgramCacheKey=()=>key+(params.map===this.textures.get('player-pixels.png')?'-hero':'');
    const pair={basic,high};this.materials.add(pair);return pair;
  }
  // 밝기는 월드 하나로 정해지므로 같은 그림을 쓰는 모델은 재질을 같이 쓴다. 맞아서 번쩍이는 동안만 flash로 바꾼다.
  sharedPairs(texture){let p=this.shared.get(texture);if(!p){p={plain:this.material(texture),flash:this.material(texture)};this.shared.set(texture,p);}return p;}
  // 주인공 옷의 재질. 색은 꼭짓점에 있어서 모든 캐릭터가 같이 쓴다. 빛나는 곳은 낮밤과 관계없이 같은 밝기다.
  get outfitPairs(){const make=()=>this.skinnedPair({vertexColors:true},OUTFIT_SHADE,'nd-outfit-lit-r160');return this._outfit??={plain:make(),flash:make(),glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})};}
  setQuality(high){this.high=high;}
  tint(pair,brightness=1,hit=false){pair.basic.color.setHex(0xffffff);if(typeof brightness==='number')pair.basic.color.multiplyScalar(brightness);else pair.basic.color.multiply(brightness);pair.high.color.setHex(0xffffff);if(hit)for(const m of[pair.basic,pair.high])m.color.multiplyScalar(1.7).addScalar(.1);}
  actor(id) {
    const template=this.templates.get(id);if(!template)throw Error('Unknown model '+id);
    const spare=this.pool.get(id)?.pop();if(spare){spare.root.visible=true;spare.sample('idle',0);return spare;}
    const root=clone(template.scene),mixer=new T.AnimationMixer(root),{plain,flash}=this.sharedPairs(template.entry.texture),clothPair=id==='player'?this.material(template.entry.texture):null,meshes=[];
    // 복사하면 메시마다 뼈대가 따로 생긴다. 원본에서 같이 쓰던 것은 다시 같이 쓰게 한다.
    const own=new Map(),from=skinned(template.scene);skinned(root).forEach((m,i)=>{const s=from[i].skeleton;if(own.has(s))m.skeleton=own.get(s);else own.set(s,m.skeleton);});
    root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true;meshes.push(o);}});
    const actions=new Map(template.animations.map(c=>[c.name,mixer.clipAction(c)]));
    let current=null,dressed=null,quality=null,turn=null;
    const dress=pair=>{if(quality===this.high&&dressed===pair)return;quality=this.high;dressed=pair;for(const m of meshes){const p=clothPair&&m.name.startsWith('Tint_')?clothPair:pair;m.material=quality?p.high:p.basic;}};
    const actor={root,mixer,kit:null,outfit:null,pair:plain,clothPair,clothColor:new T.Color(),meshes,entry:template.entry,clip:'idle',
      sample:(name,time)=>{const action=actions.get(name)||actions.get('idle');if(action!==current){current?.stop();current=action;current.reset().play();current.paused=true;}current.time=Math.min(current.getClip().duration-.00001,Math.max(0,time)*current.getClip().duration);mixer.update(0);actor.clip=name;},
      // 동작이 바뀔 때 앞 자세에서 새 자세로 부드럽게 넘어간다
      glide:(name,time,dt)=>{const g=turn??={bones:[],from:[],left:0};if(!g.bones.length)root.traverse(o=>{if(o.isBone){g.bones.push(o);g.from.push(o.quaternion.clone());}});if(name!==actor.clip){g.bones.forEach((b,i)=>g.from[i].copy(b.quaternion));g.left=1;}actor.sample(name,time);if(g.left<=0)return;g.left-=dt/.2;const k=Math.max(0,g.left),w=k*k*(3-2*k);if(w>0)g.bones.forEach((b,i)=>b.quaternion.slerp(g.from[i],w));},
      updateMaterial:(brightness=1,hit=false)=>{const pair=hit?flash:plain;dress(pair);const kit=actor.kit;if(actor.outfit){actor.outfit.shade(this.high,hit);this.tint(hit?this.outfitPairs.flash:this.outfitPairs.plain,brightness,hit);}if(kit){for(const m of kit.parts)m.material=this.metal.current;kit.key.rotation.z=performance.now()*.002;if(typeof brightness!=='number')this.metal.basic.color.copy(brightness);}this.tint(pair,brightness,hit);if(clothPair){this.tint(clothPair,brightness,hit);clothPair.basic.color.multiply(actor.clothColor);clothPair.high.color.multiply(actor.clothColor);}},
      dispose:()=>{
        root.removeFromParent();if(id!=='player'){let list=this.pool.get(id);if(!list)this.pool.set(id,list=[]);if(list.length<POOL){list.push(actor);return;}}
        mixer.stopAllAction();mixer.uncacheRoot(root);for(const s of own.values())s.dispose();if(clothPair){clothPair.basic.dispose();clothPair.high.dispose();this.materials.delete(clothPair);}
      }
    };
    actor.sample('idle',0);if(id==='player'){actor.outfit=new Outfit(actor,this.outfitPairs,this.outfitPairs.glow);this.applyAppearance(actor);}dress(plain);return actor;
  }
  applyAppearance(actor,value,gear={}){
    const choice=appearance(value);actor.appearance=choice;
    actor.outfit?.wear(choice,gear);
    actor.clothColor.set(choice.color===8?'#ffffff':this.heroCatalog?.colors[choice.color]?.hex||'#ffffff');
    for(const mesh of actor.meshes){const m=/^Face_(\d+)_/.exec(mesh.name);if(m)mesh.visible=Number(m[1])===choice.face;}
  }
  resolveItem(slot,tier=0){const m=this.items.mappings.find(m=>m.slot===slot);return m?.ids[Math.max(0,Math.min(4,tier))]||null;}
  item(id,pair) {
    const root=new T.Group();root.name='Catalog_'+id;
    for(const part of this.items.models[id].meshes){
      const key=id+part.name;let geometry=this.geometries.get(key);
      if(!geometry){geometry=new T.BufferGeometry();const convert=a=>{const out=[];for(let i=0;i<a.length;i+=3)out.push(a[i],a[i+2],-a[i+1]);return out;};geometry.setAttribute('position',new T.Float32BufferAttribute(convert(part.positions),3));geometry.setAttribute('normal',new T.Float32BufferAttribute(convert(part.normals),3));geometry.setAttribute('uv',new T.Float32BufferAttribute(part.uv,2));geometry=puff(geometry,{n:2});this.geometries.set(key,geometry);}
      const mesh=new T.Mesh(geometry,this.high?pair.high:pair.basic);mesh.name=part.name;mesh.userData.bone=part.bone;mesh.receiveShadow=true;root.add(mesh);
    }
    return root;
  }
}
