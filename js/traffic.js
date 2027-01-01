// traffic.js — 큰길과 하늘 고속도로를 달리는 차·오토바이·트럭, 갓길과 도시를 걷는 사람들. 전철의 사람들은 metro.js가 정하고 여기서 걷고 그린다.
// 전투 규칙에는 영향을 주지 않는다. 탈것을 타고 차에 부딪히면 사고가 난다(hit). 걸을 때는 부딪히지 않는다. 차는 플레이어와 사람 앞에서 멈추고, 사람은 플레이어를 보면 멈춰서 말을 건다.
// 탈것의 앞은 -Z이고 yaw는 rides.js와 같다. 길 위의 자리는 s(길을 따라 잰 거리)와 v(길이 뻗은 쪽에서 오른쪽이 +)로 적는다. 모두 오른쪽으로 다닌다.
import { HANDHELD } from './device.js';
import * as T from '../lib/three.module.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { paved,lift } from '../shared/pavement.js';
import { ROADS,alongWay,roadHits,postAt } from '../shared/roads.js';
import { HIGHWAYS,RING,highwayHits } from '../shared/highway.js';
import { AREAS } from '../shared/regions.js';
import { BEOM,beomGap } from '../shared/beom-city.js';
import { LIGHT,lightGap } from '../shared/light-city.js';
import { isSolid } from './blocks.js';
import { METAL } from './cyber.js';
import { STRIDE } from './model-library.js';
import { Metro,METRO_LINES } from './metro.js';
import { OUTFIT_SHADE } from './player-style.js';
import { carCrashAt,rideSpec } from '../shared/vehicles.js';
import { Kit,Paint,Rider,NEON,BRAKE,WHEEL,AXLE,bikeShape,wheelShape } from './rides.js';
import { CARS,truckShape,alloyShape } from './car-models.js';
const CAMPS=[...AREAS,LIGHT,BEOM].map(r=>r.camp);

const WAYS=[...ROADS,...HIGHWAYS],MAX_CARS=36,STREET=[11,18],CROWD=[20,36],MAX_WALKERS=54,TOWN_WALK=9.5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=(dt,k)=>1-Math.exp(-dt*k),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),any=list=>list[Math.random()*list.length|0],mod=(a,m)=>((a%m)+m)%m;
// top: 큰길에서의 빠르기(m/s). 고속도로에서는 1.5배로 달린다.
const KINDS={bike:{top:12,half:1.4,wide:.9,turn:3},car:{top:10.5,half:2.1,wide:1.4,turn:2.6},truck:{top:8,half:3,wide:1.6,turn:2.2}};
const TINTS=[0xf6f2ff,0xffdc1c,0xff3a6a,0x28d8e8,0x8a4cf0,0xff7a2a,0x3a3f68,0x5af0a0].map(c=>new T.Color(c));
// 오토바이를 모는 사람 셋. 차와 트럭은 유리가 검어서 안이 보이지 않는다.
const CREW={bike:[{face:2,color:1},{face:12,color:4},{face:6,color:7}]};
const LINES=['안녕하세요!','오늘도 네온이 밝네요.','길 건널 때 차 조심하세요.','어디까지 가세요?','고속도로는 오토바이가 제맛이죠.','던전에 가시는 거예요? 조심하세요!','하늘 전철 타 보셨어요?','무기는 볼트네 가게가 최고예요.','회복약은 챙기셨어요?','요즘 몬스터가 부쩍 늘었어요.','저는 산책하는 중이에요.','"기억 삽니다" 광고, 좀 수상하지 않아요?','하늘 차 한 대 갖고 싶어요.','모험가님이죠? 응원할게요!'];

// ---------- 길 정보 ----------
const _p={x:0,y:0,z:0,yaw:0};
// 차를 새로 놓을 수 있는 자리. 8칸마다 하나.
const SPOTS=WAYS.flatMap((way,n)=>{const out=[];for(let s=10;s<way.length-10;s+=8){const p=alongWay(way,s);out.push({n,s,x:p.x,y:p.y,z:p.z});}return out;});
// 길 끝이 다른 길에 닿는 곳: way의 at 자리에서 to 길로 dir 방향으로 들어갈 수 있다. yaw는 들어갈 때 향하는 쪽이다.
const JOINS=WAYS.flatMap((to,n)=>to.closed?[]:[0,to.length].flatMap(end=>{
  const p=alongWay(to,end),dir=end?-1:1,yaw=end?p.yaw+Math.PI:p.yaw;
  return [...roadHits(p.x,p.z,7),...highwayHits(p.x,p.z,7)].filter(h=>h.way!==to&&Math.abs(h.y+1-p.y)<=1.5).map(h=>({way:h.way,at:h.s,to,n,end,dir,yaw}));}));
const laneOf=(way,fast)=>way===RING?fast?2:4.1:2.1;
// 계단처럼 오르는 바닥을 비탈처럼 고른 높이
const smoothY=(way,s)=>way.smooth(way.closed?mod(s,way.length):s)+1;

