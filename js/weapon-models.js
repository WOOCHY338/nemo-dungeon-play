// weapon-models.js — 등급마다 모습이 다른 검과 도끼. 상자를 쌓아 만들고 등급·무기마다 지오메트리를 한 번만 만든다.
// 등급 색은 그 등급까지 올려 주는 던전의 문 색을 따른다(1 광산, 2 덩굴, 3 요새, 4 얼음, 5 용암, 6 바다).
// 축: 손잡이는 +Y, 날은 +X, 넓은 면은 ±Z를 본다. 손은 원점 근처를 쥔다.
import * as T from '../lib/three.module.js';
import { reducedMotion } from './effects.js';
import { softBox } from './toon-shape.js';

export const TIER_COLORS=[0x8d979c,0xf08a24,0x3fbf4a,0xb04be0,0x37b4ff,0xff4a26,0x1fd0ae];
export const WEAPON_SHADE={base:.86,y:.15,z:.05,gloss:true}; // 기본 화질의 면 음영. 고화질은 litMaterial이 이 값을 나눠 낸다.
const GOLD=0x8ea2cc,DARK=0x141624,WOOD=0x2a2e44,IRON=0x4a5270,STEEL=0x98a8cc,PALE=0xe2ecff,BRONZE=0x56618a,VINE=0x2c6a86,LEAF=0x26e2ff,MINT=0xc8f2ff,LILAC=0xd8c4ff,NIGHT=0x2a2450,ICE=0xb4dcff,FROST=0xeaf8ff,CHAR=0x24202e,EMBER=0xff7a3c,HOT=0xfade34,PEARL=0xe6ecff,FOAM=0xc4f6ff,DEEP=0x1f5a78,REEF=0xff2e92;

// 상자를 모아 지오메트리 하나로 합친다.
class Boxes{
  constructor(shade){this.shade=shade;this.position=[];this.normal=[];this.color=[];this.index=[];}
  geo(g,color,m){
    g.applyMatrix4(m);const {position,normal}=g.attributes,c=new T.Color(color),s=this.shade,first=this.position.length/3;
    for(let i=0;i<position.count;i++){const k=s?s.base+s.y*normal.getY(i)+s.z*normal.getZ(i):1;this.position.push(position.getX(i),position.getY(i),position.getZ(i));this.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i));this.color.push(c.r*k,c.g*k,c.b*k);}
    if(g.index)for(const i of g.index.array)this.index.push(first+i);else for(let i=0;i<position.count;i++)this.index.push(first+i);g.dispose();return this;
  }
  add(x,y,z,w,h,d,color,{rx=0,ry=0,rz=0}={}){return this.geo(Math.min(w,h,d)<.034?new T.BoxGeometry(w,h,d):softBox(w,h,d,4),color,new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)));}
  // 납작한 도형: points는 x·y 둘레, 가운데(또는 ridge)가 두껍고 가장자리는 날처럼 얇다
  plate(points,d,color,ridge=null){
    const n=points.length,c=ridge??[points.reduce((a,p)=>a+p[0],0)/n,points.reduce((a,p)=>a+p[1],0)/n],p=[];const turn=points.reduce((a,q,i)=>{const e=points[(i+1)%n];return a+q[0]*e[1]-e[0]*q[1];},0)>0;
    for(let i=0;i<n;i++){const [a,b]=turn?[points[i],points[(i+1)%n]]:[points[(i+1)%n],points[i]];p.push(...a,0,...b,0,...c,d/2,...b,0,...a,0,...c,-d/2);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return this.geo(g,color,new T.Matrix4());
  }
  build(){
    if(!this.index.length)return null;const g=new T.BufferGeometry();
    for(const [name,size]of[['position',3],['normal',3],['color',3]])g.setAttribute(name,new T.Float32BufferAttribute(this[name],size));
    g.setIndex(this.index);g.computeBoundingBox();g.computeBoundingSphere();return g;
  }
}

