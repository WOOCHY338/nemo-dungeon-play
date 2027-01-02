// touch.js — 휴대폰과 태블릿의 손가락 조작. 왼쪽 스틱으로 움직이고, 빈 곳을 밀어 둘러보고, 오른쪽 단추로 싸운다.
// 규칙은 키보드와 똑같다. 여기서는 어떤 키가 눌렸는지만 onKey로 알려 준다.
const mq=q=>!!globalThis.matchMedia?.(q).matches;
// 손가락만 있는 기기인지. 주소 뒤에 ?touch=1을 붙이면 컴퓨터에서도 본다.
export const touchOnly=()=>mq('(any-pointer:coarse)')&&!mq('(any-pointer:fine)')||new URLSearchParams(location.search).has('touch');
const LOOK_KEY='nd_touch_look',REACH=46,DEAD=.24,RUN=.86;
// 스틱이 기운 쪽을 여덟 방향의 키로 바꾼다. 끝까지 밀면 달린다. x는 오른쪽, y는 아래쪽이고 크기는 0~1이다.
export function stickKeys(x,y){
  const far=Math.hypot(x,y),out={forward:false,back:false,left:false,right:false,sprint:false};if(far<DEAD)return out;
  const a=Math.atan2(x,-y),part=Math.PI/8;out.forward=Math.abs(a)<part*3;out.back=Math.abs(a)>part*5;out.right=a>part&&a<part*7;out.left=a<-part&&a>-part*7;out.sprint=far>RUN&&!out.back;return out;
}
const BUTTONS=[['attack','공격'],['charge','모아치기'],['dash','대시'],['jump','뛰기']];
export class Touch{
  // onKey(이름, 눌림), onLook(가로, 세로), onMenu()
  constructor({root,onKey,onLook,onMenu,onView=()=>{},store=(()=>{try{return localStorage;}catch{return null;}})()}){
    Object.assign(this,{onKey,onLook,store});this.on=false;this.speed=1;try{this.speed=Math.min(2,Math.max(.4,Number(store?.getItem(LOOK_KEY))||1));}catch{}
    const make=(cls,text='',tag='div')=>Object.assign(document.createElement(tag),{className:cls,textContent:text});
    this.root=make('touch');this.look=make('touch-look');this.zone=make('touch-move');this.ring=make('touch-ring');this.knob=make('touch-knob');this.ring.append(this.knob);this.zone.append(this.ring);this.root.append(this.look,this.zone);
    this.buttons={};for(const [key,text] of BUTTONS){const b=this.buttons[key]=make('touch-button touch-'+key,'','button');b.type='button';b.append(make('',text,'span'));this.root.append(b);this.hold(b,key);}
    this.menu=make('touch-menu','Ⅱ','button');this.menu.type='button';this.menu.setAttribute('aria-label','멈추기');this.menu.addEventListener('click',onMenu);this.root.append(this.menu);
    this.eye=make('touch-menu touch-view','시점','button');this.eye.type='button';this.eye.addEventListener('click',onView);this.root.append(this.eye);this.tilt=null; // tilt는 스틱이 기운 정도(-1~1). 놓으면 null
    root.prepend(this.root);this.stick();this.slide(this.look);
    this.root.addEventListener('contextmenu',e=>e.preventDefault());
  }
  setSpeed(v){this.speed=v;try{this.store?.setItem(LOOK_KEY,String(v));}catch{}}
  // 한 손가락을 끝까지 따라간다. 다른 손가락은 다른 곳에서 따로 움직인다.
  track(el,{down,move,up}){
    let id=null,x=0,y=0;const end=e=>{if(e.pointerId!==id)return;id=null;up?.();};
    el.addEventListener('pointerdown',e=>{if(id!==null)return;e.preventDefault();id=e.pointerId;x=e.clientX;y=e.clientY;try{el.setPointerCapture(id);}catch{}down?.(e);});
    el.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;move?.(e,e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY;});
    for(const type of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,end);
    (this.drops??=[]).push(()=>{if(id===null)return;id=null;up?.();});
  }
  turn(dx,dy){this.onLook(dx*this.speed*2.1,dy*this.speed*1.7);}
  slide(el){this.track(el,{move:(e,dx,dy)=>this.turn(dx,dy)});}
  // 단추를 누른 채 밀어도 시점이 돌아간다. 때리면서 몬스터를 따라 볼 수 있다.
  hold(el,key){this.track(el,{down:()=>{el.classList.add('down');this.onKey(key,true);},move:(e,dx,dy)=>this.turn(dx,dy),up:()=>{el.classList.remove('down');this.onKey(key,false);}});}
  // 스틱은 손가락이 닿은 자리에 생긴다
  stick(){
    let cx=0,cy=0;const send=k=>{for(const [name,on] of Object.entries(k))this.onKey(name,on);};
    this.track(this.zone,{
      down:e=>{const b=this.zone.getBoundingClientRect(),gap=REACH+8;cx=Math.min(b.right-gap,Math.max(b.left+gap,e.clientX));cy=Math.min(b.bottom-gap,Math.max(b.top+gap,e.clientY));this.ring.style.left=cx-b.left+'px';this.ring.style.top=cy-b.top+'px';this.ring.classList.add('down');},
      move:e=>{let x=(e.clientX-cx)/REACH,y=(e.clientY-cy)/REACH;const far=Math.hypot(x,y);if(far>1){x/=far;y/=far;}this.knob.style.transform=`translate(${x*REACH}px,${y*REACH}px)`;const k=stickKeys(x,y);this.tilt=Math.hypot(x,y)<DEAD?null:{x,y};this.ring.classList.toggle('run',k.sprint);send(k);},
      up:()=>{this.tilt=null;this.ring.classList.remove('down','run');this.ring.style.left=this.ring.style.top=this.knob.style.transform='';send(stickKeys(0,0));}
    });
  }
  // 창이 열리거나 멈추면 누르고 있던 것을 모두 놓는다
  release(){for(const drop of this.drops)drop();}
  // 타고 있는 것에 따라 단추 이름이 바뀐다
  update(ride,charge,wait){
    if(ride!==this.ride){this.ride=ride;this.root.dataset.ride=ride;const fly=ride==='car'||ride==='sub';this.buttons.jump.firstChild.textContent=fly?'위로':'뛰기';this.buttons.dash.firstChild.textContent=fly?'아래로':'대시';this.buttons.attack.firstChild.textContent=ride==='boat'||ride==='sub'?'포':'공격';}
    this.buttons.charge.style.setProperty('--fill',charge.toFixed(2));this.buttons.dash.style.setProperty('--fill',ride?0:wait.toFixed(2));
  }
}
