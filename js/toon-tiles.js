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
const near=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
// 고른 바탕에 옅고 큼직한 얼룩만 몇 개. 바닥이 조용해야 그 위의 것이 잘 보인다.
const crowd=(b,[base,light,dark],seed)=>b.base(base).blobs(5,near(base,dark,.45),30,58,seed).blobs(4,near(base,light,.45),20,44,seed+1);
// 도시 벽. 네 블록에 두 층이 들어간다. 층마다 길게 이어진 창이 있고, 몇 칸만 전구빛이나 형광등이 켜져 있다.
function windows(b,wall,dark,seed){
  const r=mulberry32(seed);b.base(wall).blobs(6,near(wall,dark,.5),20,50,seed+1);
  for(let j=0;j<2;j++){const y=j*128;b.rect(0,y,SIZE,3,near(wall,'#ffffff',.22)).rect(0,y+112,SIZE,16,dark).rect(0,y+110,SIZE,3,near(wall,'#ffffff',.14)).rect(0,y+28,SIZE,78,'#0b0c14');
    for(let i=0;i<4;i++){const x=i*64+3,k=r();
      if(k<.64){b.rect(x,y+31,58,72,'#141927');b.poly([[x+4,y+103],[x+30,y+31],[x+44,y+31],[x+18,y+103]],'#232b40');b.rect(x,y+31,58,10,'#1d2436');continue;}
      const c=k<.86?['#c98d4a','#8a5a2c','#ffd9a0']:['#8fa2b4','#56697e','#eef6ff'];b.rect(x,y+31,58,72,c[1],.3).rect(x,y+31,58,34,c[0],.45).rect(x+6,y+36,46,4,c[2],.9);b.rect(x+8+r()*20,y+78,22,25,near(c[1],'#0b0c14',.6),.05).rect(x+38,y+66,12,37,near(c[1],'#0b0c14',.5),.06);if(r()<.5)for(let q=0;q<6;q++)b.rect(x,y+33+q*5,58,2,near(c[0],'#ffffff',.25),.4);}
    for(let i=0;i<8;i++)b.rect(i*32-1,y+28,i%2?2:5,78,i%2?'#1c2030':'#3c4256');}
}
const bark=(b,base,light,dark,seed)=>{const r=mulberry32(seed);b.base(base);for(let i=0;i<16;i++){const x=i*16+r()*8;b.line([[x,0],[x+(r()-.5)*10,SIZE/2],[x,SIZE]],i%3?dark:light,2+r()*4);}};
const rings=(b,base,light,dark)=>{b.base(base);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(const k of[26,18,10])b.each(c=>c.arc(i*B+32,j*B+32,k,0,7),k===18?light:dark,0,3);};
const pole=(b,base,light,dark,neon)=>{b.base(base);for(let i=0;i<4;i++){const x=i*B;b.rect(x+42,0,22,SIZE,dark).rect(x+10,0,9,SIZE,light).rect(x+23,0,3,SIZE,light);}for(const y of[36,164]){b.rect(0,y-9,SIZE,34,INK).rect(0,y,SIZE,16,neon,1).rect(0,y+3,SIZE,4,WHITE,1);}};
const ends=(b,base,light,neon)=>{b.base(base);for(let j=0;j<4;j++)for(let i=0;i<4;i++)b.dot(i*B+32,j*B+32,26,INK).dot(i*B+32,j*B+32,21,light).dot(i*B+32,j*B+32,12,neon,1).dot(i*B+32,j*B+32,6,INK);};
// 겹겹이 포갠 둥근 잎 뭉치
function foliage(b,[deep,mid,top,tip],glow,seed){
  const r=mulberry32(seed),leaf=(x,y,l,a,c,g=0)=>{const u=Math.cos(a)*l,v=Math.sin(a)*l,n=[-v*.34,u*.34];b.poly([[x-u,y-v],[x+n[0],y+n[1]],[x+u,y+v],[x-n[0],y-n[1]]],c,g);};b.base(near(deep,'#05030c',.45));
  // 안쪽의 어두운 잎부터 바깥의 밝은 잎까지 잘게 겹친다. 뒷면은 반쯤 어두워 잎마다 결이 보인다.
  for(const [n,c,l]of[[150,near(deep,mid,.3),15],[150,mid,13],[95,near(mid,top,.6),12],[46,top,10]])for(let i=0;i<n;i++){const x=r()*SIZE,y=r()*SIZE,a=r()*6.283,q=l*(.7+r()*.6);leaf(x+2,y+4,q,a,near(deep,'#05030c',.3));leaf(x,y,q,a,near(c,deep,r()*.35));}
  for(let i=0;i<16;i++)leaf(r()*SIZE,r()*SIZE,6,r()*6.283,near(top,tip,.6),i%4?0:glow*.6);
}
function ore(b,color,light,seed){TILES.stone(b);const r=mulberry32(seed);for(let i=0;i<11;i++){const x=r()*SIZE,y=r()*SIZE,s=10+r()*12;b.poly([[x,y-s*1.4],[x+s*.8,y],[x+s*.2,y+s],[x-s*.7,y+s*.3]],INK).poly([[x,y-s*1.1],[x+s*.6,y],[x+s*.15,y+s*.75],[x-s*.5,y+s*.2]],color,.9).poly([[x,y-s*1.1],[x+s*.12,y],[x-s*.5,y+s*.2]],light,1);}}
const metal=['#444856','#4c505e','#3e424e'];