export const shaded=shade=>new Boxes(shade); // 손과 팔(viewmodel.js)도 같은 방법으로 짓는다
const i5=x=>x>0?HOT:EMBER; // 용암 무기 둘레의 불티 색
// b: 조명을 받는 부분, g: 스스로 빛나는 부분, s: 떠다니는 조각
function sword(t,b,g,s){
  const c=TIER_COLORS[t];
  const grip=(h,color)=>{b.add(0,-.035,0,.055,h,.055,color);for(let i=0;i<3;i++)b.add(0,-.1+i*.06,0,.064,.018,.064,t>2?GOLD:WOOD);};
  // 외날 카타나처럼 한쪽이 곧고 끝이 비스듬한 날. 가운데 심이 비쳐 보인다.
  const blade=(L,w,d,edge,core,taper)=>{const y=.13,top=y+L+.05*taper+.06,h=w/2;b.plate([[-h,y],[h,y],[h*1.12,y+L*.55],[h*.96,y+L],[-h*.55,top],[-h*.92,y+L*.5]],d*2.1,edge,[-h*.15,y+L*.5]).plate([[-h*.72,y],[h*.42,y],[h*.5,y+L*.55],[h*.36,y+L*.94],[-h*.5,y+L*1.02],[-h*.68,y+L*.5]],d*2.7,core,[-h*.15,y+L*.45]);};
  if(t===0){grip(.21,DARK);b.add(0,-.155,0,.075,.045,.07,IRON).add(0,.1,0,.2,.045,.075,IRON);blade(.5,.1,.03,0x9aa5ab,0x818d94,2);}
  if(t===1){
    grip(.21,DARK);b.add(0,-.16,0,.085,.055,.08,0x8f6a3c).add(0,.1,0,.26,.05,.085,BRONZE);for(const k of[-1,1])b.add(k*.13,.115,0,.04,.08,.09,BRONZE);
    blade(.58,.115,.034,PALE,STEEL,2);g.add(0,.1,0,.07,.07,.11,c).add(0,.41,0,.026,.44,.054,c);
  }
  if(t===2){
    grip(.23,0x4a3320);b.add(0,.1,0,.2,.06,.095,0x7c5a34);for(const k of[-1,1])b.add(k*.15,.135,0,.17,.06,.075,VINE,{rz:k*.5}).add(k*.235,.2,0,.09,.05,.06,LEAF,{rz:k});
    blade(.64,.145,.04,MINT,0x9ec7a2,3);for(let i=0;i<5;i++){const k=i%2?1:-1;b.add(k*.055,.2+i*.085,k*.012,.09,.03,.075,VINE,{rz:k*.6});}
    g.add(0,-.17,0,.09,.07,.09,c).add(0,.1,0,.08,.08,.125,c).add(0,.46,0,.034,.52,.066,c);
  }
  if(t===3){
    grip(.25,0x2c2238);b.add(0,-.185,0,.1,.08,.1,GOLD).add(0,.1,0,.3,.065,.105,GOLD);
    for(const k of[-1,1])b.add(k*.19,.15,0,.06,.16,.085,GOLD,{rz:-k*.35}).add(k*.225,.25,0,.04,.1,.06,GOLD,{rz:-k*.2}).add(k*.115,.32,0,.07,.1,.04,LILAC,{rz:k*.5});
    blade(.72,.17,.045,LILAC,NIGHT,3);g.add(0,-.185,0,.055,.055,.115,c).add(0,.1,0,.1,.1,.14,c);
    for(let i=0;i<4;i++)g.add(0,.24+i*.15,0,.075,.03,.07,c).add(i%2?.022:-.022,.28+i*.15,0,.03,.05,.07,c);
  }
  if(t===4){
    grip(.27,0x1d3557);b.add(0,-.2,0,.11,.09,.11,GOLD).add(0,.1,0,.36,.075,.12,GOLD);
    for(const k of[-1,1])b.add(k*.2,.17,0,.075,.2,.095,GOLD,{rz:-k*.5}).add(k*.27,.29,0,.06,.17,.07,ICE,{rz:-k*.35}).add(k*.13,.03,0,.07,.1,.08,GOLD,{rz:k*.6});
    blade(.76,.19,.05,0xbfeaff,0x5fbcf0,4);for(const [y,k,l]of[[.3,-1,.18],[.4,1,.2],[.54,-1,.18],[.66,1,.16],[.78,-1,.13]])b.add(k*.115,y,0,.065,l,.045,ICE,{rz:-k*.45});
    g.add(0,-.265,0,.06,.07,.06,c,{rz:.78}).add(0,.11,0,.12,.12,.16,FROST,{rz:.78}).add(0,.52,0,.045,.66,.085,0xf2fdff);
    for(const [x,y,z,w]of[[-.25,.5,.06,.045],[.22,.62,-.1,.05],[-.05,.78,-.24,.04],[.2,.95,.08,.035],[.06,.36,.26,.035]])s.add(x,y,z,w,w,w,FROST,{rx:.5,rz:.6});
  }
  if(t===5){
    // 용암: 검게 굳은 날의 갈라진 틈으로 불빛이 보이고, 날 끝이 톱니처럼 거칠다.
    grip(.28,0x2a1715);b.add(0,-.21,0,.12,.1,.12,CHAR).add(0,.1,0,.36,.085,.13,CHAR);
    for(const k of[-1,1])b.add(k*.2,.18,0,.085,.21,.1,CHAR,{rz:-k*.6}).add(k*.27,.32,0,.06,.19,.075,EMBER,{rz:-k*.25}).add(k*.14,.02,0,.08,.11,.09,GOLD,{rz:k*.6}).add(k*.19,.1,0,.05,.12,.14,GOLD);
    blade(.78,.19,.052,EMBER,CHAR,4);for(const [y,k,l]of[[.3,-1,.13],[.36,1,.13],[.48,-1,.13],[.54,1,.13],[.66,-1,.12],[.72,1,.12],[.84,-1,.1],[.89,1,.09]])b.add(k*.105,y,0,.075,l,.046,CHAR,{rz:k*.55});
    g.add(0,-.275,0,.065,.07,.065,c,{rz:.78}).add(0,.11,0,.13,.13,.17,HOT,{rz:.78});for(let i=0;i<7;i++)g.add(i%2?.022:-.022,.22+i*.105,0,.032,.13,.09,i%3?c:HOT,{rz:(i%2?1:-1)*.42});
    for(const [x,y,z,w]of[[-.24,.42,.08,.045],[.22,.56,-.1,.04],[-.08,.72,-.24,.045],[.2,.9,.08,.035],[.05,.34,.26,.04],[-.2,.98,-.05,.03]])s.add(x,y,z,w,w,w,i5(x),{rx:.5,rz:.6});
  }
  if(t===6){
    // 바다: 물결 모양 빛이 날을 따라 흐르고 진주와 산호로 꾸몄다.
    grip(.29,0x17434c);b.add(0,-.215,0,.125,.11,.125,PEARL).add(0,.1,0,.36,.09,.135,GOLD);
    for(const k of[-1,1])b.add(k*.2,.17,0,.08,.19,.1,GOLD,{rz:-k*.7}).add(k*.27,.28,0,.07,.14,.085,GOLD,{rz:-k*.1}).add(k*.23,.37,0,.06,.1,.07,GOLD,{rz:k*.6}).add(k*.14,.02,0,.08,.11,.09,REEF,{rz:k*.7}).add(k*.19,.02,0,.05,.09,.06,REEF,{rz:-k*.3});
    blade(.8,.195,.054,FOAM,DEEP,5);for(const [y,k,l]of[[.32,-1,.15],[.42,1,.17],[.55,-1,.17],[.66,1,.16],[.78,-1,.14],[.88,1,.11]])b.add(k*.105,y,0,.07,l,.05,k>0?FOAM:0x7fe3d2,{rz:-k*.38});
    g.add(0,-.215,0,.07,.07,.14,FOAM).add(0,-.285,0,.06,.06,.06,c,{rz:.78}).add(0,.11,0,.13,.13,.175,FOAM,{rz:.78});for(let i=0;i<9;i++)g.add(Math.sin(i*1.15)*.032,.2+i*.085,0,.042,.085,.095,i%3===1?FOAM:c,{rz:Math.cos(i*1.15)*-.35});
    for(const [x,y,z,w]of[[-.25,.4,.08,.05],[.23,.52,-.1,.04],[-.08,.66,-.25,.05],[.2,.82,.1,.04],[.05,.32,.27,.035],[-.2,.96,-.05,.035],[.12,1.02,-.16,.03]])s.add(x,y,z,w,w,w,FOAM,{rx:.5,rz:.6});
  }
}
function axe(t,b,g,s){
  const c=TIER_COLORS[t],L=[.93,.96,1,1.03,1.06,1.075,1.09][t],top=L-.15,mid=top-.14;
  b.add(0,L/2-.15,0,.058,L,.058,t>2?0x3a2f45:WOOD);for(let i=0;i<3;i++)b.add(0,-.08+i*.075,0,.068,.022,.068,t>2?GOLD:DARK);
  // 초승달 모양 도끼날
  const half=(k,w,h,edge,core)=>{const at=(x,y)=>[k*(.03+w*x),mid+h*y];b.plate([at(-.05,-.16),at(.55,-.3),at(.86,-.62),at(1.02,-.3),at(1.08,0),at(1.02,.3),at(.86,.62),at(.55,.3),at(-.05,.16)],.12,edge,at(.45,0)).plate([at(-.05,-.14),at(.5,-.24),at(.72,-.36),at(.8,0),at(.72,.36),at(.5,.24),at(-.05,.14)],.17,core,at(.35,0));};
  if(t===0){b.add(0,-.16,0,.075,.04,.075,IRON);half(1,.22,.26,0x9aa5ab,0x818d94);b.add(-.05,mid,0,.07,.1,.09,0x818d94);}
  if(t===1){b.add(0,-.165,0,.085,.05,.085,BRONZE);half(1,.27,.31,PALE,STEEL);b.add(0,mid,0,.1,.16,.1,BRONZE).add(-.08,mid,0,.09,.09,.09,STEEL);g.add(0,mid,0,.06,.07,.125,c).add(.15,mid,0,.035,.16,.09,c);}
  if(t===2){
    half(1,.32,.38,MINT,0x9ec7a2);b.add(.27,mid-.19,0,.09,.1,.04,MINT,{rz:.4}).add(0,mid,0,.115,.2,.115,0x7c5a34).add(-.11,mid,0,.14,.06,.07,VINE,{rz:-.5}).add(-.14,mid+.09,0,.1,.05,.06,LEAF,{rz:-1});
    for(let i=0;i<4;i++){const k=i%2?1:-1;b.add(k*.02,.2+i*.09,0,.085,.028,.085,VINE,{rz:k*.5});}
    g.add(0,-.175,0,.09,.07,.09,c).add(0,mid,0,.075,.09,.145,c);for(const y of[-.06,.06])g.add(.17,mid+y,0,.12,.03,.095,c,{rz:y*5});
  }
  if(t===3){
    b.add(0,-.185,0,.1,.08,.1,GOLD);half(1,.34,.44,LILAC,NIGHT);half(-1,.19,.28,LILAC,NIGHT);b.add(0,mid,0,.13,.26,.12,GOLD).add(0,top+.05,0,.05,.12,.05,GOLD);
    g.add(0,-.185,0,.055,.055,.115,c).add(0,mid,0,.08,.1,.155,c);for(const [x,y]of[[.13,.07],[.18,0],[.13,-.07],[.24,.06],[.24,-.06]])g.add(x,mid+y,0,.035,.035,.095,c);
  }
  if(t===4){
    b.add(0,-.2,0,.11,.09,.11,GOLD);
    for(const [k,w,h]of[[1,.36,.5],[-1,.24,.36]]){half(k,w,h,FROST,0x5fbcf0);g.add(k*w*.5,mid,0,.09,.06,.1,0xf2fdff);for(const y of[-1,1])b.add(k*w*.9,mid+y*(h/2+.03),0,.07,.13,.04,ICE,{rz:-k*y*.6});}
    b.add(0,mid,0,.15,.3,.135,GOLD).add(0,top+.06,0,.07,.14,.06,ICE);g.add(0,-.265,0,.06,.07,.06,c,{rz:.78}).add(0,mid,0,.11,.11,.17,FROST,{rz:.78}).add(0,top+.15,0,.04,.06,.04,0xf2fdff);
    for(const [x,y,z,w]of[[-.28,mid-.3,.08,.04],[.26,mid-.36,-.12,.045],[-.04,mid-.24,.27,.035],[.1,top+.12,-.2,.035]])s.add(x,y,z,w,w,w,FROST,{rx:.5,rz:.6});
  }
  if(t===5){
    b.add(0,-.21,0,.12,.1,.12,CHAR);
    for(const [k,w,h]of[[1,.37,.52],[-1,.25,.38]]){half(k,w,h,EMBER,CHAR);for(const y of[-1,1])b.add(k*w*.88,mid+y*(h/2+.03),0,.075,.14,.045,CHAR,{rz:-k*y*.6}).add(k*w*.98,mid+y*h*.22,0,.06,.09,.05,CHAR,{rz:k*y*.5});for(const [x,y,z]of[[.35,.05,.6],[.55,-.05,-.5],[.72,.07,.7],[.5,.14,.9],[.6,-.15,-.9]])g.add(k*w*x,mid+y*h*1.6,0,.032,.1,.1,x>.6?HOT:c,{rz:k*z});}
    b.add(0,mid,0,.155,.31,.14,GOLD).add(0,top+.06,0,.075,.13,.065,CHAR).add(0,top+.1,0,.04,.09,.09,EMBER);g.add(0,-.275,0,.065,.07,.065,c,{rz:.78}).add(0,mid,0,.115,.115,.175,HOT,{rz:.78});
    for(const [x,y,z,w]of[[-.28,mid-.3,.08,.045],[.26,mid-.36,-.12,.04],[-.04,mid-.24,.27,.04],[.1,top+.1,-.2,.035],[.3,mid+.1,.2,.03]])s.add(x,y,z,w,w,w,i5(x),{rx:.5,rz:.6});
  }
  if(t===6){
    b.add(0,-.215,0,.125,.11,.125,PEARL);
    for(const [k,w,h]of[[1,.38,.54],[-1,.27,.42]]){half(k,w,h,FOAM,DEEP);for(const y of[-1,1])b.add(k*w*.84,mid+y*(h/2+.035),0,.08,.13,.045,FOAM,{rz:-k*y*.8}).add(k*w*.62,mid+y*(h/2+.04),0,.06,.1,.045,0x7fe3d2,{rz:-k*y*1.2});for(let i=0;i<6;i++)g.add(k*w*(.55+Math.sin(i*1.3)*.13),mid+(i-2.5)*h*.13,0,.04,.075,.1,i%3===1?FOAM:c,{rz:Math.cos(i*1.3)*.5*k});}
    b.add(0,mid,0,.16,.32,.145,GOLD).add(0,top+.06,0,.08,.12,.07,GOLD).add(.05,top+.08,0,.045,.1,.05,REEF,{rz:-.5}).add(-.05,top+.08,0,.045,.1,.05,REEF,{rz:.5}).add(0,mid-.22,0,.09,.09,.09,REEF);
    g.add(0,-.215,0,.07,.07,.14,FOAM).add(0,-.285,0,.06,.06,.06,c,{rz:.78}).add(0,mid,0,.12,.12,.18,FOAM,{rz:.78});
    for(const [x,y,z,w]of[[-.28,mid-.3,.08,.045],[.26,mid-.36,-.12,.05],[-.04,mid-.24,.27,.035],[.1,top+.1,-.2,.035],[.3,mid+.12,.2,.03],[-.24,mid+.3,-.1,.03]])s.add(x,y,z,w,w,w,FOAM,{rx:.5,rz:.6});
  }
}

