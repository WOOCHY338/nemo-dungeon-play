// rides.js — 플레이어가 타는 네온 오토바이와 하늘을 나는 차. 보이는 것만 맡고, 움직임과 충돌은 규칙이 정한다.
// 앞은 -Z다. 도형을 적을 때는 (오른쪽 x, 높이 y, 앞으로 f)로 적고 z=-f로 바꾼다. turn이 +면 왼쪽(heading이 커지는 쪽)으로 돈다.
import * as T from '../lib/three.module.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { appearance } from '../shared/appearance.js';
import { Parts,METAL } from './cyber.js';
import { OUTFIT_SHADE } from './player-style.js';
import { reducedMotion } from './effects.js';
import { softBox } from './toon-shape.js';
import { bikeOf,carOf,wheelOf,LIGHTS } from './ride-models.js';
import { boatOf,subOf,propShape,PROPS,WATER_LIGHTS,BUBBLE } from './water-models.js';

const SHADE={base:.82,y:.18,z:.06}; // cyber.js가 굽는 면 음영과 같은 값
const {green:CYAN,copper:PINK,amber:YELLOW}=METAL,DARK=0x191c2c,COAL=0x0e101b,STEEL=0x4a5474,PALE=0xa9bbdc,RED=0xff2038,WHITE=0xf2fbff,SHELL=0x272d48;
export const NEON=1,BRAKE=2,HOT=3; // 꼭짓점의 빛 종류: 늘 켜짐, 브레이크등, 부스트 때 밝아짐
export const WHEEL=.46,AXLE=.9;
const SCAN=.42,FADE=.36,LIFE=.6,POINTS=40;
// 표에서 앞뒤 자리 f의 값을 부드럽게 읽는다. table은 [[f,값],…]이고 f가 커진다.
export const curve=(table,f)=>{const n=table.length;if(f<=table[0][0])return table[0][1];if(f>=table[n-1][0])return table[n-1][1];let i=0;while(table[i+1][0]<f)i++;
  const at=k=>table[Math.max(0,Math.min(n-1,k))],[x0,y0]=at(i),[x1,y1]=at(i+1),rise=k=>(at(k+1)[1]-at(k)[1])/(at(k+1)[0]-at(k)[0]),slope=k=>{if(k<=0)return rise(0);if(k>=n-1)return rise(n-2);const l=rise(k-1),r=rise(k);return l*r<=0?0:2*l*r/(l+r);},h=x1-x0,t=(f-x0)/h,t2=t*t,t3=t2*t;
  return y0*(2*t3-3*t2+1)+slope(i)*h*(t3-2*t2+t)+y1*(3*t2-2*t3)+slope(i+1)*h*(t3-t2);};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=(dt,k)=>1-Math.exp(-dt*k);

