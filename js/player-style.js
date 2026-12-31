// player-style.js — 주인공의 사이버펑크 옷. 옷 색(0~9)마다 다른 옷 한 벌이고, 얼굴 번호가 몸집과 머리의 네온 줄을 정한다.
// 옷 전체를 뼈대에 묶인 메시 둘(천·금속, 빛나는 곳)로 만들어 캐릭터 하나에 그리기가 두 번만 든다. 뼈 이름과 동작은 건드리지 않는다.
// 여기 숫자는 모델 좌표다: 위 +y, 앞 +z, 오른팔(R)은 -x. 발바닥이 0, 정수리가 1.9쯤이다.
import * as T from '../lib/three.module.js';

// 기본 화질에 굽는 면 음영. cyber.js와 rides.js의 SHADE와 같은 값이어야 오토바이에 탔을 때도 밝기가 같다. 고화질은 litMaterial이 이 값을 나눠 낸다.
export const OUTFIT_SHADE={hero:true,base:.82,y:.18,z:.06};
const INK=0x161827,STEEL=0x8fa3c4,PALE=0xd9e4f2,GREY=0x454d68,CYAN=0x2ee6ff,PINK=0xff3fa4,LIME=0x8dff4a,GOLD=0xffd23e,ORANGE=0xff8a2b,RED=0xff4050,VIOLET=0xb06bff,ICE=0x9ff3ff;

// 등에 켜지는 무늬. #은 첫째 빛, +는 둘째 빛.
const SIGNS={
  up:['....#....','...###...','..##.##..','.##...##.','##..+..##','...+++...','..++.++..','.++...++.','.........'],
  bolt:['....####.','...####..','..####...','.#######.','....###..','+..###..+','++###..++','.+#...++.','..+++++..'],
  tree:['#...#...#','#...#...#','##..#..##','.##.#.##.','..#####..','+...#...+','++..#..++','.+++#+++.','....#....'],
  ring:['..#####..','.#.....#.','#..+++..#','#.+...+.#','#.+.#.+.#','#.+...+.#','#..+++..#','.#.....#.','..##.##..'],
  beat:['....#....','....#....','..#.#....','..#.#.#..','#.#.#.#..','#.#.#.#.#','+.#.+.#.#','+.+.+.+.+','+.+.+.+.+'],
  gear:['...###...','.#.###.#.','.#######.','###+++###','###+.+###','###+++###','.#######.','.#.###.#.','...###...'],
  go:['....#....','...###...','..#####..','.###.###.','##..+..##','...+++...','..+++++..','.+++.+++.','++.....++'],
  heart:['.##...##.','####.####','##+######','##+######','#########','.#######.','..#####..','...###...','....#....'],
  wings:['#.......#','##.....##','###.+.###','####+####','.###+###.','..##+##..','+..#+#..+','.+..+..+.','..+...+..'],
  star:['#...+...#','##..+..##','.##.+.##.','..##.##..','+++.#.+++','..##.##..','.##.+.##.','##..+..##','#...+...#'],
};
// 옷 색 번호 순서(남색·붉은색·초록색·청록색·보라색·금색·주황색·분홍색·흰색·검은색). 색을 고른 사람이 알아보도록 천의 색은 단추 색과 같은 계열이다.
// coat: 무릎까지 오는 긴 옷, hood: 등 뒤로 넘긴 모자, puff: 부푼 소매, vest: 소매 없는 조끼, mech: 기계 팔, plates: 다리 판, pack: 등 장치
export const OUTFITS=[
  {id:'patrol', cloth:0x2f5f9e,trim:0x1d3258,legs:0x232b42,a:CYAN,b:PINK,sign:'up',mech:'R',head:'band',pack:'flat',collar:1},
  {id:'rider',  cloth:0xc23a3c,trim:PALE,legs:0x26222c,a:GOLD,b:RED,sign:'bolt',pads:1,plates:1,head:'headset',pack:'none',stripes:1,collar:1},
  {id:'scout',  cloth:0x3c8a55,trim:0x24493a,legs:0x3a4238,a:LIME,b:CYAN,sign:'tree',coat:1,hood:1,mech:'L',head:'eye',pack:'low',antenna:1},
  {id:'hacker', cloth:0x1f8f98,trim:0x153f4c,legs:0x1f2a38,a:0x3dffd2,b:VIOLET,sign:'ring',coat:1,collar:2,head:'scouter',pack:'low',cable:1},
  {id:'dj',     cloth:0x8150bd,trim:0x3a2563,legs:0x2a2440,a:PINK,b:CYAN,sign:'beat',puff:1,head:'phones',pack:'none',collar:1,plates:0},
  {id:'fixer',  cloth:0xd6a035,trim:0x5a4326,legs:0x4a4438,a:GOLD,b:CYAN,sign:'gear',vest:1,mech:'RL',head:'goggles',pack:'tanks',straps:1,shirt:0x2f3446},
  {id:'courier',cloth:0xe0742e,trim:0x2c3044,legs:0x2c3044,a:0xfff04a,b:ORANGE,sign:'go',head:'headset',pack:'box',stripes:1,straps:1,collar:1},
  {id:'pop',    cloth:0xe88ab4,trim:0xfdeef6,legs:0x3a3150,a:0xff5fc0,b:CYAN,sign:'heart',puff:1,head:'cat',pack:'flat',collar:1,warm:1},
  {id:'pilot',  cloth:0xe4e8ee,trim:0x5d6b88,legs:0x59647e,a:CYAN,b:0x4f8dff,sign:'wings',coat:1,collar:2,plates:1,pads:1,head:'band',pack:'fins'},
  {id:'shadow', cloth:0x343849,trim:0x1a1c28,legs:0x1c1e2a,a:RED,b:VIOLET,sign:'star',coat:1,hood:1,mech:'R',head:'eye',pack:'low',straps:1,plates:1},
];