// ---------- 도형 ----------
// 탈것에 앉은 사람을 뼈가 없는 도형으로 굳힌다. 그래야 여럿을 한 번에 그린다.
function freeze(mesh){
  const g=mesh.geometry.clone(),{position:p,normal:n}=g.attributes,a=new T.Vector3(),b=new T.Vector3(),q=new T.Vector3(),pos=new Float32Array(p.count*3),nor=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i);b.fromBufferAttribute(n,i).multiplyScalar(.01).add(a);mesh.localToWorld(mesh.applyBoneTransform(i,a));mesh.localToWorld(mesh.applyBoneTransform(i,b));a.toArray(pos,i*3);q.subVectors(b,a).normalize().toArray(nor,i*3);}
  g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));return g;
}
// 멀리서 볼 성긴 모양. 가까이 모인 꼭짓점을 하나로 묶고 찌그러진 삼각형을 뺀다. 꼭짓점은 원래 것을 같이 쓴다.
function coarse(g,cell){
  const p=g.attributes.position,n=g.attributes.normal,all=g.index?.array??Array.from({length:p.count},(_,i)=>i),home=new Map(),to=new Int32Array(p.count).fill(-1),out=[];
  const pick=i=>{if(to[i]<0){const k=[p.getX(i)/cell,p.getY(i)/cell,p.getZ(i)/cell].map(Math.round).join()+','+[n.getX(i),n.getY(i),n.getZ(i)].map(v=>v>.5?1:v<-.5?-1:0).join();if(!home.has(k))home.set(k,i);to[i]=home.get(k);}return to[i];};
  for(let i=0;i<all.length;i+=3){const a=pick(all[i]),b=pick(all[i+1]),c=pick(all[i+2]);if(a!==b&&b!==c&&a!==c)out.push(a,b,c);}
  const far=new T.BufferGeometry();for(const k in g.attributes)far.setAttribute(k,g.attributes[k]);far.setIndex(out);return far;
}
// 바닥에 비치는 빛: 차 아래의 하늘색과 앞의 전조등
function lightShape(){
  const g=new T.BufferGeometry(),p=[],uv=[],c=[],index=[];for(const [f,w,l,color]of[[0,1.7,2.7,METAL.green],[5.4,1.8,3.2,0xbfeaff]]){const k=p.length/3,t=new T.Color(color);for(const [a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(a*w,.09,-(f+b*l));uv.push(a,b);c.push(t.r,t.g,t.b);}index.push(k,k+1,k+2,k,k+2,k+3);}
  for(const [n,a,s]of[['position',p,3],['uv',uv,2],['aColor',c,3]])g.setAttribute(n,new T.Float32BufferAttribute(a,s));g.setIndex(index);return g;
}
const lightMaterial=()=>new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,
  vertexShader:'attribute vec3 aColor;varying vec2 vUv;varying vec3 vC;varying float vD;void main(){vUv=uv;vC=aColor;vec4 w=modelViewMatrix*instanceMatrix*vec4(position,1.0);vD=-w.z;gl_Position=projectionMatrix*w;}',
  fragmentShader:'varying vec2 vUv;varying vec3 vC;varying float vD;void main(){float d=max(0.0,1.0-length(vUv)),a=d*d*.6*(1.0-smoothstep(30.0,70.0,vD));if(a<.003)discard;gl_FragColor=vec4(vC,a);\n#include <colorspace_fragment>\n}'});

