// korea-shapes.js — 코리아 아일랜드의 건물: 기와지붕, 단청, 창호지 창을 쓰는 한옥과, 그 위로 솟은 네온 탑. 도형을 적는 법은 building-shapes.js와 같다.
import { tier,PLAIN,GLASSY,RIBBON,FLATS,FINS,SHOP,NEONS,GIWA,DAN,HANJI } from './building-shapes.js';
export const TILE_COLORS=[0x39415f,0x2c3a5c,0x473a63,0x2b4a58];
const RED=0x8e2a2c,WOOD=0x5e2f2a,STONE=0x9a97a8,DARK=0x1b1d28,GOLD=0xffcf5a,PALE=0xe9e4da,JADE=0x2aa08a;
// 처마가 들린 기와지붕. y는 처마 높이, w와 d는 처마 끝까지의 반 너비, rise는 용마루까지의 높이다.
// stop(0~1)이 1보다 작으면 꼭대기를 비운 치마 지붕이 되어 탑의 허리에 두를 수 있다. neon은 처마 끝 네온 줄의 색이다.
export function giwa(b,o){b.lod(()=>tiles(b,o),()=>tiles(b,{...o,cols:4,rows:o.stop<.6?1:2,rough:true}));return o.rise*(o.stop??1)**1.35;}
function tiles(b,{rough=false,u=0,y,v=0,w,d,rise,stop=1,lift=.5,color=TILE_COLORS[0],neon=null,ridge=0x23283c,cols=6,rows=4}){
  const D=Math.min(w,d),L=w>=d,top=rise*stop**1.35,faces=[[0,1],[0,-1],[1,0],[-1,0]],up=(a,t)=>lift*Math.abs(a)**3.2*(1-t)**2,hi=t=>rise*t**1.35;
  const at=([fu,fv],a,t)=>{const k=D*t,half=(fv?w:d)-k,out=(fv?d:w)-k;return [fv?a*half*fv:fu*out,hi(t)+up(a,t),fv?fv*out:-a*half*fu];};
  for(const f of faces){
    const half=f[1]?w:d,len=Math.hypot(D,rise),grid=[];for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const t=j/rows*stop,a=i/cols*2-1,p=at(f,a,t),e=.02,px=at(f,Math.min(1,a+e),t),qx=at(f,Math.max(-1,a-e),t),pt=at(f,a,Math.min(1,t+e)),qt=at(f,a,Math.max(0,t-e)),ax=[px[0]-qx[0],px[1]-qx[1],px[2]-qx[2]],at_=[pt[0]-qt[0],pt[1]-qt[1],pt[2]-qt[2]];
      let n=[ax[1]*at_[2]-ax[2]*at_[1],ax[2]*at_[0]-ax[0]*at_[2],ax[0]*at_[1]-ax[1]*at_[0]];const l=Math.hypot(...n)||1;n=n.map(q=>q/l);if(n[1]<0)n=n.map(q=>-q);if(l<1e-6)n=[0,1,0];
      grid.push(b.put(u+p[0],y+p[1],v+p[2],...n,(a*(half-D*t)+half)/.62,t*len/.8,color,GIWA,0));}
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const A=grid[j*(cols+1)+i],B=A+1,C=A+cols+1,E=C+1;b.i.push(A,B,E,A,E,C);}
    // 처마 끝: 막새 줄과 그 아래의 네온
    for(const [h0,h1,c,glow,o]of[[-.34,0,ridge,0,0],...(neon?[[-.5,-.34,neon,.95,.03]]:[])]){const s=[];for(let i=0;i<=cols;i++){const a=i/cols*2-1,p=at(f,a,0),n=[f[0],0,f[1]];for(const h of[h0,h1])s.push(b.put(u+p[0]+n[0]*o,y+p[1]+h,v+p[2]+n[2]*o,...n,0,0,c,PLAIN,glow));}
      for(let i=0;i<cols;i++){const A=s[i*2],C=s[i*2+1],B=s[i*2+2],E=s[i*2+3];b.i.push(A,B,E,A,E,C);}}
  }
  // 서까래: 가까이서만 보이는 처마 밑의 나무 끝
  if(!rough&&w+d>4)for(const f of faces){const half=f[1]?w:d,n=Math.max(4,Math.round(half*2/.75));for(let i=1;i<n;i++){const a=i/n*2-1,p=at(f,a,0),r=.075,X=u+p[0],Y=y+p[1]-.44,Z=v+p[2],[fu,fv]=f,V=(s,h,o,N)=>b.put(X+fv*s-fu*o,Y+h,Z-fu*s-fv*o,...N,0,0,o<.1?0xb98a5c:0x7a3a2c,PLAIN,0),q=(A,B,C,D)=>b.i.push(A,B,C,A,C,D),F=[fu,0,fv],S=[fv,0,-fu];
    q(V(-r,-r,-.02,F),V(r,-r,-.02,F),V(r,r,-.02,F),V(-r,r,-.02,F));q(V(-r,-r,1.1,[0,-1,0]),V(r,-r,1.1,[0,-1,0]),V(r,-r,-.02,[0,-1,0]),V(-r,-r,-.02,[0,-1,0]));q(V(r,-r,-.02,S),V(r,-r,1.1,S),V(r,r,1.1,S),V(r,r,-.02,S));q(V(-r,-r,1.1,S.map(e=>-e)),V(-r,-r,-.02,S.map(e=>-e)),V(-r,r,-.02,S.map(e=>-e)),V(-r,r,1.1,S.map(e=>-e)));}}
  // 처마 밑면
  {const n=[[w,d],[-w,d],[-w,-d],[w,-d]].map(([a,c])=>b.put(u+a,y-.3+lift*.5,v+c,0,-1,0,0,0,JADE,PLAIN,0));b.i.push(n[0],n[1],n[2],n[0],n[2],n[3]);}
  // 추녀마루 넷과 용마루
  for(const su of[-1,1])for(const sv of[-1,1]){let q=null;const K=rough?1:3;for(let k=0;k<=K;k++){const t=k/K*stop,p=[u+su*(w-D*t),y+hi(t)+up(1,t)+.14,v+sv*(d-D*t)];if(q)b.beam(q,p,.3,ridge);q=p;}}
  if(stop>=1){const half=Math.abs(w-d);if(half>.3){const a=s=>L?[u+s*half,y+rise+.24,v]:[u,y+rise+.24,v+s*half];b.beam(a(-1),a(1),.52,ridge);for(const s of[-1,1]){const p=a(s);b.box(p[0],p[1]+.42,p[2],.5,.9,.5,ridge);}}else b.tube(u,y+rise+.5,v,.34,1,GOLD,{sides:8,top:.1});}
  return top;
}
const wall=(f,out,half,lo,hi,ou=0,ov=0)=>({f,out,half,lo,hi,ou,ov}),around=(w,d,c,lo,hi)=>[wall([0,1],d,w-c,lo,hi),wall([1,0],w,d-c,lo,hi),wall([-1,0],w,d-c,lo,hi),wall([0,-1],d,w-c,lo,hi)];
const tile=q=>TILE_COLORS[Math.floor(q.r*16)%4],posts=(b,w,d,y0,y1,n,m,c=RED)=>{const put=(b,o)=>{for(let i=0;i<=n;i++)for(const s of[-1,1])b.tube(-w+w*2*i/n,(y0+y1)/2,s*d,.2,y1-y0,c,o);for(let i=1;i<m;i++)for(const s of[-1,1])b.tube(s*w,(y0+y1)/2,-d+d*2*i/m,.2,y1-y0,c,o);};b.lod(b=>put(b,{sides:7}),b=>put(b,{sides:4,open:true}));};
// 처마 밑에 매단 청사초롱
const lanterns=(b,w,d,y,n,q)=>{for(let i=0;i<=n;i++){const u=-w+w*2*i/n;b.tube(u,y,d,.17,.34,i%2?0xff4a5a:0x36a8ff,{sides:7,glow:.9}).box(u,y+.3,d,.03,.3,.03,DARK);}};
// 집 한 층: 창호지 벽과 단청 띠
const floorOf=(y,h,w,d,o={})=>[tier(y,y+h,w,d,.12,{kind:HANJI,color:o.wood??WOOD}),tier(y+h,y+h+.7,w+.22,d+.22,.12,{kind:DAN,color:JADE})];
export const KOREAN={
  // 한옥: 한 층이나 두 층. 1층은 가게가 되기도 한다
  hanok(q){const {w,d,H}=q,two=H>9,W=w-.9,D=d-.9,c=tile(q),shop=q.r2>.45;
    return {top:H+1,walls:[],tiers:[tier(0,.45,w-.35,d-.35,.2,{color:STONE}),...(shop?[tier(.45,3.8,W,D,.15,{kind:SHOP}),tier(3.8,4.4,W+.2,D+.2,.12,{kind:DAN,color:JADE})]:floorOf(.45,3.3,W,D)),tier(4.4,5.3,W*.72,D*.6,.3,{color:DARK}),...(two?[...floorOf(5,3,W*.74,D*.72),tier(8.7,9.7,W*.5,D*.42,.3,{color:DARK})]:[])],
      bits:b=>{posts(b,W+.1,D+.1,.45,3.9,Math.max(2,Math.round(w/1.8)),Math.max(2,Math.round(d/1.8)));giwa(b,{y:4.5,w:w+.35,d:d+.35,rise:two?1.5:Math.min(w,d)*.52+.5,stop:two?.5:1,color:c,neon:q.neon});if(two)giwa(b,{y:8.9,w:w*.84,d:d*.84,rise:Math.min(w,d)*.44+.5,color:c,neon:q.neon2});lanterns(b,W*.86,d+.1,3.5,Math.max(2,Math.round(w/1.5)),q);}};},
  // 누리탑: 한옥 위로 솟은 네온 마천루. 허리마다 처마를 두르고 기와지붕을 겹겹이 얹는다
  nuri(q){const {w,d,H}=q,c=.7,cuts=H>66?[.36,.66]:[.5],a=10,body=H-7,ys=cuts.map(k=>a+(body-a)*k),ts=[],col=tile(q);let y=a,s=1;
    for(const e of[...ys,body]){ts.push(tier(y,e-.8,w*.84*s,d*.84*s,c,{kind:q.kind}),tier(e-.8,e,w*.84*s+.2,d*.84*s+.2,c,{kind:DAN,color:JADE}));y=e;s*=.9;}const last=s/.9;
    return {top:H+6,walls:around(w*.84,d*.84,c,a+2.4,ys[0]-1.4),tiers:[tier(0,4.6,w*.95,d*.95,.4,{kind:SHOP}),tier(4.6,5.3,w*.97,d*.97,.3,{kind:DAN,color:JADE}),tier(5.3,8.8,w*.86,d*.86,.3,{kind:HANJI,color:WOOD}),tier(8.8,a,w*.88,d*.88,.3,{kind:DAN,color:JADE}),...ts,tier(body,body+3.2,w*last*.56,d*last*.56,.3,{kind:HANJI,color:RED}),tier(body+3.2,body+5,w*last*.3,d*last*.3,.3,{color:DARK})],
      bits:b=>{giwa(b,{y:5.3,w:w+.7,d:d+.7,rise:1.7,stop:.34,color:col,neon:q.neon,cols:6,rows:2});let k=1;for(const e of ys){giwa(b,{y:e,w:w*.84*k+1.1,d:d*.84*k+1.1,rise:2.6,stop:.36,color:col,neon:k===1?q.neon2:q.neon,rows:2});k*=.9;}
        giwa(b,{y:body,w:w*.84*last+1.5,d:d*.84*last+1.5,rise:3.4,stop:.5,lift:.8,color:col,neon:q.neon,rows:3});giwa(b,{y:body+3.5,w:w*last*.56+1.3,d:d*last*.56+1.3,rise:Math.min(w,d)*.34+1,lift:.9,color:col,neon:q.neon2});
        for(const s1 of[-1,1])for(const s2 of[-1,1])b.box(s1*w*.83,(a+ys[0])/2,s2*d*.83,.24,ys[0]-a-2,.24,s1*s2>0?q.neon:q.neon2,{glow:.95});lanterns(b,w*.9,d+.5,4.3,Math.max(3,Math.round(w/1.4)),q);
        // 벽에 세로로 내건 족자 모양 전광판
        b.box(0,(a+ys[0])/2,d*.84+.16,w*.62,Math.min(16,(ys[0]-a)*.7),.18,DARK).panel(0,(a+ys[0])/2,d*.84+.28,w*.27,Math.min(7.6,(ys[0]-a)*.33),q.neon,q.neon2);}};},
  // 틈새탑: 건물 사이 좁은 틈에 끼어 선 가는 탑. 가게 위로 방을 쌓고 세로 간판을 건다
  sliver(q){const {w,d,H}=q,col=tile(q),W=w-.3,D=d-.3,mid=Math.round(H*.55),last=H-2.4;
    return {top:H+4,walls:[],tiers:[tier(0,4,W,D,.15,{kind:SHOP}),tier(4,4.6,W+.15,D+.15,.12,{kind:DAN,color:JADE}),tier(4.6,mid,W*.94,D*.94,.25,{kind:q.r<.5?FLATS:RIBBON}),tier(mid,mid+.7,W+.1,D+.1,.12,{kind:DAN,color:JADE}),tier(mid+.7,last,W*.86,D*.86,.25,{kind:q.kind}),tier(last,H,W*.9,D*.9,.12,{kind:HANJI,color:RED})],
      bits:b=>{giwa(b,{y:mid+.7,w:W+.5,d:D+.5,rise:1.5,stop:.34,lift:.35,color:col,neon:q.neon2,cols:4,rows:2});giwa(b,{y:H,w:W*.9+.8,d:D*.9+.8,rise:Math.min(w,d)*.5+.7,lift:.55,color:col,neon:q.neon,cols:4,rows:3});
        const h=Math.min(11,mid-7);if(h>3)b.box(W*.94+.5,5.6+h/2,D*.5,.9,h,.3,DARK).box(W*.94+.5,5.6+h/2,D*.5+.17,.66,h-.5,.04,q.neon,{glow:.9}).box(W*.94+.5,5.6+h/2,D*.5-.17,.66,h-.5,.04,q.neon2,{glow:.9});
        b.box(0,4.9,D+.45,W*1.7,.1,1,DARK).box(0,5.3,D+.95,W*1.7,.07,.07,q.neon2,{glow:.95});lanterns(b,W*.8,D+.3,3.5,2,q);for(let y=7;y<last-2;y+=5.5)if(Math.abs(y-mid)>1.6)b.box(y%2<1?W*.3:-W*.3,y,D*.94+.35,1.1,.8,.6,0x8a8fb4);}};},
  // 누리 다리: 탑과 탑을 잇는 기와 얹은 하늘 다리
  nurigyo(q){const {w,d,H}=q;return {top:H+6,walls:[],tiers:[tier(H-.5,H,w,d+.2,.1,{color:DARK}),tier(H,H+.9,w,d,.1,{kind:DAN,color:JADE}),tier(H+.9,H+3.1,w,d-.25,.1,{kind:HANJI,color:RED}),tier(H+3.1,H+3.6,w,d+.1,.1,{kind:DAN,color:JADE})],
    bits:b=>{giwa(b,{y:H+3.9,w:w-.2,d:d+.8,rise:1.5,lift:.2,color:tile(q),neon:q.neon2,cols:4,rows:2});for(const e of[-1,1])b.box(0,H-.25,e*(d+.24),w*2,.16,.1,q.neon,{glow:.95}).box(0,H-.54,e*d*.55,w*2,.06,.12,q.neon2,{glow:.9});for(let u=-w+2;u<=w-2;u+=3)b.tube(u,H-.95,0,.2,.44,(u|0)%2?0xff4a5a:0x36a8ff,{sides:7,glow:.9});}};},
  // 층층이 좁아지는 탑
  pagoda(q){const {H}=q,w=Math.min(q.w,q.d),n=q.big?9:Math.max(3,Math.min(7,Math.round(H/8))),h=(H*(q.big?.84:.88)-1.5)/n,ts=[tier(0,1.5,w,w,.3,{color:STONE})],rs=[],col=q.big?0x27406a:tile(q);let y=1.5;
    for(let i=0;i<n;i++){const s=(q.big?.74:.72)*(1-i*(q.big?.062:.08)),W=w*s;ts.push(tier(y,y+h*.74,W,W,.15,{kind:q.big&&i%3===2?GLASSY:HANJI,color:RED}),tier(y+h*.74,y+h*.92,W+.3,W+.3,.15,{kind:DAN,color:JADE}));rs.push([y+h*.92,W+Math.max(1.3,w*.16),i]);if(i<n-1)ts.push(tier(y+h*.9,y+h+.02,W*.94,W*.94,.15,{color:DARK}));y+=h;}
    const e=y;return {top:H+2,walls:[],tiers:[...ts,tier(e-.4,e+w*.12,w*.16,w*.16,.2,{color:DARK})],bits:b=>{for(const [Y,R,i]of rs)giwa(b,{y:Y,w:R,d:R,rise:i===n-1?R*.62:h*.3+R*.18,stop:i===n-1?1:.3,lift:q.big?1.1:.6,color:col,neon:[q.neon,q.neon2,0xffdc1c][i%3],cols:q.big?8:6,rows:i===n-1?4:2});
      const f=e+w*.24;for(let i=0;i<(q.big?7:4);i++)b.hoop(0,f+i*(q.big?1.5:.7),0,(q.big?1.7:.8)*(1-i*.1),q.big?.17:.1,i%2?0xffdc1c:0xff9a3c);b.tube(0,f+(q.big?6.5:2.5),0,q.big?.34:.16,q.big?15:6,GOLD,{top:.08}).ball(0,f+(q.big?14.4:5.6),0,q.big?1.2:.45,0xfff0b0,1);
      if(q.big)for(const s of[-1,1])for(const t of[-1,1]){for(const [Y,R]of rs){b.ball(s*(R-.1),Y+.35,t*(R-.1),.34,0xffb04a,1).tube(s*(R-.1),Y-.6,t*(R-.1),.1,1.1,GOLD,{sides:6});}b.box(s*w*.8,.9,t*w*.8,1.3,3,1.3,STONE).ball(s*w*.8,3,t*w*.8,.62,0xffdc8a,.9);}}};},
  // 근정전: 두 단의 돌 기단 위 두 겹 지붕
  hall(q){const {w,d,H}=q,y=3.4,W=w*.74,D=d*.66,h=5.2,up=y+h+1;return {top:H+2,walls:[],tiers:[tier(0,1.7,w,d,.2,{color:0xb9b5c4,roof:0xa7a3b6}),tier(1.7,y,w*.9,d*.88,.2,{color:0xc6c2cf,roof:0xb4b0c2}),tier(y,y+h,W,D,.2,{kind:HANJI,color:RED}),tier(y+h,up,W+.5,D+.5,.2,{kind:DAN,color:JADE}),tier(up,up+2.2,W*.8,D*.7,.2,{color:DARK}),tier(up+2,up+4.8,W*.8,D*.74,.2,{kind:HANJI,color:RED}),tier(up+4.8,up+5.7,W*.8+.5,D*.74+.5,.2,{kind:DAN,color:JADE}),tier(up+5.7,up+7.6,W*.5,D*.34,.2,{color:DARK})],
      bits:b=>{posts(b,W+1,D+1,y,y+h+.4,8,5);giwa(b,{y:up,w:W+3.2,d:D+3.2,rise:4.6,stop:.5,lift:1.3,color:0x31415f,neon:0xffcf3a,cols:10,rows:3});giwa(b,{y:up+5.8,w:W*.8+2.9,d:D*.74+2.9,rise:5.4,lift:1.5,color:0x31415f,neon:0xff2e92,ridge:PALE,cols:10,rows:5});
        for(const [e,f,Y]of[[w,d,1.7],[w*.9,d*.88,y]])for(const s of[-1,1]){for(let u=-e;u<=e;u+=2.1)if(s<0||Math.abs(u)>2.6)b.box(u,Y+.55,s*(f-.15),.3,1.1,.3,PALE);for(let v=-f+2;v<f-1;v+=2.1)b.box(s*(e-.15),Y+.55,v,.3,1.1,.3,PALE);b.box(s*(e+2.6)/2,Y+.95,f-.15,e-2.6,.16,.2,PALE).box(0,Y+.95,-(f-.15),e*2,.16,.2,PALE).box(s*(e-.15),Y+.95,0,.2,.16,f*2,PALE);}
        for(let i=0;i<8;i++)b.box(0,y-.43*i-.3,d*.88+.35*i,4.6,.44,.5,0xd5d1de);b.box(0,up-1.4,D+1.35,3.4,1.5,.16,DARK).box(0,up-1.4,D+1.45,3,1.1,.05,0xffcf3a,{glow:.95});lanterns(b,W,D+1.3,up-.9,10,q);}};},
  // 정자(경회루): 기둥만 선 1층 위에 넓은 마루
  pavilion(q){const {w,d,H}=q;return {top:H+1,walls:[],tiers:[tier(4.4,5,w*.9,d*.9,.2,{color:WOOD,roof:0x7a4a38}),tier(7.9,8.7,w*.86,d*.86,.2,{kind:DAN,color:JADE}),tier(8.7,10,w*.5,d*.4,.2,{color:DARK})],bits:b=>{posts(b,w*.82,d*.82,-.6,4.4,5,4,0xb9b5c4);posts(b,w*.8,d*.8,5,7.9,5,4);giwa(b,{y:8.8,w:w+1.4,d:d+1.4,rise:Math.min(w,d)*.56+.8,lift:1.1,color:0x31415f,neon:0x26e2ff,cols:8,rows:5});for(const s of[-1,1])b.box(0,5.7,s*d*.84,w*1.68,.12,.12,RED).box(s*w*.84,5.7,0,.12,.12,d*1.68,RED);lanterns(b,w*.8,d*.84,7.4,6,q);b.box(0,6.4,0,w*.9,2.6,d*.9,0xffc27a,{glow:.55});}};},
  // 성문: 가운데가 뚫린 돌 받침 위의 누각. hole은 뚫린 반 너비다
  gate(q){const {w,d,H,hole=3}=q,y=H*.52,s=(w-hole)/2;return {top:H+2,walls:[],tiers:[...[-1,1].map(e=>tier(0,y,s,d,.25,{u:e*(hole+s),color:0xa7a3b6})),tier(y-1.3,y,hole+.2,d,.1,{color:0xa7a3b6}),tier(y,y+.35,w+.15,d+.15,.2,{color:0xd5d1de}),tier(y+.35,y+3.3,w*.72,d*.6,.15,{kind:HANJI,color:RED}),tier(y+3.3,y+4.1,w*.72+.3,d*.6+.3,.15,{kind:DAN,color:JADE}),tier(y+4.1,y+5.6,w*.42,d*.3,.2,{color:DARK})],
      bits:b=>{posts(b,w*.76,d*.72,y+.35,y+3.5,6,2);giwa(b,{y:y+4.1,w:w*.76+2,d:d*.72+1.9,rise:Math.min(w*.76,d*.72)*.7+1.6,lift:1,color:0x31415f,neon:q.neon,ridge:PALE,cols:10,rows:4});for(const e of[-1,1]){b.box(0,y-1.55,e*(d+.03),hole*2+.4,.14,.1,q.neon2,{glow:.95});for(const f of[-1,1])b.box(f*(hole+.07),(y-1.5)/2,e*(d+.03),.14,y-1.5,.1,q.neon2,{glow:.95});for(let u=-w+.5;u<w;u+=1.5)b.box(u,y+.75,e*d,.8,.8,.35,0xa7a3b6);b.box(0,y-.72,e*(d+.12),Math.min(5,hole*1.6),1,.1,DARK).box(0,y-.72,e*(d+.18),Math.min(4.6,hole*1.5),.72,.05,q.neon,{glow:.95});lanterns(b,w*.72,e*(d*.72+.9),y+3.4,7,q);}}};},
};
// 이미 있는 마천루 위에 얹는 기와지붕. 꼭대기의 너비는 생김새마다 다르다.
const CROWN={tower:[.52,.52],mega:[.9,.9],slab:[.96,.46],stack:[.6,.6],mono:[.72,.72],twins:null,round:[.66,.66],port:null};
export function crown(kind,q){const k=CROWN[kind];if(!k)return null;const m=kind==='round'?Math.min(q.w,q.d):0,w=(m||q.w)*k[0]+1.3,d=(m||q.d)*k[1]+1.3,col=tile(q);return b=>{b.box(0,q.H+1,0,w*1.4,2,d*1.4,RED).box(0,q.H+1,0,w*1.43,1,d*1.1,0xffc27a,{glow:.7});giwa(b,{y:q.H+1.9,w,d,rise:Math.min(w,d)*.56+1,lift:.9,color:col,neon:q.neon2});};}
