// car-models.js — 거리의 차 모형: 승용차, SUV, 스포츠카, 배달 트럭과 바퀴.
// 차마다 두 벌로 나눈다. paint는 차체라서 차마다 다른 색을 곱하고, trim은 유리·등·고무라서 색이 그대로다. 바퀴는 따로 돈다(traffic.js).
import * as T from '../lib/three.module.js';
import { Kit,NEON,BRAKE,curve } from './rides.js';
const BODY=0xf4f4fa,GLASS=0x0e1730,TINT=0x24406a,TRIM=0x14161f,RUBBER=0x0c0d13,CHROME=0xc3cbe0,LENS=0xf6fbff,RED=0xff2038,AMBER=0xffa12e,GAP=0x090a10,PLATE=0xf2f3ee;
// 바퀴. x축을 보고 돈다. 타이어 옆면, 오목한 알로이 휠과 살, 브레이크 디스크까지 있다. 반지름 1로 만들어 차마다 늘린다.
export function alloyShape(lite=false){
  if(lite){const p=new Kit();for(const [r,w,c]of[[1,.62,RUBBER],[.68,.66,0x8a90a4],[.3,.7,TRIM]])p.geo(new T.CylinderGeometry(r,r,w,12),c,{rz:Math.PI/2});return p.build();}
  const p=new Kit(),lathe=(pts,color,seg=18)=>{const g=new T.LatheGeometry(pts.map(q=>new T.Vector2(...q)),seg);g.rotateZ(-Math.PI/2);p.geo(g,color);};
  lathe([[.7,-.34],[.9,-.36],[.985,-.28],[1,-.1],[1,.1],[.985,.28],[.9,.36],[.7,.34]],RUBBER);
  p.geo(new T.CylinderGeometry(.68,.68,.24,18),0x1a1c26,{rz:Math.PI/2}).geo(new T.CylinderGeometry(.5,.5,.31,16),0x6d7488,{rz:Math.PI/2});
  for(const s of[-1,1]){const lip=new T.TorusGeometry(.67,.04,5,20);lip.rotateY(Math.PI/2);p.geo(lip,CHROME,{x:s*.33});
    for(let i=0;i<5;i++)for(const d of[-.13,.13]){const a=i/5*Math.PI*2+d,g=new T.BoxGeometry(.07,.52,.085);p.geo(g,CHROME,{x:s*.25,y:Math.cos(a)*.38,z:Math.sin(a)*.38,rx:a+d*1.1});}
    p.geo(new T.CylinderGeometry(.13,.15,.09,8),TRIM,{x:s*.26,rz:Math.PI/2});}
  return p.build();
}
/* 승용차 한 대. o의 표는 모두 [[앞뒤 자리, 값],…]이다.
   wide 반 너비, belt 창 아래 어깨 높이, deck 보닛과 트렁크 가운데 높이, base 바닥 높이, roof 지붕 높이(창이 있는 곳만), top 지붕 반 너비 */