const _view=new T.Frustum(),_ball=new T.Sphere();
const _m=new T.Matrix4(),_w=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(0,0,0,'YXZ'),_v=new T.Vector3(),_one=new T.Vector3(1,1,1),_r=new T.Vector3(),LOOKS=Object.keys(CARS),FAR_CAR=HANDHELD?15:26,_to={x:0,y:0,z:0,yaw:0};
export class Traffic{
  // onTalk(글, x, y, z): 사람이 말할 때, onSound(이름, 크기, …): 차, 발소리, 말소리, 열차 소리(audio.js의 SOUNDS)
  constructor({scene,world,gfx,library,onTalk,onSound}){
    Object.assign(this,{scene,world,gfx,library,onTalk,onSound});this.metro=new Metro(this);this.riding=false;this.murmurAt=0;this.root=new T.Group();this.root.name='traffic';scene.add(this.root);this.cars=[];this.walkers=[];this.idle=[];this.meshes=null;this.next=0;this.count=0;this.time=0;this.at=null;this.visible=false;this.honkAt=0;this.talkAt=0;
  }
  // 물과 젖은 길에 비칠 몸체(mirror.js)
  get solids(){const m=this.meshes;return m&&this.root.visible?Object.keys(m).filter(k=>k!=='light'&&k!=='blob').map(k=>m[k]):[];}
  set visible(on){this.root.visible=this.root.matrixWorldAutoUpdate=on;}
  // 큰 도형을 만든다. 첫 화면에서 한 번만 한다.
  build(){
    const scan={uScan:{value:1e6},uBrake:{value:.8},uHot:{value:.7}},gfx=this.gfx,file=this.library.templates.get('player').entry.texture,map=this.library.textures.get(file),skin={base:1,y:0,z:0,hero:true};
    this.paint=new Paint(gfx,scan,'body');this.crewWear=new Paint(gfx,scan,'crew',OUTFIT_SHADE);this.crewSkin={basic:new T.MeshBasicMaterial({map}),high:gfx.litMaterial({map},skin)};
    this.walkSkin=this.library.material(file);this.walkWear=new Paint(gfx,scan,'wear',OUTFIT_SHADE,true);this.scan=scan;this.pairs=[this.paint,this.crewWear,this.crewSkin,this.walkSkin,this.walkWear];
    const many=(geometry,pair,count,tinted=false)=>{const m=new T.InstancedMesh(geometry,pair.basic??pair,count);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.receiveShadow=true;m.count=0;m.userData.pair=pair.basic?pair:null;if(tinted)for(let i=0;i<count;i++)m.setColorAt(i,TINTS[0]);this.root.add(m);return m;};
    const bike=bikeShape(0xf4f4fa);this.meshes={bike:many(bike,this.paint,MAX_CARS,true),bikeFar:many(coarse(bike,.11),this.paint,MAX_CARS,true),wheel:many(wheelShape(),this.paint,MAX_CARS*2),light:many(lightShape(),lightMaterial(),MAX_CARS),blob:many(new T.CircleGeometry(.42,14).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.3,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),MAX_WALKERS)};
    this.models={truck:truckShape()};for(const k in CARS){this.models[k]=CARS[k]();this.models[k+'Far']=CARS[k](true);}for(const [k,m]of Object.entries(this.models)){this.meshes[k]=many(m.paint,this.paint,MAX_CARS,true);this.meshes[k+'Trim']=many(m.trim,this.paint,MAX_CARS);}this.meshes.alloy=many(alloyShape(),this.paint,MAX_CARS*6);this.meshes.alloyFar=many(alloyShape(true),this.paint,MAX_CARS*6);
    this.meshes.light.renderOrder=6;this.crew={};
    for(const kind in CREW)this.crew[kind]=CREW[kind].map(look=>{const r=new Rider(this.library,scan,{skin:this.walkSkin,wear:this.walkWear});r.dress(look);r.sit(kind);r.root.updateMatrixWorld(true);const list=far=>r.parts.map(([m,pair])=>{const g=freeze(m);return many(far?coarse(g,.07):g,pair===r.skin?this.crewSkin:this.crewWear,MAX_CARS);}),parts=list(false);parts.far=list(true);r.drop();return parts;});
  }
  clear(){this.cars=[];for(const w of this.walkers)this.rest(w);this.walkers=[];this.at=null;this.visible=false;}
  rest(w){w.body.root.visible=false;this.idle.push(w.body);}
  join(w){w.body=this.idle.splice(Math.random()*this.idle.length|0,1)[0];w.body.root.visible=true;this.walkers.push(w);}
  // 사람 몸은 비싸서 한 프레임에 하나씩만 만들고, 사라진 사람의 몸을 다시 쓴다.
  makeBody(){const body=new Rider(this.library,this.scan,{skin:this.walkSkin,wear:this.walkWear});body.dress({face:(this.count*7+3)%20,color:this.count*3%10});this.count++;body.root.name='walker';body.root.visible=false;this.root.add(body.root);this.idle.push(body);}
  // s: {on: 필드에 있는가, run: 시간이 흐르는가, pos, riding: 탈것에 탔는가, train: 탄 열차 번호나 -1, clock: 열차 시각, eye: 카메라}
  update(dt,{on,run,pos,riding,train=-1,clock=0,eye}){
    if(!this.meshes){if(!this.library.templates.has('player'))return;this.build();}
    const high=this.gfx.quality==='high',busy=this.busy=lightGap(pos.x,pos.z)<30||beomGap(pos.x,pos.z)<30,bodies=(busy?CROWD:STREET)[high?1:0];if(this.count<(high?MAX_WALKERS:28))this.makeBody();
    this.near={};if(!on){if(this.at||this.cars.length)this.clear();return;}
    this.visible=true;this.metro.read(clock);this.riding=riding;if(!run&&this.at)dt=0;this.time+=dt;
    // 순간 이동했으면 새 자리에서 처음부터 채운다.
    const fresh=!this.at||Math.hypot(pos.x-this.at.x,pos.z-this.at.z)>40;if(fresh&&this.at)this.clear(),this.visible=true;this.at={x:pos.x,y:pos.y,z:pos.z};this.range=clamp(this.scene.fog?.far??92,48,140);
    if(fresh||this.time>=this.next){this.next=this.time+.4;this.fill(fresh,high,bodies,eye);this.metro.fill(fresh,high,eye,train);}
    if(dt){for(const c of[...this.cars])this.drive(c,dt,riding);for(const w of[...this.walkers])if(w.metro)this.metro.update(w,dt);else this.walk(w,dt,riding);this.listen(train,eye);}
    this.draw(high,eye);
  }
  // ---------- 새로 놓기와 치우기 ----------
  // 갑자기 나타나는 것이 보이지 않게 멀리 안개 속이나 등 뒤에만 놓는다.
  hidden(x,z,eye){const dx=x-eye.position.x,dz=z-eye.position.z,d=Math.hypot(dx,dz);if(d>this.range*.86)return true;eye.getWorldDirection(_v);return d>28&&dx*_v.x+dz*_v.z<-4;}
  fill(fresh,high,bodies,eye){
    const {x,z}=this.at,far=this.range,gone=o=>Math.hypot(o.x-x,o.z-z)>far+14;
    this.cars=this.cars.filter(c=>!gone(c)&&!(c.stuck>7&&this.hidden(c.x,c.z,eye)));this.walkers=this.walkers.filter(w=>{if(w.metro||!gone(w)&&!w.lost)return true;this.rest(w);return false;});
    const near=SPOTS.filter(p=>Math.hypot(p.x-x,p.z-z)<far),clear=(px,py,pz,r)=>this.cars.every(c=>Math.hypot(c.x-px,c.z-pz)>r||Math.abs(c.y-py)>4),want=Math.min(high?this.busy?MAX_CARS:20:this.busy?20:13,Math.round(near.length*8/21));
    if(near.length)for(let tries=fresh?160:12;tries--&&this.cars.length<want;){
      const p=any(near),way=WAYS[p.n],dir=Math.random()<.5?1:-1,d=Math.hypot(p.x-x,p.z-z);if(d<12||!fresh&&!this.hidden(p.x,p.z,eye)||!clear(p.x,p.y,p.z,13))continue;
      const roll=Math.random(),kind=roll<.45?'bike':roll<.82?'car':'truck',fast=kind!=='truck'&&Math.random()<.5,lane=laneOf(way,fast)*dir;alongWay(way,p.s,_p);const yaw=dir>0?_p.yaw:wrap(_p.yaw+Math.PI);
      const top=KINDS[kind].top*(.85+Math.random()*.3);this.cars.push({id:Math.random(),kind,way,dir,fast,s:p.s,x:_p.x+Math.cos(_p.yaw)*lane,z:_p.z-Math.sin(_p.yaw)*lane,y:smoothY(way,p.s),yaw,roll:0,pitch:0,spin:0,speed:top*.8,top,tint:any(TINTS),crew:Math.random()*6|0,stuck:0,wait:0});
    }
    const camp=CAMPS.find(c=>Math.hypot(c.x-x,c.z-z)<far*.8),inTown=this.walkers.filter(w=>w.camp).length,townies=camp?Math.ceil(bodies*.55):0;
    for(let tries=fresh?200:12,town=inTown;tries--&&this.idle.length&&this.walkers.filter(w=>!w.metro).length<bodies;){
      const w={x:0,y:0,z:0,yaw:Math.random()*6.28,speed:0,pace:1.15+Math.random()*.6,phase:Math.random(),camp:null,goal:null,pause:0,talked:-99,blocked:0,lost:false};
      if(town<townies&&(fresh||tries%3===0)){const a=Math.random()*6.28,d=3+Math.random()*6;w.x=camp.x+Math.cos(a)*d;w.z=camp.z+Math.sin(a)*d;w.y=camp.y;w.camp=camp;}
      else{if(!near.length)break;const p=any(near),way=WAYS[p.n];if(p.n>=ROADS.length)continue;alongWay(way,p.s,_p);w.way=way;w.s=p.s;w.dir=Math.random()<.5?1:-1;w.side=Math.random()<.5?1:-1;w.v=w.side*5.3;w.x=_p.x+Math.cos(_p.yaw)*w.v;w.z=_p.z-Math.sin(_p.yaw)*w.v;w.y=_p.y;}
      if(Math.hypot(w.x-x,w.z-z)<4||!fresh&&!this.hidden(w.x,w.z,eye)||this.step(w.x,w.y,w.z,.6)===null||this.walkers.some(o=>Math.hypot(o.x-w.x,o.z-w.z)<2.5))continue;
      this.join(w);if(w.camp)town++;
    }
  }
  // ---------- 차 ----------
  drive(c,dt,riding){
    const k=KINDS[c.kind],way=c.way,before=c.s;let want=c.top*(way.half===RING.half||HIGHWAYS.includes(way)?1.5:1);
    // 길 끝: 이어지는 길로 들어가고, 없으면 돌아서 나온다.
    if(!way.closed&&(c.dir>0?way.length-c.s:c.s)<5){
      const end=c.dir>0?way.length:0,next=[];for(const j of JOINS)if(j.to===way&&j.end===end)for(const dir of[1,-1]){if(!j.way.closed&&(dir>0?j.way.length-j.at:j.at)<16)continue;const yaw=alongWay(j.way,j.at,_to).yaw+(dir>0?0:Math.PI);if(Math.abs(wrap(yaw-c.yaw))<1.85)next.push({way:j.way,dir,s:j.at});}
      if(next.length)Object.assign(c,any(next));else c.dir=-c.dir;
    }
    const w=c.way,look=3.5+c.speed*.35,target=alongWay(w,c.s+c.dir*look,_to),lane=laneOf(w,c.fast)*c.dir,tx=target.x+Math.cos(target.yaw)*lane-c.x,tz=target.z-Math.sin(target.yaw)*lane-c.z,off=wrap(Math.atan2(-tx,-tz)-c.yaw);
    want*=clamp(1.1-Math.abs(off)*.9,.3,1);
    // 앞에 있는 차, 사람, 플레이어와 거리를 둔다.
    const fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),ahead=(o,wide)=>{const dx=o.x-c.x,dz=o.z-c.z;if(Math.abs(o.y-c.y)>2.6)return Infinity;const f=dx*fx+dz*fz;return f>0&&Math.abs(dx*fz-dz*fx)<wide?f:Infinity;};
    let blocker=false;const hold=(gap,speed)=>{want=Math.min(want,Math.max(0,speed+gap));};
    for(const o of this.cars){if(o===c)continue;const f=ahead(o,k.wide);if(f>22)continue;const same=Math.cos(o.yaw-c.yaw);if(same<-.5||same<.6&&o.id>c.id)continue;hold((f-k.half-KINDS[o.kind].half-1.6)*.9,Math.max(0,same)*o.speed);}
    for(const o of this.walkers){const f=ahead(o,k.wide);if(f<16)hold((f-k.half-1.4)*1.2,0);}
    const f=ahead(this.at,k.wide+(riding?.5:.2));if(f<20){hold((f-k.half-2)*1.2,0);blocker=f<k.half+5;}
    if(c.hit>this.time)want=0;c.speed+=clamp(want-c.speed,-26*dt,6*dt);c.speed=Math.max(0,c.speed);c.stuck=c.speed<.4?c.stuck+dt:0;
    c.wait=blocker&&c.speed<.6?c.wait+dt:0;if(c.wait>1.2&&this.time>this.honkAt){this.honkAt=this.time+4;this.onSound?.('honk',1);}
    const turn=clamp(off*4,-k.turn,k.turn)*Math.min(1,c.speed/3);c.yaw=wrap(c.yaw+turn*dt);const mx=-Math.sin(c.yaw)*c.speed*dt,mz=-Math.cos(c.yaw)*c.speed*dt;c.x+=mx;c.z+=mz;if(c.px||c.pz){c.x+=c.px*dt;c.z+=c.pz*dt;const k=Math.exp(-6*dt);c.px*=k;c.pz*=k;if(Math.hypot(c.px,c.pz)<.1)c.px=c.pz=0;} // 부딪혀 밀린 몫
    // 실제로 움직인 자리를 길에 비춰 s를 맞춘다.
    c.s+=c.dir*c.speed*dt*Math.max(0,Math.cos(off));const q=alongWay(w,c.s,_to);c.s+=clamp((c.x-q.x)*-Math.sin(q.yaw)+(c.z-q.z)*-Math.cos(q.yaw),-2,2);c.s=w.closed?mod(c.s,w.length):clamp(c.s,0,w.length);
    // 갈림길을 지날 때 가끔 옆길로 빠진다.
    if(w===way)for(const j of JOINS){if(j.way!==w||(before-j.at)*(c.s-j.at)>0||Math.abs(c.s-before)>5||before===c.s)continue;if(Math.abs(wrap(j.yaw-c.yaw))<(w.closed?1.2:1.75)&&j.to.length>30&&Math.random()<.35){c.way=j.to;c.dir=j.dir;c.s=j.end;break;}}
    const flat=smoothY(c.way,c.s),y=paved(c.x,c.z,flat)?.h??flat,old=c.y;c.y+=(y-c.y)*ease(dt,9);const climb=dt?(c.y-old)/dt:0;c.pitch+=(Math.atan2(climb,Math.max(4,c.speed))-c.pitch)*ease(dt,6);
    c.roll+=(turn*(c.kind==='bike'?.22:c.kind==='car'?.08:.02)*Math.min(1,c.speed/6)-c.roll)*ease(dt,6);c.spin=(c.spin+c.speed/WHEEL*dt)%(Math.PI*2);
  }
  // 플레이어의 탈것이 차에 닿았으면 {car, hard: 사고가 날 만큼 세게 부딪혔는가}를 준다. 살짝 닿은 차는 옆으로 밀려나며 멈칫한다. 탈것은 앞뒤 두 동그라미로, 차는 네모로 본다.
  hit({x,y,z,heading,speed,kind,grade}){
    const fx=-Math.sin(heading),fz=-Math.cos(heading),[long,r]=kind==='car'?[1.2,.85]:[.8,.38];
    for(const c of this.cars){const dx=x-c.x,dz=z-c.z;if(dx*dx+dz*dz>30||y-c.y>(c.kind==='truck'?2.9:1.5)||c.y-y>1.7||c.bumped>this.time)continue;const cx=-Math.sin(c.yaw),cz=-Math.cos(c.yaw);
      const L=KINDS[c.kind].half-.1,W=c.kind==='bike'?.3:.9;for(const s of[-1,1]){const px=dx+fx*long*s,pz=dz+fz*long*s,f=px*cx+pz*cz,v=px*-cz+pz*cx;if(Math.hypot(Math.max(0,Math.abs(f)-L),Math.max(0,Math.abs(v)-W))<r){
        // 두 차가 맞닿은 쪽으로 서로 얼마나 빨리 다가가고 있었는가
        let nx=clamp(f,-L,L)*cx-clamp(v,-W,W)*cz-px,nz=clamp(f,-L,L)*cz+clamp(v,-W,W)*cx-pz,l=Math.hypot(nx,nz);if(l<.05){nx=-dx;nz=-dz;l=Math.hypot(nx,nz)||1;}nx/=l;nz/=l;const force=(fx*speed-cx*c.speed)*nx+(fz*speed-cz*c.speed)*nz;if(force<1.5)continue;
        const hard=force>=carCrashAt(rideSpec({ride:kind,grade}));c.hit=this.time+(hard?4:.7);c.bumped=this.time+(hard?0:.5);if(hard)c.speed=0;else{const k=Math.min(7,2+force*.3);c.px=nx*k;c.pz=nz*k;c.speed*=.5;}return {car:c,hard,force};}}}
    return null;
  }
  // ---------- 사람 ----------
  // 그 자리에 설 수 있으면 서는 높이, 없으면 null. rise는 오르내릴 수 있는 높이다.
  step(x,y,z,rise){
    const g=this.world.groundBelow(x,y+rise,z,3);if(g===null||Math.abs(g-y)>rise+.05)return null;const h=Math.round(g);if(!isSolid(this.world.getBlock(Math.floor(x),h-1,Math.floor(z))))return null;
    for(const a of[-.27,.27])for(const b of[-.27,.27])for(let k=0;k<2;k++)if(isSolid(this.world.getBlock(Math.floor(x+a),h+k+(rise>.9?1:0),Math.floor(z+b))))return null;return g;
  }
  walk(w,dt,riding){
    const px=this.at.x-w.x,pz=this.at.z-w.z,d=Math.hypot(px,pz),level=Math.abs(this.at.y-w.y)<2.5;let want=w.pace,face=null;
    // 플레이어가 가까이 오면 멈춰서 바라보고 한마디 한다.
    if(level&&!riding&&d<3.2&&this.time-w.talked>45&&this.time>this.talkAt){w.talked=this.time;w.pause=3;this.talkAt=this.time+4;this.onTalk?.(w.line=any((w.metro&&Math.random()<.7?METRO_LINES:LINES).filter(l=>l!==w.line)),w.x,w.y+2.15,w.z);this.onSound?.('chatter',.9,w.body.face);}
    if(w.pause>0){w.pause-=dt;want=0;if(level&&d<5&&this.time-w.talked<4)face=Math.atan2(-px,-pz);}
    if(face===null&&want){
      let gx,gz;
      if(w.zone){
        if(!w.goal||Math.hypot(w.goal.x-w.x,w.goal.z-w.z)<.5){if(w.goal&&Math.random()<.85)w.pause=3+Math.random()*12;w.goal=w.zone();}
        gx=w.goal.x;gz=w.goal.z;
      }else if(w.camp){
        if(!w.goal||Math.hypot(w.goal.x-w.x,w.goal.z-w.z)<.6){if(w.goal&&Math.random()<.5)w.pause=1+Math.random()*4;const a=Math.random()*6.28,r=2.5+Math.random()*(TOWN_WALK-2.5);w.goal={x:w.camp.x+Math.cos(a)*r,z:w.camp.z+Math.sin(a)*r};}
        gx=w.goal.x;gz=w.goal.z;
      }else{
        if(w.dir>0?w.s>w.way.length-3:w.s<3)w.dir=-w.dir;
        // 가로등과 다리 난간을 피해 갓길에서 길 쪽으로 비켜선다.
        const q=alongWay(w.way,w.s,_to);w.s+=(w.x-q.x)*-Math.sin(q.yaw)+(w.z-q.z)*-Math.cos(q.yaw);let lane=0;
        for(const v of[5.3,4.2,3.7]){let ok=true;for(const f of[.7,1.8,3]){const p=alongWay(w.way,w.s+w.dir*f,_to),x=p.x+Math.cos(p.yaw)*v*w.side,z=p.z-Math.sin(p.yaw)*v*w.side;if(postAt(Math.floor(x),Math.floor(z))||this.step(x,p.y,z,1.1)===null){ok=false;break;}}if(ok){lane=v;break;}}
        w.v+=clamp((lane||3.7)*w.side-w.v,-1.6*dt,1.6*dt);const p=alongWay(w.way,w.s+w.dir*1.5,_to);gx=p.x+Math.cos(p.yaw)*w.v;gz=p.z-Math.sin(p.yaw)*w.v;
      }
      face=Math.atan2(w.x-gx,w.z-gz);
      // 앞에 사람이 서 있으면 기다린다.
      const fx=-Math.sin(w.yaw),fz=-Math.cos(w.yaw);if(level&&d<2&&px*fx+pz*fz>0)want=0;
      for(const o of this.walkers)if(o!==w&&Math.abs(o.y-w.y)<2){const dx=o.x-w.x,dz=o.z-w.z,e=Math.hypot(dx,dz);if(e<1&&dx*fx+dz*fz>0)face-=.9;} // 마주 오는 사람은 오른쪽으로 비킨다
    }
    const off=face===null?0:wrap(face-w.yaw);w.yaw=wrap(w.yaw+clamp(off*6,-4,4)*dt);want*=Math.max(0,Math.cos(off));w.speed+=(want-w.speed)*ease(dt,8);
    if(w.speed>.05){
      const x=w.x-Math.sin(w.yaw)*w.speed*dt,z=w.z-Math.cos(w.yaw)*w.speed*dt,y=this.step(x,w.y,z,w.camp||w.zone?.6:1.1);
      if(y===null){w.speed=0;w.goal=null;w.blocked+=dt;if(w.way&&w.blocked>.4){w.dir=-w.dir;w.blocked=0;w.turns=(w.turns??0)+1;if(w.turns>6)w.lost=true;}}
      else{w.x=x;w.z=z;w.floor=y;w.blocked=0;}
    }
    // 플레이어와 얼굴이 맞닿지 않게 살짝 물러선다.
    if(level&&d<1.5&&d>.01){const k=Math.min(1.5-d,2.2*dt)/d,x=w.x-px*k,z=w.z-pz*k,y=this.step(x,w.y,z,.6);if(y!==null){w.x=x;w.z=z;w.floor=y;}}
    if(w.floor!==undefined)w.y+=(w.floor-w.y)*ease(dt,14);w.phase=(w.phase+dt*(w.speed>.15?w.speed/STRIDE:.4))%1;
  }
  // ---------- 소리 ----------
  // 옆을 지나가는 차, 가까운 사람의 발소리, 여럿이 모인 곳의 웅성거림
  listen(train,eye){
    const play=(...a)=>this.onSound?.(...a),{x,y,z}=this.at;this.metro.listen(this.at,train,play);
    // 종류마다 가장 가까운 한 대의 엔진 소리를 낸다(audio.around). 다가올 때는 음이 높고 지나가면 낮아진다.
    const m=eye.matrixWorld.elements,near=(kind,px,py,pz,speed,top,reach)=>{const d=Math.hypot(px-x,py-y,pz-z),k=1-d/reach,old=this.near[kind];if(k<=0||old&&old.k>=k)return;const side=d<.5?0:((px-x)*m[0]+(pz-z)*m[2])/d,was=this.heard?.[kind],rate=was&&was.of===top.of?clamp((was.d-d)/Math.max(.001,this.time-was.at),-30,30):0,shift=was&&was.of===top.of?was.shift+(1+rate*.006-was.shift)*.15:1;this.near[kind]={k,speed:clamp(speed/top.top,0,1),shift,pan:side,d,of:top.of,at:this.time};};
    if(train<0){for(const c of this.cars)near(c.kind,c.x,c.y,c.z,c.speed,{top:22,of:c},c.kind==='truck'?40:34);this.metro.trains.forEach((t,i)=>{if(t.speed>.3){const p=this.metro.where(i);near('train',p.x,p.y,p.z,t.speed,{top:22,of:t},60);}});}
    this.heard=this.near;
    for(const c of this.cars){const d=Math.hypot(c.x-x,c.y-y,c.z-z),coming=d<(c.far??1e9);if(!coming&&c.closing&&d<16&&c.speed>4&&train<0)play('pass',1-d/18,c.kind);c.closing=coming;c.far=d;}
    let crowd=0;for(const w of this.walkers){const d=Math.hypot(w.x-x,w.y-y,w.z-z);if(d<13)crowd++;const foot=w.phase*2|0;if(foot!==w.foot){w.foot=foot;if(w.speed>.4&&d<8)play('step',(1-d/8)*.8);}}
    if(crowd>=3&&this.time>this.murmurAt){this.murmurAt=this.time+1.2+Math.random()*3.2;play('murmur',Math.min(1,crowd/8));}
  }
  // ---------- 그리기 ----------
  draw(high,eye){
    const M=this.meshes,light=this.world.matOpaque.color;for(const p of this.pairs)if(p!==this.walkSkin)p.basic.color.copy(light);this.library.tint(this.walkSkin,light);
    const all=[...Object.values(M),...Object.values(this.crew).flat().flatMap(c=>[...c,...c.far])];for(const m of all){m.count=0;if(m.userData.pair)m.material=high?m.userData.pair.high:m.userData.pair.basic;}
    const far=this.scene.fog?.far??1e9;_view.setFromProjectionMatrix(_w.multiplyMatrices(eye.projectionMatrix,_m.copy(eye.matrixWorld).invert()));const hidden=(x,y,z,r)=>{const m=eye.matrixWorld.elements;_ball.center.set(x,y,z);_ball.radius=r;return (eye.position.x-x)*m[8]+(eye.position.y-y)*m[9]+(eye.position.z-z)*m[10]>far+r||!_view.intersectsSphere(_ball);};
    const put=(m,matrix,tint)=>{m.setMatrixAt(m.count,matrix);if(tint)m.setColorAt(m.count,tint);m.count++;};
    for(const c of this.cars){
      if(hidden(c.x,c.y+1.5,c.z,5))continue; // 화면 밖이거나 안개 속
      if(this.world.groundBelow(c.x,c.y+1,c.z,3)===null)continue; // 아직 불러오지 않은 땅 위에는 그리지 않는다
      const bike=c.kind==='bike',hover=bike?.04:.02+Math.sin(this.time*17+c.id*9)*.004,away=(c.x-eye.position.x)**2+(c.y-eye.position.y)**2+(c.z-eye.position.z)**2>FAR_CAR**2,look=c.kind==='car'?LOOKS[c.id*997%LOOKS.length|0]+(away?'Far':''):bike&&away?'bikeFar':c.kind;_m.compose(_v.set(c.x,c.y+hover,c.z),_q.setFromEuler(_e.set(c.pitch,c.yaw,c.roll,'YXZ')),_one);put(M[look],_m,c.tint);if(!bike){const o=this.models[look];put(M[look+'Trim'],_m);for(const [x,y,f]of o.wheels)put(away?M.alloyFar:M.alloy,_w.compose(_v.set(x,y,-f),_q.setFromEuler(_e.set(-c.spin*WHEEL/o.radius,0,0,'XYZ')),_r.setScalar(o.radius)).premultiply(_m));}
      if(bike)for(const f of[AXLE,-AXLE])put(M.wheel,_w.makeRotationX(-c.spin).setPosition(0,WHEEL,-f).premultiply(_m));
      const crew=this.crew[c.kind];if(crew){const set=crew[c.crew%crew.length];for(const m of away?set.far:set)put(m,_m);}
      _w.compose(_v.set(c.x,c.y,c.z),_q.setFromEuler(_e.set(c.pitch,c.yaw,0,'YXZ')),_one);put(M.light,_w);
    }
    for(const w of this.walkers){
      const b=w.body,dx=w.x-eye.position.x,dz=w.z-eye.position.z,d=Math.hypot(dx,dz),m=eye.matrixWorld.elements,level=Math.abs(w.y-eye.position.y)<3;
      // 등 뒤에 있거나 카메라와 겹치거나 먼 열차 안에 있는 사람은 그리지 않는다.
      const seen=!(d>4&&-(dx*m[8]+dz*m[10])<-3&&Math.abs(m[9])<.5)&&!(level&&d<.55)&&!(w.mode==='ride'&&d>46)&&!hidden(w.x,w.y+.9,w.z,1.8);b.root.visible=seen;if(!seen)continue;
      const top=w.metro?w.y:lift(w.x,w.y,w.z);b.root.position.set(w.x,top,w.z);b.root.rotation.y=w.yaw;if(w.sit)b.sitDown(w.sit);else{b.standUp();const said=(this.time-w.talked)/1.9,gone=Math.min(.1,this.time-(w.drawn??this.time));w.drawn=this.time;if(w.speed>.15)b.actor.glide('walk',w.phase,gone);else if(said>=0&&said<1)b.actor.glide('talk',said,gone);else b.actor.glide('idle',w.phase,gone);}
      if(b.quality!==high){b.quality=high;for(const [m,p]of b.parts)m.material=high?p.high:p.basic;}
      if(w.mode!=='ride'&&w.mode!=='in')put(M.blob,_w.makeTranslation(w.x,(w.metro?w.floor??w.y:top)+.05,w.z));
    }
    for(const m of all){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.visible=m.count>0;}
  }
  diagnostics(){return {cars:this.cars.map(({kind,x,y,z,yaw,speed,stuck,way,s})=>({kind,x,y,z,yaw,speed,stuck,way:WAYS.indexOf(way),s})),walkers:this.walkers.map(({x,y,z,yaw,speed,camp,way,lost,mode,sit,train})=>({x,y,z,yaw,speed,mode,sit,train,town:!!camp,way:way?WAYS.indexOf(way):-1,lost}))};}
}