// ---------- 도형 ----------
export class Kit extends Parts{
  constructor(){super();this.g=[];}
  geo(g,color,o={}){super.geo(g,color,o);while(this.g.length<this.p.length/3)this.g.push(o.g??0);return this;}
  // 가운데 (x,y,f)에 놓는 덩이. 얇은 것 말고는 모서리를 둥글린다.
  block(x,y,f,w,h,d,color,o={}){return this.geo(Math.min(w,h,d)<.07?new T.BoxGeometry(w,h,d):softBox(w,h,d,o.power??6,3),color,{x,y,z:-f,...o});}
  // 옆모습 [[f,y],…]을 좌우로 w만큼 밀어낸 판. 둘레를 부드러운 곡선으로 잇고 모서리를 b만큼 둥글린다(hard면 각을 살린다). slim이면 위로 갈수록 좁아진다.
  slab(points,w,color,{x=0,b=.025,slim=0,hard=false,...o}={}){
    const s=new T.Shape(),n=points.length;if(hard||n<5)points.forEach(([f,y],i)=>i?s.lineTo(f,y):s.moveTo(f,y));else{const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2],soft=(p,q)=>[p[0]*.72+q[0]*.28,p[1]*.72+q[1]*.28];points.forEach((q,i)=>{const p=points[(i+n-1)%n],e=points[(i+1)%n],a=soft(q,p),c=soft(q,e);i?s.lineTo(...a):s.moveTo(...a);s.quadraticCurveTo(...q,...c);});s.closePath();}
    const g=new T.ExtrudeGeometry(s,{depth:Math.max(.001,w-b*2),bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:b>.02?2:1,curveSegments:3});g.translate(0,0,-w/2+b);g.rotateY(Math.PI/2);
    if(slim){const p=g.attributes.position,ys=points.map(q=>q[1]),lo=Math.min(...ys),hi=Math.max(...ys);for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1-slim*(p.getY(i)-lo)/(hi-lo)));g.computeVertexNormals();}
    return this.geo(g,color,{x,...o});
  }
  // 앞뒤로 이어지는 둥근 몸통. rings는 [f, 가운데 높이, 반 높이, 반 너비]. color는 색이거나 (고리, 칸)=>색이고 칸은 오른쪽에서 위로 돈다.
  loft(rings,color,{sides=16,square=.5,x=0,...o}={}){
    const at=(r,a)=>{const c=Math.cos(a),s=Math.sin(a);return [x+Math.sign(c)*Math.abs(c)**square*r[3],r[1]+Math.sign(s)*Math.abs(s)**square*r[2],-r[0]];},rows=rings.map(r=>[...Array(sides)].map((_,i)=>new T.Vector3(...at(r,(i+.5)/sides*Math.PI*2)))),normal=(j,i)=>{const p=rows[Math.max(0,j-1)][i],q=rows[Math.min(rows.length-1,j+1)][i],a=rows[j][(i+1)%sides],b=rows[j][(i+sides-1)%sides];return new T.Vector3().subVectors(q,p).cross(new T.Vector3().subVectors(b,a)).normalize();},paint=typeof color==='function'?color:()=>color,groups=new Map(),up=rings.at(-1)[0]>rings[0][0]?1:-1;
    const put=(c,v,m)=>{if(c==null)return;if(!groups.has(c))groups.set(c,{p:[],n:[]});const g=groups.get(c);v.forEach((q,k)=>{g.p.push(q.x,q.y,q.z);g.n.push(m[k].x,m[k].y,m[k].z);});};
    for(let j=0;j+1<rows.length;j++)for(let i=0;i<sides;i++){const e=(i+1)%sides,v=[rows[j][i],rows[j][e],rows[j+1][e],rows[j+1][i]],m=[normal(j,i),normal(j,e),normal(j+1,e),normal(j+1,i)].map(q=>q.multiplyScalar(up)),k=up>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];const out=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).multiplyScalar(up),mid=m[0].clone().add(m[2]);if(mid.dot(new T.Vector3().addVectors(v[0],v[2]).multiplyScalar(.5).sub(new T.Vector3(x,(rings[j][1]+rings[j+1][1])/2,-(rings[j][0]+rings[j+1][0])/2)))<0)m.forEach(q=>q.negate());if(out.dot(m[0])<0)k.reverse();put(paint(j,i),k.map(t=>v[t]),k.map(t=>m[t]));}
    for(const [j,s]of[[0,-up],[rows.length-1,up]]){const m=new T.Vector3(0,0,-s),c=new T.Vector3(x,rings[j][1],-rings[j][0]);for(let i=0;i<sides;i++){const a=rows[j][i],b=rows[j][(i+1)%sides],v=a.clone().sub(c).cross(b.clone().sub(c)).z*m.z>0?[c,a,b]:[c,b,a];put(paint(j?j-1:0,i),v,[m,m,m]);}}
    for(const [c,{p,n}]of groups){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));this.geo(g,c,o);}return this;
  }
  // 앞뒤로 늘어선 단면들을 이어 만든 좌우 대칭 껍질. cols는 [{f, pts:[[x,y],…]}]이고 pts는 옆 아래에서 가운데 위로 간다. color(단, 칸)이 null이면 그 조각을 비운다.
  skin(cols,color,o={}){
    const n=cols[0].pts.length,at=(i,j)=>{const c=cols[i];return new T.Vector3(c.pts[j][0],c.pts[j][1],-c.f);},grid=cols.map((_,i)=>cols[0].pts.map((_,j)=>at(i,j))),groups=new Map();
    const normal=(i,j)=>{const u=new T.Vector3().subVectors(grid[Math.min(cols.length-1,i+1)][j],grid[Math.max(0,i-1)][j]),v=new T.Vector3().subVectors(grid[i][Math.min(n-1,j+1)],grid[i][Math.max(0,j-1)]);if(j===n-1)v.set(-1,0,0);const m=u.cross(v).normalize();return m.x*.4+m.y*.9+.2<0&&m.x<0?m.negate():m;};
    const ns=grid.map((r,i)=>r.map((_,j)=>normal(i,j)));
    for(let i=0;i+1<cols.length;i++)for(let j=0;j+1<n;j++){const c=color(i,j);if(c===null||c===undefined)continue;if(!groups.has(c))groups.set(c,{p:[],n:[]});const g=groups.get(c),v=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
      for(const s of[1,-1])for(const k of s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){const [a,b]=v[k],q=grid[a][b],m=ns[a][b];g.p.push(q.x*s,q.y,q.z);g.n.push(m.x*s,m.y,m.z);}}
    for(const [c,{p,n:m}]of groups){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(m,3));this.geo(g,c,o);}return this;
  }
  // 차체 아랫부분: 문턱, 불룩한 옆면, 어깨, 보닛과 트렁크. 바퀴 자리는 둥글게 파낸다. cut 사이의 윗면은 비운다(창이나 좌석이 앉는다).
  hull({wide,belt,deck,base,axles,R,hub=.34,cut,open=null,lite=false},color){
    const f0=wide[0][0],f1=wide.at(-1)[0],fs=new Set();for(let i=0;i<=(lite?12:30);i++)fs.add(+(f0+(f1-f0)*i/(lite?12:30)).toFixed(3));for(const a of axles)for(let i=0;i<=(lite?6:12);i++)fs.add(+(a+Math.cos(i/(lite?6:12)*Math.PI)*(R+.03)).toFixed(3));
    const cols=[...fs].sort((a,b)=>a-b).filter((f,i,l)=>!i||f-l[i-1]>.012).map(f=>{const w=curve(wide,f),s=curve(belt,f),d=Math.max(s,curve(deck,f)),b=curve(base,f);let arch=0;for(const a of axles){const q=f-a;if(Math.abs(q)<R)arch=hub+Math.sqrt(R*R-q*q);}
      const y=(t,k)=>Math.min(s-.03+k*.004,Math.max(b+(s-b)*t,arch+k*.012));return {f,pts:[[w*.8,Math.max(b,arch)],[w*.985,y(0,0)],[w,y(.35,1)],[w*.988,y(.62,2)],[w*.945,s],[w*.8,s+(d-s)*.66],[w*.42,s+(d-s)*.95],[0,d]]};});
    const row=j=>!(open&&j>=open);this.skin(cols,(i,j)=>{const f=(cols[i].f+cols[i+1].f)/2;return cut&&f>cut[0]&&f<cut[1]&&j>=5?null:!row(j)?null:color;});
    for(const [i,z]of[[0,1],[cols.length-1,-1]]){const c=cols[i].pts,g=new T.BufferGeometry(),p=[],n=[],k=z>0?1:-1;for(let j=0;j+1<c.length;j++)for(const s of[1,-1]){const q=[[c[j][0]*s,c[j][1]],[c[j+1][0]*s,c[j+1][1]],[0,c[j+1][1]],[0,c[j][1]]];for(const t of s*k>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){p.push(q[t][0],q[t][1],-cols[i].f);n.push(0,0,z);}}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));this.geo(g,color);}
    return this;
  }
  // 옆을 보고 선 바퀴: 둥근 타이어와 오목한 휠, 빛나는 테
  tire(x,y,f,r,w,neon,rim=STEEL){
    const lathe=(pts,color,o={})=>{const g=new T.LatheGeometry(pts.map(q=>new T.Vector2(...q)),20);g.rotateZ(-Math.PI/2);this.geo(g,color,{x,y,z:-f,...o});};
    lathe([[r*.7,-w/2],[r*.9,-w/2],[r,-w*.3],[r,w*.3],[r*.9,w/2],[r*.7,w/2]],COAL);lathe([[0,w*.34],[r*.3,w*.36],[r*.66,w*.2],[r*.72,w*.5]].reverse().map(q=>q),rim);lathe([[r*.72,-w*.5],[r*.66,-w*.2],[r*.3,-w*.36],[0,-w*.34]].reverse().map(q=>q),rim);
    for(const s of[-1,1]){const g=new T.TorusGeometry(r*.76,r*.045,4,20);g.rotateY(Math.PI/2);this.geo(g,neon,{x:x+s*w*.5,y,z:-f,g:NEON});}return this;
  }
  pair(make){for(const s of[-1,1])make(s);return this;}
  build(){const g=super.build();g.setAttribute('aGlow',new T.Float32BufferAttribute(this.g,1));return g;}
}
// 오토바이 바퀴. x축을 보고 돈다. 살 다섯과 분홍 조각 하나가 있어서 도는 것이 보인다.
export function wheelShape(){
  const p=new Kit().tire(0,0,0,WHEEL,.2,CYAN,DARK);for(let i=0;i<5;i++){const a=i/5*Math.PI*2;for(const s of[-1,1])p.block(s*.075,Math.sin(a)*WHEEL*.4,Math.cos(a)*WHEEL*.4,.03,.075,WHEEL*.62,i?PALE:PINK,{rx:a,g:i?0:NEON});}
  return p.build();
}
// shell: 차체 색. 거리의 오토바이는 흰 차체에 색을 곱한다.
export function bikeShape(shell=0xffe21f){
  const p=new Kit(),SHELL=shell,LINE=shell===0xffe21f?PINK:YELLOW;
  // 배터리 몸통과 아래 골조
  p.slab([[-.42,.3],[-.5,.62],[-.2,.8],[.35,.86],[.5,.6],[.36,.3],[.2,.22],[-.3,.22]],.3,DARK);
  p.slab([[-.3,.34],[-.36,.56],[-.1,.7],[.24,.74],[.34,.56],[.24,.34]],.42,STEEL,{b:.05});
  p.pair(s=>{for(let i=0;i<4;i++)p.block(s*.215,.42+i*.075,-.02+i*.02,.02,.035,.36-i*.03,i===3?YELLOW:CYAN,{g:NEON});p.block(s*.2,.27,-.02,.1,.07,.62,COAL).block(s*.255,.27,-.02,.015,.03,.56,PINK,{g:NEON});});
  // 연료통 자리의 각진 등판과 의자
  p.slab([[-.16,.8],[-.06,.98],[.26,1.06],[.62,1.02],[.78,.92],[.42,.8]],.38,SHELL,{slim:.35,b:.07}).slab([[-.02,1],[.24,1.085],[.56,1.055],[.24,1.0]],.1,LINE,{b:.01});
  // 앞바퀴를 감싸는 큰 덮개와 무릎 앞의 옆 덮개
  p.loft([[1.36,.9,.03,.05],[1.22,.95,.09,.13],[1.0,1.0,.12,.17],[.74,1.04,.12,.18],[.5,1.02,.08,.15]],(j,i)=>i>2&&i<5?LINE:SHELL,{sides:10,square:.7}).pair(s=>p.slab([[.34,.34],[.2,.62],[.46,.92],[.8,.94],[.72,.62],[.5,.36]],.05,SHELL,{x:s*.25,b:.02}).slab([[.42,.52],[.52,.8],[.64,.82],[.56,.52]],.02,LINE,{x:s*.279,b:0}));
  p.slab([[-.78,.86],[-.72,.92],[-.2,.87],[-.1,.8],[-.62,.79]],.28,COAL).block(0,.915,-.5,.2,.02,.05,PINK,{g:NEON}).block(0,.905,-.38,.2,.02,.03,PINK,{g:NEON});
  // 앞 덮개: 앞바퀴 위로 뻗은 부리와 세로로 갈라진 등
  p.slab([[.5,.96],[.6,1.1],[.94,1.08],[1.34,.96],[1.3,.93],[.9,.95]],.24,STEEL,{slim:.3}).slab([[.56,1.085],[.52,1.28],[.58,1.28],[.86,1.09]],.2,0x2b5c78,{b:.01,slim:.25}).block(0,1.27,.55,.15,.025,.03,CYAN,{g:NEON});
  p.pair(s=>{p.slab([[.5,.9],[.62,1.06],[1.02,1.02],[1.36,.9],[1.18,.86],[.86,.9]],.07,SHELL,{x:s*.16}).slab([[.7,1.0],[1.0,.985],[1.3,.905],[1.0,.95]],.02,PINK,{x:s*.2,b:0,g:NEON}).block(s*.07,.93,1.315,.05,.075,.04,WHITE,{g:NEON}).block(s*.13,.95,1.28,.03,.12,.04,CYAN,{g:NEON});
    // 앞 포크와 뒤 팔: 바퀴 가운데를 옆에서 잡는다
    p.slab([[.46,.86],[.62,.9],[AXLE+.07,.5],[AXLE+.03,.4],[AXLE-.09,.42]],.055,STEEL,{x:s*.175}).slab([[.58,.82],[.64,.83],[AXLE,.52],[AXLE-.05,.5]],.02,CYAN,{x:s*.21,b:0,g:NEON});
    p.slab([[-.24,.36],[-.24,.52],[-AXLE-.03,.54],[-AXLE-.09,.46],[-AXLE,.39]],.055,STEEL,{x:s*.175}).slab([[-.34,.44],[-.34,.47],[-AXLE+.02,.49],[-AXLE+.02,.46]],.02,PINK,{x:s*.21,b:0,g:NEON});
    for(const f of[AXLE,-AXLE])p.tube(s*.17,WHEEL,-f,.17,.05,DARK,{rz:Math.PI/2,sides:8}).tube(s*.2,WHEEL,-f,.075,.03,f>0?CYAN:PINK,{rz:Math.PI/2,sides:6,g:NEON});
    // 꼬리: 위로 치켜든 날개 둘과 붉은 등
    p.slab([[-.55,.84],[-.62,.94],[-1.3,1.16],[-1.34,1.1],[-1.12,.94],[-.8,.82]],.06,SHELL,{x:s*.13}).slab([[-.72,.945],[-1.26,1.12],[-1.24,1.085],[-.74,.92]],.02,PINK,{x:s*.17,b:0,g:NEON}).block(s*.13,1.125,-1.335,.07,.085,.03,RED,{g:BRAKE});
    // 손잡이와 발판, 배기구
    p.block(s*.2,1.03,.47,.26,.045,.05,DARK).block(s*.385,1.035,.42,.15,.055,.06,COAL,{ry:s*.3}).block(s*.465,1.04,.395,.02,.07,.075,YELLOW,{g:NEON}).block(s*.27,.33,-.28,.2,.035,.09,PALE);
    p.tube(s*.12,.7,.92,.055,.3,COAL,{rx:Math.PI/2-.12,sides:6}).tube(s*.12,.715,1.075,.042,.02,YELLOW,{rx:Math.PI/2-.12,sides:6,g:HOT});});
  p.slab([[-.6,.8],[-1.22,.99],[-1.2,1.04],[-.62,.9]],.2,DARK).block(0,1.005,-1.22,.16,.05,.03,RED,{g:BRAKE});
  // 브레이크 디스크와 집게, 거울, 배기관, 냉각판, 번호판
  p.pair(s=>{for(const f of[AXLE,-AXLE]){p.tube(s*.12,WHEEL,-f,.2,.012,PALE,{rz:Math.PI/2,sides:18}).block(s*.125,WHEEL+(f>0?.1:.05),f-(f>0?.16:-.17),.05,.12,.07,f>0?0xd8433a:0x3b4058);}
    p.tube(s*.33,1.12,-.42,.012,.2,COAL,{rz:-s*.6,sides:6}).block(s*.42,1.22,.4,.17,.09,.035,COAL,{power:4}).box(s*.42,1.22,-.378,.14,.07,.006,PALE);p.box(s*.13,.64,-.52,.02,.3,.03,PALE,{rx:.25});});
  p.tube(.2,.4,.5,.06,.95,PALE,{rx:Math.PI/2-.1,sides:12}).tube(.2,.447,1.0,.05,.06,COAL,{rx:Math.PI/2-.1,sides:12}).tube(.2,.36,.02,.035,.4,0x8a92a8,{rx:Math.PI/2+.35,sides:10});for(let i=0;i<6;i++)p.box(0,.5+i*.05,-.5,.26,.012,.05,PALE);
  p.box(0,.86,1.3,.2,.13,.012,0xf2f3ee,{rx:-.3}).box(0,.862,1.309,.13,.04,.006,0x1b2440,{rx:-.3});
  // 뒷바퀴 덮개
  p.slab([[-.66,.9],[-.98,.985],[-1.22,.88],[-1.2,.84],[-.98,.94],[-.66,.86]],.26,STEEL,{b:.012});
  return p.build();
}
// 앞뒤 옆의 호버 추진기. y가 위. 네 개를 한 번에 그린다.
export function podShape(){
  const p=new Kit();p.tube(0,.02,0,.27,.2,DARK,{sides:10,top:.24}).tube(0,-.09,0,.275,.035,CYAN,{sides:10,g:NEON}).tube(0,.125,0,.2,.03,COAL,{sides:10}).tube(0,.15,0,.06,.05,PALE,{sides:6});
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2;p.box(Math.cos(a)*.11,.145,Math.sin(a)*.11,.15,.012,.04,i?STEEL:PINK,{ry:-a});}
  p.tube(0,-.115,0,.2,.02,0xbdf6ff,{sides:10,g:HOT});for(let i=0;i<5;i++){const a=(i+.5)/5*Math.PI*2;p.box(Math.cos(a)*.262,.02,Math.sin(a)*.262,.02,.1,.05,i%2?YELLOW:STEEL,{ry:-a});}return p.build();
}
export const PODS=[[-.69,.42,1.24],[.69,.42,1.24],[-.69,.42,-1.24],[.69,.42,-1.24]];
// 하늘 차: 지붕 없는 2인승 스포츠카. 가운데는 사람이 앉게 비우고, 바퀴 자리에는 추진기가 앉는다.
// look은 다른 등급의 차체 표(o)와 색(shell), 스포츠만의 장식 대신 붙일 부분(more)이다(ride-models.js).
export function carShape(look=null){
  const p=new Kit(),SHELL=look?.shell??0xffd21f,STEEL=0xf2f0ff,GAP=0x090a10;
  const o=look?.o??{wide:[[-1.95,.62],[-1.75,.8],[-1.24,.94],[-.5,.84],[.4,.83],[1.24,.92],[1.7,.8],[2.05,.56]],belt:[[-1.95,.8],[-1.75,.9],[-1.2,.94],[-.6,.86],[.5,.8],[1.24,.8],[1.7,.64],[2.05,.46]],deck:[[-1.95,.86],[-1.7,1.0],[-1.0,1.06],[.7,.95],[1.24,.86],[1.7,.68],[2.05,.48]],base:[[-1.95,.4],[-1.7,.25],[1.7,.23],[2.05,.3]]},W=f=>curve(o.wide,f),S=f=>curve(o.belt,f),D=f=>curve(o.deck,f);
  p.hull({...o,axles:[1.24,-1.24],R:.4,hub:.42,cut:[-.78,.62]},SHELL);
  // 바닥, 좌석 둘레의 어두운 안쪽, 앞 유리 밑
  p.block(0,.33,0,1.28,.12,3.3,COAL).block(0,.26,0,.5,.03,2.6,CYAN,{g:NEON}).slab([[.56,.44],[.6,.93],[.74,.95],[.8,.44]],1.3,GAP,{b:.02}).slab([[-.72,.44],[-.76,1.0],[-.94,1.05],[-.98,.44]],1.3,GAP,{b:.02});
  p.pair(s=>{for(let i=0;i<8;i++){const f=-.74+i*.19;p.box(s*(W(f)*.8),S(f)+.03,-f,.05,.03,.2,GAP);}p.box(s*.62,.62,0,.03,.36,1.3,COAL);});
  // 보닛의 줄 두 개와 공기 구멍, 뒤의 엔진 덮개
  if(look)look.more(p,SHELL,{W,S,D});else for(const x of[-.13,.13])for(let i=0;i<8;i++){const a=.84+i*.14,b=a+.145,y=f=>D(f)+.004;p.box(x,(y(a)+y(b))/2,-(a+b)/2,.12,.008,b-a+.01,0x1a1c26,{rx:Math.atan2(y(b)-y(a),b-a)});}
  p.pair(s=>p.slab([[.92,.89],[1.2,.845],[1.24,.86],[.96,.91]],.2,GAP,{x:s*.36,b:.01}));for(let i=0;i<4;i++)p.box(0,1.055-i*.012,1.02+i*.14,.7,.02,.07,GAP,{rx:-.3}).block(0,1.05-i*.012,-1.09-i*.14,.62,.012,.02,i===1?YELLOW:CYAN,{g:HOT});
  p.pair(s=>{
    // 문 틈, 손잡이, 거울, 옆의 빛줄, 공기 구멍
    for(const [f,y0,y1]of[[.56,.32,.79],[-.62,.34,.86]])p.box(s*(W(f)*.985+.003),(y0+y1)/2,-f,.012,y1-y0,.014,GAP);for(let i=0;i<8;i++){const f=-.55+i*.15;p.box(s*(W(f)+.004),.32,-f,.016,.03,.155,s<0?PINK:CYAN,{g:NEON});}
    p.block(s*(W(-.4)+.012),.72,-.4,.03,.035,.17,PALE).slab([[-.5,.42],[-.56,.6],[-.8,.7],[-.76,.44]],.03,GAP,{x:s*.86,b:.01});
    p.block(s*.98,.98,.5,.2,.12,.1,SHELL,{power:4}).box(s*.98,.98,.445,.16,.085,.012,PALE).box(s*.88,.9,-.5,.06,.12,.05,COAL);
    // 앞의 공기 구멍과 날
    if(!look)p.block(s*.3,.36,2.0,.3,.09,.12,GAP).slab([[1.55,.25],[1.6,.29],[2.12,.27],[2.1,.24]],.6,0x1a1c26,{x:s*.3,b:.008});
    // 갈라진 두 갈래 코와 전조등
    if(!look){p.block(s*.4,.445,2.0,.28,.07,.12,DARK).block(s*.4,.455,2.062,.24,.03,.02,WHITE,{g:NEON});for(let i=0;i<4;i++){const f=1.96-i*.07;p.box(s*(W(f)*.99+.004),.47+i*.012,-f,.03,.055-i*.009,.075,i>1?YELLOW:WHITE,{g:NEON,ry:s*.55});}}
    // 추진기를 잡는 팔과 흙받이
    for(const f of[1.24,-1.24]){p.block(s*.43,.44,f,.3,.09,.2,PALE);for(let i=0;i<9;i++){const a=Math.PI*(.06+.88*(i+.5)/9),q=f+Math.cos(a)*.42;p.box(s*(W(q)+.004),.42+Math.sin(a)*.42,-q,.045,.03,.155,GAP,{rx:Math.atan2(Math.cos(a),-Math.sin(a))});}}
    // 꼬리 날개, 붉은 등, 뒤 분사구
    if(!look)p.slab([[-1.2,.8],[-1.42,1.2],[-1.9,1.36],[-1.84,1.2],[-1.7,.8]],.05,STEEL,{x:s*.42,rz:-s*.12}).block(s*.545,1.33,-1.8,.08,.05,.2,PINK,{g:NEON}).slab([[-1.5,1.0],[-1.56,1.1],[-1.86,1.2],[-1.83,1.1]],.062,DARK,{x:s*.42,b:0,rz:-s*.12}).slab([[-1.46,.9],[-1.48,.94],[-1.79,1.03],[-1.78,.98]],.064,CYAN,{x:s*.42,b:0,rz:-s*.12,g:NEON}).block(s*.36,.74,-1.95,.44,.05,.05,RED,{g:BRAKE}).block(s*(W(-1.88)+.002),.74,-1.86,.03,.05,.14,RED,{g:BRAKE});
    if(!look?.o||look.shell===0x3fa9d8)p.tube(s*.2,.52,1.9,.12,.2,COAL,{rx:Math.PI/2,sides:12}).tube(s*.2,.52,2.005,.09,.02,YELLOW,{rx:Math.PI/2,sides:8,g:HOT});
    // 유리 덮개의 뼈대
    const bar=(a,b,w=.035)=>{const d=new T.Vector3().subVectors(b,a),l=d.length(),g=new T.BoxGeometry(w,l,w);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));p.geo(g,DARK,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2});},v=(x,y,f)=>new T.Vector3(s*x,y,-f);
    bar(v(...DOME[0]),v(...DOME[1]));bar(v(...DOME[1]),v(...DOME[2]));bar(v(...DOME[2]),v(...DOME[3]));p.block(s*.2,DOME[1][1],DOME[1][2],.42,.035,.05,DARK).block(s*.2,DOME[2][1],DOME[2][2],.42,.035,.05,DARK);});
  // 의자와 운전대, 계기판
  p.slab([[-.5,.4],[-.62,1.12],[-.5,1.14],[-.36,.5],[.1,.48],[.12,.4]],.42,COAL).block(0,1.0,-.62,.3,.03,.02,PINK,{g:NEON}).block(0,.8,.6,.8,.1,.16,DARK).block(0,.86,.53,.5,.05,.02,CYAN,{g:NEON,rx:-.4}).block(0,.84,.42,.05,.05,.26,STEEL).block(0,.87,.3,.4,.045,.05,PALE).pair(s=>p.block(s*.2,.92,.3,.05,.13,.06,COAL));
  return p.build();
}
const DOME=[[.44,.9,.8],[.33,1.56,.2],[.33,1.58,-.48],[.42,1.0,-.98]]; // 유리 덮개의 오른쪽 모서리 (x,y,f)

