// places.js — 장소를 알아보게 하는 표시: 세상 끝의 경계, 던전 문의 빛, 화로, 던전 횃불, 방 사이 쇠창살, 나가는 문.
// 게임 규칙은 서버가 정하고 여기서는 self.place에 맞춰 보여 주기만 한다.
import * as T from '../lib/three.module.js';
import { AREAS,WORLD } from '../shared/regions.js';
import { GATES,TOWERS } from './sea-bridge.js';
import { dungeonOf } from '../shared/dungeons.js';
import { TOWER_GATE,TOWER_DUNGEON } from '../shared/tower.js';
import { CityDecor } from './cyber.js';
import { wallsNear } from './city.js';
import { updateScreens } from './screens.js';
import { townOf } from '../shared/towns.js';
import { Keepers } from './keepers.js';
import { Buildings } from './buildings.js';
import { LightCity } from './light-view.js';
import { BeomCity } from './beom-view.js';
import { Telegraph } from './telegraph.js';
const rgb=c=>new T.Color(Math.min(1,c[0]),Math.min(1,c[1]),Math.min(1,c[2]));
// 빛나는 면: 가운데로 감겨 들어가는 빛의 소용돌이
const PORTAL_FRAG=`varying vec2 vUv;uniform float uTime;uniform vec3 uColor;uniform vec2 uCells;uniform float uAlpha;
void main(){vec2 p=(vUv-.5)*uCells/uCells.x*2.0;float r=length(p)+.001,a=atan(p.y,p.x),w=fwidth(r)*5.0+.02;
float arm=sin(a*3.0+5.0*log(r+.12)+uTime*1.6)+.35*sin(a*5.0-3.0*r-uTime*1.1),thin=sin(a*2.0+9.0*log(r+.2)+uTime*2.3);
vec3 col=uColor*.42;col=mix(col,uColor*.85,smoothstep(-w,w,arm+.25));col=mix(col,uColor*1.35+.08,smoothstep(-w,w,arm-.62));col=mix(col,vec3(1.0),smoothstep(-w,w,thin-.93)*.7);col=mix(col,mix(uColor,vec3(1.0),.75),1.0-smoothstep(.1,.34,r));
vec2 e=abs(vUv-.5)*2.0;float edge=max(e.x,e.y);col=mix(col,uColor*1.5,smoothstep(.8,1.0,edge)*.7);gl_FragColor=vec4(col,uAlpha);
#include <colorspace_fragment>
}`;
const UV_VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
// 세상 끝(바다): 가까이 갔을 때만 보인다.
const EDGE_VERT='varying vec3 vWorld;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const EDGE_FRAG=`varying vec3 vWorld;varying vec2 vUv;uniform float uTime;uniform vec3 uEye;uniform float uTurns;
void main(){float d=distance(vWorld,uEye),near=1.0-smoothstep(3.0,15.0,d);if(near<=0.0)discard;vec2 c=vec2(fract(vUv.x*uTurns),fract(vWorld.y*.5-uTime*.25));float line=max(step(.9,c.x),step(.9,c.y));
gl_FragColor=vec4(.15,.88,1.0,near*(.08+line*.34));
#include <colorspace_fragment>
}`;
// 공중에 뜬 이름표. 화면의 안내판과 같은 초록 도로 표지판 모양이다. 글꼴이 늦게 오면 그때 다시 그린다.
export function sign(lines,{width=512,scale=4.4}={}){
  const cv=document.createElement('canvas'),c=cv.getContext('2d'),W=width,H=lines.length>1?132:92;cv.width=W*2;cv.height=H*2;const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const draw=()=>{c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';const font=(s,t,max)=>{c.font=`${s}px "Do Hyeon","Malgun Gothic",sans-serif`;const w=c.measureText(t).width;if(w>max)c.font=`${s*max/w}px "Do Hyeon","Malgun Gothic",sans-serif`;return Math.min(w,max);};
    const wide=Math.min(W,Math.max(font(52,lines[0],W-76),lines[1]?font(31,lines[1],W-76):0)+76),x=(W-wide)/2;const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0f7a5a');g.addColorStop(1,'#08503a');c.fillStyle=g;c.beginPath();c.roundRect(x,0,wide,H,18);c.fill();c.strokeStyle='#f4f7f4';c.lineWidth=4;c.beginPath();c.roundRect(x+7,7,wide-14,H-14,12);c.stroke();
    font(52,lines[0],W-76);c.fillStyle='#ffffff';c.fillText(lines[0],W/2,lines[1]?49:H/2+2);if(lines[1]){font(31,lines[1],W-76);c.fillStyle='#ffd66a';c.fillText(lines[1],W/2,95);}map.needsUpdate=true;};
  draw();document.fonts?.load('52px "Do Hyeon"',lines.join('')).then(f=>f.length&&draw()).catch(()=>{});
  const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,toneMapped:false,fog:false,depthWrite:false}));s.scale.set(scale,scale*H/W,1);return s;
}
const portalMesh=(color,w,h)=>new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:color},uCells:{value:new T.Vector2(w*4,h*4)},uAlpha:{value:.94}},vertexShader:UV_VERT,fragmentShader:PORTAL_FRAG,transparent:true,side:T.DoubleSide,toneMapped:false}));
const BOX=new T.BoxGeometry(1,1,1),_o=new T.Object3D(),_c=new T.Color();
// 큰 건물의 입구. 닫혀 있으면 붉은 레이저가 막고, 열리면 빛나는 문만 남는다.
function grandGate(root,{x,y,z,facing:[fx,fz]},id,why){
  const d=dungeonOf(id),g=new T.Group(),glow=portalMesh(new T.Color(),3,5),bars=new T.Group(),steel=new T.MeshBasicMaterial({color:0xff3b5c,toneMapped:false});g.position.set(x,y,z);g.rotation.y=Math.atan2(fx,fz);root.add(g);glow.position.set(0,2.5,-1.8);g.add(glow);
  for(const h of[.6,1.6,2.6,3.6,4.6]){const b=new T.Mesh(BOX,steel);b.scale.set(3,.14,.14);b.position.set(0,h,-1.45);bars.add(b);}g.add(bars);
  const name=text=>{const s=sign([d.name,text],{width:640,scale:7});s.position.set(0,6.6,-.6);g.add(s);return s;},open=name('권장 레벨 '+d.recommend),shut=name(why),set=on=>{bars.visible=shut.visible=!on;open.visible=on;glow.material.uniforms.uColor.value.setHex(on?d.colors.portal:0x3a0a1c);};
  set(false);return {set,update(time){glow.material.uniforms.uTime.value=time;}};
}
// 구역 하나의 표시: 던전 문의 빛과 이름, 홀로그램, 간판, 김, 가게 주인. 들판에 처음 들어올 때 한 번 만들고, 멀어지면 숨긴다.
class RegionView{
  constructor({scene,world,gfx,library,metal},r){
    this.r=r;this.root=new T.Group();scene.add(this.root);this.flames=null;
    this.decor=new CityDecor({scene,world,gfx,metal});const {signs,screens}=wallsNear(world.gen,r,26),town=townOf(r.id),face=town.at(4.2,-6.5);this.decor.field(r,{signs:[...townSigns(r.id),...signs],screens:[{x:face.x,y:face.y+9.6,z:face.z,f:[-town.out[0],-town.out[1]],w:1.95,h:2.9,channel:r.id},...screens]});
    this.keepers=new Keepers({scene,world,library,sign,metal});this.keepers.show(r.id);
    const d=dungeonOf(r.id),[fx,fz]=r.gate.facing,p=this.portal=portalMesh(new T.Color(d.colors.portal),3,5);p.position.set(r.gate.x-fx*1.8,r.gate.y+2.5,r.gate.z-fz*1.8);p.rotation.y=Math.atan2(fx,fz);this.root.add(p);
    const s=sign([d.name,'권장 레벨 '+d.recommend]);s.position.set(r.gate.x-fx*1,r.gate.y+10,r.gate.z-fz*1);this.root.add(s);
    this.tower=null;if(r.id===1)this.tower=grandGate(this.root,TOWER_GATE,TOWER_DUNGEON,'던전 여섯 곳을 깨면 열려요');
    if(r.camp.radius)this.fire(r.camp.x,r.camp.y+.9,r.camp.z);
  }
  setTower(on){this.tower?.set(on);}
  // 홀로그램 조각: 올라가며 하늘색에서 분홍으로 바뀌고 작아진다.
  fire(x,y,z){
    const m=this.flames=new T.InstancedMesh(new T.OctahedronGeometry(.62,0),new T.MeshBasicMaterial({toneMapped:false}),12);m.position.set(x,y,z);m.setColorAt(0,_c.set(0xffffff));m.boundingSphere=new T.Sphere(new T.Vector3(0,.7,0),1.5);this.root.add(m);
  }
  set visible(on){if(this.shown===on)return;this.shown=on;this.root.visible=this.root.matrixWorldAutoUpdate=this.keepers.visible=this.decor.visible=on;}
  update(time,camera,eye){
    this.decor.update(time,camera);this.keepers.update(time,eye);this.portal.material.uniforms.uTime.value=time;this.tower?.update(time);
    const m=this.flames;if(!m)return;
    for(let i=0;i<12;i++){const turn=i*2.4,k=(time*.75+i/12)%1,r=.3*(1-k*.75),s=.42*(1-k)+.06;_o.position.set(Math.cos(turn+k*2)*r,k*1.35,Math.sin(turn+k*2)*r);_o.scale.setScalar(s);_o.rotation.y=turn+k*3;_o.updateMatrix();m.setMatrixAt(i,_o.matrix);m.setColorAt(i,_c.setHSL(.52+.38*k,.95,.62-.1*k));}
    m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
}
// 도시 안 건물에 매다는 간판. 머리에 걸리지 않게 높이 단다.
function townSigns(id){
  const t=townOf(id);return [[-4.6,-6,6.4,0,1],[5.6,-4.05,10.5,0,1]].filter(([u])=>!t.plaza||u>0).map(([u,v,h,a,b],i)=>{const p=t.at(u,v);return {x:p.x,y:p.y+h,z:p.z,f:[a*t.out[0]+b*t.side[0],a*t.out[1]+b*t.side[1]],text:id*5+i*3,size:.8};});
}
// 해협 대교의 표지판: 양쪽 어귀와 한가운데
function straitSigns(){const g=new T.Group(),put=(lines,p,up,scale)=>{const s=sign(lines,{width:640,scale});s.position.set(p.x,p.y+up,p.z);g.add(s);};put(['해협 대교','코리아 아일랜드까지 1킬로미터'],GATES[0],13.4,8);put(['해협 대교','빈센트 아일랜드까지 1킬로미터'],GATES[1],16.4,8);put(['해협 한가운데','왼쪽도 오른쪽도 바다예요'],TOWERS[2],34,8);return g;}
const SHOW=100,HIDE=125; // 구역 원의 가장자리까지 이만큼 가까우면 보이고, 이만큼 멀어지면 숨긴다.
export class Places{
  constructor({scene,world,gfx,camera,library}){
    Object.assign(this,{scene,world,gfx,camera,library});this.decor=new CityDecor({scene,world,gfx});this.root=new T.Group();scene.add(this.root,this.strait=straitSigns());this.time=0;this.key='';this.bars=[];this.portals=[];this.exit=null;this.edge=null;this.views=new Map();this.towerOpen=false;this.buildings=new Buildings({scene,world,gfx});this.light=this.beom=null;this.hqOpen=false;
  }
  // 마지막 던전의 문을 열거나 닫은 모습으로 바꾼다. 구역 표시가 아직 없으면 기억했다가 만들 때 쓴다.
  setTower(open){if(this.towerOpen===!!open)return;this.towerOpen=!!open;this.views.get(1)?.setTower(this.towerOpen);}
  setHq(open){if(this.hqOpen===!!open)return;this.hqOpen=!!open;this.beom?.setHq(this.hqOpen);}
  portal(color,w,h){const m=portalMesh(color,w,h);this.portals.push(m);return m;}
  clear(){this.root.traverse(o=>{if(o.geometry&&o.geometry!==BOX&&!o.isSprite)o.geometry.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}o.dispose?.();});this.root.clear();this.bars=[];this.portals=[];this.exit=null;this.edge=null;for(const v of this.views.values())v.visible=false;}
  // 들판과 던전을 오갈 때 한 번 만든다. 들판은 어디나 이어져 있어서 구역이 바뀌어도 그대로다.
  show(place){
    const key=place?place.k+(place.id??''):'';if(key===this.key)return;this.key=key;this.clear();this.decor.clear();if(!place)return;
    if(place.k==='field')this.field();else this.dungeon(dungeonOf(place.id));
  }
  field(){
    this.decor.outdoor();
    // 두 섬을 함께 두르는 긴 고리. 둥근 통을 반으로 갈라 사이를 곧게 잇는다.
    const R=WORLD.radius+.4,L=WORLD.x1-WORLD.x0,all=Math.PI*2*R+2*L,g=new T.BufferGeometry(),p=[],u=[],idx=[],at=(x,z,s)=>{for(const y of[-30,30]){p.push(x,y,z);u.push(s/all,y>0?1:0);}};
    for(let i=0;i<=180;i++){const a=-Math.PI/2+i/180*Math.PI;at(WORLD.x1+Math.cos(a)*R,Math.sin(a)*R,R*(a+Math.PI/2));}for(let i=0;i<=180;i++){const a=Math.PI/2+i/180*Math.PI;at(WORLD.x0+Math.cos(a)*R,Math.sin(a)*R,R*(a+Math.PI/2)+L);}at(WORLD.x1,-R,all);
    for(let i=0;i<p.length/6-1;i++){const k=i*2;idx.push(k,k+1,k+2,k+2,k+1,k+3);}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);
    this.edge=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uTime:{value:0},uEye:{value:new T.Vector3()},uTurns:{value:Math.round(all/3.14)}},vertexShader:EDGE_VERT,fragmentShader:EDGE_FRAG,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}));this.edge.frustumCulled=false;
    this.edge.position.set(0,64,WORLD.z);this.root.add(this.edge);
  }
  dungeon(d){
    this.decor.dungeon(d);
    const lamps=new T.InstancedMesh(BOX,new T.MeshBasicMaterial({color:rgb(d.colors.lamp),toneMapped:false}),d.lamps.length),holds=new T.InstancedMesh(BOX,new T.MeshBasicMaterial({color:0x2a2f46}),d.lamps.length),o=new T.Object3D();
    d.lamps.forEach((l,i)=>{const s=.34+.12*l.power;o.position.set(l.x,l.y,l.z);o.scale.setScalar(s);o.updateMatrix();lamps.setMatrixAt(i,o.matrix);o.position.y-=s*.5+.12;o.scale.set(.16,.26,.16);o.updateMatrix();holds.setMatrixAt(i,o.matrix);});
    lamps.frustumCulled=holds.frustumCulled=false;this.root.add(lamps,holds);
    // 방 사이를 막는 레이저
    this.bars=d.doorways.map(w=>{
      const g=new T.Group(),steel=new T.MeshBasicMaterial({color:0xff3b5c}),veil=new T.MeshBasicMaterial({color:0xff2e55,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
      for(let i=0;i<=w.width;i++){const b=new T.Mesh(BOX,steel);b.scale.set(.2,w.height,.2);b.position.set(i-w.width/2,w.height/2,0);g.add(b);}
      for(const y of [1.1,3.1]){const b=new T.Mesh(BOX,steel);b.scale.set(w.width,.2,.26);b.position.y=y;g.add(b);}
      const v=new T.Mesh(new T.PlaneGeometry(w.width,w.height),veil);v.position.y=w.height/2;g.add(v);g.position.set(w.x,w.y,w.z+.1);g.userData={home:w.y,drop:0,height:w.height};this.root.add(g);return g;});
    this.exit=new T.Group();const p=this.portal(new T.Color(d.colors.portal),3.2,4.4);p.position.y=2.2;const s=sign(['바깥으로 나가는 문'],{scale:4.2,width:640});s.position.y=5.2;this.exit.add(p,s);this.exit.position.set(d.exit.x,d.exit.y,d.exit.z+.6);this.exit.visible=false;this.root.add(this.exit);
  }
  // 셰이더는 처음 그리는 순간에 만들어져 화면이 멈칫한다. 불러오는 화면 뒤에서 몬스터, 공격 예고, 구역 장식을 한 프레임 동안 억지로 그려 미리 만든다.
  warmUp(){
    if(!this.library?.templates.size)return null;
    const a=this.library.actor('mine-slime'),mark=this.mark=new Telegraph({parts:[{s:'circle',x:0,y:0,z:0,r:1}]},()=>0),culled=[]; // mark를 남겨 두어 예고 셰이더가 지워지지 않게 한다
    this.scene.add(a.root,mark.root);const v=this.views.get(2);v.visible=true;v.update(this.time,this.camera,this.camera.position);
    for(const root of[a.root,v.root,v.decor.root,v.keepers.root])root.traverse(o=>{if(o.frustumCulled){o.frustumCulled=false;culled.push(o);}});
    return ()=>{for(const o of culled)o.frustumCulled=true;this.scene.remove(mark.root);a.dispose();};
  }
  // 탈것이 하늘을 나는 차에 부딪혔는가
  hit(p){if(this.light?.hit(p)||this.beom?.hit(p))return true;for(const v of this.views.values())if(v.shown)for(const s of v.decor.ships){const q=s.g.position;if(Math.abs(q.y-p.y-1)<1.5&&Math.hypot(q.x-p.x,q.z-p.z)<1.7)return true;}return false;}
  update(dt,place,eye){
    this.cool?.();this.cool=null;this.time+=dt;updateScreens(this.time);this.camera.updateMatrixWorld();this.buildings.update(this.time,eye,!!this.edge,this.camera);for(const c of[this.light,this.beom])if(c)c.visible=!!this.edge&&c.near(eye);this.decor.update(this.time,this.camera);for(const p of this.portals)p.material.uniforms.uTime.value=this.time;
    if(this.strait)this.strait.visible=!!this.edge;
    if(this.edge){
      this.edge.material.uniforms.uTime.value=this.time;this.edge.material.uniforms.uEye.value.copy(eye);this.edge.position.y=eye.y;let made=false;
      // 돌아다니다 만들면 화면이 멈칫하므로, 불러오는 화면이 떠 있는 첫 몇 프레임에 하나씩 모두 만들어 둔다.
      for(const r of AREAS){
        const d=Math.hypot(eye.x-r.center.x,eye.z-r.center.z)-r.radius;let v=this.views.get(r.id);
        if(!v&&!made){made=true;v=new RegionView({scene:this.scene,world:this.world,gfx:this.gfx,library:this.library,metal:this.decor.metal},r);v.setTower(this.towerOpen);this.views.set(r.id,v);}
        if(!v)continue;v.visible=d<(v.shown?HIDE:SHOW);if(v.shown)v.update(this.time,this.camera,eye);
      }
      if(!made&&!this.light&&this.library.templates.size){made=true;this.light=new LightCity({scene:this.scene,world:this.world,gfx:this.gfx,library:this.library,metal:this.decor.metal,sign,townSigns});}
      if(!made&&!this.beom&&this.library.templates.size){made=true;this.beom=new BeomCity({scene:this.scene,world:this.world,gfx:this.gfx,library:this.library,metal:this.decor.metal,sign,townSigns,grandGate});this.beom.setHq(this.hqOpen);}
      if(this.beom?.shown)this.beom.update(this.time,this.camera,eye);
      if(this.light?.shown)this.light.update(this.time,this.camera,eye);
      if(!made&&!this.warm){this.warm=true;this.cool=this.warmUp();}
    }
    // 열린 문의 창살은 바닥으로 내려간다.
    this.bars.forEach((g,i)=>{const open=place?.k==='dungeon'&&place.opened>i;g.userData.drop=Math.max(0,Math.min(1,g.userData.drop+(open?dt*1.6:-dt*4)));g.position.y=g.userData.home-g.userData.drop*(g.userData.height+.2);g.visible=g.userData.drop<1;});
    if(this.exit)this.exit.visible=!!place?.cleared;
  }
}
