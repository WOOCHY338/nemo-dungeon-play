// water-models.js — 배와 잠수정의 등급별 모형. 좌표는 rides.js와 같이 (x 오른쪽, y 위, f 앞)이다.
// 배의 물높이는 y .35, 떠 있는 잠수정의 물높이는 y 1.05이다. 사람이 앉는 자리는 배와 잠수정마다 같다.
import * as T from '../lib/three.module.js';
import { Kit,NEON,BRAKE,HOT,curve } from './rides.js';
const PI=Math.PI,DARK=0x191c2c,COAL=0x0e101b,STEEL=0x4a5474,PALE=0xa9bbdc,RED=0xff2038,WHITE=0xf2fbff,CYAN=0x26e2ff,GOLD=0xffcf3a,PINK=0xff3d96,WOOD=0xa8693a,PLANK=0xd39a5c,JADE=0x1f8f78;
export const WATER_COLORS={boat:[0xe86a3a,0xff3f6a,0x2f6bff,0x1f8f78],sub:[0xffc42e,0x28c7b0,0xff5a3a,0x4a5cff]};
// 배의 몸통. 표는 모두 [[f,값],…]: 반 너비, 뱃전 높이, 갑판 높이
function hull(p,{wide,rim,deck,keel=.02},color,floor,line=null){
  const f0=wide[0][0],f1=wide.at(-1)[0],cols=[...Array(25)].map((_,i)=>{const f=f0+(f1-f0)*i/24,w=curve(wide,f),y=curve(rim,f),d=curve(deck,f),b=keel+Math.max(0,(f-f1*.45)/(f1*.55))**2*.5;return {f,pts:[[w*.3,b],[w*.72,b+.14],[w*.95,b+.34],[w,y-.06],[w,y],[w*.9,y+.02],[w*.84,d+.02],[0,d]]};});
  p.skin(cols,(i,j)=>j<1?COAL:j===1?DARK:j>=5?floor:j===4?PALE:color);for(const [i,z]of[[0,1],[24,-1]]){const c=cols[i].pts;for(let j=0;j<4;j++)p.box(0,(c[j][1]+c[j+1][1])/2,-cols[i].f,(c[j][0]+c[j+1][0]),c[j+1][1]-c[j][1]+.01,.05,color);}
  if(line)for(let i=0;i<24;i++){const a=cols[i],b=cols[i+1];for(const s of[-1,1]){const x=(a.pts[3][0]+b.pts[3][0])/2*s*1.004,y=(a.pts[3][1]+b.pts[3][1])/2-.09,l=Math.hypot(b.f-a.f,b.pts[3][0]-a.pts[3][0])+.01;p.box(x,y,-(a.f+b.f)/2,.03,.045,l,line,{g:NEON,ry:-s*Math.atan2(b.pts[3][0]-a.pts[3][0],b.f-a.f)});}}
  return p;
}
const seat=p=>p.slab([[-.55,.55],[-.66,1.25],[-.54,1.27],[-.42,.72],[.05,.7],[.06,.55]],.5,COAL).block(0,1.14,-.67,.34,.04,.03,PINK,{g:NEON});
const helm=(p,c=DARK)=>p.block(0,.86,.62,.9,.34,.22,c).block(0,1.05,.52,.6,.07,.03,CYAN,{g:NEON,rx:-.5}).block(0,.98,.42,.05,.05,.2,STEEL).tube(0,1.02,-.3,.19,.03,PALE,{rx:1.1,sides:18}).tube(0,1.02,-.3,.06,.05,COAL,{rx:1.1,sides:10});
const ring=(p,x,y,f,r,t,c,o={})=>p.geo(new T.TorusGeometry(r,t,7,22),c,{x,y,z:-f,...o});
const BOAT=[
  // 통통배: 나무 배에 작은 지붕과 등
  c=>{const p=new Kit();hull(p,{wide:[[-2.3,.86],[-1.4,1.02],[.3,1.04],[1.5,.8],[2.5,.16]],rim:[[-2.3,.86],[0,.78],[1.5,.95],[2.5,1.34]],deck:[[-2.3,.5],[2.5,.62]]},c,PLANK);for(let i=-4;i<5;i++)p.box(0,.545,i*.42,1.6,.02,.03,WOOD);seat(p);helm(p,WOOD);
    for(const s of[-1,1]){for(const f of[-1.55,-.1])p.tube(s*.72,1.5,-f,.045,1.7,WOOD,{sides:8});ring(p,s*1.05,.62,-1.1,.2,.07,WHITE,{ry:PI/2});ring(p,s*1.05,.62,.5,.2,.07,RED,{ry:PI/2});p.tube(s*.66,2.18,.05,.11,.2,0xff8a2a,{sides:10,g:NEON}).tube(s*.66,2.3,.05,.12,.04,DARK,{sides:10}).tube(s*.66,2.06,.05,.12,.04,DARK,{sides:10});}
    p.block(0,2.42,-.82,1.9,.12,1.9,c,{power:5}).block(0,2.5,-.82,1.5,.08,1.5,WHITE,{power:5}).tube(0,1.05,1.9,.1,1.1,DARK,{sides:10}).tube(0,1.62,1.9,.13,.08,c,{sides:10}).block(0,.72,-1.75,.9,.44,.6,WOOD).tube(0,.95,-2.05,.05,.8,STEEL,{sides:8}).block(0,1.36,-2.06,.03,.3,.4,WHITE).tube(0,1.4,-2.2,.035,.5,WOOD,{rx:PI/2-.3,sides:6});return p;},
  // 스포츠 보트: 길고 날렵한 쾌속정
  c=>{const p=new Kit();hull(p,{wide:[[-2.6,.96],[-1,1.06],[.6,.98],[1.9,.62],[3,.08]],rim:[[-2.6,.84],[0,.9],[1.6,1.02],[3,1.12]],deck:[[-2.6,.56],[.6,.56],[.85,1.04],[1.8,1.1],[3,1.13]]},c,WHITE,CYAN);seat(p);helm(p);p.slab([[.72,1.0],[.5,1.5],[.46,1.49],[.62,1.0]],1.5,0x1a3458,{b:.01}).block(0,1.5,.48,1.5,.03,.03,CYAN,{g:NEON});
    for(const s of[-1,1]){p.block(s*.44,.7,-2.3,.5,.5,.7,DARK).block(s*.44,.98,-2.3,.44,.06,.5,PINK,{g:HOT}).block(s*.5,.78,-2.67,.34,.07,.05,RED,{g:BRAKE}).slab([[-1.5,.9],[-1.9,1.75],[-2.3,1.8],[-2.1,.9]],.07,STEEL,{x:s*.84}).block(s*.3,1.08,2.1,.1,.02,1.3,WHITE).block(s*.22,1.0,2.72,.2,.06,.1,WHITE,{g:NEON});}p.slab([[-1.9,1.76],[-1.8,1.82],[-2.34,1.9],[-2.3,1.78]],1.86,c,{b:.02}).block(0,1.84,-2.34,1.7,.05,.03,RED,{g:BRAKE});return p;},
  // 슈퍼 보트: 몸이 둘인 경주 배
  c=>{const p=new Kit();for(const s of[-1,1]){p.loft([[-2.9,.4,.3,.24],[-1.5,.42,.36,.32],[.8,.46,.34,.3],[2.4,.6,.2,.16],[3.3,.74,.05,.04]],(j,i)=>i>8&&i<15?DARK:c,{x:s*.94,sides:16,square:.7}).box(s*1.265,.56,.4,.03,.06,3.6,CYAN,{g:NEON}).block(s*.94,.58,-2.95,.3,.2,.1,0xff8a2a,{g:HOT}).slab([[-1.4,.7],[-2.3,1.8],[-2.8,1.84],[-2.5,.7]],.08,c,{x:s*1}).block(s*1.05,1.7,-2.66,.04,.06,.4,GOLD,{g:NEON});}
    p.loft([[-2.2,.72,.2,.7],[-1,.74,.26,.86],[.4,.78,.3,.8],[1.4,.86,.26,.5],[2.3,.9,.06,.14]],(j,i)=>i<8?WHITE:c,{sides:16,square:.6}).slab([[-1.95,1.7],[-1.8,1.78],[-2.8,1.9],[-2.76,1.78]],2.1,DARK).block(0,1.86,-2.78,1.9,.05,.04,RED,{g:BRAKE}).block(0,1.14,1.2,.5,.03,.9,0x1a3458,{rx:.16}).slab([[.86,1.0],[.6,1.46],[.56,1.45],[.74,1.0]],1.1,0x1a3458,{b:.01}).block(0,1.46,.58,1.1,.03,.03,GOLD,{g:NEON});seat(p);helm(p);for(let i=0;i<3;i++)p.slab([[1.5+i*.24,1.06-i*.03],[1.4+i*.24,1.12-i*.03],[1.5+i*.24,1.12-i*.03],[1.6+i*.24,1.05-i*.03]],.9-i*.2,GOLD,{b:0,g:NEON});return p;},
  // 하이퍼 거북선: 가시 돋친 등딱지와 용머리, 노 대신 추진기
  c=>{const p=new Kit();hull(p,{wide:[[-2.9,1],[-1.6,1.24],[.4,1.26],[1.9,.94],[2.8,.4]],rim:[[-2.9,.98],[0,.88],[1.6,.98],[2.8,1.16]],deck:[[-2.9,.55],[2.8,.7]]},WOOD,PLANK,GOLD);
    // 등딱지: 사람이 앉는 가운데는 비운다
    for(const [f0,f1]of[[-2.75,-1.02],[.86,2.5]])for(let i=0;i<5;i++)for(const s of[-1,1])for(let j=0;j<3;j++){const f=f0+(f1-f0)*(i+.5)/5,w=curve([[-2.9,.96],[-1,1.2],[1,1.18],[2.6,.5]],f),a=(j+.5)/3*PI/2,y=1+Math.sin(a)*.62,x=Math.cos(a)*w*s,d=(f1-f0)/5*.94;p.block(x,y,f,w*.56,.1,d,(i+j)%2?c:0x23a58a,{rz:-s*(PI/2-a)*.86,power:7});if((i+j)%2===0)p.geo(new T.ConeGeometry(.055,.26,5),GOLD,{x:x*1.07,y:y+.13,z:-f,rz:-s*(PI/2-a)*.8});}
    for(const s of[-1,1]){for(let i=0;i<5;i++){const f=-1.9+i*.72;p.tube(s*1.24,.74,-f,.13,.08,DARK,{rz:PI/2,sides:12}).tube(s*1.29,.74,-f,.085,.04,0xff5a2a,{rz:PI/2,sides:12,g:HOT});}p.slab([[-1,.95],[-1,1.12],[.84,1.12],[.84,.95]],.07,c,{x:s*1.2}).box(s*1.2,1.15,.08,.09,.04,1.9,CYAN,{g:NEON}).block(s*.6,.7,-2.98,.4,.3,.12,0xff8a2a,{g:HOT}).block(s*.9,1.1,-2.9,.3,.06,.04,RED,{g:BRAKE});}
    seat(p);helm(p,WOOD);p.tube(0,1.95,2.2,.04,1.6,WOOD,{sides:8}).block(0,2.3,-2.5,.03,.62,.7,0xd8342e).block(.02,2.3,-2.5,.03,.3,.3,GOLD,{g:NEON});
    // 용머리
    p.loft([[2.3,1.2,.3,.28],[2.7,1.5,.3,.27],[3,1.86,.28,.26],[3.3,2.02,.26,.3],[3.75,1.96,.2,.24],[4.05,1.88,.13,.16]],(j,i)=>i<8?c:0xf2e2a8,{sides:14,square:.8}).block(0,1.66,3.62,.34,.09,.6,0xf2e2a8).block(0,1.76,3.6,.26,.1,.5,0xff5a2a,{g:HOT});
    for(const s of[-1,1]){p.block(s*.2,2.2,3.4,.14,.13,.2,DARK).block(s*.25,2.21,3.46,.08,.08,.1,CYAN,{g:NEON}).tube(s*.16,2.5,-3.02,.05,.6,GOLD,{rx:.6,rz:-s*.3,top:.02,sides:7}).tube(s*.24,1.9,-3.95,.018,.8,GOLD,{rx:-.9,rz:-s*.8,sides:5}).block(s*.3,1.98,3,.06,.5,.36,0xd8342e,{ry:s*.4});}return p;},
];
// 잠수정은 배가 둥근 몸에 유리 지붕을 얹었다. 유리는 빛 효과가 그린다.
const shell=(p,rings,c,belly=WHITE)=>{const at=rings.filter(r=>r[0]<-.75),front=rings.filter(r=>r[0]>.95),mid=rings.filter(r=>r[0]>=-.75&&r[0]<=.95),paint=(j,i)=>i<8?c:belly;p.loft(at,paint,{sides:16,square:.9}).loft(front,paint,{sides:16,square:.9});
  // 앉는 자리는 아래쪽 절반만 남긴 조각배 모양이다
  const all=[at.at(-1),...mid,front[0]];for(let i=0;i+1<all.length;i++){const a=all[i],b=all[i+1];for(const s of[-1,1])for(let j=0;j<6;j++){const q=k=>-PI/2+k/6*(PI/2+.12),pt=(r,k)=>[s*Math.cos(q(k))*r[3],r[1]+Math.sin(q(k))*r[2],-r[0]],v=[pt(a,j),pt(b,j),pt(b,j+1),pt(a,j+1)],g=new T.BufferGeometry(),n=[],o=[];for(const t of s>0?[0,1,2,0,2,3,0,2,1,0,3,2]:[0,2,1,0,3,2,0,1,2,0,2,3]){o.push(...v[t]);const k=j+(t>1?1:0);n.push(s*Math.cos(q(k)),Math.sin(q(k)),0);}g.setAttribute('position',new T.Float32BufferAttribute(o,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));p.geo(g,j<3?belly:c);}}
  for(const s of[-1,1])p.box(s*(mid[0]?.[3]??.8)*.99,(mid[0]?.[1]??.8)+.12,-.1,.07,.07,1.76,DARK);return p;};