// ---------- 빛 효과: 바닥 빛, 전조등 빛줄기, 불꽃, 추진기 분사, 유리를 한 번에 그린다 ----------
const POOL=0,BEAM=1,FLAME=2,JET=3,GLASS=4;
class Glow{
  constructor(){this.p=[];this.u=[];this.k=[];this.c=[];this.o=[];this.i=[];}
  quad(kind,color,[a,b,c,d],pivot=[0,0,0],uv=[-1,0,1,0,1,1,-1,1],near=1,far=1){const n=this.k.length/2,t=new T.Color(color);for(const v of[a,b,c,d]){this.p.push(v[0],v[1],-v[2]);this.k.push(kind,v===a||v===b?near:far);this.c.push(t.r,t.g,t.b);this.o.push(pivot[0],pivot[1],-pivot[2]);}this.u.push(...uv);this.i.push(n,n+1,n+2,n,n+2,n+3);return this;}
  pool(color,f,w,l){return this.quad(POOL,color,[[-w,0,f-l],[w,0,f-l],[w,0,f+l],[-w,0,f+l]],[0,0,0],[-1,-1,1,-1,1,1,-1,1]);}
  // 옆으로 벌어지며 뻗는 빛. 판 두 장을 엇갈린다.
  beam(kind,color,x,y,f,r0,r1,length,drop=0){const e=f+length;return this.quad(kind,color,[[x-r0,y,f],[x+r0,y,f],[x+r1,y+drop,e],[x-r1,y+drop,e]],[x,y,f],undefined,r0,r1).quad(kind,color,[[x,y-r0,f],[x,y+r0,f],[x,y+drop+r1,e],[x,y+drop-r1,e]],[x,y,f],undefined,r0,r1);}
  jet(color,[x,y,f],r,h){for(let i=0;i<3;i++){const a=i*Math.PI/3,c=Math.cos(a),s=Math.sin(a);this.quad(JET,color,[[x-c*r,y,f-s*r],[x+c*r,y,f+s*r],[x+c*r*.6,y-h,f+s*r*.6],[x-c*r*.6,y-h,f-s*r*.6]],[x,y,f]);}return this;}
  glass(color,...v){return this.quad(GLASS,color,v);}
  build(){const g=new T.BufferGeometry();for(const [n,a,s]of[['position',this.p,3],['uv',this.u,2],['aKind',this.k,2],['aColor',this.c,3],['aPivot',this.o,3]])g.setAttribute(n,new T.Float32BufferAttribute(a,s));g.setIndex(this.i);return g;}
}
const GLOW_VERT=`attribute vec2 aKind;attribute vec3 aColor,aPivot;uniform mat4 uFlat;uniform float uBoost;uniform vec2 uTilt;varying vec2 vUv;varying vec3 vC,vAt;varying float vK,vW;
void main(){float k=aKind.x;vW=aKind.y;vUv=vec2(uv.x*vW,uv.y);vC=aColor;vK=k;vec3 p=position;vec4 w;
if(k<.5)w=uFlat*vec4(p,1.0);
else{if(k>1.5&&k<2.5)p=aPivot+(p-aPivot)*vec3(1.0,1.0,.12+uBoost);
if(k>2.5&&k<3.5){vec3 d=(p-aPivot)*vec3(1.0,.7+uBoost*.8,1.0);float a=sin(uTilt.x),b=cos(uTilt.x),c=sin(uTilt.y),e=cos(uTilt.y);d=vec3(d.x,d.y*b-d.z*a,d.y*a+d.z*b);p=aPivot+vec3(d.x*e-d.y*c,d.x*c+d.y*e,d.z);}
w=modelMatrix*vec4(p,1.0);}
w=viewMatrix*w;vAt=w.xyz;gl_Position=projectionMatrix*w;}`;
const GLOW_FRAG=`uniform float uTime,uShow,uLow,uBoost,uCalm;varying vec2 vUv;varying vec3 vC,vAt;varying float vK,vW;
void main(){float side=1.0-abs(vUv.x)/vW,a;vec3 c=vC;float flick=mix(.82+.18*sin(uTime*61.0+vUv.y*9.0)*sin(uTime*37.0),.9,uCalm);
if(vK<.5){float d=max(0.0,1.0-length(vUv));a=d*d*.62*uLow;}
else if(vK<1.5){a=pow(1.0-vUv.y,1.7)*side*side*.3*smoothstep(0.0,.02,vUv.y);}
else if(vK<2.5){float core=smoothstep(.35,1.0,side)*(1.0-vUv.y);a=min(1.0,pow(1.0-vUv.y,1.1)*side*1.7)*flick*smoothstep(0.0,.35,uBoost)*mix(1.0,.7,uCalm);c=mix(c,vec3(1.0),core*.75);}
else if(vK<3.5){a=pow(1.0-vUv.y,1.5)*side*flick*(.5+uBoost*.4);}
else{float s=vUv.x*.5+vUv.y;a=.13+.26*step(.62,s)*step(s,.8)+.14*step(.88,s)*step(s,.93);}
if(vK>.5&&vK<3.5)a*=smoothstep(.02,vK<1.5?.5:.16,abs(dot(normalize(cross(dFdx(vAt),dFdy(vAt))),normalize(vAt)))); // 옆에서 납작하게 보이는 판은 감춘다
a*=uShow;if(a<.003)discard;gl_FragColor=vec4(c,a);
#include <colorspace_fragment>
}`;
const flames=(g,l)=>{for(const [x,y,f,r]of l?.at??[])g.beam(FLAME,l.fire,x,y,f,r,r*.3,-r*18);};
const bikeGlow=fire=>{const g=new Glow().pool(CYAN,0,1.15,2.1).pool(PINK,-.5,.7,1.2).pool(0xbfeaff,4.4,1.7,3.2);for(const s of[-1,1]){g.beam(BEAM,0xd8f4ff,s*.07,.93,1.34,.03,.75,4.6,-.75);if(!fire)g.beam(FLAME,0xff9a3c,s*.12,.73,-1.09,.08,.03,-1.5);}flames(g,fire);return g.build();};
const carGlow=fire=>{const g=new Glow().pool(CYAN,0,1.9,2.9).pool(PINK,-1.2,1.3,1.4).pool(0xbfeaff,5,2.2,3.4);for(const s of[-1,1]){g.beam(BEAM,0xd8f4ff,s*.3,.5,2.01,.08,1,5.6,-.7);if(!fire)g.beam(FLAME,0x4fd8ff,s*.2,.55,-1.9,.13,.04,-2.4);}flames(g,fire);for(const q of PODS)g.jet(CYAN,[q[0],q[1]-.12,q[2]],.21,.42);
  const l=DOME.map(([x,y,f])=>[-x,y,f]),r=DOME,ice=0x7fe4ff;for(let i=0;i<3;i++)g.glass(ice,l[i],r[i],r[i+1],l[i+1]);for(const m of[l,r])g.quad(GLASS,ice,[m[0],m[1],m[2],m[3]]);return g.build();};

