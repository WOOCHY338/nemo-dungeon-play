// beom-view.js — 범 시티에만 있는 볼거리: 광장을 도는 홀로그램 호랑이, 범 타워를 감고 오르는 기계 용, 궁궐 위의 불꽃놀이, 풍등, 도시 이름, 빛줄기, 하늘 차, 가게 주인, 기억 회사의 문.
// 눈에 보이기만 한다. 건물은 buildings.js, 거리의 차와 사람은 traffic.js가 맡는다.
import * as T from '../lib/three.module.js';
import { BEOM,PALACE,PAGODA,beomGap } from '../shared/beom-city.js';
import { HQ_GATE,HQ_DUNGEON } from '../shared/tower.js';
import { beom } from './beom-build.js';
import { dressWalls } from './city.js';
import { signMesh,Smoke } from './cyber.js';
import { screenMesh } from './screens.js';
import { Keepers } from './keepers.js';
import { SkyCars } from './sky-cars.js';
import { BEOM_SKY } from './sky-lanes.js';
import { letters,HOLO,UV,BEAM,holoSkin } from './light-view.js';
import { guardian,dragonParts,guardPaint } from './guardians.js';
import { reducedMotion } from './effects.js';
import { HANDHELD } from './device.js';
const _m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(0,0,0,'YXZ'),_v=new T.Vector3(),_s=new T.Vector3(),TAU=Math.PI*2;
const SCALES=40,LINK=1.5,LANTERNS=HANDHELD?44:80,SPARKS=HANDHELD?90:150,BURSTS=4;
// 용이 지나는 길. s는 길을 따라 나아간 만큼이다.
const coil=(s,o)=>{const a=s*.052,r=17.5+2.2*Math.sin(a*1.7);return o.set(PAGODA.x+Math.cos(a)*r,BEOM.floor+56+34*Math.sin(a*.29),PAGODA.z+Math.sin(a)*r);};
export class BeomCity{
  constructor({scene,world,gfx,library,metal,sign,townSigns,grandGate}){
    Object.assign(this,{scene,world,gfx,library,metal});this.root=new T.Group();this.root.name='beom-city';this.root.userData.deep=true;scene.add(this.root);this.time={value:0};
    const all=beom(),near=all.buildings.filter(b=>!b.hang&&!['hall','pavilion','gate'].includes(b.kind)&&b.walls).sort((a,b)=>Math.hypot(a.cx-BEOM.x,a.cz-BEOM.z)-Math.hypot(b.cx-BEOM.x,b.cz-BEOM.z)),{signs,screens}=dressWalls(near,110);this.root.add(signMesh([...townSigns(BEOM.id),...signs]),screenMesh(screens));
    this.keepers=new Keepers({scene,world,library,sign,metal});this.keepers.show(BEOM.id);this.smoke=new Smoke(scene,20);
    this.smoke.set(all.props.filter(p=>p.kind==='pojang').filter((_,i,l)=>i%Math.ceil(l.length/18)===0).map(p=>({x:p.x,y:BEOM.camp.y+1.5,z:p.z,size:.24,rise:2.6,drift:.4,speed:.3,color:0xffe0c8})));
    this.gate=grandGate(this.root,HQ_GATE,HQ_DUNGEON,'수호 구슬 셋을 모으면 열려요');
    this.tiger();this.names_();this.dragon();this.beams();this.lanterns();this.fireworks();this.sky=new SkyCars(this,BEOM_SKY.lanes,BEOM_SKY);this.shown=true;
  }
  near(eye){return beomGap(eye.x,eye.z)<(this.shown?170:150);}
  set visible(on){if(this.shown===on)return;this.shown=on;this.root.visible=this.root.matrixWorldAutoUpdate=this.keepers.visible=this.smoke.mesh.visible=on;}
  setHq(open){this.gate.set(open);}
  hit(p){return this.shown&&this.sky.hit(p);}
  add(g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);this.root.add(o);return o;}
  // 광장 위를 천천히 걷는 커다란 홀로그램 호랑이
  tiger(){const h=13,c={c:0xffb43a,d:0x28f0e0,y:BEOM.camp.y+12,h},a=this.beast=guardian(this.library,'friend',holoSkin(this.time,c,null));a.root.scale.setScalar(h/2.66);a.meshes[0].renderOrder=4;this.root.add(a.root);}
  names_(){
    const {x,y,z}=BEOM.camp,holo=(text,color,h)=>{const {map,ratio}=letters(text,color);return this.add(new T.PlaneGeometry(h*ratio,h),new T.ShaderMaterial({uniforms:{uMap:{value:map},uTime:this.time},vertexShader:UV,fragmentShader:HOLO,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));};
    this.names=['범 시티','虎','BEOM CITY','虎'].map((text,i)=>{const m=holo(text,['#ff5a2e','#ffb400','#00c8d8','#ff2e92'][i],i%2?4:2.8);m.userData.a=i/4*TAU;return m;});
    this.rings=[[5.4,.14,0xffb43a],[4.4,.12,0x2ff0e0],[3.4,.1,0xff3a6a]].map(([r,t,c])=>this.add(new T.TorusGeometry(r,t,6,44),new T.MeshBasicMaterial({color:c,toneMapped:false,fog:false}),x,y+9,z));
    // 태극 모양의 구슬
    const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false}),g=new T.SphereGeometry(1.7,24,16),p=g.attributes.position,col=[],A=new T.Color(0xff3a48),B=new T.Color(0x2a6cff);for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i)+(X<0?-1:1)*Math.sqrt(Math.max(0,.72-(Math.abs(X)-.85)**2)),c=Y>0?A:B;col.push(c.r,c.g,c.b);}g.setAttribute('color',new T.Float32BufferAttribute(col,3));this.core=this.add(g,glow,x,y+9,z);
  }
  // 범 타워를 감고 오르내리는 기계 용. 몸은 마디 마흔 개를 한 번에 그린다.
  dragon(){
    const {head,link}=dragonParts(),paint=guardPaint(this.gfx);this.paint=paint;this.head=this.add(head,paint.basic);this.head.scale.setScalar(1.9);this.body=new T.InstancedMesh(link,paint.basic,SCALES);this.body.frustumCulled=false;this.body.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(this.body);
    this.pearl=this.add(new T.IcosahedronGeometry(1,2),new T.MeshBasicMaterial({color:0xfff0a8,toneMapped:false,fog:false}));
  }
  beams(){
    const g=new T.CylinderGeometry(8,.5,110,14,1,true).translate(0,55,0),F=BEOM.floor;this.lamps=[[PAGODA.x,F+88,PAGODA.z,0xffb43a],[PAGODA.x,F+88,PAGODA.z,0x2ff0e0],[PALACE.x-30,F+6,PALACE.z-20,0xff3a6a],[PALACE.x+30,F+6,PALACE.z-20,0x7a5cff]].map(([x,y,z,c])=>{const m=this.add(g,new T.ShaderMaterial({uniforms:{uColor:{value:new T.Color(c)}},vertexShader:UV,fragmentShader:BEAM,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}),x,y,z);m.renderOrder=5;return m;});
  }
  // 하늘로 천천히 떠오르는 풍등
  lanterns(){
    const g=new T.CylinderGeometry(.62,.44,1.15,10,1),c=[],p=g.attributes.position,a=new T.Color();for(let i=0;i<p.count;i++){a.set(p.getY(i)<0?0xffd070:0xff6a2a);c.push(a.r,a.g,a.b);}g.setAttribute('color',new T.Float32BufferAttribute(c,3));this.lights=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),LANTERNS);this.lights.frustumCulled=false;this.root.add(this.lights);
  }
  // 궁궐 뒤 하늘에서 번갈아 터지는 불꽃. 자리와 색은 셰이더가 시각만 보고 정한다.
  fireworks(){
    const n=SPARKS*BURSTS,d=new Float32Array(n*3),b=new Float32Array(n);for(let i=0;i<n;i++){const y=1-(i%SPARKS+.5)/SPARKS*2,r=Math.sqrt(1-y*y),a=i*2.39996;d.set([Math.cos(a)*r,y,Math.sin(a)*r],i*3);b[i]=Math.floor(i/SPARKS)+(i%7)*.01;}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(d,3));g.setAttribute('burst',new T.BufferAttribute(b,1));
    this.sparks=new T.Points(g,new T.ShaderMaterial({uniforms:{uTime:this.time,uPx:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`attribute float burst;uniform float uTime,uPx;varying vec3 vC;varying float vA;float h(float n){return fract(sin(n*127.1)*43758.5);}
void main(){float id=floor(burst),t=uTime/4.6+id*.27,n=floor(t),k=fract(t)*1.7,s=n*7.0+id*31.0;vec3 c=vec3((h(s)-.5)*120.0,62.0+h(s+1.0)*34.0,-30.0-h(s+2.0)*46.0);
float e=1.0-exp(-k*4.2);vec3 p=c+position*(13.0+h(s+3.0)*9.0)*e;p.y-=k*k*9.0;float w=h(s+4.0);vC=w<.25?vec3(1.0,.5,.16):w<.5?vec3(.18,.95,.88):w<.75?vec3(1.0,.24,.5):vec3(1.0,.85,.3);vC=mix(vC,vec3(1.0),smoothstep(.12,0.0,k));
vA=(1.0-smoothstep(.55,1.0,k))*(k<1.0?1.0:0.0);vec4 m=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*m;gl_PointSize=vA<=0.0?0.0:uPx*(.55+burst-id)/max(1.0,-m.z);}`,
      fragmentShader:`varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0)discard;gl_FragColor=vec4(vC*1.3,vA*(1.0-d*d));
#include <colorspace_fragment>
}`}));this.sparks.frustumCulled=false;this.sparks.position.set(PALACE.x,BEOM.floor,PALACE.z);this.root.add(this.sparks);
  }
  update(time,camera,eye){
    const still=reducedMotion(),t=still?3:time,{x,y,z}=BEOM.camp;this.time.value=t;this.keepers.update(time,eye);this.smoke.update(t,this.world);this.gate.update(time);
    {const a=t*.075,r=19;this.beast.root.position.set(x+Math.sin(a)*r,y+12,z+Math.cos(a)*r);this.beast.root.rotation.y=a+Math.PI/2;this.beast.sample('walk',(t*.17)%1);}
    for(const m of this.names){const a=m.userData.a-t*.2;m.position.set(x+Math.sin(a)*9,y+15.2,z+Math.cos(a)*9);m.rotation.y=a;}
    this.rings.forEach((m,i)=>m.rotation.set(t*(.4+i*.16)+i,t*(.34-i*.12),0));this.core.rotation.set(.3,t*.5,t*.35);
    // 용: 머리가 앞서고 마디가 그 길을 그대로 따라간다
    const s=t*9,high=this.gfx.quality==='high',skin=high?this.paint.high:this.paint.basic;this.head.material=this.body.material=skin;const face=(o,s0,twist=0)=>{coil(s0,_v);coil(s0+1,o);_e.set(-Math.atan2(o.y-_v.y,Math.hypot(o.x-_v.x,o.z-_v.z)),Math.atan2(o.x-_v.x,o.z-_v.z),twist);};
    face(_s,s);this.head.position.copy(_v);this.head.quaternion.setFromEuler(_e);coil(s+6.5,this.pearl.position);this.pearl.scale.setScalar(1+.12*Math.sin(t*5));
    for(let i=0;i<SCALES;i++){face(_s,s-1.2-i*LINK);const k=2.1*Math.min(1,.72+i*.05)*(1-(i/SCALES)**2*.78);_v.y+=Math.sin(t*3-i*.5)*.35;_m.compose(_v,_q.setFromEuler(_e),_s.set(k,k,LINK*1.06));this.body.setMatrixAt(i,_m);}this.body.instanceMatrix.needsUpdate=true;
    this.lamps.forEach((m,i)=>m.rotation.set(.5+.16*Math.sin(t*.3+i*2),t*(i%2?-.14:.15)+i*2.1,0,'YXZ'));
    for(let i=0;i<LANTERNS;i++){const a=i*2.39996,r=14+Math.sqrt(i/LANTERNS)*126,k=(t*.011+i*.618)%1;_m.makeScale(k<.04?k*25:k>.9?(1-k)*10:1,k<.04?k*25:k>.9?(1-k)*10:1,k<.04?k*25:k>.9?(1-k)*10:1).setPosition(x+Math.cos(a)*r+Math.sin(t*.2+i)*3,y+8+k*92,z+Math.sin(a)*r+Math.cos(t*.17+i)*3);this.lights.setMatrixAt(i,_m);}this.lights.instanceMatrix.needsUpdate=true;
    this.sparks.material.uniforms.uPx.value=camera.projectionMatrix.elements[5]*innerHeight*Math.min(2,devicePixelRatio)*.5;this.sparks.visible=!still;
    this.sky.update(time,t,camera,eye);
  }
}
