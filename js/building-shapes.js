// building-shapes.js — 건물의 생김새. 층마다 모서리를 둥글린 네모를 쌓아 올린 덩이(tier)로 적고, 부딪히는 자리(city.js)와 그림(buildings.js)이 같은 값을 쓴다.
// 자리는 옆(u), 높이(y), 앞(v)으로 적는다. 가운데가 0이고 w, d는 반 너비, c는 모서리의 반지름이다. c가 w만큼 크면 원기둥이 된다.
// kind는 벽의 무늬다(buildings.js의 셰이더): 0 민무늬, 1 통유리, 2 가로 띠창, 3 아파트 창, 4 세로 창, 5 가게 앞, 6 흐르는 전광판
export const PLAIN=0,GLASSY=1,RIBBON=2,FLATS=3,FINS=4,SHOP=5,LED=6,GIWA=7,DAN=8,HANJI=9; // 7 기와, 8 단청 띠, 9 창호지 창(korea-shapes.js)
export const NEONS=[0x26e2ff,0xff2e92,0xffdc1c,0xa45cff];
const DARK=0x1b1d2a,STEEL=0x565c74,TRIM=0x343a4e;
export function tier(y0,y1,w,d,c,o={}){
  const {w1=w,d1=d,u=0,v=0,u1=u,v1=v,t0=0,t1=t0,n=1,bow=0,kind=PLAIN,color=null,glow=0,solid=true,tilt=0,roof=DARK,slim=false}=o;
  return {y0,y1,w0:w,d0:d,w1,d1,c,c1:o.c1??c,u0:u,v0:v,u1,v1,t0,t1,n,bow,kind,color,glow,solid,tilt,roof,slim};
}
const mix=(a,b,k)=>a+(b-a)*k;
// 높이 비율 k(0~1)에서 잘라 본 모양
export function cut(t,k,out={}){const s=1+t.bow*Math.sin(Math.PI*k);out.w=mix(t.w0,t.w1,k)*s;out.d=mix(t.d0,t.d1,k)*s;out.c=Math.min(mix(t.c,t.c1,k)*s,out.w,out.d);out.u=mix(t.u0,t.u1,k);out.v=mix(t.v0,t.v1,k);out.t=mix(t.t0,t.t1,k);return out;}
const _c={};
// (u,y,v)가 건물 안인가
export function inside(tiers,u,y,v){
  for(const t of tiers){if(!t.solid||y<t.y0||y>t.y1+(t.tilt?t.tilt*(v-t.v1)/t.d1:0))continue;const q=cut(t,Math.min(1,(y-t.y0)/(t.y1-t.y0)),_c),a=u-q.u,b=v-q.v,x=Math.abs(a*Math.cos(q.t)+b*Math.sin(q.t))-q.w+q.c,z=Math.abs(b*Math.cos(q.t)-a*Math.sin(q.t))-q.d+q.c;
    if(Math.min(Math.max(x,z),0)+Math.hypot(Math.max(x,0),Math.max(z,0))<=q.c+.02)return true;}
  return false;
}
// 화면과 간판을 달 수 있는 평평한 벽. f는 벽이 보는 쪽(u,v), out은 (ou,ov)에서 벽까지, half는 반 너비, lo~hi는 높이
const wall=(f,out,half,lo,hi,ou=0,ov=0)=>({f,out,half,lo,hi,ou,ov});
const around=(w,d,c,lo,hi,u=0,v=0)=>[wall([0,1],d,w-c,lo,hi,u,v),wall([1,0],w,d-c,lo,hi,u,v),wall([-1,0],w,d-c,lo,hi,u,v),wall([0,-1],d,w-c,lo,hi,u,v)];
// 1층 가게와 그 위의 처마. 네온은 쇠 처마의 끝에 가는 관 한 줄로만 들어간다.
const street=(q,w,d,c,o={})=>[tier(0,5,w,d,c,{kind:SHOP,...o}),tier(5,5.5,w+.3,d+.3,c+.3,{color:TRIM,solid:false,...o}),tier(5.14,5.27,w+.36,d+.36,c+.36,{color:q.neon,glow:.9,solid:false,slim:true,...o})];
// 네온 띠와 모서리 빛은 건물 다섯 가운데 셋만 켠다. 나머지는 민무늬 강철이라 켜진 것이 돋보인다.
const lit=q=>(q.r2??1)<.62;
const band=(q,y,w,d,c,o={})=>lit(q)?tier(y+.2,y+.36,w+.26,d+.26,c+.26,{color:q.neon,glow:.95,solid:false,...o}):tier(y,y+.5,w+.22,d+.22,c+.22,{color:TRIM,solid:false,...o});
// 지붕의 기계: 환풍기, 물탱크, 안테나
const plant=(q,y,w,d)=>b=>{const fan=(u,v,k)=>{b.box(u,y+.5*k,v,1.5*k,1*k,1.5*k,0x8b90a4).tube(u,y+1.02*k,v,.58*k,.1,DARK,{sides:14}).tube(u,y+1.12*k,v,.16*k,.08,STEEL,{sides:8});for(let i=0;i<3;i++)b.box(u,y+(.25+.25*i)*k,v,1.54*k,.05,1.54*k,0x4a5064);};
  const k=Math.min(1.25,Math.max(.6,Math.min(w,d)*.2));for(let i=0;i<3;i++)fan(-w*.5+i*1.7*k,-d*.42,k);b.box(w*.38,y+1.1,-d*.28,w*.42,2.2,d*.42,0x6a6f84).box(w*.38,y+2.28,-d*.28,w*.48,.16,d*.48,TRIM).box(w*.38,y+.9,-d*.28+d*.215,.8,1.7,.05,DARK);
  const R=Math.min(w,d)*.2,tx=-w*.42,tz=d*.36;for(const s of[-1,1])for(const e of[-1,1])b.box(tx+s*R*.6,y+.6,tz+e*R*.6,.12,1.2,.12,DARK);b.tube(tx,y+1.2+R*.8,tz,R,R*1.6,0x7d7468,{sides:14}).tube(tx,y+1.2+R*1.75,tz,R*1.04,R*.34,0x5d574e,{sides:14,top:.08});for(const h of[.3,1.2])b.tube(tx,y+1.2+R*h,tz,R*1.03,.08,DARK,{sides:14});
  b.box(w*.1,y+.35,d*.5,w*.9,.34,.34,0x9a9fb2).box(w*.55,y+.35,d*.1,.34,.34,d*.8,0x9a9fb2);for(let i=-1;i<2;i++)b.box(w*.1+i*w*.3,y+.1,d*.5,.14,.2,.5,DARK);
  b.tube(w*.68,y+3,d*.46,.05,6,0x9aa0b4).tube(w*.6,y+2,d*.46,.04,4,0x9aa0b4).ball(w*.68,y+6.1,d*.46,.14,0xff2e4a,1);for(let i=0;i<3;i++)b.box(w*.68,y+3.4+i*.8,d*.46,.9-.2*i,.04,.04,0x9aa0b4);};
