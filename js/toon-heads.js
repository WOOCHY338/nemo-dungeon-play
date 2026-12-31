// toon-heads.js — 애니메이션 얼굴 스무 개. 머리 모양과 색을 정하고 얼굴 그림을 직접 그린다. 얼굴 번호 10부터는 여자다.
import * as T from '../lib/three.module.js';
// skin 살빛, hair 머리색, tip 머리 끝과 머리에 켜진 빛의 색, eye 눈동자, cut 머리 모양(player-style.js의 comb), mark 얼굴의 기계 이음새와 무늬
export const HEADS=[
  {skin:0xe8b48c,hair:0x4a2c2a,tip:0x8a4a34,eye:'#c98a2e',cut:'shaved spiky left',mark:'cheek'},
  {skin:0xf4cba6,hair:0xd83a3a,tip:0xff9a4a,eye:'#3fb7c9',cut:'spiky messy',mark:'scar'},
  {skin:0xf8d9b8,hair:0xf2cf4a,tip:0xfff4a8,eye:'#2f7fe0',cut:'messy right',mark:'jaw'},
  {skin:0xc98a62,hair:0x20223a,tip:0x26e2ff,eye:'#7de05a',cut:'hawk shaved',mark:'temple'},
  {skin:0xf0c09a,hair:0xe8622a,tip:0xffc04a,eye:'#8a4ae0',cut:'slick shaved',mark:'line'},
  {skin:0xf8dcc4,hair:0xdfe6f4,tip:0x7ad8ff,eye:'#e04a6a',cut:'messy left',mark:'cheek'},
  {skin:0x9a6242,hair:0x2a1a24,tip:0xffd23e,eye:'#f0b03a',cut:'shaved slick',mark:'jaw'},
  {skin:0xf2c8a8,hair:0x2f4fc0,tip:0x5fe8ff,eye:'#4ae0c0',cut:'spiky right',mark:'temple'},
  {skin:0xe2a880,hair:0x3a8a5a,tip:0xb8ff5a,eye:'#d86a2a',cut:'messy',mark:'scar'},
  {skin:0xf4d2b4,hair:0x7a4ad0,tip:0xff7ad8,eye:'#e8d04a',cut:'long left',mark:'line'},
  {skin:0xf8d8c0,hair:0xf4eef8,tip:0xff9ad0,eye:'#9a5af0',cut:'bob blunt',mark:'cheek'},
  {skin:0xfae0ca,hair:0x3fd8b0,tip:0xb8ffe0,eye:'#ff5a7a',cut:'twin blunt',mark:'temple'},
  {skin:0xf0c4a4,hair:0x262a48,tip:0x4a7aff,eye:'#4ad0ff',cut:'long blunt',mark:'line'},
  {skin:0xf6cfae,hair:0xf0508a,tip:0xffb0c8,eye:'#4ab86a',cut:'tail left',mark:'scar'},
  {skin:0xb87850,hair:0xf2b83a,tip:0xfff09a,eye:'#38c0a0',cut:'bun messy',mark:'jaw'},
  {skin:0xfbe4d4,hair:0xb0c4f4,tip:0xf0f8ff,eye:'#5a7af0',cut:'long right',mark:'temple'},
  {skin:0xecbc9a,hair:0x8a2a6a,tip:0xff5fc0,eye:'#f0a03a',cut:'bob left',mark:'line'},
  {skin:0xf4cdb0,hair:0x1f7f98,tip:0x4affe0,eye:'#d05af0',cut:'bun blunt',mark:'cheek'},
  {skin:0xc88a64,hair:0xe86a3a,tip:0xffd06a,eye:'#5ad07a',cut:'spiky right',mark:'jaw'},
  {skin:0xf8dcc8,hair:0x9a7af8,tip:0xffa8f0,eye:'#ff7a9a',cut:'twin left',mark:'temple'},
];
const hex=c=>'#'+c.toString(16).padStart(6,'0'),mix=(c,k,t=0)=>{const a=new T.Color(c).lerp(new T.Color(t),k);return '#'+a.getHexString();};
export const CELL=256;
// 얼굴 한 칸(256×256). 가로는 x -.17~.17, 세로는 y 1.43~1.83을 덮는다.
export function drawFace(c,id){
  const {skin,hair,eye,mark}=HEADS[id],girl=id>9,S=CELL,shade=mix(skin,.34,0xa02a50),line='#2a1420',path=(f,fill,stroke,w=3)=>{c.beginPath();f();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.lineCap=c.lineJoin='round';c.stroke();}};
  c.save();c.fillStyle=hex(skin);c.fillRect(0,0,S,S);
  // 앞머리가 드리우는 그늘과 턱밑 그늘
  path(()=>{c.moveTo(0,0);c.lineTo(S,0);c.lineTo(S,104);for(let i=6;i>=0;i--)c.quadraticCurveTo((i+.5)*S/7+12,i%2?84:112,i*S/7,i%2?104:92);c.closePath();},shade);
  for(const m of[-1,1]){c.save();c.translate(S/2,0);c.scale(m,1);const x=52,y=145,w=girl?31:27,h=girl?31:24;
    path(()=>c.ellipse(64,y+36,17,7,-.1,0,7),mix(skin,.32,0xff3a6a));
    // 흰자, 눈동자, 빛
    path(()=>{c.moveTo(x-w,y+2);c.quadraticCurveTo(x-w*.4,y-h*1.25,x+w*.5,y-h*.92);c.quadraticCurveTo(x+w*1.12,y-h*.4,x+w*1.02,y+h*.12);c.quadraticCurveTo(x+w*.6,y+h*.86,x-w*.15,y+h*.76);c.quadraticCurveTo(x-w*.85,y+h*.6,x-w,y+2);},'#fffaf6');c.save();c.clip();
    c.fillStyle='rgba(120,70,130,.3)';c.fillRect(x-w-4,y-h*1.4,w*2.4,h*.6);const ix=x-3,iy=y-2;path(()=>c.ellipse(ix,iy,w*.6,h*.88,0,0,7),mix(eye,.55,0x100818));path(()=>c.ellipse(ix,iy+h*.3,w*.5,h*.56,0,0,7),eye);path(()=>c.ellipse(ix,iy+h*.55,w*.32,h*.26,0,0,7),mix(eye,.5,0xffffff));path(()=>c.ellipse(ix,iy,w*.22,h*.36,0,0,7),'#140a1c');c.restore();
    path(()=>c.ellipse(ix-m*8,iy-h*.42,7,8.5,0,0,7),'#fff');path(()=>c.arc(ix+m*8,iy+h*.36,3.4,0,7),'#fff');
    // 윗눈썹은 굵고 끝이 치켜 올라간다
    path(()=>{c.moveTo(x-w-1,y+1);c.quadraticCurveTo(x-w*.4,y-h*1.42,x+w*.5,y-h*1.08);c.quadraticCurveTo(x+w*1.1,y-h*.75,x+w*1.42,y-h*(girl?.78:.35));c.quadraticCurveTo(x+w*1.12,y-h*.25,x+w*1.04,y+h*.05);c.quadraticCurveTo(x+w*.95,y-h*.62,x+w*.4,y-h*.82);c.quadraticCurveTo(x-w*.4,y-h*1.02,x-w-1,y+1);},line);
    if(girl)path(()=>{c.moveTo(x+w*1.05,y-h*.3);c.lineTo(x+w*1.5,y-h*.25);},null,line,4);path(()=>{c.moveTo(x-w*.1,y+h*.9);c.quadraticCurveTo(x+w*.4,y+h*.98,x+w*.8,y+h*.56);},null,line,2.4);path(()=>{c.moveTo(x-w*.5,y-h*1.5);c.quadraticCurveTo(x+w*.2,y-h*1.78,x+w*.9,y-h*1.42);},null,mix(skin,.6,0x7a2040),2.4);
    // 눈썹
    const tilt=[0,6,-3,8,3][id%5];path(()=>{c.moveTo(x-w*.95,y-h*1.62+tilt);c.lineTo(x+w*1.0,y-h*2.0-(girl?2:0));c.lineTo(x+w*1.3,y-h*1.74);c.lineTo(x-w*.9,y-h*1.62+tilt+(girl?6:10));},mix(hair,.45,0x140a1c));c.restore();}
  // 코와 입
  path(()=>{c.moveTo(S/2+3,176);c.lineTo(S/2-4,190);c.lineTo(S/2+4,191);},null,mix(skin,.55,0x8a2040),3);path(()=>{c.moveTo(S/2+4,166);c.lineTo(S/2+9,188);c.lineTo(S/2+3,188);},shade);
  const mouth=id%4;if(mouth===0)path(()=>{c.moveTo(108,213);c.quadraticCurveTo(128,221,150,210);},null,line,3.6);if(mouth===1){path(()=>{c.moveTo(108,208);c.quadraticCurveTo(130,213,152,205);c.quadraticCurveTo(144,228,128,226);c.quadraticCurveTo(113,224,108,208);},'#8a1f3c',line,3);path(()=>{c.moveTo(112,210);c.quadraticCurveTo(130,215,149,208);c.lineTo(146,214);c.quadraticCurveTo(130,219,115,215);},'#fff');}if(mouth===2)path(()=>{c.moveTo(112,215);c.lineTo(146,213);},null,line,3.4);if(mouth===3){path(()=>{c.moveTo(108,216);c.quadraticCurveTo(134,218,152,206);},null,line,3.6);path(()=>{c.moveTo(152,206);c.lineTo(156,201);},null,line,3);}
  if(girl)path(()=>c.ellipse(129,223,9,3,0,0,7),mix(skin,.4,0xff2a5a));
  // 기계 이음새
  const seam=(p,w=2.6)=>path(()=>p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)),null,mix(skin,.62,0x3a1a40),w),lamp=(x,y,w,h,col)=>path(()=>c.roundRect(x,y,w,h,3),col);
  if(mark==='cheek'){seam([[38,176],[62,196],[62,222]]);seam([[218,176],[194,196],[194,222]]);lamp(56,196,12,5,'#23e6f0');}if(mark==='jaw'){seam([[70,236],[92,218],[92,200]]);seam([[186,236],[164,218],[164,200]]);lamp(160,204,8,14,'#f9ee2c');}
  if(mark==='temple'){seam([[14,120],[40,112],[52,90]]);for(let i=0;i<3;i++)lamp(18+i*9,126,5,9,'#ff2f87');}if(mark==='line'){seam([[76,186],[76,232]]);seam([[180,186],[180,232]]);seam([[76,196],[60,196]]);}if(mark==='scar'){path(()=>{c.moveTo(168,184);c.lineTo(206,166);c.lineTo(172,190);},mix(skin,.45,0xd0304a));lamp(100,64,56,6,'#23e6f0');}
  c.restore();
}
// 정수리에서 턱까지 고리로 이은 머리. 턱은 좁고 앞은 살짝 납작하다. cell은 그림에서 이 얼굴이 있는 자리 {u,v,w,h}이고 v는 위에서부터 잰다.
export function headShape(cell,girl){
  const rows=[[1.832,.02],[1.82,.07],[1.785,.118],[1.73,.148],[1.66,.156],[1.6,.153],[1.555,.143],[1.515,girl?.118:.127],[1.478,girl?.082:.095],[1.452,girl?.046:.06],[1.444,.012]],n=20,p=[],m=[],uv=[],index=[],P=(i,a)=>{const [y,r]=rows[i],f=Math.cos(a),low=Math.max(0,(1.6-y)/.156),front=f>0?.96+low*.12:1.14-low*.2;return new T.Vector3(Math.sin(a)*r,y,f*r*front+(f>0?low*low*.02:0)-.006*(1-low)+low*.022);};
  for(let i=0;i<rows.length;i++)for(let j=0;j<=n;j++){const a=(j/n*2-1)*Math.PI,v=P(i,a),e=P(i,a+.02).sub(P(i,a-.02)),d=P(Math.min(rows.length-1,i+1),a).sub(P(Math.max(0,i-1),a)),q=new T.Vector3().crossVectors(d,e).normalize();if(i===0)q.set(0,1,0);if(i===rows.length-1)q.set(0,-1,.3).normalize();p.push(v.x,v.y,v.z);m.push(q.x,q.y,q.z);
    const x=Math.abs(a)>Math.PI/2?Math.sign(v.x||1)*.166:v.x;uv.push(cell.u+(x/.34+.5)*cell.w,1-cell.v-Math.max(.01,Math.min(.99,(1.83-v.y)/.4))*cell.h);if(i&&j){const b=i*(n+1)+j,t=b-n-1;index.push(t-1,b-1,t,t,b-1,b);}}
  // 귀
  for(const s of[-1,1]){const at=p.length/3;for(const [x,y,z]of[[.148,1.65,-.005],[.172,1.655,-.035],[.166,1.6,-.03],[.146,1.585,-.005]]){p.push(s*x,y,z);const q=new T.Vector3(s,.1,.6).normalize();m.push(q.x,q.y,q.z);uv.push(cell.u+.02*cell.w,1-cell.v-.6*cell.h);}index.push(...(s>0?[0,3,1,1,3,2]:[0,1,3,1,2,3]).map(i=>at+i),...(s>0?[0,1,3,1,2,3]:[0,3,1,1,3,2]).map(i=>at+i));}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(m,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);return g;
}
