// hero-view.js — 3인칭에서 보이는 내 몸. 서기·걷기·달리기·전력 질주를 빠르기에 맞춰 섞고, 그 위에 공격·구르기·착지·수영을 얹는다.
// 몸은 도는 쪽으로 기울고 고개는 보는 쪽을 돌아본다. 싸우지 않을 때는 무기를 등에 멘다.
import * as T from '../lib/three.module.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=(dt,k)=>1-Math.exp(-dt*k),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),soft=k=>k*k*(3-2*k);
const LOWER=/^(root|leg_|shin_|foot_|toe_)/,GAIT=[[0,'idle'],[1.5,'walk'],[4.7,'run'],[7.6,'sprint']],STRIDES={walk:1.226,run:2.784,sprint:3.1};
// 동작을 뼈마다 직접 읽는다. 여러 동작을 섞어야 해서 three.js의 재생기를 쓰지 않는다.
class Poses{
  constructor(people){this.count=people.bones.length;this.clips=new Map(people.clips.map(c=>[c.name,{n:c.tracks[0].times.length,length:c.duration,q:c.tracks.slice(0,this.count).map(t=>t.values),p:c.tracks[this.count].values}]));
    // 걷기와 달리기의 발 차례를 맞춘다: 두 다리가 벌어진 정도의 첫 물결이 시작하는 자리
    const L=people.bones.indexOf('leg_L'),R=people.bones.indexOf('leg_R');this.shift={};for(const n in STRIDES){const c=this.clips.get(n);let a=0,b=0;for(let i=0;i<c.n-1;i++){const d=c.q[L][i*4]-c.q[R][i*4],w=i/(c.n-1)*Math.PI*2;a+=d*Math.cos(w);b+=d*Math.sin(w);}this.shift[n]=Math.atan2(b,a)/(Math.PI*2);}}
  make(){return {q:new Float32Array(this.count*4),p:new Float32Array(3)};}
  read(name,t,out){const c=this.clips.get(name),f=clamp(t)*(c.n-1),i=Math.min(c.n-2,Math.floor(f)),k=f-i;for(let b=0;b<this.count;b++){const v=c.q[b],o=b*4,a=i*4;let dot=0;for(let j=0;j<4;j++)dot+=v[a+j]*v[a+4+j];const s=dot<0?-1:1;for(let j=0;j<4;j++)out.q[o+j]=v[a+j]*(1-k)+v[a+4+j]*s*k;}for(let j=0;j<3;j++)out.p[j]=c.p[i*3+j]*(1-k)+c.p[i*3+3+j]*k;return out;}
  // a를 b 쪽으로 w만큼 옮긴다. mask(뼈 번호)가 있으면 뼈마다 다르게 옮긴다.
  blend(a,b,w,mask=null){if(w<=0)return a;for(let n=0;n<this.count;n++){const k=mask?w*mask[n]:w;if(k<=0)continue;const o=n*4;let dot=0,l=0;for(let j=0;j<4;j++)dot+=a.q[o+j]*b.q[o+j];const s=dot<0?-1:1;for(let j=0;j<4;j++){const v=a.q[o+j]=a.q[o+j]*(1-k)+b.q[o+j]*s*k;l+=v*v;}l=1/Math.sqrt(l||1);for(let j=0;j<4;j++)a.q[o+j]*=l;}const k=mask?w*mask[0]:w;for(let j=0;j<3;j++)a.p[j]+=(b.p[j]-a.p[j])*k;return a;}
  copy(a,b){a.q.set(b.q);a.p.set(b.p);return a;}
}
// 공격 모양: [동작, 시작, 끝, 걸리는 시간]. 두 번째는 되받아 베고, 세 번째는 몸을 던져 내려친다.
const BLOWS={sword:[['attack',.16,.62,.46],['attack',.54,.2,.42],['attack',.12,.66,.52]],axe:[['attack',.12,.64,.6],['attack',.56,.17,.56],['attack',.1,.66,.66]],hammer:[['attack',.08,.66,.78],['attack',.08,.66,.78],['attack',.08,.66,.82]],spear:[['attack-thrust',.14,.72,.44],['attack-thrust',.2,.72,.4],['attack-thrust',.1,.76,.52]]};
const UPY=new T.Vector3(0,1,0),AX=new T.Vector3(1,0,0),_q=new T.Quaternion(),_r=new T.Quaternion();
function softDisc(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,3,32,32,32);r.addColorStop(0,'rgba(0,0,0,.62)');r.addColorStop(.45,'rgba(0,0,0,.34)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);}
export class HeroView{
  constructor({scene,library,world}){
    Object.assign(this,{scene,library,world});this.root=new T.Group();this.root.name='hero';this.root.visible=false;this.tilt=new T.Group();this.root.add(this.tilt);scene.add(this.root);this.actor=null;this.time=0;
    this.blob=new T.Mesh(new T.PlaneGeometry(1.15,1.15).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:softDisc(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false}));this.blob.renderOrder=1;this.blob.visible=false;scene.add(this.blob);
    this.speed=0;this.phase=0;this.yaw=0;this.leanX=this.leanZ=0;this.blow=null;this.blowAt=-9;this.hitAt=-9;this.landAt=-9;this.rollAt=-9;this.deadAt=null;this.fall=0;this.ground=true;this.air=0;this.state='';this.fade=0;this.armedAt=-99;this.head={x:0,y:0};this.key='';this.rig=null;this.swim=0;this.wind=0;
  }
  get meshes(){return this.root.visible&&this.actor?[this.actor.outfit.solid]:[];}
  make(){
    const a=this.actor=this.library.actor('player');a.mixer.stopAllAction();a.root.rotation.y=Math.PI;this.tilt.add(a.root);this.bones=a.outfit.bones;const P=this.poses=new Poses(this.library.people);this.out=P.make();this.tmp=P.make();this.old=P.make();this.last=P.make();P.read('idle',0,this.out);
    const names=this.library.people.bones;this.upper=names.map(n=>LOWER.test(n)?0:n==='torso'?.7:1);this.all=names.map(()=>1);this.index=Object.fromEntries(names.map((n,i)=>[n,i]));
  }
  // 옷, 장비, 무기. 무기는 손에 쥐거나 등에 멘다.
  dress(p,armed){
    const key=JSON.stringify([p.weapon,p.gear,p.appearance]);if(key!==this.key){this.key=key;this.held?.removeFromParent();this.held=null;this.library.applyAppearance(this.actor,p.appearance,p.gear);this.weapon=this.library.weapons.make(p.weapon,p.gear[p.weapon]||0);this.place='';}
    const place=armed?'hand':'back';if(place===this.place)return;this.place=place;this.pin?.removeFromParent();this.pin=null;const w=this.held=this.weapon;w.removeFromParent();
    if(armed)this.actor.outfit.hold(w);else{const long=p.weapon==='spear';w.scale.setScalar(.86);w.position.set(long?-.02:-.13,long?1.2:1.46,-.2);w.rotation.set(0,Math.PI/2,0);const g=new T.Group();g.position.set(0,1.3,0);g.rotation.z=long?-.42:2.56;w.position.y=long?-.1:-.17;w.position.x=0;g.add(w);this.pin=this.actor.outfit.pin('chest',g);}
  }
  strike(weapon,step,heavy){const [clip,a,b,t]=(BLOWS[weapon]??BLOWS.sword)[heavy?2:step%3];this.blow={clip,a,b,t:t*(heavy?1.2:1),heavy,hop:step===2||heavy};this.blowAt=this.time;this.armedAt=this.time;}
  hurt(){this.hitAt=this.time;}
  hide(){if(this.root.visible){this.root.visible=this.blob.visible=false;}this.state='';}
  // s: {x,y,z,face,vx,vz,vy,ground,slip,hp,charge,water,yaw,pitch,fight,far,progress}. water는 수면의 높이(물 밖이면 null)
  update(dt,s){
    this.time+=dt;if(!this.library.people)return;if(!this.actor)this.make();const P=this.poses,now=this.time,fresh=!this.root.visible;this.root.visible=true;
    if(s.fight||s.charge>.05)this.armedAt=now;this.dress(s.progress,now-this.armedAt<7);
    // 몸의 방향, 빠르기, 기울기
    const real=Math.hypot(s.vx,s.vz),moving=s.slip&&real>1?Math.atan2(-s.vx,-s.vz):s.face;if(fresh){this.yaw=moving;this.speed=real;this.leanX=this.leanZ=0;this.fade=0;this.ground=true;this.swim=s.water===null?0:1;}
    const d=wrap(moving-this.yaw)*ease(dt,s.slip?40:s.fight?24:14);this.yaw=wrap(this.yaw+d);const was=this.speed;this.speed+=(real-this.speed)*ease(dt,real>this.speed?9:12);
    const spin=dt>0?d/dt:0,pull=dt>0?(this.speed-was)/dt:0;this.leanZ+=(clamp(spin*this.speed*.0085,-.24,.24)-this.leanZ)*ease(dt,8);this.leanX+=(clamp(-pull*.011,-.16,.14)-this.leanX)*ease(dt,7);
    // 발걸음: 빠르기 양옆의 두 동작을 섞고, 나아간 만큼 발을 옮긴다
    const v=this.speed;let i=1;while(i<GAIT.length-1&&v>GAIT[i][0])i++;const lo=GAIT[i-1],hi=GAIT[i],k=clamp((v-lo[0])/(hi[0]-lo[0])),len=n=>STRIDES[n]??STRIDES.walk;
    this.phase=(this.phase+v*dt/(len(lo[1])*(1-k)+len(hi[1])*k))%1;const foot=n=>n==='idle'?now/2.5%1:((this.phase+P.shift[n])%1+1)%1,out=this.out;
    P.read(lo[1],foot(lo[1]),out);if(k>0)P.blend(out,P.read(hi[1],foot(hi[1]),this.tmp),k);
    // 공중, 착지, 구르기, 수영, 쓰러짐
    const wet=s.water!==null&&(s.water-s.y>1.15||!s.ground);this.swim+=((wet?1:0)-this.swim)*ease(dt,7);this.air=s.ground||wet?0:this.air+dt;if(!s.ground)this.fall=Math.min(this.fall,s.vy);if(s.ground&&!this.ground){if(!wet&&this.fall<-9)this.landAt=now;this.fall=0;}this.ground=s.ground;if(s.slip&&!this.slip)this.rollAt=now;this.slip=s.slip;
    let state='move';const roll=(now-this.rollAt)/.62,land=(now-this.landAt)/.5;
    if(s.hp<=0){this.deadAt??=now;state='death';P.read('death',Math.min(1,(now-this.deadAt)/1.9),out);}
    else{this.deadAt=null;
      if(this.swim>.5){state='swim';if(real>.6)P.read('swim',(this.stroke=((this.stroke??0)+dt*(.45+real*.12))%1),out);else{P.read('fall',now/2.5%1,out);}}
      else if(roll>=0&&roll<1){state='roll';P.read('roll',.1+.72*roll,out);}
      else if(this.air>.07){state='air';if(s.vy>1)P.read('jump',.16+.34*clamp(1-s.vy/9.2),out);else P.read('fall',now/2.5%1,out);}
      else if(land<1&&v<2.5){state='land';P.blend(out,P.read('land',.12+.6*land,this.tmp),1-soft(clamp(land*1.6-.6)));}}
    if(state!==this.state){if(this.state){P.copy(this.old,this.last);this.fade=1;}this.state=state;}
    // 공격: 서 있으면 온몸으로, 달리면 윗몸으로만
    const calmLegs=1-clamp((v-1)/2),mask=this.mask??=new Float32Array(P.count);for(let n=0;n<P.count;n++)mask[n]=this.upper[n]+(1-this.upper[n])*calmLegs;let bite=0;
    const b=this.blow,t=b?(now-this.blowAt)/b.t:1;this.wind+=((s.charge>.08&&t>=1?1:0)-this.wind)*ease(dt,10);if(s.hp>0&&state!=='swim'){
      if(this.wind>.02)P.blend(out,P.read('attack',.15-.03*s.charge,this.tmp),this.wind,mask);
      if(b&&t<1){const go=1-(1-t)**2.4;bite=Math.min(1,t/.1)*(1-soft(clamp((t-.68)/.32)));P.blend(out,P.read(b.clip,b.a+(b.b-b.a)*go,this.tmp),bite,mask);}
      const h=(now-this.hitAt)/.34;if(h>=0&&h<1&&bite<.5)P.blend(out,P.read('hit',h,this.tmp),.8*Math.sin(Math.PI*Math.min(1,h*1.15+.1)),this.upper);}
    if(this.fade>0){this.fade=Math.max(0,this.fade-dt/(state==='roll'||state==='air'?.1:.2));P.blend(out,this.old,soft(this.fade));}P.copy(this.last,out);
    const B=this.bones,q=out.q;for(let n=0;n<P.count;n++){const o=n*4;B[n].quaternion.set(q[o],q[o+1],q[o+2],q[o+3]).normalize();}
    const flat=state==='roll'||state==='death'?.0:1;B[0].position.set(flat?out.p[0]*.6:out.p[0]*.3,out.p[1],flat?out.p[2]*.6:out.p[2]*.12);
    // 고개와 가슴이 보는 쪽을 돌아본다
    const off=wrap(s.yaw-this.yaw),see=state==='move'||state==='air'||state==='land',turn=see&&Math.abs(off)<2.5?clamp(off,-1.15,1.15)*(1-bite*.7):0,up=see?clamp(-s.pitch*.55,-.45,.4):0;this.head.y+=(turn-this.head.y)*ease(dt,6);this.head.x+=(up-this.head.x)*ease(dt,6);
    for(const [n,w]of[['chest',.22],['neck',.3],['head',.48]]){const o=B[this.index[n]].quaternion;o.premultiply(_q.setFromAxisAngle(UPY,this.head.y*w)).premultiply(_r.setFromAxisAngle(AX,this.head.x*w));}
    if(this.place==='hand')for(const n of['fingers_R','tips_R'])B[this.index[n]].quaternion.setFromAxisAngle(_v.set(0,0,1),1.15);
    // 헤엄칠 때는 물낯에 엎드리고, 멈추면 가슴까지 잠긴다
    this.prone=(this.prone??0)+((real>.6?1:0)-(this.prone??0))*ease(dt,5);const lift=this.swim*(s.water===null?0:Math.min(s.water-1.38+1.36*this.prone,s.y+1)-s.y);this.root.position.set(s.x,s.y+lift+(b?.hop&&t<1&&s.ground?Math.sin(Math.PI*t)*.1:0),s.z);this.root.rotation.y=this.yaw;this.tilt.rotation.set(state==='move'?this.leanX:0,0,state==='move'?this.leanZ:0);
    const light=this.world.matOpaque.color,lib=this.library;this.actor.outfit.from(s.far);this.actor.updateMaterial(light,now-this.hitAt<.09);lib.tint(lib.weapons.pair,light);lib.weapons.update(this.held,lib.high,now);
    const floor=s.ground?s.y:this.world.floorBelow(s.x,s.y+.3,s.z,8),gap=floor==null?9:s.y-floor;this.blob.visible=gap<4&&!wet&&s.hp>0;if(this.blob.visible){this.blob.position.set(s.x,floor+.03,s.z);this.blob.scale.setScalar(1+gap*.25);this.blob.material.opacity=1-gap/4;}
  }
}
const _v=new T.Vector3();
