// keepers.js — 도시 가게의 주인, 벽에 걸린 무기, 계산대의 약병, 간판. 부딪히거나 규칙에 영향을 주지 않는다.
import * as T from '../lib/three.module.js';
import { townOf } from '../shared/towns.js';
import { WEAPONS } from '../shared/arms.js';
import { shape,METAL } from './cyber.js';
import { Showcase } from './rides.js';
const SIGNS={smith:'무기 사고팔기',store:'부품, 회복약',rides:'오토바이, 하늘 차, 배'};
const bottles=()=>shape('bottles',p=>{[[-1.4,METAL.green],[-.95,METAL.purple],[-.5,METAL.amber],[.95,METAL.green],[1.4,METAL.purple]].forEach(([x,c],i)=>p.tube(x,.16,(i%2)*.16,.13,.3,c).tube(x,.38,(i%2)*.16,.05,.16,METAL.brass));});
const tools=()=>shape('tools',p=>p.box(-1.2,.2,0,.5,.34,.3,METAL.iron).box(-1.2,.42,0,.78,.14,.34,METAL.iron).ring(1.2,.4,0,.28,.12));
export class Keepers{
  constructor({scene,world,library,sign,metal}){Object.assign(this,{scene,world,library,sign,metal});this.root=new T.Group();this.goods=new T.Group();this.root.add(this.goods);scene.add(this.root);this.actors=[];this.arms=[];this.props=[];this.signs=[];this.show3=null;}
  set visible(on){this.root.visible=this.root.matrixWorldAutoUpdate=on;}
  clear(){this.show3?.dispose();this.show3=null;for(const a of this.actors)a.model.dispose();for(const s of this.signs){s.material.map.dispose();s.material.dispose();}this.root.clear();this.goods.clear();this.root.add(this.goods);this.actors=[];this.arms=[];this.props=[];this.signs=[];}
  show(region){
    this.clear();if(!this.library?.templates.has('player'))return;
    for(const s of townOf(region).shops){
      const [fx,fz]=s.facing,turn=Math.atan2(fx,fz),place=(o,a,h,b)=>{o.position.set(s.keeperAt.x+fz*a+fx*b,s.keeperAt.y+h,s.keeperAt.z-fx*a+fz*b);o.rotation.y=turn;(o.isSprite?this.root:this.goods).add(o);return o;};
      const model=this.library.actor('player'),{min,max}=model.entry.bounds;for(const m of model.meshes)if(m.name==='Base_Weapon'||m.name.startsWith('Equip_'))m.visible=false;
      model.root.scale.setScalar(1.8/(max[1]-min[1]));this.library.applyAppearance(model,s.look,{});
      // 고르지 않은 얼굴과 장비는 다시 쓸 일이 없으니 떼어 낸다.
      for(let i=model.meshes.length;i--;)if(!model.meshes[i].visible){model.meshes[i].removeFromParent();model.meshes.splice(i,1);}
      place(model.root,0,0,-.05);this.actors.push({model,turn,at:s.keeperAt});
      if(s.kind==='smith')WEAPONS.forEach((w,i)=>{const m=this.library.weapons.make(w,[1,2,3,4][i]);place(m,-1.8+i*1.2,1.55,-.4);m.scale.setScalar(.95);m.rotation.z=.16;this.arms.push(m);});
      if(s.kind==='rides'){this.show3=new Showcase(this.library.gfx,region);place(this.show3.root,0,4.35,-.5);}
      else this.props.push(place(new T.Mesh(s.kind==='smith'?tools():bottles(),this.metal.current),0,1,.95));
      const board=this.sign([s.name,SIGNS[s.kind]],{scale:s.kind==='rides'?2.8:3.4});place(board,0,s.kind==='rides'?7:5.5,s.kind==='rides'?-.5:2.4);this.signs.push(board);
    }
  }
  update(time,eye){
    if(!this.actors.length)return;
    // 주인과 물건은 안개에 완전히 묻히는 거리에서는 그리지 않는다. 간판은 안개를 받지 않으므로 그대로 둔다.
    const at=this.actors[0].at,far=Math.hypot(eye.x-at.x,eye.z-at.z)>(this.world.scene.fog?.far??Infinity)+14;this.goods.visible=this.goods.matrixWorldAutoUpdate=!far;if(far)return;const light=this.world.matOpaque.color,high=this.library.high;this.show3?.update(time,light,high);
    this.actors.forEach(({model,turn,at},i)=>{
      // 가까이 가면 손님 쪽으로 몸을 돌린다.
      const near=Math.hypot(eye.x-at.x,eye.z-at.z)<9,want=near?Math.atan2(eye.x-at.x,eye.z-at.z):turn,off=Math.max(-.7,Math.min(.7,Math.atan2(Math.sin(want-turn),Math.cos(want-turn))));model.root.rotation.y+=(turn+off-model.root.rotation.y)*.08;
      const say=(time+i*2.3)%6/1.8;if(near&&say<1)model.sample('talk',say);else model.sample('idle',(time/2+i*.4)%1);model.updateMaterial(light);});
    this.library.tint(this.library.weapons.pair,light);for(const m of this.arms)this.library.weapons.update(m,high,time);for(const m of this.props)m.material=this.metal.current;
  }
}
