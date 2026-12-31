// story-view.js — 이야기 창. 장면의 글을 한 쪽씩 넘기고, 그림은 여기서 코드로 그린다. 언제 무엇을 보여 줄지는 main.js가 정한다.
import { reducedMotion } from './effects.js';
const $=id=>document.getElementById(id);
const W=320,H=150,CY='#26e2ff',PK='#ff3d96',YE='#fade34',GR='#7df0c8',WH='#eef4ff',INK='#070817',PLATE='#0f1230';
const ME={coat:'#2ba4d4',legs:'#1d2357',hair:'#5b3a2e',eye:INK},ZERO={coat:'#c22a7c',legs:'#33123f',hair:'#dfe6ff',eye:PK};
const WAIT=350; // 창이 열리거나 고르는 단추가 나온 바로 뒤의 누름은 무시한다. 싸우던 손이 장면을 넘기지 않게 한다.

// ---------- 그림 도구: 320x150 칸. 사람과 로봇은 외곽선이 있는 만화 모양이다 ----------
const rand=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);};
const box=(c,x,y,w,h,color,a=1)=>{c.globalAlpha=a;c.fillStyle=color;c.fillRect(x,y,w,h);c.globalAlpha=1;};
const frame=(c,x,y,w,h,color)=>{c.strokeStyle=color;c.lineWidth=1.5;c.strokeRect(x,y,w,h);};
const sky=(c,top,low)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,top);g.addColorStop(1,low);c.fillStyle=g;c.fillRect(0,0,W,H);};
const glow=(c,x,y,r,color,a=.5)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');c.globalAlpha=a;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1;};
const poly=(c,color,a,...p)=>{c.globalAlpha=a;c.fillStyle=color;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.fill();c.globalAlpha=1;};
const word=(c,text,x,y,size,color)=>{c.font=`800 ${size}px "Malgun Gothic",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y);};
const stars=(c,n,low)=>{for(let i=0;i<n;i++)box(c,rand(i)*W,rand(i+50)*low,1.2,1.2,WH,.3+rand(i+90)*.6);};
// 건물 줄. shift를 바꾸면 옆으로 흐른다.
const city=(c,seed,ground,min,max,color,shift=0,lit=.35)=>{const n=12,w=32,all=n*w;for(let i=0;i<n;i++){const x=((i*w-shift)%all+all)%all-w,h=min+rand(seed+i)*(max-min);box(c,x,ground-h,w-3,h,color);
  for(let a=0;a<4;a++)for(let b=0;b<h/9-1;b++)if(rand(seed+i*41+a*7+b*3)<lit)box(c,x+4+a*6,ground-h+5+b*9,3,4,[CY,PK,YE][Math.floor(rand(i+a+b+seed)*3)],.75);}};
// 사람: x는 가운데, y는 발바닥, k는 크기. step은 걷는 박자, arms는 'up'|'hold'|''.
const dark=(h,k=.32)=>{const n=parseInt(h.slice(1),16),t=[42,16,64];return '#'+[16,8,0].map((b,i)=>Math.round((n>>b&255)*(1-k)+t[i]*k).toString(16).padStart(2,'0')).join('');};
// 만화 도형: 굵은 외곽선, 밝은 면
const toon=(c,x,y,k)=>{const at=(p)=>{c.beginPath();p.forEach((q,i)=>{const [a,b,e,f]=q;if(!i)c.moveTo(x+a*k,y+b*k);else if(e===undefined)c.lineTo(x+a*k,y+b*k);else c.quadraticCurveTo(x+a*k,y+b*k,x+e*k,y+f*k);});};
  return {fill(p,color,line=1.1){at(p);c.closePath();if(line){c.strokeStyle=INK;c.lineWidth=line*k*1.5;c.lineJoin='round';c.stroke();}c.fillStyle=color;c.fill();},stroke(p,color,w){at(p);c.lineCap=c.lineJoin='round';c.strokeStyle=INK;c.lineWidth=(w+1.5)*k;c.stroke();c.strokeStyle=color;c.lineWidth=w*k;c.stroke();},line(p,color,w){at(p);c.lineCap='round';c.strokeStyle=color;c.lineWidth=w*k;c.stroke();}};};
const person=(c,x,y,k,look,{step=0,arms='',side=0,sit=false}={})=>{const t=toon(c,x,y,k),s=Math.sin(step)*4,o=sit?7:0,skin='#f6cda6',coat=dark(look.coat);
  const arm=(m,p)=>{t.stroke(p,m<0?coat:look.coat,4);const e=p.at(-1),h=e.length>2?[e[2],e[3]]:e;t.stroke([h,[h[0]+.1,h[1]+.5]],skin,3);};
  if(sit){t.stroke([[-3,-8],[10,-7],[11,-1]],look.legs,5);t.stroke([[3,-8],[14,-6],[15,-1]],look.legs,5);}else for(const [m,q]of[[-1,s],[1,-s]]){t.stroke([[m*2.4,-14],[m*2.6+q*.5,-7,m*2.6+q,-2]],m<0?dark(look.legs):look.legs,4.6);t.stroke([[m*2.6+q-1,-1],[m*2.6+q+(side||m)*2.6,-1]],INK,2.6);}
  if(arms!=='hold')arm(-1,arms==='up'?[[-5,-24+o],[-10,-30+o,-9,-38+o]]:[[-5.4,-24+o],[-9,-18+o,-8-s*.6,-12+o]]);
  t.fill([[-6,-25+o],[0,-28+o,6,-25+o],[7.4,-16+o,6.4,-10+o],[0,-8+o,-6.4,-10+o],[-7.4,-16+o,-6,-25+o]],look.coat);t.fill([[-6,-25+o],[-2,-27+o,-2.4,-17+o],[-2.4,-10+o,-6.4,-10+o],[-7.4,-16+o,-6,-25+o]],coat,0);t.line([[side*2,-25+o],[side*2.4,-10+o]],WH,1.1);
  if(arms==='hold'){arm(-1,[[-5,-23+o],[-9,-15+o,-4,-14+o]]);arm(1,[[5,-23+o],[9,-15+o,4,-14+o]]);}else arm(1,[[5.4,-24+o],[9,-18+o,8+s*.6,-12+o]]);
  // 큰 머리, 뾰족하게 뻗친 머리카락, 큰 눈
  const q=side*1.2,Y=-34+o;t.fill([[-7.6+q*.4,Y-2],[-7.6+q*.4,Y+5,q,Y+7.6],[7.6+q*.4,Y+5,7.6+q*.4,Y-2],[6,Y-10,0,Y-10],[-6,Y-10,-7.6+q*.4,Y-2]],skin);
  const back=side>0?-1:1;t.fill([[-8.6,Y+1],[-11,Y-4],[-8.4,Y-5],[-10,Y-11],[-5,Y-10],[-4,Y-15],[0,Y-11.4],[5,Y-15],[5.6,Y-10],[10,Y-10],[8.4,Y-5],[11,Y-3],[8.6,Y+1],[7,Y-3],[4.6+q,Y-1.4],[3+q,Y-5],[q-1,Y-1],[-3+q,Y-5],[-5.4+q,Y-1]],look.hair);if(side)t.fill([[back*3,Y-8],[back*9,Y-8],[back*10,Y+4],[back*5,Y+3]],look.hair,0);t.line([[-5,Y-9],[0,Y-11,4,Y-9]],WH,.9);
  for(const m of[-1,1]){const u=m*3.1+q*1.6,w=side&&m!==side?1.3:1.7;if(side&&m===-side&&Math.abs(u)>6)continue;t.fill([[u-w,Y+1.6],[u-w,Y-1.3,u,Y-1.3],[u+w,Y-1.3,u+w,Y+1.6],[u+w,Y+4,u,Y+4],[u-w,Y+4,u-w,Y+1.6]],look.eye,0);t.fill([[u-.9,Y],[u,Y-.8,u+.4,Y],[u,Y+1.4,u-.9,Y]],WH,0);t.line([[u-w-.4,Y-1],[u,Y-2.2,u+w+.4,Y-1.2]],INK,.9);}
  t.line([[q*1.5-1.2,Y+5.4],[q*1.5,Y+6.2,q*1.5+1.4,Y+5.2]],'#8a3040',.8);};
const robot=(c,x,y,k,color,{wave=0,eye=CY}={})=>{const t=toon(c,x,y,k),low=dark(color),W='#59649c',round=(a,b,w,h,r)=>[[a+r,b],[a+w-r,b],[a+w,b,a+w,b+r],[a+w,b+h-r],[a+w,b+h,a+w-r,b+h],[a+r,b+h],[a,b+h,a,b+h-r],[a,b+r],[a,b,a+r,b]];
  for(const m of[-1,1]){t.stroke([[m*4,-9],[m*4.4,-3]],W,4.6);t.fill(round(m*4.4-4,-4,8,4,2),low);}t.stroke([[-9,-24],[-15,-20,-13,-12]],W,3.6);t.stroke([[9,-24],[15,-26,13,-36+wave*2]],W,3.6);t.fill(round(10,-42+wave*2,7,6,2.6),color);
  t.fill(round(-10,-28,20,21,7),color);t.fill([[-10,-20],[0,-14,10,-20],[10,-14],[10,-7,3,-7],[-3,-7],[-10,-7,-10,-14]],low,0);t.fill(round(-5,-23,10,7,2.4),PLATE);t.fill(round(-3,-21,6,3,1.4),YE,0);t.stroke([[0,-41],[0,-46]],W,1.2);t.fill(round(-2,-49,4,4,2),PK);
  t.fill(round(-10,-43,20,14,6.4),color);t.fill(round(-7.4,-39,14.8,7,3.4),INK,0);for(const m of[-1,1])t.fill(round(m*3.4-1.5,-37.6,3,4.2,1.5),eye,0);t.line([[-7,-40.6],[-5,-42,-2,-42]],WH,1);};
const disc=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill();};
const chip=(c,x,y,s,color)=>{glow(c,x,y,s*2.2,color,.45);box(c,x-s/2-1.2,y-s/2-1.2,s+2.4,s+2.4,INK);box(c,x-s/2,y-s/2,s,s,color);box(c,x-s/4,y-s/4,s/2,s/2,INK);};
const crate=(c,x,y,s=1)=>{glow(c,x,y,22*s,GR,.6);box(c,x-8*s,y-6*s,16*s,12*s,'#1a6f78');frame(c,x-8*s,y-6*s,16*s,12*s,GR);box(c,x-2*s,y-2*s,4*s,4*s,WH);};
// 시민에게 돌아가는 기억 빛
const lights=(c,t,n,x0,y0)=>{for(let i=0;i<n;i++){const p=(rand(i+7)+t*.07)%1,x=x0+(rand(i+31)*W-x0)*p,y=y0-Math.sin(p*Math.PI)*(30+rand(i+3)*70)+(128-y0)*p*p;glow(c,x,y,6,[GR,YE,CY][i%3],.6);box(c,x-1.2,y-1.2,2.4,2.4,WH);}};

// ---------- 장면마다 그림 하나. t는 초, page는 지금 쪽(0부터) ----------
const ART={
  wake(c,t,page){sky(c,'#0a0c2c','#2a1450');stars(c,30,50);city(c,3,118,30,85,'#141a45');box(c,0,118,W,32,'#171b46');for(let i=0;i<9;i++)box(c,i*40-10,118+(i%2)*14,38,1,CY,.35);
    const on=.75+.25*Math.sin(t*2.2);glow(c,238,46,60,PK,.45*on);box(c,196,26,84,38,INK);frame(c,196,26,84,38,PK);c.globalAlpha=on;word(c,'기억 삽니다',238,46,13,WH);c.globalAlpha=1;box(c,236,64,4,54,'#36428a');
    person(c,104,136,1.35,ME,{sit:page<1});if(page>1)bolt(c,160,136);
    if(page>1)for(let i=0;i<6;i++){const a=i*Math.PI/3+t*.3,r=22+Math.sin(t*1.5)*2;chip(c,104+Math.cos(a)*r*1.4,62+Math.sin(a)*r*.7,8,[CY,YE,PK][i%3]);}
    else word(c,'?',126,72+Math.sin(t*2)*2,22,YE);},
  chase(c,t){sky(c,'#060716','#131a45');city(c,21,112,60,108,'#0e1236',t*14,.12);city(c,8,118,30,70,'#1b2158',t*36,.2);box(c,0,118,W,32,'#0c1030');for(let i=0;i<8;i++)box(c,((i*46-t*90)%368+368)%368-30,132,24,2,CY,.5);
    for(const [x,y]of[[30,40],[62,70]]){const v=y+Math.sin(t*3+x)*3;poly(c,WH,.2,x+8,v,232,96,232,142,x+8,v+6);box(c,x-12,v-5,22,10,'#46518f');box(c,x-16,v-8,30,2,WH,.6);box(c,x+6,v-2,5,5,WH);glow(c,x+9,v,16,WH,.7);}
    person(c,214,138,1.35,ME,{step:t*9+1,arms:'hold',side:1});crate(c,216,117,.8);
    c.strokeStyle='#8cf0ff';c.globalAlpha=.4;c.lineWidth=1;c.beginPath();for(let i=0;i<60;i++){const x=rand(i)*340,y=(rand(i+9)*170+t*190)%170-10;c.moveTo(x,y);c.lineTo(x-3,y+9);}c.stroke();c.globalAlpha=1;},
  helpers(c,t){sky(c,'#51307f','#ff9d78');glow(c,250,62,60,YE,.7);disc(c,250,62,16,'#fff0a0');city(c,14,112,18,52,'#5a3a86',0,.15);box(c,0,112,W,38,'#2f8f78');for(let i=0;i<40;i++)box(c,rand(i)*W,114+rand(i+4)*32,3,2,GR,.5);
    robot(c,70,138,1.25,'#8cf0ff',{wave:Math.sin(t*2)});box(c,82,76+Math.sin(t*2)*2.5,24,15,'#c98a4a');box(c,92,76+Math.sin(t*2)*2.5,4,15,YE);
    person(c,122,138,1.15,{coat:'#8a63c9',legs:'#3a2a66',hair:'#e8e8f4',eye:INK},{side:-1});
    const j=Math.abs(Math.sin(t*2.4))*9;person(c,196,140,.85,{coat:YE,legs:'#2b3480',hair:'#3b2320',eye:INK},{arms:'up',side:1});
    {const v=toon(c,240,138-j,1);for(const q of[-9,-4,4,9])v.stroke([[q,-9],[q,-1]],'#dfe6fa',2.4);v.fill([[-14,-16],[-14,-24,-4,-23],[8,-24],[8,-38,14,-38],[24,-38,23,-31],[21,-28,16,-28],[16,-12,8,-8],[-6,-7],[-14,-8,-14,-16]],WH);v.fill([[10,-37],[9,-46,13,-44],[14,-37]],WH);v.fill([[16,-37],[17,-46,20,-43],[19,-36]],WH);disc(c,240+17,138-j-34,1.5,INK);v.stroke([[-14,-20],[-18,-24]],WH,3);}disc(c,219,99-j*.6,4,PK);},
  captain(c,t){sky(c,'#0c1a3a','#123a5c');for(let i=0;i<7;i++)box(c,i*50,0,2,112,CY,.2);box(c,0,112,W,38,'#1a2c58');poly(c,CY,.14,120,112,200,112,270,150,50,150);
    box(c,106,22,108,90,INK);frame(c,106,22,108,90,CY);box(c,159,22,2,90,CY);box(c,112,28,44,84,'#1c3f6e');box(c,164,28,44,84,'#1c3f6e');glow(c,160,14,50,CY,.35);word(c,'기억 회사',160,12,12,WH);
    robot(c,232,140,1.9,'#d2a64e',{wave:Math.sin(t*3)*1.5,eye:GR});box(c,217,58,30,5,PK);
    person(c,84,140,1.4,{...ME,coat:'#dfe8ff'},{side:1});box(c,86,114,8,6,YE);box(c,87,116,3,3,INK);},
  vault(c,t){sky(c,'#04140f','#0b3a34');for(let r=0;r<4;r++){const y=30+r*r*7+r*19,s=.6+r*.22,n=Math.ceil(W/(26*s));box(c,0,y+9*s,W,2,'#2a8f7c');for(let i=0;i<n;i++){const x=(i+.5)*W/n,k=.55+.45*Math.sin(t*1.4+i*1.7+r*2),q=[GR,CY,YE,PK][(i*3+r)%4];glow(c,x,y,14*s,q,.5*k);box(c,x-6*s,y-9*s,12*s,18*s,'#d8fff022');box(c,x-4*s,y-3*s,8*s,10*s,q,.45+.4*k);box(c,x-4*s,y-12*s,8*s,3*s,'#8c97cc');box(c,x-4*s,y+3*s,8*s,2.5*s,WH);}}
    box(c,0,134,W,16,'#061d19');person(c,160,148,1.3,{...ME,coat:'#dfe8ff'},{arms:'up'});},
  caught(c,t,page){const red=page>1,k=red?.5+.25*Math.sin(t*1.8):0;sky(c,red?'#250a1c':'#0b1236',red?'#571533':'#1e2f66');for(let i=0;i<5;i++){const x=i*70-4;box(c,x,0,8,116,red?'#7a2140':'#2c3f82');box(c,x+20,30,38,44,INK);box(c,x+22,32,34,40,red?'#3d1128':'#16245a');}
    box(c,0,116,W,34,red?'#34101f':'#131c48');box(c,254,26,48,90,INK);frame(c,254,26,48,90,red?PK:GR);box(c,262,14,32,9,red?'#ff3b66':GR);word(c,red?'잠김':'나가는 곳',278,18.5,6,INK);
    if(red){for(const x of [60,190]){glow(c,x,10,70,'#ff3b66',k);box(c,x-7,0,14,8,'#ff3b66');}const a=Math.sin(t*.8)*18;poly(c,'#ffd0d8',.22,150+a*.2,0,162+a*.2,0,210+a,140,120+a,140);}else poly(c,GR,.12,254,116,302,116,330,150,210,150);
    const x=red?164:120+Math.sin(t*.6)*10;person(c,x,142,1.5,{...ME,coat:'#dfe8ff'},{arms:'hold',side:red?0:1,step:red?0:t*3});crate(c,x,119,1);},
  face(c,t,page){if(page>1){sky(c,'#0a0c2c','#4a1c66');stars(c,40,90);city(c,31,132,15,48,'#171b46');box(c,0,132,W,18,INK);
      box(c,184,24,34,108,'#232b6b');box(c,191,12,20,12,'#232b6b');box(c,200,0,2,12,PK);for(let i=0;i<11;i++)box(c,188,32+i*9,26,2,i%2?CY:PK,.8);glow(c,201,20,34+Math.sin(t*2)*3,PK,.7);box(c,196,14,10,8,YE);
      person(c,60,140,1.2,ME,{side:1});for(let i=0;i<4;i++){const u=(t*.5+i/4)%1;poly(c,YE,.35+.6*(1-u),84+i*23,98,91+i*23,103,84+i*23,108);}return;}
    sky(c,'#0c2a52','#0a1236');c.fillStyle='#3b0f45';c.beginPath();c.moveTo(168,0);c.lineTo(W,0);c.lineTo(W,H);c.lineTo(152,H);c.fill();glow(c,84,80,80,CY,.35);glow(c,238,80,80,PK,.4);
    person(c,84,186,3.4,ME);person(c,238,186,3.4,ZERO);const p=[168,0,158,40,166,62,154,98,162,120,152,150];c.strokeStyle=WH;c.lineWidth=2;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();
    chip(c,161,74+Math.sin(t*1.6)*4,15,YE);},
  capsules(c,t,page){sky(c,'#071c33','#0e3557');for(let r=0;r<5;r++){const s=.4+r*.2,y=22+r*r*4+r*11,n=Math.round(W/(17*s));for(let i=0;i<=n;i++){const x=(i+(r%2)/2)*W/n;box(c,x-5*s,y-12*s,10*s,26*s,'#8cf0ff',.16+r*.04);box(c,x-6*s,y+13*s,12*s,3*s,'#46518f');box(c,x-6*s,y-14*s,12*s,3*s,'#46518f');box(c,x-3*s,y-9*s,1.6*s,18*s,WH,.35+.2*Math.sin(t+i+r));}}
    box(c,0,122,W,28,'#0a2038');glow(c,160,140,90,CY,.3);person(c,120,144,1.35,ME,{side:1});person(c,204,144,1.35,ZERO,{side:-1,sit:page<2});},
  forgive(c,t){sky(c,'#3b3f9a','#ffb48a');glow(c,160,112,110,YE,.75);box(c,136,82,48,40,'#fff0a0');city(c,44,116,14,44,'#5b4aa0',0,.2);box(c,0,114,W,36,'#3a2f78');poly(c,YE,.35,146,114,174,114,220,150,100,150);
    lights(c,t,26,160,70);person(c,142,144,1.4,ME,{side:1,step:t*3+1});person(c,180,144,1.4,ZERO,{side:-1,step:t*3+1});box(c,157,125,8,4,'#f2c39c');},
  leave(c,t,page){sky(c,'#071033','#1f4a86');stars(c,60,100);glow(c,226,46,62,WH,.5);disc(c,226,46,24,'#eef4ff');disc(c,217,38,5,'#c9d4f4');disc(c,234,53,6.5,'#c9d4f4');disc(c,233,34,3,'#c9d4f4');box(c,0,124,W,26,'#101a48');box(c,0,124,W,2,CY);city(c,61,150,4,18,'#0a1030',0,.4);
    lights(c,t,20,70,100);const far=page>2,s=far?.55:1,x=far?214:178,y=(far?50:80)+Math.sin(t*1.5)*2;glow(c,x-24*s,y+4*s,20*s,CY,.8);poly(c,CY,.3,x-22*s,y,x-22*s,y+8*s,x-90*s,y+22*s,x-90*s,y+16*s);const v=toon(c,x,y,s);v.fill([[-22,3],[-20,-3,-12,-4],[-8,-12,2,-13],[12,-13,16,-4],[28,-3,26,5],[24,10,14,10],[-16,10],[-22,9,-22,3]],'#ff2e88');v.fill([[-9,-4],[-5,-10,2,-10.6],[10,-11,13,-4]],'#8cf0ff');v.fill([[0,-4],[0,-9,4,-9],[8,-9,8,-4]],'#f6cda6',0);v.fill([[-1,-6],[-1,-12,4,-11],[9,-12,9,-6],[6,-8],[3,-7]],ZERO.hair,.6);v.line([[-18,6],[22,6]],'#a81460',2);v.line([[23,1],[25,1]],YE,2.6);
    person(c,62,144,1.4,ME,{arms:'up',side:1});},
};
// 처음 장면에서 옆에 서는 볼트: 주황 작업복과 보안경
function bolt(c,x,y){person(c,x,y,1.35,{coat:'#e88a2e',legs:'#5a3a22',hair:'#3a2a20',eye:INK},{side:-1});box(c,x-9,y-51,18,3.4,INK);box(c,x-8,y-50.4,16,2.2,YE);}

export class StoryView{
  constructor({onDone,onChoose,onClose}={}){
    Object.assign(this,{onDone,onChoose,onClose});this.dialog=$('story');this.scene=null;this.page=0;this.since=0;this.frame=0;this.tick=this.tick.bind(this);
    // 고른 바로 뒤에 다음 장면을 열면 앞 창의 close 신호가 늦게 온다. 그때는 창이 열려 있으므로 닫힌 것으로 치지 않는다.
    this.dialog.addEventListener('close',()=>{if(this.open)return;this.stop();this.onClose?.();});
    $('story-next').onclick=e=>this.next(e);
    this.dialog.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;
      if(e.repeat)return e.preventDefault(); // 누르고 있어도 한 쪽만 넘어간다
      if(e.target.closest('button'))return;e.preventDefault();if(!$('story-next').hidden)this.next(e);});
  }
  get open(){return this.dialog.open;}
  show(scene,name=''){
    this.scene=scene;this.name=name;this.page=0;$('story-title').textContent=scene.title;if(!this.open)this.dialog.showModal();
    $('story-choices').replaceChildren(...(scene.choices??[]).map(({id,label})=>{const b=Object.assign(document.createElement('button'),{type:'button',textContent:label});b.onclick=e=>{if(!this.early(e))this.finish(()=>this.onChoose?.(id));};return b;}));
    this.start=performance.now();this.turn();this.stop();this.tick();
  }
  close(){this.stop();if(this.open)this.dialog.close();}
  early(e){return !!e?.isTrusted&&performance.now()-this.since<WAIT;}
  next(e){
    if(!this.scene||!this.open||(this.page===0||e?.detail>1)&&this.early(e))return;
    if(this.page<this.scene.pages.length-1){this.page++;this.turn();}else if(!this.scene.choices){const scene=this.scene;this.finish(()=>this.onDone?.(scene));}
  }
  // 먼저 닫고 나서 알린다. 알림을 받은 쪽이 곧바로 다음 장면을 열 수 있다.
  finish(tell){if(!this.scene||!this.open)return;this.scene=null;this.close();tell();}
  turn(){
    const {pages,choices}=this.scene,{who,text}=pages[this.page],last=this.page===pages.length-1,pick=last&&!!choices;this.since=performance.now();
    $('story-who').textContent=who==='나'&&this.name?this.name:who;$('story-who').hidden=!who;$('story-text').textContent=text.replaceAll('{name}',this.name);$('story-text').classList.toggle('told',!who);
    $('story-page').textContent=`${this.page+1} / ${pages.length}`;$('story-next').hidden=pick;$('story-choices').hidden=!pick;$('story-next').textContent=last?'닫기':'다음';
    // 고르는 쪽에서는 창 자체에 초점을 둔다. 엔터를 이어 누르다 잘못 고르지 않는다.
    (pick?this.dialog:$('story-next')).focus();if(reducedMotion())this.draw();
  }
  draw(){const c=$('story-art').getContext('2d'),still=reducedMotion();c.setTransform(2,0,0,2,0,0);c.globalAlpha=1;ART[this.scene.art]?.(c,still?2:2+(performance.now()-this.start)/1000,this.page);}
  tick(){if(!this.scene||!this.open)return;if(!reducedMotion()||!this.frame)this.draw();this.frame=requestAnimationFrame(this.tick);}
  stop(){cancelAnimationFrame(this.frame);this.frame=0;}
}
