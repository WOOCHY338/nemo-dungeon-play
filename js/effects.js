// effects.js — 때리고 맞고 자라는 순간의 표시: 피해 숫자, 획득 글, 조각, 가장자리 붉은 빛, 알림 배너.
import * as T from '../lib/three.module.js';
const MAX_BITS=460,MAX_LABELS=24,MAX_SPIKES=160;
// 이펙트 한 알의 종류. 모양은 모두 아래 셰이더가 그린다. g는 떨어지는 힘(음수면 떠오른다), drag는 느려지는 정도, grow는 사는 동안 커지는 배수, sun이 1이면 낮밤 빛을 받는다.
const KINDS={
  smoke:{id:0,g:-.9,drag:2.6,grow:1.9,sun:1,spin:.5},spark:{id:1,g:10,drag:1.1,grow:.55,streak:.05},flame:{id:2,g:-2.2,drag:3,grow:1.35,spin:0},star:{id:3,g:0,drag:9,grow:1.35},
  ground:{id:4,g:0,drag:9,grow:1},slash:{id:5,g:0,drag:9,grow:1.12},shard:{id:6,g:13,drag:.5,grow:1,spin:9,sun:1,bounce:1},ember:{id:7,g:-1.4,drag:1.8,grow:.35},bolt:{id:8,g:0,drag:9,grow:1.05},ring:{id:9,g:0,drag:9,grow:1},drop:{id:10,g:11,drag:.4,grow:.7,streak:.025}};
