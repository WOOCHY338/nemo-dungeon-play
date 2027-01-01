import { ViewModel,gripOf } from './viewmodel.js';
import { STRIDE } from './model-library.js';
import { lift } from '../shared/pavement.js';
import * as T from '../lib/three.module.js';
import { guardian,dressed,GUARDIANS } from './guardians.js';
import { MODELS, SPECIES, monsterSpec } from '../shared/catalog.js';
import { config } from '../shared/balance-config.js';
import { forward } from '../shared/attacks.js';
import { Telegraph } from './telegraph.js';
import { shape,METAL } from './cyber.js';
import { reducedMotion } from './effects.js';
import { appearance } from '../shared/appearance.js';

const COMBAT=new Map(MODELS.map(id=>[id,monsterSpec(id)]));
const DEFAULT_COMBAT={range:2.34,windup:43};
export const combatOf=m=>COMBAT.get(m.base)??COMBAT.get(m.model)??DEFAULT_COMBAT;
// 몬스터 앞쪽 ±60도. 서버 판정(room.mjs)과 같은 모양이다. 앞은 -Z다.
export const ATTACK_HALF_ANGLE=Math.PI/3;
export const monsterClip=(state,age,hitAge,windup=43)=>state.hp<=0?['death',Math.min(1,age/.8)]:hitAge<.22?['hit',hitAge/.22]:state.phase==='windup'?['attack',Math.min(.6,age/(windup/60)*.6)]:state.phase==='dash'?['walk',(age*2.6)%1]:state.phase==='recovery'&&age<.3?['attack',.7+age]:['walk','return'].includes(state.phase)?['walk',age%1]:['idle',(age/2)%1];
// 뛰어드는 공격은 예고의 마지막 38%에 날아가고, 던지거나 쏜 것은 예고가 끝나는 순간 닿는다.
const LEAPS=new Set(['leap','hop']),AIR=.62,THROW={lob:.4,shot:.84};
const bright=world=>world.matOpaque.color;
// 제로(look:'zero')는 주인공 모델이라 동작이 더 많다. 공격 모양에 맞는 동작을 고르고, 쓰러지면 사라지지 않고 누워 있는다.
const ZERO_EYE={y:1.603,z:.158};
const ZERO_SWING={slam:'attack-twohand',ring:'attack-twohand',arms:'attack-twohand',rush:'attack-thrust',vines:'attack-thrust',leap:'jump',hop:'jump'};
export const zeroClip=(state,age,hitAge,windup,kind)=>{
  if(state.hp<=0)return ['death',Math.min(1,age/1.1)];if(state.phase==='dash')return ['run',(age*1.6)%1];
  const [clip,time]=monsterClip(state,age,hitAge,windup);return clip==='attack'?[ZERO_SWING[kind]??clip,time]:[clip,time];
};
const lerpAngle=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
// 휘두른 자리의 초승달과 창이 지나간 줄기. 카메라에 붙여 앞을 살짝 들어 올려서 납작한 선이 아니라 면으로 보이게 한다.
const SLASH_STEPS=32;
// 띠 하나: at(t)가 [바깥, 밝은 줄, 안쪽] 세 점을 준다. along은 휘두른 차례, glow는 밝은 줄에서 1이고 가장자리에서 0이다.
function ribbon(at){const p=[],along=[],glow=[],index=[];for(let i=0;i<=SLASH_STEPS;i++){const t=i/SLASH_STEPS;at(t).forEach((v,j)=>{p.push(...v);along.push(t);glow.push(j===1?1:0);});if(i)for(const j of[0,1]){const a=(i-1)*3+j,b=i*3+j;index.push(a,a+1,b,b,a+1,b+1);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('along',new T.Float32BufferAttribute(along,1));g.setAttribute('glow',new T.Float32BufferAttribute(glow,1));g.setIndex(index);return g;}
const streak=(length,width)=>ribbon(t=>{const w=width*Math.sin(Math.PI*t**1.7),z=-.7-t*length;return [[-w,0,z],[0,0,z],[w,0,z]];});
const crescent=(reach,half,width)=>ribbon(t=>{const a=Math.PI/2-half+t*half*2,w=width*Math.sin(Math.PI*Math.min(1,t*1.04))**.7;return [reach,reach-w*.16,reach-w].map(r=>[Math.cos(a)*r,0,-Math.sin(a)*r]);});
// 머리 쪽이 가장 밝고 꼬리로 갈수록 스르르 사라진다.
const SLASH_VERT='attribute float along,glow;varying float vA,vG;void main(){vA=along;vG=glow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const SLASH_FRAG=`varying float vA,vG;uniform float uHead,uTail,uAlpha;uniform vec3 uColor;
void main(){float a=smoothstep(uTail,uHead+.02,vA)*(1.0-smoothstep(uHead-.06,uHead,vA))*vG*vG;if(a<.004)discard;gl_FragColor=vec4(mix(uColor,vec3(1.0),vG*vG*vG*.45),a*uAlpha);
#include <colorspace_fragment>
}`;
export class CombatModels {
  constructor({scene,camera,world,library}) {
    Object.assign(this,{scene,camera,world,library});this.monsters=new Map();this.time=0;if(camera.parent===null)scene.add(camera);
    this.weapon=new T.Group();this.weapon.position.set(.35,-.42,-.65);this.weapon.scale.setScalar(.65);
    // Cutting edges point +X. Turn them toward camera forward (-Z),
    // keeping the broad faces lateral and the existing camera-space pitch swing.
    this.weapon.rotation.order='YXZ';this.weapon.rotation.y=Math.PI/2;this.arm=new T.Group();this.arm.add(this.weapon);this.hands=new ViewModel(this.arm,this.weapon,library);this.sheath=new T.Group();this.weapon.add(this.sheath);camera.add(this.arm);this.combo=0;this.slashKind='sword';
    this.weaponId=null;
    this.blobGeometry=new T.CircleGeometry(1,16);this.blobGeometry.rotateX(-Math.PI/2);
    this.blobMaterial=new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    // 공격 예고: 옅은 부채꼴이 닿는 범위 전체이고, 진한 부채꼴이 다 차면 공격이 나간다.
    this.warningGeometry=new T.CircleGeometry(1,24,Math.PI/2-ATTACK_HALF_ANGLE,ATTACK_HALF_ANGLE*2);this.warningGeometry.rotateX(-Math.PI/2);
    const warn=opacity=>new T.MeshBasicMaterial({color:0xe23d1f,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,toneMapped:false,fog:false});
    this.warningMaterial=warn(.34);this.warningFillMaterial=warn(.5);this.onWindup=null;this.onLand=null;this.onDash=null;
    this.box=new T.BoxGeometry(1,1,1);this.missileMaterials={shot:new T.MeshBasicMaterial({color:0xf3e3bd}),lob:new T.MeshBasicMaterial({color:0xb06bd6})};
    this.slashMaterial=new T.ShaderMaterial({uniforms:{uHead:{value:0},uTail:{value:0},uAlpha:{value:0},uColor:{value:new T.Color()}},vertexShader:SLASH_VERT,fragmentShader:SLASH_FRAG,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false});
    this.slashShapes={sword:crescent(2.2,.95,.62),axe:crescent(2.2,1.25,.8),hammer:crescent(2.2,1,1),spear:streak(3.6,.16)};this.heavy=false;this.wind=0;
    this.slash=new T.Mesh(this.slashShapes.sword,this.slashMaterial);this.slash.rotation.order='YXZ';this.slash.frustumCulled=false;this.slash.renderOrder=40;this.slash.visible=false;this.slashAt=-10;camera.add(this.slash);
    this.crownMaterial=new T.MeshBasicMaterial({color:METAL.light});this.gemMaterial=new T.MeshBasicMaterial({color:METAL.purple});this.gearMaterial=new T.MeshBasicMaterial({vertexColors:true});
  }
  // 우두머리 머리 위의 왕관: 도는 고리에 강철 기둥과 네온 조각. 어느 몬스터 모델이든 같은 모양을 쓴다.
  crown(size){
    const g=new T.Group(),add=(x,y,z,w,h,d,m)=>{const b=new T.Mesh(this.box,m);b.position.set(x,y,z);b.scale.set(w,h,d);g.add(b);};
    for(const s of [-1,1]){add(s*.42,.12,0,.16,.24,1,this.crownMaterial);add(0,.12,s*.42,1,.24,.16,this.crownMaterial);for(const t of [-1,1])add(s*.42,.36,t*.42,.18,.3,.18,this.crownMaterial);add(0,.34,s*.42,.18,.22,.18,this.gemMaterial);}
    const ring=new T.Mesh(shape('crown-ring',p=>p.ring(0,0,0,.95,.2)),this.gearMaterial);ring.rotation.x=Math.PI/2;g.add(ring);g.scale.setScalar(size);return g;
  }
  // 또 다른 나: 주인공 모델에 검은 옷(9번)을 입히고 살빛을 어둡게 한다. 눈, 가슴, 발밑은 붉게 빛난다. 얼굴은 library.zeroLook이 있으면 그 얼굴이다.
  // friend면 함께 다니는 제로라서 붉은빛 대신 푸른빛이 난다. boss가 'chairman'이면 기억 회사의 회장이다.
  zero(friend=false,boss=''){
    const chair=boss==='chairman',lib=this.library,actor=lib.actor('player'),skin=lib.material(actor.entry.texture),held=lib.weapons.make(chair?'hammer':'sword',6),lights=[],bones={},{update,drop}={update:actor.updateMaterial,drop:actor.dispose},dark=friend?new T.Color(.72,.76,.86):chair?new T.Color(1,.94,.9):new T.Color(.42,.34,.42);
    const hue=friend?0x38e0ff:chair?0xffc23a:0xff2038,glows=this.zeroGlows??={},{glow,halo}=glows[hue]??={glow:new T.MeshBasicMaterial({color:hue,toneMapped:false,fog:false}),halo:new T.MeshBasicMaterial({color:hue,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false})};this.zeroRing??=new T.RingGeometry(.5,.72,24).rotateX(-Math.PI/2);
    for(const m of actor.meshes)if(m.name.startsWith('Base_Weapon')||m.name.startsWith('Equip_'))m.visible=false;
    lib.applyAppearance(actor,chair?{face:16,color:5}:{face:appearance(lib.zeroLook).face,color:9},{});
    // 고르지 않은 얼굴과 장비는 다시 쓸 일이 없으니 떼어 낸다.
    for(let i=actor.meshes.length;i--;)if(!actor.meshes[i].visible){actor.meshes[i].removeFromParent();actor.meshes.splice(i,1);}
    actor.root.traverse(o=>{if(o.isBone)bones[o.name.replace(/_\d+$/,'')]??=o;});actor.sample('idle',0);actor.root.updateMatrixWorld(true);
    // 자리는 모델 좌표(위 +y, 앞 +z)로 적고, 뼈를 따라 움직이게 매단다.
    const hang=(bone,o)=>{const pivot=new T.Group();pivot.matrixAutoUpdate=false;pivot.matrix.copy(bone.matrixWorld).invert();pivot.add(o);bone.add(pivot);},lamp=(bone,x,y,z,w,h,d)=>{const b=new T.Mesh(this.box,glow);b.position.set(x,y,z);b.scale.set(w,h,d);hang(bone,b);lights.push(b);};
    const head=bones.head,chest=bones.chest??bones.torso??bones.spine,hand=bones.hand_R??bones.arm_R;
    if(chair&&head){const hat=new T.Mesh(shape('chair-hat',p=>p.tube(0,1.93,.01,.3,.035,0x201a30,{sides:20}).tube(0,2.1,.01,.19,.34,0x201a30,{sides:18,top:.17}).tube(0,1.98,.01,.196,.07,0xffc23a,{sides:18}).box(.07,ZERO_EYE.y,ZERO_EYE.z+.01,.1,.1,.012,0xffe9a0)),lib.metal.current);hang(head,hat);this.hats=[hat];}else if(head)for(const s of[-1,1])lamp(head,s*.069,ZERO_EYE.y,ZERO_EYE.z,.05,.034,.02);if(chest)lamp(chest,0,1.12,.2,.1,.1,.04);
    if(hand){held.position.set(-.29,.815,.025);held.rotation.x=Math.PI/2;held.scale.setScalar(1.3);hang(hand,held);}
    const ring=new T.Mesh(this.zeroRing,halo);ring.position.y=.04;actor.root.add(ring);
    const cloth=/^(Tint_|Outfit_)/;
    actor.updateMaterial=(brightness=1,hit=false)=>{update(brightness,hit);lib.tint(skin,brightness,hit);if(!hit)for(const m of[skin.basic,skin.high])m.color.multiply(dark);for(const m of actor.meshes)if(!cloth.test(m.name))m.material=lib.high?skin.high:skin.basic;lib.weapons.update(held,lib.high,this.time);ring.scale.setScalar(1+Math.sin(this.time*3)*.12);};
    actor.dispose=()=>{drop();skin.basic.dispose();skin.high.dispose();lib.materials.delete(skin);};
    return actor;
  }
  // 몬스터의 몸. human은 주인공의 동작을 쓰는 사람 모습, stay는 쓰러져도 사라지지 않는 것이다.
  body(m){
    const look=m.look??SPECIES[m.base]?.look;if(look==='zero'||look==='chairman')return Object.assign(this.zero(false,look),{human:true,stay:true});
    const beast=look==='tiger'?'whitetiger':look;if(GUARDIANS.includes(beast))return Object.assign(guardian(this.library,beast),{human:false,stay:m.boss&&!m.sea});
    const id=SPECIES[m.base]?.model??m.model,model=look?dressed(this.library,id,look):this.library.actor(m.model);return Object.assign(model,{human:false,stay:false,flies:id.endsWith('cave-bat')});
  }
  // 함께 다니는 친구들. 규칙은 1초에 스무 번 자리를 알려 주고 여기서는 그 사이를 잇는다.
  friends(list,dt){
    const all=this.pals??=new Map();for(const [kind,a]of all)if(!list.some(f=>f.kind===kind)){a.model.dispose();this.scene.remove(a.root);all.delete(kind);}
    if(!this.library.templates.has('player'))return;
    for(const f of list){
      let a=all.get(f.kind);if(!a){const model=f.kind==='zero'?this.zero(true):guardian(this.library,'friend'),root=new T.Group(),{min,max}=model.entry.bounds;model.root.scale.setScalar((f.kind==='zero'?1.8:2.5)/(max[1]-min[1]));root.add(model.root);root.position.set(f.x,f.y,f.z);this.scene.add(root);a={root,model,yaw:f.yaw,clip:'idle',at:0,walk:0};all.set(f.kind,a);}
      const p=a.root.position,k=1-Math.exp(-dt*12),x=p.x,z=p.z;if(Math.hypot(f.x-p.x,f.z-p.z)>10)p.set(f.x,f.y,f.z);else{p.x+=(f.x-p.x)*k;p.y+=(lift(f.x,f.y,f.z)-p.y)*k;p.z+=(f.z-p.z)*k;}a.yaw=lerpAngle(a.yaw,f.yaw,k);a.model.root.rotation.y=a.yaw+Math.PI;
      if(a.clip!==f.clip){a.clip=f.clip;a.at=this.time;}const big=f.kind==='zero'?1:2.1;a.walk=(a.walk+Math.hypot(p.x-x,p.z-z)/((f.clip==='run'?2.7:STRIDE)*big))%1;
      const d=Math.hypot(p.x-this.camera.position.x,p.z-this.camera.position.z);a.root.visible=d>.75;if(!a.root.visible)continue;
      a.model.glide(f.clip,f.clip==='walk'||f.clip==='run'?a.walk:f.clip==='attack'?Math.min(1,(this.time-a.at)/.5):(this.time/2)%1,dt);a.model.updateMaterial(bright(this.world));
    }
  }
  async load(){return this.library.load();}
  setQuality(high){this.library.setQuality(high);}
  remove(id){const a=this.monsters.get(id);if(!a)return;a.model.dispose();this.scene.remove(a.root);this.clearTele(a);this.monsters.delete(id);}
  clearTele(a){a.tele?.dispose();a.tele=null;if(a.missile){this.scene.remove(a.missile);a.missile=null;}}
  clear(){for(const id of this.monsters.keys())this.remove(id);this.friends([],0);}
  update(list,dt,player) {
    this.time+=dt;const seen=new Set();this.camera.updateMatrix();const view=(this.view??=new T.Frustum()).setFromProjectionMatrix((this.lens??=new T.Matrix4()).copy(this.camera.matrix).invert().premultiply(this.camera.projectionMatrix)),ball=this.ball??=new T.Sphere();
    for(const m of list){
      seen.add(m.id);let a=this.monsters.get(m.id);
      if(a&&(a.generation!==m.generation||a.id!==m.model||a.look!==m.look)){this.remove(m.id);a=null;}
      if(!a){
        const model=this.body(m),zero=model.human||model.even,bat=model.flies,root=new T.Group(),blob=new T.Mesh(this.blobGeometry,this.blobMaterial),warning=new T.Mesh(this.warningGeometry,this.warningMaterial),fill=new T.Mesh(this.warningGeometry,this.warningFillMaterial);warning.add(fill);fill.position.y=.015;
        root.add(model.root,blob,warning);this.scene.add(root);
        const [min,max]=[model.entry.bounds.min,model.entry.bounds.max],scale=m.height/(bat?1.44:(max[1]-min[1]));
        const lift=bat?.8*scale:0;
        const height=m.height-lift,wide=Math.max(max[0]-min[0],max[2]-min[2]);
        model.root.scale.set(m.width/wide,height/(max[1]-min[1]),m.width/wide);model.root.position.y=lift-min[1]*model.root.scale.y;
        if(zero)model.root.scale.setScalar(m.height/(max[1]-min[1])); // 사람 모습이 눌리지 않게 가로세로를 같이 줄인다
        blob.scale.setScalar(m.width*.55);warning.scale.setScalar(combatOf(m).range);warning.position.y=.05;blob.position.y=.02;
        a={root,model,blob,warning,fill,id:m.model,look:m.look,generation:m.generation,phase:m.phase,hp:m.hp,phaseAt:this.time,hitAt:-10,lastSample:-1,position:new T.Vector3(m.x,m.y,m.z),yaw:m.yaw,from:{x:m.x,y:m.y,z:m.z,yaw:m.yaw},to:{x:m.x,y:m.y,z:m.z,yaw:m.yaw},toAt:this.time,span:.05,daze:null,size:model.root.scale.clone(),fling:null,landed:m.landed??0,crown:null,tele:null,missile:null,lastTele:null};this.monsters.set(m.id,a);
        if(m.boss&&!zero&&!m.sea){a.crown=this.crown(Math.max(.7,m.width*.42));root.add(a.crown);}
      }
      if(a.phase!==m.phase||(a.hp>0&&m.hp<=0)){a.phase=m.phase;a.phaseAt=this.time;if(m.phase==='windup'&&m.hp>0)this.onWindup?.(m);}
      if(m.hp<a.hp){if(m.hp>0)a.hitAt=this.time;const dx=m.x-player.pos.x,dz=m.z-player.pos.z,d=Math.hypot(dx,dz)||1;a.fling={x:dx/d,z:dz/d};}a.hp=m.hp;
      this.glide(a,m);
      a.root.position.copy(a.position);a.root.position.y=lift(a.position.x,a.position.y,a.position.z);a.model.root.rotation.y=a.yaw+Math.PI;
      const age=this.time-a.phaseAt;this.telegraph(a,m,age);if(a.crown){a.crown.visible=m.hp>0;a.crown.position.y=m.height+.12+Math.sin(this.time*2)*.05;a.crown.rotation.y=a.yaw;}
      const hitAge=this.time-a.hitAt,distance=Math.hypot(a.position.x-player.pos.x,a.position.y-player.pos.y,a.position.z-player.pos.z);
      const interval=distance<12?0:distance<28?1/30:1/15;
      this.recoil(a,m,hitAge,age);this.stun(a,m);
      // 화면 밖의 몬스터는 자세를 계산하지도 그리지도 않는다.
      ball.center.copy(a.root.position);ball.center.y+=m.height/2;ball.radius=m.height+m.width+1.5+(m.phase==='windup'&&!m.tele?combatOf(m).range:0);const shown=view.intersectsSphere(ball);a.root.visible=a.root.matrixWorldAutoUpdate=shown;if(!shown){a.lastSample=-1;continue;}
      if(this.time-a.lastSample>=interval){{const wind=m.tele?.wind??combatOf(m).windup;a.model.sample(...this.beast(a,m,a.model.human?zeroClip(m,age,hitAge,wind,(m.tele??a.lastTele)?.kind):monsterClip(m,age,hitAge,wind)));}a.lastSample=this.time;}
      a.model.root.visible=m.hp>0||age<.8||a.model.stay;
      a.model.updateMaterial(bright(this.world),hitAge<.09);
      a.blob.visible=this.library.high&&m.hp>0&&!m.sea;
      a.warning.visible=m.hp>0&&m.phase==='windup'&&!m.tele;if(a.warning.visible){a.warning.rotation.y=m.yaw;a.fill.scale.setScalar(Math.max(.05,Math.min(1,age/(combatOf(m).windup/60))));}
      if(a.blob.visible||a.warning.visible){const g=this.world.floorBelow(m.x,m.y+.1,m.z);const y=g==null?0:g-lift(a.position.x,a.position.y,a.position.z);a.blob.position.y=y+.02;a.warning.position.y=y+.05;}
    }
    for(const id of this.monsters.keys())if(!seen.has(id))this.remove(id);
    this.updateArc();
  }
  // 기계 짐승은 달려들 때 뛰고, 뛰어들 때 몸을 뻗는다
  beast(a,m,[clip,time]){if(a.model.pose!=='tiger'||m.hp<=0)return [clip,time];const kind=(m.tele??a.lastTele)?.kind;return m.phase==='dash'?['run',(this.time*2.2)%1]:clip==='attack'&&LEAPS.has(kind)&&time>.37?['jump',0]:clip==='walk'?['walk',(this.time*.9)%1]:[clip,time];}
  // 몬스터 자리는 1초에 약 20번만 새로 온다. 받은 자리 사이를 같은 빠르기로 이어서 뚝뚝 끊기지 않게 한다.
  glide(a,m){
    const {from,to}=a;
    if(m.x!==to.x||m.y!==to.y||m.z!==to.z||m.yaw!==to.yaw){
      const jump=Math.hypot(m.x-a.position.x,m.z-a.position.z)>8;Object.assign(from,jump?{x:m.x,y:m.y,z:m.z,yaw:m.yaw}:{x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.yaw});
      a.span=Math.max(.035,Math.min(.1,this.time-a.toAt));a.toAt=this.time;Object.assign(to,{x:m.x,y:m.y,z:m.z,yaw:m.yaw});
    }
    const k=Math.min(1,(this.time-a.toAt)/a.span);a.position.set(from.x+(to.x-from.x)*k,from.y+(to.y-from.y)*k,from.z+(to.z-from.z)*k);a.yaw=lerpAngle(from.yaw,to.yaw,k);
  }
  // 기절한 동안 머리 위에서 고리가 돈다.
  stun(a,m){
    const on=m.dazed&&m.hp>0;if(on&&!a.daze){a.daze=new T.Mesh(shape('crown-ring',p=>p.ring(0,0,0,.95,.2)),this.gearMaterial);a.daze.scale.setScalar(Math.max(.35,m.width*.4));a.root.add(a.daze);}
    if(!a.daze)return;a.daze.visible=!!on;a.daze.position.y=m.height+(m.boss?.8:.3);a.daze.rotation.set(Math.PI/2+Math.sin(this.time*3)*.2,0,this.time*4);
  }
  // 맞으면 납작해졌다 돌아오고, 쓰러지면 맞은 쪽으로 날아간다. 보이는 것만 바뀌고 자리는 규칙이 정한다.
  recoil(a,m,hit,age){
    const body=a.model.root,f=a.fling,s=a.size;body.scale.copy(s);if(!f)return;const calm=reducedMotion();
    if(m.hp>0){if(hit>.24)return;const k=(1-hit/.24)**2,big=m.boss?.4:1;body.scale.set(s.x*(1+.2*k*big),s.y*(1-.22*k*big),s.z*(1+.2*k*big));if(calm)return;a.root.position.x+=f.x*.18*k*big;a.root.position.z+=f.z*.18*k*big;return;}
    if(m.boss||calm)return;const k=Math.min(1,age/.5),out=1-(1-k)**3;a.root.position.x+=f.x*1.7*out;a.root.position.z+=f.z*1.7*out;a.root.position.y+=Math.sin(k*Math.PI)*.75;const w=age>.55?Math.max(.02,1-(age-.55)/.25):1+.12*(1-k);body.scale.set(s.x*w,s.y*w,s.z*w);
  }
  // 공격할 자리를 바닥에 미리 그리고, 뛰어들거나 던지는 모습을 예고가 끝나는 순간에 맞춘다.
  telegraph(a,m,age){
    const t=m.hp>0?m.tele??null:null,slide=m.phase==='dash'&&(m.base??m.model)==='icicle-penguin';
    if(!t){if(a.tele)this.clearTele(a);}
    else{
      // 같은 모양이라도 새로 시작한 예고는 다시 그린다. 스냅숏이 값을 다시 보낼 때만 객체가 바뀐다.
      if(a.tele?.tele!==t){this.clearTele(a);a.tele=new Telegraph(t,(x,y,z)=>this.world.floorBelow(x,y,z,5));this.scene.add(a.tele.root);}
      const k=m.phase==='dash'?1:Math.min(1,age/(t.wind/60)),at=t.parts[0];a.tele.progress(k);
      const air=Math.max(0,(k-AIR)/(1-AIR));
      if(LEAPS.has(t.kind)&&!m.sea){a.root.position.x+=(at.x-a.position.x)*air;a.root.position.y+=(at.y-a.position.y)*air+Math.sin(air*Math.PI)*(m.boss?5:1.9);a.root.position.z+=(at.z-a.position.z)*air;if(k>=1){a.position.set(at.x,at.y,at.z);Object.assign(a.from,{x:at.x,y:at.y,z:at.z});}}
      else if(t.kind==='slam'||t.kind==='ring')a.root.position.y+=Math.sin(air*Math.PI)*1.6;
      if(THROW[t.kind]!==undefined)this.missile(a,m,t,(k-THROW[t.kind])/(1-THROW[t.kind]));
    }
    if(m.phase==='dash')this.onDash?.(m,a.root.position);
    a.model.root.rotation.order='YXZ';a.model.root.rotation.x=slide?1.25:0; // 펭귄은 배로 미끄러진다
    if((m.landed??0)>a.landed){a.landed=m.landed;this.onLand?.(m,a.lastTele);}
    if(t)a.lastTele=t;
  }
  // 화살은 길을 따라 곧게, 포자는 포물선으로 날아간다. k는 0(손을 떠남)에서 1(닿음)까지다.
  missile(a,m,t,k){
    if(k<=0||k>=1)return;const p=t.parts[0],shot=t.kind==='shot';
    if(!a.missile){a.missile=new T.Mesh(this.box,this.missileMaterials[t.kind]);if(shot)a.missile.scale.set(.09,.09,1);else a.missile.scale.setScalar(.42);this.scene.add(a.missile);}
    if(shot){const f=forward(p.yaw),d=p.len*k;a.missile.position.set(p.x+f.x*d,p.y+(p.y1-p.y)*k+1.25,p.z+f.z*d);a.missile.rotation.y=p.yaw;}
    else{const from=m.height;a.missile.position.set(m.x+(p.x-m.x)*k,m.y+from+(p.y-m.y-from)*k+Math.sin(k*Math.PI)*2.6,m.z+(p.z-m.z)*k);a.missile.rotation.set(k*9,k*7,0);}
  }
  // 휘두른 순간. step은 규칙이 알려 준 연속 공격의 몇 번째인지(0 오른쪽, 1 왼쪽, 2 위에서), heavy는 모아치기다.
  swingArc(weapon,step=(this.combo+1)%3,heavy=false){this.combo=heavy?0:step%3;this.heavy=heavy;this.slashAt=this.time;this.slashKind=weapon;this.slash.geometry=this.slashShapes[weapon];this.slashMaterial.uniforms.uColor.value.setHex(heavy?0xffd46a:step===2?0xff7ab8:0x6fdcff);}
  updateArc(){
    const w=this.slashKind,k=(this.time-this.slashAt)/(w==='hammer'?.36:this.heavy?.36:.27),s=this.slash;s.visible=k>=0&&k<1;if(!s.visible)return;
    // 앞부분은 칼끝을 따라 그려지고 뒷부분은 꼬리부터 사라진다.
    const u=this.slashMaterial.uniforms;u.uHead.value=1.06*(1-(1-Math.min(1,k*2.2))**2);u.uTail.value=Math.max(0,(k-.2)/.8)**1.4;
    const side=this.combo===1?-1:1,spear=w==='spear',tilt=spear?0:w==='hammer'?1.25:[.3,.34,1.2][this.combo];
    const down=tilt>1;s.position.set(spear?.22:down?.95:0,spear?-.34:down?-.35:-.82,down?.1:-.1);const big=this.heavy?1.22:1;s.scale.set(side*big,1,big);s.rotation.set(spear?.06:down?.1:.42,spear?.05:down?.42:0,-tilt*side);u.uAlpha.value=(this.heavy?.62:.44)*(1-k*k);
  }
  // swing은 1(방금 휘두름)에서 0(제자리)까지 줄어든다.
  // charge는 모아치기를 모은 정도(0~1)다.
  updateWeapon(self,visible,swing,charge=0,dt=1/60,player=null) {
    this.wind+=((swing>0?0:charge)-this.wind)*(1-Math.exp(-dt*14));
    this.weapon.visible=visible&&!!this.library.items;this.arm.visible=this.weapon.visible;if(!this.weapon.visible){this.hands.draw=0;return;}
    const p=self.progress,id=p.weapon+p.gear[p.weapon],{weapons}=this.library;
    if(id!==this.weaponId){this.weaponId=id;this.sheath.clear();this.sheath.add(weapons.make(p.weapon,p.gear[p.weapon]));this.hands.raise();}
    this.hands.dress(p.appearance,p.weapon);
    this.library.tint(weapons.pair,bright(this.world));weapons.update(this.sheath.children[0],this.library.high,this.time);
    // 빠르게 내지르고(앞 35%) 천천히 되돌아온다.
    const k=1-swing,out=k<.35?1-(1-k/.35)**3:1,back=k<.35?0:(k-.35)/.65,ease=back*back*(3-2*back),hold=swing>0?out*(1-ease):0,side=this.combo===1?-1:1,{arm,weapon}=this;
    let sweep=0,pitch=0,roll=0,reach=0,lift=0;
    if(p.weapon==='spear'){pitch=-1.35*hold;reach=.55*hold;lift=.12*hold;}
    else if(p.weapon==='hammer'){pitch=-1.75*hold;reach=.28*hold;lift=(swing>0&&k<.2?.35*(1-k/.2):0)-.05*hold;sweep=.28*hold;}
    else if(this.combo===2){pitch=-1.6*hold;sweep=.3*hold;reach=.2*hold;lift=swing>0&&k<.2?.25*(1-k/.2):0;}
    else{pitch=-1.15*hold;sweep=side*(swing>0?(-.5*(1-out)+.85*out)*(1-ease):0);roll=side*.75*hold;reach=.16*hold;}
    const wind=this.wind;pitch+=.55*wind;sweep-=.32*wind;lift+=.16*wind;reach-=.16*wind;if(this.heavy&&swing>0){sweep*=1.5;reach+=.12*hold;}
    // 쉴 때는 무기를 비스듬히 들어 넓은 면이 보이고, 휘두르는 동안에는 날이 나가는 쪽을 향한다
    const grip=gripOf(p.weapon),rest=1-hold,view=this.hands,[tx,ty,tz]=grip.tilt;view.move(dt,player,this.camera,Math.max(hold,wind));const {offset:o,turn:n}=view;
    arm.rotation.set(n.x,sweep+n.y,n.z);arm.position.copy(o);weapon.position.set(grip.at[0]-(side<0?.18*hold:0),grip.at[1]+lift,grip.at[2]-reach);pitch+=tx*rest;roll+=tz*rest;
    this.pose??=new T.Quaternion();this.euler??=new T.Euler();weapon.quaternion.setFromEuler(this.euler.set(pitch,ty*rest,roll,'XYZ')).multiply(this.pose.setFromAxisAngle(this.axis??=new T.Vector3(0,1,0),Math.PI/2));view.reach(this.library.high);
  }
}

function nametag(nick){const cv=document.createElement('canvas'),c=cv.getContext('2d');cv.width=256;cv.height=48;c.font='bold 25px sans-serif';c.textAlign='center';c.fillStyle='#2b1c16dd';c.fillRect(0,0,256,48);c.fillStyle='white';c.fillText(nick,128,33);const texture=new T.CanvasTexture(cv),material=new T.SpriteMaterial({map:texture,transparent:true,toneMapped:false});const sprite=new T.Sprite(material);sprite.position.y=2.12;sprite.scale.set(1.6,.3,1);return sprite;}
export class RemoteModels {
  constructor(scene,library,world){Object.assign(this,{scene,library,world});this.map=new Map();this.time=0;this.blobGeometry=new T.CircleGeometry(.38,16);this.blobGeometry.rotateX(-Math.PI/2);this.blobMaterial=new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});}
  setLit(factory){this.library.setQuality(!!factory);}
  add(p){
    if(this.map.has(p.id))return;
    const model=this.library.actor('player'),group=new T.Group(),tag=nametag(p.nick),items=new T.Group(),itemPair=this.library.material('item-atlas.png'),blob=new T.Mesh(this.blobGeometry,this.blobMaterial);group.add(model.root,tag,blob);this.scene.add(group);
    // The released hero's reference height is ~1.9m; match the current 1.8m body.
    const bounds=model.entry.bounds;model.root.scale.setScalar(1.8/(bounds.max[1]-bounds.min[1]));
    model.root.traverse(o=>{if(o.isMesh){if(o.name==='Base_Weapon'||o.name.startsWith('Equip_'))o.visible=false;}});
    const bones=new Map();model.root.traverse(o=>{if(o.isBone)bones.set(o.name,o);});
    model.sample('idle',0);model.root.updateMatrixWorld(true);
    const binds=new Map([...bones].map(([name,b])=>[name,new T.Matrix4().copy(b.matrixWorld).invert().multiply(model.root.matrixWorld)]));
    model.root.add(items);
    group.position.set(p.x,p.y,p.z);
    this.map.set(p.id,{group,model,tag,items,itemPair,blob,bones,binds,target:p,position:new T.Vector3(p.x,p.y,p.z),yaw:p.yaw||0,swings:p.swings||0,hp:p.hp,phaseAt:this.time,strikeAt:-10,hitAt:-10,deadAt:-10,equipmentKey:'',gearMeshes:[],held:null});
  }
  applyTick(players){for(const p of players){const a=this.map.get(p.id);if(!a)continue;if(p.swings>a.swings)a.strikeAt=this.time;if(p.hp<a.hp)a.hitAt=this.time;if(p.hp<=0&&a.hp>0)a.deadAt=this.time;a.swings=p.swings;a.hp=p.hp;a.target=p;}}
  equipment(a){
    const p=a.target,key=JSON.stringify([p.weapon,p.gear,p.appearance]);if(key===a.equipmentKey)return;a.equipmentKey=key;a.items.clear();for(const m of a.gearMeshes){m.traverse(o=>{if(o.userData.ownedGeometry)o.geometry.dispose();});m.removeFromParent();}a.gearMeshes=[];a.held?.removeFromParent();a.held=null;
    const held=this.library.weapons.make(p.weapon||'sword',p.gear?.[p.weapon]||0),hand=a.bones.get('hand_R')||a.bones.get('arm_R');
    if(hand){hand.add(held);const desired=new T.Matrix4().compose(new T.Vector3(-.29,.815,.025),new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0)),new T.Vector3(1.3,1.3,1.3));held.applyMatrix4(new T.Matrix4().copy(a.binds.get(hand.name)).multiply(desired));a.held=held;}
    for(const slot of ['head','chest','feet']){
      const itemId=this.library.resolveItem(slot,p.gear?.[slot]||0);if(!itemId)continue;
      const group=this.library.item(itemId,a.itemPair);
      for(const mesh of [...group.children]){
        const name=slot==='feet'?mesh.userData.bone.replace('leg_','foot_'):mesh.userData.bone,bone=a.bones.get(name);if(!bone)continue;
        // Catalog positions are in the old reference's model space. Adapt to Hero.
        const fit=mesh.geometry.clone(),pos=fit.attributes.position;
        for(let i=0;i<pos.count;i++){
          let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
          if(slot==='head'){x*=.62;z*=.6;y=1.69+(y-1.48)*.66;}
          else if(slot==='chest'&&name==='torso'){x*=.8;z*=.78;y=(y-.666)*.8+.84;}
          else if(slot==='chest'){const pivot=name.endsWith('R')?-.3825:.3825;x=(x-pivot)*.66+(name.endsWith('R')?-.265:.265);z*=.68;y+=.06;}
          else{const s=Math.sign(x)||1;x=s*(.1+(Math.abs(x)-.15)*.68);y*=.84;z*=.94;}
          pos.setXYZ(i,x,y,z);
        }
        fit.applyMatrix4(a.binds.get(name));fit.computeVertexNormals();mesh.geometry=fit;mesh.userData.ownedGeometry=true;bone.add(mesh);a.gearMeshes.push(mesh);
      }
    }
    this.library.applyAppearance(a.model,p.appearance,p.gear);
    for(const mesh of a.model.meshes){const match=/^Equip_(hands|legs)_(\d)_/.exec(mesh.name);if(match)mesh.visible=Number(match[2])===Math.min(3,p.gear?.[match[1]]||0);}
  }
  update(dt){
    this.time+=dt;for(const a of this.map.values()){
      const p=a.target,old=a.position.clone(),k=1-Math.exp(-dt*12);a.position.lerp(new T.Vector3(p.x,p.y,p.z),k);a.yaw=lerpAngle(a.yaw,p.yaw,k);a.group.position.copy(a.position);a.model.root.rotation.y=a.yaw+Math.PI;
      const speed=dt>0?Math.hypot(a.position.x-old.x,a.position.z-old.z)/dt:0,attack=this.time-a.strikeAt,hit=this.time-a.hitAt;
      let clip='idle',t=this.time/2%1;
      if(p.hp<=0){clip='death';t=Math.min(1,(this.time-a.deadAt)/.8);}
      else if(attack<.45){clip='attack';t=attack/.45;}
      else if(hit<.22){clip='hit';t=hit/.22;}
      else if(p.onGround===false){clip=p.vy>0?'jump':'fall';t=.5;}
      else if(speed>.1){clip=speed>2.6?'run':'walk';t=a.pace=((a.pace??0)+speed*dt/(clip==='run'?2.7:STRIDE))%1;} // 나아간 거리만큼 발을 옮긴다
      // Capture the bind pose before attaching catalog pieces; thereafter reuse it.
      this.equipment(a);a.model.glide(clip,t,dt);a.model.updateMaterial(bright(this.world),hit<.12);this.library.tint(a.itemPair,bright(this.world));this.library.tint(this.library.weapons.pair,bright(this.world));if(a.held)this.library.weapons.update(a.held,this.library.high,this.time);
      for(const m of a.gearMeshes)m.traverse(o=>{if(o.isMesh)o.material=this.library.high?a.itemPair.high:a.itemPair.basic;});
      const head=a.bones.get('head');if(head&&Number.isFinite(p.pitch))head.rotation.x-=p.pitch;
      const ground=this.world.floorBelow(a.position.x,a.position.y+.1,a.position.z),height=ground==null?4:a.position.y-ground;a.blob.visible=this.library.high&&height<4&&p.hp>0;a.blob.position.y=(ground??a.position.y)-a.position.y+.02;a.blob.scale.setScalar(Math.max(0,1-height/4));
    }
  }
  remove(id){const a=this.map.get(id);if(!a)return;for(const m of a.gearMeshes)m.traverse(o=>{if(o.userData.ownedGeometry)o.geometry.dispose();});a.tag.material.map.dispose();a.tag.material.dispose();a.itemPair.basic.dispose();a.itemPair.high.dispose();this.library.materials.delete(a.itemPair);a.model.dispose();this.scene.remove(a.group);this.map.delete(id);}
  clear(){for(const id of this.map.keys())this.remove(id);}
}
