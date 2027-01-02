// venue-rooms.js — 라이트 시티에서 들어갈 수 있는 건물의 1층. roomShell은 멀리서도 보이는 벽, 문, 창틀이고 roomInside는 가까이 가면 보이는 바닥, 벽지, 가구, 조명이다.
// 자리와 막히는 가구는 shared/light-venues.js의 boxes와 맞춘다. b는 buildings.js의 Shell이고 (u, 높이, v)로 적는다. v가 +인 쪽이 문이다.
import { NEONS } from './building-shapes.js';
import { ROOM_H,DOOR_HALF,DECK } from '../shared/light-venues.js';
const [CY,PK,YE,VI]=NEONS,DARK=0x1b1d28,STEEL=0x5c6278,PALE=0xe4e2f4,WOOD=0x8a5a3c,INKY=0x10122a,LEAF=0x3fae7c,T=.75;
export function roomShell(v,spec){
  const {w,d}=v,H=ROOM_H,main=spec.main,n=spec.neon,m=spec.neon2;
  return b=>{
    for(const s of[-1,1])b.box(s*(w-T/2),H/2,0,T,H,d*2,main);b.box(0,H/2,-d+T/2,w*2,H,T,main);
    // 앞벽: 모서리 기둥, 창 아래 턱, 위의 간판 자리, 문틀. 창에는 유리 대신 가는 살만 그려 안이 들여다보인다.
    const z=d-T/2,edge=w-1.3,left=DOOR_HALF+.35,mid=(edge+left)/2,span=edge-left;
    for(const s of[-1,1]){b.box(s*(w-.65),H/2,z,1.3,H,T,main).box(s*mid,.4,z,span,.8,T,main).box(s*mid,.84,z,span,.1,T+.12,n,{glow:.9}).box(s*(DOOR_HALF+.15),2,z,.4,4,T+.2,DARK).box(s*(DOOR_HALF+.15),2,z+T/2+.12,.14,3.9,.06,n,{glow:.95});
      for(let i=1;i<4;i++)b.box(s*(left+span*i/4),2.4,z,.07,3.1,.1,DARK);b.box(s*mid,2.6,z,span,.07,.1,DARK);}
    b.box(0,4.5,z,w*2-1,1,T,main).box(0,4,z+.1,DOOR_HALF*2+.7,.2,T+.2,n,{glow:.95}).box(0,H-.06,0,w*2-.1,.12,d*2-.1,DARK).box(0,.03,d+.9,DOOR_HALF*2,.06,1.7,n,{glow:.55});
    // 바깥벽: 기둥과 받침돌, 판 사이의 홈, 배관, 환기구
    const TRIM=0x343a4e,side=Math.max(2,Math.round(d*2/3)),back=Math.max(2,Math.round(w*2/3));
    for(const s of[-1,1]){for(let i=0;i<=side;i++)b.box(s*(w+.07),H/2,-d+.2+(d*2-.4)*i/side,.22,H,.36,TRIM);b.box(s*(w+.06),.28,0,.2,.56,d*2,TRIM).box(s*(w+.03),2.55,0,.1,.08,d*2,TRIM).box(s*(w+.12),1.5,-d*.4,.2,1.1,1.3,0x9a9ca8).box(s*(w+.2),H/2,d*.45,.13,H,.13,0x7d7468);for(let i=0;i<5;i++)b.box(s*(w+.23),1.15+i*.18,-d*.4,.02,.06,1.1,DARK);}
    for(let i=0;i<=back;i++)b.box(-w+.2+(w*2-.4)*i/back,H/2,-d-.07,.36,H,.22,TRIM);b.box(0,.28,-d-.06,w*2,.56,.2,TRIM).box(0,2.55,-d-.03,w*2,.08,.1,TRIM);
    // 지붕 둘레의 처마와 가는 네온 관, 문 위 차양
    for(const s of[-1,1])b.box(s*(w+.1),H+.22,0,.4,.5,d*2+.6,TRIM).box(s*(w+.33),H+.22,0,.08,.13,d*2+.6,n,{glow:.95}).box(0,H+.22,s*(d+.1),w*2+.6,.5,.4,TRIM).box(0,H+.22,s*(d+.33),w*2+.6,.13,.08,n,{glow:.95});b.box(0,H+.1,0,w*2,.2,d*2,DARK);
    b.box(0,4.25,d+.9,w*1.2,.16,1.9,DARK).box(0,4.25,d+1.86,w*1.2,.2,.08,m,{glow:.95});for(const s of[-1,1])b.box(s*(w-.6),2.6,d+.08,.1,3.6,.1,m,{glow:.9});
  };
}
// 가구 조각
const counter=(b,u,v,hw,hd,top,body,glow)=>b.box(u,.52,v,hw*2,1.04,hd*2,body).box(u,1.08,v,hw*2+.2,.1,hd*2+.2,top).box(u,.3,v+hd+.03,hw*2-.2,.1,.05,glow,{glow:.95}).box(u,.92,v+hd+.03,hw*2-.2,.05,.05,glow,{glow:.95});
const stool=(b,u,v,c)=>b.tube(u,.36,v,.06,.72,STEEL).tube(u,.74,v,.26,.12,c,{sides:12}).tube(u,.05,v,.24,.06,DARK,{sides:10});
const table=(b,u,v,c,n)=>b.tube(u,.5,v,.12,1,STEEL).tube(u,1,v,.95,.08,c,{sides:16}).tube(u,.95,v,.98,.04,n,{sides:16,glow:.9});
const sofa=(b,u,v,w,c,ry=0)=>b.geo(b.soft(w,.45,.85),c,{u,y:.35,v,ry}).geo(b.soft(w,.8,.28),c,{u:u-Math.sin(ry)*.38,y:.75,v:v-Math.cos(ry)*.38,ry});
const lamp=(b,u,v,c,y=3.6)=>b.box(u,(y+ROOM_H)/2,v,.04,ROOM_H-y,.04,DARK).geo(new b.T.ConeGeometry(.42,.34,10,1,true),DARK,{u,y:y+.1,v}).ball(u,y-.06,v,.17,c,.95);
const bottles=(b,u,y,v,n,gap=.28)=>{for(let i=0;i<n;i++){const c=[CY,PK,YE,VI,0x7ae0a0,0xff7a3a][i*5%6],x=u+(i-(n-1)/2)*gap;b.tube(x,y+.2,v,.09,.4,c,{glow:i%3?0:.7,sides:6}).tube(x,y+.48,v,.035,.18,PALE,{sides:5});}};
const cabinet=(b,u,v,ry,c,n,m)=>{const p=(x,y,z)=>({u:u+Math.cos(ry)*x+Math.sin(ry)*z,y,v:v-Math.sin(ry)*x+Math.cos(ry)*z,ry}),box=(x,y,z,W,H,D,col,o={})=>{b.geo(new b.T.BoxGeometry(W,H,D),col,{...p(x,y,z),...o});};
  box(0,1,-.1,1.1,2,.9,c);box(0,1.1,.5,1.1,.12,.6,DARK);box(-.28,1.24,.5,.06,.2,.06,PALE);box(-.28,1.36,.5,.12,.1,.12,PK,{glow:.8});for(let i=0;i<3;i++)box(.05+i*.16,1.18,.52,.1,.05,.1,[YE,CY,PK][i],{glow:.9});box(0,2.15,.1,1.15,.34,.8,DARK);box(0,2.15,.51,1,.24,.03,n,{glow:.95});for(const s of[-1,1])box(s*.56,1,-.05,.04,2,.8,m,{glow:.9});const q=p(0,1.62,.37);b.panel(q.u,q.y,q.v,.42,.36,n,m,ry);};
