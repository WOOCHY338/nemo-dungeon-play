import * as T from '../lib/three.module.js';
import { appearance } from '../shared/appearance.js';
import { WeaponModels } from './weapon-models.js';
import { MetalMaterials } from './cyber.js';
import { OUTFIT_SHADE } from './player-style.js';
import { People,Outfit,unpack,TALL,TEXEL } from './people.js';
import { Beasts,BEAST_SHADE,neon } from './beasts.js';

const BASE = new URL('../assets/models/', import.meta.url);
const POOL=6; // 사라진 몬스터의 모델을 종마다 이만큼 남겨 두었다가 다시 쓴다
export const STRIDE=1.24,RUN=2.8; // 걷기와 달리기 한 번(두 걸음)에 나아가는 거리(m). 이만큼 가야 디딘 발이 미끄러지지 않는다
const ALIAS={cheer:'dance','attack-twohand':'attack'};
// 그림을 눌러 담은 만큼 되돌린다(people.js의 TEXEL)
export function lifted(m){const before=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=shader=>{before.call(m,shader);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*='+TEXEL.toFixed(2)+';');};m.customProgramCacheKey=()=>key+'-lifted';return m;}
export class ModelLibrary {
  constructor(gfx) { this.gfx=gfx;this.templates=new Map();this.materials=new Set();this.pool=new Map();this.high=gfx.quality==='high';this.promise=null;this.weapons=new WeaponModels(gfx);this.metal=new MetalMaterials(gfx); }
  async load(report=()=>{}) {
    if(this.promise)return this.promise;
    this.promise=this._load(report).catch(e=>{this.promise=null;throw e;});return this.promise;
  }
  async _load(report) {
    const json=async file=>{const r=await fetch(new URL(file,BASE));if(!r.ok)throw Error('Asset '+r.status+': '+file);return r.json();};
    report(0);let completed=0;const total=3,done=()=>report(++completed/total),textures=new T.TextureLoader(),errors=[];
    // 눌러 담은 몸(bin)과 그 그림(webp) 한 쌍
    const pair=async name=>{const [r,map]=await Promise.all([fetch(new URL(name+'.bin',BASE)),textures.loadAsync(new URL(name+'.webp',BASE).href)]);if(!r.ok)throw Error('Asset '+r.status+': '+name+'.bin');map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return [await unpack(r),map];};
    const queue=[async()=>{this.heroCatalog=await json('hero-catalog.json');},
      async()=>{if(this.people)return;this.people=new People(...await pair('people'));this.templates.set('player',{animations:this.people.clips,entry:{id:'player',bounds:{min:[-.5,0,-.3],max:[.5,TALL,.3]}}});},
      async()=>{if(this.beasts)return;const b=new Beasts(...await pair('beasts'));for(const id in b.meta.models)this.templates.set(id,b.template(id));this.beasts=b;}];
    await Promise.all(Array.from({length:4},async()=>{while(queue.length){try{await queue.shift()();done();}catch(e){errors.push(e);}}}));
    if(errors.length)throw errors[0];
  }
  // 몬스터의 재질. 색은 꼭짓점에, 결은 그림 한 장에 있어서 모든 종이 같이 쓴다.
  beastPair(){const p=this.skinnedPair({vertexColors:true,map:this.beasts.map},BEAST_SHADE,'nd-beast-lit-r160');for(const m of[p.basic,p.high])neon(lifted(m));return p;}
  skinnedPair(params,shade,key) {
    const basic=new T.MeshBasicMaterial(params),high=this.gfx.litMaterial(params,shade??null);
    // Recompute the world's custom ambient normal after skinning.
    const compile=high.onBeforeCompile;
    high.onBeforeCompile=shader=>{compile(shader);shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\nvNwNormal = normalize(mat3(modelMatrix) * objectNormal);');};
    high.customProgramCacheKey=()=>key;
    const pair={basic,high};this.materials.add(pair);return pair;
  }
  // 밝기는 월드 하나로 정해지므로 모든 몬스터가 재질을 같이 쓴다. 맞아서 번쩍이는 동안만 flash로 바꾼다.
  get beastPairs(){return this._beasts??={plain:this.beastPair(),flash:this.beastPair()};}
  // 사람의 재질. 색은 꼭짓점에, 살결과 가죽 결은 그림 한 장에 있어서 모든 사람이 같이 쓴다. 빛나는 곳은 낮밤과 관계없이 같은 밝기다.
  get outfitPairs(){const make=()=>{const p=this.skinnedPair({vertexColors:true,map:this.people.map},OUTFIT_SHADE,'nd-people-lit-r160');for(const m of[p.basic,p.high])lifted(m);return p;};return this._outfit??={plain:make(),flash:make(),glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})};}
  setQuality(high){this.high=high;}
  tint(pair,brightness=1,hit=false){pair.basic.color.setHex(0xffffff);if(typeof brightness==='number')pair.basic.color.multiplyScalar(brightness);else pair.basic.color.multiply(brightness);pair.high.color.setHex(0xffffff);if(hit)for(const m of[pair.basic,pair.high])m.color.multiplyScalar(1.7).addScalar(.1);}
  actor(id) {
    const template=this.templates.get(id);if(!template)throw Error('Unknown model '+id);if(id==='player')return this.person(template);
    const spare=this.pool.get(id)?.pop();if(spare){spare.root.visible=true;spare.sample('idle',0);return spare;}
    const body=this.beasts.body(template),{root,mesh}=body,mixer=new T.AnimationMixer(root),{plain,flash}=this.beastPairs;
    let dressed=null,quality=null;const dress=pair=>{if(quality===this.high&&dressed===pair)return;quality=this.high;dressed=pair;mesh.material=quality?pair.high:pair.basic;};
    const actor={root,mixer,kit:null,outfit:null,pair:plain,meshes:[mesh],entry:template.entry,anchors:template.anchors,bone:body.bone,clip:'idle'};this.moves(actor,template);
    Object.assign(actor,{
      level:far=>{const g=template.geometries[far?1:0];if(mesh.geometry!==g)mesh.geometry=g;},
      updateMaterial:(brightness=1,hit=false)=>{const pair=hit?flash:plain;dress(pair);this.tint(pair,brightness,hit);},
      dispose:()=>{
        root.removeFromParent();let list=this.pool.get(id);if(!list)this.pool.set(id,list=[]);if(list.length<POOL){list.push(actor);return;}
        mixer.stopAllAction();mixer.uncacheRoot(root);body.skeleton.dispose();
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
}
