// viewmodel.js — 1인칭에서 보이는 손과 팔. 무기를 쥔 주먹은 무기와 함께 움직이고, 팔뚝은 손목과 화면 밖 팔꿈치를 매번 잇는다.
// 옷 색·살빛·기계 팔·장갑은 주인공이 고른 모습(player-style.js)을 그대로 따른다.
// 좌표는 무기와 같다: 손잡이 +Y, 날 쪽(화면 앞) +X, 화면 오른쪽 +Z.
import * as T from '../lib/three.module.js';
import { WEAPON_SHADE, shaded } from './weapon-models.js';
import { OUTFITS } from './player-style.js';
import { HEADS } from './toon-heads.js';
import { reducedMotion } from './effects.js';
const UP=new T.Vector3(0,1,0),STEEL=0x9fb2cf,DARK=0x232839,GLOVE=0x3a3f55;
const shade=(hex,k)=>{const c=new T.Color(hex);return c.multiplyScalar(k).getHex();};

// 두 점을 잇는 둥근 마디
function bone(b,from,to,r,color){const a=new T.Vector3(...from),d=new T.Vector3(...to).sub(a),l=d.length();b.geo(new T.CapsuleGeometry(r,l,4,10),color,new T.Matrix4().compose(a.addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(UP,d.normalize()),new T.Vector3(1,1,1)));}
function ball(b,x,y,z,w,h,d,color,rx=0,ry=0,rz=0){b.geo(new T.SphereGeometry(1,14,10),color,new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(w,h,d)));}
// 손잡이를 감아쥔 주먹. thick은 손잡이 굵기의 반이다.
function fist(b,g,{skin,metal,glove,light},thick){
  const t=thick+.021,tone=metal?STEEL:glove?GLOVE:skin,tip=glove?skin:tone,joint=metal?DARK:shade(tone,.93);
  ball(b,-.026,-.032,t+.022,.072,.088,.036,tone,0,.32,0);ball(b,-.05,-.05,t+.006,.05,.07,.04,tone,0,.5,0);
  for(let i=0;i<4;i++){
    const y=.034-i*.041,long=[.95,1.06,1,.84][i],r=[.0205,.0215,.0205,.018][i],a=[.03,y,t+.024],k=[t*.7+.034*long,y-.002,t*.45],m=[t*.75+.026*long,y-.004,-t*.55],e=[-.004,y-.005,-t-.006];
    bone(b,a,k,r*1.08,tone);bone(b,k,m,r,tone);bone(b,m,e,r*.94,tip);ball(b,...k,r*1.16,r*1.1,r*1.16,joint);if(metal)g.add(k[0]+.016,y,k[2]+.008,.008,.012,.012,light);
  }
  bone(b,[-.058,-.012,t*.8],[-t*.8-.03,.026,0],.0245,tone);bone(b,[-t*.8-.03,.026,0],[-.012,.04,-t-.004],.0215,tip); // 엄지
  if(glove){ball(b,-.03,-.034,t+.034,.045,.06,.03,shade(GLOVE,1.35),0,.32,0);g.add(-.03,-.03,t+.064,.03,.008,.006,light,{ry:.32});}
  bone(b,[-.07,-.06,t+.004],[-.1,-.085,t+.008],.041,tone); // 손목
}
// 팔뚝: 손목(0)에서 팔꿈치(1)까지 -Y 방향으로 뻗고, 길이는 매번 늘여 맞춘다
function forearm(b,g,{skin,metal,glove,cloth,trim,light,bare}){
  const tube=(y0,y1,r0,r1,color)=>b.geo(new T.CylinderGeometry(r0,r1,y0-y1,16,1),color,new T.Matrix4().makeTranslation(0,(y0+y1)/2,0));
  if(metal){tube(.02,-.16,.04,.05,DARK);tube(-.07,-.92,.056,.084,STEEL);tube(-.2,-.24,.064,.066,DARK);tube(-.56,-.6,.077,.079,DARK);g.add(0,-.4,.072,.02,.3,.012,light,{rx:-.06});g.add(0,-.4,-.072,.02,.3,.012,light,{rx:.06});tube(-.88,-1.5,.09,.1,cloth);return;}
  tube(.03,-.5,.039,.066,glove?GLOVE:skin);if(glove){tube(-.06,-.1,.05,.052,shade(GLOVE,1.35));}
  if(bare){tube(-.3,-1.1,.058,.085,skin);tube(-.24,-.3,.062,.064,trim);tube(-1.0,-1.5,.094,.1,cloth);return;}
  tube(-.13,-.24,.061,.066,trim);b.geo(new T.TorusGeometry(.06,.011,8,20),trim,new T.Matrix4().makeRotationX(Math.PI/2).setPosition(0,-.13,0));g.add(0,-.185,.063,.05,.012,.01,light);
  tube(-.22,-1.5,.072,.112,cloth);for(const [y,r]of[[-.36,.077],[-.6,.085],[-.86,.094]])b.geo(new T.TorusGeometry(r,.008,6,20),shade(cloth,.86),new T.Matrix4().makeRotationX(Math.PI/2).setPosition(0,y,0));
}
const mirrored=g=>{if(!g)return null;const m=g.clone().applyMatrix4(new T.Matrix4().makeScale(1,1,-1)),i=m.index.array;for(let k=0;k<i.length;k+=3){const a=i[k];i[k]=i[k+1];i[k+1]=a;}return m;};