const cabin=p=>p.slab([[-.6,.3],[-.72,1.12],[-.6,1.14],[-.44,.5],[.05,.46],[.06,.3]],.5,COAL).block(0,.84,.66,.9,.14,.2,DARK).block(0,.94,.58,.62,.05,.03,CYAN,{g:NEON,rx:-.5}).block(0,.88,.42,.05,.05,.26,STEEL).block(0,.9,.3,.4,.05,.05,PALE);
const fans=(p,l,c)=>{for(const [x,y,f,r]of l)ring(p,x,y,f,r,.05,c),p.tube(x,y,-f-.14,.07,.34,DARK,{rx:PI/2,sides:10});};
export const PROPS={boat:[[[0,.08,-2.2,.26]],[[-.44,.1,-2.75,.24],[.44,.1,-2.75,.24]],[[-.94,.14,-3.05,.26],[.94,.14,-3.05,.26]],[[-.6,.14,-3.1,.28],[.6,.14,-3.1,.28]]],
  sub:[[[0,.85,-1.95,.42]],[[-.62,.8,-2.05,.34],[.62,.8,-2.05,.34]],[[-.95,.8,-2.0,.38],[.95,.8,-2.0,.38]],[[-.7,.75,-1.9,.3],[.7,.75,-1.9,.3]]]};