// 새 무기 둘은 같은 모양에 등급 색과 장식만 더한다. [날, 몸통, 장식]
const LOOK=[[0xb8bcb4,0x818d94,IRON],[PALE,STEEL,BRONZE],[MINT,0x9ec7a2,VINE],[LILAC,NIGHT,GOLD],[FROST,0x5fbcf0,GOLD],[EMBER,CHAR,GOLD],[FOAM,DEEP,GOLD]];
const spin=(t,s,y,color)=>{if(t>3)for(const [x,o,z,w]of[[-.22,-.2,.08,.045],[.2,-.05,-.1,.04],[-.05,.12,.22,.035]])s.add(x,y+o,z,w,w,w,color,{rx:.5,rz:.6});};
function spear(t,b,g,s){
  const c=TIER_COLORS[t],[edge,core,trim]=LOOK[t],top=1.02+t*.02,w=.13+t*.012;
  b.add(0,.36,0,.05,1.32,.05,t>2?0x3a2f45:WOOD).add(0,-.33,0,.075,.09,.075,trim).add(0,top,0,.1,.08,.1,trim);for(const y of[-.08,0,.08])b.add(0,y,0,.062,.022,.062,trim);
  b.plate([[-w*.3,top+.03],[w*.3,top+.03],[w*.62,top+.15],[0,top+.52],[-w*.62,top+.15]],.075,edge,[0,top+.2]).plate([[-w*.16,top+.03],[w*.16,top+.03],[w*.3,top+.15],[0,top+.42],[-w*.3,top+.15]],.1,core,[0,top+.18]);
  if(t>0)for(const k of[-1,1])b.add(k*.1,top+.04,0,.05,.16,.05,trim,{rz:-k*.6});if(t>2)for(const k of[-1,1])b.add(k*.15,top+.14,0,.035,.14,.035,edge,{rz:-k*.25});
  g.add(0,top+.2,0,.028,.24,.064,c).add(0,top,0,.06,.05,.12,c);spin(t,s,top+.1,edge);
}
// 망치: 강철 통에 동력 장치가 들어 있고 뒤쪽 배기구로 불빛이 샌다.
function hammer(t,b,g,s){
  const c=TIER_COLORS[t],[edge,core,trim]=LOOK[t],top=.82,k=1+t*.04;
  b.add(0,.27,0,.066,1.02,.066,t>2?0x3a2f45:WOOD).add(0,-.25,0,.09,.07,.09,trim);for(let i=0;i<3;i++)b.add(0,-.1+i*.08,0,.078,.024,.078,DARK);
  b.add(0,top,0,.34*k,.23*k,.23*k,core).add(.2*k,top,0,.09*k,.29*k,.29*k,edge).add(-.2*k,top,0,.07*k,.27*k,.27*k,trim).add(0,top,0,.07,.26*k,.26*k,trim).add(-.1,top+.18*k,0,.08,.16,.08,BRONZE).add(-.1,top+.28*k,0,.11,.04,.11,GOLD);
  if(t>1)for(const y of[-1,1])b.add(.26*k,top+y*.09*k,0,.05,.06,.06,edge);if(t>3)b.add(-.29*k,top,0,.12,.1,.1,edge,{rz:.78});
  g.add(.07,top,0,.05,.12*k,.245*k,c).add(-.08,top,0,.05,.12*k,.245*k,c).add(-.1,top+.31*k,0,.06,.02,.06,HOT);spin(t,s,top,edge);
}
const MAKE={sword,axe,spear,hammer};