// 벽지, 바닥, 천장 조명
function base(b,v,{floor,wall,trim,ceil=DARK,tiles=0}){
  const w=v.w-T,d=v.d-T,H=ROOM_H;b.box(0,.02,0,w*2,.05,d*2,floor);if(tiles)for(let i=0;i<8;i++)for(let j=0;j<7;j++)if((i+j)%2)b.box((i-3.5)*w/4,.05,(j-3)*d/3.5,w/4-.04,.02,d/3.5-.04,tiles);
  for(const s of[-1,1])b.box(s*(w-.03),H/2,0,.06,H,d*2,wall).box(s*(w-.08),.12,0,.1,.24,d*2,DARK).box(s*(w-.08),3.9,0,.08,.08,d*2,trim,{glow:.95});b.box(0,H/2,-d+.03,w*2,H,.06,wall).box(0,3.9,-d+.08,w*2,.08,.08,trim,{glow:.95});b.box(0,H-.16,0,w*2,.08,d*2,ceil);
  for(const s of[-1,1])b.box(s*w*.45,H-.24,0,.22,.08,d*1.5,0xfff2d8,{glow:.9});
}
const frame=(b,u,y,v,w,h,c,m,ry=0)=>{const x=Math.cos(ry),z=-Math.sin(ry),n=[Math.sin(ry),Math.cos(ry)];b.geo(new b.T.BoxGeometry(w*2+.2,h*2+.2,.08),DARK,{u,y,v,ry}).panel(u+n[0]*.06,y,v+n[1]*.06,w,h,c,m,ry);};
const INSIDE={
  tower(b,v){
    base(b,v,{floor:0x3e4458,wall:0xd4d0ec,trim:YE,tiles:0x4a5284});const d=v.d;
    b.box(0,2.5,-6.6,6,5,2,PALE).box(0,1.6,-5.56,2.6,3.2,.08,STEEL).box(0,1.6,-5.5,.05,3.2,.05,DARK).box(0,3.4,-5.5,3,.16,.1,YE,{glow:.95});for(const s of[-1,1])b.box(s*1.4,1.6,-5.5,.12,3.3,.1,CY,{glow:.95}).box(s*2.2,1.4,-5.5,.24,.4,.06,s<0?YE:PK,{glow:.9});frame(b,-0,4.3,-5.54,1.3,.35,CY,YE);
    for(const s of[-1,1]){sofa(b,s*5.5,.2,1.1,s<0?0x8c2f58:0x2f6a80,-s*Math.PI/2);counter(b,s*5.5,1.6,1.1,2.2,PALE,0x4a4f86,YE);frame(b,s*(v.w-T-.1),2.5,1.5,2.2,1.1,s<0?PK:CY,YE,-s*Math.PI/2);b.tube(s*6.2,.4,6,.5,.8,STEEL).ball(s*6.2,1.4,6,.8,LEAF).ball(s*6.5,2.1,6.1,.5,0x4fc28a);}
    // 로비 가운데에 매달린 라이트 타워 모형
    b.hoop(0,4.2,1.2,1.7,.07,YE).hoop(0,3.9,1.2,1.2,.05,CY).tube(0,3.2,1.2,.12,1.6,PALE,{top:.04}).ball(0,4.1,1.2,.26,YE,1);
    // 전망대: 바닥, 망원경, 의자, 안쪽 기둥의 화면
    const y=DECK,r=v.w-1.6;b.tube(0,y+.03,0,r,.05,0x3e4458,{sides:40}).hoop(0,y+.06,0,r-.4,.05,YE).hoop(0,y+.06,0,4,.04,CY).tube(0,y+4.85,0,v.w-.4,.12,0x2e3240,{sides:36}).hoop(0,y+4.7,0,r-.5,.07,PK).hoop(0,y+4.7,0,3.4,.07,CY);
    b.tube(0,y+2.4,0,2.05,4.9,0x4a5284,{sides:20});b.box(0,y+1.5,2.06,1.9,3,.12,STEEL).box(0,y+3.1,2.12,2.1,.14,.1,YE,{glow:.95});for(const q of[1,2,3]){const a=q*Math.PI/2;b.panel(Math.sin(a)*2.12,y+2.2,Math.cos(a)*2.12,1,.8,[CY,PK,YE][q-1],[PK,YE,CY][q-1],a);}
    for(const s of[-1,1])b.tube(0,y+.6,s*7.1,.07,1.2,STEEL).geo(new b.T.CylinderGeometry(.16,.24,.9,10),PALE,{u:0,y:y+1.35,v:s*7.2,rx:s*(Math.PI/2+.1)}).tube(0,y+.05,s*7.1,.4,.1,DARK,{sides:12}).ball(0,y+1.38,s*7.66,.16,CY,.9);
    for(let i=0;i<8;i++){const a=(i+.5)/8*Math.PI*2;if(Math.abs(Math.cos(a))>.95)continue;b.tube(Math.sin(a)*4.6,y+.28,Math.cos(a)*4.6,.42,.5,i%2?0x8c2f58:0x2f6a80,{sides:12});}
  },
  arcade(b,v){
    base(b,v,{floor:0x241a4a,wall:0x3a2a6a,trim:PK,tiles:0x3b2b78});
    for(const s of[-1,1])for(let i=0;i<4;i++)cabinet(b,s*5.5,-4.8+i*1.55,-s*Math.PI/2,[0x8c2f58,0x2f6a80,0x4a4f86,0x9a5548][(i+(s>0?2:0))%4],NEONS[i%4],NEONS[(i+1)%4]);
    counter(b,0,-5,2.6,.8,PALE,0x5d4a8c,YE);for(let i=0;i<7;i++)b.ball(-2+i*.66,1.34,-5+(i%2)*.24,.2,[PK,CY,YE,VI,LEAF][i%5]);b.box(0,2.9,-v.d+T+.2,5,1.3,.3,DARK);for(let i=0;i<8;i++)b.ball(-2+i*.58,2.65,-v.d+T+.42,.21,[YE,PK,CY,PALE][i%4]).box(-2+i*.58,3.2,-v.d+T+.42,.3,.3,.2,[CY,VI,PK][i%3]);
    // 천장의 커다란 픽셀 무늬와 벽의 별
    for(const [i,row]of['0110110','1111111','1111111','0111110','0011100','0001000'].entries())[...row].forEach((c,k)=>{if(c==='1')b.box((k-3)*.36,ROOM_H-.3,(i-2)*.36+1.4,.32,.1,.32,i<2?PK:YE,{glow:.95});});
    for(const s of[-1,1])frame(b,s*(v.w-T-.1),2.7,3.4,1.5,.9,s<0?CY:YE,PK,-s*Math.PI/2);b.geo(new b.T.TorusGeometry(.5,.18,8,16),PK,{u:5.2,y:.3,v:3.4,rx:Math.PI/2}).tube(5.2,.35,3.4,.45,.3,YE,{sides:14});
  },
  bar(b,v){
    base(b,v,{floor:0x3a2430,wall:0x4a2a44,trim:VI,ceil:0x22142a});
    counter(b,-1.5,-3.6,4,.8,0x6a3a2a,0x2a1a3a,PK);for(let i=0;i<5;i++)stool(b,-4.7+i*1.6,-2.1,i%2?0x8c2f58:0x2f6a80);for(const y of[1.5,2.3,3.1])b.box(-1.5,y,-v.d+T+.3,7,.08,.5,WOOD).box(-1.5,y-.06,-v.d+T+.54,7,.04,.04,VI,{glow:.95}),bottles(b,-1.5,y+.05,-v.d+T+.3,20,.33);
    b.box(-4.6,1.4,-3.6,.4,.5,.4,STEEL).tube(-1.2,1.3,-3.5,.13,.34,CY,{glow:.7}).tube(.4,1.3,-3.6,.13,.34,YE,{glow:.7}).tube(1.5,1.28,-3.4,.1,.3,PK,{glow:.7});
    table(b,4.9,2.6,0x6a3a2a,PK);table(b,-4.9,3,0x6a3a2a,CY);sofa(b,-4.9,4.9,2.6,0x8c2f58,Math.PI);sofa(b,4.9,4.6,2.6,0x5d4a8c,Math.PI);sofa(b,5.6,-.6,2.2,0x8c2f58,-Math.PI/2);
    for(const u of[-4.5,-1.5,1.5])lamp(b,u,-3.4,0xffb04a);lamp(b,4.9,2.6,PK);lamp(b,-4.9,3,CY);
    b.box(5.8,2.4,-4.8,.1,2,2.4,DARK).panel(5.74,2.4,-4.8,1,.9,YE,PK,-Math.PI/2);for(let i=0;i<9;i++)b.box(5.7,1.75+Math.floor(i/3)*.65,-5.5+(i%3)*.7,.05,.5,.5,[0xf4ead0,0xffd8a0,0xf0c0d0][i%3]);
    b.box(-6.2,.9,0,1.1,1.8,1.5,0x8c2f58).box(-5.62,1.2,0,.05,.9,1.2,YE,{glow:.9}).hoop(-5.6,1.7,0,.5,.05,PK,Math.PI/2);
  },
  clinic(b,v){
    base(b,v,{floor:0xa8b4c8,wall:0xc8d8e4,trim:CY,tiles:0x94a4bc,ceil:0x6a7a94});
    // 수술 의자와 로봇 팔
    b.geo(b.soft(1.5,.4,1.7),0x2f6a80,{u:-3.5,y:.8,v:-2.9}).geo(b.soft(1.5,.36,1.5),0x2f6a80,{u:-3.5,y:1.3,v:-4.5,rx:.75}).tube(-3.5,.35,-3.2,.35,.7,STEEL).box(-3.5,.06,-3.2,1.8,.12,2.6,DARK);for(const s of[-1,1])b.box(-3.5+s*.95,1.05,-3,.25,.12,1.4,DARK);
    b.tube(-3.5,4.2,-3.4,.12,1.4,STEEL).tube(-3.5,3.5,-3.4,.75,.22,PALE,{sides:18}).tube(-3.5,3.36,-3.4,.6,.05,0xfff8e0,{sides:18,glow:1});b.beam([-5.6,1.8,-4.6],[-5,2.9,-4],.16,STEEL).beam([-5,2.9,-4],[-4,2.1,-3.5],.13,PALE).ball(-5,2.9,-4,.2,PK,.9).ball(-4,2.1,-3.5,.12,CY,1).box(-5.7,.9,-4.7,.8,1.8,.8,STEEL);
    // 의체 진열장: 팔, 다리, 눈
    b.box(4.9,1,-3.6,2.4,2,3.8,0x8494b4).box(4.9,2.06,-3.6,2.5,.1,3.9,PALE).box(3.66,1.4,-3.6,.05,.9,3.5,CY,{glow:.5});for(let i=0;i<4;i++)b.tube(4.4,2.5,-5+i*.95,.1,.8,PALE).ball(4.4,2.95,-5+i*.95,.14,NEONS[i],.9).box(4.4,2.14,-5+i*.95,.3,.1,.3,DARK);
    for(const [i,z]of[-5,-3.8,-2.6].entries())b.box(6.9,3.2,z,.08,1.1,.9,DARK).tube(6.82,3.2,z,.28,.05,NEONS[i],{rz:Math.PI/2,sides:16,glow:.9}).tube(6.78,3.2,z,.12,.05,DARK,{rz:Math.PI/2});
    b.box(4.6,.5,3,2,1,2.8,PALE).box(4.6,1.3,3,.12,.7,1,DARK).panel(4.52,1.35,3,.45,.3,CY,YE,-Math.PI/2);sofa(b,-5.4,3,2.6,0x5a7a94,Math.PI/2);frame(b,-v.w+T+.1,2.6,0,1.8,1,CY,PK,Math.PI/2);frame(b,0,2.7,-v.d+T+.12,1.5,.9,PK,CY);
    b.box(1.9,1.5,-v.d+T+.25,1.2,3,.3,0x8494b4).box(1.9,2.1,-v.d+T+.42,.9,.16,.04,0xff3a5a,{glow:.95}).box(1.9,2.1,-v.d+T+.42,.16,.9,.05,0xff3a5a,{glow:.95});
  },
  ramen(b,v){
    base(b,v,{floor:0x6a4a3a,wall:0x9a5548,trim:YE,tiles:0x7a5a46,ceil:0x3a241c});
    counter(b,0,-2.8,4.6,.8,WOOD,0x8c2f58,YE);for(let i=0;i<6;i++)stool(b,-4+i*1.6,-1.2,0xd83a3a);for(let i=0;i<4;i++)b.tube(-3.4+i*2.2,1.22,-2.7,.3,.2,i%2?PALE:0xd83a3a,{top:.38,sides:14}).tube(-3.4+i*2.2,1.33,-2.7,.32,.03,0xf0b050,{sides:14}).box(-3.3+i*2.2,1.4,-2.6,.3,.05,.16,0xff9a8a);
    b.box(0,.6,-5.4,8,1.2,1.1,STEEL);for(const u of[-2.6,-.9,.9])b.tube(u,1.5,-5.4,.52,.7,0x8a94b4,{sides:16}).tube(u,1.86,-5.4,.46,.05,0xffc060,{sides:16,glow:.7});b.box(0,3.1,-5.6,7.4,.8,.7,STEEL).box(0,2.68,-5.3,7,.06,.5,0xffd28a,{glow:.9});
    for(let i=0;i<7;i++)b.box(-4.2+i*1.4,3.95,-2.1,1.3,.9,.05,i%2?0xd83a3a:PALE);for(const u of[-5,-2.5,0,2.5,5])b.geo(new b.T.SphereGeometry(.42,10,8),0xff5a2a,{u,y:3.4,v:.8,glow:.8}).tube(u,3.86,.8,.16,.1,DARK).tube(u,2.98,.8,.16,.1,DARK);
    for(const s of[-1,1]){table(b,s*4.8,2.8,WOOD,YE);for(const a of[0,2.1,4.2])stool(b,s*4.8+Math.cos(a)*1.5,2.8+Math.sin(a)*1.5,0xd83a3a);b.tube(s*4.8,1.16,2.8,.3,.2,PALE,{top:.38,sides:14});for(let i=0;i<4;i++)b.box(s*(v.w-T-.1),2.6,-.6+i*1.3,.06,1.5,.9,i%2?0xf4ead0:0xffdc8a).box(s*(v.w-T-.15),2.9,-.6+i*1.3,.04,.12,.6,0xd83a3a).box(s*(v.w-T-.15),2.5,-.6+i*1.3,.04,.08,.6,DARK).box(s*(v.w-T-.15),2.2,-.6+i*1.3,.04,.08,.4,DARK);}
  },
  club(b,v){
    base(b,v,{floor:0x14102a,wall:0x221a44,trim:PK,ceil:0x0e0c1e});
    // 불이 들어오는 춤 바닥
    for(let i=0;i<7;i++)for(let j=0;j<6;j++)b.box((i-3)*1.42,.07,(j-2.2)*1.42,1.32,.06,1.32,NEONS[(i*2+j*3)%4],{glow:(i+j)%2?.85:.52});
    b.box(0,.3,-5.2,7,.6,2.6,DARK).box(0,.62,-3.92,7,.08,.1,PK,{glow:.95});counter(b,0,-4.8,2.2,.7,DARK,0x2a1a4a,CY);for(const s of[-1,1])b.tube(s*1,1.18,-4.8,.42,.08,DARK,{sides:20}).tube(s*1,1.23,-4.8,.16,.03,s<0?PK:CY,{sides:14,glow:.95}).box(s*.3,1.2,-4.5,.08,.1,.3,YE,{glow:.8});
    for(const s of[-1,1]){b.box(s*5.4,2,-4.6,1.8,4,2,0x16142a);for(const y of[.9,2.1,3.2])b.tube(s*5.4,y,-3.58,y>3?.36:.6,.08,STEEL,{rx:Math.PI/2,sides:18}).tube(s*5.4,y,-3.53,y>3?.18:.3,.08,s<0?PK:CY,{rx:Math.PI/2,sides:14,glow:.8});frame(b,s*(v.w-T-.1),2.5,1.6,2.6,1.2,s<0?VI:CY,PK,-s*Math.PI/2);}
    frame(b,0,2.9,-v.d+T+.14,3,1.05,PK,CY);b.ball(0,4.1,.8,.62,PALE,.6).box(0,4.7,.8,.04,.7,.04,STEEL);
    for(const [u,z,c]of[[-4,-2,PK],[4,-2,CY],[-3,3.5,YE],[3,3.5,VI]])b.geo(new b.T.ConeGeometry(.3,.5,10),DARK,{u,y:4.5,v:z}).ball(u,4.2,z,.2,c,1);
  },
  garage(b,v){
    base(b,v,{floor:0x4a4f60,wall:0x7a6a4a,trim:YE,tiles:0x424656,ceil:0x2a2c3a});
    // 들어 올린 차와 도색 통
    b.box(-3.4,.3,-2,2.4,.6,.5,YE).box(-3.4,.06,-2,2.8,.1,5,DARK).geo(b.soft(1.9,.6,4,.24),PK,{u:-3.4,y:1.15,v:-2}).geo(b.soft(1.6,.66,2.1,.26),0x141c34,{u:-3.4,y:1.65,v:-2.2}).box(-3.4,1.2,.02,1.5,.12,.08,0xfff4d0,{glow:1}).box(-3.4,1.2,-4.02,1.5,.12,.08,0xff2440,{glow:1});for(const s of[-1,1])for(const e of[-1.3,1.3])b.tube(-3.4+s*.9,.85,-2+e,.42,.26,DARK,{rz:Math.PI/2,sides:16}).tube(-3.4+s*1.04,.85,-2+e,.22,.04,CY,{rz:Math.PI/2,sides:12,glow:.8});
    b.box(4.9,1,-4.6,3.2,2,2.6,0xd83a3a);for(let i=0;i<4;i++)b.box(4.9,.4+i*.46,-3.28,2.8,.06,.04,DARK).box(4.9,.58+i*.46,-3.26,.7,.08,.06,PALE);for(let i=0;i<6;i++)b.tube(3.8+i*.44,2.22,-4.4,.17,.42,[PK,CY,YE,VI,LEAF,PALE][i],{sides:12});
    for(let i=0;i<6;i++)b.box(-6+i*.55,3,-v.d+T+.15,.14,1+(i%3)*.2,.1,PALE,{rz:.1*(i%2?1:-1)});for(const [i,u]of[1.2,2.4].entries())b.geo(new b.T.TorusGeometry(.45,.2,8,16),DARK,{u,y:.45+i*0,v:-6.2}).geo(new b.T.TorusGeometry(.45,.2,8,16),DARK,{u,y:1.3,v:-6.2});
    // 레이스 접수대와 체크무늬
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)b.box(v.w-T-.12,2.2+j*.4,-1+i*.6,.05,.4,.6,(i+j)%2?PALE:DARK);b.box(4.6,.06,1,3,.04,2.6,YE,{glow:.5}).tube(5.9,1.2,.6,.05,2.4,STEEL).box(5.5,2.1,.6,.8,.5,.04,PK,{glow:.8});b.panel(v.w-T-.14,3.1,3.9,1.2,.7,YE,PK,-Math.PI/2);lamp(b,-3.4,-2,0xfff2c8,3.9);lamp(b,2,-1,0xfff2c8,3.9);
  },
  hotel(b,v){
    base(b,v,{floor:0x4a4468,wall:0xb8b4dc,trim:CY,ceil:0x3a3658});b.box(0,.05,0,2.6,.03,11,0x8c5a8c);
    const pod=(u,y,z,s,c)=>{b.geo(b.soft(1.9,1.7,1.7),PALE,{u,y,v:z}).tube(u-s*.92,y,z,.66,.12,c,{rz:Math.PI/2,sides:20,glow:.95}).tube(u-s*.95,y,z,.57,.14,0x2a2440,{rz:Math.PI/2,sides:20}).box(u-s*1,y-.28,z,.12,.16,.7,0xffd8a0,{glow:.7});};
    for(let j=0;j<4;j++)for(const y of[.95,2.85])pod(-5.6,y,-4.8+j*1.95,-1,[CY,PK,YE,VI][(j+(y>2?1:0))%4]);for(const y of[.95,2.85])pod(5.6,y,-1.9,1,y>2?YE:PK);b.box(-4.35,2,-1.8,.08,4,.5,STEEL).box(-4.35,2,-1.3,.08,4,.08,STEEL);
    b.box(5.5,1.9,-4.2,1.9,3.8,2.2,0x8c5a8c).box(4.5,1.9,-4.2,.06,3.4,.06,DARK).box(4.48,1.9,-4.4,.08,.5,.08,YE,{glow:.8}).box(4.48,1.9,-4,.08,.5,.08,YE,{glow:.8});counter(b,4.6,3.2,1.2,.9,PALE,0x5d4a8c,CY);b.ball(4.1,1.34,3.2,.14,YE,.8);frame(b,0,2.6,-v.d+T+.12,2.2,1.1,CY,VI);
    for(const [u,z]of[[-1.6,1],[1.5,-1.5],[.6,3]])for(let i=0;i<4;i++)b.ball(u+(i-1.5)*.42,4+(i%2)*.16,z,.36,PALE);b.tube(-5.8,.4,5.2,.45,.8,STEEL).ball(-5.8,1.3,5.2,.7,LEAF);sofa(b,-3.2,5.2,2.2,0x5a7a94,Math.PI);
  },
  arena(b,v){
    base(b,v,{floor:0x2a1420,wall:0x4a1a2c,trim:0xff3a4a,ceil:0x1a0c14});
    b.box(0,2.5,-6,6,5,1.2,DARK);b.panel(0,2,-5.34,1.5,1.9,PK,VI).hoop(0,2,-5.3,2.3,.12,0xff3a4a,Math.PI/2);for(const s of[-1,1]){b.box(s*1.9,2,-5.3,.3,4,.3,STEEL).box(s*1.9,2,-5.1,.1,3.8,.06,0xff3a4a,{glow:1});
      for(const [i,h]of[.45,.9].entries())b.box(s*(4.7+i*.9),h/2,-1,.9,h,6,0x5a2030).box(s*(4.25+i*.9),h,-1,.06,.08,6,YE,{glow:.9});frame(b,s*(v.w-T-.1),3,-1,2.8,.9,0xff2e92,YE,-s*Math.PI/2);b.beam([s*5.8,1.4,4.4],[s*6.6,3.4,4.9],.1,PALE).beam([s*6.6,1.4,4.4],[s*5.8,3.4,4.9],.1,PALE).geo(new b.T.CylinderGeometry(.6,.6,.14,18),0x8c2f58,{u:s*6.2,y:2.5,v:4.8,rx:Math.PI/2}).ball(s*6.2,2.5,4.95,.18,YE,.9);}
    for(let i=0;i<5;i++)b.tube(0,.06,-.2,2.6-i*.5,.03+i*.01,i%2?0xff3a4a:0x2a1420,{sides:28,...(i%2?{glow:.8}:{})});
  },
};
export function roomInside(b,v){INSIDE[v.id]?.(b,v);}
