// city-view.js — 라이트 시티에서 하는 일의 모습: 건물 안의 사람들, 문 위 이름, 데이터 조각, 레이스 문, 갈 곳을 알리는 빛기둥, 따라다니는 반려 로봇. 규칙은 city-rules.js가 맡는다.
import * as T from '../lib/three.module.js';
import { VENUES } from '../shared/light-venues.js';
import { RACE,PETS } from '../shared/city-life.js';
import { SHARDS } from './light-props.js';
import { Shell } from './buildings.js';
import { NEONS } from './building-shapes.js';
const _m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(),_v=new T.Vector3(),_s=new T.Vector3(),ease=(dt,k)=>1-Math.exp(-dt*k),[CY,PK,YE,VI]=NEONS,PALE=0xe4e2f4,DARK=0x1a1c30;
const fresh=()=>new Shell().at(0,0,0,[0,1],{r:.5,neon:CY,main:0x4a5284});
// 반려 로봇의 몸과 빛나는 부분. 앞은 +z이다.
const BODY={
  koi(b,g){b.geo(new T.SphereGeometry(1,12,8).scale(.13,.16,.36),0xff6a9a).geo(new T.ConeGeometry(.16,.3,4).rotateX(Math.PI/2).scale(.3,1,1),0xffd0e0,{v:-.46}).geo(new T.ConeGeometry(.08,.2,4),PK,{y:.2,v:0});for(const s of[-1,1])g.ball(s*.1,.05,.25,.035,CY,1),b.geo(new T.ConeGeometry(.07,.22,4).rotateZ(s*1.9),0xffd0e0,{u:s*.18,y:-.05,v:.05});g.box(0,.02,-.05,.27,.03,.3,YE,{glow:1});},
  cat(b,g){b.geo(b.soft(.34,.3,.56),PALE,{y:.36}).geo(b.soft(.36,.32,.32),PALE,{y:.64,v:.32});for(const s of[-1,1]){b.geo(new T.ConeGeometry(.08,.16,4),PK,{u:s*.11,y:.86,v:.3});for(const e of[-1,1])b.box(s*.11,.12,e*.18,.09,.26,.1,0x59608c);g.ball(s*.09,.66,.48,.045,CY,1);}b.box(0,.62,.485,.27,.11,.02,DARK).beam([0,.44,-.28],[0,.74,-.46],.06,0x59608c);g.ball(0,.78,-.48,.055,PK,1).box(0,.38,0,.36,.04,.4,CY,{glow:1});},
  drone(b,g){b.geo(new T.SphereGeometry(.2,14,10),0x4a5284).tube(0,-.02,0,.23,.07,DARK,{sides:16});for(const s of[-1,1])for(const e of[-1,1])b.beam([s*.14,.05,e*.14],[s*.3,.12,e*.3],.04,PALE).tube(s*.3,.16,e*.3,.13,.02,0x9aa2d8,{sides:12});g.ball(0,0,.15,.09,YE,1).tube(0,-.02,0,.235,.025,VI,{sides:16,glow:1});},
};
export class CityLife{
  constructor({scene,world,library,sign,metal}){
    Object.assign(this,{scene,world,library,metal});this.root=new T.Group();this.root.name='city-life';scene.add(this.root);this.glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});this.people=[];
    for(const v of VENUES){
      const s=sign([v.name,v.tag],{scale:3.6}),p=v.at(0,v.d+2.3,5.9);s.position.set(p.x,p.y,p.z);this.root.add(s);(this.signs??=[]).push({s,p});
      for(const [u,w,deg,face,color,move]of v.keepers){
        const model=library.actor('player'),{min,max}=model.entry.bounds;for(const m of model.meshes)if(m.name==='Base_Weapon'||m.name.startsWith('Equip_'))m.visible=false;model.root.scale.setScalar(1.8/(max[1]-min[1]));library.applyAppearance(model,{face:face%20,color:color%10},{});
        for(let i=model.meshes.length;i--;)if(!model.meshes[i].visible){model.meshes[i].removeFromParent();model.meshes.splice(i,1);}
        const at=v.at(u,w),turn=Math.atan2(v.face[0],v.face[1])+deg*Math.PI/180;model.root.position.set(at.x,at.y,at.z);model.root.rotation.y=turn;model.root.visible=false;this.root.add(model.root);this.people.push({model,at,turn,move});
      }}
    this.shards=new T.InstancedMesh(new T.OctahedronGeometry(.3,0).scale(1,1.5,1),new T.MeshBasicMaterial({toneMapped:false}),SHARDS.length);this.shards.frustumCulled=false;this.root.add(this.shards);SHARDS.forEach((_,i)=>this.shards.setColorAt(i,new T.Color(NEONS[i%4])));
    const hoop=fresh();hoop.geo(new T.TorusGeometry(5.6,.28,6,40),DARK).geo(new T.TorusGeometry(5.6,.16,6,40),CY,{v:.2,glow:1}).geo(new T.TorusGeometry(5.6,.16,6,40),CY,{v:-.2,glow:1});this.gates=[0,1].map(i=>{const m=new T.Mesh(hoop.build(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,color:i?0x5a5f9c:0xffffff,fog:false}));m.visible=false;this.root.add(m);return m;});
    const g=new T.CylinderGeometry(1,1,70,16,1,true);g.translate(0,35,0);this.beam=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uTime:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec2 vUv;uniform float uTime;void main(){float s=.55+.45*step(.5,fract(vUv.y*14.0-uTime*.8));gl_FragColor=vec4(1.0,.72,.08,pow(1.0-vUv.y,1.6)*.5*s);\n#include <colorspace_fragment>\n}',transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));this.beam.visible=false;this.beam.renderOrder=4;this.root.add(this.beam);
    this.pets=Object.fromEntries(Object.keys(PETS).map(id=>{const b=fresh(),l=fresh(),g=new T.Group();BODY[id](b,l);const body=new T.Mesh(b.build(),metal.current);g.add(body,new T.Mesh(l.build(),this.glow));g.visible=false;g.userData.body=body;scene.add(g);return [id,g];}));this.pet={x:0,y:-99,z:0,yaw:0};
  }
  update(dt,time,self,player,eye){
    const field=self?.place.k==='field',city=self?.city;this.root.visible=this.root.matrixWorldAutoUpdate=!!field;const light=this.world.matOpaque.color;
    if(field){
      for(const {s,p}of this.signs)s.visible=Math.hypot(eye.x-p.x,eye.z-p.z)<75;
      this.people.forEach(({model,at,turn,move},i)=>{
        const d=Math.hypot(eye.x-at.x,eye.z-at.z);model.root.visible=model.root.matrixWorldAutoUpdate=d<38;if(d>=38)return;
        if(move){const b=time*2.1+i*.13;model.root.position.y=at.y+Math.abs(Math.sin(b*Math.PI))*.06;model.root.rotation.y=turn+Math.sin(b*Math.PI*.5)*.7;model.sample('cheer',(b*.5)%1);}
        else{const want=d<7?Math.atan2(eye.x-at.x,eye.z-at.z):turn,off=Math.max(-1,Math.min(1,Math.atan2(Math.sin(want-turn),Math.cos(want-turn))));model.root.rotation.y+=(turn+off-model.root.rotation.y)*ease(dt,5);model.sample('idle',(time/2+i*.37)%1);}
        model.updateMaterial(light);});
      const found=self.progress.city.found;SHARDS.forEach((p,i)=>{_m.compose(_v.set(p.x,p.y+1.1+Math.sin(time*2+i)*.14,p.z),_q.setFromEuler(_e.set(0,time*1.6+i,0)),_s.setScalar(found[i]||Math.hypot(p.x-eye.x,p.z-eye.z)>90?0:1));this.shards.setMatrixAt(i,_m);});this.shards.instanceMatrix.needsUpdate=true;
      this.gates.forEach((m,k)=>{const q=city.gate>=0?RACE.gates[city.gate+k]:null;m.visible=!!q;if(q){m.position.set(q.x,q.y+3.2,q.z);m.rotation.y=q.yaw;m.scale.setScalar(k?.92:1+.03*Math.sin(time*6));}});
      const t=city.event==='race'?null:city.event||city.mark>=0?city.goal?.target:null;this.beam.visible=!!t;if(t){const d=Math.hypot(t.x-eye.x,t.z-eye.z);this.beam.position.set(t.x,t.y-.2,t.z);this.beam.scale.set(1+d*.012,1,1+d*.012);this.beam.material.uniforms.uTime.value=time;}
    }
    // 반려 로봇은 앞쪽 옆에서 떠다니며 따라온다
    const id=self?.progress.city.pet,p=this.pet;for(const [k,g]of Object.entries(this.pets))g.visible=k===id&&!!self&&!player.ride&&self.hp>0;if(!id)return;
    const f=[-Math.sin(player.yaw),-Math.cos(player.yaw)],r=[-f[1],f[0]],gx=player.pos.x+f[0]*2.6-r[0]*1.7,gz=player.pos.z+f[1]*2.6-r[1]*1.7,cat=id==='cat';if(Math.hypot(p.x-player.pos.x,p.z-player.pos.z)>14||Math.abs(p.y-player.pos.y)>8)Object.assign(p,{x:gx,y:player.pos.y,z:gz});
    const ox=p.x,oz=p.z,k=ease(dt,3);p.x+=(gx-p.x)*k;p.z+=(gz-p.z)*k;const fly=player.pos.y+(id==='drone'?1.9:1.45)+Math.sin(time*2)*.12,ground=cat?this.world.floorBelow(p.x,player.pos.y+1.2,p.z,4)??player.pos.y:fly;p.y+=(ground-p.y)*ease(dt,cat?14:5);
    const dx=p.x-ox,dz=p.z-oz,v=Math.hypot(dx,dz)/Math.max(.001,dt),want=v>.5?Math.atan2(dx,dz):Math.atan2(player.pos.x-p.x,player.pos.z-p.z);p.yaw+=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw))*ease(dt,6);
    const g=this.pets[id];g.position.set(p.x,p.y+(cat&&v>.5?Math.abs(Math.sin(time*9))*.09:0),p.z);g.rotation.set(id==='koi'?0:Math.min(.3,v*.03),p.yaw+(id==='koi'?Math.sin(time*6)*.14:0),0);g.userData.body.material=this.metal.current;
  }
}
