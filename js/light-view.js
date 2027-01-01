// light-view.js — 라이트 시티에만 있는 볼거리: 광장의 홀로그램, 대관람차, 하늘을 헤엄치는 빛 잉어, 광고 비행선, 도시 이름 간판, 하늘 길을 달리는 차들, 라이트 타워의 빛줄기, 가게 주인, 건물의 화면과 간판.
// 눈에 보이기만 한다. 건물은 buildings.js, 거리의 차와 사람은 traffic.js가 맡는다.
import * as T from '../lib/three.module.js';
import { LIGHT,LIGHT_GATES,LIGHT_PARK,LIGHT_WHEEL,lightGap } from '../shared/light-city.js';
import { VENUES } from '../shared/light-venues.js';
import { PROPS } from './light-props.js';
import { Shell } from './buildings.js';
import { NEONS } from './building-shapes.js';
import { LIGHT_BUILDINGS,dressWalls } from './city.js';
import { signMesh,car,shape,METAL,Smoke } from './cyber.js';
import { softBox } from './toon-shape.js';
import { LANES,lane } from './sky-lanes.js';
import { screenMesh } from './screens.js';
import { Keepers } from './keepers.js';
import { CityLife } from './city-view.js';
import { reducedMotion } from './effects.js';
import { HANDHELD } from './device.js';
const FLYERS=HANDHELD?200:320;
// 하늘을 나는 차의 모양 다섯. 앞은 +x다. 셋은 cyber.js의 차이고, 옆면이 전광판인 짐차와 납작한 경주차를 더한다.
const van=()=>shape('sky-van',p=>{const hull=(x,y,z,w,h,d,c)=>p.geo(softBox(w,h,d,3,4),c,{x,y,z});hull(-.6,.5,0,5,2,2.1,0x4a5088);hull(2.5,.1,0,1.7,1.3,2,0x8a92c8);hull(2.75,.45,0,1.35,.6,1.8,0x101a34);for(const s of[-1,1]){p.box(-.6,.6,s*1.07,4.2,1.3,.06,0xff2e92).box(-.6,.6,s*1.11,3.2,.34,.04,0xffdc1c).box(.9,.2,s*1.11,.7,.3,.04,0x26e2ff);for(const x of[-2.2,2])p.tube(x,-.5,s*1.05,.55,.34,METAL.dark,{sides:12}).tube(x,-.7,s*1.05,.46,.08,0x26e2ff,{sides:12});}p.box(3.36,-.1,0,.08,.16,1.5,0xf4fbff).box(-3.12,.1,0,.08,.2,1.7,0xff2430);});
const racer=()=>shape('sky-racer',p=>{const hull=(x,y,z,w,h,d,c,rz=0)=>p.geo(softBox(w,h,d,3,4),c,{x,y,z,rz});hull(0,0,0,4.6,.5,1.7,0xa45cff);hull(1.9,-.08,0,1.6,.28,1.1,0xa45cff,-.08);hull(-.3,.3,0,1.9,.5,1.1,0x101a34);p.box(-2.1,.78,0,.5,.08,2.1,0x2a2d48).box(-2.1,.5,.8,.3,.5,.08,0x2a2d48).box(-2.1,.5,-.8,.3,.5,.08,0x2a2d48).box(0,-.27,0,3.4,.07,1.2,0x26e2ff).box(2.68,-.06,0,.06,.1,.9,0xf4fbff).box(-2.32,.06,0,.08,.14,1.3,0xff2430);for(const s of[-1,1])p.geo(softBox(1.7,.34,.5,3,3),0x3a2d6c,{x:-1,y:-.02,z:s*1});});
const MIX=[[()=>car(0)],[()=>car(1)],[van],[()=>car(2)],[racer]];
const _m=new T.Matrix4(),_q=new T.Quaternion(),_v=new T.Vector3(),_one=new T.Vector3(1,1,1),_e=new T.Euler(0,0,0,'YXZ'),_w=new T.Matrix4(),_view=new T.Frustum(),_ball=new T.Sphere(new T.Vector3(),11);
// 네온 글자판. 도시 어귀의 문과 광장에서 쓴다.
function letters(text,color,{size=150,back=null}={}){
  const cv=document.createElement('canvas'),c=cv.getContext('2d'),font=`900 ${size}px "Arial Black","Malgun Gothic",sans-serif`;c.font=font;cv.width=Math.ceil(c.measureText(text).width+90);cv.height=size+80;c.font=font;c.textAlign='center';c.textBaseline='middle';
  if(back){c.fillStyle=back;c.fillRect(0,0,cv.width,cv.height);c.strokeStyle=color;c.lineWidth=10;c.strokeRect(12,12,cv.width-24,cv.height-24);}c.lineJoin='round';c.lineWidth=16;c.strokeStyle=color;c.strokeText(text,cv.width/2,cv.height/2+4);c.fillStyle='#fffdf0';c.fillText(text,cv.width/2,cv.height/2+4);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return {map,ratio:cv.width/cv.height};
}
const HOLO=`varying vec2 vUv;uniform float uTime;uniform sampler2D uMap;void main(){vec2 u=vUv;if(!gl_FrontFacing)u.x=1.0-u.x;u.x+=step(.985,fract(uTime*.37+floor(vUv.y*14.0)*.13))*.02;vec4 t=texture2D(uMap,u);float line=.78+.22*step(.5,fract(vUv.y*46.0-uTime*2.0));gl_FragColor=vec4(t.rgb*1.15,t.a*line*.94);if(gl_FragColor.a<.03)discard;
#include <colorspace_fragment>
}`,UV='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const BEAM=`varying vec2 vUv;uniform vec3 uColor;void main(){gl_FragColor=vec4(uColor,(1.0-vUv.y)*(1.0-vUv.y)*.3);
#include <colorspace_fragment>
}`;
export class LightCity{
  constructor({scene,world,gfx,library,metal,sign,townSigns}){
    Object.assign(this,{scene,world,gfx,library,metal});this.root=new T.Group();this.root.name='light-city';this.root.userData.deep=true;scene.add(this.root);this.time={value:0};
    const near=[...LIGHT_BUILDINGS].sort((a,b)=>Math.hypot(a.cx-LIGHT.x,a.cz-LIGHT.z)-Math.hypot(b.cx-LIGHT.x,b.cz-LIGHT.z)),{signs,screens}=dressWalls(near,110);this.root.add(signMesh([...townSigns(LIGHT.id),...signs]),screenMesh(screens));
    this.keepers=new Keepers({scene,world,library,sign,metal});this.keepers.show(LIGHT.id);this.smoke=new Smoke(scene,20);
    this.smoke.set(PROPS.filter(p=>p.kind==='stall').filter((_,i,l)=>i%Math.ceil(l.length/18)===0).map(p=>({x:p.x-p.face[0]*.1,y:LIGHT.camp.y+1.4,z:p.z-p.face[1]*.1,size:.22,rise:2.6,drift:.4,speed:.3,color:0xd8cdf4})));
    this.life=new CityLife({scene,world,library,sign,metal});this.plaza();this.gates();this.flyers();this.beams();this.wheel();this.koi();this.blimp();this.giants();this.shown=true;
  }
  near(eye){return lightGap(eye.x,eye.z)<(this.shown?170:150);}
  set visible(on){if(this.shown===on)return;this.shown=on;this.root.visible=this.root.matrixWorldAutoUpdate=this.keepers.visible=this.smoke.mesh.visible=on;}
  holo(text,color,h){const {map,ratio}=letters(text,color),m=new T.Mesh(new T.PlaneGeometry(h*ratio,h),new T.ShaderMaterial({uniforms:{uMap:{value:map},uTime:this.time},vertexShader:UV,fragmentShader:HOLO,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));this.root.add(m);return m;}
  // 광장 한가운데 위에 도는 이름과 고리 셋
  plaza(){
    const {x,y,z}=LIGHT.camp;this.names=[0,1,2].map(i=>{const m=this.holo(i===1?LIGHT.name:LIGHT.english,['#ff2e92','#ffb400','#00b4e8'][i],2.6);m.userData.a=i/3*Math.PI*2;return m;});
    this.rings=[[3.4,.12,0xff2e92],[2.7,.1,0x26e2ff],[2,.09,0xffdc1c]].map(([r,t,c])=>{const m=new T.Mesh(new T.TorusGeometry(r,t,6,40),new T.MeshBasicMaterial({color:c,toneMapped:false,fog:false}));m.position.set(x,y+9.5,z);this.root.add(m);return m;});
    const core=this.core=new T.Mesh(new T.IcosahedronGeometry(1.15,1),new T.MeshBasicMaterial({color:0xfff3b0,toneMapped:false,fog:false}));core.position.set(x,y+9.5,z);this.root.add(core);
  }
  // 큰길이 들어오는 곳마다 도로 위를 가로지르는 이름 간판
  gates(){
    const {map,ratio}=letters(LIGHT.name+'  '+LIGHT.english,'#ff2e92',{back:'#0b0d20'}),board=new T.MeshBasicMaterial({map,toneMapped:false}),steel=new T.MeshBasicMaterial({color:0x4a5284}),neon=new T.MeshBasicMaterial({color:0xffdc1c,toneMapped:false}),box=new T.BoxGeometry(1,1,1),h=2.4,w=h*ratio;
    for(const {x,z,turn}of LIGHT_GATES){const g=new T.Group(),add=(m,px,py,sx,sy,sz)=>{const b=new T.Mesh(box,m);b.position.set(px,py,0);b.scale.set(sx,sy,sz);g.add(b);};g.position.set(x,LIGHT.camp.y,z);g.rotation.y=turn;
      for(const s of[-1,1])add(steel,s*7.4,4.4,.7,8.8,.7),add(neon,s*7.4,5,.76,.2,.76),add(neon,s*7.4,8.9,.9,.3,.9);add(steel,0,7.2,15.4,3.2,.4);
      for(const s of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(Math.min(14,w),Math.min(14,w)/ratio),board);m.position.set(0,7.2,s*.26);m.rotation.y=s<0?Math.PI:0;g.add(m);}this.root.add(g);}
  }
  // 거리 위 여러 높이의 하늘 길(sky-lanes.js)을 줄지어 달리는 차. 모양마다 인스턴스 하나, 뒤에 끌리는 빛줄기도 인스턴스 하나로 그린다.
  flyers(){
    const many=(g,m,n)=>{const o=new T.InstancedMesh(g,m,n);o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.count=0;this.root.add(o);return o;};
    this.fly=MIX.map(([make],k)=>many(make(),this.metal.current,Math.ceil(FLYERS/MIX.length)+1));
    const g=new T.BufferGeometry(),p=[],c=[],add=(a,w,h,t)=>{const q=new T.Color(t),v=[[-2.1,a-w,-h],[-2.1,a+w,h],[-9.5,a,0]];v.forEach(([x,z,y],i)=>{p.push(x,y+.05,z);const k=i<2?.55:0;c.push(q.r*k,q.g*k,q.b*k);});};for(const s of[-.55,.55])add(s,.2,0,0xff2440),add(s,0,.16,0xff2440);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));this.trail=many(g,new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false}),FLYERS);this.trail.renderOrder=5;
    this.lanes=[];this.cars=[...Array(FLYERS)].map((_,i)=>({lane:i%LANES.length,k:(i/LANES.length|0)%MIX.length,at:(i/LANES.length|0)/(FLYERS/LANES.length)+((i*37)%11)*.002,off:2.1+((i*13)%7)*.16,lift:0,up:((i*29)%9)*.18,x:0,y:-99,z:0}));
  }
  // 하늘 길은 한 프레임에 하나씩 찾는다
  routes(){if(this.lanes.length<LANES.length)this.lanes.push(lane(this.world.gen,LANES[this.lanes.length]));}
  // 연못과 지붕 위에서 움직이는 커다란 홀로그램 사람
  giants(){
    const roofs=LIGHT_BUILDINGS.filter(b=>!b.venue&&!b.hang&&(b.kind==='mall'||b.kind==='port')).sort((a,b)=>Math.hypot(a.cx-LIGHT.x,a.cz-LIGHT.z)-Math.hypot(b.cx-LIGHT.x,b.cz-LIGHT.z)),spots=[{x:LIGHT_PARK.x,y:LIGHT.floor+1.4,z:LIGHT_PARK.z,h:17,clip:'cheer',t:2.6,c:0x26e2ff,d:0xff2e92,face:3},...roofs.slice(0,3).map((b,i)=>({x:b.cx,y:b.floor+b.H+(b.kind==='mall'?12.6:1.9),z:b.cz,h:12+i,clip:['talk','cheer','run'][i],t:[4,2.4,1.1][i],c:[0xff2e92,0xffb400,0x7a5cff][i],d:[0xffdc1c,0x26e2ff,0x26e2ff][i],face:[12,6,9][i]}))];
    this.holos=spots.map((s,i)=>{const a=this.library.actor('player'),{min,max}=a.entry.bounds;for(const m of a.meshes)if(m.name.startsWith('Base_Weapon')||m.name.startsWith('Equip_'))m.visible=false;this.library.applyAppearance(a,{face:s.face,color:i*3%8});a.root.scale.setScalar(s.h/(max[1]-min[1]));a.root.position.set(s.x,s.y,s.z);
      const pair=map=>{const m=new T.MeshBasicMaterial({map,vertexColors:!map,transparent:true,toneMapped:false,fog:false});m.onBeforeCompile=q=>{Object.assign(q.uniforms,{uT:this.time,uA:{value:new T.Color(s.c)},uB:{value:new T.Color(s.d)},uH:{value:new T.Vector2(s.y,s.h)}});q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>','#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.0)).xyz;');
        q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;uniform float uT;uniform vec3 uA,uB;uniform vec2 uH;').replace('#include <opaque_fragment>','float k=clamp((vAt.y-uH.x)/uH.y,0.0,1.0),l=dot(outgoingLight,vec3(.3,.55,.15));vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt)));float rim=1.0-abs(dot(n,normalize(cameraPosition-vAt)));outgoingLight=mix(uB,uA,smoothstep(.1,.8,k))*(.22+l*.95+rim*rim*.7);float row=.66+.34*step(.4,fract(vAt.y*2.6-uT*1.3));row*=.9+.25*smoothstep(.96,1.0,fract(vAt.y*.06-uT*.22));diffuseColor.a=row*.8*smoothstep(0.0,.08,k);\n#include <opaque_fragment>');};m.customProgramCacheKey=()=>'nd-giant'+(map?'m':'');return m;},made=new Map();
      a.root.traverse(o=>{if(!o.isMesh||!o.visible)return;const map=o.material.map??null;if(!made.has(map))made.set(map,pair(map));o.material=made.get(map);o.castShadow=o.receiveShadow=false;o.frustumCulled=false;o.renderOrder=4;});this.root.add(a.root);return {...s,a,turn:i*1.7};});
  }
  // 라이트 타워 꼭대기에서 도는 빛줄기
  beams(){
    const t=VENUES.find(v=>v.id==='tower'),g=new T.CylinderGeometry(9,.6,120,14,1,true);g.translate(0,60,0);this.lamps=[0,1,2].map(i=>{const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uColor:{value:new T.Color([0xffdc1c,0xff2e92,0x26e2ff][i])}},vertexShader:UV,fragmentShader:BEAM,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));m.position.set(t.cx,LIGHT.floor+90,t.cz);m.renderOrder=5;this.root.add(m);return m;});
  }
  // 바닷가의 대관람차. 바퀴는 천천히 돌고 찻칸은 늘 바로 선다.
  wheel(){
    const {x,z,yaw,radius:R}=LIGHT_WHEEL,shell=()=>new Shell().at(0,0,0,[0,1],{r:.5,neon:NEONS[0],main:0x4a5284}),mesh=(b,material,parent)=>{const m=new T.Mesh(b.build(),material);parent.add(m);return m;},glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),H=R+4.6,g=this.big=new T.Group();g.position.set(x,LIGHT.floor+1,z);g.rotation.y=yaw;this.root.add(g);
    const legs=shell(),ln=shell();for(const s of[-1,1]){for(const e of[-1,1])legs.beam([e*8,0,s*2.6],[0,H,s*1.5],.7,0x59608c),ln.beam([e*7.7,.6,s*2.95],[e*.3,H-.6,s*1.88],.1,e>0?NEONS[1]:NEONS[0],1);legs.tube(0,H,s*1.6,1.1,.5,0x1a1c30,{rx:Math.PI/2,sides:16});}legs.box(0,.35,0,18,.7,7,0x3a3f6c).box(0,.9,3.2,5,.4,1.6,0x59608c);ln.box(0,.74,0,18.1,.1,7.1,NEONS[2],{glow:1});this.metals=[mesh(legs,this.metal.current,g)];mesh(ln,glow,g);
    const spin=this.spin=new T.Group();spin.position.y=H;g.add(spin);const rim=shell(),rn=shell(),N=12;for(let i=0;i<N;i++){const a=i/N*Math.PI*2,p=[Math.cos(a)*R,Math.sin(a)*R];for(const s of[-1,1]){rim.beam([0,0,s*1.1],[p[0],p[1],s*1.1],.2,0x8a90c0);rn.beam([p[0]*.2,p[1]*.2,s*1.24],[p[0]*.94,p[1]*.94,s*1.24],.09,NEONS[i%4],1);}rim.beam([p[0],p[1],-1.2],[p[0],p[1],1.2],.24,0x59608c);}
    for(const s of[-1,1]){rim.geo(new T.TorusGeometry(R,.28,6,60),0x59608c,{v:s*1.1});rn.geo(new T.TorusGeometry(R+.34,.1,5,60),s>0?NEONS[1]:NEONS[0],{v:s*1.1,glow:1}).geo(new T.TorusGeometry(R*.62,.1,5,48),NEONS[2],{v:s*1.1,glow:1});}this.metals.push(mesh(rim,this.metal.current,spin));mesh(rn,glow,spin);
    const cab=shell();cab.geo(cab.soft(2.1,1.9,2),0xe4e2f4,{y:-1.4}).box(0,-1.2,0,2.14,.7,1.3,0x1a2a4c).box(0,-1.2,0,1.3,.7,2.04,0x1a2a4c).box(0,-2.1,0,1.9,.16,1.8,NEONS[1]).box(0,-.25,0,.2,.7,.2,0x59608c);this.cabins=new T.InstancedMesh(cab.build(),this.metal.current,N);this.cabins.frustumCulled=false;for(let i=0;i<N;i++)this.cabins.setColorAt(i,new T.Color([0xffffff,0xffb0d0,0xb0ecff,0xffeeb0][i%4]));this.cabins.position.y=H;g.add(this.cabins);
  }
  // 광장 위를 헤엄치는 커다란 빛 잉어 두 마리. 몸은 꼭짓점 셰이더가 물결치게 한다.
  koi(){
    const g=new T.BufferGeometry(),p=[],k=[],idx=[],N=26,M=10;for(let i=0;i<=N;i++){const t=i/N,r=Math.max(.02,1.5*Math.sin(Math.PI*Math.min(1,t*1.04))**.8*(1-t*.55));for(let j=0;j<=M;j++){const a=j/M*Math.PI*2;p.push(6-t*11,Math.sin(a)*r*1.05,Math.cos(a)*r*.72);k.push(t,j/M);}}for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,b,a+1,a+1,b,b+1);}
    const fin=(...pts)=>{const n=p.length/3;for(const [x,y,z]of pts){p.push(x,y,z);k.push((6-x)/11,.25);}for(let i=2;i<pts.length;i++)idx.push(n,n+i-1,n+i);};fin([-4.4,0,0],[-9,3,0],[-7.4,.3,0],[-9,-2.6,0]);fin([1.5,1.2,0],[-1.8,2.6,0],[-2.4,1,0]);for(const s of[-1,1])fin([3,-.5,s*.9],[.4,-1.4,s*3.6],[.8,-.6,s*1]);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(k,2));g.setIndex(idx);
    this.fish=[[0xff2e92,0xffdc1c,17,27,.2,0],[0x26e2ff,0xf4f2ff,22,38,-.15,2]].map(([a,b,r,y,w,o])=>{const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uTime:this.time,uA:{value:new T.Color(a)},uB:{value:new T.Color(b)}},transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
      vertexShader:'varying vec2 vUv;uniform float uTime;varying float vY;void main(){vUv=uv;vec3 p=position;float k=uv.x;p.z+=sin(k*5.0-uTime*3.2)*k*k*1.7;vY=p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
      fragmentShader:`varying vec2 vUv;varying float vY;uniform float uTime;uniform vec3 uA,uB;void main(){vec2 q=vUv*vec2(16.0,9.0);q.x+=step(1.0,mod(q.y,2.0))*.5;float scale=smoothstep(.36,.46,length(fract(q)-.5));float patch_=step(.5,.5+.5*sin(vUv.x*13.0+1.0)*cos(vUv.y*6.283+vUv.x*4.0));vec3 c=mix(uB,uA,patch_);float line=.72+.28*step(.45,fract(vY*3.0-uTime*1.4)),eye=1.0-smoothstep(.018,.024,distance(vUv*vec2(1.0,.45),vec2(.13,.045)));gl_FragColor=vec4(mix(c,vec3(.02),eye),(.42+.4*scale)*line);
#include <colorspace_fragment>
}`}));m.frustumCulled=false;Object.assign(m.userData,{r,y,w,o});this.root.add(m);return m;});
  }
  // 도시를 크게 도는 광고 비행선
  blimp(){
    const b=new Shell().at(0,0,0,[0,1],{r:.5,neon:NEONS[1],main:0x4a5284});b.geo(new T.SphereGeometry(1,20,12).scale(11,3.6,3.6),0x5a5f9c).box(1,-4,0,5,1.3,1.8,0x2c3058).box(1,-4,0,4.6,.4,1.86,0xffd28a);for(const [y,z]of[[3,0],[-3,0],[0,3],[0,-3]])b.box(-9.6,y,z,3.4,z?.2:2.8,z?2.8:.2,NEONS[0]);
    this.ship=new T.Group();this.metals.push(new T.Mesh(b.build(),this.metal.current));this.ship.add(this.metals.at(-1));for(const s of[-1,1]){const {map,ratio}=letters(['네온 오락실에서 놀자','오늘 밤도 라이트 시티'][s<0?0:1],s<0?'#ff2e92':'#26e2ff',{back:'#0b0d20'}),w=13,m=new T.Mesh(new T.PlaneGeometry(w,w/ratio),new T.MeshBasicMaterial({map,toneMapped:false}));m.position.set(0,.1,s*3.75);m.rotation.y=s<0?Math.PI:0;this.ship.add(m);}this.root.add(this.ship);
  }
  // 하늘 길의 차와 부딪혔는가
  hit({x,y,z}){return this.shown&&this.cars.some(p=>Math.abs(p.y-.4-y-.6)<1.5&&Math.hypot(p.x-x,p.z-z)<1.7)||false;}
  update(time,camera,eye){
    const still=reducedMotion(),t=still?3:time,{x,y,z}=LIGHT.camp;this.time.value=t;this.keepers.update(time,eye);this.smoke.update(t,this.world);
    for(const m of this.names){const a=m.userData.a+t*.22;m.position.set(x+Math.sin(a)*8.6,y+14.5,z+Math.cos(a)*8.6);m.rotation.y=a;}
    this.rings.forEach((m,i)=>m.rotation.set(t*(.5+i*.2)+i,t*(.4-i*.13),0));this.core.scale.setScalar(1+.08*Math.sin(t*3));this.core.rotation.y=t;
    this.lamps.forEach((m,i)=>m.rotation.set(.55+.18*Math.sin(t*.3+i*2),t*.16+i*2.1,0,'YXZ'));
    for(const f of this.fish){const {r,y:h,w,o}=f.userData,a=t*w+o,d=Math.sign(w);f.position.set(x+Math.sin(a)*r,y+h+Math.sin(t*.5+o)*2,z+Math.cos(a)*r);f.rotation.y=a+(d>0?0:Math.PI);}
    {const a=t*.02+1;this.ship.position.set(LIGHT.x+Math.sin(a)*88,LIGHT.floor+112+Math.sin(t*.3)*1.5,LIGHT.z+Math.cos(a)*88);this.ship.rotation.y=a;}
    this.spin.rotation.z=t*.07;for(let i=0;i<12;i++){const a=i/12*Math.PI*2+t*.07;this.cabins.setMatrixAt(i,_m.makeTranslation(Math.cos(a)*LIGHT_WHEEL.radius,Math.sin(a)*LIGHT_WHEEL.radius,0));}this.cabins.instanceMatrix.needsUpdate=true;this.cabins.material=this.metal.current;for(const m of this.metals)m.material=this.metal.current;
    this.routes();for(const [i,g]of this.holos.entries()){if(still&&g.a.clip===g.clip)continue;g.a.root.visible=Math.hypot(g.x-eye.x,g.z-eye.z)<150;if(!g.a.root.visible)continue;g.a.sample(g.clip,(t/g.t/1.5+i*.3)%1);g.a.root.rotation.y=g.turn+t*.12;}
    const dt=Math.min(.1,Math.max(0,time-(this.last??time)));this.last=time;const most=this.gfx.quality==='high'?FLYERS:160,used=this.fly.map(()=>0);let n=0;
    // 화면 밖의 차는 그리지 않고, 안개에 다 묻힌 차는 빛줄기만 그린다
    const e=camera.matrixWorld.elements,far=(this.root.parent?.fog?.far??1e9)+5;_view.setFromProjectionMatrix(_w.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix));
    for(let i=0;i<most;i++){const c=this.cars[i],l=this.lanes[c.lane];if(!l){c.y=-99;continue;}const s=(c.at*l.n+t*(13+l.y%5))%l.n,a=s|0,b=(a+1)%l.n,f=s-a,yaw=l.yaw[a],o=c.off;
      const px=l.x[a]+(l.x[b]-l.x[a])*f+Math.cos(yaw)*o,pz=l.z[a]+(l.z[b]-l.z[a])*f-Math.sin(yaw)*o,py=l.y+c.up+Math.sin(t+i)*.25;
      // 하늘차를 탄 사람이 다가오면 위로 비켜 준다
      const d=Math.hypot(px-eye.x,pz-eye.z),want=d<16&&Math.abs(py-eye.y)<7?6*Math.min(1,(16-d)/8):0;c.lift+=(want-c.lift)*Math.min(1,dt*3.5);c.x=px;c.y=py+c.lift;c.z=pz;
      _ball.center.set(px,c.y,pz);if(!_view.intersectsSphere(_ball))continue;const deep=(e[12]-px)*e[8]+(e[13]-c.y)*e[9]+(e[14]-pz)*e[10];
      _e.set(l.bank[a],yaw+Math.PI/2,c.lift*.03);_m.compose(_v.set(px,c.y,pz),_q.setFromEuler(_e),_one);if(deep<far)this.fly[c.k].setMatrixAt(used[c.k]++,_m);this.trail.setMatrixAt(n++,_m);}
    this.trail.count=n;this.trail.instanceMatrix.needsUpdate=true;this.fly.forEach((m,k)=>{m.count=used[k];m.instanceMatrix.needsUpdate=true;m.material=this.metal.current;});
  }
}