const BIT_VERT=`attribute vec3 iPos;attribute vec3 iVel;attribute vec4 iForm;attribute vec4 iTint;varying vec2 vUv;varying vec4 vTint;varying vec3 vForm;
void main(){vUv=position.xy;vTint=iTint;vForm=vec3(floor(iForm.w),iForm.z,fract(iForm.w));vec4 c=viewMatrix*vec4(iPos,1.0);float s=iForm.x,turn=iForm.y;vec2 q=position.xy;
if(vForm.x==4.0)c=viewMatrix*vec4(iPos+vec3(q.x,0.0,q.y)*s,1.0);
else if(vForm.x==1.0||vForm.x==10.0){vec2 v=(viewMatrix*vec4(iVel,0.0)).xy;float l=length(v);vec2 d=l>.001?v/l:vec2(0.0,1.0);c.xy+=d*q.x*(s+l*(vForm.x==1.0?.05:.025))+vec2(-d.y,d.x)*q.y*s;}
else{float a=cos(turn),b=sin(turn);c.xy+=vec2(a*q.x-b*q.y,b*q.x+a*q.y)*s*(vForm.x==2.0?vec2(.8,1.25):vec2(1.0));}
// 눈앞에 붙은 알은 화면을 가리므로 옅게 한다.
if(vForm.x!=5.0)vTint.a*=smoothstep(.35,1.5,-c.z);gl_Position=projectionMatrix*c;}`;
// 한 번에 섞기: 알파를 0으로 내면 빛이 더해지고, 1로 내면 덮는다. 그래서 연기와 불꽃을 한 번에 그린다.
const BIT_FRAG=`varying vec2 vUv;varying vec4 vTint;varying vec3 vForm;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n2(p)*.6+n2(p*2.1+7.3)*.28+n2(p*4.3+3.1)*.12;}
void main(){float k=floor(vForm.x+.5),t=vForm.y,seed=vForm.z*91.0,r=length(vUv),a=0.0,add=1.0;vec3 c=vTint.rgb;vec2 u=vUv;
if(k==0.0){float n=fbm(u*1.9+seed+vec2(0.0,-t*.8)),e=r+(n-.5)*1.15;a=smoothstep(.86-t*.32,.62-t*.42,e)*(1.0-t*t);float lit=smoothstep(-.35,.3,u.y*.7+u.x*.25+(n-.5)*1.5);c*=mix(.42,1.25,smoothstep(.38,.6,lit));add=0.0;}
else if(k==1.0){float w=1.0-abs(u.x),q=abs(u.y)/max(w*(.55+.45*u.x),.03);a=smoothstep(1.0,.25,q)*w*(1.0-t*t);c=mix(c,vec3(1.0),smoothstep(.55,.05,q)*.85);}
else if(k==2.0){vec2 f=vec2(u.x*1.35,u.y);float up=(u.y+1.0)*.5,n=fbm(vec2(u.x*2.1,u.y*1.5-t*3.2)+seed);f.x+=(n-.5)*up*1.3;float e=length(vec2(f.x/(1.0-up*.72),max(-u.y,0.0)*1.1+up*.35))+(n-.5)*.75+t*.55;a=smoothstep(.82,.62,e);vec3 hot=vec3(1.0,.93,.62);c=mix(c*vec3(.85,.35,.25),c,smoothstep(.72,.5,e));c=mix(c,hot,smoothstep(.45,.22,e));a*=smoothstep(1.0,.75,t);add=.45;}
else if(k==3.0){float f=(1.0-t)*(1.0-t);vec2 q=abs(u);float ray=max(smoothstep(.09,0.0,q.y*(1.0+q.x*2.0)+q.x*.085),smoothstep(.07,0.0,q.x*(1.0+q.y*3.0)+q.y*.12));a=(ray*smoothstep(1.0,.2,r)+pow(max(1.0-r,0.0),2.6)*.55)*f;c=mix(c,vec3(1.0),ray*smoothstep(.75,.1,r)*.9);}
else if(k==4.0||k==9.0){float o=1.0-pow(1.0-t,3.0),e=mix(.18,.93,o),w=mix(.24,.035,o),an=atan(u.y,u.x),n=n2(vec2(an*3.0+seed,t*2.0));float d=(r-e)/w;a=(d>0.0?smoothstep(1.0,.0,d*2.4):smoothstep(-1.6,0.0,d))*(1.0-t)*(.5+.6*n);c=mix(c,vec3(1.0),smoothstep(.5,0.0,abs(d))*.6);add=k==4.0?.7:1.0;}
else if(k==5.0){float an=atan(u.y,u.x)/1.25,go=1.0-pow(1.0-min(t*1.9,1.0),3.0),head=mix(-1.1,1.0,go),tail=mix(-1.1,.95,smoothstep(.2,1.0,t));float along=clamp((an-tail)/max(head-tail,.02),0.0,1.0),in1=step(tail,an)*step(an,head)*step(abs(an),1.0),wide=.42*sin(along*3.1416*.62+.15)*(1.0-abs(an)*.75);float q=(.93-r)/max(wide,.004),n=n2(vec2(an*5.0+seed,r*26.0));a=in1*smoothstep(0.0,.1,q)*smoothstep(1.0,.35,q+(n-.5)*.9)*(1.0-t*t);c=mix(c,vec3(1.0),smoothstep(.3,.08,q)*.9);add=.55;}
else if(k==6.0){float e=max(abs(u.x)*(1.9+vForm.z)+u.y*.55,-u.y*1.15-u.x*.4);a=smoothstep(.62,.56,e);c*=mix(.6,1.25,step(0.0,u.x*(1.0-2.0*fract(seed))+u.y*.3));a*=smoothstep(1.0,.8,t);add=0.0;}
else if(k==7.0){a=(smoothstep(.42,.2,r)+pow(max(1.0-r,0.0),2.0)*.5)*(1.0-t);c=mix(c,vec3(1.0),smoothstep(.34,.08,r)*.75);}
else if(k==8.0){float j=floor(t*7.0),y=(n2(vec2(u.x*3.0+seed,j*5.0))-.5)*1.0+(n2(vec2(u.x*9.0-seed,j*9.0))-.5)*.36,e=abs(u.y-y*(1.0-u.x*u.x));a=(smoothstep(.06,.015,e)+smoothstep(.3,0.0,e)*.32)*(1.0-u.x*u.x)*step(.2,h(vec2(j,seed)))*(1.0-t);c=mix(c,vec3(1.0),smoothstep(.05,.0,e));}
else{float e=length(vec2(u.x,u.y*1.05));a=smoothstep(.95,.7,e)*(1.0-t*t);c=mix(c,vec3(1.0),smoothstep(.35,.1,length(u-vec2(.2,.3)))*.8);add=.1;}
a*=vTint.a;if(a<.006)discard;gl_FragColor=vec4(c,1.0);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.0-add));}`;
// 솟는 것의 모양: 얼음은 모서리가 선 결정, 덩굴과 팔은 휘어 올라가는 가는 줄기
function spikeShape(form){
  const pos=[],col=[],idx=[],ice=form==='ice',sides=ice?6:8,rows=ice?[[0,.42],[.62,.3],[1,0]]:Array.from({length:9},(_,i)=>[i/8,.24*(1-(i/8)**1.4)+.006]),bend=t=>ice?[t*.05,0]:[Math.sin(t*2.6)*.42*t,Math.cos(t*3.1)*.3*t];
  const at=(row,i)=>{const [y,r]=rows[row],a=i/sides*Math.PI*2,k=ice&&i%2?.82:1,[bx,bz]=bend(y);return [bx+Math.cos(a)*r*k,y,bz+Math.sin(a)*r*k];};
  const face=(pts,shade)=>{const n=pos.length/3;for(const p of pts){pos.push(...p);const v=Math.min(1.35,shade*(.62+.6*p[1]));col.push(v,v,v);}for(let i=2;i<pts.length;i++)idx.push(n,n+i,n+i-1);};
  for(let r=0;r+1<rows.length;r++)for(let i=0;i<sides;i++)face([at(r,i),at(r,i+1),at(r+1,i+1),at(r+1,i)],.72+.42*(.5+.5*Math.sin(i/sides*Math.PI*2+.6)));
  if(ice)for(const [a,l,w]of[[.4,.52,.17],[2.5,.4,.15],[4.4,.6,.16]]){const x=Math.cos(a)*.34,z=Math.sin(a)*.34;for(let i=0;i<4;i++){const q=j=>[x+Math.cos(j*Math.PI/2)*w,0,z+Math.sin(j*Math.PI/2)*w];face([q(i),q(i+1),[x*1.75,l,z*1.75]],.7+.2*(i%3));}}
  else for(let i=1;i<7;i++){const [bx,bz]=bend(i/8),a=i*2.4,r=rows[i][1],o=[Math.cos(a),Math.sin(a)];face([[bx+o[0]*r*.8-o[1]*.05,i/8-.03,bz+o[1]*r*.8+o[0]*.05],[bx+o[0]*r*.8+o[1]*.05,i/8-.03,bz+o[1]*r*.8-o[0]*.05],[bx+o[0]*(r+.2),i/8+.07,bz+o[1]*(r+.2)]],1.1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);return g;
}
let motion;export const reducedMotion=()=>(motion??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'))?.matches??false;
export class Effects{
  constructor({scene,camera,layer,vignette,banner}){
    Object.assign(this,{scene,camera,layer,vignette,banner});this.labels=[];this.pieces=[];this.time=0;this.bannerQueue=[];this.bannerUntil=0;
    const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=0;
    this.arrays={};for(const [name,n]of[['iPos',3],['iVel',3],['iForm',4],['iTint',4]]){const at=new T.InstancedBufferAttribute(new Float32Array(MAX_BITS*n),n);at.setUsage(T.DynamicDrawUsage);g.setAttribute(name,at);this.arrays[name]=at;}
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader:BIT_VERT,fragmentShader:BIT_FRAG,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquation:T.AddEquation}));this.mesh.frustumCulled=false;this.mesh.renderOrder=60;scene.add(this.mesh);
    this.spikes=[];this.spikeMeshes={};for(const form of['ice','vine']){const m=this.spikeMeshes[form]=new T.InstancedMesh(spikeShape(form),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}),MAX_SPIKES);m.frustumCulled=false;m.count=0;scene.add(m);}
    this.fires=[];this.sun=new T.Color(1,1,1);this.kick=[0,0];this.roll=[0,0];this.dummy=new T.Object3D();this.color=new T.Color();this.point=new T.Vector3();
  }
  // 한 알. kind는 KINDS의 이름이다.
  bit(kind,x,y,z,{vx=0,vy=0,vz=0,size=.3,life=.5,color=0xffffff,turn=Math.random()*6.28,alpha=1,delay=0,grow,floor=null}={}){
    const k=KINDS[kind];if(this.pieces.length>=MAX_BITS)this.pieces.shift();const c=this.color.setHex(color);
    this.pieces.push({k,x,y,z,vx,vy,vz,size,life,age:-delay,r:c.r,g:c.g,b:c.b,turn,spin:(k.spin??0)*(Math.random()-.5)*2,alpha,grow:grow??k.grow,floor,seed:Math.random()*.98+.01});
  }
  // 사방으로 흩는다. kind를 안 주면 연기다. streak를 주면 불티가 된다.
  burst(x,y,z,{count=10,color=0xffffff,speed=2.4,size=.09,life=.5,up=2.2,dir=null,streak=0,kind=streak?'spark':'smoke',alpha=1,delay=0,spread=0,floor=null}={}){
    if(reducedMotion())count=Math.ceil(count/3);
    for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=speed*(.4+Math.random()*.6),q=spread*Math.sqrt(Math.random());this.bit(kind,x+Math.cos(a)*q,y,z+Math.sin(a)*q,{vx:Math.cos(a)*s+(dir?.x??0)*speed,vy:up*(.4+Math.random()*.8),vz:Math.sin(a)*s+(dir?.z??0)*speed,size:size*(.6+Math.random()*.8),life:life*(.7+Math.random()*.5),color:Array.isArray(color)?color[i%color.length]:color,alpha,delay,floor});}
  }
  // 때린 순간: 베인 자국, 십자로 터지는 빛, 날아가는 불티. 처치하면 몸이 연기와 빛 알갱이로 흩어진다. power는 무기의 무게(0.8~1.8)다.
  impact(x,y,z,{power=1,kill=false,heavy=false,dir=null,main=true,weapon=''}={}){
    // 코앞에서 때려도 빛이 몬스터를 가리지 않게 가까울수록 작게 그린다.
    const far=Math.max(.35,Math.min(1.3,this.camera.position.distanceTo(this.point.set(x,y,z))/3.2)),big=(kill?1.15:heavy?1.05:.72)*Math.sqrt(power)*far,tint=kill?0xff5a8a:heavy?0xffb020:0x7fdcff,calm=reducedMotion();
    this.bit('star',x,y,z,{size:big*1.25,life:kill||heavy?.3:.2,color:tint,turn:Math.random()*.8-.4,alpha:.9});
    if(weapon!=='hammer'){this.side=-(this.side??1);const lean=weapon==='axe'?1.2:weapon==='spear'?.1:.55;this.bit('slash',x,y,z,{size:big*1.45,life:.24,color:tint,turn:(this.side>0?lean:Math.PI-lean)+(Math.random()-.5)*.4,alpha:.95});if(kill&&!calm)this.bit('slash',x,y,z,{size:big*1.6,life:.28,color:0xffd27a,turn:(this.side>0?Math.PI-lean:lean),delay:.05});}
    if(weapon==='hammer'||heavy){this.bit('ring',x,y,z,{size:big*1.7,life:.34,color:tint,alpha:.8});this.burst(x,y-.5,z,{count:5,color:[0xb9b3a6,0x8f8a80],speed:2.6,size:.32,life:.6,up:.8,alpha:.7});}
    this.burst(x,y,z,{count:Math.round((kill?22:heavy?18:10)*power),color:kill?[0xff7aa0,0xffc36a,0xffffff]:[0xffc04a,0xffe9a8,0x9fe4ff],speed:(kill?6.4:5)*power,size:.035,life:.38,up:3,dir,kind:'spark'});
    if(kill){this.burst(x,y-.1,z,{count:9,color:[0x5b5470,0x7a7390,0x453f58],speed:1.7,size:.5,life:.85,up:1.5,alpha:.85});this.burst(x,y,z,{count:16,color:[0xff6a94,0xffb45a,0x7fdcff],speed:2,size:.085,life:1.15,up:2.6,kind:'ember'});this.bit('ground',x,y-.9,z,{size:big*2,life:.45,color:tint,alpha:.7});}
    if(main&&!calm){const w=Math.min(2,(kill?1.5:heavy?1.7:.8)*power);this.kick[1]+=.62*w;this.roll[1]+=(this.lean=-(this.lean??1))*.26*w;}
  }
  // 차가 터지는 순간. 불덩이, 검은 연기, 불티, 깨진 유리와 껍데기, 땅을 훑는 바람. 그 뒤 얼마 동안 불이 남는다.
  explode(x,y,z,{shell=[0xffffff],floor=y-1,size=1,burn=6}={}){
    const calm=reducedMotion(),n=k=>Math.ceil(k*(calm?.4:1));
    this.bit('star',x,y+.2,z,{size:4.2*size,life:.26,color:0xffb84a,turn:.2});this.bit('ground',x,floor+.08,z,{size:6.5*size,life:.6,color:0xffd9a0,turn:0});this.bit('ring',x,y+.3,z,{size:3.2*size,life:.4,color:0xffa04a,alpha:.7});
    for(let i=0;i<n(16);i++){const a=Math.random()*6.28,q=Math.random()*1.1*size;this.bit('flame',x+Math.cos(a)*q,y+Math.random()*.9,z+Math.sin(a)*q,{vx:Math.cos(a)*2.6,vy:1+Math.random()*2.6,vz:Math.sin(a)*2.6,size:(1+Math.random()*.9)*size,life:.5+Math.random()*.45,color:i%3?0xff7a1a:0xffa62e,turn:(Math.random()-.5)*.9,delay:Math.random()*.1});}
    for(let i=0;i<n(18);i++){const a=Math.random()*6.28,q=Math.random()*size;this.bit('smoke',x+Math.cos(a)*q,y+.3,z+Math.sin(a)*q,{vx:Math.cos(a)*2.2,vy:1.6+Math.random()*2.6,vz:Math.sin(a)*2.2,size:(.7+Math.random()*.6)*size,life:1.3+Math.random()*1.1,color:[0x2c2a30,0x46424a,0x5e5860][i%3],delay:.2+Math.random()*.3,alpha:.92});}
    for(let i=0;i<n(12);i++){const a=i/12*6.28;this.bit('smoke',x+Math.cos(a)*.6,floor+.25,z+Math.sin(a)*.6,{vx:Math.cos(a)*7,vy:.2,vz:Math.sin(a)*7,size:.55*size,life:.8,color:0xa39c90,alpha:.55});}
    this.burst(x,y+.2,z,{count:42,color:[0xffc04a,0xfff0b8,0xff7a2a],speed:9,size:.05,life:.85,up:6,kind:'spark'});this.burst(x,y+.2,z,{count:20,color:shell,speed:5.5,size:.2,life:1.7,up:6,kind:'shard',floor});this.burst(x,y+.4,z,{count:16,color:[0xbfeaff,0xe8f8ff],speed:6,size:.09,life:1.2,up:5,kind:'shard',floor});
    if(burn)this.fires.push({at:()=>[x,floor,z],until:this.time+burn,next:0,size});
  }
  // 불이 붙은 자리. at()이 돌려주는 곳에서 불과 연기가 오른다. 다른 물건을 따라다닐 수 있다.
  fire(at,seconds,size=1){this.fires.push({at,until:this.time+seconds,next:0,size});return this.fires.at(-1);}
  // 달리는 탈것: 미끄러지면 타이어 연기, 부스터를 켜면 배기 불꽃. slide와 boost는 0~1이다.
  drive(dt,{x,y,z,heading,speed,slide=0,boost=0,tail=1,ground=true}){
    if(reducedMotion())return;this.puff=(this.puff??0)+dt*(slide>.15&&ground?26*slide:0);this.jet=(this.jet??0)+dt*(boost>.2?34*boost:0);const f=[-Math.sin(heading),-Math.cos(heading)],bx=x-f[0]*tail,bz=z-f[1]*tail;
    for(;this.puff>=1;this.puff--)this.bit('smoke',bx+(Math.random()-.5)*.5,y+.16,bz+(Math.random()-.5)*.5,{vx:-f[0]*1.2+f[0]*speed*.25,vy:.5,vz:-f[1]*1.2+f[1]*speed*.25,size:.26+Math.random()*.16,life:.75,color:0xc9c6c4,alpha:.42});
    for(;this.jet>=1;this.jet--)this.bit(Math.random()<.4?'spark':'flame',bx+(Math.random()-.5)*.12,y+.5,bz+(Math.random()-.5)*.12,{vx:f[0]*(speed*.7),vy:.4,vz:f[1]*(speed*.7),size:.17,life:.16,color:0x59b8ff,turn:0,alpha:.85});
  }
  // 바닥에서 솟았다가 가라앉는 것. form은 'ice'(얼음 결정)나 'vine'(덩굴, 문어 팔)이다.
  spike(x,y,z,{color=0xffffff,height=1.6,width=.5,delay=0,life=.8,form='ice'}={}){if(this.spikes.length<MAX_SPIKES)this.spikes.push({x,y,z,color,form,height:height*(.7+Math.random()*.6),width:width*(form==='ice'?1.15:1.5),age:-delay,life,turn:Math.random()*6.28,lean:(Math.random()-.5)*.35});}
  label(text,x,y,z,kind='damage',life=.8){
    if(this.labels.length>=MAX_LABELS)this.drop(this.labels[0]);
    const el=document.createElement('span');el.className='float float-'+kind;el.textContent=text;this.layer.append(el);
    this.labels.push({el,x:x+(Math.random()-.5)*.3,y,z,age:0,life});
  }
  drop(l){l.el.remove();this.labels.splice(this.labels.indexOf(l),1);}
  // 화면 흔들림. 움직임을 줄이는 설정이면 하지 않는다.
  shake(power){if(!reducedMotion())this.jolt=Math.max(this.jolt??0,power);}
  // 한 번 튕기고 제자리로 돌아오는 용수철(임계 감쇠). 프레임마다 무작위로 떨지 않아서 화면이 끊겨 보이지 않는다.
  spring(s,dt,w=20){const [x,v]=s,e=Math.exp(-w*dt),j=v+w*x;s[0]=(x+j*dt)*e;s[1]=(v-w*j*dt)*e;return s[0];}
  applyShake(camera,dt){
    camera.rotation.x+=this.spring(this.kick,dt);camera.rotation.z+=this.spring(this.roll,dt);
    if(!(this.jolt>.004))return;const t=this.time;camera.position.y+=Math.sin(t*41)*this.jolt*.09;camera.rotation.z+=Math.sin(t*33)*this.jolt*.012;this.jolt*=Math.exp(-dt*6);
  }
  hurt(){const el=this.vignette;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');}
  announce(title,detail='',kind='level',seconds=2.6){this.bannerQueue.push({title,detail,kind,seconds});if(this.bannerQueue.length>4)this.bannerQueue.shift();}
  // 장소가 바뀌면 앞 장소에서 쌓인 알림을 버린다. 늦게 떠서 지금 있는 곳과 어긋나지 않게 한다.
  dropBanners(){this.bannerQueue=[];this.bannerUntil=0;this.banner.hidden=true;}
  clear(){for(const l of [...this.labels])this.drop(l);this.pieces=[];this.fires=[];this.mesh.geometry.instanceCount=0;this.spikes=[];for(const m of Object.values(this.spikeMeshes))m.count=0;this.dropBanners();}
  update(dt,width,height){
    this.time+=dt;
    if(this.time>=this.bannerUntil){const next=this.bannerQueue.shift();if(next){const [title,detail]=this.banner.children;title.textContent=next.title;detail.textContent=next.detail;detail.hidden=!next.detail;this.banner.dataset.kind=next.kind;this.banner.hidden=true;void this.banner.offsetWidth;this.banner.hidden=false;this.bannerUntil=this.time+next.seconds;}else if(!this.banner.hidden)this.banner.hidden=true;}
    for(const l of [...this.labels]){l.age+=dt;if(l.age>=l.life){this.drop(l);continue;}const k=l.age/l.life,p=this.point.set(l.x,l.y+k*.7,l.z).project(this.camera),shown=p.z<1&&Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1;
      l.el.style.opacity=shown?String(Math.min(1,(1-k)*2.2)):'0';if(shown)l.el.style.transform=`translate(-50%,-50%) translate(${((p.x+1)/2*width).toFixed(1)}px,${((1-p.y)/2*height).toFixed(1)}px)`;}
    this.fires=this.fires.filter(f=>f.until>this.time);
    for(const f of this.fires){if((f.next-=dt)>0)continue;f.next=reducedMotion()?.2:.055;const [x,y,z]=f.at(),left=Math.min(1,(f.until-this.time)/2),q=()=>(Math.random()-.5)*1.3*f.size;
      this.bit('flame',x+q(),y+.35*f.size,z+q(),{vy:1+Math.random(),size:(.5+Math.random()*.4)*f.size*(.4+.6*left),life:.42+Math.random()*.25,color:Math.random()<.6?0xff7a1a:0xffa62e,turn:(Math.random()-.5)*.35});
      if(Math.random()<.5)this.bit('smoke',x+q()*.6,y+.9*f.size,z+q()*.6,{vx:.35,vy:1.7+Math.random(),size:.42*f.size,life:1.7,color:Math.random()<.5?0x2f2d33:0x4a464e,alpha:.62*left});if(Math.random()<.3)this.bit('ember',x+q(),y+.5,z+q(),{vx:q(),vy:1.6+Math.random()*1.4,vz:q(),size:.06,life:1.1,color:0xffa040});}
    let n=0;const {iPos,iVel,iForm,iTint}=this.arrays,sun=this.sun;this.pieces=this.pieces.filter(p=>(p.age+=dt)<p.life);
    for(const p of this.pieces){if(p.age<0)continue;const k=p.k,t=p.age/p.life,slow=Math.exp(-k.drag*dt);p.vx*=slow;p.vz*=slow;p.vy=p.vy*(k.g>0?Math.exp(-k.drag*.3*dt):slow)-k.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.turn+=p.spin*dt;
      if(k.bounce&&p.floor!==null&&p.y<p.floor+.05&&p.vy<0){p.y=p.floor+.05;p.vy*=-.42;p.vx*=.6;p.vz*=.6;p.spin*=.5;}
      const lit=k.sun?sun:null,size=p.size*(1+(p.grow-1)*(k.id===0?1-(1-t)**2:t));iPos.setXYZ(n,p.x,p.y,p.z);iVel.setXYZ(n,p.vx,p.vy,p.vz);iForm.setXYZW(n,size,p.turn,t,k.id+p.seed);iTint.setXYZW(n,p.r*(lit?lit.r:1),p.g*(lit?lit.g:1),p.b*(lit?lit.b:1),p.alpha);n++;}
    this.mesh.geometry.instanceCount=n;this.mesh.visible=n>0;if(n)for(const at of Object.values(this.arrays)){at.clearUpdateRanges();at.addUpdateRange(0,n*at.itemSize);at.needsUpdate=true;}
    const count={ice:0,vine:0};this.spikes=this.spikes.filter(p=>(p.age+=dt)<p.life);
    for(const p of this.spikes){if(p.age<0)continue;if(!p.out){p.out=true;if(Math.random()<.5)this.burst(p.x,p.y+.1,p.z,p.form==='ice'?{count:2,color:[0xd8f0ff,0x9fd8ff],speed:1.6,size:.07,life:.6,up:2.6,kind:'shard',floor:p.y}:{count:1,color:0x8a8172,speed:.9,size:.24,life:.55,up:.8,alpha:.6});}
      const k=p.age/p.life,rise=k<.15?1-(1-k/.15)**3:k>.6?1-(k-.6)/.4:1,mesh=this.spikeMeshes[p.form];this.dummy.position.set(p.x,p.y-.05,p.z);this.dummy.rotation.set(p.lean,p.turn,p.lean);this.dummy.scale.set(p.width,p.height*Math.max(.01,rise),p.width);this.dummy.updateMatrix();mesh.setMatrixAt(count[p.form],this.dummy.matrix);mesh.setColorAt(count[p.form]++,this.color.setHex(p.color));}
    for(const form in count)this.commit(this.spikeMeshes[form],count[form]);
  }
  commit(mesh,n){mesh.count=n;if(!n)return;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
}