// 배와 잠수정: 전조등, 분사, 잠수정의 둥근 유리
const waterGlow=(l,sub)=>{const g=new Glow();for(const [x,y,f]of l.head)g.beam(BEAM,0xd8f4ff,x,y,f,.08,sub?1.5:1.1,sub?11:7,sub?-.3:-.6);flames(g,l);
  if(sub){const n=8,at=(i,j)=>{const [w,y,f]=BUBBLE[i],a=j/n*Math.PI;return [Math.cos(a)*w*1.12,.98+Math.sin(a)**.8*Math.max(.02,y-.98),f];};for(let i=0;i<BUBBLE.length-1;i++)for(let j=0;j<n;j++)g.quad(GLASS,0x9fe8ff,[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)]);}return g.build();};
// ---------- 뒤에 남는 빛 띠 ----------
const TRAIL_VERT='attribute vec2 aBorn;attribute float aSide;attribute vec3 aColor;uniform float uTime;varying vec3 vC;varying float vA,vS;void main(){vC=aColor;vS=aSide;vA=max(0.0,1.0-(uTime-aBorn.x)/0.6)*aBorn.y;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}';
const TRAIL_FRAG=`uniform float uShow;varying vec3 vC;varying float vA,vS;void main(){float s=1.0-vS*vS,a=vA*vA*s*uShow;if(a<.003)discard;gl_FragColor=vec4(mix(vC,vec3(1.0),s*s*s*vA*.55),a*.7);
#include <colorspace_fragment>
}`;
// 가닥마다 [색, 끝점, 끝점]. 지나온 자리를 배열 안에서 한 칸씩 밀어 두므로 매 프레임 새로 만드는 것이 없다.
class Trail{
  constructor(strands){
    this.strands=strands.map(([,...e])=>e.map(([x,y,f])=>new T.Vector3(x,y,-f)));const n=strands.length,count=n*POINTS*2,g=this.geometry=new T.BufferGeometry(),index=[],side=new Float32Array(count),color=new Float32Array(count*3),c=new T.Color();
    strands.forEach(([hue],s)=>{c.set(hue);for(let i=0;i<POINTS;i++){const v=(s*POINTS+i)*2;side[v]=-1;side[v+1]=1;for(const k of[v,v+1])c.toArray(color,k*3);if(i)index.push(v-2,v-1,v,v,v-1,v+1);}});
    this.at=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);this.born=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.at);g.setAttribute('aBorn',this.born);g.setAttribute('aSide',new T.BufferAttribute(side,1));g.setAttribute('aColor',new T.BufferAttribute(color,3));g.setIndex(index);this.last=0;this.fresh=true;this.v=new T.Vector3();
  }
  reset(){this.fresh=true;}
  // 맨 앞 점은 늘 탈것에 붙어 있고, 0.015초마다 뒤로 한 칸씩 민다.
  push(matrix,time,power){
    const p=this.at.array,b=this.born.array,wide=POINTS*6,pair=POINTS*4,all=this.fresh,step=all||time-this.last>=LIFE/POINTS;if(step)this.last=time;
    for(let s=0;s<this.strands.length;s++){const o=s*wide,q=s*pair;if(step&&!all){p.copyWithin(o+6,o,o+wide-6);b.copyWithin(q+4,q,q+pair-4);}
      for(let e=0;e<2;e++){const v=this.v.copy(this.strands[s][e]).applyMatrix4(matrix);for(let i=0;i<(all?POINTS:1);i++){v.toArray(p,o+i*6+e*3);b[q+i*4+e*2]=all&&i?-9:time;b[q+i*4+e*2+1]=power;}}}
    this.fresh=false;this.at.needsUpdate=this.born.needsUpdate=true;
  }
}