// 무기마다 두 손의 높이와 굵기, 쉬는 자세(무기를 기울인 각도와 화면 속 자리)
const GRIP={
  sword:{right:-.03,left:null,thick:.03,at:[.34,-.31,-.6],tilt:[-.3,.3,.2]},
  axe:{right:.02,left:null,thick:.03,at:[.35,-.36,-.62],tilt:[-.22,.34,.2]},
  spear:{right:.06,left:.52,thick:.027,at:[.31,-.4,-.52],tilt:[-.72,.2,.34]},
  hammer:{right:-.06,left:.26,thick:.035,at:[.31,-.38,-.6],tilt:[-.24,.36,.4]},
};
export const gripOf=weapon=>GRIP[weapon]??GRIP.sword;
const ELBOW={right:new T.Vector3(.5,-.8,.0),left:new T.Vector3(-.4,-.72,-.06)};
const _q=new T.Quaternion(),_v=new T.Vector3(),_a=new T.Vector3(),_d=new T.Vector3(),_m=new T.Matrix4();

export class ViewModel{
  // arm: 카메라에 붙은 묶음, weapon: 그 안의 무기 묶음
  constructor(arm,weapon,library){
    Object.assign(this,{arm,weapon,library});this.key='';this.parts={};this.sway={x:0,y:0,yaw:null,pitch:0};this.walk=0;this.pace=0;this.dip=0;this.fall=0;this.ground=true;this.draw=1;this.time=0;this.offset=new T.Vector3();this.turn=new T.Euler();
  }
  dress(look,kind){
    const color=look?.color??0,face=look?.face??0,key=[color,face,kind].join();if(key===this.key)return;this.key=key;
    for(const p of Object.values(this.parts)){p.fist.removeFromParent();p.fore.removeFromParent();for(const o of[p.fist,p.fore])for(const m of o.children)m.geometry.dispose();}this.parts={};
    const spec=OUTFITS[color]??OUTFITS[0],skin=(HEADS[face]??HEADS[0]).skin,grip=gripOf(kind),pair=this.library.weapons;
    for(const side of['right','left']){
      if(grip[side]===null)continue;const s={skin,metal:!!spec.mech?.includes(side==='right'?'R':'L'),glove:!!spec.gloves,cloth:spec.cloth,trim:spec.trim,light:spec.a,bare:!!spec.vest},made=[];
      for(const draw of[(b,g)=>fist(b,g,s,grip.thick),(b,g)=>forearm(b,g,s)]){const b=shaded(WEAPON_SHADE),g=shaded(null);draw(b,g);const root=new T.Group();let body=b.build(),glow=g.build();if(side==='left'){body=mirrored(body);glow=mirrored(glow);}const m=new T.Mesh(body,pair.pair.basic);m.name='hand';root.add(m);if(glow)root.add(new T.Mesh(glow,pair.glow));made.push(root);}
      const [hand,fore]=made;hand.position.y=grip[side];hand.scale.setScalar(1.22);this.weapon.add(hand);this.arm.add(fore);this.parts[side]={fist:hand,fore,wrist:new T.Vector3(-.1,-.085,(side==='right'?1:-1)*(grip.thick+.03)).multiplyScalar(1.22).add(new T.Vector3(0,grip[side],0))};
    }
  }
  raise(){this.draw=0;}
  // 걷기·숨·착지·시선 따라 늦게 따라오는 움직임을 계산해 offset(자리)과 turn(기울기)에 담는다
  move(dt,player,camera,busy){
    const calm=reducedMotion()?.25:1,s=this.sway,e=camera.rotation,v=player?.vel??{x:0,y:0,z:0};this.time+=dt;const ease=k=>1-Math.exp(-dt*k);
    if(s.yaw===null){s.yaw=e.y;s.pitch=e.x;}let dy=e.y-s.yaw;dy-=Math.round(dy/6.2832)*6.2832;const dp=e.x-s.pitch;s.yaw=e.y;s.pitch=e.x;
    const lim=x=>Math.max(-.09,Math.min(.09,x));s.x+=(lim(dy*.9)-s.x)*ease(Math.abs(dy)>1e-5?14:8);s.y+=(lim(-dp*.9)-s.y)*ease(Math.abs(dp)>1e-5?14:8);
    const speed=Math.hypot(v.x,v.z),on=player?.onGround!==false,going=on?Math.min(1.35,speed/5):0;this.pace+=(going-this.pace)*ease(9);this.walk+=dt*(4.6+speed*.95)*(this.pace>.03?1:0);
    if(!on)this.fall=Math.max(-14,Math.min(9,v.y));else if(!this.ground){this.dip=Math.min(1,Math.max(0,-this.fall)/11);this.fall=0;}this.ground=on;this.dip*=Math.exp(-dt*7.5);this.air=(this.air??0)+((on?0:this.fall)-(this.air??0))*ease(8);this.draw=Math.min(1,this.draw+dt*3.4);
    const p=this.pace*calm*(1-busy*.8),w=this.walk,breath=Math.sin(this.time*1.55)*.0045*calm*(1-busy),up=1-(1-this.draw)**3;
    this.offset.set(s.x*.55+Math.sin(w)*.017*p,-s.y*.45-Math.abs(Math.cos(w))*.018*p+breath-this.dip*.1*calm-this.air*.0045*calm-(1-up)*.5,this.pace>1.1?.03*calm:0);
    this.turn.set(s.y*.9+Math.cos(w*2)*.012*p-this.dip*.16*calm+(1-up)*.5,s.x*1.3,-s.x*1.1-Math.sin(w)*.026*p);
  }
  // 팔뚝을 손목과 팔꿈치 사이에 놓는다
  reach(high){
    this.weapon.updateMatrix();
    for(const [side,p]of Object.entries(this.parts)){
      _a.copy(p.wrist).applyMatrix4(this.weapon.matrix);_v.copy(ELBOW[side]);_d.copy(_a).sub(_v);const l=_d.length();_d.divideScalar(l);
      _q.setFromUnitVectors(UP,_d);p.fore.position.copy(_a);p.fore.quaternion.copy(_q);p.fore.scale.set(.8,l*.95,.8);
      for(const o of[p.fist,p.fore])o.children[0].material=high?this.library.weapons.pair.high:this.library.weapons.pair.basic;
    }
  }
}
