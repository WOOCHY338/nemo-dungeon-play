// toon-tiles.js — 애니메이션 카툰풍 블록 그림. 그림 한 장이 가로세로 네 블록(SPAN)을 덮어서 블록 하나하나가 눈에 띄지 않는다.
// 고른 면 색, 큼직한 얼룩, 굵기가 다른 먹선, 네온 셋(노랑·자홍·하늘)으로만 그린다. 모두 코드로 직접 그린다.
// 알파에는 스스로 빛나는 정도를 담는다. 유리와 물만은 알파가 불투명도다.
import { mulberry32 } from './noise.js';
export const SIZE=256,SPAN=4;
const B=SIZE/SPAN; // 블록 하나의 픽셀
const INK='#120d24',YELLOW='#f9ee2c',PINK='#ff2f87',CYAN='#23e6f0',WHITE='#fdf8ff',LIME='#a6ff3e',ORANGE='#ff8a2a';

// 색 그림과 빛 그림에 같은 모양을 함께 그린다. 가장자리를 넘은 모양은 반대쪽에도 그려서 이어진다.
export class Brush{
  constructor(make){const get=()=>make(SIZE,SIZE).getContext('2d',{willReadFrequently:true});this.c=get();this.g=get();}
  start(){for(const x of[this.c,this.g]){x.globalCompositeOperation='source-over';x.clearRect(0,0,SIZE,SIZE);}this.g.fillStyle='#000';this.g.fillRect(0,0,SIZE,SIZE);return this;}
  each(shape,color,glow,line=0){
    for(const [x,style]of[[this.c,color],[this.g,glow?`rgb(${glow*255|0},0,0)`:'#000']]){x.fillStyle=x.strokeStyle=style;x.lineWidth=line;x.lineCap=x.lineJoin='round';
      for(const ox of[0,-SIZE,SIZE])for(const oy of[0,-SIZE,SIZE]){x.save();x.translate(ox,oy);x.beginPath();shape(x);if(line)x.stroke();else x.fill();x.restore();}}
    return this;
  }
  base(color){return this.rect(0,0,SIZE,SIZE,color);}
  rect(x,y,w,h,color,glow=0,r=0){return this.each(c=>r?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h),color,glow);}
  frame(x,y,w,h,color,line,r=0,glow=0){return this.each(c=>c.roundRect(x,y,w,h,r),color,glow,line);}
  line(points,color,width,glow=0){return this.each(c=>points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)),color,glow,width);}
  poly(points,color,glow=0){return this.each(c=>{points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();},color,glow);}
  dot(x,y,r,color,glow=0){return this.each(c=>c.arc(x,y,r,0,7),color,glow);}
  // 붓으로 찍은 듯한 울퉁불퉁한 얼룩
  blob(x,y,rx,ry,color,r,glow=0){
    const n=9,p=Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,k=.72+r()*.5;return [x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k];}),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    return this.each(c=>{const s=mid(p[n-1],p[0]);c.moveTo(...s);p.forEach((q,i)=>c.quadraticCurveTo(...q,...mid(q,p[(i+1)%n])));},color,glow);
  }
  blobs(n,color,low,high,seed,flat=.6){const r=mulberry32(seed);for(let i=0;i<n;i++){const s=low+r()*(high-low);this.blob(r()*SIZE,r()*SIZE,s,s*flat,color,r);}return this;}
  // 가늘었다 굵어지는 금
  cracks(n,seed,color=INK,size=1){const r=mulberry32(seed);for(let i=0;i<n;i++){let x=r()*SIZE,y=r()*SIZE,a=r()*6.3;const m=3+(r()*3|0);for(let k=0;k<m;k++){a+=(r()-.5)*1.5;const l=9+r()*22,X=x+Math.cos(a)*l,Y=y+Math.sin(a)*l;this.line([[x,y],[X,Y]],color,(k&&k<m-1?2.6:1.5)*size);x=X;y=Y;}}return this;}
  // 빛 받은 곳을 비스듬히 스친 붓 자국
  strokes(n,color,seed,width=3,long=26){const r=mulberry32(seed);for(let i=0;i<n;i++){const x=r()*SIZE,y=r()*SIZE,l=long*(.5+r());this.line([[x,y],[x+l,y-l*.55]],color,width*(.6+r()*.7));}return this;}
  // 판을 이어 붙인 벽이나 바닥. 판마다 아래쪽에 그늘을 깔고 왼쪽 위 모서리를 밝힌다.
  panels(w,h,tones,dark,light,seed,{shift=0,seam=3,r=0,shade=.16}={}){
    const q=mulberry32(seed);this.base(INK);for(let y=0,row=0;y<SIZE;y+=h,row++)for(let x=0;x<SIZE;x+=w){const X=x+(row%2?shift:0),t=tones[q()*tones.length|0];this.rect(X+seam/2,y+seam/2,w-seam,h-seam,t,0,r);this.rect(X+seam/2,y+h-seam/2-h*shade,w-seam,h*shade,dark,0,r);this.line([[X+seam+3,y+h*.45],[X+seam+3,y+seam+3],[X+w*.55,y+seam+3]],light,2);}
    return this;
  }
  // 회로: 직각으로 꺾이는 빛줄기와 끝점
  traces(n,color,seed,width=4){const r=mulberry32(seed),g=k=>(r()*k|0)*16+8;for(let i=0;i<n;i++){const x=g(16),y=g(16),a=(2+(r()*5|0))*16*(r()<.5?-1:1),b=(1+(r()*4|0))*16*(r()<.5?-1:1);this.line([[x,y],[x+a,y],[x+a+Math.sign(a)*12,y+Math.sign(b)*12],[x+a+Math.sign(a)*12,y+b]],color,width,1);this.dot(x,y,width*1.5,color,1);}return this;}
}
const crowd=(b,[base,light,dark],seed)=>b.base(base).blobs(9,dark,22,52,seed).blobs(8,light,14,40,seed+1).blobs(10,light,3,8,seed+2);
// 도시 창문. 불 켜진 방마다 색이 다르고 커튼이나 사람 그림자가 있다.
function windows(b,wall,dark,seed){
  const r=mulberry32(seed);b.base(wall);b.rect(0,0,SIZE,SIZE,wall);for(let y=0;y<SIZE;y+=64)b.rect(0,y+54,SIZE,10,dark);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){const x=i*64+8,y=j*64+7,k=r();b.rect(x-3,y-3,54,46,INK,0,4);
    if(k<.34){b.rect(x,y,48,40,'#1b1840',0,2);b.poly([[x+6,y+40],[x+26,y],[x+36,y],[x+16,y+40]],'#2d2a63');continue;}
    const c=k<.58?['#ffd75e','#ff9d3c']:k<.74?['#ff5fa2','#c21f72']:k<.92?['#58f0f2','#1a9fc0']:['#c9ff64','#6fbf2e'];b.rect(x,y,48,40,c[0],.95,2);
    if(r()<.55)for(let q=0;q<4;q++)b.rect(x,y+3+q*6,48,2.5,c[1],.75);else b.poly([[x,y],[x+15,y],[x+9,y+40],[x,y+40]],c[1],.8);
    if(r()<.4){const u=x+14+r()*20;b.dot(u,y+20,6,INK).poly([[u-10,y+40],[u-7,y+27],[u+7,y+27],[u+10,y+40]],INK);}else b.line([[x+24,y],[x+24,y+40]],INK,3);}
}
const pole=(b,base,light,dark,neon)=>{b.base(base);for(let i=0;i<4;i++){const x=i*B;b.rect(x+42,0,22,SIZE,dark).rect(x+10,0,9,SIZE,light).rect(x+23,0,3,SIZE,light);}for(const y of[36,164]){b.rect(0,y-9,SIZE,34,INK).rect(0,y,SIZE,16,neon,1).rect(0,y+3,SIZE,4,WHITE,1);}};
const ends=(b,base,light,neon)=>{b.base(base);for(let j=0;j<4;j++)for(let i=0;i<4;i++)b.dot(i*B+32,j*B+32,26,INK).dot(i*B+32,j*B+32,21,light).dot(i*B+32,j*B+32,12,neon,1).dot(i*B+32,j*B+32,6,INK);};
// 겹겹이 포갠 둥근 잎 뭉치
function foliage(b,[deep,mid,top,tip],glow,seed){const r=mulberry32(seed);b.base(deep);for(const [n,s,c]of[[20,30,mid],[17,21,top]])for(let i=0;i<n;i++){const x=r()*SIZE,y=r()*SIZE;b.blob(x+3,y+6,s,s*.82,deep,mulberry32(i+7)).blob(x,y,s,s*.8,c,mulberry32(i+7));}for(let i=0;i<20;i++){const x=r()*SIZE,y=r()*SIZE;b.blob(x,y,7,4,tip,r,i%2?glow:0);}}
function ore(b,color,light,seed){TILES.stone(b);const r=mulberry32(seed);for(let i=0;i<11;i++){const x=r()*SIZE,y=r()*SIZE,s=10+r()*12;b.poly([[x,y-s*1.4],[x+s*.8,y],[x+s*.2,y+s],[x-s*.7,y+s*.3]],INK).poly([[x,y-s*1.1],[x+s*.6,y],[x+s*.15,y+s*.75],[x-s*.5,y+s*.2]],color,.9).poly([[x,y-s*1.1],[x+s*.12,y],[x-s*.5,y+s*.2]],light,1);}}
const metal=['#3d3a6b','#454278','#393563'];