// ---------- 재질 ----------
// 어느 재질에나 붙이는 홀로그램 훑기: uScan 높이보다 위는 그리지 않고 바로 아래는 하늘색으로 빛난다. aGlow가 있으면 네온은 낮밤과 관계없이 밝다.
function scanned(material,u,key,neon){
  const before=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{before?.call(material,shader);Object.assign(shader.uniforms,u);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vScanY;'+(neon?'attribute float aGlow;varying float vGlow;':'')).replace('#include <project_vertex>',`#include <project_vertex>
vec4 scanAt=vec4(transformed,1.0);
#ifdef USE_INSTANCING
scanAt=instanceMatrix*scanAt;
#endif
vScanY=(modelMatrix*scanAt).y;${neon?'vGlow=aGlow;':''}`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vScanY;uniform float uScan;'+(neon?'varying float vGlow;uniform float uBrake,uHot;':'')).replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
vec2 scanCell=floor(gl_FragCoord.xy/5.0);float scanGap=uScan-vScanY-fract(sin(dot(scanCell,vec2(12.9898,78.233)))*43758.5453)*.22;if(scanGap<0.0)discard;`)
      .replace('#include <colorspace_fragment>',`${neon?'gl_FragColor.rgb=mix(gl_FragColor.rgb,vColor*(vGlow>2.5?uHot:vGlow>1.5?uBrake:1.0),step(.5,vGlow));':''}
gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.12,.85,1.0)*(.55+.45*step(.4,fract(vScanY*14.0)))+vec3(.6)*(1.0-smoothstep(0.0,.07,scanGap)),1.0-smoothstep(.1,.6,scanGap));
#include <colorspace_fragment>`);};
  material.customProgramCacheKey=()=>'nd-ride-'+key;return material;
}
// 뼈로 구부린 뒤의 법선으로 하늘빛을 다시 잰다(model-library.js와 같다).
function bent(m){const before=m.onBeforeCompile;m.onBeforeCompile=shader=>{before.call(m,shader);shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\nvNwNormal=normalize(mat3(modelMatrix)*objectNormal);');};}
export class Paint{
  constructor(gfx,u,key,shade=SHADE,skinned=false){this.basic=scanned(new T.MeshBasicMaterial({vertexColors:true}),u,key+'-basic',true);this.high=scanned(gfx.litMaterial({vertexColors:true},shade),u,key+'-high',true);if(skinned)bent(this.high);}
}

// ---------- 타는 사람 ----------
// 뼈는 모두 -Y로 뻗고 앞은 +Z다. 탈것의 (x,y,f)를 모델 자리로 바꿔 두 마디 팔다리를 목표에 맞춘다.
const POSES={
  bike:{hip:[0,.96,-.42],lean:.82,head:-.6,hand:[.385,1.08,.4],elbow:[.8,-.45,-.5],foot:[.255,.43,-.3],knee:[.35,.45,1],toe:.25},
  car:{hip:[0,.6,-.3],lean:-.06,head:.04,hand:[.2,.96,.27],elbow:[.75,-.8,-.2],foot:[.13,.5,.5],knee:[.18,1,.5],toe:-.35},
  boat:{hip:[0,.84,-.3],lean:.04,head:.02,hand:[.17,1.02,.27],elbow:[.8,-.7,-.2],foot:[.15,.66,.36],knee:[.2,1,.5],toe:-.1},
  sub:{hip:[0,.6,-.32],lean:-.04,head:.04,hand:[.18,.92,.27],elbow:[.75,-.8,-.2],foot:[.13,.46,.42],knee:[.18,1,.5],toe:-.3},
  // 전철 의자. phone은 손에 든 것을 내려다본다.
  seat:{hip:[0,.6,0],lean:-.05,head:.05,hand:[.15,.72,.3],elbow:[.8,-.5,-.4],foot:[.13,.1,.36],knee:[.1,1,.6],toe:0},
  phone:{hip:[0,.6,0],lean:.04,head:.42,hand:[.09,.98,.32],elbow:[.7,-.8,-.1],foot:[.13,.1,.36],knee:[.1,1,.6],toe:0},
};
// pairs를 주면 살갗과 옷 재질을 여럿이 같이 쓴다(traffic.js의 거리 사람들).
export class Rider{
  constructor(library,uniforms,pairs=null){
    this.library=library;if(pairs)Object.assign(this,pairs);else{const file=library.templates.get('player').entry.texture;const p=this.skin=library.material(file);scanned(p.basic,uniforms,'skin-basic',false);scanned(p.high,uniforms,'skin-high',false);this.wear=new Paint(library.gfx,uniforms,'wear',OUTFIT_SHADE,true);}
    this.root=new T.Group();this.root.name='rider';this.key='';this.actor=null;this.kit=null;this.parts=[];this.head=null;this.pose=null;this.quality=null;this.own=[];
  }
  // 고른 얼굴로 새로 짓는다. 보이는 부위만 남겨 몸과 옷 두 덩이로 합친다.
  dress(look){
    if(this.actor&&this.face===look?.face&&this.dye===look?.color)return;this.face=look?.face;this.dye=look?.color;this.drop();const a=appearance(look);
    const actor=this.actor=this.library.actor('player'),{min,max}=actor.entry.bounds;this.library.applyAppearance(actor,a,{});this.scale=1.8/(max[1]-min[1]);
    const seen=[];for(const m of actor.meshes)if(m.isSkinnedMesh){if(m.visible&&!/^(Base_Weapon|Equip_)/.test(m.name))seen.push(m);else m.removeFromParent();}
    this.join(seen,this.skin,m=>m.geometry);const {solid,glow}=actor.outfit;
    this.join([solid,glow],this.wear,m=>{const g=m.geometry.clone();g.setAttribute('aGlow',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(m===glow?NEON:0),1));this.own.push(g);return g;});
    this.bones=new Map();actor.root.traverse(o=>{if(o.isBone)this.bones.set(o.name.replace(/_\d+$/,''),o);});this.head=this.bones.get('head');
    actor.root.scale.setScalar(this.scale);actor.root.rotation.y=Math.PI;this.root.add(actor.root);this.pose=null;this.quality=null;
  }
  // 같은 뼈대를 쓰는 덩이들을 하나로 합쳐 한 번에 그린다. 합칠 수 없으면 따로 그린다.
  join(list,pair,shape){
    const [first,...rest]=list,shapes=list.map(shape),same=rest.every(m=>m.skeleton===first.skeleton&&m.parent===first.parent&&m.matrix.equals(first.matrix)&&m.bindMatrix.equals(first.bindMatrix)),all=same&&rest.length?mergeGeometries(shapes):null;
    if(all){first.geometry=all;this.own.push(all);for(const m of rest)m.removeFromParent();}else list.forEach((m,i)=>{m.geometry=shapes[i];});for(const m of all?[first]:list)this.parts.push([m,pair]);
  }
  drop(){for(const g of this.own)g.dispose();this.own=[];this.parts=[];this.actor?.dispose();this.actor=null;}
  sit(kind){
    if(this.pose===kind)return;this.pose=kind;const p=POSES[kind],k=this.scale,b=this.bones,root=this.actor.root,HIP=.87;root.position.set(p.hip[0],p.hip[1]-HIP*k,-p.hip[2]);
    const local=([x,y,f],s)=>new T.Vector3(-s*x/k,(y-root.position.y)/k,(f-p.hip[2])/k),axis=([x,y,f],s)=>new T.Vector3(-s*x,y,f),none=new T.Quaternion(),spin=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),a),lean=spin(p.lean),basis=new T.Matrix4();
    b.get('torso').quaternion.copy(lean);this.head.quaternion.copy(spin(p.head));
    // 뼈의 -Y를 dir로, 앞(+Z)을 face 쪽으로 돌린다.
    const aim=(dir,face)=>{const y=dir.clone().negate().normalize(),z=face.clone().addScaledVector(y,-face.dot(y)).normalize();return new T.Quaternion().setFromRotationMatrix(basis.makeBasis(new T.Vector3().crossVectors(y,z),y,z));};
    const reach=(upper,lower,parent,from,to,l1,l2,pole,front)=>{
      const d=to.clone().sub(from),l=clamp(d.length(),.05,(l1+l2)*.995);d.normalize();const a=Math.acos(clamp((l1*l1+l*l-l2*l2)/(2*l1*l),-1,1)),out=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),one=d.clone().multiplyScalar(Math.cos(a)).addScaledVector(out,Math.sin(a)),two=d.clone().multiplyScalar(l).addScaledVector(one,-l1),f=out.multiplyScalar(front);
      const q1=aim(one,f),q2=aim(two,f);upper.quaternion.copy(parent).invert().multiply(q1);lower.quaternion.copy(q1).invert().multiply(q2);return q2;};
    for(const [side,s]of[['R',1],['L',-1]]){
      const shoulder=new T.Vector3(-s*.345,.5,0).applyQuaternion(lean).add(new T.Vector3(0,.84,0));reach(b.get('arm_'+side),b.get('forearm_'+side),lean,shoulder,local([p.hand[0]+.06,p.hand[1],p.hand[2]],s),.24,.25,axis(p.elbow,s),-1);b.get('hand_'+side)?.quaternion.identity();
      const shin=reach(b.get('leg_'+side),b.get('shin_'+side),none,new T.Vector3(-s*.14,HIP,0),local(p.foot,s),.4,.34,axis(p.knee,s),1);b.get('foot_'+side).quaternion.copy(shin).invert().multiply(spin(p.toe));
    }
    this.base=p.head;
  }
  // 걷던 사람이 앉고 다시 일어선다. 동작이 붙잡고 있던 뼈를 놓아준 뒤 자세를 바꾼다.
  sitDown(kind){if(this.pose===kind)return;if(!this.pose){this.actor.mixer.stopAllAction();this.stand=[...this.bones.values()].map(b=>[b,b.quaternion.clone()]);}this.sit(kind);}
  standUp(){if(!this.pose)return;this.pose=null;for(const [b,q]of this.stand)b.quaternion.copy(q);this.actor.root.position.set(0,0,0);for(const name of['idle','walk','idle'])this.actor.sample(name,0);}
  update(high,light,turn,roll,time){
    if(this.quality!==high){this.quality=high;for(const [m,p]of this.parts)m.material=high?p.high:p.basic;}
    this.library.tint(this.skin,light);this.wear.basic.color.copy(light);
    this.head.rotation.set(this.base+Math.sin(time*1.7)*.015,turn*.3,roll*.45);
  }
}

