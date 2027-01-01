// arcade.js — 라이트 시티의 놀이 세 가지. 네온 러너(뛰어넘기), 보안 해킹(순서 외우기), 네온 댄스(박자 맞추기). 캔버스 한 장에 그리고, 끝나면 onEnd(점수)를 부른다.
const TOUCH=globalThis.matchMedia?.('(pointer:coarse)').matches;
const W=640,H=300,CY='#26e2ff',PK='#ff2e92',YE='#ffdc1c',VI='#a65cff',BG='#10122a',WHITE='#f4f2ff',FONT='"Do Hyeon","Malgun Gothic",sans-serif';
const text=(c,s,x,y,size,color=WHITE,align='center')=>{c.font=`${size}px ${FONT}`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);};
class Game{
  constructor({onEnd,sound}){
    Object.assign(this,{onEnd,sound,score:0,over:false,started:false,time:0});const cv=this.canvas=document.createElement('canvas');cv.width=W*2;cv.height=H*2;cv.className='arcade';cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label',this.label);this.c=cv.getContext('2d');this.c.scale(2,2);
    this.down=e=>{if(e.repeat)return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();e.stopPropagation();this.begin()||this.key(e.code);}};this.tap=e=>{e.preventDefault();const r=cv.getBoundingClientRect();this.begin()||this.point((e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H);};
    document.addEventListener('keydown',this.down,true);cv.addEventListener('pointerdown',this.tap);this.last=performance.now();const loop=now=>{if(this.gone)return;const dt=Math.min(.05,(now-this.last)/1000);this.last=now;if(this.started&&!this.over){this.time+=dt;this.step(dt);}this.draw();if(!this.started)this.cover();this.frame=requestAnimationFrame(loop);};this.frame=requestAnimationFrame(loop);
  }
  begin(){if(this.over)return true;if(!this.started){this.started=true;this.sound('switch');return true;}return false;}
  end(){if(this.over)return;this.over=true;this.onEnd(this.score);}
  stop(){this.gone=true;cancelAnimationFrame(this.frame);document.removeEventListener('keydown',this.down,true);}
  cover(){const c=this.c;c.fillStyle='#0b0d20d0';c.fillRect(0,0,W,H);text(c,this.title,W/2,H/2-34,44,YE);text(c,this.help,W/2,H/2+14,20);text(c,'누르면 시작해요',W/2,H/2+54,18,CY);}
  back(){const c=this.c;c.fillStyle=BG;c.fillRect(0,0,W,H);}
}
// 지붕 위를 달리며 틈과 드론을 뛰어넘는다. 공중에서 한 번 더 뛸 수 있다.
class Runner extends Game{
  get label(){return '네온 러너 게임 화면';}get title(){return '네온 러너';}get help(){return (TOUCH?'화면을':'Space나 화면을')+' 눌러 뛰어요. 공중에서 한 번 더 뛸 수 있어요';}
  constructor(o){super(o);this.y=0;this.v=0;this.jumps=0;this.x=0;this.roofs=[{x:-60,w:760,h:96}];this.things=[];this.coins=0;}
  key(){this.jump();}point(){this.jump();}
  jump(){if(this.jumps<2){this.v=this.jumps?370:430;this.jumps++;this.air=true;this.sound('jump');}}
  step(dt){
    const speed=250+Math.min(260,this.time*7);this.x+=speed*dt;let end=this.roofs.at(-1);while(end.x+end.w<this.x+W+200){const gap=70+Math.random()*Math.min(150,60+this.time*3),h=Math.max(60,Math.min(150,end.h+(Math.random()-.5)*70)),w=260+Math.random()*300,r={x:end.x+end.w+gap,w,h};this.roofs.push(r);
      if(Math.random()<.65)this.things.push({x:r.x+w*(.4+Math.random()*.35),y:h+(Math.random()<.35?64:0),kind:'bot'});for(let i=0;i<4;i++)this.things.push({x:r.x+30+i*26,y:h+44+Math.sin(i)*12,kind:'coin'});end=r;}
    this.roofs=this.roofs.filter(r=>r.x+r.w>this.x-60);this.things=this.things.filter(t=>t.x>this.x-40&&!t.got);
    const me=this.x+110,roof=this.roofs.find(r=>me+12>r.x&&me-12<r.x+r.w),was=this.y;this.v-=1150*dt;this.y+=this.v*dt;if(this.started===true&&this.first===undefined){this.first=1;this.y=96;this.v=0;}
    if(roof&&this.v<=0&&was>=roof.h-14&&this.y<=roof.h){this.y=roof.h;this.v=0;this.jumps=0;}else if(!this.jumps&&this.v<-60)this.jumps=1;
    for(const t of this.things){const dx=Math.abs(t.x-me),dy=t.y+12-(this.y+20);if(t.kind==='coin'){if(dx<20&&Math.abs(dy)<30){t.got=true;this.coins++;this.sound('xp');}}else if(dx<20&&Math.abs(dy)<26){this.sound('crash');this.end();}}
    this.score=Math.floor(this.x/10)+this.coins*10;if(this.y<-30||roof&&this.y<roof.h-16){this.sound('refuse');this.end();}
  }
  draw(){
    this.back();const c=this.c;for(const [k,col,n]of[[.12,'#1b1d44',9],[.3,'#272a5e',7]])for(let i=0;i<n+2;i++){const w=W/n,x=((i*w-this.x*k)%(W+w*2)+W+w*2)%(W+w*2)-w,h=90+((i*53)%7)*18;c.fillStyle=col;c.fillRect(x,H-h,w-8,h);c.fillStyle=i%2?'#ff2e9255':'#26e2ff55';for(let j=0;j<5;j++)c.fillRect(x+10+(j*17)%(w-26),H-h+12+j*14,8,4);}
    for(const r of this.roofs){const x=r.x-this.x;c.fillStyle='#3b3f78';c.beginPath();c.roundRect(x,H-r.h,r.w,r.h+20,8);c.fill();c.fillStyle=PK;c.fillRect(x+4,H-r.h,r.w-8,5);c.fillStyle='#ffd28a88';for(let i=14;i<r.w-20;i+=34)c.fillRect(x+i,H-r.h+22,14,20);}
    for(const t of this.things){const x=t.x-this.x,y=H-t.y-14;if(t.kind==='coin'){c.fillStyle=YE;c.beginPath();c.arc(x,y,7,0,7);c.fill();}else{c.fillStyle='#e8385c';c.beginPath();c.roundRect(x-14,y-12,28,26,9);c.fill();c.fillStyle=CY;c.fillRect(x-9,y-5,18,7);}}
    const x=110,y=H-(this.first?this.y:96),run=this.jumps?0:Math.sin(this.time*18)*9;c.strokeStyle=CY;c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(x,y-20);c.lineTo(x+run,y-2);c.moveTo(x,y-20);c.lineTo(x-run,y-2);c.stroke();c.strokeStyle=YE;c.lineWidth=11;c.beginPath();c.moveTo(x,y-22);c.lineTo(x+3,y-38);c.stroke();c.fillStyle='#ffe0c8';c.beginPath();c.arc(x+5,y-50,10,0,7);c.fill();c.fillStyle=PK;c.beginPath();c.arc(x+2,y-54,11,2.6,6.1);c.fill();text(c,`${this.score}점`,W-16,24,24,WHITE,'right');
  }
}
// 불이 켜진 순서를 외웠다가 그대로 누른다. 한 단계마다 하나씩 길어진다.
class Hack extends Game{
  get label(){return '보안 해킹 게임 화면';}get title(){return '보안 해킹';}get help(){return `불이 켜지는 순서를 외워서 ${TOUCH?'':'방향키나 '}단추로 똑같이 누르세요`;}
  constructor(o){super(o);this.list=[];this.at=0;this.lit=-1;this.wait=.6;this.show=0;this.mode='next';this.tiles=[[W/2-75,H/2+50,CY,'왼쪽'],[W/2,H/2-25,PK,'위'],[W/2+75,H/2+50,YE,'오른쪽'],[W/2,H/2+100,VI,'아래']];}
  key(code){const i={ArrowLeft:0,KeyA:0,ArrowUp:1,KeyW:1,ArrowRight:2,KeyD:2,ArrowDown:3,KeyS:3}[code];if(i!==undefined)this.press(i);}
  point(x,y){const i=this.tiles.findIndex(([a,b])=>Math.abs(x-a)+Math.abs(y-b)<56);if(i>=0)this.press(i);}
  press(i){if(this.mode!=='play'||this.over)return;this.lit=i;this.glow=.22;if(i!==this.list[this.at]){this.sound('refuse');this.end();return;}this.sound('switch');this.left=6;if(++this.at===this.list.length){this.score=this.list.length;this.sound('xp');this.mode='next';this.wait=.8;}}
  step(dt){
    if(this.glow>0&&(this.glow-=dt)<=0)this.lit=-1;if(this.mode==='play'){if((this.left-=dt)<=0)this.end();return;}if((this.wait-=dt)>0)return;
    if(this.mode==='next'){this.list.push(Math.floor(Math.random()*4));this.mode='show';this.show=0;this.wait=.2;return;}
    if(this.show<this.list.length){this.lit=this.list[this.show++];this.glow=Math.max(.16,.42-this.list.length*.02);this.wait=this.glow+.12;this.sound('switch');}else{this.mode='play';this.at=0;this.left=6;}
  }
  draw(){this.back();const c=this.c;c.strokeStyle='#2a2e66';c.lineWidth=2;for(let i=0;i<8;i++){c.beginPath();c.moveTo(0,20+i*40);c.lineTo(90+i*14,20+i*40);c.lineTo(130+i*14,60+i*26);c.stroke();c.beginPath();c.moveTo(W,20+i*40);c.lineTo(W-90-i*14,20+i*40);c.lineTo(W-130-i*14,60+i*26);c.stroke();}
    this.tiles.forEach(([x,y,col],i)=>{c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=this.lit===i?col:'#232650';c.strokeStyle=col;c.lineWidth=5;c.beginPath();c.roundRect(-33,-33,66,66,12);c.fill();c.stroke();c.restore();text(c,'◀▲▶▼'[i],x,y,24,this.lit===i?BG:col);});
    text(c,`${this.list.length||1}단계`,60,26,24);text(c,this.mode==='play'?'이제 따라 누르세요':'잘 보세요',W/2,26,22,this.mode==='play'?YE:CY);if(this.mode==='play'){c.fillStyle=PK;c.fillRect(0,H-6,W*this.left/6,6);}}
}
// 네 줄로 내려오는 빛을 줄에 닿는 순간 누른다. 45초
class Dance extends Game{
  get label(){return '네온 댄스 게임 화면';}get title(){return '네온 댄스';}get help(){return TOUCH?'빛이 아래 칸에 닿을 때 그 줄을 누르세요':'빛이 아래 줄에 닿을 때 왼쪽, 아래, 위, 오른쪽 방향키를 누르세요';}
  constructor(o){super(o);const beat=60/126;this.notes=[];let last=-1;for(let t=1.6,i=0;t<43;t+=beat*(i++%8>5&&t>14?.5:1)){let k=Math.floor(Math.random()*4);if(k===last)k=(k+1)%4;last=k;this.notes.push({t,k});if(t>24&&i%8===0)this.notes.push({t,k:(k+2)%4});}this.combo=0;this.flash=[0,0,0,0];this.word='';this.beat=0;}
  key(code){const i={ArrowLeft:0,KeyA:0,ArrowDown:1,KeyS:1,ArrowUp:2,KeyW:2,ArrowRight:3,KeyD:3}[code];if(i!==undefined)this.press(i);}
  point(x){this.press(Math.max(0,Math.min(3,Math.floor((x-160)/80))));}
  press(k){this.flash[k]=.15;const n=this.notes.find(n=>!n.hit&&n.k===k&&Math.abs(n.t-this.time)<.17);if(!n){this.combo=0;return;}n.hit=true;const good=Math.abs(n.t-this.time)<.075;this.combo++;this.score+=Math.round((good?60:30)*(1+Math.min(1,this.combo/40)));this.word=good?'딱 맞았어요':'좋아요';this.mark=.4;this.sound('hit');}
  step(dt){for(let i=0;i<4;i++)this.flash[i]=Math.max(0,this.flash[i]-dt);this.mark=Math.max(0,(this.mark??0)-dt);const b=Math.floor(this.time*2.1);if(b!==this.beat){this.beat=b;this.sound('beat');}for(const n of this.notes)if(!n.hit&&!n.miss&&n.t<this.time-.17){n.miss=true;this.combo=0;this.word='놓쳤어요';this.mark=.4;}if(this.time>45)this.end();}
  draw(){this.back();const c=this.c,col=[CY,VI,PK,YE],pulse=1-(this.time*2.1%1);for(const s of[0,1]){c.fillStyle=s?PK:CY;c.globalAlpha=.1+.22*pulse;c.beginPath();c.moveTo(s?W-40:40,0);c.lineTo(s?W-150:150,H);c.lineTo(s?W+80:-80,H);c.fill();}c.globalAlpha=1;
    for(let k=0;k<4;k++){const x=160+k*80;c.fillStyle=this.flash[k]?col[k]+'66':'#1b1e46';c.fillRect(x+3,0,74,H);c.strokeStyle=col[k];c.lineWidth=4;c.beginPath();c.roundRect(x+10,H-56,60,34,10);c.stroke();text(c,'◀▼▲▶'[k],x+40,H-39,18,col[k]);}
    for(const n of this.notes){if(n.hit||n.miss)continue;const y=H-39-(n.t-this.time)*230;if(y<-20||y>H+20)continue;c.fillStyle=col[n.k];c.beginPath();c.roundRect(160+n.k*80+10,y-14,60,28,10);c.fill();}
    text(c,`${this.score}점`,W-14,26,24,WHITE,'right');if(this.combo>2)text(c,`${this.combo}번 연속`,14,26,20,YE,'left');if(this.mark)text(c,this.word,W/2,H/2-30,26,WHITE);c.fillStyle=CY;c.fillRect(0,0,W*Math.min(1,this.time/45),4);}
}
export const play=(id,o)=>new({run:Runner,hack:Hack,dance:Dance}[id])(o);