// 모든 무기에 붙는 기계 부품: 손잡이 위의 배터리와 날을 따라가는 빛줄
function machine(slot,t,b,g){
  const c=TIER_COLORS[t],hot=t?c:0x26e2ff,axe=slot==='axe',pole=slot==='hammer'||slot==='spear',y=slot==='spear'?.86:slot==='hammer'?.55:axe?[.93,.96,1,1.03,1.06,1.075,1.09][t]-.29:.1;
  if(axe||pole)for(const z of[-1,1]){b.add(0,y,z*(pole?.045:.08),.13,.11,.03,DARK).add(0,y+.065,z*(pole?.045:.08),.09,.02,.035,STEEL);for(let i=0;i<3;i++)g.add(-.036+i*.036,y,z*(pole?.062:.097),.02,.07,.01,i<2?hot:0xff2e92);}
  if(!axe&&!pole)for(const z of[-1,1])g.add(-.012,.42,z*.036,.014,.5,.014,hot);if(axe)g.add(-.045,.42,0,.016,.44,.03,hot);if(pole)g.add(.036,.2,0,.012,.5,.03,hot);
}

// 3등급부터 날을 감싸는 빛: 무기 축을 지나는 면 두 장을 엇갈려 세워 어느 쪽에서 봐도 보인다.
function halo(slot,tier,box){
  const g=new T.BufferGeometry(),c=new T.Color(TIER_COLORS[tier]),top=box.max.y+.16,bottom=slot!=='sword'?box.max.y-.72:-.05,w=Math.max(.3,(box.max.x-box.min.x)*.62),mid=(box.max.x+box.min.x)/2;
  const p=[],uv=[],color=[];
  for(const [x,z]of[[w,0],[0,w]]){const m=x?mid:0;for(const [u,v]of[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){p.push(m+x*u,v?top:bottom,z*u);uv.push((u+1)/2,v);color.push(c.r,c.g,c.b);}}
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.computeBoundingSphere();return g;
}

const cache=new Map();
export function weaponGeometry(slot,tier){
  const key=slot+tier;if(!cache.has(key)){
    const b=new Boxes(WEAPON_SHADE),g=new Boxes(null),s=new Boxes(null);MAKE[slot](tier,b,g,s);machine(slot,tier,b,g);
    const body=b.build();cache.set(key,{body,glow:g.build(),shards:s.build(),halo:tier>=3?halo(slot,tier,body.boundingBox):null});
  }
  return cache.get(key);
}

// 캔버스 없이 만든다. 시험은 브라우저 밖에서 돈다.
function texture(w,h,pixel,filter){const data=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++)data.set(pixel(i%w,i/w|0),i*4);const t=new T.DataTexture(data,w,h);t.magFilter=t.minFilter=filter;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;}

