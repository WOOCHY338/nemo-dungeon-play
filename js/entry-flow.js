import * as T from '../lib/three.module.js';
import { appearance, readCharacter, writeCharacter, normalizeName, validName } from '../shared/appearance.js';
const $=id=>document.getElementById(id);

class CharacterPreview {
  constructor(library,host){
    this.library=library;this.host=host;this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(33,1,.1,30);this.camera.position.set(0,1.15,4.8);this.camera.lookAt(0,1,0);
    this.renderer=new T.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=T.SRGBColorSpace;host.append(this.renderer.domElement);
    this.actor=library.actor('player');this.actor.root.scale.setScalar(.93);this.scene.add(this.actor.root);this.yaw=.18;this.time=0;this.elapsed=0;
    this.base=new T.MeshLambertMaterial({map:library.textures.get('player-pixels.png')});this.cloth=new T.MeshLambertMaterial({vertexColors:true});
    this.scene.add(new T.HemisphereLight(0xffffff,0xa6a18c,2));const light=new T.DirectionalLight(0xfff2d8,2.3);light.position.set(-3,5,4);this.scene.add(light);
    const canvas=this.renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','캐릭터 3D 미리보기');canvas.setAttribute('role','img');
    let drag=null;canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(drag===null)return;this.yaw+=(e.clientX-drag)*.012;drag=e.clientX;});for(const type of ['pointerup','pointercancel'])canvas.addEventListener(type,()=>drag=null);
    canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();this.yaw+=e.code==='ArrowLeft'?-.3:.3;}});
    this.resize=new ResizeObserver(()=>{const r=host.getBoundingClientRect();if(r.width&&r.height){const height=Math.max(1,r.height-56);this.renderer.setSize(r.width,r.height);this.renderer.setViewport(0,56,r.width,height);this.camera.aspect=r.width/height;this.camera.updateProjectionMatrix();}});this.resize.observe(host);
  }
  look(value){this.library.applyAppearance(this.actor,value);for(const mesh of this.actor.meshes){if(mesh.name==='Base_Weapon'||mesh.name.startsWith('Equip_'))mesh.visible=false;mesh.material=this.base;}this.actor.outfit.solid.material=this.cloth;}
  render(dt){this.time+=dt;this.elapsed+=dt;if(this.elapsed<1/30)return;this.elapsed=0;this.actor.sample('idle',this.time/2%1);this.actor.root.rotation.y=this.yaw;this.renderer.render(this.scene,this.camera);}
}