export const TILES={
  // ── 땅 ──
  grass_top(b){crowd(b,['#1f5a5e','#2b7470','#1a4552'],23);},
  grass_side(b){b.base('#443a66');for(let y=0;y<4;y++)b.rect(0,y*B+44,SIZE,20,'#372e58');b.blobs(9,'#524678',10,26,45);},
  grass_side_snow(b){b.base('#7a80b8').blobs(10,'#c6d4ff',20,44,51).blobs(6,'#98a4d8',12,28,52);},
  dirt(b){crowd(b,['#4a3f6c','#5a4c80','#3b325a'],61);},
  stone(b){crowd(b,['#55577e','#686b96','#45466a'],71);},
  cobblestone(b){const r=mulberry32(97);b.base('#35355a');for(let j=0;j<4;j++)for(let i=0;i<4;i++){const x=i*64+(j%2?32:0),y=j*64,t=['#585a84','#656794','#4c4e76'][r()*3|0];b.rect(x+3,y+3,58,58,t,0,13).rect(x+8,y+46,48,11,'#42446a',0,5);}},
  sand(b){crowd(b,['#8a6c9c','#a082b0','#745a88'],131);const r=mulberry32(135);for(let i=0;i<8;i++){const x=r()*SIZE,y=r()*SIZE;b.each(c=>{c.moveTo(x,y);c.quadraticCurveTo(x+22,y-9,x+46,y);},'#c47ac0',0,2.5);}},
  gravel(b){crowd(b,['#4d4a70','#5e5a84','#3f3c5e'],269);const r=mulberry32(271);for(let i=0;i<9;i++){const x=r()*SIZE,y=r()*SIZE,s=5+r()*8;b.blob(x,y+2,s,s*.7,'#35325a',mulberry32(i)).blob(x,y,s*.86,s*.58,r()<.5?'#7a76a8':'#625e8e',mulberry32(i));}},
  snow(b){crowd(b,['#b4c0f0','#dce4ff','#949fd8'],251);},
  bedrock(b){b.panels(128,128,['#2a2552','#302a5c'],'#201b42','#4b4486',281);},
  // ── 벽 ──
  sandstone_top(b){b.base('#7c5f92').blobs(8,'#8e70a6',18,44,137);},
  sandstone_side(b){b.base('#735888');for(let y=0;y<SIZE;y+=64)b.rect(0,y+48,SIZE,16,'#5e4674');},
  cut_sandstone(b){b.panels(128,128,['#8a8e9a','#9296a2'],'#626672','#b4b8c4',421,{r:2,seam:4});},
  brick(b){b.panels(64,32,['#a63a68','#b5447234','#963060','#b04070'].map(c=>c.slice(0,7)),'#7c2352','#e07a9c',233,{shift:32,seam:4,r:3,shade:.22});},
  stonebricks(b){b.panels(128,128,['#6e7280','#767a88','#676b78'],'#484b57','#969aa8',411,{r:2,seam:4});b.blobs(4,'#636774',10,24,415);},
  sea_bricks(b){b.panels(128,64,['#2c7f8f','#318c9a','#277282'],'#1c5a6e','#7fe0dc',733,{shift:64,r:4});b.traces(3,CYAN,739,3);},
  basalt(b){b.panels(256,128,['#484c5a','#4e5260'],'#30333f','#676c7c',701,{r:2,seam:4});for(const y of[0,128])for(const x of[18,238])for(const k of[18,110])b.dot(x,y+k,3.5,'#22242e');},
  // ── 기둥과 나무 ──
  log_side(b){bark(b,'#46386a','#5c4a88','#342a52',171);},
  spruce_log_side(b){bark(b,'#2e3a5c','#40507a','#222c48',173);},
  log_top(b){rings(b,'#6a5494','#7c64ac','#46386a');},
  spruce_log_top(b){rings(b,'#48587e','#586a96','#2e3a5c');},
  leaves(b){foliage(b,['#5a1c6e','#7a2684','#a83296','#ff6ac8'],.7,181);},
  leaves_spruce(b){foliage(b,['#123f5c','#1a5670','#22748a','#4fe8f0'],.7,631);},
  planks(b){b.panels(128,32,metal,'#2a2d38','#787c8c',211,{shift:64,shade:.2});},
  // ── 유리와 광물 ──
  glass(b){b.c.clearRect(0,0,SIZE,SIZE);b.rect(0,0,SIZE,SIZE,'rgba(112,150,172,.15)');b.poly([[20,256],[120,0],[150,0],[50,256]],'rgba(214,232,246,.1)').poly([[64,256],[164,0],[172,0],[72,256]],'rgba(214,232,246,.1)');for(const k of[0,128])b.line([[k,0],[k,SIZE]],'rgba(64,72,92,.9)',7).line([[0,k],[SIZE,k]],'rgba(64,72,92,.9)',7).line([[k+4,0],[k+4,SIZE]],'rgba(170,182,204,.6)',1.5);},
  water(b){b.c.clearRect(0,0,SIZE,SIZE);b.rect(0,0,SIZE,SIZE,'rgba(22,44,104,.9)').blobs(9,'rgba(36,70,138,.9)',18,46,801,.5);const r=mulberry32(805);for(let i=0;i<9;i++){const x=r()*SIZE,y=r()*SIZE,l=18+r()*26;b.each(c=>{c.moveTo(x,y);c.quadraticCurveTo(x+l/2,y-9,x+l,y);c.quadraticCurveTo(x+l/2,y-3,x,y);},'rgba(90,210,250,.9)');}},
  ice(b){b.base('#5a8ae0').blobs(7,'#78b4ff',20,46,647).blobs(4,'#4668c0',14,30,649).cracks(5,651,'#e8f8ff',1.2).strokes(9,'#e8f8ff',653,4,34);},
  diamond(b){b.base('#28224e');for(const x of[0,64,128,192])for(const y of[0,64,128,192])b.frame(x+4,y+4,56,56,INK,4,8).rect(x+12,y+12,40,40,CYAN,1,6).poly([[x+14,y+40],[x+34,y+14],[x+44,y+14],[x+18,y+48]],WHITE,1);},
  gold(b){b.base('#28224e');for(let y=0;y<4;y++){b.rect(0,y*64+16,SIZE,32,YELLOW,.35);for(let x=-1;x<8;x++)b.poly([[x*32,y*64+48],[x*32+16,y*64+48],[x*32+32,y*64+16],[x*32+16,y*64+16]],INK);}},
  coal_ore(b){ore(b,'#1c1636','#5a5294',661);},iron_ore(b){ore(b,'#b9c4ee',WHITE,673);},gold_ore(b){ore(b,'#ffc92e','#fff6a0',677);},redstone_ore(b){ore(b,PINK,'#ffc0da',683);},diamond_ore(b){ore(b,CYAN,'#d8ffff',691);},
  coral(b){b.base('#4c1c5c').blobs(8,'#612672',18,40,741);const r=mulberry32(743);for(let i=0;i<9;i++){const x=r()*SIZE,y=r()*SIZE;for(const [dx,dy]of[[0,-34],[16,-22],[-16,-20]])b.line([[x,y],[x+dx*.6,y+dy*.5],[x+dx,y+dy]],i%2?PINK:ORANGE,8,.8);b.dot(x,y-34,5,'#ffd0e0',1);}},
  magma(b){b.base('#38142e').blobs(9,'#4a1a36',20,46,719);const r=mulberry32(721);for(let i=0;i<8;i++){let x=r()*SIZE,y=r()*SIZE;const p=[[x,y]];for(let k=0;k<4;k++){x+=(r()-.5)*74;y+=(r()-.5)*74;p.push([x,y]);}b.line(p,ORANGE,10,.9).line(p,YELLOW,4,1);}},
  table_top(b){b.panels(64,64,metal,'#2a2d38','#787c8c',723,{r:6});for(let y=0;y<4;y++)for(let x=0;x<4;x++)b.rect(x*64+17,y*64+17,30,30,CYAN,1,5).rect(x*64+22,y*64+22,9,9,WHITE,1,2);},
  table_side(b){b.panels(64,64,metal,'#2a2d38','#787c8c',727,{r:6});for(let y=0;y<4;y++)b.rect(0,y*64+18,SIZE,7,YELLOW,1);},
  furnace(b){b.panels(64,64,metal,'#2a2d38','#787c8c',431,{r:6});for(let y=0;y<4;y++)for(let x=0;x<4;x++)for(let k=0;k<3;k++)b.rect(x*64+12,y*64+16+k*13,40,7,INK,0,3).rect(x*64+14,y*64+17+k*13,6,5,[CYAN,PINK,YELLOW][k],1,2);},
  // ── 도시 ──
  city_window(b){windows(b,'#40465c','#2a2f40',811);},
  city_roof(b){b.panels(64,64,['#39404f','#3f4656','#343a48'],'#242833','#626a7c',821,{r:2});},
  city_brass(b){b.panels(128,64,['#545a6c','#5b6174'],'#343948','#7f879c',823,{seam:3});for(const y of[64,192])b.rect(0,y+27,SIZE,9,'#12141c').rect(0,y+29,SIZE,4,'#ffdca8',.95);},
  city_gear(b){b.base('#3d3a6b');for(let y=0;y<4;y++)for(let x=0;x<4;x++){const X=x*64+32,Y=y*64+32;b.frame(X-29,Y-29,58,58,INK,4,8).dot(X,Y,24,INK);for(let k=0;k<4;k++){const a=k*Math.PI/2,p=(d,t)=>[X+Math.cos(a+t)*d,Y+Math.sin(a+t)*d];b.poly([p(5,0),p(21,-.25),p(21,.55)],'#8f91d2');}b.dot(X,Y,6,PINK,1);}},
  // 전광판 둘. 셰이더가 세로로 흘려 보낸다(textures.js).
  city_green(b){b.base('#0c1420');const r=mulberry32(851);for(let y=0;y<SIZE;y+=32){b.rect(0,y+30,SIZE,1,'#16283a');if((y/32)%4===3)continue;let x=14;while(x<SIZE-40){const w=12+r()*46;b.rect(x,y+12,Math.min(w,SIZE-16-x),6,r()<.12?'#ffd27a':r()<.3?WHITE:CYAN,.9,2);x+=w+12;}}},
  city_purple(b){b.base('#1a0e1e');for(let i=-1;i<4;i++)b.poly([[0,i*64+64],[SIZE,i*64],[SIZE,i*64+9],[0,i*64+73]],PINK,.95).poly([[0,i*64+86],[SIZE,i*64+22],[SIZE,i*64+25],[0,i*64+89]],'#8a3a66',.5);},
};
