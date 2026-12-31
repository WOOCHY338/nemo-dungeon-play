// train.js — 하늘 전철의 그림: 네온 선로, 휘어지는 세 칸 열차와 그 안, 역의 이름판·노선도·개찰구·홀로그램. 부딪히는 규칙은 shared/rail.js와 블록이 정한다.
// 열차 하나는 뼈가 열다섯 개인 도형이다. 칸마다 뼈 다섯 개(몸통, 오른쪽 문 두 짝, 왼쪽 문 두 짝)라서 굽은 길에서 칸이 따로 꺾인다.
import * as T from '../lib/three.module.js';
import { Parts,MetalMaterials,METAL } from './cyber.js';
import { screenMesh,fadeAway } from './screens.js';
import { reducedMotion } from './effects.js';
import { LINES,STATIONS,FARE,TRAINS,CARS,CAR_PITCH,CAR_HALF,DOORS,DOOR_HALF,CEILING,SEAT,POLES,POLE_V,NECK,LIFTS_A,LIFT_B,SWAP_A,GATES_A,gateRow,poseAt,carPose,trainAt,waitFor,doorSide,stationOf,stationPoint } from '../shared/rail.js';
import { DOOR_TIME } from '../shared/vehicles.js';
const FONT='"Malgun Gothic",sans-serif',DARK='#0c0d1a',LIGHT='#e8f6ff',YELLOW='#fade34',tint=LINES.map(l=>new T.Color(l.color).getHex()),SHELL=0x59678f,SHADOW=0x20263e,INNER=0x8d9bc0,SEATS=[0x7c2f62,0x215f7c];
const NEAR_INSIDE=44,FAR_STATION=125;

// ---------- 글자와 노선도 그림 ----------
const canvas=(w,h)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');c.textBaseline='middle';return c;};
const write=(c,s,x,y,size,color,align='center',max=9999)=>{c.textAlign=align;c.font=`900 ${size}px ${FONT}`;c.fillStyle=color;c.fillText(s,x,y,max);};
const texture=c=>{const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};
const textMaterial=map=>fadeAway(new T.MeshBasicMaterial({map,toneMapped:false}));
const uvOf=(x,y,w,h,W,H)=>[x/W,1-(y+h)/H,(x+w)/W,1-y/H];
// 노선도에서 역의 자리. 환승역은 두 노선이 만나는 가운데에 있다.
const SPOT={1:[400,400],3:[400,130],5:[660,130],4:[900,130],6:[900,400],2:[650,400],9:[130,130],10:[130,400]},spotOf=id=>SPOT[id]??SPOT[stationOf(id).transfer];
const MAP_W=1024,MAP_H=1024,MAP_UV=uvOf(0,0,1024,520,MAP_W,MAP_H),STRIP_UV=[0,1].map(i=>uvOf(0,520+i*200,1024,200,MAP_W,MAP_H));
function mapTexture(){
 const c=canvas(MAP_W,MAP_H);c.fillStyle=DARK;c.fillRect(0,0,MAP_W,MAP_H);
 write(c,'노선도',28,38,38,YELLOW,'left');LINES.forEach((l,i)=>{c.fillStyle=l.color;c.fillRect(600+i*210,28,46,16);write(c,l.name,656+i*210,37,30,l.color,'left');});
 const loop=(x0,x1,color)=>{c.strokeStyle=color;c.lineWidth=18;c.lineJoin='round';c.beginPath();c.roundRect(x0,130,x1-x0,270,46);c.stroke();};loop(391,900,LINES[0].color);loop(130,409,LINES[1].color);
 for(const s of STATIONS){if(!SPOT[s.id])continue;const [x,y]=SPOT[s.id];c.beginPath();c.arc(x,y,s.transfer?24:17,0,7);c.fillStyle=LIGHT;c.fill();c.lineWidth=s.transfer?8:7;c.strokeStyle=s.transfer?DARK:LINES[s.line].color;c.stroke();if(s.transfer){c.beginPath();c.arc(x,y,9,0,7);c.fillStyle=DARK;c.fill();}
  write(c,s.name,x,y+(y<200?-48:52),32,LIGHT);if(s.transfer)write(c,'갈아타는 역',x,y+(y<200?52:92),23,YELLOW);}
 // 문 위에 붙이는 한 줄 노선도
 LINES.forEach((l,i)=>{const y=520+i*200,n=l.stops.length;c.fillStyle='#12142a';c.fillRect(0,y,1024,200);c.fillStyle=l.color;c.fillRect(0,y,1024,8);c.fillRect(70,y+78,884,16);
  l.stops.forEach((id,k)=>{const s=stationOf(id),x=70+884*k/(n-1);c.beginPath();c.arc(x,y+86,s.transfer?22:16,0,7);c.fillStyle=LIGHT;c.fill();if(s.transfer){c.beginPath();c.arc(x,y+86,10,0,7);c.fillStyle=LINES[1-i].color;c.fill();}write(c,s.name,Math.max(76,Math.min(948,x)),y+142,31,LIGHT,'center',880/(n-1)-8);});});
 return texture(c);
}
// 열차가 보여 주는 말: 역마다 '다음 역'과 '이번 역' 한 줄씩
const NEXT_ROWS=STATIONS.length*2;
function nextTexture(){
 const c=canvas(512,64*NEXT_ROWS);STATIONS.forEach((s,i)=>[0,1].forEach(k=>{const y=(i*2+k)*64;c.fillStyle='#080916';c.fillRect(0,y,512,64);c.fillStyle=LINES[s.line].color;c.fillRect(0,y,12,64);write(c,k?'이번 역':'다음 역',28,y+34,30,YELLOW,'left');write(c,s.name,150,y+34,40,LIGHT,'left',230);if(s.transfer)write(c,'갈아타기',498,y+34,26,LINES[1-s.line].color,'right');}));
 const t=texture(c);t.repeat.set(1,1/NEXT_ROWS);return t;
}
const rowOffset=(id,here)=>1-((id-1)*2+(here?1:0)+1)/NEXT_ROWS;
// 역의 글자판. 한 칸은 512x128이고 두 줄로 늘어놓는다.
const NOTES=['F 승강기','F 승강기 · 역 건물로','F 순환선 갈아타기','F 하늘선 갈아타기','개찰구 · 요금 '+FARE,'F 나가기 (공짜)','표 사는 곳','타는 곳','나가는 곳'],CELLS=STATIONS.length+NOTES.length,ROWS=Math.ceil(CELLS/2);
const cellUV=i=>uvOf((i%2)*512,(i>>1)*128,512,128,1024,ROWS*128),noteUV=k=>cellUV(STATIONS.length+k);
function boardTexture(){
 const c=canvas(1024,ROWS*128),cell=(i,draw)=>{c.save();c.translate((i%2)*512,(i>>1)*128);c.fillStyle=DARK;c.fillRect(0,0,512,128);draw();c.restore();};
 STATIONS.forEach((s,i)=>cell(i,()=>{const col=LINES[s.line].color;c.fillStyle=col;c.fillRect(0,0,512,10);c.fillRect(0,118,512,10);c.beginPath();c.arc(62,64,36,0,7);c.fill();write(c,String(LINES[s.line].id),62,67,46,DARK);write(c,s.name,112,56,54,LIGHT,'left',385);write(c,LINES[s.line].name+(s.transfer?' · 갈아타는 역':''),114,99,24,col,'left');}));
 NOTES.forEach((n,k)=>cell(STATIONS.length+k,()=>{const col=k===2?LINES[0].color:k===3?LINES[1].color:YELLOW;c.strokeStyle=col;c.lineWidth=7;c.strokeRect(6,6,500,116);write(c,n,256,68,46,col,'center',470);}));
 return texture(c);
}