export class EntryFlow {
  constructor({library,onStart,onEdit,onEditing}){
    Object.assign(this,{library,onStart,onEdit,onEditing});this.store=(()=>{try{return localStorage;}catch{return null;}})();this.character=readCharacter(this.store);this.choice=appearance(this.character?.appearance);this.phase='loading';this.editing=false;this.busy=false;
    $('start').onclick=()=>this.start();$('retry-entry').onclick=()=>this.boot();$('edit-character').onclick=()=>this.openEditor();$('cancel-character').onclick=()=>this.cancel();
    $('join-form').addEventListener('submit',e=>{e.preventDefault();if(!e.isComposing)this.create();});
    $('nickname').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.isComposing)e.preventDefault();});
    $('rotate-left').onclick=()=>{this.preview.yaw-=.4;};$('rotate-right').onclick=()=>{this.preview.yaw+=.4;};
    for(const gender of ['male','female'])$('gender-'+gender).onclick=()=>{this.choice.face=(gender==='female'?10:0)+this.choice.face%10;this.drawChoices();};
    $('entry').addEventListener('keydown',e=>{if(e.code==='Escape'&&this.editing){e.preventDefault();this.cancel();}});
  }
  show(phase){this.phase=phase;$('entry').hidden=false;for(const[id,value]of[['entry-loading','loading'],['join-form','create'],['entry-welcome','welcome'],['entry-error','error']])$(id).hidden=value!==phase;$('entry').dataset.phase=phase;if(phase==='welcome'){$('character-name').textContent=this.character?.name||'';$('start-status').textContent='';}if(phase==='create')requestAnimationFrame(()=>{if(!globalThis.matchMedia?.('(any-pointer:coarse)').matches)$('nickname').focus();});}
  async boot(){
    this.show('loading');$('entry-load-progress').value=0;$('entry-load-percent').textContent='0%';
    try{await this.library.load(value=>{const percent=Math.min(100,Math.floor(value*100));$('entry-load-progress').value=percent;$('entry-load-percent').textContent=percent+'%';});
      this.character=readCharacter(this.store);if(this.character)this.show('welcome');else this.openEditor(false);
    }catch(e){this.show('error');$('load-error').textContent='게임을 불러오지 못했어요.';}
  }
  openEditor(editing=true){
    if(this.busy)return;this.editing=editing;this.choice=appearance(this.character?.appearance);this.onEditing?.(true);this.show('create');
    let oldName='';try{oldName=this.store?.getItem('nd-world-v1-name')||'';}catch{}
    $('nickname').value=this.character?.name||oldName;$('nickname').readOnly=editing;$('create-title').textContent=editing?'캐릭터 바꾸기':'캐릭터 만들기';$('create-character').textContent=editing?'저장하기':'캐릭터 만들기';$('cancel-character').hidden=!editing;$('entry-status').textContent='';
    this.preview??=new CharacterPreview(this.library,$('character-preview'));this.drawChoices();
  }
  drawChoices(focusGroup=null){
    const catalog=this.library.heroCatalog,gender=this.choice.face>=10?'female':'male';for(const g of ['male','female'])$('gender-'+g).setAttribute('aria-pressed',String(g===gender));
    $('face-options').replaceChildren();for(const face of catalog.faces.filter(f=>f.gender===gender)){const b=document.createElement('button');b.type='button';b.className='face-choice';b.setAttribute('aria-label',face.name);b.setAttribute('aria-pressed',String(this.choice.face===face.id));const img=new Image();img.src=new URL('../assets/entry/face-'+String(face.id).padStart(2,'0')+'.png',import.meta.url).href;img.alt='';b.append(img);b.onclick=()=>{this.choice.face=face.id;this.drawChoices('face');};$('face-options').append(b);}
    $('color-options').replaceChildren();catalog.colors.forEach((color,i)=>{const b=document.createElement('button');b.type='button';b.className='color-choice';b.setAttribute('aria-label',color.name);b.title=color.name;b.setAttribute('aria-pressed',String(this.choice.color===i));const dot=document.createElement('span');dot.style.backgroundColor=color.hex;b.append(dot);b.onclick=()=>{this.choice.color=i;this.drawChoices('color');};$('color-options').append(b);});
    this.preview.look(this.choice);
    if(focusGroup)$(focusGroup+'-options').querySelector('[aria-pressed="true"]')?.focus();
  }
  async create(){
    if(this.busy)return;const name=normalizeName($('nickname').value);if(!validName(name)){$('entry-status').textContent='이름을 1~12자로 입력해 주세요.';$('nickname').focus();return;}
    this.busy=true;$('create-character').disabled=true;$('entry-status').textContent='';
    try{
      const next=writeCharacter(this.store,name,this.choice);
      try{if(this.editing)await this.onEdit(appearance(this.choice));}catch(e){try{writeCharacter(this.store,this.character.name,this.character.appearance);}catch{}throw e;}
      this.character=next;
      if(this.editing){this.editing=false;this.hide();this.onEditing?.(false);}else this.show('welcome');
    }catch(e){$('entry-status').textContent=e.message?.includes('이름')?e.message:'캐릭터를 저장하지 못했어요. 다시 시도해 주세요.';}
    finally{this.busy=false;$('create-character').disabled=false;}
  }
  cancel(){if(this.busy||!this.editing)return;this.choice=appearance(this.character.appearance);this.preview.look(this.choice);this.editing=false;this.hide();this.onEditing?.(false);}
  async start(){if(this.busy||!this.character)return;this.busy=true;$('start').disabled=true;try{await this.onStart(this.character);}finally{this.busy=false;$('start').disabled=false;}}
  error(text){this.show('welcome');$('start-status').textContent=text;}
  // 서버가 이름을 받지 않았을 때: 저장 기록은 그대로 두고 이름만 다시 짓는다.
  rename(text){this.openEditor(false);$('create-title').textContent='이름 바꾸기';$('create-character').textContent='이 이름으로 하기';$('entry-status').textContent=text;}
  hide(){$('entry').hidden=true;}
  accept(value){if(!this.character)return;const next={...this.character,appearance:appearance(value)};try{this.character=writeCharacter(this.store,next.name,next.appearance);}catch{this.character=next;}}
  render(dt){if(this.phase==='create'&&!$('entry').hidden)this.preview?.render(dt);}
}
