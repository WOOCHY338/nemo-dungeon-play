// cyber.js — 블록이 아닌 사이버펑크 장식: 도는 홀로그램 고리, 거리의 김, 날아다니는 차, 네온 간판, 몬스터와 캐릭터에 붙이는 기계 부품.
// 모두 눈에 보이기만 한다. 충돌과 전투 판정은 바뀌지 않는다.
import * as T from '../lib/three.module.js';
import { screenMesh,fadeAway } from './screens.js';
import { reducedMotion } from './effects.js';
import { softBox } from './toon-shape.js';
import { islandGap } from '../shared/regions.js';

export const METAL={brass:0x5a6688,light:0x9fb4d8,dark:0x1b1e30,copper:0xff2e88,iron:0x3c4258,patina:0x2c5f7a,leather:0x191b2b,green:0x26e2ff,purple:0xff2ea6,amber:0xfade34};
const SHADE={base:.82,y:.18,z:.06}; // 기본 화질에 굽는 면 음영. 고화질은 litMaterial이 이 값을 나눠 낸다.
// 여러 도형을 색을 입혀 하나로 합친다.
export class Parts{
  constructor(){this.p=[];this.n=[];this.c=[];this.i=[];}
  geo(g,color,{x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}={}){
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz)));
    const {position:p,normal:n}=g.attributes,c=new T.Color(color),first=this.p.length/3;
    for(let i=0;i<p.count;i++){const k=SHADE.base+SHADE.y*n.getY(i)+SHADE.z*n.getZ(i);this.p.push(p.getX(i),p.getY(i),p.getZ(i));this.n.push(n.getX(i),n.getY(i),n.getZ(i));this.c.push(c.r*k,c.g*k,c.b*k);}
    if(g.index)for(const i of g.index.array)this.i.push(first+i);else for(let i=0;i<p.count;i++)this.i.push(first+i);g.dispose();return this;
  }
  box(x,y,z,w,h,d,color,o={}){return this.geo(new T.BoxGeometry(w,h,d),color,{x,y,z,...o});}
  tube(x,y,z,r,h,color,o={}){return this.geo(new T.CylinderGeometry(o.top??r,r,h,o.sides??8),color,{x,y,z,...o});}
  // z축을 보고 선 홀로그램 고리: 끊어진 바깥 고리와 안쪽 조각 셋
  ring(x,y,z,r,d,color=METAL.green,inner=METAL.copper){
    for(let i=0;i<14;i++){if(i%7===3)continue;const a=i/14*Math.PI*2;this.box(x+Math.cos(a)*r,y+Math.sin(a)*r,z,r*.08,r*.4,d*.4,color,{rz:a});}
    for(let i=0;i<3;i++){const a=i/3*Math.PI*2;this.box(x+Math.cos(a)*r*.68,y+Math.sin(a)*r*.68,z,r*.1,r*.46,d*.4,inner,{rz:a});}return this;
  }
  build(){const g=new T.BufferGeometry();for(const [k,a]of[['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));g.setIndex(this.i);g.computeBoundingSphere();return g;}
}
const cache=new Map();
export const shape=(key,make)=>{if(!cache.has(key)){const p=new Parts();make(p);cache.set(key,p.build());}return cache.get(key);};
const ring=()=>shape('ring',p=>p.ring(0,0,0,1,.24));

// 기본·고화질 재질 한 쌍. 화면 밝기는 월드 재질의 색을 따른다.
export class MetalMaterials{
  constructor(gfx){this.gfx=gfx;this.basic=new T.MeshBasicMaterial({vertexColors:true});this.high=gfx.litMaterial({vertexColors:true},SHADE);this.holo=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.75,depthWrite:false,side:T.DoubleSide,toneMapped:false});}
  // 고리와 간판은 빛이라서 낮밤과 관계없이 같은 밝기다.
  get gears(){return this.holo;}
  get current(){return this.gfx.quality==='high'?this.high:this.basic;}
  sync(world){this.basic.color.copy(world.matOpaque.color);}
}

// 연기: 네모난 김 덩이가 환풍기와 길바닥에서 피어올라 커지며 옅어진다. 인스턴스 하나로 모두 그린다.
// 자리는 구멍마다 한 번만 적고, 피어오르는 움직임은 셰이더가 시각으로 계산한다.
const PUFFS=6,FAR_SMOKE=new T.Color(0x8a6fb8);
const PUFF_PARS=`attribute vec4 aSpot;attribute vec4 aMove;attribute vec3 aTint;attribute vec2 aIndex;uniform float uTime;uniform vec3 uFar;varying vec3 vPuff;
mat3 nwTurn(float a,float b){float c=cos(a),s=sin(a),d=cos(b),e=sin(b);return mat3(d,s*e,-c*e,0.0,c,s,e,-s*d,c*d);}`;
const PUFF_BODY=`float i=aIndex.x,j=aIndex.y,k=fract(uTime*aMove.x+j/${PUFFS}.0+i*.37),big=max(.001,aSpot.w*(.5+k*2.1)*min(1.0,(1.0-k)*3.0));
vPuff=mix(aTint,uFar,k*.8);vec3 transformed=nwTurn(k*1.3+j,i+j*1.7+k)*position*big+aSpot.xyz+vec3(k*aMove.y,k*aMove.z,sin(i*2.1+j+k*4.0)*.6*aSpot.w);`;
export class Smoke{
  constructor(scene,max=48){
    this.max=max;this.time={value:0};const material=this.material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.15,depthWrite:false});
    material.onBeforeCompile=shader=>{
      shader.uniforms.uTime=this.time;shader.uniforms.uFar={value:FAR_SMOKE};
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+PUFF_PARS).replace('#include <begin_vertex>',PUFF_BODY);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPuff;').replace('#include <color_fragment>','diffuseColor.rgb*=vPuff;');
    };
    material.customProgramCacheKey=()=>'nd-smoke';
    const box=new T.BoxGeometry(1,1,1),g=this.geometry=new T.InstancedBufferGeometry();g.index=box.index;g.setAttribute('position',box.attributes.position);
    for(const [name,size]of[['aSpot',4],['aMove',4],['aTint',3],['aIndex',2]])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(max*PUFFS*size),size));
    g.instanceCount=0;this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;g.boundingSphere=new T.Sphere(new T.Vector3(),1);scene.add(this.mesh);this.count=0;
  }
  set(spots){
    const {aSpot,aMove,aTint,aIndex}=this.geometry.attributes,c=new T.Color();let n=0;
    spots.slice(0,this.max).forEach((s,i)=>{c.setHex(s.color??0x6d6a94);for(let j=0;j<PUFFS;j++,n++){aSpot.setXYZW(n,s.x,s.y,s.z,s.size??1);aMove.setXYZW(n,s.speed??.13,s.drift??5,s.rise??11,0);aTint.setXYZ(n,c.r,c.g,c.b);aIndex.setXY(n,i,j);}});
    for(const a of[aSpot,aMove,aTint,aIndex])a.needsUpdate=true;this.count=this.geometry.instanceCount=n;
  }
  update(time,world){
    this.mesh.visible=this.count>0;if(!this.count)return;this.time.value=time;
    if(world.matOpaque===world.basicMaterials.opaque)this.material.color.copy(world.matOpaque.color);else this.material.color.setHex(0xffffff);
  }
}

