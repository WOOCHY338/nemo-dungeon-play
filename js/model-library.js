import * as T from '../lib/three.module.js';
import { GLTFLoader } from '../lib/addons/loaders/GLTFLoader.js';
import { clone } from '../lib/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { appearance } from '../shared/appearance.js';
import { WeaponModels } from './weapon-models.js';
import { MetalMaterials,steelTexture } from './cyber.js';
import { OUTFIT_SHADE } from './player-style.js';
import { People,Outfit,unpack,TALL,TEXEL } from './people.js';
import { puff,toonTexture,beastTexture } from './toon-shape.js';

const BASE = new URL('../assets/models/', import.meta.url);
const POOL=6; // 사라진 몬스터의 모델을 종마다 이만큼 남겨 두었다가 다시 쓴다
const stem=name=>name.replace(/_\d+$/,''),still=b=>b.position.lengthSq()<1e-12&&Math.abs(b.quaternion.w)>1-1e-9&&Math.abs(b.scale.x-1)+Math.abs(b.scale.y-1)+Math.abs(b.scale.z-1)<1e-6;
const skinned=root=>{const list=[];root.traverse(o=>{if(o.isSkinnedMesh)list.push(o);});return list;};
// 부위마다 뼈대가 따로인 모델은 같은 뼈가 제자리 값으로 겹겹이 들어 있다. 움직이는 뼈 하나만 남기고 뼈대를 같이 쓴다.
// join이면 한 뼈대를 쓰는 부위들을 한 메시로 합쳐 한 번에 그린다. 자세와 모양은 그대로다.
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
export const STRIDE=1.24,RUN=2.8; // 걷기와 달리기 한 번(두 걸음)에 나아가는 거리(m). 이만큼 가야 디딘 발이 미끄러지지 않는다
const ALIAS={cheer:'dance'};
// 그림을 눌러 담은 만큼 되돌린다(people.js의 TEXEL)
export function lifted(m){const before=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=shader=>{before.call(m,shader);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*='+TEXEL.toFixed(2)+';');};m.customProgramCacheKey=()=>key+'-lifted';return m;}
export class ModelLibrary {
  constructor(gfx) { this.gfx=gfx;this.templates=new Map();this.materials=new Set();this.shared=new Map();this.pool=new Map();this.geometries=new Map();this.textures=new Map();this.high=gfx.quality==='high';this.promise=null;this.weapons=new WeaponModels(gfx);this.metal=new MetalMaterials(gfx); }
  async load(report=()=>{}) {
    if(this.promise)return this.promise;
    this.promise=this._load(report).catch(e=>{this.promise=null;throw e;});return this.promise;
  }
  async _load(report) {
    const json=async file=>{const r=await fetch(new URL(file,BASE));if(!r.ok)throw Error('Asset '+r.status+': '+file);return r.json();};
    report(0);this.manifest=await json('manifest.json');let completed=1;
    const total=4+this.manifest.textures.length+this.manifest.models.length,done=()=>report(++completed/total);report(completed/total);
    const textures=new T.TextureLoader(),loader=new GLTFLoader(),errors=[];
    const queue=[async()=>{this.items=await json('items.json');},async()=>{this.heroCatalog=await json('hero-catalog.json');},
      async()=>{if(this.people)return;const [r,map]=await Promise.all([fetch(new URL('people.bin',BASE)),textures.loadAsync(new URL('people.webp',BASE).href)]);if(!r.ok)throw Error('Asset '+r.status+': people.bin');map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;this.people=new People(await unpack(r),map);this.templates.set('player',{animations:this.people.clips,entry:{id:'player',bounds:{min:[-.5,0,-.3],max:[.5,TALL,.3]}}});},
      ...this.manifest.textures.map(t=>async()=>{if(this.textures.has(t.file))return;let map=await textures.loadAsync(new URL(t.file,BASE).href);map.colorSpace=T.SRGBColorSpace;map=/^(roster|fire)-/.test(t.file)?beastTexture(map,t.file[0]==='f'):toonTexture(steelTexture(map,.16),{vivid:1.5});this.textures.set(t.file,map);}),
      ...this.manifest.models.map(entry=>async()=>{if(this.templates.has(entry.id))return;const gltf=await loader.loadAsync(new URL(entry.file,BASE).href);tidy(gltf,true);gltf.scene.traverse(m=>{if(m.isMesh)m.geometry=puff(m.geometry,{power:3,grow:1.12});});this.templates.set(entry.id,{...gltf,entry});})];
    await Promise.all(Array.from({length:4},async()=>{while(queue.length){try{await queue.shift()();done();}catch(e){errors.push(e);}}}));
    if(errors.length)throw errors[0];
  }
  material(texture) {
    const map=this.textures.get(texture);return this.skinnedPair({map},null,'nd-model-lit-r160');
  }
  skinnedPair(params,shade,key) {
    const basic=new T.MeshBasicMaterial(params),high=this.gfx.litMaterial(params,shade??null);
    // Recompute the world's custom ambient normal after skinning.
    const compile=high.onBeforeCompile;
    high.onBeforeCompile=shader=>{compile(shader);shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\nvNwNormal = normalize(mat3(modelMatrix) * objectNormal);');};
    high.customProgramCacheKey=()=>key;
    const pair={basic,high};this.materials.add(pair);return pair;
  }
  // 밝기는 월드 하나로 정해지므로 같은 그림을 쓰는 모델은 재질을 같이 쓴다. 맞아서 번쩍이는 동안만 flash로 바꾼다.
  sharedPairs(texture){let p=this.shared.get(texture);if(!p){p={plain:this.material(texture),flash:this.material(texture)};this.shared.set(texture,p);}return p;}
  // 사람의 재질. 색은 꼭짓점에, 살결과 가죽 결은 그림 한 장에 있어서 모든 사람이 같이 쓴다. 빛나는 곳은 낮밤과 관계없이 같은 밝기다.
  get outfitPairs(){const make=()=>{const p=this.skinnedPair({vertexColors:true,map:this.people.map},OUTFIT_SHADE,'nd-people-lit-r160');for(const m of[p.basic,p.high])lifted(m);return p;};return this._outfit??={plain:make(),flash:make(),glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})};}
  setQuality(high){this.high=high;}
  tint(pair,brightness=1,hit=false){pair.basic.color.setHex(0xffffff);if(typeof brightness==='number')pair.basic.color.multiplyScalar(brightness);else pair.basic.color.multiply(brightness);pair.high.color.setHex(0xffffff);if(hit)for(const m of[pair.basic,pair.high])m.color.multiplyScalar(1.7).addScalar(.1);}
  actor(id) {
    const template=this.templates.get(id);if(!template)throw Error('Unknown model '+id);if(id==='player')return this.person(template);
    const spare=this.pool.get(id)?.pop();if(spare){spare.root.visible=true;spare.sample('idle',0);return spare;}
    const root=clone(template.scene),mixer=new T.AnimationMixer(root),{plain,flash}=this.sharedPairs(template.entry.texture),meshes=[];
    // 복사하면 메시마다 뼈대가 따로 생긴다. 원본에서 같이 쓰던 것은 다시 같이 쓰게 한다.
    const own=new Map(),from=skinned(template.scene);skinned(root).forEach((m,i)=>{const s=from[i].skeleton;if(own.has(s))m.skeleton=own.get(s);else own.set(s,m.skeleton);});
    root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true;meshes.push(o);}});
    let dressed=null,quality=null;const dress=pair=>{if(quality===this.high&&dressed===pair)return;quality=this.high;dressed=pair;for(const m of meshes)m.material=quality?pair.high:pair.basic;};
    const actor={root,mixer,kit:null,outfit:null,pair:plain,meshes,entry:template.entry,clip:'idle'};this.moves(actor,template);
    Object.assign(actor,{
      updateMaterial:(brightness=1,hit=false)=>{const pair=hit?flash:plain;dress(pair);const kit=actor.kit;if(kit){for(const m of kit.parts)m.material=this.metal.current;kit.key.rotation.z=performance.now()*.002;if(typeof brightness!=='number')this.metal.basic.color.copy(brightness);}this.tint(pair,brightness,hit);},
      dispose:()=>{
        root.removeFromParent();let list=this.pool.get(id);if(!list)this.pool.set(id,list=[]);if(list.length<POOL){list.push(actor);return;}
        mixer.stopAllAction();mixer.uncacheRoot(root);for(const s of own.values())s.dispose();
      }
    });
    actor.sample('idle',0);dress(plain);return actor;
  }
  // 동작: sample은 그 자세로 바로, glide는 앞 자세에서 부드럽게 넘어간다
  moves(actor,template){
    const {root,mixer}=actor,actions=new Map(template.animations.map(c=>[c.name,c]));let current=null,turn=null;
    Object.assign(actor,{
      sample:(name,time)=>{const clip=actions.get(ALIAS[name]??name)||actions.get('idle'),action=mixer.clipAction(clip);if(action!==current){current?.stop();current=action;current.reset().play();current.paused=true;}current.time=Math.min(current.getClip().duration-.00001,Math.max(0,time)*current.getClip().duration);mixer.update(0);actor.clip=name;},
      // 동작이 바뀔 때 앞 자세에서 새 자세로 부드럽게 넘어간다
      glide:(name,time,dt)=>{const g=turn??={bones:[],from:[],left:0};if(!g.bones.length)root.traverse(o=>{if(o.isBone){g.bones.push(o);g.from.push(o.quaternion.clone());}});if(name!==actor.clip){g.bones.forEach((b,i)=>g.from[i].copy(b.quaternion));g.left=1;}actor.sample(name,time);if(g.left<=0)return;g.left-=dt/.2;const k=Math.max(0,g.left),w=k*k*(3-2*k);if(w>0)g.bones.forEach((b,i)=>b.quaternion.slerp(g.from[i],w));}
    });
  }
  // 사람 하나. 몸과 옷은 applyAppearance가 정한다.
  person(template){
    const root=new T.Group(),mixer=new T.AnimationMixer(root),pairs=this.outfitPairs,outfit=new Outfit(this.people,root,pairs),actor={root,mixer,kit:null,outfit,pair:pairs.plain,meshes:[outfit.solid,outfit.glow],entry:template.entry,clip:'idle',
      updateMaterial:(brightness=1,hit=false)=>{outfit.shade(this.high,hit);this.tint(hit?pairs.flash:pairs.plain,brightness,hit);},
      dispose:()=>{root.removeFromParent();mixer.stopAllAction();mixer.uncacheRoot(root);outfit.dispose();}};
    root.name='HeroRig';this.moves(actor,template);this.applyAppearance(actor);actor.sample('idle',0);outfit.shade(this.high,false);return actor;
  }
  // tone은 살빛에 곱하는 색. 제로와 회장처럼 얼굴빛이 다른 사람에게 준다.
  applyAppearance(actor,value,gear={},tone=0){const choice=appearance(value);actor.appearance=choice;actor.outfit.wear(choice,gear,tone);}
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