export const TILES={
  // ── 땅 ──
  grass_top(b){crowd(b,['#4a4f86','#565c98','#3f4376'],23);b.cracks(5,29,'#2b2a58').strokes(9,'#7078b6',33,2.5,20);b.blobs(3,'#3aa7a8',5,11,41);},
  grass_side(b){b.base('#423a72');for(let y=0;y<4;y++)b.rect(0,y*B+44,SIZE,20,'#352d60');b.blobs(9,'#51488a',10,26,45).cracks(5,47,'#231b48').strokes(5,'#7a6fb4',49,2.5);},
  grass_side_snow(b){b.base('#7f8fd0').blobs(10,'#cfe4ff',20,44,51).blobs(6,'#a5b8ea',12,28,52);},
  dirt(b){crowd(b,['#5b3a6c','#6d467c','#482c5a'],61);b.cracks(4,63,'#2e1a40');},
  stone(b){crowd(b,['#6f679f','#8178b2','#5b5389'],71);b.cracks(7,73,'#332a5c').strokes(8,'#a59cd2',75);},
  cobblestone(b){const r=mulberry32(97);b.base('#2f2a58');for(let j=0;j<4;j++)for(let i=0;i<4;i++){const x=i*64+(j%2?32:0),y=j*64,t=['#686aa8','#7275b4','#5d5e99'][r()*3|0];b.rect(x+3,y+3,58,58,t,0,13).rect(x+8,y+46,48,11,'#4d4c86',0,5).line([[x+13,y+28],[x+13,y+13],[x+32,y+13]],'#9ea2dc',3);}},
  sand(b){crowd(b,['#dd8a6a','#eda07a','#c97464'],131);const r=mulberry32(135);for(let i=0;i<8;i++){const x=r()*SIZE,y=r()*SIZE;b.each(c=>{c.moveTo(x,y);c.quadraticCurveTo(x+22,y-9,x+46,y);},'#b7605c',0,2.5);}},
  gravel(b){crowd(b,['#514b80','#625c94','#403a6a'],269);const r=mulberry32(271);for(let i=0;i<26;i++){const x=r()*SIZE,y=r()*SIZE,s=5+r()*8;b.blob(x,y+2,s,s*.7,INK,mulberry32(i)).blob(x,y,s*.86,s*.58,r()<.5?'#8a84ba':'#726ba4',mulberry32(i));}},
  snow(b){crowd(b,['#cfe0ff','#eef6ff','#aebfee'],251);b.strokes(6,'#ffffff',255,3);},
  bedrock(b){b.panels(128,128,['#2a2552','#302a5c'],'#201b42','#4b4486',281);},
  // ── 벽 ──
  sandstone_top(b){b.base('#a79bd0').blobs(8,'#b8addf',18,44,137).cracks(3,138,'#5d5290');},
  sandstone_side(b){b.base('#a79bd0');for(let y=0;y<SIZE;y+=64)b.rect(0,y+48,SIZE,16,'#8378b2').line([[0,y+64],[SIZE,y+64]],INK,3);b.strokes(7,'#cfc6ee',139);},
  cut_sandstone(b){b.panels(128,128,['#6660a6','#6f69b0'],'#4e4888','#a29ce0',421,{r:6});for(const x of[0,128])for(const y of[0,128]){b.frame(x+22,y+22,84,74,INK,3,8);b.rect(x+80,y+34,14,14,(x+y)%256?PINK:YELLOW,.8,3);}},
  brick(b){b.panels(64,32,['#a63a68','#b5447234','#963060','#b04070'].map(c=>c.slice(0,7)),'#7c2352','#e07a9c',233,{shift:32,seam:4,r:3,shade:.22});},
  stonebricks(b){b.panels(128,128,['#6d66a4','#7771b0','#655e9a'],'#544c86','#a8a1da',411,{r:3});b.cracks(3,413,'#3a326a').blobs(4,'#5f5892',10,24,415);for(const x of[0,128])for(const y of[0,128])for(const [i,j]of[[14,14],[114,14]])b.dot(x+i,y+j,4,INK);},
  sea_bricks(b){b.panels(128,64,['#2c7f8f','#318c9a','#277282'],'#1c5a6e','#7fe0dc',733,{shift:64,r:4});b.traces(3,CYAN,739,3);},
  basalt(b){b.base('#2b2450').blobs(8,'#332b5e',22,50,701).blobs(5,'#241d44',16,38,703);b.line([[0,2],[SIZE,2]],'#1a1436',3).line([[2,0],[2,SIZE]],'#1a1436',3).strokes(7,'#463c7c',705,2.5,18);b.traces(1,PINK,709,3);},
  // ── 기둥과 나무 ──
  log_side(b){pole(b,'#4b4a86','#8f91d2','#322d60',CYAN);},
  spruce_log_side(b){pole(b,'#51407e','#a68ad0','#33275a',PINK);},
  log_top(b){ends(b,'#322d60','#6f70b4',CYAN);},
  spruce_log_top(b){ends(b,'#33275a','#7d66ac',PINK);},
  leaves(b){foliage(b,['#0d4a5e','#12808a','#25b8a6','#a8ffd8'],.55,181);},
  leaves_spruce(b){foliage(b,['#6d1a5c','#b92f7c','#f2609c','#ffc7da'],.55,631);},
  planks(b){b.panels(128,32,metal,'#2b2650','#7f7bc0',211,{shift:64,shade:.2});},
  // ── 유리와 광물 ──
  glass(b){b.c.clearRect(0,0,SIZE,SIZE);b.rect(0,0,SIZE,SIZE,'rgba(90,226,240,.16)');for(const x of[0,128])b.poly([[x+14,128],[x+70,0],[x+96,0],[x+40,128]],'rgba(255,255,255,.17)').poly([[x+14,256],[x+70,128],[x+96,128],[x+40,256]],'rgba(255,255,255,.17)');for(const k of[0,64,128,192])b.line([[k,0],[k,SIZE]],'rgba(35,230,240,.55)',4).line([[0,k],[SIZE,k]],'rgba(35,230,240,.55)',4);},
  water(b){b.c.clearRect(0,0,SIZE,SIZE);b.rect(0,0,SIZE,SIZE,'rgba(13,74,116,.93)').blobs(9,'rgba(20,104,144,.95)',18,46,801,.5);const r=mulberry32(805);for(let i=0;i<9;i++){const x=r()*SIZE,y=r()*SIZE,l=18+r()*26;b.each(c=>{c.moveTo(x,y);c.quadraticCurveTo(x+l/2,y-9,x+l,y);c.quadraticCurveTo(x+l/2,y-3,x,y);},'rgba(120,240,240,.96)');}},
  ice(b){b.base('#8cc4f2').blobs(7,'#a9dcff',20,46,647).blobs(4,'#6da6e0',14,30,649).cracks(5,651,'#e8f8ff',1.2).strokes(9,'#e8f8ff',653,4,34);},
  diamond(b){b.base('#28224e');for(const x of[0,64,128,192])for(const y of[0,64,128,192])b.frame(x+4,y+4,56,56,INK,4,8).rect(x+12,y+12,40,40,CYAN,1,6).poly([[x+14,y+40],[x+34,y+14],[x+44,y+14],[x+18,y+48]],WHITE,1);},
  gold(b){b.base('#28224e');for(let y=0;y<4;y++){b.rect(0,y*64+16,SIZE,32,YELLOW,.35);for(let x=-1;x<8;x++)b.poly([[x*32,y*64+48],[x*32+16,y*64+48],[x*32+32,y*64+16],[x*32+16,y*64+16]],INK);}},
  coal_ore(b){ore(b,'#1c1636','#5a5294',661);},iron_ore(b){ore(b,'#b9c4ee',WHITE,673);},gold_ore(b){ore(b,'#ffc92e','#fff6a0',677);},redstone_ore(b){ore(b,PINK,'#ffc0da',683);},diamond_ore(b){ore(b,CYAN,'#d8ffff',691);},
  coral(b){b.base('#4c1c5c').blobs(8,'#612672',18,40,741);const r=mulberry32(743);for(let i=0;i<9;i++){const x=r()*SIZE,y=r()*SIZE;for(const [dx,dy]of[[0,-34],[16,-22],[-16,-20]])b.line([[x,y],[x+dx*.6,y+dy*.5],[x+dx,y+dy]],i%2?PINK:ORANGE,8,.8);b.dot(x,y-34,5,'#ffd0e0',1);}},
  magma(b){b.base('#38142e').blobs(9,'#4a1a36',20,46,719);const r=mulberry32(721);for(let i=0;i<8;i++){let x=r()*SIZE,y=r()*SIZE;const p=[[x,y]];for(let k=0;k<4;k++){x+=(r()-.5)*74;y+=(r()-.5)*74;p.push([x,y]);}b.line(p,ORANGE,10,.9).line(p,YELLOW,4,1);}},
  table_top(b){b.panels(64,64,metal,'#2b2650','#7f7bc0',723,{r:6});for(let y=0;y<4;y++)for(let x=0;x<4;x++)b.rect(x*64+17,y*64+17,30,30,CYAN,1,5).rect(x*64+22,y*64+22,9,9,WHITE,1,2);},
  table_side(b){b.panels(64,64,metal,'#2b2650','#7f7bc0',727,{r:6});for(let y=0;y<4;y++)b.rect(0,y*64+18,SIZE,7,YELLOW,1);},
  furnace(b){b.panels(64,64,metal,'#2b2650','#7f7bc0',431,{r:6});for(let y=0;y<4;y++)for(let x=0;x<4;x++)for(let k=0;k<3;k++)b.rect(x*64+12,y*64+16+k*13,40,7,INK,0,3).rect(x*64+14,y*64+17+k*13,6,5,[CYAN,PINK,YELLOW][k],1,2);},
  // ── 도시 ──
  city_window(b){windows(b,'#3a2f6e','#2b2256',811);},
  city_roof(b){b.panels(64,64,['#2c3a78','#314084','#28346c'],'#222b5c','#5a74c4',821,{r:3});b.strokes(6,'#6f8ce0',823,3,40);},
  city_brass(b){b.base('#241c48');for(let y=0;y<4;y++)b.rect(0,y*64+3,SIZE,7,'#3f3478').rect(0,y*64+22,SIZE,20,INK).rect(0,y*64+25,SIZE,14,YELLOW,1).rect(0,y*64+28,SIZE,4,WHITE,1);},
  city_gear(b){b.base('#3d3a6b');for(let y=0;y<4;y++)for(let x=0;x<4;x++){const X=x*64+32,Y=y*64+32;b.frame(X-29,Y-29,58,58,INK,4,8).dot(X,Y,24,INK);for(let k=0;k<4;k++){const a=k*Math.PI/2,p=(d,t)=>[X+Math.cos(a+t)*d,Y+Math.sin(a+t)*d];b.poly([p(5,0),p(21,-.25),p(21,.55)],'#8f91d2');}b.dot(X,Y,6,PINK,1);}},
  // 전광판 둘. 셰이더가 세로로 흘려 보낸다(textures.js).
  city_green(b){b.base('#0b3a52');const r=mulberry32(851);for(let y=0;y<SIZE;y+=32){b.rect(0,y+27,SIZE,3,'#0a2a40');let x=8;while(x<SIZE-20){const w=10+r()*58;b.rect(x,y+8,Math.min(w,SIZE-12-x),13,r()<.2?YELLOW:r()<.3?WHITE:CYAN,1,3);x+=w+9;}}},
  city_purple(b){b.base('#5a0f52');for(let i=-1;i<4;i++)b.poly([[0,i*64+64],[SIZE,i*64],[SIZE,i*64+30],[0,i*64+94]],PINK,1).poly([[0,i*64+98],[SIZE,i*64+34],[SIZE,i*64+39],[0,i*64+103]],'#ffb3d4',1);},
};