class Cloth{
  constructor(index){this.index=index;this.p=[];this.n=[];this.c=[];this.s=[];this.w=[];this.i=[];this.v=new T.Vector3();}
  // to: 아래쪽 네 꼭짓점을 따를 뼈(관절과 코트 자락), bw·bd: 아래쪽의 너비·두께 배율, bz: 아래쪽을 앞뒤로 민 거리
  box(bone,x,y,z,w,h,d,color,{to=bone,bw=1,bd=1,bz=0,rx=0,ry=0,rz=0,flat=false}={}){
    const turn=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),col=new T.Color(color),top=this.index(bone),low=this.index(to),corner=[];
    for(let k=0;k<8;k++){const up=!!(k&2),kx=(k&1?.5:-.5)*w*(up?1:bw),kz=(k&4?.5:-.5)*d*(up?1:bd)+(up?0:bz);corner.push({v:new T.Vector3(kx,up?h/2:-h/2,kz).applyQuaternion(turn).add(this.v.set(x,y,z)),b:up?top:low});}
    const list=[[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4],[4,5,7,6],[0,2,3,1]],e=new T.Vector3(),f=new T.Vector3();
    for(const q of list){
      const at=this.p.length/3,[a,b,c]=q.map(k=>corner[k].v);e.subVectors(b,a).cross(f.subVectors(c,a)).normalize();const k=flat?1:OUTFIT_SHADE.base+OUTFIT_SHADE.y*e.y+OUTFIT_SHADE.z*e.z;
      for(const i of q){const {v,b:j}=corner[i];this.p.push(v.x,v.y,v.z);this.n.push(e.x,e.y,e.z);this.c.push(col.r*k,col.g*k,col.b*k);this.s.push(j,0,0,0);this.w.push(1,0,0,0);}
      this.i.push(at,at+1,at+2,at,at+2,at+3);
    }
    return this;
  }
  build(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.s,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.w,4));g.setIndex(this.i);return g;}
}