// ---------- 탈것 ----------
const _e=new T.Euler(0,0,0,'YXZ'),_q=new T.Quaternion(),_v=new T.Vector3(),_m=new T.Matrix4(),_one=new T.Vector3(1,1,1),_s=new T.Vector3();
class Vehicle{
  // 터보 차고의 도색: 몸에서 가장 넓은 또렷한 색을 고른 색으로 바꾸고 명암은 남긴다.
  repaint(hex){
    if(this.coat===hex)return;this.coat=hex;const a=this.body.geometry.attributes.color,n=a.itemSize,own=this.own??=a.array.slice(),peak=i=>Math.max(own[i],own[i+1],own[i+2]);
    if(!this.main){ // 명암이 달라도 색조가 같으면 같은 칠로 본다
      const votes=new Map();for(let i=0;i<own.length;i+=n){const m=peak(i);if(m<.3||Math.min(own[i],own[i+1],own[i+2])>m*.6)continue;const k=[0,1,2].map(j=>Math.round(own[i+j]/m*12)).join();votes.set(k,(votes.get(k)??0)+1);}
      this.main=([...votes].sort((x,y)=>y[1]-x[1])[0]?.[0]??'1,1,1').split(',').map(v=>v/12);this.top=.01;for(let i=0;i<own.length;i+=n)if(this.painted(own,i,peak(i)))this.top=Math.max(this.top,peak(i));
    }
    const p=new T.Color(hex).toArray();for(let i=0;i<own.length;i+=n){const m=peak(i),hit=hex!==0xffffff&&this.painted(own,i,m);for(let k=0;k<3;k++)a.array[i+k]=hit?p[k]*m/this.top:own[i+k];}a.needsUpdate=true;
  }
  painted(own,i,m){return m>.12&&Math.abs(own[i]/m-this.main[0])<.13&&Math.abs(own[i+1]/m-this.main[1])<.13&&Math.abs(own[i+2]/m-this.main[2])<.13;
  }
  constructor(rides,name,body,spin,count,glow,strands){
    this.root=new T.Group();this.root.name='ride-'+name;this.root.rotation.order='YXZ';this.tilt=new T.Group();this.tilt.rotation.order='ZXY';this.root.add(this.tilt);this.frame=new T.Group();this.tilt.add(this.frame);
    this.body=new T.Mesh(body,rides.paint.basic);this.spin=new T.InstancedMesh(spin,rides.moving.basic,count);this.spin.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.uniforms={uTime:rides.clock,uFlat:{value:new T.Matrix4()},uBoost:{value:0},uTilt:{value:new T.Vector2()},uShow:{value:0},uLow:{value:0},uCalm:rides.calm};
    const light=(vertexShader,fragmentShader,uniforms)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3});
    this.glow=new T.Mesh(glow,light(GLOW_VERT,GLOW_FRAG,this.uniforms));this.trail=new Trail(strands);this.tail={value:0};this.ribbon=new T.Mesh(this.trail.geometry,light(TRAIL_VERT,TRAIL_FRAG,{uTime:rides.clock,uShow:this.tail}));this.ribbon.matrixAutoUpdate=false;this.ribbon.name='ride-trail';
    for(const m of[this.body,this.spin,this.glow,this.ribbon])m.frustumCulled=false;this.body.receiveShadow=this.spin.receiveShadow=true;this.glow.renderOrder=6;this.ribbon.renderOrder=5;
    this.frame.add(this.body,this.glow);this.tilt.add(this.spin);rides.scene.add(this.root,this.ribbon);this.visible=false;for(let i=0;i<count;i++)this.spin.setMatrixAt(i,_m.identity());
  }
  set visible(on){this.root.visible=this.root.matrixWorldAutoUpdate=this.ribbon.visible=on;}
}
export class Rides{
  constructor({scene,world,gfx,library}){
    Object.assign(this,{scene,world,gfx,library});this.time=0;this.clock={value:0};this.calm={value:0};this.scan={uScan:{value:1e6},uBrake:{value:.6},uHot:{value:.7}};this.paint=new Paint(gfx,this.scan,'body');this.moving=new Paint(gfx,this.scan,'spin');
    this.fleet=new Map();
    this.rider=null;this.now=null;this.kind='';this.calmAt=-9;this.reset();
  }
  // 한 등급의 탈것. 처음 쓸 때 만든다.
  of(kind,grade=0){
    const key=kind+grade;let v=this.fleet.get(key);if(v)return v;const wet=kind==='boat'||kind==='sub',l=(wet?WATER_LIGHTS:LIGHTS)[kind][grade];
    v=wet?new Vehicle(this,key,(kind==='boat'?boatOf:subOf)(grade),propShape(),PROPS[kind][grade].length,waterGlow(l,kind==='sub'),l.strands):kind==='bike'?new Vehicle(this,key,bikeOf(grade),wheelOf(grade),2,bikeGlow(l),l?.strands??[[PINK,[-.2,1.15,-1.34],[-.07,1.09,-1.34]],[PINK,[.2,1.15,-1.34],[.07,1.09,-1.34]],[CYAN,[-.13,.05,-1.15],[.13,.05,-1.15]]])
      :new Vehicle(this,key,carOf(grade),podShape(),4,carGlow(l),l?.strands??[[PINK,[-.61,1.36,-1.9],[-.49,1.31,-1.9]],[PINK,[.61,1.36,-1.9],[.49,1.31,-1.9]],[CYAN,[-.93,.38,-1.4],[-.83,.35,-1.4]],[CYAN,[.93,.38,-1.4],[.83,.35,-1.4]]]);
    v.kind=kind;v.grade=grade;this.coat(v);this.fleet.set(key,v);return v;
  }
  coat(v){v.body.material=this.high?this.paint.high:this.paint.basic;v.spin.material=this.high?this.moving.high:this.moving.basic;}
  reset(){Object.assign(this,{age:0,leaving:0,roll:0,pitch:0,yaw:0,dip:0,dipSpeed:0,push:0,boost:0,brake:0,spun:0,tiltX:0,tiltZ:0,speed:0,climb:0,fall:0,grounded:true,low:0});}
  // 바로 없앤다(던전에 들어가거나 게임을 다시 시작할 때).
  clear(){this.gather();for(const v of this.fleet.values()){v.visible=false;v.trail.reset();}this.now=null;this.kind='';this.scan.uScan.value=1e6;this.reset();}
  // 사고: 탈것은 튕겨 구르다가 눕고, 탄 사람은 앞으로 날아가 쓰러진다. clear나 다시 타기 전까지 그대로 있는다.
  wreck(s,floor){
    const v=this.now;if(!v)return;const f=[-Math.sin(s.heading),-Math.cos(s.heading)],k=clamp(Math.abs(s.speed||12)/16,.6,1.6),side=Math.random()<.5?-1:1;this.kind='';this.scan.uScan.value=1e6;v.uniforms.uShow.value=v.tail.value=0;v.trail.reset();
    const body=(o,back,up,spin)=>({o,x:o.position.x,y:o.position.y,z:o.position.z,vx:-f[0]*back+f[1]*side*1.4,vy:up,vz:-f[1]*back-f[0]*side*1.4,spin});
    const r=this.rider?.root;let man=null;if(r){this.home={position:r.position.clone(),quaternion:r.quaternion.clone(),parent:v.frame};v.root.updateMatrixWorld(true);this.scene.attach(r);man=body(r,1.8*k,5.5,[-5*k,side*1.5,0]);}
    this.crash={floor,age:0,ride:body(v.root,3.4*k,4.2*k,[2.6*k,side*2.4,side*3.4*k]),man,lie:side};
  }
  gather(){const r=this.rider?.root,h=this.home;this.crash=null;for(const v of this.fleet.values())v.root.rotation.set(0,v.root.rotation.y,0);if(r&&h){h.parent.add(r);r.position.copy(h.position);r.quaternion.copy(h.quaternion);r.scale.setScalar(1);}this.home=null;}
  tumble(dt){
    const c=this.crash;c.age+=dt;for(const [b,rest]of[[c.ride,this.now.kind==='bike'?.35:.1],[c.man,.18]]){if(!b)continue;const o=b.o;b.vy-=15*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;const low=c.floor+rest;if(b.y<low){b.y=low;b.vy*=-.32;b.vx*=.55;b.vz*=.55;b.spin=b.spin.map(q=>q*.45);b.down=true;}
      o.position.set(b.x,b.y,b.z);o.rotation.x+=b.spin[0]*dt;o.rotation.y+=b.spin[1]*dt;o.rotation.z+=b.spin[2]*dt;if(b.down){const k=ease(dt,7),to=b===c.man?[-Math.PI/2,0]:[0,this.now.kind==='bike'?c.lie*1.35:c.lie*.22];o.rotation.x+=Math.atan2(Math.sin(to[0]-o.rotation.x),Math.cos(to[0]-o.rotation.x))*k;o.rotation.z+=Math.atan2(Math.sin(to[1]-o.rotation.z),Math.cos(to[1]-o.rotation.z))*k;}}
  }
  update(dt,s){
    this.time+=dt;this.clock.value=this.time;if(this.time-this.calmAt>1){this.calmAt=this.time;this.calm.value=reducedMotion()?1:0;}
    // 타지 않을 때도 사람과 재질을 준비해 두어, 처음 탈 때 멈칫하지 않게 한다.
    const high=this.gfx.quality==='high';if(!this.rider&&this.library.templates.has('player')){this.rider=new Rider(this.library,this.scan);this.of('bike',s.pick?.bike).frame.add(this.rider.root);}
    if(this.high!==high){this.high=high;for(const v of this.fleet.values())this.coat(v);}
    if(s.pick&&!s.kind)for(const k in s.pick)if((k==='bike'||k==='car'||s.shore)&&!this.fleet.has(k+s.pick[k])){this.of(k,s.pick[k]);break;} // 부르기 전에 미리 만든다
    if(this.rider&&(s.kind||!this.rider.actor)){this.rider.dress(s.appearance);this.rider.sit(s.kind||'bike');this.rider.update(high,this.world.matOpaque.color,0,0,this.time);}
    if(this.crash&&!s.kind){}else if(s.kind!==this.kind){this.kind=s.kind;if(s.kind)this.mount(s);else if(this.now){this.leaving=this.time;if(this.rider)this.rider.root.visible=false;}}
    const v=this.now;if(!v)return;if(this.crash){this.paint.basic.color.copy(this.world.matOpaque.color);this.tumble(dt);return;}this.paint.basic.color.copy(this.world.matOpaque.color);this.moving.basic.color.copy(this.world.matOpaque.color);
    if(!s.kind){this.fade(v);return;}
    this.age+=dt;this.move(dt,s,v);
    const k=Math.min(1,this.age/SCAN);this.scan.uScan.value=k<1?s.y-.1+k*2.7:1e6;v.uniforms.uShow.value=clamp((this.age-SCAN*.7)/.25,0,1);
  }
  mount(s){this.clear();this.kind=s.kind;const v=this.now=this.of(s.kind,s.grade);v.visible=true;v.trail.reset();this.speed=s.speed;this.yaw=s.heading;this.px=s.x;this.pz=s.z;this.py=s.y;if(this.rider){v.frame.add(this.rider.root);this.rider.root.visible=true;}}
  // 내리면 위에서 아래로 흩어진다.
  fade(v){const k=(this.time-this.leaving)/FADE;if(k>=1){this.clear();return;}this.scan.uScan.value=this.py+2.3-k*2.5;v.uniforms.uShow.value=v.tail.value=1-k;}
  // 배는 물결을 타고 뱃머리를 들며, 잠수정은 가는 쪽으로 몸을 기울인다.
  sail(dt,s,v){
    const boat=s.kind==='boat',calm=this.calm.value,speed=s.speed||0,turn=clamp(s.turn||0,-1,1),fast=clamp(Math.abs(speed)/24,0,1),t=this.time,{root,tilt,frame,spin}=v;if(Math.hypot(s.x-this.px,s.y-this.py,s.z-this.pz)>10)v.trail.reset();this.px=s.x;this.py=s.y;this.pz=s.z;
    const pull=dt>0?clamp((speed-this.speed)/dt/22,-1,1):0;this.speed=speed;this.push+=(pull-this.push)*ease(dt,5);this.boost+=((s.boost?1:0)-this.boost)*ease(dt,s.boost?9:5);this.brake+=((pull*Math.sign(speed||1)<-.12?1:0)-this.brake)*ease(dt,14);this.climb+=((s.climb||0)-this.climb)*ease(dt,8);
    const swell=calm?0:boat?Math.sin(t*1.5+s.x*.12+s.z*.09)*.07+Math.sin(t*2.7+s.z*.2)*.03+fast*Math.sin(t*9)*.025:Math.sin(t*1.1)*.05,slope=Math.atan2(this.climb,Math.max(5,Math.abs(speed)))*Math.sign(speed||1);
    this.roll+=((boat?turn*.3*(.3+.7*fast):turn*.4)-this.roll)*ease(dt,5);this.pitch+=((boat?fast*.11+this.push*.1+this.boost*.05:slope*.7+this.push*.05)-this.pitch)*ease(dt,4);
    root.position.set(s.x,s.y+swell+(boat?fast*.12:0),s.z);root.rotation.y=s.heading;tilt.rotation.set(this.pitch+(calm?0:Math.sin(t*1.3+1)*.02*(1-fast)),0,this.roll+(calm?0:Math.sin(t*1.1)*.03*(1-fast*.7)));this.spun=(this.spun+(6+Math.abs(speed)*1.3)*Math.sign(speed||1)*dt)%(Math.PI*2);
    PROPS[s.kind][v.grade].forEach(([x,y,f,r],i)=>{_e.set(0,0,this.spun*(i?-1:1));spin.setMatrixAt(i,_m.compose(_v.set(x,y,-f),_q.setFromEuler(_e),_s.setScalar(r)));});spin.instanceMatrix.needsUpdate=true;v.uniforms.uLow.value=0;v.uniforms.uBoost.value=this.boost*(calm?.7:1);this.scan.uBrake.value=.55+this.brake*.95;this.scan.uHot.value=.55+this.boost*.6;
    v.root.updateMatrixWorld(true);v.trail.push(v.frame.matrixWorld,this.time,clamp((Math.abs(speed)-1.5)/9,0,1)*(1+this.boost*.35));v.tail.value=calm?.65:1;this.rider?.update(this.high,this.world.matOpaque.color,turn,-this.roll,this.time);
  }
  move(dt,s,v){
    if(s.kind==='boat'||s.kind==='sub'){this.sail(dt,s,v);return;}
    const bike=s.kind==='bike',calm=this.calm.value,speed=s.speed||0,turn=clamp(s.turn||0,-1,1),fast=clamp(Math.abs(speed)/(bike?16:24),0,1),climb=s.climb||0;
    if(Math.hypot(s.x-this.px,s.y-this.py,s.z-this.pz)>10)v.trail.reset();this.px=s.x;this.py=s.y;this.pz=s.z;
    // 앞뒤 힘은 조금 뒤늦게 따라온다. 빨라지면 뒤로, 멈추면 앞으로 쏠린다.
    const pull=dt>0?clamp((speed-this.speed)/dt/22,-1,1):0;this.speed=speed;this.push+=(pull-this.push)*ease(dt,7);this.boost+=((s.boost?1:0)-this.boost)*ease(dt,s.boost?9:5);
    this.brake+=((pull*Math.sign(speed||1)<-.12||speed<-.3?1:0)-this.brake)*ease(dt,14);this.climb+=(climb-this.climb)*ease(dt,8);
    // 땅에 닿으면 떨어지던 빠르기만큼 눌렸다가 돌아온다.
    if(!s.grounded)this.fall=Math.max(this.fall*Math.exp(-dt*3),-climb);else if(!this.grounded){this.dipSpeed+=clamp(this.fall*.22,.35,2.4);this.fall=0;}this.grounded=!!s.grounded;
    for(let n=Math.max(1,Math.ceil(dt/.02)),h=dt/n;n--;){this.dipSpeed+=(-this.dip*190-this.dipSpeed*13)*h;this.dip+=this.dipSpeed*h;}this.dip=clamp(this.dip,-.06,.15);
    const slope=Math.atan2(this.climb,Math.max(4,Math.abs(speed)))*Math.sign(speed||1);
    const roll=bike?turn*.52*clamp(Math.abs(speed)/5,.12,1):turn*.42*(.35+.65*fast),pitch=bike?(s.grounded?slope*.75:slope*.45)+this.boost*.13+this.push*.07:slope*.55-this.push*-.1+this.boost*.05;
    this.roll+=(roll-this.roll)*ease(dt,bike?9:6);this.pitch+=(pitch-this.pitch)*ease(dt,bike?9:6);
    const bob=bike||calm?0:(1-fast*.8)*(Math.sin(this.time*1.9)*.05+Math.sin(this.time*3.1)*.014),{root,tilt,frame,spin}=v;
    root.position.set(s.x,s.y+(bike?0:.14+bob),s.z);root.rotation.y=s.heading;tilt.rotation.set(this.pitch,0,this.roll+(bike||calm?0:(1-fast)*Math.sin(this.time*1.3)*.012));
    if(bike){
      // 앞을 들 때는 뒷바퀴가 닿은 자리를 축으로 돈다.
      const up=AXLE*Math.sin(this.pitch);tilt.position.set(-Math.sin(this.roll)*up,Math.cos(this.roll)*up,AXLE*(1-Math.cos(this.pitch)));frame.position.y=-this.dip;frame.rotation.x=-this.dip*.35;this.spun=(this.spun+speed/WHEEL*dt)%(Math.PI*2);
      for(let i=0;i<2;i++){_e.set(-this.spun,i?0:turn*.16,0);spin.setMatrixAt(i,_m.compose(_v.set(0,WHEEL,i?AXLE:-AXLE),_q.setFromEuler(_e),_one));}
    }else{
      // 추진기는 가려는 쪽으로 눕는다.
      frame.position.y=-this.dip*.5;this.tiltX+=(-fast*.42*Math.sign(speed||1)-this.push*.35-this.tiltX)*ease(dt,7);this.tiltZ+=(turn*.3-this.tiltZ)*ease(dt,7);v.uniforms.uTilt.value.set(this.tiltX,this.tiltZ);
      for(let i=0;i<4;i++){const p=PODS[i];_e.set(this.tiltX,0,this.tiltZ,'ZXY');spin.setMatrixAt(i,_m.compose(_v.set(p[0],p[1]-this.dip*.5,-p[2]),_q.setFromEuler(_e),_one));}_e.order='YXZ';
    }
    spin.instanceMatrix.needsUpdate=true;
    // 바닥 빛은 기울지 않고 땅에 붙어 있다. 높이 뜨면 옅어진다.
    const ground=this.world.floorBelow(s.x,s.y+.4,s.z,8),gap=ground==null?8:Math.max(0,s.y-ground);this.low+=(clamp(1-gap/6,0,1)-this.low)*ease(dt,12);v.uniforms.uLow.value=this.low;
    v.uniforms.uFlat.value.compose(_v.set(s.x,(ground??s.y)+.035,s.z),_q.setFromEuler(_e.set(0,s.heading,0)),_one);v.uniforms.uBoost.value=this.boost*(calm?.7:1);
    this.scan.uBrake.value=.55+this.brake*.95;this.scan.uHot.value=.55+this.boost*.6+(calm?0:Math.sin(this.time*23)*.05*this.boost);
    v.root.updateMatrixWorld(true);v.trail.push(v.frame.matrixWorld,this.time,clamp((Math.abs(speed)-1.5)/9,0,1)*(1+this.boost*.35));v.tail.value=calm?.65:1;
    this.rider?.update(this.high,this.world.matOpaque.color,turn,-this.roll,this.time);
  }
}