export class WeaponModels{
  constructor(gfx){
    const light=texture(32,64,(x,y)=>{const r=Math.min(1,Math.hypot((x-15.5)/15.5,(y-31.5)/31.5));return [255,255,255,255*(1-r)**1.6|0];},T.LinearFilter);
    // 무기 재질은 모두가 함께 쓴다. 밝기는 월드 하나로 정해지므로 사람마다 따로 둘 필요가 없다.
    this.pair={basic:new T.MeshBasicMaterial({vertexColors:true}),high:gfx.litMaterial({vertexColors:true},WEAPON_SHADE)};this.skin=gfx.litMaterial({vertexColors:true},{...WEAPON_SHADE,gloss:false,hero:true}); // 손은 쇠처럼 번들거리지 않게 따로 둔다
    this.glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    this.halo=new T.MeshBasicMaterial({map:light,vertexColors:true,transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  }
  make(slot,tier=0){
    tier=Math.max(0,Math.min(TIER_COLORS.length-1,tier|0));const root=new T.Group(),parts=weaponGeometry(slot,tier);root.name=`Weapon_${slot}_${tier}`;
    const add=(name,geometry,material)=>{if(!geometry)return;const m=new T.Mesh(geometry,material);m.name=name;m.userData.weapon=name;root.add(m);return m;};
    add('body',parts.body,this.pair.basic).receiveShadow=true;add('glow',parts.glow,this.glow);add('shards',parts.shards,this.glow);add('halo',parts.halo,this.halo);return root;
  }
  // 화질에 맞는 재질을 입히고, 떠다니는 조각을 날 둘레로 천천히 돌린다.
  update(root,high,time){
    for(const m of root.children){
      if(m.userData.weapon==='body')m.material=high?this.pair.high:this.pair.basic;
      else if(m.userData.weapon==='shards'&&!reducedMotion()){m.rotation.y=time*.9;m.position.y=Math.sin(time*1.7)*.025;}
    }
  }
}