function sew(index,spec,face,hair,{helmet,armor,greaves}){
  const s=new Cloth(index),l=new Cloth(index),girl=face>=10,{cloth,trim,legs,a,b}=spec,SIDES=[['R',-1],['L',1]];
  const box=(...v)=>s.box(...v),lit=(bone,x,y,z,w,h,d,color,o)=>l.box(bone,x,y,z,w,h,d,color,{...o,flat:true}),mech=k=>!!spec.mech?.includes(k);
  const wide=girl?.47:.5,waist=girl?.41:.47,deep=.29,dark=new T.Color(legs).multiplyScalar(.72).getHex(),shade=new T.Color(cloth).multiplyScalar(.72).getHex();

  // ---------- 다리: 카고 바지와 두툼한 부츠 ----------
  for(const [k,m] of SIDES){
    const x=m*.126,out=m*.126+m*.122,leg='leg_'+k,shin='shin_'+k,foot='foot_'+k;
    box(leg,x,.68,0,.236,.36,.262,legs);box(leg,x,.49,0,.222,.18,.246,dark,{to:shin});box(shin,x,.33,0,.232,.24,.26,legs,{bw:.96,bd:.96});box(shin,x,.17,0,.2,.12,.22,dark,{to:foot});
    box(leg,out,.62,-.01,.05,.17,.17,trim===PALE||trim===0xfdeef6?dark:trim);box(leg,out+m*.004,.69,-.01,.055,.03,.185,INK);
    if(spec.plates){box(leg,x,.66,.14,.17,.2,.04,STEEL,{bw:.8});box(shin,x,.35,.14,.18,.24,.05,STEEL,{bw:.75});box(shin,x,.47,.15,.16,.08,.07,GREY);lit(shin,x,.34,.168,.03,.15,.012,a);}
    else{box(shin,x,.455,.128,.17,.12,.04,INK);lit(leg,out-m*.001,.775,.02,.012,.03,.17,b);}
    if(!greaves){
      box(shin,x,.265,0,.256,.075,.29,INK);box(foot,x,.125,.02,.248,.15,.31,spec.warm?trim:GREY);box(foot,x,.115,.165,.25,.1,.06,INK);box(foot,x,.188,.122,.15,.04,.13,spec.warm?0xe88ab4:PALE);
      lit(foot,x,.036,.03,.262,.034,.342,a);box(foot,x,.011,.03,.256,.022,.334,INK);lit(shin,out+m*.008,.265,0,.012,.03,.12,b);
    }
  }

  // ---------- 몸통 ----------
  const back=-.15,shirt=spec.shirt??INK;
  if(armor){ // 갑옷 안에 입는 얇은 옷. 등 무늬는 갑옷 뒤로 내보낸다.
    box('torso',0,1.09,0,.46,.56,.25,INK);box('torso',0,.83,0,.48,.1,.28,cloth);
  }else{
    box('torso',0,1.02,0,waist-.02,.4,deep-.04,shirt);
    // 앞을 살짝 연 재킷: 뒤판, 양옆, 앞자락 둘
    box('torso',0,1.2,back+.04,wide,.32,.1,cloth);box('torso',0,.97,back+.045,waist,.2,.09,cloth);
    for(const m of[-1,1]){
      box('torso',m*(wide/2-.045),1.2,.0,.09,.32,deep,cloth);box('torso',m*(waist/2-.04),.97,0,.08,.2,deep-.01,cloth);
      box('torso',m*(wide/2-.09),1.19,.115,.165,.3,.075,cloth,{bw:.92});box('torso',m*(waist/2-.075),.97,.115,.145,.18,.07,shade);
      lit('torso',m*(wide/2-.177),1.19,.158,.014,.3,.014,a);lit('torso',m*(waist/2-.151),.97,.152,.014,.18,.014,a);
      box('torso',m*(wide/2-.09),1.17,.158,.1,.085,.02,trim);
      if(spec.stripes)box('torso',m*(wide/2-.085),1.285,.158,.15,.03,.012,spec.id==='rider'?PALE:0xfff6c8);
    }
    lit('torso',wide/2-.09,1.195,.17,.05,.016,.01,b);
    box('torso',0,1.355,-.01,wide-.02,.05,deep-.02,shade);
    if(!spec.coat)box('torso',0,.875,0,waist+.03,.05,deep+.015,trim);
  }
  // 허리띠와 주머니
  box('torso',0,.825,0,.5,.06,.292,INK);lit('torso',0,.825,.15,.07,.036,.012,b);for(const m of[-1,1])box('torso',m*.175,.81,.155,.1,.09,.05,GREY);box('root',0,.79,0,.47,.08,.25,dark);
  if(spec.straps&&!armor){box('torso',0,1.13,.163,.05,.6,.02,INK,{rz:.72});box('torso',-.13,1.02,.18,.09,.07,.04,trim);box('torso',.0,1.13,.178,.07,.04,.016,STEEL,{rz:.72});}

  // 목깃: 머리카락 바깥에 서 있어서 고개를 돌려도 걸리지 않는다
  if(!armor){
    const h=spec.collar===2?.17:spec.collar?.12:.07,y=1.35+h/2;
    box('torso',0,y,-.252,.6,h,.035,cloth);lit('torso',0,1.35+h+.006,-.252,.604,.014,.04,a);
    for(const m of[-1,1]){box('torso',m*.293,y,-.09,.035,h,.34,cloth,{});lit('torso',m*.293,1.35+h+.006,-.09,.04,.014,.342,a);}
    box('torso',0,1.335,-.1,.6,.04,.34,shade);
    if(spec.hood){box('torso',0,1.33,-.265,.44,.17,.15,shade,{bw:.7,bd:.6,bz:.03});box('torso',0,1.4,-.275,.5,.06,.17,cloth);lit('torso',0,1.372,-.363,.42,.014,.01,b);}
  }

  // ---------- 팔 ----------
  for(const [k,m] of SIDES){
    const x=m*.345,arm='arm_'+k,fore='forearm_'+k,hand='hand_'+k,o=m*.13,w=girl?.225:.245;
    if(mech(k)){ // 기계 팔: 가는 뼈대에 판을 겹치고 관절마다 빛나는 고리
      box(arm,x,1.2,0,.13,.3,.14,GREY);box(arm,x+m*.012,1.245,0,.2,.14,.22,STEEL,{bw:.86,bd:.86});box(arm,x,1.1,0,.15,.12,.16,INK,{to:fore});
      lit(arm,x,1.15,0,.172,.022,.182,a);box(fore,x,.985,0,.2,.17,.22,STEEL,{bw:.82,bd:.82});box(fore,x+m*.1,.99,0,.03,.13,.1,GREY);lit(fore,x+m*.112,.99,0,.016,.09,.03,b);lit(fore,x,.888,0,.17,.02,.182,a);
      box(hand,x,.83,.005,.18,.1,.2,INK);box(hand,x+o*.72,.835,.0,.02,.07,.13,STEEL);
    }else{
      const bare=spec.vest,sleeve=bare?shirt:cloth,p=spec.puff?1.13:1;
      box(arm,x,1.22,0,w*p,.25,.25*p,sleeve,{bw:p>1?.9:1,bd:p>1?.9:1});box(arm,x,1.1,0,w*.9,.12,.225,shade,{to:fore});box(fore,x,.98,0,w*1.02*p,.18,.255*p,sleeve,{bw:.9,bd:.9});
      if(p>1){lit(arm,x,1.225,0,w*p*.985+.012,.016,.25*p*.975+.012,a);box(fore,x,.905,0,w*.95,.04,.24,trim);}
      else{lit(arm,x+m*(w/2+.002),1.21,0,.012,.2,.022,a);lit(fore,x+m*(w/2+.004),.98,0,.012,.13,.022,a);box(fore,x,.9,0,w*1.03,.045,.262,trim);}
      if(spec.stripes)box(arm,x,1.15,0,w+.012,.035,.262,spec.id==='rider'?PALE:0xfff6c8);
      box(hand,x,.83,0,.2,.115,.225,INK);box(hand,x+m*.1,.84,0,.014,.06,.12,trim);if(k==='L'){box(fore,x+m*.02,.965,.115,.15,.1,.06,INK);lit(fore,x+m*.02,.965,.148,.115,.066,.012,b);}
    }
    if(!armor){box(arm,x+m*.004,1.35,0,w*(spec.pads?1.12:1)+.01,spec.pads?.085:.045,spec.pads?.3:.262,spec.pads?(spec.id==='rider'?PALE:trim):mech(k)?cloth:shade);
      if(mech(k))box(arm,x,1.305,0,w,.07,.255,cloth);
      if(spec.pads)lit(arm,x+m*.004,1.302,0,w*1.12+.016,.014,.306,a);}
  }

  // ---------- 긴 코트의 자락: 위는 몸통, 아래는 허벅지를 따라가서 뛰거나 앉아도 다리가 뚫고 나오지 않는다 ----------
  if(spec.coat)for(const [k,m] of SIDES){
    const leg='leg_'+k;
    box('torso',m*.128,.63,-.165,.25,.46,.035,cloth,{to:leg,bw:1.06,bz:-.045});box('torso',m*.262,.63,-.03,.03,.46,.3,cloth,{to:leg,bd:1.16,bz:-.022});
    lit(leg,m*.128,.412,-.212,.268,.018,.04,a);lit(leg,m*.264,.412,-.055,.036,.018,.345,a);
    box('torso',m*.2,.63,.14,.13,.46,.03,shade,{to:leg,bz:.02});lit('torso',m*.012,.63,-.19,.012,.44,.012,b,{to:leg,bz:-.045});
  }

  // ---------- 등: 뒤에서 볼 때 가장 먼저 보이는 큰 네온 무늬 ----------
  let face_=armor?-.235:back-.012;const y=armor?1.12:spec.hood?1.08:1.13,size=spec.hood?.037:.041;
  if(spec.pack==='box'){box('torso',0,1.1,face_-.09,.5,.46,.2,cloth);box('torso',0,1.31,face_-.09,.52,.05,.22,INK);box('torso',0,.895,face_-.09,.52,.05,.22,INK);for(const m of[-1,1]){box('torso',m*.21,1.1,face_-.193,.03,.38,.012,0xfff6c8);lit('torso',m*.256,1.1,face_-.09,.012,.26,.05,b);}face_-=.185;}
  else if(spec.pack==='flat'||spec.pack==='tanks'||spec.pack==='fins'){
    box('torso',0,y,face_-.03,.4,.42,.07,GREY,{bw:.9});face_-=.062;
    for(const m of[-1,1]){
      if(spec.pack==='tanks'){box('torso',m*.232,1.1,face_+.02,.09,.36,.1,STEEL);box('torso',m*.232,1.3,face_+.02,.06,.05,.07,INK);lit('torso',m*.232,1.02,face_+.02,.1,.03,.11,b);lit('torso',m*.232,1.18,face_+.02,.1,.03,.11,b);}
      if(spec.pack==='fins'){box('torso',m*.28,1.16,face_+.0,.16,.09,.035,PALE,{rz:m*.5,bw:.7});lit('torso',m*.285,1.115,face_,.17,.02,.04,a,{rz:m*.5});box('torso',m*.25,1.0,face_+.0,.12,.07,.035,trim,{rz:m*.3,bw:.7});}
      if(spec.pack==='flat')lit('torso',m*.206,y,face_+.03,.014,.3,.05,b);
    }
  }
  box('torso',0,y,face_-.006,size*9+.03,size*9+.03,.02,INK);face_-=.022;
  SIGNS[spec.sign].forEach((row,r)=>{for(let i=0;i<9;){const ch=row[i];let n=1;while(row[i+n]===ch)n++;if(ch!=='.')lit('torso',(4-i-(n-1)/2)*size,y+(4-r)*size,face_,n*size,size,.02,ch==='#'?a:b);i+=n;}});
  if(spec.pack==='low'){box('torso',0,.87,back-.035,.3,.09,.1,GREY);for(const x of[-.09,0,.09])lit('torso',x,.87,back-.088,.05,.03,.012,x?b:a);}
  if(spec.cable)for(const m of[-1,1]){box('torso',m*.2,1.1,back-.02,.03,.4,.04,INK);lit('torso',m*.2,1.02,back-.045,.018,.2,.012,b);}
  if(spec.antenna){box('torso',.2,1.2,back-.05,.05,.34,.06,GREY);box('torso',.2,1.5,-.29,.016,.36,.016,STEEL);lit('torso',.2,1.69,-.29,.035,.035,.035,a);}

  // ---------- 머리 ----------
  if(!helmet){
    const tall=Math.max(1.945,...hair.map(h=>h.max.y)),front=.232;
    const cups=(r,glow)=>{for(const m of[-1,1]){box('head',m*.302,1.665,-.01,.05,r*2,r*2,INK);box('head',m*.332,1.665,-.01,.025,r*1.5,r*1.5,GREY);lit('head',m*.346,1.665,-.01,.012,r,r,glow);box('head',m*.3,(1.7+tall)/2,-.01,.03,tall-1.66,.06,INK);}box('head',0,tall+.02,-.01,.63,.035,.07,INK);};
    if(spec.head==='band'){box('head',0,1.8,front+.01,.58,.1,.05,INK);lit('head',0,1.8,front+.037,.5,.05,.012,a);lit('head',.19,1.8,front+.041,.06,.05,.012,b);for(const m of[-1,1]){box('head',m*.292,1.8,.05,.03,.07,.38,INK);box('head',m*.305,1.76,0,.03,.15,.14,GREY);lit('head',m*.322,1.76,0,.01,.08,.05,a);}box('head',0,1.8,-.237,.6,.07,.03,INK);}
    if(spec.head==='headset'){cups(.075,a);box('head',-.3,1.57,.1,.022,.022,.2,INK);box('head',-.25,1.53,.225,.12,.022,.022,INK);lit('head',-.185,1.53,.23,.035,.035,.035,b);}
    if(spec.head==='phones'){cups(.115,a);for(const m of[-1,1]){lit('head',m*.33,1.665,-.01,.012,.19,.19,b);}lit('head',0,tall+.041,-.01,.45,.012,.03,a);}
    if(spec.head==='cat'){cups(.08,b);for(const m of[-1,1]){box('head',m*.19,tall+.09,-.01,.05,.13,.07,trim,{bw:3.2,rz:-m*.12});lit('head',m*.19,tall+.082,.024,.018,.075,.014,a,{bw:4,rz:-m*.12});lit('head',m*.19,tall+.082,-.046,.018,.075,.014,a,{bw:4,rz:-m*.12});}}
    if(spec.head==='goggles'){box('head',0,1.82,.02,.575,.05,.5,trim);for(const m of[-1,1]){box('head',m*.115,1.82,front+.045,.19,.13,.06,STEEL);lit('head',m*.115,1.82,front+.078,.13,.075,.012,m<0?a:b);}}
    if(spec.head==='eye'){ // 오른쪽 눈둘레의 기계 테. 눈은 그대로 보인다.
      const x=-.115,z=.214;for(const m of[-1,1]){box('head',x+m*.078,1.665,z,.022,.15,.03,GREY);box('head',x,1.665+m*.072,z,.17,.02,.03,GREY);}lit('head',x+.078,1.665,z+.017,.012,.1,.01,a);lit('head',x,1.592,z+.017,.12,.012,.01,a);box('head',-.27,1.665,.09,.04,.13,.26,GREY);lit('head',-.294,1.665,.09,.012,.05,.18,a);lit('head',-.17,1.53,.206,.014,.07,.01,b);lit('head',-.145,1.502,.206,.06,.014,.01,b);}
    if(spec.head==='scouter'){box('head',.3,1.68,.04,.05,.17,.2,GREY);lit('head',.328,1.68,.02,.012,.08,.1,b);box('head',.292,1.68,.19,.022,.04,.16,INK);box('head',.17,1.745,.262,.24,.022,.022,INK);lit('head',.15,1.68,.262,.17,.1,.01,a);lit('head',-.27,1.6,.0,.03,.05,.1,b);}
    // 머리카락의 네온 줄: 앞머리 한 가닥에서 정수리를 넘어 뒤통수까지 이어진다
    const streak=a===b?a:[b,a][face%2],strip=(h,x0,x1,side)=>{const cx=(x0+x1)/2,w=x1-x0,{min,max}=h;if(side==='top')lit('head',cx,max.y+.001,(min.z+max.z)/2,w,.012,max.z-min.z+.01,streak);else lit('head',cx,(min.y+max.y)/2,side==='front'?max.z+.001:min.z-.001,w,max.y-min.y+.004,.012,streak);};
    if(hair.length===2){for(const h of hair){strip(h,.07,.15,'top');strip(h,.07,.15,'front');strip(h,.07,.15,'back');}}
    else if(hair.length){
      const pick=hair[4+[1,3,0,4][face%4]],x0=pick.min.x+.008,x1=pick.max.x-.008;strip(pick,x0,x1,'front');strip(hair[0],x0,x1,'top');strip(hair[1],x0,x1,'back');
      for(const h of hair.slice(9)){if(h.max.y>1.95){const m=Math.max(x0,h.min.x),n=Math.min(x1,h.max.x);if(n-m>.02){strip(h,m,n,'top');strip(h,m,n,'front');strip(h,m,n,'back');}}
        else for(const t of[.25,.6]){const c=h.min.clone().add(h.max).multiplyScalar(.5);lit('head',c.x,h.min.y+(h.max.y-h.min.y)*t,c.z,h.max.x-h.min.x+.012,.03,h.max.z-h.min.z+.012,t<.5?streak:a);}}
      // 옆머리를 짧게 민 자리의 빛나는 선
      if(!girl&&/eye|scouter|band|goggles/.test(spec.head))for(const h of hair.slice(2,4)){const m=Math.sign(h.min.x+h.max.x),x=m>0?h.max.x:h.min.x;for(const [i,len]of[.2,.13].entries())lit('head',x+m*.001,h.min.y+.035+i*.04,-.08+i*.03,.01,.013,len,streak);}
    }
  }
  return {solid:s.build(),glow:l.build()};
}