const mast=(q,y,h)=>b=>{b.tube(0,y+h/2,0,.32,h,0x9aa4d0,{top:.06}).ball(0,y+h,0,.4,0xff2e4a,1);for(let k=1;k<4;k++)b.box(0,y+h*k/4.2,0,1.9-k*.4,.12,.12,STEEL).box(0,y+h*k/4.2,0,.12,.12,1.9-k*.4,STEEL);};
// 벽 모서리를 타고 오르는 네온 줄
const edges=(q,w,d,c,lo,hi,color=q.neon)=>b=>{if(!lit(q))return;const k=c*.293;for(const s of[-1,1])for(const e of[-1,1])if(s*e>0||!q.half)b.box(s*(w-k),(lo+hi)/2,e*(d-k),.34,hi-lo,.34,TRIM).box(s*(w-k+.13),(lo+hi)/2,e*(d-k+.13),.13,hi-lo,.13,color,{glow:.95});};
const all=(...f)=>b=>f.forEach(g=>g(b));

// q: {w, d, H, main(벽 색), neon, neon2, kind(창 무늬), r(0~1), r2}
export const MAKERS={
  // 계단 탑: 위로 가며 두 번 좁아지고 꼭대기에 안테나가 선다
  tower(q){const {w,d,H}=q,a=H*.56,e=H*.82,c=1.2,k=q.kind;return {top:H+14,walls:[...around(w,d,c,6.5,a-1),...around(w*.82,d*.82,c,a+2,e-1)],
    tiers:[...street(q,w,d,c),tier(5,a,w,d,c,{kind:k}),band(q,a,w,d,c),tier(a,e,w*.82,d*.82,c,{kind:k}),band(q,e,w*.82,d*.82,c),tier(e,H,w*.6,d*.6,c,{kind:GLASSY,w1:w*.5,d1:d*.5})],
    bits:all(edges(q,w,d,c,5.6,a),mast(q,H,14),b=>{for(const s of[-1,1])b.box(s*w*.9,a+.9,d*.6,w*.16,1.8,d*.3,STEEL);})};},
  // 비틀며 올라가는 탑
  twist(q){const {H}=q,w=Math.min(q.w,q.d)*.84,c=w*.42,t=q.r<.5?1.35:-1.35;return {top:H+8,walls:[],tiers:[...street(q,q.w*.95,q.d*.95,2),tier(5.5,7,q.w*.95,q.d*.95,2,{color:DARK}),tier(7,H,w,w,c,{w1:w*.72,d1:w*.72,t1:t,n:Math.round(H/5),kind:GLASSY}),tier(H,H+2.4,w*.72,w*.72,c*.72,{w1:w*.3,d1:w*.3,t0:t,t1:t*1.05,color:q.neon,glow:.8})],
    bits:b=>{const n=Math.round(H/2.4);for(let i=0;i<n;i++)for(let s=0;s<2;s++){const k=i/n,k1=(i+1)/n,p=k=>{const a=t*k+s*Math.PI+Math.PI/4,r=(w*(1-k*.28))*1.27;return [Math.cos(a)*r,7+(H-7)*k,Math.sin(a)*r];};b.beam(p(k),p(k1),.16,s?q.neon2:q.neon,.95);}mast({...q},H+2.2,8)(b);}};},
  // 둥근 탑: 층마다 네온 띠를 두르고 돔을 얹는다
  round(q){const {H}=q,w=Math.min(q.w,q.d),bands=[];for(let y=16;y<H-4;y+=q.r<.5?11:19)bands.push(band(q,y,w*.9,w*.9,w*.9));return {top:H+12,walls:around(w*.9,w*.9,w*.62,7,H-2),tiers:[...street(q,w,w,w),tier(5,H,w*.9,w*.9,w*.9,{kind:q.kind===FLATS?RIBBON:q.kind}),...bands,tier(H,H+2.6,w*.9,w*.9,w*.9,{w1:w*.66,d1:w*.66,c1:w*.66,color:STEEL}),tier(H+2.6,H+5,w*.66,w*.66,w*.66,{w1:w*.2,d1:w*.2,c1:w*.2,kind:GLASSY})],bits:all(mast(q,H+5,9))};},
  // 배가 부른 유리 탑
  bulb(q){const {H}=q,w=Math.min(q.w,q.d)*.78;return {top:H+6,walls:[],tiers:[...street(q,w*1.12,w*1.12,w*1.12),tier(5,H*.72,w*.86,w*.86,w*.86,{w1:w*.95,d1:w*.95,c1:w*.95,bow:.17,n:10,kind:GLASSY}),tier(H*.72,H,w*.95,w*.95,w*.95,{w1:w*.12,d1:w*.12,c1:w*.12,bow:.5,n:9,kind:GLASSY})],
    bits:b=>{for(let i=0;i<4;i++)b.hoop(0,14+i*(H*.72-14)/3.4,0,w*(1.02+.1*Math.sin(Math.PI*(i+1)/5)),.22,i%2?q.neon2:q.neon);mast(q,H-.5,7)(b);}};},
  // 비스듬히 잘린 유리 탑
  wedge(q){const {w,d,H}=q,c=1;return {top:H+d*.9,walls:[wall([0,1],d,w-1.2,6.5,H-d-1),...around(w,d,c,6.5,H-d-2).slice(1)],tiers:[...street(q,w,d,c),tier(5,H,w,d,c,{kind:q.kind===FLATS?FINS:q.kind,tilt:-d*.85,roof:0x2a3f7a})],bits:all(edges({...q,half:true},w,d,c,5.6,H-d*.8),b=>{for(const s of[-1,1])b.beam([s*w*.96,H-d*.82,d*.96],[s*w*.96,H+d*.84,-d*.96],.14,q.neon,.95);b.beam([-w*.96,H+d*.84,-d*.96],[w*.96,H+d*.84,-d*.96],.14,q.neon,.95);})};},
  // 어긋나게 쌓은 상자들
  stack(q){const {w,d,H}=q,n=H>60?5:4,ts=[],walls=[],h=(H-5)/n;let y=5;for(let i=0;i<n;i++){const s=i%2?-1:1,W=w*(.8-.05*i),D=d*(.8-.05*i),u=s*w*.17,v=(i%3-1)*d*.15,hi=y+h;ts.push(tier(y,hi,W,D,.7,{u,v,kind:i%3===1?FLATS:q.kind}),band({neon:i%2?q.neon2:q.neon},hi-.5,W,D,.7,{u,v}));walls.push(...around(W,D,.7,y+1,hi-1,u,v).slice(0,2));y=hi;}
    return {top:H+9,walls,tiers:[...street(q,w,d,1),...ts],bits:b=>{plant(q,H,w*.5,d*.5)(b);for(let i=1;i<n;i++)b.box((i%2?1:-1)*w*.72,5+h*i+.9,d*.35,w*.3,1.6,d*.5,STEEL);}};},
  // 쌍둥이 탑과 하늘 다리
  twins(q){const {w,d,H}=q,low=H*.86,W=w*.4,u=w*.58,c=Math.min(1.6,W*.6),D=d*.72,ys=[H*.42,H*.7];return {top:H+10,walls:[...around(W,D,c,9,H-1,u,0).slice(0,2),...around(W,D,c,9,low-1,-u,0).filter((_,i)=>i===0||i===2)],
    tiers:[...street(q,w,d,1.4),tier(5,7.5,w*.96,d*.94,1.4,{kind:RIBBON}),tier(7.5,H,W,D,c,{u,kind:q.kind}),tier(7.5,low,W,D,c,{u:-u,kind:q.kind}),band(q,H,W,D,c,{u}),band({neon:q.neon2},low,W,D,c,{u:-u}),...ys.map(y=>tier(y,y+3.6,w*.26,1.9,.5,{kind:RIBBON})),...ys.map((y,i)=>tier(y-.2,y-.06,w*.26,2,.4,{color:i?q.neon2:q.neon,glow:.9,solid:false}))],
    bits:b=>{for(const [s,h]of[[1,H],[-1,low]]){b.tube(s*u,h+4,0,.14,8,0x9aa4d0,{top:.05}).ball(s*u,h+8,0,.3,0xff2e4a,1).box(s*u,h+.9,-D*.4,W,1.4,D*.5,STEEL);}}};},
  // 넓은 앞면이 통째로 전광판인 판 모양 건물
  slab(q){const {w,H}=q,d=q.d*.52,c=.8;return {top:H+5,walls:[wall([0,1],d,w*.5,7.5,H*.4),wall([0,-1],d,w-1,6.5,H-1),wall([1,0],w,d-c,6.5,H-1),wall([-1,0],w,d-c,6.5,H-1)],tiers:[...street(q,w,d,c),tier(5,H,w,d,c,{kind:q.kind}),tier(H,H+1,w*.94,d*.8,c*.8,{color:STEEL})],
    bits:b=>{b.panel(0,H*.7,d+.12,w*.84,H*.26,q.neon,q.neon2).box(0,H*.7,d+.02,w*1.76,H*.55,.16,DARK);for(const s of[-1,1])b.box(s*w*.98,(H+5)/2,d*.98,.14,H-5,.14,s<0?q.neon2:q.neon,{glow:.95}).tube(s*w*.6,H+3,0,.1,5,0x9aa4d0);b.box(0,H+2.6,d*.5,w*1.5,2.4,.2,q.neon,{glow:.85}).box(0,H+2.6,d*.5+.12,w*1.42,2.1,.04,DARK);}};},
  // 꼭대기에 커다란 네온 고리를 인 탑
  halo(q){const {w,d,H}=q,W=w*.72,D=d*.5,c=1,R=Math.min(w,8)*.95;return {top:H+R*2+3,walls:around(W,D,c,8,H-2),tiers:[...street(q,w,d*.86,1.6),tier(5,8,w*.94,d*.8,1.4,{kind:RIBBON}),tier(8,H,W,D,c,{w1:W*.86,d1:D*.86,kind:q.kind}),tier(H,H+1.4,W*.5,D*.5,.5,{color:STEEL})],bits:b=>{b.hoop(0,H+R+1.2,0,R,.42,q.neon,Math.PI/2).hoop(0,H+R+1.2,0,R*.74,.2,q.neon2,Math.PI/2);edges(q,W,D,c,8.5,H-1)(b);b.ball(0,H+R+1.2,0,R*.24,q.neon2,.9);}};},
  // 둥근 착륙장을 인 탑
  port(q){const {H}=q,m=Math.min(q.w,q.d),w=m*.62;return {top:H+8,walls:around(w,w,w*.35,6.5,H-6),tiers:[...street(q,m*.8,m*.8,2),tier(5,H-4,w,w,w*.35,{kind:q.kind}),tier(H-4,H,w*.9,w*.9,w*.6,{w1:m*.98,d1:m*.98,c1:m*.98,color:STEEL}),tier(H,H+.9,m,m,m,{color:DARK,roof:0x2a2d48}),tier(H+.42,H+.6,m+.12,m+.12,m+.12,{color:q.neon,glow:.95,solid:false})],
    bits:b=>{b.disc(0,H+.96,0,m*.72,m*.62,q.neon2).box(-m*.18,H+.95,0,.5,.08,m*.6,0xf4f4fa,{glow:.7}).box(m*.18,H+.95,0,.5,.08,m*.6,0xf4f4fa,{glow:.7}).box(0,H+.95,0,m*.36,.08,.5,0xf4f4fa,{glow:.7});for(let i=0;i<8;i++){const a=i/8*Math.PI*2;b.ball(Math.cos(a)*m*.9,H+1.15,Math.sin(a)*m*.9,.2,q.neon,1);}b.box(-m*.62,H+2.4,-m*.5,1.6,3,1.6,STEEL).box(-m*.62,H+3.2,-m*.5,1.75,.5,1.75,q.neon,{glow:.9});}};},
  // 위로 좁아지는 검은 기업 탑
  mono(q){const {w,d,H}=q,c=.9;return {top:H+7,walls:[],tiers:[...street(q,w,d,c),tier(5,H*.86,w*.94,d*.94,c,{w1:w*.62,d1:d*.62,n:3,kind:FINS,color:0x16182a}),tier(H*.86,H,w*.7,d*.7,c,{w1:w*.7,d1:d*.7,color:0x16182a}),tier(H*.86+1,H*.86+1.7,w*.73,d*.73,c,{color:0xff2440,glow:1,solid:false}),tier(H-1.4,H-.8,w*.73,d*.73,c,{color:0xff2440,glow:1,solid:false})],
    bits:b=>{for(const s of[-1,1])for(const e of[-1,1])b.beam([s*w*.9,5.5,e*d*.9],[s*w*.6,H*.86,e*d*.6],.15,0xff2440,1).box(s*w*.62,H+2.5,e*d*.62,.8,6,.8,0x16182a);b.box(0,H*.93,d*.72,w*.7,H*.06,.2,0xff2440,{glow:.9});}};},
  // 발코니가 다닥다닥한 초대형 아파트
  mega(q){const {w,d,H}=q,c=1.1,h=(H-5)/3;return {top:H+9,walls:[...around(w,d,c,6.5,5+h-1),...around(w*.9,d*.9,c,7+h,5+h*2-1)],tiers:[...street(q,w,d,c),tier(5,5+h,w,d,c,{kind:FLATS}),tier(5+h,7+h,w*.74,d*.74,c,{color:DARK}),tier(7+h,5+h*2,w*.96,d*.96,c,{kind:FLATS}),tier(5+h*2,7+h*2,w*.7,d*.7,c,{color:DARK}),tier(7+h*2,H,w*.9,d*.9,c,{kind:FLATS}),...[5+h,5+h*2].map((y,i)=>tier(y-.4,y-.24,w+.15,d+.15,c,{color:i?q.neon2:q.neon,glow:.95,solid:false}))],
    bits:b=>{plant(q,H,w,d)(b);for(let y=9,i=0;y<H-3;y+=3.1,i++)for(const [f,s]of[[0,1],[0,-1],[1,1],[1,-1]]){const k=(i*7+f*3+s*5+40)%9;if(k>4)continue;const inner=(y>5+h-2&&y<8+h)||(y>5+h*2-2&&y<8+h*2);if(inner)continue;const W=(f?d:w)*.7,at=(k-2)*W*.42,o=(f?w:d)*(y<5+h?1:y<5+h*2?.96:.9)+.45;f?b.box(s*o,y,at,.9,.9,2.2,k%2?STEEL:q.main):b.box(at,y,s*o,2.2,.9,.9,k%2?STEEL:q.main);if(k===1)f?b.box(s*(o+.5),y+.1,at,.06,.5,2,q.neon2,{glow:.9}):b.box(at,y+.1,s*(o+.5),2,.5,.06,q.neon2,{glow:.9});}}};},
  // 낮은 상가: 지붕 위에 커다란 광고판이 선다
  mall(q){const {w,d,H}=q,c=1.6;return {top:H+13,walls:around(w,d,c,5.8,H-.5),tiers:[...street(q,w,d,c),tier(5,H,w,d,c,{kind:RIBBON}),band(q,H-.4,w,d,c),tier(H,H+1.1,w*.92,d*.92,c,{color:STEEL})],bits:b=>{plant(q,H+1,w*.8,d*.6)(b);for(const s of[-1,1])b.tube(s*w*.6,H+2.4,d*.5,.2,4,STEEL);b.box(0,H+7.6,d*.5,w*1.72,8.4,.5,DARK).panel(0,H+7.6,d*.5+.28,w*.82,4,q.neon,q.neon2).panel(0,H+7.6,d*.5-.28,w*.82,4,q.neon2,q.neon,Math.PI);}};},
  // 작은 도시 건물
  house(q){const {w,d,H}=q,c=.6;return {top:H+3,walls:[],tiers:[tier(0,3.4,w,d,c,{kind:SHOP}),tier(3.4,3.8,w+.2,d+.2,c+.2,{color:TRIM,solid:false}),tier(3.52,3.64,w+.26,d+.26,c+.26,{color:q.neon,glow:.9,solid:false,slim:true}),tier(3.4,H,w,d,c,{kind:q.kind}),tier(H,H+.5,w+.15,d+.15,c+.1,{color:STEEL})],bits:b=>{b.box(-w*.35,H+1,0,w*.7,1.2,d*.8,STEEL).tube(w*.5,H+1.2,-d*.3,.45,1.6,0x8a84b0).tube(w*.6,H+2.2,d*.5,.05,3.4,0x9aa4d0);if(q.r<.5)b.hoop(0,H+2.4,0,1.1,.12,q.neon2,Math.PI/2);}};},
  // 라이트 타워: 라이트 시티 한가운데 북쪽에 서는 가장 높은 탑
  light(q){const w=q.w,H=90,D=80;return {top:106,walls:[],tiers:[...street(q,w,w,w),tier(5,9,w*.94,w*.94,w*.94,{w1:w*.66,d1:w*.66,c1:w*.66,kind:RIBBON}),tier(9,D-5,w*.62,w*.62,w*.62,{w1:w*.34,d1:w*.34,c1:w*.34,n:6,kind:FINS,color:0xe4e2f4}),tier(D-5,D,w*.36,w*.36,w*.36,{w1:w,d1:w,c1:w,n:3,color:0xe4e2f4,roof:0x3a3f6c}),tier(D,D+5,2,2,2,{kind:RIBBON}),tier(D+5,H,w,w,w,{w1:w*.3,d1:w*.3,c1:w*.3,n:3,color:0xe4e2f4}),tier(D-1.2,D-.6,w+.2,w+.2,w+.2,{color:0xffdc1c,glow:1,solid:false}),tier(D+4.9,D+5.5,w+.2,w+.2,w+.2,{color:0x26e2ff,glow:1,solid:false})],
    bits:b=>{for(let i=0;i<12;i++){const a=(i+.5)/12*Math.PI*2,x=Math.cos(a)*(w-.35),z=Math.sin(a)*(w-.35);b.box(x,D+2.5,z,.22,5,.22,0xe4e2f4);const n=(i+1.5)/12*Math.PI*2;b.beam([x,D+1.05,z],[Math.cos(n)*(w-.35),D+1.05,Math.sin(n)*(w-.35)],.14,0x26e2ff,1).beam([x,D+.55,z],[Math.cos(n)*(w-.35),D+.55,Math.sin(n)*(w-.35)],.09,0xe4e2f4);}
      for(let i=0;i<5;i++)b.hoop(0,18+i*12,0,w*(.72-.055*i)+1,.24,i%2?0xff2e92:0x26e2ff);for(let i=0;i<4;i++){const a=i/4*Math.PI*2+Math.PI/4,p=[Math.cos(a),Math.sin(a)];b.beam([p[0]*w*.92,9,p[1]*w*.92],[p[0]*w*.36,73,p[1]*w*.36],.55,0xe4e2f4).beam([p[0]*w*.97,9,p[1]*w*.97],[p[0]*w*.41,73,p[1]*w*.41],.2,0xffdc1c,1);}b.tube(0,H+16,0,1.3,34,0xe4e2f4,{top:.12});for(const [y,r]of[[H+4,3.4],[H+10,2.6],[H+16,1.9]])b.hoop(0,y,0,r,.2,0xffdc1c);b.ball(0,H+34,0,1.1,0xffdc1c,1);}};},
  // 건물 사이를 잇는 하늘 다리. H는 다리 바닥의 높이다.
  bridge(q){const {w,d,H}=q;return {top:H+5,walls:[],tiers:[tier(H,H+3.6,w,d,.5,{kind:RIBBON}),tier(H-.45,H,w,d+.25,.5,{color:TRIM,solid:false}),tier(H-.28,H-.15,w,d+.31,.5,{color:q.neon,glow:.9,solid:false,slim:true}),tier(H+3.6,H+4,w,d+.15,.5,{color:STEEL,solid:false})],bits:b=>{for(let u=-w+2;u<w;u+=4)b.box(u,H-.9,0,.4,.9,d*1.7,STEEL);}};},
};