const SUB=[
  c=>{const p=new Kit();shell(p,[[-1.85,.86,.16,.16],[-1.5,.85,.52,.52],[-.9,.85,.82,.84],[-.3,.85,.86,.92],[.5,.85,.85,.9],[1.1,.85,.74,.76],[1.6,.84,.42,.44],[1.76,.84,.2,.2]],c);cabin(p);fans(p,PROPS.sub[0],c);
    for(const s of[-1,1]){ring(p,s*.9,.86,-.2,.24,.06,WHITE,{ry:PI/2});p.tube(s*.9,.86,.2,.2,.05,CYAN,{rz:PI/2,sides:16,g:NEON}).slab([[-1.2,.85],[-1.7,1.5],[-1.95,1.5],[-1.75,.85]],.07,DARK,{x:s*.34}).tube(s*.46,.66,-1.56,.15,.2,DARK,{rx:PI/2,sides:12}).tube(s*.46,.66,-1.68,.11,.04,WHITE,{rx:PI/2,sides:12,g:NEON});}p.tube(0,2.06,.95,.045,.9,STEEL,{sides:8}).block(0,2.5,-.86,.12,.12,.26,STEEL).block(0,2.5,-.71,.08,.08,.03,CYAN,{g:NEON});return p;},
  c=>{const p=new Kit();shell(p,[[-2.1,.82,.1,.2],[-1.6,.83,.4,.56],[-.9,.83,.66,.84],[-.3,.83,.72,.92],[.5,.82,.7,.9],[1.1,.8,.58,.8],[1.9,.74,.3,.5],[2.35,.7,.06,.14]],c,0xe8fbff);cabin(p);fans(p,PROPS.sub[1],STEEL);
    for(const s of[-1,1]){p.slab([[.5,.74],[.1,.72],[-.7,.72],[-.5,.78]],.9,DARK,{x:s*1.25,rz:s*.16}).box(s*1.53,.8,-.08,.06,.06,.84,CYAN,{g:NEON}).box(s*.62,.72,-1.75,.28,.05,.06,WHITE,{g:NEON,ry:-s*.6});}p.slab([[-1,1.4],[-1.5,2.05],[-1.9,2.1],[-1.8,1.1]],.09,c).block(0,2.06,-1.72,.1,.05,.3,PINK,{g:NEON});return p;},
  c=>{const p=new Kit();shell(p,[[-2.2,.8,.3,.34],[-1.6,.82,.56,.6],[-.9,.84,.72,.8],[-.3,.84,.76,.86],[.5,.84,.74,.84],[1.1,.84,.7,.76],[1.9,.82,.5,.56],[2.5,.8,.3,.34]],c,DARK);cabin(p);fans(p,PROPS.sub[2],GOLD);
    for(const s of[-1,1]){p.loft([[-1.9,.8,.34,.34],[-.6,.8,.3,.3],[.4,.8,.2,.2],[.9,.8,.05,.05]],c,{x:s*.95,sides:12,square:.9}).box(s*1.26,.84,.6,.05,.06,1.4,GOLD,{g:NEON}).tube(s*.3,.66,-2.45,.1,.5,STEEL,{rx:PI/2,sides:10}).tube(s*.3,.66,-2.72,.07,.03,0xff8a2a,{rx:PI/2,sides:10,g:HOT});}p.block(0,1.02,2.3,.5,.07,.1,WHITE,{g:NEON}).slab([[-1,1.4],[-1.7,2.2],[-2.2,2.2],[-1.9,1.1]],.1,DARK).block(0,2.1,-2.0,.12,.06,.34,RED,{g:BRAKE});return p;},
  // 하이퍼 고래: 커다란 꼬리와 가슴지느러미, 벌린 입
  c=>{const p=new Kit();shell(p,[[-3.2,1.06,.12,.14],[-2.4,1,.34,.34],[-1.5,.92,.66,.7],[-.9,.88,.84,.94],[-.3,.86,.9,1.04],[.5,.86,.9,1.06],[1.1,.86,.86,1.02],[1.9,.86,.72,.88],[2.5,.84,.4,.56],[2.7,.83,.16,.26]],c,0xe8f0ff);cabin(p);fans(p,PROPS.sub[3],STEEL);
    for(const s of[-1,1]){p.slab([[-3.0,1.02],[-3.5,1.08],[-4,1.16],[-3.66,1.1]],1.3,c,{x:s*.6,rz:s*.24}).slab([[.9,.5],[.3,.46],[-.5,.44],[.2,.5]],1.2,c,{x:s*1.5,rz:-s*.34}).box(s*1.94,.26,.06,.5,.04,.05,CYAN,{g:NEON,rz:-s*.34});p.tube(s*.88,1.02,-1.7,.13,.05,DARK,{rz:PI/2,ry:-s*.3,sides:14}).tube(s*.915,1.03,-1.71,.07,.05,CYAN,{rz:PI/2,ry:-s*.3,sides:12,g:NEON});for(let i=0;i<7;i++)p.box(s*(1.02-Math.abs(i-2)*.03),.62-i*.03,-.9+i*.24,.05,.03,.18,CYAN,{g:NEON});for(let i=0;i<4;i++)p.box(s*.3,.4-i*.07,-2.3+i*.1,.5,.02,.4,0x9ab0d8);}
    p.slab([[-1.1,1.6],[-1.6,2.16],[-2,2.1],[-1.9,1.4]],.1,c).tube(0,1.7,1.5,.09,.1,DARK,{sides:12});return p;},
];
export const boatOf=i=>BOAT[i](WATER_COLORS.boat[i]).build();
export const subOf=i=>SUB[i](WATER_COLORS.sub[i]).build();
// 물을 미는 날개 세 장
export function propShape(){const p=new Kit();p.tube(0,0,0,.18,.3,DARK,{rx:PI/2,sides:10});for(let i=0;i<3;i++){const a=i/3*PI*2;p.box(Math.cos(a)*.58,Math.sin(a)*.58,0,.84,.34,.05,GOLD,{rz:a,rx:0});}return p.tube(0,0,-.17,.1,.05,CYAN,{rx:PI/2,sides:10,g:NEON}).build();}
const pair=(c,a,b)=>[-1,1].map(s=>[c,[a[0]*s,a[1],a[2]],[b[0]*s,b[1],b[2]]]),wake=(w,f)=>[...pair(0xdff6ff,[w,.4,f],[w*.62,.38,f]),[0xbfeaff,[-w*.34,.37,f],[w*.34,.37,f]]],trail=(c,w,y,f)=>[...pair(c,[w,y,f],[w*.55,y,f]),[0xbfeaff,[0,y-.12,f],[0,y+.12,f]]];
// 빛: 불꽃 색과 자리, 전조등, 뒤에 남는 물살
export const WATER_LIGHTS={
  boat:[{fire:0xffb04a,at:[],head:[[0,1.1,2.3]],strands:wake(1,-2.3)},{fire:0x4fd8ff,at:[[-.44,.72,-2.66,.16],[.44,.72,-2.66,.16]],head:[[-.22,1,2.8],[.22,1,2.8]],strands:wake(1.05,-2.6)},{fire:0xff7a2a,at:[[-.94,.58,-3,.16],[.94,.58,-3,.16]],head:[[-.94,.74,3.2],[.94,.74,3.2]],strands:wake(1.3,-3)},{fire:0xff6a2a,at:[[-.6,.7,-3.05,.2],[.6,.7,-3.05,.2],[0,1.76,3.9,-.16]],head:[[0,2,4]],strands:wake(1.3,-3)}],
  sub:[{fire:0x7fe4ff,at:[],head:[[-.46,.66,1.7],[.46,.66,1.7]],strands:trail(CYAN,.4,.85,-2)},{fire:0x7fe4ff,at:[[-.62,.8,-2.1,.16],[.62,.8,-2.1,.16]],head:[[-.6,.72,1.8],[.6,.72,1.8]],strands:trail(PINK,.7,.8,-2.1)},{fire:0xffb04a,at:[[-.95,.8,-2.05,.2],[.95,.8,-2.05,.2]],head:[[0,1.02,2.4]],strands:trail(GOLD,1,.8,-2.1)},{fire:0xb0a0ff,at:[[-.7,.75,-1.95,.16],[.7,.75,-1.95,.16]],head:[[-.7,1,2],[.7,1,2]],strands:trail(0x8a9cff,1.2,1.1,-3.8)}]};
// 잠수정 유리의 오른쪽 가장자리 (x,y,f)
export const BUBBLE=[[.62,.98,1],[.5,1.5,.66],[.42,1.86,.05],[.46,1.72,-.5],[.62,1.08,-.84]];
