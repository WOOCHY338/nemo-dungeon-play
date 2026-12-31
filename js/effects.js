// effects.js — 때리고 맞고 자라는 순간의 표시: 피해 숫자, 획득 글, 조각, 가장자리 붉은 빛, 알림 배너.
import * as T from '../lib/three.module.js';
import { shape } from './cyber.js';
const MAX_PIECES=240,MAX_LABELS=24,MAX_SPIKES=160;
let motion;export const reducedMotion=()=>(motion??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'))?.matches??false;
export class Effects{
  constructor({scene,camera,layer,vignette,banner}){
    Object.assign(this,{scene,camera,layer,vignette,banner});this.labels=[];this.pieces=[];this.time=0;this.bannerQueue=[];this.bannerUntil=0;
    this.mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({toneMapped:false}),MAX_PIECES);this.mesh.frustumCulled=false;this.mesh.count=0;scene.add(this.mesh);
    this.spikes=[];this.spikeMesh=new T.InstancedMesh(new T.ConeGeometry(.5,1,4),new T.MeshBasicMaterial({toneMapped:false}),MAX_SPIKES);this.spikeMesh.geometry.translate(0,.5,0);this.spikeMesh.frustumCulled=false;this.spikeMesh.count=0;scene.add(this.spikeMesh);
    // 맞은 자리의 부드러운 빛과 퍼지는 얇은 고리. 눈이 부시지 않게 가장자리로 갈수록 옅어지고 반투명하다.
    const n=64,data=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){const r=Math.min(1,Math.hypot((i%n-31.5)/31.5,((i/n|0)-31.5)/31.5));data.set([255,255,255,255*(1-r)**2.2|0],i*4);}
    const soft=new T.DataTexture(data,n,n);soft.magFilter=soft.minFilter=T.LinearFilter;soft.needsUpdate=true;
    const flat=(geometry,map=null)=>new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,opacity:0,depthTest:false,depthWrite:false,toneMapped:false,fog:false,side:T.DoubleSide})),plane=new T.PlaneGeometry(2,2),ring=new T.RingGeometry(.93,1,40);
    this.flashes=Array.from({length:6},(_,i)=>{const root=new T.Group(),light=flat(plane,soft),halo=flat(ring);[light,halo].forEach((m,j)=>{m.renderOrder=60+i*2+j;root.add(m);});root.visible=false;scene.add(root);return {root,light,halo,age:9,life:1,size:1};});this.nextFlash=0;
    this.cogs=[];this.cogMesh=new T.InstancedMesh(shape('chip',p=>p.box(0,0,0,1.5,.28,1.1,0x2a2f46).box(0,.17,0,.8,.08,.6,0x26c4e0).box(0,-.17,0,.8,.08,.6,0xd83a8a)),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),40);this.cogMesh.frustumCulled=false;this.cogMesh.count=0;scene.add(this.cogMesh);this.kick=[0,0];this.roll=[0,0];
    this.dummy=new T.Object3D();this.color=new T.Color();this.point=new T.Vector3();
  }
  burst(x,y,z,{count=10,color=0xffffff,speed=2.4,size=.09,life=.5,up=2.2,dir=null,streak=0}={}){
    if(reducedMotion())count=Math.ceil(count/3);
    for(let i=0;i<count&&this.pieces.length<MAX_PIECES;i++){const a=Math.random()*Math.PI*2,s=speed*(.4+Math.random()*.6);this.pieces.push({x,y,z,vx:Math.cos(a)*s+(dir?.x??0)*speed,vy:up*(.4+Math.random()*.8),vz:Math.sin(a)*s+(dir?.z??0)*speed,streak,size:size*(.6+Math.random()*.8),life,age:0,color:Array.isArray(color)?color[i%color.length]:color});}
  }
  // 때린 순간: 둥근 빛, 짧은 불꽃 줄기, 날아가는 칩, 화면 반동. power는 무기의 무게(0.8~1.8)다.
  impact(x,y,z,{power=1,kill=false,heavy=false,dir=null,main=true}={}){
    const f=this.flashes[this.nextFlash++%this.flashes.length];// 코앞에서 때려도 빛이 몬스터를 가리지 않게 가까울수록 작게 그린다.
    const far=Math.max(.3,Math.min(1.3,this.camera.position.distanceTo(this.point.set(x,y,z))/3.2));Object.assign(f,{age:0,life:kill||heavy?.34:.24,size:(kill?.85:heavy?.75:.5)*Math.sqrt(power)*far});f.root.position.set(x,y,z);const tint=kill?0xff8cc4:heavy?0xffe08a:0x8fe6ff;f.light.material.color.setHex(tint);f.halo.material.color.setHex(tint);
    this.burst(x,y,z,{count:Math.round((kill?10:heavy?8:5)*power),color:kill?[0xe98abf,0x86cfe6]:[0x86cfe6,0xb8dce8],speed:(kill?6:4.4)*power,size:.04,life:.34,up:2.6,dir,streak:4});
    this.burst(x,y,z,{count:kill?14:3,color:[0x3c4668,0x6f7fa8,0x2a5a78],speed:kill?4:2.6,size:kill?.15:.09,life:kill?.85:.5,up:kill?4.2:2.6,dir});
    for(let i=0,n=reducedMotion()?1:kill?5:1;i<n&&this.cogs.length<40;i++){const a=Math.random()*7,s=1.4+Math.random()*2.6;this.cogs.push({x,y,z,vx:Math.cos(a)*s*.7+(dir?.x??0)*3.4,vy:3+Math.random()*3,vz:Math.sin(a)*s*.7+(dir?.z??0)*3.4,size:.09+Math.random()*.1,age:0,life:.9+Math.random()*.4,floor:y-1.2});}
    if(main&&!reducedMotion()){const w=Math.min(2,(kill?1.5:heavy?1.7:.8)*power);this.kick[1]+=.62*w;this.roll[1]+=(this.side=-(this.side??1))*.26*w;}
  }
  // 바닥에서 솟았다가 가라앉는 뾰족한 기둥(덩굴, 얼음)
  spike(x,y,z,{color=0xffffff,height=1.6,width=.5,delay=0,life=.8}={}){if(this.spikes.length<MAX_SPIKES)this.spikes.push({x,y,z,color,height:height*(.7+Math.random()*.6),width,age:-delay,life,turn:Math.random()*3,lean:(Math.random()-.5)*.35});}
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
  clear(){for(const l of [...this.labels])this.drop(l);for(const f of this.flashes){f.age=9;f.root.visible=false;}this.cogs=[];this.cogMesh.count=0;this.pieces=[];this.mesh.count=0;this.spikes=[];this.spikeMesh.count=0;this.dropBanners();}
  update(dt,width,height){
    this.time+=dt;
    if(this.time>=this.bannerUntil){const next=this.bannerQueue.shift();if(next){const [title,detail]=this.banner.children;title.textContent=next.title;detail.textContent=next.detail;detail.hidden=!next.detail;this.banner.dataset.kind=next.kind;this.banner.hidden=true;void this.banner.offsetWidth;this.banner.hidden=false;this.bannerUntil=this.time+next.seconds;}else if(!this.banner.hidden)this.banner.hidden=true;}
    for(const l of [...this.labels]){l.age+=dt;if(l.age>=l.life){this.drop(l);continue;}const k=l.age/l.life,p=this.point.set(l.x,l.y+k*.7,l.z).project(this.camera),shown=p.z<1&&Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1;
      l.el.style.opacity=shown?String(Math.min(1,(1-k)*2.2)):'0';if(shown)l.el.style.transform=`translate(-50%,-50%) translate(${((p.x+1)/2*width).toFixed(1)}px,${((1-p.y)/2*height).toFixed(1)}px)`;}
    let n=0;this.pieces=this.pieces.filter(p=>(p.age+=dt)<p.life);
    for(const p of this.pieces){p.vy-=9*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;this.dummy.position.set(p.x,p.y,p.z);const s=p.size*(1-p.age/p.life*.7);if(p.streak){this.dummy.lookAt(p.x+p.vx,p.y+p.vy,p.z+p.vz);this.dummy.scale.set(s,s,s*p.streak);}else{this.dummy.rotation.set(p.age*5,p.age*7,0);this.dummy.scale.setScalar(s);}this.dummy.updateMatrix();this.mesh.setMatrixAt(n,this.dummy.matrix);this.mesh.setColorAt(n,this.color.setHex(p.color));n++;}
    this.commit(this.mesh,n);
    for(const f of this.flashes){f.age+=dt;const k=f.age/f.life;f.root.visible=k<1;if(k>=1)continue;const out=1-(1-k)**3,fade=(1-k)**1.6;f.root.quaternion.copy(this.camera.quaternion);f.root.scale.setScalar(f.size);f.light.scale.setScalar(.8+.5*out);f.light.material.opacity=.5*fade;f.halo.scale.setScalar(.35+.95*out);f.halo.material.opacity=.4*fade;}
    n=0;this.cogs=this.cogs.filter(p=>(p.age+=dt)<p.life);
    for(const p of this.cogs){p.vy-=14*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<p.floor&&p.vy<0){p.y=p.floor;p.vy*=-.45;p.vx*=.6;p.vz*=.6;}this.dummy.position.set(p.x,p.y,p.z);this.dummy.rotation.set(p.age*9,p.age*6,p.age*4);const close=this.camera.position.distanceToSquared(this.dummy.position)<1.2;this.dummy.scale.setScalar(close?.0001:p.size*Math.min(1,(p.life-p.age)*5));this.dummy.updateMatrix();this.cogMesh.setMatrixAt(n++,this.dummy.matrix);}
    this.commit(this.cogMesh,n);
    n=0;this.spikes=this.spikes.filter(p=>(p.age+=dt)<p.life);
    for(const p of this.spikes){if(p.age<0)continue;const k=p.age/p.life,rise=k<.15?k/.15:k>.6?1-(k-.6)/.4:1;this.dummy.position.set(p.x,p.y-.05,p.z);this.dummy.rotation.set(p.lean,p.turn,p.lean);this.dummy.scale.set(p.width,p.height*Math.max(.01,rise),p.width);this.dummy.updateMatrix();this.spikeMesh.setMatrixAt(n,this.dummy.matrix);this.spikeMesh.setColorAt(n,this.color.setHex(p.color));n++;}
    this.commit(this.spikeMesh,n);
  }
  commit(mesh,n){mesh.count=n;if(!n)return;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
}