// lite: 멀리 있는 차. 겉모습은 같고, 멀리서는 보이지 않는 문 틈과 살 같은 것을 뺀다.
function car(o,lite=false){
  const paint=new Kit(),trim=new Kit();if(lite)for(const k of[paint,trim])k.block=(x,y,f,w,h,d,color,q={})=>k.box(x,y,-f,w,h,d,color,q);const {wide,belt,deck,base,roof,axles,R}=o,W=f=>curve(wide,f),S=f=>curve(belt,f),B=f=>curve(base,f),[f0,f1]=[wide[0][0],wide.at(-1)[0]],[r0,r1]=[roof[0][0],roof.at(-1)[0]],H=f=>curve(roof,f);
  paint.hull({wide,belt,deck,base,axles,R,hub:o.hub,lite,cut:[r0+.12,r1-.12]},BODY);
  // 바퀴 집 안쪽과 바닥
  trim.block(0,(B(0)+S(0))/2-.05,0,W(0)*1.5,S(0)-B(0)-.12,(f1-f0)*.84,GAP,{power:14}).block(0,B(0)+.01,0,W(0)*1.86,.09,axles[0]-axles[1]-R*2.1,TRIM);
  // 창이 있는 윗부분: 옆 유리, 지붕, 앞뒤 유리를 한 껍질에서 색만 나눠 칠한다
  const rows=lite?14:30,cols=[],pillars=o.pillars,side=f=>{const y0=S(f)-.015,y1=H(f),w0=W(f)*.9,w1=Math.min(w0,o.top+(w0-o.top)*Math.max(0,1-(y1-y0)/o.tall)),h=y1-y0;return [[w0,y0],[w0+(w1-w0)*.32,y0+h*.3],[w1+.035,y1-h*.16],[w1-.03,y1-h*.045],[w1*.62,y1-.004],[0,y1+h*.012]];};
  for(let i=0;i<=rows;i++){const f=r0+(r1-r0)*i/rows;cols.push({f,pts:side(f)});}
  const [a0,a1]=o.flat,inPillar=f=>pillars.some(([c,w])=>Math.abs(f-c)<w);
  const color=(i,j)=>{const f=(cols[i].f+cols[i+1].f)/2,slope=f>a1||f<a0;return j<2?inPillar(f)||f>a1+(r1-a1)*.78||f<a0-(a0-r0)*.8?null:j===1?TINT:GLASS:j===2?null:slope?j===4?TINT:GLASS:null;};
  trim.skin(cols,(i,j)=>color(i,j));paint.skin(cols,(i,j)=>color(i,j)===null?BODY:null);
  // 옆면 위의 한 점(바깥쪽). t는 바닥 0에서 어깨 1까지
  const spot=(f,t)=>{const y=B(f)+(S(f)-B(f))*t;return {x:W(f)*(t<.35?.985+.015*t/.35:t<.62?1-.012*(t-.35)/.27:.988-.043*(t-.62)/.38),y};};
  paint.pair(s=>{
    const stroke=(list,w,c,g=0,out=.004)=>{for(let i=0;i+1<list.length;i++){const [fa,ta]=list[i],[fb,tb]=list[i+1],p=spot(fa,ta),q=spot(fb,tb),dz=fb-fa,dy=q.y-p.y,l=Math.hypot(dz,dy);if(l<.004)continue;trim.box(s*((p.x+q.x)/2+out),(p.y+q.y)/2,-(fa+fb)/2,.012,w,l+w*.4,c,{rx:Math.atan2(dy,dz),g});}};
    // 문 틈과 손잡이, 옆 장식 줄, 문턱
    if(!lite){for(const f of o.doors)stroke([[f,.97],[f,.75],[f,.5],[f-.03,.2],[f-.05,.08]],.016,GAP);stroke([...Array(9)].map((_,i)=>[o.doors[0]+(o.doors.at(-1)-o.doors[0])*i/8,.07]),.016,GAP);
    for(const f of o.handles){const q=spot(f,.8);trim.block(s*(q.x+.018),q.y,f,.03,.035,.17,CHROME);}}
    stroke([...Array(9)].map((_,i)=>[axles[1]+R*1.2+(axles[0]-axles[1]-R*2.4)*i/8,.2]),.03,s>0?0x26e2ff:0xff3d96,NEON,.008);
    // 거울
    const mf=o.mirror,mq=S(mf);paint.block(s*(W(mf)*.98+.1),mq+.1,mf,.2,.13,.11,BODY,{power:4});trim.block(s*(W(mf)*.98+.1),mq+.1,mf-.056,.16,.09,.012,CHROME).block(s*(W(mf)*.92),mq+.045,mf,.12,.03,.06,TRIM);
    // 바퀴 아치 둘레의 검은 띠
    if(!lite)for(const f of axles){const list=[...Array(11)].map((_,i)=>{const a=Math.PI*(.02+.96*i/10);return [f+Math.cos(a)*(R+.045),Math.sin(a)*(R+.045)+o.hub];});for(let i=0;i<10;i++){const [fa,ya]=list[i],[fb,yb]=list[i+1];if(Math.min(ya,yb)<B(f)-.02)continue;const l=Math.hypot(fb-fa,yb-ya);trim.box(s*(W((fa+fb)/2)+.004),(ya+yb)/2,-(fa+fb)/2,.05,.035,l+.015,o.rugged?TRIM:GAP,{rx:Math.atan2(yb-ya,fb-fa)});}}
    // 앞뒤 등
    const lf=o.lamp,wf=W(f1-.03),lx=wf*.985-lf.w*.5;trim.block(s*lx,lf.y,f1-.05,lf.w,lf.h,.16,TRIM,{power:7}).block(s*lx,lf.y+lf.h*.12,f1+.022,lf.w*.8,lf.h*.42,.03,LENS,{g:NEON}).block(s*(lx-lf.w*.1),lf.y-lf.h*.3,f1+.02,lf.w*.66,lf.h*.12,.03,0xbfeaff,{g:NEON});
    for(let i=0;i<4;i++){const f=f1-.07-i*.07;trim.box(s*(W(f)*.99+.004),lf.y+i*.008,-f,.03,lf.h*(.8-i*.16),.075,i>1?AMBER:LENS,{g:NEON,ry:s*Math.atan2(W(f-.04)-W(f+.04),.08)});}
    const tl=o.tail;trim.block(s*W(tl.f)*tl.x,tl.y,tl.f-.02,tl.w,tl.h,.07,RED,{g:BRAKE}).block(s*(W(tl.f+.1)+.002),tl.y,tl.f+.12,.03,tl.h*.8,.2,RED,{g:BRAKE}).block(s*W(tl.f)*tl.x*.62,tl.y-tl.h*.05,tl.f-.03,tl.w*.34,tl.h*.6,.06,LENS);
    trim.tube(s*o.pipe,B(f0+.2)+.05,-(f0-.01),.05,.12,CHROME,{rx:Math.PI/2,sides:10}).tube(s*o.pipe,B(f0+.2)+.05,-(f0-.055),.038,.04,GAP,{rx:Math.PI/2,sides:10});
  });
  // 그릴, 앞 흡입구, 번호판, 와이퍼
  const g={...o.grille,f:f1-.02};trim.block(0,g.y,g.f,g.w,g.h,.08,GAP,{power:10});for(let i=0;!lite&&i<g.n;i++)trim.box(0,g.y-g.h*.36+g.h*.72*i/(g.n-1),-(g.f+.045),g.w*.9,.014,.014,CHROME);
  trim.block(0,B(f1-.05)+.06,f1-.02,W(f1-.05)*1.4,.1,.1,GAP).block(0,g.plate,f1+.012,.42,.11,.02,PLATE).box(0,g.plate,-(f1+.024),.3,.045,.004,0x1b2440);
  trim.block(0,o.tail.y-.17,f0-.012,.46,.12,.02,PLATE).box(0,o.tail.y-.17,-(f0-.024),.32,.05,.004,0x1b2440);
  if(!lite)for(const x of[-.32,.18])trim.box(x,curve(roof,r1-.16)+.012,-(r1-.17),.46,.012,.018,GAP,{ry:.1});
  // 보닛과 트렁크 틈
  const D=f=>curve(deck,f);if(!lite)for(const s of[-1,1])for(let i=0;i<10;i++){const a=r1+.05+(f1-.22-r1)*i/10,b=r1+.05+(f1-.22-r1)*(i+1)/10,y=f=>D(f)-(D(f)-S(f))*.27+.003;trim.box(s*W((a+b)/2)*.72,(y(a)+y(b))/2+.004,-(a+b)/2,.014,.008,b-a+.01,GAP,{rx:Math.atan2(y(b)-y(a),b-a)});}
  o.more?.(paint,trim,{W,S,B,H,D});return {paint:paint.build(),trim:trim.build(),wheels:[axles[0],axles[1]].flatMap(f=>[-1,1].map(s=>[s*(W(f)-.13),o.hub,f])),radius:R-.045};
}
export const CARS={
  sedan:lite=>car({R:.375,hub:.33,axles:[1.36,-1.34],wide:[[-2.2,.7],[-2.05,.86],[-1.5,.92],[0,.93],[1.4,.92],[1.95,.84],[2.16,.7]],belt:[[-2.2,.74],[-2,.87],[-1,.89],[.6,.85],[1.4,.79],[2,.68],[2.16,.58]],deck:[[-2.2,.8],[-2,.97],[-1.4,1.0],[.9,.93],[1.4,.89],[2,.77],[2.16,.62]],base:[[-2.2,.34],[-1.9,.2],[1.8,.19],[2.16,.27]],
    roof:[[-1.78,.96],[-1.3,1.2],[-.7,1.38],[-.1,1.42],[.32,1.36],[.8,1.12],[1.22,.92]],top:.6,tall:.52,flat:[-.86,.34],pillars:[[-.28,.055]],doors:[.78,-.3,-1.06],handles:[-.12,-.88],mirror:.72,lamp:{y:.55,h:.12,w:.42},tail:{f:-2.17,x:.72,y:.76,h:.11,w:.36},pipe:.5,grille:{y:.49,w:.5,h:.17,n:4,plate:.35}},lite),
  suv:lite=>car({R:.43,hub:.385,rugged:true,axles:[1.34,-1.32],wide:[[-2.1,.82],[-1.95,.93],[-1.2,.97],[1.3,.97],[1.85,.92],[2.08,.78]],belt:[[-2.1,1.0],[-1.8,1.06],[.7,1.03],[1.5,.98],[1.95,.9],[2.08,.78]],deck:[[-2.1,1.06],[-1.8,1.16],[.9,1.12],[1.5,1.1],[1.95,1.0],[2.08,.84]],base:[[-2.1,.42],[-1.85,.28],[1.8,.28],[2.08,.38]],
    roof:[[-2.06,1.1],[-1.92,1.46],[-1.7,1.7],[-.8,1.77],[.1,1.76],[.36,1.66],[.72,1.4],[1.08,1.12]],top:.72,tall:.62,flat:[-1.74,.3],pillars:[[-.34,.06],[-1.22,.06]],doors:[.7,-.36,-1.2],handles:[-.18,-1.02],mirror:.68,lamp:{y:.76,h:.17,w:.36},tail:{f:-2.08,x:.86,y:.98,h:.34,w:.2},pipe:.6,grille:{y:.74,w:.74,h:.24,n:5,plate:.52},
    more(paint,trim,{H}){for(const s of[-1,1]){trim.tube(s*.62,1.85,.72,.025,2.0,CHROME,{rx:Math.PI/2,sides:8});for(const f of[.2,-.75,-1.6])trim.block(s*.62,H(f)+.035,f,.05,.09,.08,TRIM);}trim.block(0,.36,2.06,1.2,.09,.08,CHROME).block(0,1.8,-1.86,1.1,.05,.24,TRIM).block(0,1.78,-1.99,.5,.03,.03,RED,{g:BRAKE});}},lite),
  sport:lite=>car({R:.39,hub:.34,axles:[1.32,-1.3],wide:[[-2.12,.76],[-1.95,.92],[-1.25,1.0],[-.5,.92],[.4,.9],[1.3,.96],[1.8,.88],[2.2,.66]],belt:[[-2.12,.76],[-1.9,.84],[-1.25,.88],[-.3,.76],[.7,.72],[1.3,.76],[1.8,.62],[2.2,.44]],deck:[[-2.12,.8],[-1.9,.9],[-1.3,.92],[.9,.78],[1.3,.76],[1.8,.63],[2.2,.46]],base:[[-2.12,.32],[-1.85,.17],[1.8,.15],[2.2,.22]],
    roof:[[-1.62,.88],[-1.1,1.04],[-.5,1.16],[-.1,1.18],[.24,1.12],[.72,.94],[1.14,.77]],top:.56,tall:.44,flat:[-.5,.2],pillars:[[-.44,.06]],doors:[.66,-.52],handles:[-.36],mirror:.6,lamp:{y:.4,h:.07,w:.4},tail:{f:-2.1,x:.66,y:.76,h:.055,w:.5},pipe:.24,grille:{y:.3,w:.9,h:.09,n:3,plate:.23},
    more(paint,trim){paint.slab([[-1.98,1.13],[-1.9,1.17],[-1.66,1.15],[-1.7,1.12]],1.72,BODY,{b:.012});for(const s of[-1,1]){trim.slab([[-1.62,.88],[-1.72,1.13],[-1.84,1.13],[-1.8,.88]],.04,TRIM,{x:s*.6,b:.008}).slab([[-1.7,1.06],[-1.64,1.2],[-2.0,1.22],[-2.0,1.08]],.025,TRIM,{x:s*.86,b:.006}).slab([[-.44,.36],[-.5,.62],[-.86,.7],[-.78,.4]],.03,GAP,{x:s*.905,b:.01});}for(let i=0;i<4;i++)trim.box(0,1.0-i*.035,1.12+i*.13,.8,.018,.07,GAP,{rx:.28});trim.block(0,.24,-2.1,1.2,.13,.12,GAP);for(let i=-2;i<=2;i++)trim.block(i*.2,.22,-2.14,.02,.13,.12,TRIM);}},lite),
};
// 배달 트럭: 앞이 둥근 운전석과 짐칸
export function truckShape(){
  const paint=new Kit(),trim=new Kit(),cab=[],f0=.95;
  trim.block(0,.56,-.15,1.1,.2,5.2,GAP).block(0,.5,-.1,1.9,.12,1.5,TRIM);
  // 짐칸: 모서리 쇠, 뒷문과 경첩, 옆 주름
  paint.block(0,1.86,-1.0,2.06,2.2,3.7,BODY,{power:16});for(const s of[-1,1]){for(const y of[.78,2.95])trim.box(s*1.02,y,1.0,.05,.07,3.72,CHROME);for(const f of[.84,-2.84])trim.box(s*1.02,1.86,-f,.05,2.2,.07,CHROME);for(let i=0;i<9;i++)trim.box(s*1.034,1.86,-(.5-i*.375),.012,1.96,.02,0xb9bdd0);
    trim.slab([[-2.3,1.1],[-.9,2.4],[-.35,2.4],[-1.75,1.1]],.012,0xffc62b,{x:s*1.044,b:0}).slab([[-1.35,1.1],[.05,2.4],[.35,2.4],[-1.05,1.1]],.012,0xff3d96,{x:s*1.044,b:0});
    trim.box(s*.5,1.86,2.862,.94,2.06,.02,0xd6d9e6).box(s*.06,1.7,2.885,.03,1.7,.03,CHROME).box(s*.13,1.35,2.89,.12,.04,.04,TRIM);for(const y of[1.1,1.9,2.6])trim.box(s*.96,y,2.88,.1,.07,.04,CHROME);
    trim.block(s*.82,.82,-2.88,.3,.13,.05,RED,{g:BRAKE}).block(s*.5,.82,-2.88,.16,.12,.05,AMBER,{g:NEON}).block(s*.9,2.88,-2.86,.12,.06,.04,RED,{g:BRAKE}).box(s*.86,.42,2.72,.42,.44,.03,RUBBER);
    trim.tube(s*.86,.62,-.38,.2,.8,s>0?CHROME:TRIM,{rx:Math.PI/2,sides:14}).box(s*.92,.95,1.0,.03,.05,2.1,TRIM).box(s*.92,.72,1.0,.03,.05,2.1,TRIM);}
  // 운전석 껍질
  for(let i=0;i<=20;i++){const f=f0+(2.8-f0)*i/20,y0=curve([[f0,.56],[2.5,.52],[2.8,.6]],f),y1=curve([[f0,2.42],[1.7,2.44],[2.05,2.34],[2.5,1.72],[2.7,1.42],[2.8,1.0]],f),w=curve([[f0,.96],[2.3,.96],[2.62,.9],[2.8,.78]],f),belt=Math.min(1.36,y1-.05);cab.push({f,pts:[[w*.98,y0],[w,y0+(belt-y0)*.5],[w,belt],[w*.985,belt+(y1-belt)*.5],[w*.93,y1-(y1-belt)*.12-.02],[w*.8,y1],[0,y1+.03]]});}
  const arch=2.05,glass=(i,j)=>{const f=(cab[i].f+cab[i+1].f)/2;return j>=2&&j<4&&f>1.28&&f<2.2&&!(f>2.05&&j===3)?j===3?TINT:GLASS:j>=4&&f>2.0&&f<2.72&&j===5?TINT:null;};
  for(const c of cab){const d=c.f-arch;if(Math.abs(d)<.56){const y=.48+Math.sqrt(.56*.56-d*d);c.pts[0][1]=Math.max(c.pts[0][1],y);c.pts[1][1]=Math.max(c.pts[1][1],y+.02);}}
  paint.skin(cab,(i,j)=>glass(i,j)===null?BODY:null);trim.skin(cab,glass);trim.block(0,.98,1.8,1.7,.8,1.7,GAP,{power:12});
  paint.slab([[1.0,2.42],[1.05,2.86],[1.3,2.84],[1.95,2.45]],1.7,BODY,{b:.05,slim:.1}); // 지붕 바람막이
  for(const s of[-1,1]){trim.box(s*.968,1.02,-1.24,.012,.92,.018,GAP).box(s*.968,.98,-2.24,.012,.6,.018,GAP).block(s*.975,1.2,1.42,.03,.04,.18,CHROME).block(s*1.1,1.9,2.3,.1,.42,.18,TRIM).box(s*1.1,1.9,-2.2,.08,.36,.012,CHROME).box(s*1.03,2.1,-2.3,.16,.03,.03,TRIM).block(s*.9,.42,1.3,.2,.05,.42,CHROME).block(s*.9,.7,1.24,.2,.05,.36,CHROME);
    trim.block(s*.62,.86,2.79,.34,.17,.1,TRIM).block(s*.62,.87,2.84,.28,.1,.03,LENS,{g:NEON}).block(s*.8,.7,2.76,.14,.07,.1,AMBER,{g:NEON}).block(s*.3,2.9,1.18,.1,.05,.08,AMBER,{g:NEON});}
  trim.block(0,1.08,2.79,.8,.26,.06,GAP,{power:10});for(let i=0;i<4;i++)trim.box(0,.99+i*.06,-2.825,.72,.014,.014,CHROME);trim.block(0,.56,2.76,1.8,.2,.2,TRIM).box(0,.56,-2.87,.44,.12,.012,PLATE).box(0,.58,2.9,.44,.12,.012,PLATE);
  return {paint:paint.build(),trim:trim.build(),wheels:[2.05,-1.35,-2.25].flatMap(f=>[-1,1].map(s=>[s*.84,.47,f])),radius:.47};
}