// 가게 지붕에서 도는 진열품. 구역마다 다른 탈것이다.
const ON_SHOW=[['bike',1],['car',0],['bike',2],['car',1],['bike',3],['car',2],['car',3],['bike',0],['boat',1],['boat',0],['sub',0],['sub',1],['boat',3]];
export class Showcase{
  constructor(gfx,region){
    const [kind,i]=ON_SHOW[(region-1)%ON_SHOW.length],bike=kind==='bike',wet=kind==='boat'||kind==='sub',u={uScan:{value:1e6},uBrake:{value:.6},uHot:{value:.7}},spots=wet?PROPS[kind][i]:bike?[[0,WHEEL,AXLE],[0,WHEEL,-AXLE]]:PODS,part=wet?propShape():bike?wheelOf(i):podShape();
    this.paint=new Paint(gfx,u,'body');this.shapes=[kind==='boat'?boatOf(i):kind==='sub'?subOf(i):bike?bikeOf(i):carOf(i),part];this.root=new T.Group();this.turn=new T.Group();this.turn.scale.setScalar(bike?1.05:wet?.62:.82);this.root.add(this.turn);
    this.meshes=[this.shapes[0],...spots.map(()=>part)].map((g,k)=>{const m=new T.Mesh(g,this.paint.basic);if(k){const [x,y,f,size=1]=spots[k-1];m.position.set(x,y,-f);if(wet)m.scale.setScalar(size);}this.turn.add(m);return m;});
  }
  update(time,light,high){this.turn.rotation.y=time*.5;const m=high?this.paint.high:this.paint.basic;this.paint.basic.color.copy(light);for(const q of this.meshes)q.material=m;}
  dispose(){for(const g of this.shapes)g.dispose();this.paint.basic.dispose();this.paint.high.dispose();}
}
