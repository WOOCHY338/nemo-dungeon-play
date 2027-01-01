// cinema.js — 이야기 장면의 무대. 게임과 같은 인물, 건물, 차로 작은 세트를 세우고 카메라와 연기를 붙여 게임과 같은 화면 효과(ink.js)로 그린다.
// 무대의 바닥은 y=0이다. 인물의 turn은 바라보는 쪽으로, 0이면 +z(카메라 쪽), π/2면 +x다. 컷 하나가 이야기 한 쪽이다.
import * as T from '../lib/three.module.js';
import { Kit,Paint,NEON,PODS,podShape,carShape } from './rides.js';
import { Shell } from './buildings.js';
import { STRIDE } from './model-library.js';
import { MAKERS,NEONS } from './building-shapes.js';
import { KOREAN,crown } from './korea-shapes.js';
import { koreaPages } from './cinema-korea.js';
import { reducedMotion } from './effects.js';
const CY=0x26e2ff,PK=0xff2e92,YE=0xffdc1c,GR=0x7df0c8,INK=0x10122a,STEEL=0x59608c,WHITE=0xf4f6fa,RED=0xff2440,PI=Math.PI;
const TOP=.085,BOLT={face:3,color:1},LIME={face:13,color:4},KID={face:12,color:5},CITIZEN={face:7,color:2};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=k=>{k=clamp(k);return k*k*(3-2*k);},mix=(a,b,k)=>a+(b-a)*k,rand=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);};
// ---------- 하늘, 비, 기억의 빛, 빛기둥 ----------
const PASS='varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const SKY=`varying vec3 vP;uniform vec3 uTop,uLow,uGlow;uniform vec4 uDisc;uniform vec3 uDiscColor;uniform float uStars,uTime;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 d=normalize(vP);float y=clamp(d.y,0.0,1.0);vec3 c=mix(uLow,uTop,smoothstep(0.0,.62,y));
float a=atan(d.x,d.z)*26.0,i=floor(a),t=h(vec2(i,3.0))*.17+.03+.08*step(.86,h(vec2(i,9.0)));c=mix(c,mix(uLow,uTop,.45),step(d.y,t)*.75);vec2 w=floor(vec2(a*7.0,d.y*150.0));c+=step(d.y,t)*step(.93,h(w))*vec3(.5,.36,.2)*uStars;
vec2 s=floor(d.xz/(1.0+d.y)*170.0);c+=step(.9965,h(s))*step(.2,d.y)*uStars*(.55+.45*sin(uTime*2.0+h(s+7.0)*40.0));
float m=dot(d,normalize(uDisc.xyz));c+=uGlow*pow(max(m,0.0),14.0);c=mix(c,uDiscColor,step(uDisc.w,m));gl_FragColor=vec4(c,1.0);
#include <colorspace_fragment>
}`;
const RAIN='attribute vec4 aDrop;uniform float uTime;uniform vec3 uAt;varying float vA;void main(){vec3 p=aDrop.xyz;p.y=mod(p.y-uTime*24.0,15.0);p.x+=aDrop.w*.05;p.y+=aDrop.w*.62;vA=aDrop.w;gl_Position=projectionMatrix*viewMatrix*vec4(p+uAt,1.0);}';
const MOTE='attribute vec3 aFrom,aTo,aTint;attribute vec4 aWay;uniform float uTime,uScale,uShow;varying vec3 vC;varying float vA;void main(){float k=fract(aWay.x+uTime*aWay.y),e=k*k*(3.0-2.0*k);vec3 p=mix(aFrom,aTo,e);p.y+=sin(k*3.1416)*aWay.z;p.xz+=vec2(sin(uTime*1.3+aWay.x*40.0),cos(uTime*1.1+aWay.x*31.0))*.22;vC=aTint;vA=smoothstep(0.0,.08,k)*(1.0-smoothstep(.88,1.0,k))*uShow;vec4 v=viewMatrix*vec4(p,1.0);gl_PointSize=min(90.0,aWay.w*uScale/-v.z);gl_Position=projectionMatrix*v;}';
const MOTE_FRAG=`varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0||vA<.01)discard;float core=1.0-smoothstep(.24,.32,d);gl_FragColor=vec4(mix(vC,vec3(1.0),core),(core+pow(1.0-d,2.0)*.6)*vA);
#include <colorspace_fragment>
}`;
const BEAM='varying vec2 vUv;uniform vec3 uColor;uniform float uPower;void main(){gl_FragColor=vec4(uColor,pow(vUv.y,1.6)*uPower);}';
const LIT={add:{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}};
const PAGES={};
// ---------- 세트 하나 ----------
class Set3{
  constructor(cinema,look,ally=''){
    this.c=cinema;this.look=look;this.ally=ally;this.scene=new T.Scene();this.scene.userData.gfx=cinema.gfx;this.scene.fog=new T.Fog(0,30,110);this.scene.background=new T.Color(0);this.camera=new T.PerspectiveCamera(40,16/9,.1,260);this.scene.add(this.camera);
    this.actors=[];this.own=[];this.time={value:0};this.scan={uScan:{value:1e6},uBrake:{value:.8},uHot:{value:.7}};this.paint=new Paint(cinema.gfx,this.scan,'body');this.meshes=[];this.light={dir:new T.Vector3(.5,.7,.6).normalize(),sun:new T.Color(1.1,1,1.25),sky:new T.Color(.5,.46,.78),ground:new T.Color(.36,.22,.5),side:new T.Color(.12,.05,.16),fog:new T.Color(0x5a2f86)};this.tones=[];
    const u=this.skyU={uTop:{value:new T.Color(0x14123c)},uLow:{value:new T.Color(0x9a3a92)},uGlow:{value:new T.Color(0,0,0)},uDisc:{value:new T.Vector4(0,1,0,2)},uDiscColor:{value:new T.Color(0xffffff)},uStars:{value:1},uTime:this.time};
    this.dome=this.keep(new T.Mesh(new T.SphereGeometry(200,40,20),new T.ShaderMaterial({uniforms:u,vertexShader:PASS,fragmentShader:SKY,side:T.BackSide,depthWrite:false,toneMapped:false})));this.dome.renderOrder=-10;
  }
  keep(m,parent=this.scene){m.frustumCulled=false;m.receiveShadow=false;parent.add(m);if(m.geometry)this.own.push(m.geometry);if(m.material&&m.material!==this.paint.basic)this.own.push(m.material);return m;}
  // 색: 하늘 위와 아래, 안개, 빛의 색과 방향
  mood({top,low,fog=low,sun,sky,ground,dir,near=26,far=120,stars=1,glow,disc,discColor}){
    const u=this.skyU,l=this.light;if(top!==undefined)u.uTop.value.setHex(top);if(low!==undefined)u.uLow.value.setHex(low);if(fog!==undefined)l.fog.setHex(fog);if(sun)l.sun.setRGB(...sun);if(sky)l.sky.setRGB(...sky);if(ground)l.ground.setRGB(...ground);if(dir)l.dir.set(...dir).normalize();u.uStars.value=stars;if(glow!==undefined)u.uGlow.value.setHex(glow);if(disc)u.uDisc.value.set(...disc);if(discColor!==undefined)u.uDiscColor.value.setHex(discColor);this.scene.fog.near=near;this.scene.fog.far=far;return this;
  }
  kit(make,parent){const k=new Kit();make(k);const m=this.keep(new T.Mesh(k.build(),this.paint.basic),parent);this.meshes.push(m);return m;}
  // 바닥: 큰 판돌과 줄. 멀리까지 이어진다.
  floor(color=0x3b3563,line=0x2a2550,stripe=null,size=4,reach=60){return this.kit(k=>{k.box(0,-.3,0,reach*2.4,.5,reach*2.4,line);for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)k.box(i*size,-.06,j*size,size-.07,.12,size-.07,new T.Color(color).multiplyScalar(.93+rand(i*9+j)*.14).getHex());if(stripe)for(let i=-12;i<=12;i++)k.box(i*2.4,.004,stripe.z??0,1.3,.012,.12,stripe.color,{g:NEON});});}
  // 건물: [모양, x, z, 반 너비, 높이, 색, 네온 번호, 창 무늬]
  city(list){
    const shell=new Shell();for(const [kind,x,z,w,H,main,n=0,win=2,turn=0]of list){const spec={w,d:w*.9,H,main,neon:NEONS[n%4],neon2:NEONS[(n+1)%4],kind:win,r:rand(x*3+z),r2:rand(z*7+x)},b=(MAKERS[kind]??KOREAN[kind])(spec);shell.building({cx:x,cz:z,floor:66,face:[[0,1],[1,0],[0,-1],[-1,0]][turn],spec,tiers:b.tiers,bits:b.bits});}
    const m=new T.Mesh(shell.build(),this.c.walls.basic);m.position.y=-67;m.frustumCulled=false;this.scene.add(m);this.own.push(m.geometry);this.walls=m;return m;
  }
  street(z=-13,seed=1){const C=[0x46528a,0xa8695c,0xa594b4,0x4a7c82,0x94566a,0x5a527f],K=['tower','stack','round','mall','slab','mega','port'];const list=[];for(let i=-5;i<=5;i++){const k=i+seed*7;list.push([K[Math.floor(rand(k)*7)],i*13+rand(k+2)*2,z-rand(k+4)*3-5,5.4,18+rand(k+5)*30,C[Math.floor(rand(k+6)*6)],Math.floor(rand(k+8)*4),1+Math.floor(rand(k+9)*4)]);if(i%2)list.push(['tower',i*14,z-30,7,46+rand(k+1)*24,C[(i+9)%6],i+6,3]);}return this.city(list);}
  person(look,x=0,z=0,turn=0,scale=1){
    const lib=this.c.library,zero=look==='zero',model=zero?this.c.combat.zero(!!this.ally):lib.actor('player');if(!zero){for(const m of model.meshes)if(m.name.startsWith('Base_Weapon')||m.name.startsWith('Equip_'))m.visible=false;lib.applyAppearance(model,look,{});for(let i=model.meshes.length;i--;)if(!model.meshes[i].visible){model.meshes[i].removeFromParent();model.meshes.splice(i,1);}}
    const {min,max}=model.entry.bounds;return this.stage(model,1.8*scale/(max[1]-min[1]),x,z,turn);
  }
  // 칼을 내려놓은 제로
  calm(x,z,turn){const a=this.person('zero',x,z,turn);for(const c of a.bones.hand_R?.children??[])if(!c.isBone)c.visible=false;return a;}
  beast(id,x=0,z=0,turn=0,height=1.8){const model=this.c.library.actor(id),{min,max}=model.entry.bounds;return this.stage(model,height/(max[1]-min[1]),x,z,turn);}
  stage(model,k,x,z,turn){
    const root=new T.Group();root.add(model.root);model.root.position.set(0,0,0);model.root.rotation.set(0,0,0);model.root.scale.setScalar(k);root.position.set(x,0,z);root.rotation.y=turn;this.scene.add(root);const bones={};model.root.traverse(o=>{if(o.isMesh)o.receiveShadow=false;if(o.isBone)bones[o.name.replace(/_\d+$/,'')]??=o;});
    const shade=this.keep(new T.Mesh(new T.CircleGeometry(.44,20).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x0a0820,transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})),root);shade.position.y=.02;shade.scale.setScalar(Math.max(.8,k*1.1));
    const a={root,model,bones,clip:'idle',speed:.5,at:0,once:false,hold:false,shade,rest:bones.head?.quaternion.clone(),
      play(clip,speed=clip==='walk'?1:clip==='run'?1.7:.5,once=false,from=0){if(a.clip!==clip||once)a.at=from;Object.assign(a,{clip,speed,once});return a;},
      to(x,z,turn,y=0){root.position.set(x,y,z);if(turn!==undefined)root.rotation.y=turn;return a;}};
    this.actors.push(a);return a;
  }
  // 빛나는 상자. 안고 있을 때는 가슴 앞에 매단다.
  box(parent,x=0,y=1.12,z=.36,s=1){const m=this.kit(k=>k.block(0,0,0,.42*s,.32*s,.32*s,0x1a6f78).box(0,0,.165*s,.3*s,.05*s,.01,GR,{g:NEON}).box(0,.165*s,0,.34*s,.02,.24*s,GR,{g:NEON}).block(0,0,-.16*s,.1*s,.1*s,.04*s,WHITE,{g:NEON}),parent);m.position.set(x,y,z);return m;}
  chip(color){return this.kit(k=>k.block(0,0,0,.3,.3,.07,INK).box(0,0,.04,.24,.24,.02,color,{g:NEON}).box(0,0,.055,.1,.1,.02,INK).box(0,0,-.04,.24,.24,.02,color,{g:NEON}));}
  // 글씨 판
  board(lines,w,h,{back='#10122a',color='#ffffff',edge='#ff2e92',px=128,glow=true}={}){
    const cv=document.createElement('canvas');cv.width=w*px;cv.height=h*px;const c=cv.getContext('2d'),W=cv.width,H=cv.height,L=[].concat(lines);if(back){c.fillStyle=back;c.fillRect(0,0,W,H);}if(edge){c.strokeStyle=edge;c.lineWidth=H*.06;c.strokeRect(H*.06,H*.06,W-H*.12,H-H*.12);}c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;const size=Math.min(H*.62/L.length,W*.86/Math.max(...L.map(s=>s.length)));c.font=`${size}px "Do Hyeon","Malgun Gothic",sans-serif`;L.forEach((s,i)=>c.fillText(s,W/2,H/2+(i-(L.length-1)/2)*size*1.15));
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;this.own.push(map);const m=this.keep(new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:!back,toneMapped:false,fog:false})));if(!glow)this.tones.push(m.material);return m;
  }
  rain(n=700){const a=new Float32Array(n*8);for(let i=0;i<n;i++)for(let j=0;j<2;j++)a.set([rand(i)*26-13,rand(i+99)*15,rand(i+55)*22-11,j],i*8+j*4);const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3));g.setAttribute('aDrop',new T.BufferAttribute(a,4));this.rainAt={value:new T.Vector3()};return this.keep(new T.LineSegments(g,new T.ShaderMaterial({uniforms:{uTime:this.time,uAt:this.rainAt},vertexShader:RAIN,fragmentShader:'varying float vA;void main(){gl_FragColor=vec4(.72,.86,1.0,.42*vA);}',transparent:true,depthWrite:false,toneMapped:false})));}
  // 기억의 빛: from 둘레에서 떠올라 to 둘레로 날아간다
  motes(n,from,to,{spread=[1,1,1],land=[1,1,1],arc=3,speed=.16,size=.3}={}){
    const F=[],E=[],C=[],W=[],col=[GR,YE,CY,PK].map(h=>new T.Color(h));for(let i=0;i<n;i++){const q=(a,s,k)=>a.map((v,j)=>v+(rand(i*3+j+k)-.5)*2*s[j]);F.push(...q(from,spread,1));E.push(...q(to,land,71));C.push(...col[i%4].toArray());W.push(rand(i+5),speed*(.7+rand(i+8)*.6),arc*(.5+rand(i+13)),size*(.6+rand(i+17)*.8));}
    const g=new T.BufferGeometry();for(const [k,v,s]of[['position',F,3],['aFrom',F,3],['aTo',E,3],['aTint',C,3],['aWay',W,4]])g.setAttribute(k,new T.Float32BufferAttribute(v,s));const m=this.keep(new T.Points(g,new T.ShaderMaterial({uniforms:{uTime:this.time,uScale:this.c.scale,uShow:{value:1}},vertexShader:MOTE,fragmentShader:MOTE_FRAG,...LIT.add})));m.show=v=>{m.material.uniforms.uShow.value=v;m.visible=v>.01;};return m;
  }
  beam(color,r,h,power=.4){const g=new T.CylinderGeometry(r*.06,r,h,28,1,true);g.translate(0,-h/2,0);return this.keep(new T.Mesh(g,new T.ShaderMaterial({uniforms:{uColor:{value:new T.Color(color)},uPower:{value:power}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:BEAM,...LIT.add})));}
  drone(){const g=new T.Group();this.scene.add(g);this.kit(k=>{k.block(0,0,0,.9,.34,1,0x59649c).block(0,-.04,.46,.5,.2,.14,INK).box(0,-.04,.54,.3,.1,.02,WHITE,{g:NEON});for(const s of[-1,1])for(const e of[-1,1])k.box(s*.62,.1,e*.4,.5,.05,.08,STEEL).tube(s*.86,.16,e*.4,.34,.03,0xb8c0dc,{sides:14}).box(s*.86,.14,e*.4,.08,.1,.08,PK,{g:NEON});},g);const b=this.beam(0xdcecff,2.4,11,.36);g.add(b);b.position.set(0,-.1,.5);b.rotation.x=-.95;g.beam=b;return g;}
  lab(color=0x2c4f7e,neon=CY,depth=60,wide=6,high=6){return this.kit(k=>{k.box(0,-.25,-depth/2+8,wide*2,.5,depth,0x34406e).box(0,high+.2,-depth/2+8,wide*2,.4,depth,INK);for(let i=0;i<depth/4;i++){const z=6-i*4;for(const s of[-1,1])k.box(s*(wide+.2),high/2,z,.4,high,3.8,color).box(s*(wide-.1),high/2,z+2,.5,high,.35,0x5e78b4).box(s*(wide-.03),1.1,z,.05,.1,3.4,neon,{g:NEON}).box(s*(wide-.03),high-.8,z,.05,.18,2.6,WHITE,{g:NEON});k.box(0,high-.02,z,wide*.9,.06,.5,WHITE,{g:NEON}).box(0,.006,z,.16,.014,2.6,neon,{g:NEON});}});}
  dispose(){for(const a of this.actors){a.model.dispose();}for(const o of this.own)o.dispose?.();for(const m of[this.paint.basic,this.paint.high])m.dispose();this.actors=[];}
}
// ---------- 카메라 ----------
// 컷은 {from:[눈, 보는 곳, 화각], to, time, act(p, 컷이 시작된 뒤의 초, 전체 초), cue:[[초, 소리], …], hand: 흔들림}
const shot=(from,to,time=6,more={})=>({from,to,time,...more});
const hero=s=>s.person(s.look,0,0,0);
const lerpTurn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const walkTo=(a,x0,z0,x1,z1,k,clip='walk')=>{const e=clamp(k);a.to(mix(x0,x1,e),mix(z0,z1,e),Math.atan2(x1-x0,z1-z0));a.play(e<1?clip:'idle');return e>=1;};
Object.assign(PAGES,{
  wake(s){
    s.mood({top:0x1a1450,low:0xa83c94,fog:0x7a3490,sun:[1.15,.86,1.35],dir:[-.5,.6,.7]});s.floor(0x4a4178,0x2c2654,{color:YE,z:3.4});s.street(-12,1);
    const ad=s.board('기억 삽니다',7,3.2);ad.position.set(4.2,6.2,-7.6);s.kit(k=>k.box(4.2,6.2,-7.75,7.4,3.6,.2,INK).box(2.2,2.2,-7.8,.24,4.4,.24,STEEL).box(6.2,2.2,-7.8,.24,4.4,.24,STEEL).box(-3.4,.42,-3,2.4,.12,.7,0x8a63c9).box(-4.3,.2,-3,.14,.4,.6,INK).box(-2.5,.2,-3,.14,.4,.6,INK));
    const me=hero(s),bolt=s.person(BOLT,9,2,-PI/2),chips=[CY,YE,PK,GR,0xa45cff,0xff8a3c].map(c=>s.chip(c)),bosses=[['mine-slime',1.5],['vine-alpha',2.1],['stone-captain',2.4],['frost-cub',1.9],['ember-lizard',1.7],['king-octopus',1.8]].map(([id,h],i)=>s.beast(id,-6.2+i*2.5,40,0,h)),ped=s.kit(k=>{for(let i=0;i<6;i++)k.tube(-6.2+i*2.5,-.02,40,1.12,.08,[CY,YE,PK,GR,0xa45cff,0xff8a3c][i],{sides:28,g:NEON});k.box(0,8,32,60,20,.4,0x2a1d5c).box(0,-.1,40,60,.14,15,0x2c2454);});ped.visible=false;
    const lie=()=>{me.to(0,0,.5);me.play('death',0,true);me.at=.98;};
    return [shot([[4.6,5.6,9.5],[3.2,4.4,-6],50],[[1.5,1.7,3.3],[0,.45,.2],40],6,{act:lie,cue:[[.3,'pass']]}),
      shot([[.7,1.1,2.6],[0,.9,0],34],[[.35,1.5,1.9],[0,1.5,0],32],6,{act:(p,t)=>{me.to(0,0,.15);const up=clamp(t/1.3);if(up<1){me.play('death',0,true);me.at=.98*(1-ease(up));}else{me.play('idle');me.head=[Math.sin(t*1.6)*.5,0];}},cue:[[.2,'murmur']]}),
      shot([[1,1.6,4.6],[1.1,1.15,0],40],[[-.4,1.6,3.7],[.9,1.2,0],38],7,{act:(p,t)=>{me.to(0,0,.9);me.play('idle');walkTo(bolt,8,1.2,1.9,.1,t/1.5,'run');if(t>1.5)bolt.to(1.9,.1,-PI/2+.35);chips.forEach((c,i)=>{const k=ease((t-2.2-i*.18)*1.6),a=t*.9+i*PI/3;c.visible=k>0;c.position.set(Math.cos(a)*(1.2+k*.25),1.1+k*.5+Math.sin(t*2+i)*.08,Math.sin(a)*.9);c.rotation.y=t*2+i;c.scale.setScalar(k*1.15+.001);});},cue:[[.2,'step'],[2.2,'found']]}),
      shot([[-6.6,1.7,45.8],[-6,1.5,40],40],[[6.6,2.1,46.4],[5.6,1.5,40],40],8.5,{act:(p,t)=>{ped.visible=true;bosses.forEach((b,i)=>{b.play(Math.floor(t*.8)%6===i?'attack':'idle',Math.floor(t*.8)%6===i?.8:.5);});chips.forEach((c,i)=>{c.visible=true;c.position.set(-6.2+i*2.5,2.95+Math.sin(t*2+i)*.1,40);c.rotation.y=t*2+i;c.scale.setScalar(1.6);});},cue:[[.2,'roar']]}),
      shot([[1.7,.45,3.1],[0,1.35,0],44],[[-1.3,.6,2.7],[0,1.5,0],40],6,{act:(p,t)=>{me.to(0,0,.1);me.head=null;chips.forEach(c=>c.visible=false);bolt.to(2.3,-1,-.6).play('idle');if(t<.9)me.play('attack',1.1,true,t/.9*.6);else me.play('idle');},cue:[[.15,'charged']]})];
  },
  chase(s){
    s.mood({top:0x0a0c26,low:0x2a3568,fog:0x1c2550,sun:[.55,.72,1.3],sky:[.4,.44,.82],ground:[.16,.16,.4],dir:[-.3,.8,-.5],near:12,far:70});s.floor(0x2c3260,0x1a1e42,{color:CY,z:2});
    const wall=s.city([...Array(9)].map((_,i)=>[['mega','stack','slab'][i%3],i*13-52,-9.5,5.8,24+rand(i)*14,[0x344a8a,0x5a3a86,0x2b5a7a][i%3],i,3]));s.rain();
    const me=hero(s),box=s.box(me.root,0,1.08,.36,.72),drones=[s.drone(),s.drone()],lime=s.person(LIME,.6,40.4,-.25),shop=s.kit(k=>{k.box(0,2,38,12,8,.3,0x3b2a6e).box(0,-.05,40,12,.1,8,0x2c2454);for(let i=0;i<5;i++)for(let j=0;j<3;j++)k.block(-4+i*2,1.1+j*1.1,-38.5,.8,.7,.4,[0x4d5aa8,0x7a4bb0,0x2f7f86][(i+j)%3]).box(-4+i*2,1.1+j*1.1,38.72,.5,.08,.02,[CY,PK,YE][(i*2+j)%3],{g:NEON});}),chip=s.chip(CY);
    const run=t=>{const x=(t*6.2)%60-30;me.to(x,.4+Math.sin(t*1.4)*.3,PI/2);me.play('run',1.9);s.rainAt.value.set(x,0,0);return x;},hunt=(t,x,near)=>drones.forEach((d,i)=>{d.visible=true;d.position.set(x-near-i*2.6,4.3+i*.9+Math.sin(t*3+i)*.22,-.4+i*1.4);d.rotation.set(.12,PI/2+Math.sin(t*1.7+i)*.12,Math.sin(t*2+i)*.08);});
    return [shot([[1,2.4,9.5],[0,1.5,0],44],[[-1.4,1.7,7],[0,1.4,0],42],7,{hand:.05,follow:me,act:(p,t)=>hunt(t,run(t),6.4),cue:[[.1,'pass'],[1.2,'step'],[1.9,'step']]}),
      shot([[5.2,.9,1.3],[-1.6,2.3,0],48],[[3.6,1.1,1.1],[-1.8,2.2,0],50],6,{hand:.09,follow:me,act:(p,t)=>hunt(t,run(t),mix(5.5,3.4,ease(t/6))),cue:[[.1,'warn'],[1.6,'warn'],[3.1,'warn']]}),
      shot([[1.5,1.5,1.7],[.25,1.2,0],36],[[1.15,1.3,1],[.32,1.14,0],30],6,{hand:.05,follow:me,act:(p,t)=>{hunt(t,run(t),7);box.scale.setScalar(1+Math.sin(t*4)*.05);},cue:[[.2,'charged']]}),
      shot([[-.7,1.65,43.6],[.35,1.35,40],38],[[-.2,1.6,42.6],[.45,1.42,40],34],7,{act:(p,t)=>{s.rainAt.value.set(0,-60,0);lime.play('idle',.6);lime.head=[Math.sin(t*1.8)*.25,t>2.4&&t<4?Math.sin(t*14)*.1:0];chip.position.set(-.35,1.5+Math.sin(t*2)*.05,41);chip.rotation.y=t*2;},before:()=>s.mood({fog:0x4a2a80,sun:[1.1,.8,1.3],sky:[.6,.5,.85],ground:[.35,.2,.5],dir:[-.4,.5,.8]}),cue:[[.2,'chatter'],[2.6,'murmur']]})];
  },
  helpers(s){
    const day=()=>s.mood({top:0x58a8e8,low:0xffd2a0,fog:0xffc79a,sun:[1.12,.98,.8],sky:[.5,.58,.76],ground:[.4,.42,.36],dir:[.6,.7,.45],stars:0,glow:0x7a5a30,disc:[.5,.42,-1,.9985],discColor:0xfff6d8,near:34,far:130});day();
    s.kit(k=>{k.box(0,-.3,0,150,.5,150,0x4fae72).box(0,-.04,2,120,.08,4.4,0xe8d6b0);for(let i=0;i<34;i++){const x=rand(i)*56-28,z=rand(i+40)*18-15;if(Math.abs(z-2)<3.2)continue;k.box(x,.05,z,.09,.2,.09,i%3?0xff8fb0:0xffe27a).box(x+.3,.04,z+.2,.06,.16,.06,0x3c9460);}for(let i=0;i<11;i++){const x=i*6.4-32+rand(i)*2,z=-7-rand(i+3)*6,h=2+rand(i+9);k.tube(x,h/2,z,.2,h,0x9a6a4a);for(const [a,b,c,r]of[[0,.7,0,1.35],[.8,.2,.3,.95],[-.8,.3,-.2,1]])k.geo(new T.IcosahedronGeometry(r,2),[0x5cc282,0x4db274,0x7ad08a][(i+r*10|0)%3],{x:x+a,y:h+b,z:z+c});}for(const s of[-1,1])k.box(s*4+3,.45,-1.4,2,.12,.6,0xc98a4a).box(s*4+3,.85,-1.68,2,.5,.1,0xc98a4a).box(s*4+2.2,.2,-1.4,.12,.4,.5,INK).box(s*4+3.8,.2,-1.4,.12,.4,.5,INK);});s.street(-34,3);
    const me=hero(s),bot=s.beast('stone-guard',0,0,0,2.1),citizen=s.person(CITIZEN,1.6,.4,0),kid=s.person(KID,0,0,0,.66),hare=s.beast('sprout-hare',0,0,0,.95),pack=s.kit(k=>k.block(0,0,0,.95,.62,.7,0xd79a56).box(0,0,-.36,.16,.64,.02,YE).box(0,.315,0,.16,.02,.72,YE));
    const carry=t=>{const x=-3.4+(t*.85)%7;bot.to(x,1.4,PI/2).play('walk',.9);citizen.to(x+1.5,2.4,PI/2).play('walk',.95);citizen.head=[-.5,0];pack.visible=true;pack.position.set(x+.1,2.42+Math.abs(Math.sin(t*5.6))*.05,1.4);return x;},play=(t,x=6)=>{const a=t*1.5;kid.to(x+Math.cos(a)*1.3,2.4+Math.sin(a)*.8,-a).play('run',1.8);hare.to(x+Math.cos(a+2.3)*1.3,2.4+Math.sin(a+2.3)*.8,-a-2.3,Math.abs(Math.sin(t*6))*.42).play('walk',2);};
    return [shot([[-9,5.4,13],[0,2.4,-2],46],[[-3,3.2,10],[1,1.5,1],42],7,{act:(p,t)=>{carry(t);play(t);me.to(-5.4,3.6,1.2).play('idle');},cue:[[.3,'arrive']]}),
      shot([[1.9,1.5,7],[.4,1.75,1.6],46],[[2,1.3,6.2],[.5,1.72,1.6],45],6,{follow:bot,act:(p,t)=>{carry(t);play(t,14);me.root.visible=false;},cue:[[.4,'step'],[1.2,'step']]}),
      shot([[8.6,1,6.8],[6,.75,2.4],40],[[4.6,.8,6.6],[6,.8,2.4],40],6,{act:(p,t)=>{play(t);bot.to(-2,1.4,.6).play('idle');citizen.to(-.6,1.8,-.8).play('idle');pack.position.set(-3.2,.32,1.6);},cue:[[.2,'xp'],[1.4,'xp']]}),
      shot([[-.9,1.5,5.2],[-2,1.6,1.4],42],[[-1.5,1.9,3.5],[-2,1.95,1.4],36],7,{hand:.04,before:()=>s.mood({top:0x300818,low:0xc03038,fog:0x8a2434,sun:[1.5,.5,.5],sky:[.7,.3,.42],ground:[.4,.1,.2],dir:[-.5,.4,.8],stars:.6,glow:0,disc:[0,1,0,2],near:18,far:80}),act:(p,t)=>{kid.root.visible=hare.root.visible=false;citizen.to(.9,.4,-1.2).play(t<1.2?'hit':'idle');pack.visible=true;bot.to(-2,1.4,.35).play(t%2.6<1.1&&t>.7?'attack':'idle',.9);if(!s.eyes){bot.play('idle');bot.model.sample('idle',0);s.eyes=s.kit(k=>{for(const m of[-1,1])k.block(m*.17,1.815,-.4,.2,.15,.08,RED,{g:NEON});},bot.root);bot.root.updateMatrixWorld(true);bot.bones.head?.attach(s.eyes);}},cue:[[.1,'incoming'],[.9,'roar']]}),
      shot([[1.2,1.6,3],[0,1.4,0],36],[[.6,1.55,2.2],[0,1.5,0],32],6,{before:()=>{day();s.mood({top:0x2b2a70,low:0xe07a8a,fog:0xb85a86,sun:[1.3,.85,.9],sky:[.56,.46,.76],stars:.4});},act:(p,t)=>{me.root.visible=true;me.to(0,0,.25).play('idle');bot.to(-7,-3,.5);citizen.root.visible=false;pack.visible=false;me.head=[Math.sin(t*.9)*.12,.06];}})];
  },
  captain(s){
    s.mood({top:0x2c62b8,low:0xc8e6f4,fog:0xa8d4ea,sun:[1,.95,.86],sky:[.46,.56,.78],ground:[.34,.38,.52],dir:[.5,.75,.55],stars:0,near:40,far:150});s.floor(0x8fa3c4,0x64789e,{color:CY,z:6});s.city([['mono',0,-13.5,8,64,0x2a3f7a,0,4],['tower',-24,-20,7,38,0x7fa8d8,0,1],['round',24,-18,7,34,0xd9e2f2,2,1],['slab',-42,-24,8,30,0x5a86c4,0,2],['stack',42,-24,8,34,0x9ab8e0,1,2]]);
    const name=s.board('기억 회사',7.2,1.9,{back:'#0d2f66',edge:'#26e2ff'});name.position.set(0,6.9,-4.9);const doors=[-1,1].map(q=>s.kit(k=>k.box(q*1.05,1.9,-5,2.06,3.8,.2,0x3a6fae).box(q*.16,1.9,-4.86,.1,1,.08,WHITE).box(q*1.05,3.2,-4.88,1.6,.14,.03,CY,{g:NEON})));s.kit(k=>{k.box(0,3.1,-5.8,9.6,6.4,1.2,0xdfe6f4).box(0,1.9,-5.18,4.3,3.9,.1,0x101a38).box(0,5.7,-4.2,9.6,.22,2.6,0x2a4f8c).box(0,5.7,-2.88,9.6,.1,.06,CY,{g:NEON});for(const q of[-1,1]){k.box(q*3.6,2.85,-3.3,.4,5.7,.4,WHITE).tube(q*6.4,.5,-2.6,.7,1,0xeef2fa,{sides:16}).geo(new T.IcosahedronGeometry(.95,2),0x4fae72,{x:q*6.4,y:1.6,z:-2.6});}});
    const me=hero(s),cap=s.beast('stone-captain',1.9,-2.2,.1,2.7);
    return [shot([[-8,1.6,10],[0,7.4,-6],54],[[-4.4,1.9,7.4],[.4,3.7,-4],52],7,{act:(p,t)=>{walkTo(me,-4,5,-.7,-.2,t/5);cap.to(1.9,-2.2,-.2).play('idle');},cue:[[.4,'step'],[1.2,'step'],[2,'step']]}),
      shot([[-2.7,1.3,1.5],[.9,1.85,-1.8],46],[[-2.3,1.5,1.2],[1,1.95,-1.8],42],7,{act:(p,t)=>{me.to(-.7,-.2,2.3).play('idle');cap.to(1.9,-2.2,-.75);cap.play(t<1.6?'attack':'idle',.6);cap.head=[0,Math.sin(clamp(t-1.6,0,1.2)/1.2*PI)*.35];},cue:[[.3,'board'],[1.7,'arrive']]}),
      shot([[1.3,1.9,-1.7],[-.7,1.45,-.2],38],[[.4,1.65,-1.15],[-.7,1.5,-.2],32],5,{act:(p,t)=>{me.to(-.7,-.2,2.15).play(t<.35?'hit':'idle',1.2);me.head=[0,-.08];},cue:[[.1,'warn']]}),
      shot([[-.4,1.2,4.6],[0,3.4,-5],50],[[0,1,7.6],[0,8.6,-6],56],7,{act:(p,t)=>{me.to(0,-.4,PI).play('idle');cap.to(3,-2.6,0).play('idle');cap.head=null;doors.forEach((d,i)=>{d.position.x=(i?1:-1)*ease((t-1)/1.4)*1.9;});},cue:[[1,'door'],[2,'found']]})];
  },
  vault(s){
    s.mood({top:0x04140f,low:0x0b3a3c,fog:0x0a3238,sun:[.5,1.05,.95],sky:[.34,.56,.6],ground:[.12,.36,.36],dir:[.3,.7,.6],stars:0,near:14,far:62});
    s.kit(k=>{k.box(0,-.3,-20,60,.5,90,0x12403f);for(let i=0;i<20;i++)k.box(0,.0,6-i*4,2.6,.03,3.6,0x1b5654).box(-1.4,.01,6-i*4,.07,.04,3.8,GR,{g:NEON}).box(1.4,.01,6-i*4,.07,.04,3.8,GR,{g:NEON});for(const q of[-1,1])for(const X of[2.6,8.4,14.2])for(let z=0;z<13;z++){for(let y=0;y<6;y++)k.box(q*(X+.4),.5+y*1.25,4-z*5,1.1,.1,4.8,0x2c6f70);k.box(q*(X+.4),3.8,6.5-z*5,1.1,7.7,.16,0x205556);}});
    // 병은 많아서 하나의 모양을 여러 번 찍어 낸다
    const m4=new T.Matrix4(),q4=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),tint=[GR,CY,YE,PK,0xffa24a].map(h=>new T.Color(h));
    // 통로 옆의 병만 둥글게 만들고, 그 뒤에 가려진 병은 단순한 상자로 줄인다
    const shelf=(rows,jar)=>{const spots=[];for(const q of[-1,1])for(const X of rows)for(let z=0;z<13;z++)for(let y=0;y<6;y++)for(let i=0;i<6;i++)if(rand(z*77+y*9+i+X*3+q)>.1)spots.push([q*(X+.1),.55+y*1.25,5.9-z*5-i*.76,-q*PI/2]);
      const jars=new T.InstancedMesh(jar.build(),s.paint.basic,spots.length);spots.forEach(([x,y,z,r],i)=>{jars.setMatrixAt(i,m4.compose(new T.Vector3(x,y,z),q4.setFromAxisAngle(up,r),one));jars.setColorAt(i,tint[Math.floor(rand(i+rows[0])*5)]);});s.keep(jars);s.meshes.push(jars);};
    shelf([2.6],new Kit().tube(0,.02,0,.24,.07,0x8c97cc,{sides:9}).tube(0,.8,0,.2,.1,0x8c97cc,{sides:9}).tube(0,.4,0,.15,.46,WHITE,{sides:8,g:NEON}).box(0,.3,.21,.24,.12,.02,WHITE));
    shelf([8.4,14.2],new Kit().box(0,.02,0,.44,.07,.44,0x8c97cc).box(0,.4,0,.28,.62,.28,WHITE,{g:NEON}).box(0,.8,0,.38,.1,.38,0x8c97cc));
    const tags=['하나의 생일','준이의 첫 자전거','할머니의 노래','바다에 간 날'].map((x,i)=>{const b=s.board(x,1.3,.42,{back:'#f4f7f4',color:'#15201c',edge:'#0b6248',px:200});b.position.set(-2.02,2.35,2.6-i*1.55);b.rotation.y=PI/2;return b;}),show=s.kit(k=>{for(let i=0;i<4;i++){const z=2.6-i*1.55,x=-2.25;k.tube(x,1.84,z,.3,.09,0x8c97cc,{sides:16}).tube(x,1.42,z,.22,.72,[YE,CY,PK,GR][i],{sides:14,g:NEON}).tube(x,1.02,z,.3,.1,0x8c97cc,{sides:16});}});
    const me=hero(s),fly=s.motes(70,[0,1,-14],[0,6,-14],{spread:[6,1,18],land:[7,1,18],arc:.4,speed:.09,size:.13}),lime=s.person(LIME,.9,60,-.3);s.kit(k=>k.box(0,5,54,40,16,.3,0x2c1b56).box(0,-.1,59,40,.14,12,0x3b2f6c));const ad=s.board('기억 삽니다',5.4,2.3);ad.position.set(-1.6,3.2,55);
    return [shot([[0,3.4,9],[0,1.6,-6],50],[[.8,1.7,6.6],[0,1.8,-8],46],7,{act:(p,t)=>{me.to(0,3-t*.55,PI).play('walk',.9);},cue:[[.1,'door'],[1.2,'step'],[2,'step'],[2.8,'step']]}),
      shot([[.9,1.8,3],[-2.2,2.02,2.4],42],[[.9,1.8,-1.6],[-2.2,2.02,-2.1],42],8.5,{act:(p,t)=>{me.to(1.1,3.1-t*.52,-PI/2-.4).play('walk',.7);},cue:[[.3,'xp'],[2.6,'xp'],[4.9,'xp']]}),
      shot([[.4,1.4,-2.6],[0,1.5,-8],40],[[0,6.6,7],[0,2.4,-14],58],7,{act:(p,t)=>{me.to(0,-6,PI).play('idle');me.head=[Math.sin(t*.8)*.7,-.1];},cue:[[.2,'incoming'],[1.6,'clear']]}),
      shot([[-.5,1.6,64.2],[.1,1.85,58],42],[[.1,1.55,63.2],[.5,1.6,59],38],7,{before:()=>s.mood({fog:0x4a2a80,sun:[1.1,.8,1.3],sky:[.6,.5,.85],ground:[.35,.2,.5],dir:[-.4,.5,.8],near:30,far:90}),act:(p,t)=>{fly.show(0);lime.play(t>3&&t<4?'hit':'idle',.6);lime.head=[Math.sin(t*3)*(t>3?.4:.12),0];ad.material.color.setScalar(.82+.18*Math.sin(t*3));},cue:[[.3,'chatter'],[3,'refuse']]})];
  },
  caught(s){
    const calm=()=>s.mood({top:0x0b1236,low:0x1e2f66,fog:0x22386e,sun:[.95,1.1,1.35],sky:[.48,.56,.86],ground:[.26,.3,.52],dir:[.35,.6,.7],stars:0,near:18,far:64});calm();s.lab();
    const me=hero(s),box=s.box(me.root,0,1.08,.36,.72),guards=[-1.9,0,1.9].map((x,i)=>s.beast('stone-guard',x,-9-Math.abs(i-1)*.8,0,2.3)),back=[-1.6,1.6].map(x=>s.beast('stone-guard',x,5.4,PI,2.3)),gate=s.kit(k=>{k.box(0,3,0,11.6,6,.4,0x4a2440);for(let i=0;i<9;i++)k.box(-4.8+i*1.2,3,.24,.3,6,.1,0x7a3a58);k.box(0,2.6,.32,11.6,.5,.06,RED,{g:NEON});}),lamps=[-3.4,3.4].map(x=>{const b=s.beam(0xff2a44,2.6,8,.5);b.position.set(x,5.8,-3);return b;}),fly=s.motes(90,[0,1.5,-1],[0,5.4,-7],{spread:[.25,.3,.25],land:[1.2,.5,1],arc:1,speed:.32,size:.26});
    const exit=s.board('나가는 곳',2.6,.8,{back:'#0b6248',edge:'#f4f7f4'});exit.position.set(0,4.6,-17);
    const alarm=(on,t)=>{lamps.forEach((l,i)=>{l.visible=on;l.rotation.z=Math.sin(t*2.6+i*PI)*.6;l.material.uniforms.uPower.value=.3+.3*Math.sin(t*6);});gate.visible=on;for(const g of[...guards,...back])g.root.visible=on;};
    const red=()=>s.mood({top:0x250a1c,low:0x571533,fog:0x5a1430,sun:[1.5,.5,.56],sky:[.66,.28,.42],ground:[.42,.12,.24],dir:[0,.5,.8],near:16,far:60});
    return [shot([[2.6,3.4,6],[0,1.2,-3],46],[[1.6,2,3.6],[0,1.3,-4],42],7,{act:(p,t)=>{alarm(false,t);fly.show(0);me.to(Math.sin(t*.6)*.2,2-t*.75,PI).play('walk',1.05);me.head=[Math.sin(t*1.7)*.6,0];},cue:[[.5,'step'],[1.3,'step'],[2.1,'step']]}),
      shot([[.9,1.5,-1.2],[0,1.3,-4],36],[[.5,1.45,-1.9],[0,1.32,-4],32],6,{act:(p,t)=>{alarm(false,t);me.to(0,-4,.15).play('idle');me.head=[0,.18*ease(t-1)];box.scale.setScalar(1+Math.sin(t*3)*.03);},cue:[[.3,'charged']]}),
      shot([[1.5,1.2,-.6],[0,1.7,-9],56],[[-1.2,1.1,.4],[0,1.7,-9],52],6,{hand:.06,before:red,act:(p,t)=>{alarm(true,t);const k=clamp(t/.55);gate.position.set(0,6*(1-k*k),-11.4);me.to(0,-3,PI).play(t<.5?'hit':'idle');me.head=null;guards.forEach((g,i)=>g.to([-1.9,0,1.9][i],-10.4+ease((t-.8)/2.4)*3.2,0).play(t<3.2?'walk':'idle',1.1));back.forEach(g=>g.root.visible=false);},cue:[[0,'warn'],[.5,'slam'],[1.3,'warn'],[2.6,'warn']]}),
      shot([[.3,4.8,3.6],[0,1.2,-1.4],46],[[1.6,2.2,1.9],[0,1.5,-1.2],40],8,{hand:.03,before:red,act:(p,t)=>{alarm(true,t);gate.position.set(0,0,-11.4);guards.forEach((g,i)=>g.to([-1.9,0,1.9][i],-3.6-(i===1?.4:0),0).play('idle'));back.forEach((g,i)=>g.to([-2.2,2.2][i],1.1,[2.2,-2.2][i]).play('idle'));me.to(0,-1,.2);const k=t>3.4;me.play(k?'death':'hit',k?.7:.4,k,clamp((t-3.4)/1.3));fly.show(ease((t-1)/1)*(1-ease((t-5.5)/1.5)));box.visible=t<3.4;},cue:[[.9,'zap'],[3.5,'thud'],[5,'death']]})];
  },
  face(s){
    s.mood({top:0x0a0a26,low:0x3a1450,fog:0x2a1040,sun:[1.2,.62,.95],sky:[.42,.34,.7],ground:[.24,.1,.32],dir:[-.6,.5,.5],near:16,far:80});s.floor(0x34265c,0x1c1438,{color:PK,z:-3.2});s.city([['mono',0,-52,12,84,0x16182a,1,4],...[-1,1].flatMap(q=>[0,1,2].map(i=>[['tower','stack','round'][i],q*(17+i*11),-20-i*8,6,26+i*10,[0x3b2f7a,0x5a2f6c,0x2b3f7a][i],i+1,3]))]);
    const me=hero(s),zero=s.person('zero',0,-4,PI),ring=s.beam(0xff2a55,3,14,.28),bolt=s.person(BOLT,40,0,0);ring.position.set(0,13,-4);s.kit(k=>k.tube(0,.01,-4,1.7,.05,RED,{sides:36,g:NEON}).tube(0,.02,-4,1.6,.06,0x1c1438,{sides:36}));const chips=[CY,YE,PK,GR,0xa45cff,0xff8a3c].map(c=>s.chip(c)),off=()=>chips.forEach(c=>c.visible=false);
    return [shot([[-1.8,1.6,1.2],[0,1.3,-4],40],[[-.5,1.6,-1.3],[0,1.5,-4],34],7.5,{act:(p,t)=>{off();me.root.visible=false;zero.to(0,-4,lerpTurn(PI,-.1,ease((t-2.4)/2.6))).play('idle');},cue:[[.2,'incoming'],[3,'swing']]}),
      shot([[3.4,1.6,-2],[0,1.35,-2],44],[[2.7,1.55,-2],[0,1.4,-2],42],6,{act:(p,t)=>{me.root.visible=true;me.to(0,-.9,PI).play(t<.4?'hit':'idle');zero.to(0,-3.1,0).play('idle');},cue:[[.1,'slam']]}),
      shot([[.9,.6,-1.6],[0,1.35,-4],40],[[-.6,.75,-1.9],[0,1.5,-4],36],7,{act:(p,t)=>{me.root.visible=false;zero.to(0,-4,.05).play(t>1.2&&t<2.4?'attack':'idle',.75);},cue:[[.2,'roar'],[1.3,'swing']]}),
      shot([[-1.6,1.5,5.2],[1.4,3.4,-8],52],[[0,2,8],[0,16,-40],56],7.5,{act:(p,t)=>{ring.visible=false;zero.root.visible=false;me.root.visible=true;me.to(-.5,1,PI).play('idle');bolt.to(1.1,.8,PI-.5).play('idle');bolt.head=[0,-.3];me.head=[0,-.25];},cue:[[.4,'found'],[2,'charged']]}),
      shot([[1.3,1.1,4],[0,1.5,0],42],[[.3,1.5,2.7],[0,1.5,0],38],7,{act:(p,t)=>{bolt.root.visible=false;me.head=null;me.to(0,0,.1).play('idle');chips.forEach((c,i)=>{const a=t*1.1+i*PI/3,r=mix(1.5,.0,ease((t-2.6)/2));c.visible=t<4.6;c.position.set(Math.cos(a)*r,1.35+Math.sin(t*2+i)*.06,Math.sin(a)*r+.1);c.rotation.y=t*3;c.scale.setScalar(.4+r*.45);});},cue:[[.2,'xp'],[4.4,'levelup']]})];
  },
  capsules(s){
    s.mood({top:0x071c33,low:0x0e3557,fog:0x103a60,sun:[.8,1.05,1.3],sky:[.42,.56,.82],ground:[.2,.34,.5],dir:[.4,.6,.6],stars:0,near:16,far:70});s.kit(k=>{k.box(0,-.3,-20,80,.5,90,0x1c3a66);for(let i=0;i<18;i++)k.box(0,0,8-i*4,3.4,.03,3.7,0x28508a).box(-1.8,.01,8-i*4,.07,.04,3.8,CY,{g:NEON}).box(1.8,.01,8-i*4,.07,.04,3.8,CY,{g:NEON});});
    const pod=new Kit();pod.tube(0,.16,0,.78,.32,0x59649c,{sides:18}).tube(0,2.75,0,.78,.3,0x59649c,{sides:18}).tube(0,.34,0,.7,.05,CY,{sides:18,g:NEON}).box(0,1.5,-.62,.9,2.3,.12,0x2c4f86).box(0,3.0,.1,.4,.2,.4,0x3b4470);for(const q of[-1,1])pod.box(q*.62,1.5,-.2,.07,2.3,.1,0xa9d8f0).box(q*.2,1.5,-.54,.05,1.9,.03,0x8cf0ff,{g:NEON});const list=[];for(const q of[-1,1])for(let r=0;r<6;r++)for(let z=0;z<15;z++)list.push([q*(3.4+r*2.6),r>2?3.4*(r-2)*.6:0,6-z*3.1-(r%2)*1.5,-q*PI/2*.75]);
    const pods=new T.InstancedMesh(pod.build(),s.paint.basic,list.length),m4=new T.Matrix4(),q4=new T.Quaternion(),up=new T.Vector3(0,1,0);list.forEach(([x,y,z,r],i)=>pods.setMatrixAt(i,m4.compose(new T.Vector3(x,y,z),q4.setFromAxisAngle(up,r),new T.Vector3(1,1,1))));s.keep(pods);s.meshes.push(pods);
    const me=hero(s),zero=s.calm(0,-3,0);
    return [shot([[1.6,1.6,1.4],[0,1.3,-3],40],[[3.2,6,8],[0,1.4,-10],56],8,{act:(p,t)=>{me.to(-.2,.6,PI).play('idle');zero.to(0,-3,0).play('idle');zero.head=[0,.3*ease(t)];},cue:[[.2,'unride']]}),
      shot([[1.3,1.7,1.1],[-2.6,1.6,-2.4],46],[[1.6,1.7,-1.4],[-2.6,1.7,-5],42],7,{act:(p,t)=>{me.to(-1.1,-.6-t*.32,PI-.5).play('walk',.6);me.head=[.5,0];zero.root.visible=false;},cue:[[.6,'step'],[1.8,'step']]}),
      shot([[1.2,1.3,-.4],[0,1.35,-3],38],[[.5,1.45,-1],[0,1.45,-3],32],7,{act:(p,t)=>{zero.root.visible=true;me.root.visible=false;zero.to(0,-3,.1).play('idle');zero.head=[Math.sin(t*.7)*.15,.32-ease((t-3)/2)*.32];},cue:[[.3,'murmur']]}),
      shot([[3.6,1.5,-1.5],[0,1.3,-1.5],42],[[3.1,1.5,-1.5],[0,1.35,-1.5],40],8,{act:(p,t)=>{me.root.visible=true;me.to(0,-.4,PI).play('idle');zero.to(0,-2.6,0).play('idle');me.head=zero.head=null;}})];
  },
  forgive(s){
    const dawn=()=>s.mood({top:0x4a58b8,low:0xffb48a,fog:0xf09a8a,sun:[1.5,1.05,.8],sky:[.6,.56,.82],ground:[.46,.34,.5],dir:[.2,.45,-.8],stars:.25,glow:0x9a5a28,disc:[0,.1,-1,.9965],discColor:0xfff2c0,near:36,far:150});dawn();s.floor(0x6a5a94,0x4a3f74,{color:YE,z:3.6});s.city([-1,1].flatMap(q=>[0,1,2,3].map(i=>[['tower','stack','round','mega'][i],q*(13+i*10),-14-i*11,5.6,20+i*8,[0xe08a6a,0x7a5ab0,0xd9a3dc,0x4a68b0][i],i,1+i])));
    const me=hero(s),zero=s.calm(1.3,0,-PI/2),desk=s.kit(k=>k.block(0,.5,-.4,1.7,1,.6,0x3a4f8a).box(0,1.04,.4,1.4,.05,.44,0x26345e).tube(0,1.1,.4,.17,.1,YE,{sides:18,g:NEON})),fly=s.motes(170,[0,1.2,-.4],[0,9,-34],{spread:[.4,.2,.3],land:[34,7,16],arc:7,speed:.17,size:.55});
    return [shot([[.6,1.6,3.8],[.65,1.3,0],42],[[.2,1.55,2.9],[.6,1.35,0],38],6,{act:(p,t)=>{desk.visible=false;fly.show(0);me.to(0,0,PI/2-.25).play('idle');zero.to(mix(1.7,1.3,ease(t/2)),0,-PI/2+.3).play('idle');zero.head=[0,.28*(1-ease((t-2)/2))];}}),
      shot([[1.6,1.7,3.6],[0,1.4,-1],44],[[3.4,4,9],[0,5.2,-14],56],8,{act:(p,t)=>{desk.visible=true;me.to(-.62,.75,PI-.3).play('idle');zero.to(.62,.75,PI+.3).play('idle');me.head=zero.head=[0,t>1.6?-.35:.2];fly.show(ease((t-1)/1.2));},cue:[[.9,'switch'],[1.1,'clear'],[2.2,'xp'],[3.2,'xp']]}),
      shot([[-.9,1.6,2.3],[.6,1.45,0],38],[[-.5,1.55,1.8],[.7,1.5,0],34],6,{act:(p,t)=>{desk.visible=false;fly.show(.8);me.to(-.5,.2,PI/2).play('idle');zero.to(.8,0,-.75).play('idle');me.head=null;zero.head=[0,-.05];},cue:[[.3,'murmur']]}),
      shot([[0,1.5,4.6],[0,1.7,-10],44],[[0,3.2,7.5],[0,3.4,-20],48],10,{act:(p,t)=>{fly.show(.7);const z=1-t*.85;me.to(-.5,z,PI).play('walk',.9);zero.to(.5,z,PI).play('walk',.9);me.head=[-.35*Math.sin(clamp(t-2,0,2)*PI/2),0];zero.head=[.35*Math.sin(clamp(t-2,0,2)*PI/2),0];},cue:[[.3,'levelup']]})];
  },
  leave(s){
    s.mood({top:0x0a1240,low:0x3a6ab0,fog:0x2f5598,sun:[.9,1.05,1.4],sky:[.44,.52,.86],ground:[.2,.26,.5],dir:[.4,.55,-.7],glow:0x3a4a70,disc:[.25,.36,-1,.988],discColor:0xf2f5ff,near:36,far:150});s.floor(0x3c4a86,0x26305e,{color:CY,z:3.4});s.city([-1,1].flatMap(q=>[0,1,2,3].map(i=>[['stack','tower','mall','round'][i],q*(15+i*10),-16-i*11,5.6,16+i*5,[0x3c4f9e,0x5a4b9c,0x2f7f86,0x7a4bb0][i],i,1+i])));
    const me=hero(s),zero=s.calm(1.4,0,-PI/2),car=new T.Group();s.scene.add(car);const body=s.keep(new T.Mesh(carShape(),s.paint.basic),car);s.meshes.push(body);for(const p of PODS){const m=s.keep(new T.Mesh(podShape(),s.paint.basic),car);m.position.set(p[0],p[1],-p[2]);s.meshes.push(m);}const jet=s.beam(0x4fd8ff,1.3,3.2,.7);car.add(jet);jet.rotation.x=PI/2;jet.position.set(0,.5,1.9);jet.rotation.x=-PI/2;
    const fly=s.motes(150,[4,1,-9],[0,8,-34],{spread:[1.4,.5,.3],land:[34,6,14],arc:7,speed:.17,size:.55}),store=s.kit(k=>k.box(4,1.9,-10,4.4,3.8,1.6,0x4a5a9c).box(4,1.6,-9.15,3,3,.1,GR,{g:NEON}).box(4,3.5,-9.12,4,.2,.1,CY,{g:NEON}));
    return [shot([[.6,1.6,3.9],[.7,1.3,0],42],[[.3,1.55,3.1],[.7,1.35,0],38],6,{act:(p,t)=>{fly.show(0);car.position.set(4.6,.1,-2.4);car.rotation.y=.5;jet.visible=false;me.to(0,0,PI/2-.25).play('idle');zero.to(1.4,0,-PI/2+.3).play('idle');zero.head=[0,.28*(1-ease((t-2)/2))];}}),
      shot([[-1,1.8,3],[2.6,2,-9],46],[[-3,4.4,7],[0,6,-18],56],8,{act:(p,t)=>{me.to(-.6,-1.6,PI-.6).play('idle');zero.to(2.2,-6.6,PI-.4).play(t<1?'attack':'idle',.8);me.head=[0,-.3];fly.show(ease((t-.8)/1.2));},cue:[[.8,'door'],[1.2,'clear'],[2.4,'xp']]}),
      shot([[.2,1.6,2.2],[1.4,1.45,0],38],[[.6,1.55,1.8],[1.4,1.5,0],34],6,{act:(p,t)=>{fly.show(.7);me.root.visible=false;zero.to(1.4,0,-.45).play('idle');zero.head=[0,-.06];car.position.set(4.6,.1,-2.6);},cue:[[.3,'murmur']]}),
      shot([[-1.5,1.4,4.6],[1.2,2,-6],46],[[-.7,1.7,4],[5.5,10,-26],44],10,{act:(p,t)=>{fly.show(.5);zero.root.visible=false;me.root.visible=true;me.to(-.2,1,PI-.35).play('idle');me.head=[0,-.28*ease(t/3)];const k=clamp(t/9),e=k*k*(1.6-.6*k);jet.visible=true;car.position.set(mix(1.6,20,e),mix(.4,30,e)+Math.sin(t*2)*.05,mix(-4,-84,e));car.rotation.set(-e*-.3,-.24,-.1);},cue:[[.1,'ride'],[1.4,'dash']]})];
  },
});
Object.assign(PAGES,koreaPages({shot,hero,walkTo,lerpTurn,ease,mix,clamp,rand}));
export class Cinema{
  constructor({gfx,library,combat,ink,buildings,world}){Object.assign(this,{gfx,library,combat,ink,world});this.walls=buildings;this.scale={value:600};this.set=null;this.low=.22;this.onCue=null;}
  get playing(){return !!this.set;}
  play(art,look,ally=''){this.stop();if(!PAGES[art]||!this.library.templates.has('player'))return false;this.set=new Set3(this,look,ally);this.shots=PAGES[art](this.set);this.age=0;this.turn(0);return true;}
  turn(page){const n=Math.min(page,this.shots.length-1);this.page=n;this.shot=this.shots[n];this.shotAge=0;this.cues=[...(this.shot.cue??[])];this.shot.before?.();}
  stop(){this.set?.dispose();this.set=null;}
  render(dt,aspect,height){
    const s=this.set,q=this.shot,still=reducedMotion();if(!s)return;this.age+=dt;this.shotAge+=dt;s.time.value=this.age;const t=this.shotAge;while(this.cues.length&&this.cues[0][0]<=t)this.onCue?.(this.cues.shift()[1]);
    q.act?.(0,t,this.age);
    // 카메라: 처음 자리에서 끝 자리로 천천히 옮겨 간다. 다 가도 아주 조금씩 움직인다.
    const raw=still?1:t/q.time,k=raw<1?mix(raw,ease(raw),.7):1+(1-Math.exp(1-raw))*.03,c=s.camera,at=_a,look=_b;at.set(...q.from[0]).lerp(_c.set(...q.to[0]),k);look.set(...q.from[1]).lerp(_c.set(...q.to[1]),k);if(q.follow){const p=q.follow.root.position;at.x+=p.x;look.x+=p.x;}
    if(q.hand&&!still){at.x+=Math.sin(t*7.3)*q.hand*.4;at.y+=Math.sin(t*9.1+1)*q.hand*.5;}c.position.copy(at);c.lookAt(look);
    // 띠에 가리는 만큼, 그리고 세로로 좁은 화면에서는 화각을 넓혀 인물이 잘리지 않게 한다
    const fov=mix(q.from[2],q.to[2],k),seen=Math.max(.5,1-this.low-TOP),wide=2*Math.atan(Math.tan(fov*PI/360)*Math.max(1/seen**.8,1.5/aspect))*180/PI;c.rotateX(-Math.atan(Math.tan(wide*PI/360)*(this.low-TOP))); // 자막 띠를 뺀 자리의 가운데에 오게 한다
    if(c.fov!==wide||c.aspect!==aspect){c.fov=wide;c.aspect=aspect;c.updateProjectionMatrix();}this.scale.value=height/Math.tan(wide*PI/360)*.5;s.dome.position.copy(c.position);
    const high=this.gfx.quality==='high',tone=_t.copy(s.light.sky).multiplyScalar(.62).add(_u.copy(s.light.sun).multiplyScalar(.42));
    for(const a of s.actors){if(!a.root.visible)continue;const moved=a.was?Math.hypot(a.root.position.x-a.was[0],a.root.position.z-a.was[1]):0,foot=a.clip==='walk'&&a.model.entry.id==='player'&&moved>1e-5&&moved<dt*4; // 사람은 나아간 만큼만 발을 옮긴다
      a.was=[a.root.position.x,a.root.position.z];if(!a.once)a.at=still&&a.clip!=='death'?.25:(a.at+(foot?moved/STRIDE:dt*a.speed))%1;if(a.bare&&a.bones.head)a.bones.head.quaternion.copy(a.bare); // 고개 돌림이 겹쳐 쌓이지 않게 되돌리고 시작한다
      a.model.glide(a.clip,a.at,dt);if(a.bones.head)(a.bare??=new T.Quaternion()).copy(a.bones.head.quaternion);if(a.head&&a.bones.head)a.bones.head.quaternion.multiply(_q.setFromEuler(_e.set(a.head[1],a.head[0],0,'YXZ')));a.shade.visible=!(a.clip==='death'&&a.at>.4);a.model.updateMaterial(tone);if(high)a.model.root.traverse(o=>{if(o.isMesh)o.receiveShadow=false;});}
    for(const m of s.meshes)m.material=high?s.paint.high:s.paint.basic;s.paint.basic.color.copy(tone);if(s.walls)s.walls.material=high?this.walls.high:this.walls.basic;
    this.lit(s,()=>{const w=this.walls.basic.color,old=_w.copy(w);w.copy(tone);this.walls.uniforms.uCity.value=this.age;s.scene.matrixWorldAutoUpdate=true;this.ink.render(s.scene,c);w.copy(old);});
  }
  // 게임의 빛 값을 잠깐 무대의 빛으로 바꿔 그리고 되돌린다.
  lit(s,draw){
    const g=this.gfx,u=g.uniforms,l=s.light,colors=[[u.uNwLightColor.value,l.sun],[u.uNwAmbSky.value,l.sky],[u.uNwAmbGround.value,l.ground],[u.uNwAmbSide.value,l.side],[u.uHorizon.value,l.fog],[u.uZenith.value,s.skyU.uTop.value],[u.uGlow.value,BLACK],[u.uHalo.value,BLACK]],keep=colors.map(([a])=>a.clone()),dir=u.uNwLightDir.value.clone(),indoor=g.indoor;
    for(const [a,b]of colors)a.copy(b);u.uNwLightDir.value.copy(l.dir);s.scene.fog.color.copy(l.fog);s.scene.background.copy(l.fog);g.indoor={hex:0,color:l.fog};
    try{draw();}finally{colors.forEach(([a],i)=>a.copy(keep[i]));u.uNwLightDir.value.copy(dir);g.indoor=indoor;}
  }
}
const _a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_q=new T.Quaternion(),_e=new T.Euler(),_t=new T.Color(),_u=new T.Color(),_w=new T.Color(),BLACK=new T.Color(0,0,0);