// ---------- 도형 모으기 ----------
// 글자판 네모. n은 바라보는 쪽(x,z), 자리는 가운데다. 읽는 사람 쪽에서 왼쪽부터 글자가 시작한다.
class Quads{
 constructor(){this.p=[];this.uv=[];this.b=[];}
 add(x,y,z,[nx,nz],w,h,[u0,v0,u1,v1],bone=0,lean=0){const rx=nz*w/2,rz=-nx*w/2,q=(s,t)=>[x+rx*s-nx*lean*t,y+t*h/2,z+rz*s-nz*lean*t],A=q(-1,-1),B=q(1,-1),C=q(1,1),D=q(-1,1);this.p.push(...A,...B,...C,...A,...C,...D);this.uv.push(u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1);for(let i=0;i<6;i++)this.b.push(bone);return this;}
 build(rigged=false){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));if(rigged)bones(g,this.b);g.computeBoundingSphere();return g;}
}
function bones(g,list){const n=list.length,i=new Uint16Array(n*4),w=new Float32Array(n*4);list.forEach((b,k)=>{i[k*4]=b;w[k*4]=1;});g.setAttribute('skinIndex',new T.BufferAttribute(i,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4));}
// 뼈마다 만든 도형을 하나로 합친다. alpha가 있으면 투명한 정도도 정점에 넣는다.
class Rig{
 constructor(){this.list=[];}
 part(bone,make,alpha=1){const p=new Parts();make(p);this.list.push({p,bone,alpha});return this;}
 build(alpha=false){const pos=[],nor=[],col=[],idx=[],b=[];for(const {p,bone,alpha:a}of this.list){const first=pos.length/3,n=p.p.length/3;for(const v of p.p)pos.push(v);for(const v of p.n)nor.push(v);for(let i=0;i<n;i++){col.push(p.c[i*3],p.c[i*3+1],p.c[i*3+2]);if(alpha)col.push(a);b.push(bone);}for(const i of p.i)idx.push(first+i);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,alpha?4:3));g.setIndex(idx);bones(g,b);return g;}
}
// 단면을 이어 붙인 껍데기. 단면은 {u,pts:[[v,h]...]}이고 pick이 참인 면만 만든다.
function loft(sections,pick,dir){
 const p=[],n=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),V=(s,k)=>new T.Vector3(s.pts[k][0],s.pts[k][1],-s.u*dir);
 for(let i=1;i<sections.length;i++)for(let k=0;k<sections[0].pts.length;k++){if(!pick(i-1,k))continue;const s=sections[i-1],t=sections[i],m=(k+1)%s.pts.length,A=V(s,k),B=V(s,m),C=V(t,m),D=V(t,k),quad=dir>0?[A,B,C,A,C,D]:[A,C,B,A,D,C];
  for(let q=0;q<6;q+=3){a.subVectors(quad[q+1],quad[q]);b.subVectors(quad[q+2],quad[q]);c.crossVectors(a,b).normalize();for(let j=0;j<3;j++){const v=quad[q+j];p.push(v.x,v.y,v.z);n.push(c.x,c.y,c.z);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;
}

// ---------- 열차 한 대 ----------
// 칸의 자리 (u,v,h)는 앞이 -z, 오른쪽이 +x, 위가 +y다.
const box=(p,u,v,h,lu,lv,lh,color,o)=>p.box(v,h,-u,lv,lh,lu,color,o);
const BODY=6,WALL=.18,OUT=CAR_HALF+WALL,SILL=.84,HEAD=1.98; // 칸 몸통의 반 길이, 벽 두께, 창의 아래와 위
const PANES=[[-5.85,-4.1],[-2.3,2.3],[4.1,5.85]]; // 문 사이의 벽
const section=(u,w,h0,h1,h2,top=.78)=>({u,pts:[[-w*.8,h0],[w*.8,h0],[w,h0+.25],[w,h1],[w*top,h2],[-w*top,h2],[-w,h1],[-w,h0+.25]]});
const NOSE=[section(4.95,OUT,-.5,2.3,2.72),section(6.1,OUT*.98,-.5,1.75,2.5),section(7.25,OUT*.7,-.42,.62,.95)],GLASSY=(i,k)=>i===1&&k>=3&&k<=5;
function trainGeometry(line){
 const body=new Rig(),glow=new Rig(),clear=new Rig(),inside=new Rig(),dest=new Quads(),maps=new Quads(),ads=new Quads(),color=tint[line],seat=SEATS[line];
 for(let j=0;j<CARS;j++){
  const base=j*5,end=1-j; // end: 앞 칸 1, 뒤 칸 -1, 가운데 0
  body.part(base,p=>{
   box(p,0,0,-.13,12,OUT*2,.26,SHADOW);box(p,0,0,2.5,end?10.9:12,OUT*2-.1,.28,SHELL,end?{z:end*.55}:{});box(p,0,0,2.7,end?9.6:11,2.3,.16,SHADOW,end?{z:end*.9}:{});
   for(const s of[-1,1]){
    for(const [a,b]of PANES){if(end&&(end>0?a>4:b<-4))continue;const m=(a+b)/2,l=b-a;box(p,m,s*(CAR_HALF+WALL/2),SILL/2,l,WALL,SILL,SHELL);box(p,m,s*(CAR_HALF+WALL/2),(HEAD+2.4)/2,l,WALL,2.4-HEAD,SHELL);box(p,m,s*(OUT+.015),.3,l-.1,.03,.2,SHADOW);
     for(const u of l>3?[a,-.76,.76,b]:[a,b])box(p,u,s*(CAR_HALF+WALL/2),(SILL+HEAD)/2,.14,WALL,HEAD-SILL,SHADOW);}
    for(const d of DOORS){box(p,d,s*(CAR_HALF+WALL/2),(2.06+2.4)/2,1.8,WALL,.34,SHADOW);for(const e of[-1,1])box(p,d+e*(DOOR_HALF+.05),s*(CAR_HALF+WALL/2),1.03,.1,WALL+.04,2.06,METAL.dark);}
    box(p,0,s*1.05,-.72,10.4,.22,.8,METAL.dark);for(const u of[-4,4])box(p,u,s*1.2,-.62,2.2,.14,.5,SHELL); // 선로를 감싸는 자석 다리
   }
   if(end){p.geo(loft(NOSE,(i,k)=>!GLASSY(i,k),end),SHELL);const f=NOSE[2];p.box(0,.27,-end*7.26,OUT*1.1,1,.06,SHADOW);box(p,end*4.98,0,2.45,.1,3.2,.3,SHADOW);}
   for(const e of end?[-end]:[-1,1])for(const s of[-1,1])box(p,e*5.93,s*1.15,1.1,.14,.8,2.2,SHELL),box(p,e*6.1,s*.86,1.05,.26,.1,2.1,METAL.dark); // 칸 사이 문틀과 주름막
   for(const e of end?[-end]:[-1,1]){box(p,e*5.93,0,2.24,.14,3,.3,SHELL);box(p,e*6.1,0,2.14,.26,1.8,.1,METAL.dark);box(p,e*6.1,0,-.05,.3,1.7,.1,METAL.iron);}
  });
  glow.part(base,p=>{
   for(const s of[-1,1]){for(const [a,b]of PANES){if(end&&(end>0?a>4:b<-4))continue;box(p,(a+b)/2,s*(OUT+.03),.62,b-a,.03,.09,color);box(p,(a+b)/2,s*(OUT+.03),.5,b-a,.03,.03,0xe8f6ff);}box(p,0,s*1.05,-1.14,10.2,.24,.05,color);box(p,end*-.6,s*1.2,2.66,9.6,.07,.07,color);}
   for(const s of[-1,1])box(p,0,s*.55,CEILING-.02,11.2,.16,.03,0xf2f7ff);
   for(const s of[-1,1])box(p,0,s*.76,.012,11.4,.035,.02,color);
   for(const d of DOORS)for(const s of[-1,1])box(p,d,s*(CAR_HALF-.06),.014,1.5,.07,.02,YELLOWHEX);
   for(const e of end?[-end]:[-1,1])for(const s of[-1,1])box(p,e*5.85,s*.77,1.05,.02,.04,2.08,color);
   if(end){const lamp=end>0?0xf4fbff:0xff2430;for(const s of[-1,1])p.box(s*.72,.34,-end*7.3,.42,.12,.05,lamp).box(s*.95,.52,-end*7.1,.16,.34,.3,lamp);p.box(0,-.08,-end*7.3,1.5,.05,.05,color);box(p,end*4.72,0,.93,.05,2.6,.03,color);}
  });
  // 문 두 짝씩: 앞쪽으로 열리는 짝과 뒤쪽으로 열리는 짝
  [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([s,e],k)=>{const bone=base+1+k,v=s*(OUT+.05);for(const d of DOORS){const u=d+e*DOOR_HALF/2;
   body.part(bone,p=>{box(p,u,v,.42,DOOR_HALF,.06,.84,METAL.brass);box(p,u,v,1.98,DOOR_HALF,.06,.14,METAL.brass);for(const q of[-1,1])box(p,u+q*(DOOR_HALF/2-.05),v,1.38,.1,.06,1.1,METAL.brass);});
   glow.part(bone,p=>{for(const o of[-.035,.035])box(p,d+e*.03,v+o,1.02,.025,.01,1.9,color);});
   clear.part(bone,p=>box(p,u,v,1.38,DOOR_HALF-.2,.02,1.1,0x6fd0ff),.2);}});
  clear.part(base,p=>{for(const s of[-1,1])for(const [a,b]of PANES)if(!(end&&(end>0?a>4:b<-4)))box(p,(a+b)/2,s*(CAR_HALF+WALL/2),(SILL+HEAD)/2,b-a,.02,HEAD-SILL,0x6fd0ff);if(end)p.geo(loft(NOSE,GLASSY,end),0x4fb4e8);},.18);
  if(end)clear.part(base,p=>{for(const s of[-1,1])p.geo(new T.ConeGeometry(1.5,11,12,1,true),end>0?0xbfe8ff:0xff3050,{x:s*.8,y:.05,z:-end*12.7,rx:end*(Math.PI/2+.05)});},end>0?.035:.02); // 등불 빛줄기
  // 안
  inside.part(base,p=>{
   box(p,0,0,.004,11.7,3,.008,0x2b3150);for(let u=-5.5;u<=5.5;u+=1)box(p,u,0,.009,.03,1.45,.006,0x3d4670);box(p,0,0,CEILING,11.7,3,.03,0xaab6d6);
   for(const s of[-1,1]){
    for(const [a,b]of PANES){if(end&&(end>0?a>4:b<-4))continue;box(p,(a+b)/2,s*(CAR_HALF-.01),SILL/2,b-a,.02,SILL,INNER);box(p,(a+b)/2,s*(CAR_HALF-.01),(HEAD+CEILING)/2,b-a,.02,CEILING-HEAD,INNER);}
    for(const [a,b]of SEAT.zones){if(end&&(end>0?a>4:b<-4))continue;const l=b-a,m=(a+b)/2,mid=(SEAT.from+CAR_HALF)/2,w=CAR_HALF-SEAT.from;
     box(p,m,s*(mid+.06),.17,l-.1,w-.14,.34,0x3a4468);box(p,m,s*mid,SEAT.top-.07,l,w,.14,seat);box(p,m,s*(SEAT.back+.09),(SEAT.top+SEAT.backTop)/2,l,.16,SEAT.backTop-SEAT.top,seat);
     const n=Math.max(1,Math.round(l/.62));for(let i=1;i<n;i++)box(p,a+l*i/n,s*(mid-.01),SEAT.top+.005,.03,w+.01,.02,0x2a3050),box(p,a+l*i/n,s*(SEAT.back+.005),(SEAT.top+SEAT.backTop)/2,.03,.03,.6,0x2a3050);
     for(const e of[-1,1])box(p,m+e*(l/2+.02),s*(mid+.02),.45,.05,w,.9,INNER);
     if(l>3){box(p,m,s*1.3,1.98,l,.36,.04,METAL.light);box(p,m,s*1.12,2.05,l,.03,.03,METAL.light);} // 선반
    }
    for(const u of POLES){p.tube(s*POLE_V,CEILING/2,-u,.028,CEILING,0xd6e2f8);p.tube(s*POLE_V,1.15,-u,.036,.24,color);}
    p.tube(s*.84,1.93,0,.022,4,0xd6e2f8,{rx:Math.PI/2});for(let u=-1.6;u<=1.7;u+=.64){box(p,u,s*.84,1.83,.03,.012,.2,0x2a3050);box(p,u,s*.84,1.71,.15,.03,.03,YELLOWHEX);box(p,u,s*.84,1.6,.15,.03,.03,YELLOWHEX);for(const e of[-1,1])box(p,u+e*.07,s*.84,1.655,.025,.03,.13,YELLOWHEX);}
    if(end)box(p,end*4.62,s*1.2,.52,.42,.6,1.04,0x3a4468);
   }
   if(end){box(p,end*4.98,0,.46,.5,2.9,.92,0x3a4468);for(const s of[-1,0,1])box(p,end*5.05,s*.8,.98,.3,.5,.1,0x10131f);}
  });
  // 글자판: 바깥 옆과 앞, 안쪽 칸막이 위. 문 위에는 한 줄 노선도, 칸막이에는 영상
  for(const s of[-1,1]){dest.add(s*(OUT+.05),2.2,0,[s,0],2.1,.27,[0,0,1,1],base);for(const d of DOORS)maps.add(s*(CAR_HALF-.02),2.17,-d,[-s,0],1.66,.33,STRIP_UV[line],base);}
  for(const e of end?[-end]:[-1,1]){dest.add(0,2.23,-e*5.82,[0,e],1.76,.22,[0,0,1,1],base);for(const s of[-1,1]){const k=((j*2+(e>0?1:0)+(s>0?2:0))%4)/4;ads.add(s*1.13,1.38,-e*5.84,[0,e],.52,.78,[k,0,k+.25,1],base);}}
  if(end)dest.add(0,2.22,-end*4.9,[0,end],1.9,.24,[0,0,1,1],base),dest.add(0,.74,-end*7.31,[0,-end],1.3,.17,[0,0,1,1],base);
 }
 return {body:body.build(),glow:glow.build(),clear:clear.build(true),inside:inside.build(),dest:dest.build(true),maps:maps.build(true),ads:ads.build(true)};
}
const YELLOWHEX=0xfade34;
const _m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(0,0,0,'YXZ'),_v=new T.Vector3(),ONE=new T.Vector3(1,1,1),_pose={x:0,y:0,z:0,yaw:0,pitch:0},_out={};
const matrixOf=(p,m)=>m.compose(_v.set(p.x,p.y,p.z),_q.setFromEuler(_e.set(p.pitch,p.yaw,0)),ONE);
class Train{
 constructor(view,index){
  this.index=index;this.root=new T.Group();this.root.matrixAutoUpdate=false;view.scene.add(this.root);const line=this.line=trainAt(0,index,_out).line,g=view.shapes[line]??=trainGeometry(line);
  this.bones=Array.from({length:CARS*5},()=>new T.Bone());this.skeleton=new T.Skeleton(this.bones,this.bones.map(()=>new T.Matrix4()));
  this.word=view.nextMap.clone();this.word.needsUpdate=true;const same=new T.Matrix4(),add=(geometry,material,order=0)=>{const m=new T.SkinnedMesh(geometry,material);m.bind(this.skeleton,same);m.matrixAutoUpdate=false;m.frustumCulled=false;m.renderOrder=order;this.root.add(m);return m;};
  this.body=add(g.body,view.metal.current);this.glow=add(g.glow,view.glowMaterial);this.inside=add(g.inside,view.cabin);this.dest=add(g.dest,textMaterial(this.word));this.maps=add(g.maps,view.mapMaterial);this.ads=add(g.ads,view.adMaterial);this.clear=add(g.clear,view.clearMaterial,2);this.root.visible=false;
 }
 update(clock,eye,riding,range,metal){
  const t=trainAt(clock,this.index,_out);poseAt(t.s,this.line,_pose);const far=Math.hypot(_pose.x-eye.x,_pose.y-eye.y,_pose.z-eye.z),on=riding||far<range+20;this.root.visible=this.root.matrixWorldAutoUpdate=on;if(!on)return;
  this.inside.visible=this.maps.visible=this.ads.visible=riding||far<NEAR_INSIDE;this.body.material=metal;
  const side=t.station?doorSide(t.station):0,open=t.doors*(DOOR_HALF-.04);
  for(let j=0;j<CARS;j++){carPose(t.s,this.line,j,_pose);const car=matrixOf(_pose,this.bones[j*5].matrixWorld);if(j===1)this.root.matrix.copy(car);for(let k=0;k<4;k++){const slide=(k<2?side>0:side<0)?(k%2?open:-open):0;this.bones[j*5+1+k].matrixWorld.multiplyMatrices(car,_m.makeTranslation(0,0,slide));}}
  this.root.matrixWorldNeedsUpdate=true;this.word.offset.y=t.station?rowOffset(t.station,true):rowOffset(t.next,false);
 }
}

// ---------- 역의 장식 ----------
// 자동문 한 짝: x는 문틀(0)에서 가운데(1), y는 바닥(0)에서 높이 3까지. 열리면 문틀 쪽으로 납작하게 접힌다.
const paneShape=()=>new Rig().part(0,p=>p.box(.5,1.5,0,1,3,.05,0x9fc4ff),.24).part(0,p=>{p.box(.975,1.5,0,.05,3,.09,0xffffff);p.box(.5,.05,0,1,.1,.08,0xffffff);p.box(.5,2.95,0,1,.1,.08,0xffffff);p.box(.5,1.15,0,1,.14,.07,0xffffff);},.95).build(true);
// 승강기 칸: 3x3칸 통 안을 오르내린다. y=0이 바닥 윗면이다.
const cabShape=()=>{const p=new Parts();p.box(0,-.05,0,2.8,.12,2.8,METAL.dark);p.box(0,3.1,0,2.8,.14,2.8,METAL.dark);for(const x of[-1.33,1.33])for(const z of[-1.33,1.33])p.box(x,1.52,z,.12,3.1,.12,METAL.iron);for(const x of[-1.3,1.3])p.box(x,1,0,.07,.07,2.6,METAL.brass);return p.build();};
const cabGlow=color=>{const p=new Parts();for(const s of[-1,1]){p.box(s*1.36,.03,0,.06,.05,2.7,color);p.box(0,.03,s*1.36,2.7,.05,.06,color);p.box(s*1.3,3,0,.08,.05,2.5,color);}p.box(0,3.02,0,1.3,.03,1.3,0xf2f7ff);return p.build();};
const spot=p=>Math.round(p.x*2)+','+Math.round(p.y)+','+Math.round(p.z*2),_p_m=new T.Matrix4(),_p_q=new T.Quaternion(),_p_s=new T.Vector3(),_p_v=new T.Vector3(),UP=new T.Vector3(0,1,0),_p_c=new T.Color();
class StationView{
 constructor(view,s){
  this.s=s;this.root=new T.Group();view.scene.add(this.root);this.root.visible=false;const metal=new Parts(),glow=new Parts(),text=new Quads(),map=new Quads(),color=tint[s.line],over=stationOf(s.transfer);
  const P=(a,b,y)=>stationPoint(s,a,b,y),dir=(a,b)=>[a*s.dir[0]+b*s.side[0],a*s.dir[1]+b*s.side[1]],put=(p,a,b,y,la,lb,h,c)=>{const q=P(a,b,y),w=dir(la,lb);p.box(q.x,q.y,q.z,Math.abs(w[0]),h,Math.abs(w[1]),c);},say=(q,a,b,y,face,w,h,uv)=>{const at=P(a,b,y);q.add(at.x,at.y,at.z,dir(...face),w,h,uv);};
  // 노선도 한 장과 지금 역을 둘러싼 노란 네모
  const plan=(a,b,y,face,w)=>{const h=w*520/1024;say(map,a,b,y,face,w,h,MAP_UV);const [mx,my]=spotOf(s.id),off=(mx/1024-.5)*w,n=dir(...face),c=P(a,b,y),x=c.x+n[1]*off+n[0]*.03,z=c.z-n[0]*off+n[1]*.03,Y=y+(.5-my/520)*h,r=w*.036,t=w*.007,flat=(ax,ay,lw,lh)=>glow.box(x+n[1]*ax,Y+ay,z-n[0]*ax,Math.abs(n[1])*lw+.02,lh,Math.abs(n[0])*lw+.02,YELLOWHEX);flat(-r,0,t,r*2);flat(r,0,t,r*2);flat(0,r,r*2+t,t);flat(0,-r,r*2+t,t);};
  const y=s.platform,name=cellUV(s.id-1);
  // 승강장: 매단 이름판, 벽의 노선도와 이름, 승강기 안내
  for(const a of[-12.5,-3.5,13.5]){for(const f of[-1,1])say(text,a,4+f*.09,y+5.4,[0,f],6,1.5,name);put(metal,a,4,y+5.4,6.2,.14,1.64,METAL.dark);for(const e of[-2.4,2.4])put(metal,a+e,4,y+7.6,.08,.08,2.8,METAL.iron);}
  plan(-12.5,14.97,y+3.4,[0,-1],6);if(!over)say(text,12.5,14.97,y+3.6,[0,-1],6,1.5,name);
  // 승강기 한 면: 빛나는 문틀, 안내판, 발밑의 네모. b는 유리벽, f는 사람이 서는 쪽
  const door=(a,b,f,h,note,col)=>{say(text,a,b+f*.06,h+4.1,[0,f],3.6,.9,noteUV(note));for(const e of[-1.5,1.5])put(glow,a+e,b+f*.05,h+1.6,.12,.05,3.2,col);put(glow,a,b+f*.05,h+3.25,3.1,.05,.12,col);put(glow,a,b+f*1.1,h+.02,2.4,2,.02,col);put(metal,a,b+f*1.1,h+.03,2.1,1.7,.02,METAL.dark);};
  // 바닥 화살표. fa,fb는 가리키는 쪽
  const arrow=(a,b,h,fa,fb,col)=>{const q=P(a,b,h+.025),[fx,fz]=dir(fa,fb);for(const e of[-1,1]){const vx=fx-e*-fz,vz=fz-e*fx;glow.box(q.x-fx*.3+-fz*e*.3,q.y,q.z-fz*.3+fx*e*.3,.24,.02,1,col,{ry:Math.atan2(vx,vz)});}};
  if(s.ground)for(const a of LIFTS_A){door(a,LIFT_B-2.5,-1,y,1,color);for(const b of[7.9,6.6,5.3])arrow(a,b,y,0,-1,color);}
  if(s.ground){say(text,.5,LIFT_B-3.1,y+4.1,[0,-1],3.4,.85,noteUV(8));put(metal,.5,LIFT_B-3,y+4.1,3.6,.12,1,METAL.dark);}
  if(over)for(const a of[7.4,8.8,10.2])arrow(a,8.2,y,1,0,tint[1-s.line]);
  if(over)door(SWAP_A,LIFT_B-2.5,-1,y,s.line?2:3,tint[1-s.line]);
  for(let j=-1;j<=1;j++)for(const d of DOORS)for(const e of[-.9,.9])put(glow,j*CAR_PITCH+d+e,3.4,y+.015,.1,1.6,.02,YELLOWHEX); // 줄 서는 자리
  put(glow,0,2.16,y+.012,40,.24,.02,color);for(const b of[6,13.5])for(let a=-14;a<=14;a+=4)put(glow,a,b,y+8.96,2,.24,.05,0xf2f7ff);
  if(s.ground){
   const g=s.ground,{a0,a1,b1}=s.hall,G=gateRow(s)+.5;
   for(const f of[-1,1])say(text,.5,b1+.5+f*.62,g+9.6,[0,f],9.6,2.4,name);put(metal,.5,b1+.5,g+9.6,10,1.1,2.6,METAL.dark);
   // 개찰구 세 칸: 낮은 몸통과 그 사이의 빛나는 문. 돈을 내면 게임 규칙이 안으로 옮겨 준다.
   for(const a of[-4,-1,2,5]){put(metal,a,G,g+.55,.5,2.6,1.1,METAL.brass);put(metal,a,G,g+1.13,.58,2.7,.08,METAL.dark);for(const f of[-1,1])put(glow,a,G+f*1.32,g+.75,.3,.02,.36,f>0?METAL.green:YELLOWHEX);put(glow,a,G,g+1.18,.1,2.4,.03,color);}
   for(const a of GATES_A){for(const f of[-1,1])put(glow,a,G+f*1.6,g+.02,2,.14,.02,YELLOWHEX);arrow(a,b1-1.2,g,0,-1,YELLOWHEX);arrow(a,b1+.6,g,0,-1,YELLOWHEX);}
   for(const a of LIFTS_A)for(let b=G-1.9;b>LIFT_B+4.3;b-=1.3)arrow(a,b,g,0,-1,color);
   say(text,.5,LIFT_B+3.1,g+5.6,[0,1],5.6,1.4,noteUV(7));put(metal,.5,LIFT_B+3,g+5.6,5.8,.12,1.54,METAL.dark);
   say(text,.5,G+.54,g+3.4,[0,1],5.6,1.4,noteUV(4));say(text,.5,G-.54,g+3.4,[0,-1],5.6,1.4,noteUV(5));
   for(const a of LIFTS_A)door(a,LIFT_B+2.5,1,g,0,color);
   const w=Math.min(8,(a1-6)*1);plan(6+w/2,G+.54,g+3.6,[0,1],w);say(text,Math.min(9.5,a1-1),b1-1.94,g+3.4,[0,1],2.6,.65,noteUV(6));say(map,a0+1.04,b1-10,g+5,[1,0],8,8*200/1024,STRIP_UV[s.line]);
   for(const b of[7,G+2.5])for(const a of[-13,-7,.5,7,13])if(a>a0+2&&a<a1-1)put(glow,a,b,g+9.95,3.2,.3,.05,0xf2f7ff);
   // 승강기 통을 타고 오르는 빛
   for(const a of LIFTS_A)for(let h=g+14;h<y-3;h+=4)for(const f of[-1,1])put(glow,a,LIFT_B+f*2.53,h,2,.05,.14,color);
  }
  const mesh=(g,m)=>{g.computeBoundingSphere();const o=new T.Mesh(g,m);o.matrixAutoUpdate=false;this.root.add(o);return o;};
  this.metal=mesh(metal.build(),view.metal.current);mesh(glow.build(),view.glowMaterial);mesh(text.build(),view.boardMaterial);mesh(map.build(),view.mapMaterial);
  // 자동문과 승강기 칸. 문마다 두 짝이고, 자리(spot)로 지금 지나는 문을 찾는다.
  this.gates=[];const leaf=(p,a,b,h,half,col)=>{const c=P(a,b,h),sides=[-1,1].map(e=>({x:c.x+e*half*s.dir[0],y:h,z:c.z+e*half*s.dir[1],turn:Math.atan2(e*s.dir[1],-e*s.dir[0])}));this.gates.push({at:spot(p),sides,half,open:0,drawn:-1,col});};
  for(const l of s.lifts)leaf(l.from,l.a,LIFT_B+(l.from.y===s.platform?-2:2),l.from.y,1.5,l.a===SWAP_A?tint[1-s.line]:color);
  if(s.ground)for(const a of GATES_A)leaf(stationPoint(s,a,gateRow(s)+2,s.ground),a,gateRow(s)+.5,s.ground,1.25,YELLOWHEX);
  this.panes=new T.InstancedMesh(view.paneGeometry,view.clearMaterial,this.gates.length*2);this.panes.instanceMatrix.setUsage(T.DynamicDrawUsage);this.gates.forEach((d,i)=>{for(const k of[0,1])this.panes.setColorAt(i*2+k,_p_c.setHex(d.col));});this.root.add(this.panes);this.swing(null,0);this.panes.computeBoundingSphere();
  this.cabs=[];if(s.ground)for(const [a,low,high,col]of[...LIFTS_A.map(a=>[a,s.ground,y,color]),...over?[[SWAP_A,y,over.platform,tint[over.line]]]:[]]){const o=new T.Mesh(cabShape(),view.metal.gears),c=P(a,LIFT_B,low);o.add(new T.Mesh(cabGlow(col),view.glowMaterial));o.position.set(c.x,low,c.z);this.root.add(o);this.cabs.push({o,low,high,a});}
  // 지붕 위의 도는 고리. 환승역은 위층에만 있다.
  this.ring=null;if(!over||!s.ground){const p=new Parts();p.ring(0,0,0,2.6,.5,color,YELLOWHEX);const o=this.ring=new T.Mesh(p.build(),view.metal.gears),q=P(0,6,y+14.4);o.position.set(q.x,q.y,q.z);this.root.add(o);}
  const [fx,fz]=dir(0,-1);this.clockAt={p:P(4.5,4,y+5.4),turn:Math.atan2(fx,fz)};if(s.ground)this.hallClock={p:P(.5,gateRow(s)+1.3,s.ground+5.9),turn:Math.atan2(fx,fz)};
 }
 // 문을 열고 닫는다. door는 지나는 중인 문(passDoors), step은 이번에 움직일 양
 swing(door,step){
  let moved=false;const p=door?.p,want=!p?'':p.kind==='gate'?door.from?spot(p.gate.outside):'':door.from?spot(p.from):door.to?spot(p.to):'';
  this.gates.forEach((d,i)=>{const to=d.at===want?1:0;d.open=to>d.open?Math.min(to,d.open+step):Math.max(to,d.open-step);if(d.open===d.drawn)return;d.drawn=d.open;moved=true;const w=d.half*(1-.92*d.open*d.open*(3-2*d.open));d.sides.forEach((q,k)=>this.panes.setMatrixAt(i*2+k,_p_m.compose(_p_v.set(q.x,q.y,q.z),_p_q.setFromAxisAngle(UP,q.turn),_p_s.set(w,1,1))));});
  if(moved)this.panes.instanceMatrix.needsUpdate=true;
 }
 // 승강기 칸은 타고 있는 사람을 따라가고, 아무도 없으면 가까운 층에 와서 기다린다.
 lift(door,feet,step){const p=door?.p;for(const c of this.cabs){const mine=p?.kind==='lift'&&p.a===c.a&&Math.min(p.from.y,p.to.y)===c.low&&(p.station===this.s||p.station.id===this.s.transfer),to=mine?Math.max(c.low,Math.min(c.high,feet)):Math.abs(feet-c.low)<=Math.abs(feet-c.high)?c.low:c.high,q=c.o.position;q.y=mine||step===Infinity?to:to>q.y?Math.min(to,q.y+step):Math.max(to,q.y-step);}}
}

export class TrainView{
 constructor({scene,world,gfx,camera}){
  Object.assign(this,{scene,world,gfx,camera});this.shapes=[];this.metal=new MetalMaterials(gfx);
  this.glowMaterial=fadeAway(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));this.cabin=fadeAway(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  this.clearMaterial=fadeAway(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,depthWrite:false,side:T.DoubleSide}));
  this.paneGeometry=paneShape();this.nextMap=nextTexture();this.mapMaterial=textMaterial(mapTexture());this.boardMaterial=textMaterial(boardTexture());const probe=screenMesh([{x:0,y:0,z:0,f:[0,1],w:1,h:1,channel:0}]);this.adMaterial=probe.material;probe.geometry.dispose();
  this.track=LINES.flatMap((l,i)=>this.lay(l,i));this.stations=STATIONS.map(s=>new StationView(this,s));this.trains=Array.from({length:TRAINS},(_,i)=>new Train(this,i));
  // 다음 열차 시각판 하나를 가장 가까운 승강장으로 옮겨 가며 쓴다. 앞뒤로 같은 글자가 보인다.
  const c=this.timeCanvas=canvas(512,192);this.timeMap=texture(c);const q=new Quads().add(0,0,.09,[0,1],3.2,1.2,[0,0,1,1]).add(0,0,-.09,[0,-1],3.2,1.2,[0,0,1,1]);this.timeBoard=new T.Mesh(q.build(),textMaterial(this.timeMap));this.timeBoard.visible=false;this.timeText='';scene.add(this.timeBoard);
 }
 // 선로: 가운데 들보, 양옆의 네온 줄, 네 칸마다 받침. 노선 하나를 도형 하나로 그린다. 먼 곳은 안개처럼 투명해진다.
 lay(l,line){
  const n=1,step=l.length,out=[],color=new T.Color(tint[line]),dark=new T.Color(0x2c3354),side=new T.Color(0x1a1f38),pale=new T.Color(0x56628c),p={};
  const RAIL=[[-.72,-.62,dark,.72,-.62],[.72,-.62,side,.72,-1.38],[.72,-1.38,side,-.72,-1.38],[-.72,-1.38,side,-.72,-.62],[-.5,-.6,color,-.36,-.6],[.36,-.6,color,.5,-.6],[.735,-.86,color,.735,-1],[-.735,-1,color,-.735,-.86]]; // 왼쪽 위에서 시작하는 줄마다 (v,h) 두 점
  for(let i=0;i<n;i++){
   const pos=[],col=[],idx=[],mid=stationOf(l.stops[0]),y0=mid.platform,cuts=Math.ceil(step/2);const at=(v,h)=>{pos.push(p.x+Math.cos(p.yaw)*v-mid.x,p.y+h-y0,p.z-Math.sin(p.yaw)*v-mid.z);};
   for(let k=0;k<=cuts;k++){poseAt((i+k/cuts)*step,line,p);for(const [v0,h0,c,v1,h1]of RAIL){at(v0,h0);at(v1,h1);col.push(c.r,c.g,c.b,c.r,c.g,c.b);}}
   const w=RAIL.length*2;for(let k=0;k<cuts;k++)for(let r=0;r<w;r+=2){const a=k*w+r,b=a+w;idx.push(a,a+1,b,a+1,b+1,b);}
   for(let s=0;s<step-1;s+=4){for(const e of[-.14,.14]){poseAt(i*step+s+e,line,p);const c=e<0?pale:side;for(const [v,h]of[[-1.02,-1.36],[1.02,-1.36],[1.02,-1.56],[-1.02,-1.56]]){at(v,h);col.push(c.r,c.g,c.b);}}const b=pos.length/3-8;for(const f of[[0,1,2,3],[5,4,7,6],[1,5,6,2],[4,0,3,7],[4,5,1,0],[3,2,6,7]])idx.push(b+f[0],b+f[2],b+f[1],b+f[0],b+f[3],b+f[2]);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeBoundingSphere();
   const m=new T.Mesh(g,this.trackMaterial??=fadeAway(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide})));m.position.set(mid.x,y0,mid.z);m.matrixAutoUpdate=false;m.updateMatrix();m.visible=false;this.scene.add(m);const b=g.boundingSphere;out.push({m,x:mid.x+b.center.x,z:mid.z+b.center.z,r:b.radius});}
  return out;
 }
 clock(clock,s,seconds){
  const text=s.id+'.'+seconds;if(text===this.timeText)return;this.timeText=text;const c=this.timeCanvas,l=LINES[s.line],to=stationOf(l.stops[(l.stops.indexOf(s.id)+1)%l.stops.length]);c.fillStyle='#080916';c.fillRect(0,0,512,192);c.strokeStyle=l.color;c.lineWidth=8;c.strokeRect(4,4,504,184);
  write(c,to.name+' 방면',256,56,40,LIGHT,'center',480);write(c,seconds?`다음 열차 ${seconds<60?seconds+'초':Math.floor(seconds/60)+'분 '+seconds%60+'초'}`:'열차가 와 있어요',256,130,46,seconds?YELLOW:l.color,'center',480);this.timeMap.needsUpdate=true;
 }
 // clock은 1/60초 단위(소수 가능), eye는 눈의 자리, riding은 타고 있는 열차 번호나 -1. door는 지나는 중인 승강기나 개찰구(passDoors)다. 들판이 아니면 hide()를 부른다.
 update(clock,eye,riding=-1,door=null){
  const gone=clock-(this.at??clock-99);this.at=clock;const jump=gone<0||gone>30,feet=eye.y-1.62;
  this.hidden=false;const fog=Math.min(110,this.scene.fog?.far??110),metal=this.metal.current,time=clock/60,still=reducedMotion();this.metal.sync(this.world);this.metal.high.color.setScalar(1);
  for(const t of this.track)t.m.visible=Math.hypot(t.x-eye.x,t.z-eye.z)-t.r<fog;
  let best=null,near=50;for(const v of this.stations){const {s}=v,d=Math.hypot(s.x-eye.x,s.z-eye.z),on=d<Math.min(FAR_STATION,fog+20);v.root.visible=v.root.matrixWorldAutoUpdate=on;if(!on)continue;v.metal.material=metal;v.swing(door,jump?1:gone/DOOR_TIME);v.lift(door,feet,jump?Infinity:gone/3);if(v.ring&&!still)v.ring.rotation.set(0,time*.5,time*.3);const e=Math.hypot(d,eye.y-s.platform-1.6);if(e<near){near=e;best=v;v.clockNow=v.clockAt;}if(v.hallClock){const h=Math.hypot(d,eye.y-s.ground-1.6);if(h<near){near=h;best=v;v.clockNow=v.hallClock;}}}
  this.timeBoard.visible=!!best;if(best){const {p,turn}=best.clockNow;this.timeBoard.position.set(p.x,p.y,p.z);this.timeBoard.rotation.y=turn;this.clock(clock,best.s,Math.ceil(waitFor(clock,best.s.id)));}
  for(let i=0;i<this.trains.length;i++)this.trains[i].update(clock,eye,riding===i,fog,metal);
 }
 // 던전에 있을 때 모두 숨긴다.
 hide(){if(this.hidden)return;this.hidden=true;for(const t of this.track)t.m.visible=false;for(const v of this.stations)v.root.visible=false;for(const t of this.trains)t.root.visible=false;this.timeBoard.visible=false;}
}