// 날아다니는 차. 앞은 +x다. 앞에 흰 등, 뒤에 붉은 등, 아래에 네온이 있다.
export const car=k=>shape('car'+k,p=>{const body=[0xffdc1c,0xff3a6a,0xf2f0ff][k],glow=[METAL.green,METAL.amber,METAL.copper][k],hull=(x,y,z,w,h,d,c)=>p.geo(softBox(w,h,d,3,4),c,{x,y,z});
  hull(0,0,0,4.4,.85,2,body);hull(-.35,.42,0,2.5,.85,1.6,0x101a34);hull(1.75,-.12,0,1.3,.5,1.9,body);p.box(2.2,.02,0,.12,.14,1.3,0xf4fbff).box(-2.14,.06,0,.12,.14,1.4,0xff2430).box(0,-.42,0,3,.08,1.3,glow);
  for(const s of[-1,1]){p.geo(softBox(1.5,.1,.5,3,3),body,{x:-1.9,y:.62,z:s*.75,rz:-.35});for(const x of[-1.35,1.35])p.tube(x,-.16,s*1.1,.42,.24,METAL.dark,{sides:12}).tube(x,-.3,s*1.1,.36,.06,glow,{sides:12});}});

// 네온 간판: 낱말 열여섯 개를 한 그림에 세로로 그려 두고, 한 구역의 간판을 도형 하나로 합친다.
const WORDS=['신경접속','의체','電腦','기억거래','義體','무중력','인공안구','未來','궤도행','양자뇌','복제금지','夢','산소충전','꿈판매','不眠','전뇌'],TINT=['#26e2ff','#ff2e92','#fade34'],COLS=WORDS.length;let board=null;
function signBoard(){
  if(board)return board;const cv=document.createElement('canvas');cv.width=128*COLS;cv.height=512;const c=cv.getContext('2d');c.textAlign='center';c.textBaseline='middle';
  WORDS.forEach((w,i)=>{const x=i*128,tint=TINT[i%3],solid=i%4===1,n=[...w].length,step=Math.min(150,440/n);c.fillStyle=solid?tint:'#0c0d1a';c.fillRect(x,0,128,512);c.strokeStyle=solid?'#0c0d1a':tint;c.lineWidth=8;c.strokeRect(x+9,9,110,494);c.fillStyle=solid?'#0c0d1a':tint;c.font=`900 ${Math.min(92,step*.86)|0}px "Malgun Gothic",sans-serif`;[...w].forEach((ch,k)=>c.fillText(ch,x+64,256+(k-(n-1)/2)*step));});
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return board=fadeAway(new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}));
}
export function signMesh(spots){
  const p=[],uv=[];for(const {x,y,z,f:[fx,fz],text,size=1} of spots){const w=.95*size,h=3.8*size,u=(text%COLS)/COLS,v=1/COLS;
    for(const s of[1,-1]){const nx=-fz*s*.09,nz=fx*s*.09,q=(a,b)=>[x+fx*a*w*s+nx,y+b*h,z+fz*a*w*s+nz],A=q(-1,-1),B=q(1,-1),D=q(1,1),E=q(-1,1);p.push(...A,...B,...D,...A,...D,...E);uv.push(u,0,u+v,0,u+v,1,u,0,u+v,1,u,1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();const m=new T.Mesh(g,signBoard());return m;
}

// 안개 너머로 비치는 먼 도시의 그림자. 카메라를 따라다니는 둥근 띠 두 겹이고 뒤쪽이 더 옅다.
// 먼 도시는 땅이 GROUND 높이이고 AWAY칸 떨어져 있다고 친다. 그래서 하늘로 올라가면 눈높이보다 아래로 내려가고, 밑동은 안개 색에 녹아 땅과 이어진다.
const GROUND=66,AWAY=300;
class Skyline{
  constructor(scene,gfx){this.gfx=gfx;this.root=new T.Group();scene.add(this.root);this.blocks=[];this.layers=[0,1].map(k=>{const m=new T.Mesh(this.ring(k),new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false,side:T.DoubleSide,depthWrite:false}));m.frustumCulled=false;m.renderOrder=1e6+2-k;this.root.add(m);return m;});
    this.lights=new T.Mesh(this.windows(),new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.95,blending:T.AdditiveBlending}));this.lights.frustumCulled=false;this.lights.renderOrder=1e6+3;this.root.add(this.lights);}
  // 먼 건물의 불 켜진 창과 세로 네온. 앞줄 건물의 벽 안에만 켠다.
  windows(){
    let seed=91;const r=()=>{seed=(Math.imul(seed,1103515245)+12345)&0x7fffffff;return (seed>>8)%10000/10000;},p=[],col=[],R=.85,c=new T.Color();
    for(let i=0;i<3200;i++){const b=this.blocks[(r()*this.blocks.length)|0],kind=r(),tall=kind<.045,board=kind>.985,w=board?.009:tall?.0028:.0021,h=board?.026:tall?.07+r()*.06:.0034,y=.03+r()*.05+r()*Math.max(0,b.h-h-.09),a=b.a+w+r()*Math.max(0,b.w-w*2);c.setHex((tall||board?[0x26e2ff,0xff2e92,0xff2e92,0xffb03a]:[0xffb45a,0xffb45a,0xffce7a,0x6ad8ff,0x26e2ff,0xff5aa8])[(r()*(tall||board?4:6))|0]).multiplyScalar(tall||board?.95:.3+r()*.5);const v=(b,t)=>[Math.cos(b)*R,t,Math.sin(b)*R],A=v(a-w,y),B=v(a+w,y),C=v(a+w,y+h),D=v(a-w,y+h);p.push(...A,...B,...C,...A,...C,...D);for(let k=0;k<6;k++)col.push(c.r,c.g,c.b);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
  }
  ring(layer){
    let seed=layer*77+5;const r=()=>{seed=(Math.imul(seed,1103515245)+12345)&0x7fffffff;return (seed>>8)%10000/10000;},p=[],col=[],R=.86+layer*.06,haze=1/SHADOW_TONE[layer];
    // 꼭짓점 색은 건물 색에 곱하는 값이다. 땅에서는 안개 색과 똑같아지고 FADE보다 높으면 건물 색 그대로다.
    const FADE=.2,tint=y=>1+(haze-1)*Math.max(0,1-y/FADE)**1.5;
    const quad=(a0,a1,y0,y1,b0=a0,b1=a1)=>{const v=(a,y)=>[Math.cos(a)*R,y,Math.sin(a)*R],A=v(a0,y0),B=v(a1,y0),C=v(b1,y1),D=v(b0,y1),e=tint(y0),f=tint(y1);p.push(...A,...B,...C,...A,...C,...D);for(const k of[e,e,f,e,f,f])col.push(k,k,k);};
    // 층층이 좁아지는 고층 건물과 안테나
    for(let a=0;a<Math.PI*2;){const w=.03+r()*.05,h=.13+r()*r()*.34+layer*.08,m=a+w/2,step=r();for(const [y0,y1]of[[0,.05],[.05,.1],[.1,Math.min(h,FADE)],[FADE,h]])if(y1>y0)quad(a,a+w,y0,y1);if(!layer)this.blocks.push({a,w,h});
      if(step<.55){quad(m-w*.34,m+w*.34,h,h+.035);if(step<.3)quad(m-w*.18,m+w*.18,h+.035,h+.075);quad(m-.0015,m+.0015,h,h+.11);}
      else if(step<.75){quad(a,a+w*.4,h,h+.05);quad(a+w*.2-.0012,a+w*.2+.0012,h+.05,h+.09);}
      a+=w*(.85+r()*.35);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
  }
  // 먼바다로 나가면 수평선 아래로 가라앉고, 물속에서는 보이지 않는다.
  update(camera,visible){const off=Math.max(0,Math.min(1,(islandGap(camera.position)-400)/110));this.root.visible=visible=visible&&off<1&&!this.gfx.indoor;if(!visible)return;const s=camera.far*.88,{x,y,z}=camera.position;this.root.scale.setScalar(s);this.root.position.set(x,y-(Math.max(-.06,(y-GROUND)/AWAY)+off*off*.62)*s,z);this.layers.forEach((m,k)=>m.material.color.copy(this.gfx.background).multiplyScalar(SHADOW_TONE[k]));}
}
const SHADOW_TONE=[.42,.6];

const _m=new T.Matrix4(),_q=new T.Quaternion();
// 장소마다 다른 장식을 세우고 움직인다. places.js가 장소가 바뀔 때 부른다.
export class CityDecor{
  // metal을 받으면 그 재질을 같이 쓰고 먼 도시 그림자는 만들지 않는다(구역마다 하나씩 있는 장식).
  constructor({scene,world,gfx,metal=null}){Object.assign(this,{scene,world,gfx});this.root=new T.Group();scene.add(this.root);this.metal=metal??new MetalMaterials(gfx);this.smoke=new Smoke(scene);this.skyline=metal?null:new Skyline(scene,gfx);this.shown=false;this.gears=[];this.ships=[];this.indoor=false;}
  mesh(geometry){const m=new T.Mesh(geometry,this.metal.current);this.root.add(m);return m;}
  addGear(x,y,z,r,turn,speed,flat=false){this.gears.push({at:new T.Vector3(x,y,z),size:new T.Vector3(r,r,r),turn:new T.Euler(flat?-Math.PI/2:0,turn,0,'YXZ'),speed});}
  // 고리를 모두 한 번에 그린다.
  buildGears(){
    const n=this.gears.length;if(!n)return;const m=this.wheels=new T.InstancedMesh(ring(),this.metal.gears,n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.matrixAutoUpdate=false;this.root.add(m);this.turnGears(0);m.computeBoundingSphere();
  }
  turnGears(time){const m=this.wheels;this.gears.forEach((g,i)=>{g.turn.z=time*g.speed;m.setMatrixAt(i,_m.compose(g.at,_q.setFromEuler(g.turn),g.size));});m.instanceMatrix.needsUpdate=true;}
  clear(){this.shown=false;this.wheels?.dispose();this.wheels=null;this.root.clear();this.gears=[];this.ships=[];this.smoke.set([]);}
  // 필드에 있는 동안 먼 도시 그림자만 보인다.
  outdoor(){this.clear();this.shown=true;this.indoor=false;}
  set visible(on){this.root.visible=this.root.matrixWorldAutoUpdate=this.smoke.mesh.visible=on;}
  // signs: 네온 간판 자리, screens: 영상 화면 자리
  field(r,{signs,screens}){
    this.clear();this.shown=true;this.indoor=false;const gen=this.world.gen,vents=[];
    // 던전 문 위에서 도는 홀로그램 고리. 머리보다 훨씬 높아서 걸리지 않는다.
    const {x,y,z,facing:[fx,fz]}=r.gate,turn=Math.atan2(fx,fz),at=(a,h,b)=>[x+fz*a+fx*b,y+h,z-fx*a+fz*b];
    for(const [a,h,size,speed]of[[-1.55,6.9,1.35,.5],[1.05,7.2,1.1,-.62],[3,5.9,.8,.85],[-3.4,5.6,.7,-.95]])this.addGear(...at(a,h,-1.28),size,turn,speed);
    // 길바닥의 환기 구멍: 고리가 천천히 돌고 김이 샌다. 평평하고 마른 땅에만 놓는다.
    for(let i=0;i<90&&vents.length<10;i++){const a=i*2.39996,d=Math.sqrt((i+.5)/90)*(r.radius-6),vx=Math.floor(r.center.x+Math.cos(a)*d),vz=Math.floor(r.center.z+Math.sin(a)*d),q=gen.columnInfo(vx,vz);
      if(q.waterTop>q.h||Math.hypot(vx-r.gate.x,vz-r.gate.z)<9||Math.hypot(vx-r.camp.x,vz-r.camp.z)<19||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>gen.columnInfo(vx+dx,vz+dz).h!==q.h))continue;
      this.addGear(vx+.5,q.h+1.03,vz+.5,.95,0,i%2?.35:-.35,true);vents.push({x:vx+.5,y:q.h+1,z:vz+.5,size:.26,rise:2.6,drift:.4,speed:.3,color:0xa8a4d0});}
    this.smoke.set(vents);
    this.buildGears();
    if(signs.length)this.root.add(signMesh(signs));if(screens.length)this.root.add(screenMesh(screens));
    for(let i=0;i<7;i++){const g=new T.Group();g.add(new T.Mesh(car(i%3),this.metal.current));this.root.add(g);this.ships.push({g,x:r.center.x,z:r.center.z,y:r.camp.y+17+i*3.4,radius:22+(i*13)%46,speed:(i%2?-1:1)*(.3-i*.02),phase:i*2.4});}
  }
  // 던전 방의 양쪽 벽 높은 곳에서 도는 홀로그램 고리
  dungeon(d){
    this.clear();this.indoor=true;
    for(const w of d.doorways)for(const [a,size,speed]of[[-1.3,1.05,.5],[.75,.95,-.55]])this.addGear(w.x+a,w.y+6.5,w.z-.18,size,Math.PI,speed);
    for(const room of d.rooms){if(room.kind==='entry')continue;const boss=room.kind==='boss',y=room.floor+room.height-(boss?4.2:2.6),size=boss?2:1.25;
      for(const s of[-1,1])for(const w of boss?[9,19]:[9]){const x=s<0?room.x0+.16:room.x1+.84,z=room.z0+w+.5;this.addGear(x,y,z,size,Math.PI/2,.4*s);this.addGear(x,y-size*.75,z+size*1.72,size*.82,Math.PI/2,-.49*s);}}
    this.buildGears();
  }
  update(time,camera){
    this.skyline?.update(camera,this.shown);const still=reducedMotion(),material=this.metal.current;this.metal.sync(this.world);if(this.indoor)this.metal.basic.color.multiplyScalar(.62);this.metal.high.color.setScalar(this.indoor?.8:1);
    if(this.wheels){this.wheels.material=this.metal.gears;if(!still)this.turnGears(time);}
    for(const s of this.ships){const a=s.phase+(still?0:time*s.speed);s.g.position.set(s.x+Math.cos(a)*s.radius,s.y+Math.sin(time*.4+s.phase)*.8,s.z+Math.sin(a)*s.radius);s.g.rotation.y=-a-Math.PI/2*Math.sign(s.speed);for(const m of s.g.children)m.material=material;}
    this.smoke.update(still?3:time,this.world);
  }
}

// ---------- 몬스터와 캐릭터의 기계 부품 ----------
// 그림을 푸른 강철 쪽으로 물들인다. 원래 색은 조금 남겨 종류를 구분할 수 있게 하고, 아주 밝고 진한 색(눈, 불꽃)은 그대로 둔다.
const RAMP=[[0,[16,16,32]],[.3,[62,62,100]],[.55,[116,126,172]],[.8,[182,204,234]],[1,[240,252,255]]];
export function steelTexture(map,mix=.74){
  const {width:w,height:h}=map.image,cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');c.drawImage(map.image,0,0);const img=c.getImageData(0,0,w,h),d=img.data;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2],hi=Math.max(r,g,b),sat=hi?(hi-Math.min(r,g,b))/hi:0,l=Math.min(1,(.3*r+.59*g+.11*b)/255*1.12);
    const k=r>215&&r-b>110&&sat>.5?mix*.25:mix;let j=1;while(l>RAMP[j][0]&&j<RAMP.length-1)j++;const [a,ca]=RAMP[j-1],[e,ce]=RAMP[j],t=(l-a)/(e-a);
    for(let q=0;q<3;q++)d[i+q]=d[i+q]*(1-k)+(ca[q]+(ce[q]-ca[q])*t)*k;
  }
  c.putImageData(img,0,0);const out=new T.CanvasTexture(cv);out.flipY=map.flipY;out.colorSpace=map.colorSpace;out.magFilter=out.minFilter=T.NearestFilter;out.generateMipmaps=false;out.wrapS=map.wrapS;out.wrapT=map.wrapT;map.dispose();return out;
}
// 뼈 하나에 붙은 꼭짓점이 처음 자세에서 차지하는 상자. 모델마다 뼈의 축이 달라서 자세를 적용한 모델 좌표(위 +y, 앞 +z)로 잰다.
// 부위마다 뼈대가 따로인 모델(돌 경비병, 궁수, 박쥐, 플레이어)은 같은 뼈가 torso_3처럼 번호를 달고 여럿 있다.
function boneBox(meshes,name){
  const box=new T.Box3(),v=new T.Vector3(),same=new RegExp(`^${name}(_\\d+)?$`);let bone=null;
  for(const m of meshes){if(!m.isSkinnedMesh||/^(Equip_|Hair_)/.test(m.name))continue;const at=m.skeleton.bones.findIndex(b=>same.test(b.name));if(at<0)continue;const {position,skinIndex,skinWeight}=m.geometry.attributes;
    for(let i=0;i<position.count;i++){let best=0;for(let k=1;k<4;k++)if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,best))best=k;if(skinIndex.getComponent(i,best)!==at)continue;bone??=m.skeleton.bones[at].name;box.expandByPoint(m.localToWorld(m.applyBoneTransform(i,v.fromBufferAttribute(position,i))));}}
  return {box,bone};
}
function attach(root,name,group){const bone=root.getObjectByName(name),pivot=new T.Group();pivot.matrixAutoUpdate=false;pivot.matrix.copy(bone.matrixWorld).invert();pivot.add(group);bone.add(pivot);}
const settle=root=>root.updateMatrixWorld(true),boxes=new Map();
// 몬스터 등에 안테나, 배터리, 도는 고리를 단다. 크기는 몸통에 맞춘다. 같은 종은 잰 값을 다시 쓴다.
export function implants(actor,id){
  settle(actor.root);let found=boxes.get(id);if(!found){for(const name of ['shell','torso','body','bell','root']){const {box,bone}=boneBox(actor.meshes,name);if(bone){found={name:bone,box};break;}}if(!found)return null;boxes.set(id,found);}
  const {name,box:b}=found,size=b.getSize(new T.Vector3()),mid=b.getCenter(new T.Vector3()),u=Math.max(.13,Math.min(.4,Math.min(size.x,size.y)*.4)),group=new T.Group();
  const metal=new T.Mesh(shape('kit',p=>{p.box(0,.12,-.2,1.3,.3,.8,METAL.dark).box(0,.3,-.2,1,.1,.5,METAL.green).box(.5,.8,-.3,.08,1.2,.08,METAL.light).box(.5,1.45,-.3,.2,.2,.2,METAL.copper).box(-.5,.5,-.2,.16,.6,.3,METAL.brass).box(-.5,.84,-.2,.2,.1,.34,METAL.amber);})),key=new T.Mesh(ring());
  metal.position.set(mid.x,b.max.y,mid.z);metal.scale.setScalar(u);key.position.set(mid.x,mid.y+size.y*.1,b.min.z-u*.16);key.scale.setScalar(u);group.add(metal,key);attach(actor.root,name,group);
  return {group,key,parts:[metal,key]};
}