const sewn=new Map();
// 머리카락은 상자 여러 개로 되어 있다. 상자마다 차지하는 자리를 모델 좌표로 돌려준다.
function locks(mesh){
  if(!mesh)return [];const {position:p}=mesh.geometry.attributes,at=mesh.geometry.index,home=[...Array(p.count).keys()],same=new Map(),list=new Map(),v=new T.Vector3(),find=i=>{while(home[i]!==i)i=home[i]=home[home[i]];return i;};
  for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>n.toFixed(4)).join();if(same.has(key))home[find(i)]=find(same.get(key));else same.set(key,i);}
  const count=at?at.count:p.count,vertex=i=>at?at.getX(i):i;for(let i=0;i<count;i+=3)for(const k of[1,2])home[find(vertex(i))]=find(vertex(i+k));
  for(let i=0;i<p.count;i++){const root=find(i);if(!list.has(root))list.set(root,new T.Box3());list.get(root).expandByPoint(v.set(p.getX(i),p.getZ(i),-p.getY(i)));}
  return [...list.values()];
}
// 파일 속 모델은 위가 +z, 앞이 -y다. 옷은 위 +y, 앞 +z로 지었으므로 묶을 때 돌려 준다.
const UPRIGHT=new T.Matrix4().makeRotationX(Math.PI/2);
// 원래 옷(Tint_, Base_Body)을 감추고 같은 뼈대에 새 옷을 입힌다.
export class Outfit{
  constructor(actor,pairs,glow){
    this.actor=actor;this.pairs=pairs;const body=actor.meshes.find(m=>/^Tint_Body/.test(m.name));this.hidden=actor.meshes.filter(m=>/^(Tint_|Base_Body)/.test(m.name));
    const bones=body.skeleton.bones.map(b=>b.name.replace(/_\d+$/,''));this.index=name=>{const i=bones.indexOf(name);if(i<0)throw Error('Unknown bone '+name);return i;};
    const make=(name,material)=>{const m=new T.SkinnedMesh(new T.BufferGeometry(),material);m.name=name;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;m.position.copy(body.position);m.quaternion.copy(body.quaternion);m.scale.copy(body.scale);body.parent.add(m);m.bind(body.skeleton,body.bindMatrix.clone().multiply(UPRIGHT));return m;};
    this.solid=make('Outfit_Solid',pairs.plain.basic);this.glow=make('Outfit_Glow',glow);
  }
  wear(look,gear={}){
    const flags={helmet:gear.head>0,armor:gear.chest>0,greaves:gear.feet>0},key=[look.color,look.face,+flags.helmet,+flags.armor,+flags.greaves].join();
    for(const m of this.hidden)m.visible=false;if(key===this.key)return;this.key=key;
    if(!sewn.has(key)){const two=String(look.face).padStart(2,'0'),hair=this.actor.meshes.find(m=>m.name.startsWith(`Hair_${two}_`));sewn.set(key,sew(this.index,OUTFITS[look.color],look.face,flags.helmet?[]:locks(hair),flags));}
    const g=sewn.get(key);this.solid.geometry=g.solid;this.glow.geometry=g.glow;
  }
  shade(high,hit){const p=hit?this.pairs.flash:this.pairs.plain;this.solid.material=high?p.high:p.basic;}
}
