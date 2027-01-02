// buildings.js — 건물 그림. 부딪히는 자리는 블록(city.js가 까는 BUILDING, 보이지 않는다)이 맡고 여기서는 매끈한 겉모습만 만든다.
// 섬을 TILE칸씩 나눠 한 칸의 건물을 도형 하나로 합친다. 땅은 가까운 곳만 있지만 건물은 REACH칸까지 보여서 멀리서도 도시가 보인다.
import { Early } from './early.js';
import * as T from '../lib/three.module.js';
import { buildingsIn } from './city.js';
import { cut,NEONS,PLAIN,LED,SHOP,GLASSY,RIBBON,FINS } from './building-shapes.js';
import { fadeAway } from './screens.js';
import { signMap,signBox,poster } from './signs.js';
import { townHouses,shopsOf } from './town-blocks.js';
import { TOWNS } from '../shared/towns.js';
import { LAMPS,alongWay,roadHits,VERGE } from '../shared/roads.js';
import { HIGHWAYS,RING_HALF,RAMP_HALF,highwayGap,highwayHits } from '../shared/highway.js';
import { LIGHT,lightGap } from '../shared/light-city.js';
import { PROPS,WIRES,ARCHES,drawWire,drawArch } from './light-props.js';
import { BEOM,beomGap } from '../shared/beom-city.js';
import { beom } from './beom-build.js';
import { drawLanterns,drawWall,drawFence,drawCanal } from './korea-props.js';
import { drawBridge } from './light-bridge.js';
import { drawSeaBridge } from './sea-bridge.js';
import { HANDHELD } from './device.js';
import { roomInside } from './venue-rooms.js';
import { paveTile,roadMaterials } from './road-mesh.js';
import { softBox } from './toon-shape.js';
import { bakeGlow } from './glow-map.js';
export const TILE=78,REACH=330;
const NEAR=165; // 거리의 물건과 방 안을 그리는 거리(칸 한가운데까지)
// 고속도로 난간의 단면 [바깥쪽으로, 위로] 둘씩과 색. neon은 길마다 다른 빛이다. 울퉁불퉁한 블록 옆면을 매끈하게 덮는다.
const RAIL=[[[-1.02,-.7],[-.92,.72],0x3e4458],[[-.92,.72],[-.9,.86],'neon'],[[-.9,.86],[-.78,1.12],0x5c6278],[[-.78,1.12],[.5,1.12],0x5c6278],[[.5,1.12],[.82,.8],0x5c6278],[[.82,.8],[.9,.3],0x2e3240],[[.9,.3],[.9,.06],'neon'],[[.9,.06],[.9,-1.25],0x4a5066],[[.9,-1.25],[.9,-1.4],0xffdc1c],[[.9,-1.4],[.45,-2.2],0x2e3240],[[.45,-2.2],[-1.3,-2.2],0x1b1d28]];
const RAILS=new Map();
const SHADE={base:.8,y:.16,z:.06},NARROW=[1,1.9,3.2,2.5,1.5,5,1,.62,1.5,1.9],TALL=[1,3.2,3.4,3.1,7.5,5,1,1,1,1],c0=new T.Color(),c1=new T.Color(),_view=new T.Frustum(),_pv=new T.Matrix4();
// 도형을 모으는 곳. at으로 놓을 자리와 방향을 정하고 u,y,v 좌표로 그린다.
export class Shell{
  constructor(){this.p=[];this.n=[];this.c=[];this.uv=[];this.f=[];this.i=[];this.lit=[];this.bits=[[],[],[]];this.shade=[];this.far=[];this.near=[];this.nearLit=[];this.rise=[];this.lamps=[];}
  // 둘레를 비추는 빛 하나를 적어 둔다(glow-map.js). 길에서 너무 높은 것은 땅에 닿지 않으므로 뺀다.
  shine(u,y,v,color,power){const {fx,fz}=this,h=this.y+y,base=this.y||BEOM.floor;if(h-base>17||power<.02)return;c1.set(color);const k=Math.min(3,power);this.lamps.push(this.x+u*fz+v*fx,h,this.z-u*fx+v*fz,c1.r*k,c1.g*k,c1.b*k);}
  // 가까이서 보는 모양(fine)과 멀리서 보는 간단한 모양(rough)을 함께 담는다. 둘 가운데 하나만 그려진다(trim).
  lod(fine,rough){const {i,lit,bits,shade}=this;this.i=this.near;this.lit=this.nearLit;this.bits=null;fine(this);this.i=this.far;this.lit=this.far;rough(this);Object.assign(this,{i,lit,bits,shade});return this;}
  at(x,y,z,[fx,fz],q){Object.assign(this,{x,y,z,fx,fz,seed:Math.floor(q.r*997)+1,hue:Math.max(0,NEONS.indexOf(q.neon)),main:q.main});return this;}
  put(u,y,v,nu,ny,nv,U,V,color,kind,glow){
    const {fx,fz}=this,nx=nu*fz+nv*fx,nz=-nu*fx+nv*fz,k=glow>.5?1:SHADE.base+SHADE.y*ny+SHADE.z*nz;this.p.push(this.x+u*fz+v*fx,this.y+y,this.z-u*fx+v*fz);this.n.push(nx,ny,nz);c0.set(color);this.c.push(c0.r*k,c0.g*k,c0.b*k);this.uv.push(U,V);this.f.push(kind,this.seed,this.hue,glow);return this.p.length/3-1;
  }
  // 물건을 그리는 파일(light-props.js, venue-rooms.js)이 three를 따로 읽지 않게 넘겨준다.
  get T(){return T;}
  soft(w,h,d){return softBox(w,h,d,4,3);}
  // 잎 뭉치 하나(반지름 r). 공 겉면을 따라 작은 잎 다발을 바깥으로 세워 붙인다. 안쪽 잎은 어둡고 위쪽 잎은 밝다.
  leaves(u,y,v,r,color,top,flat=.8){return this.lod(b=>b.sprig(u,y,v,r,color,top,flat),b=>{const g=new T.IcosahedronGeometry(r*.98,1);g.scale(1,flat,1);b.geo(g,c1.set(color).multiplyScalar(.85).getHex(),{u,y,v});});}
  sprig(u,y,v,r,color,top,flat){
    const core=new T.IcosahedronGeometry(r*.72,1);core.scale(1,flat,1);this.geo(core,c1.set(color).multiplyScalar(.5).getHex(),{u,y,v});
    const g=new T.BufferGeometry(),p=[],n=[],idx=[],cs=[],many=HANDHELD?26:46,s=r*.36,seed=this.seed+Math.round(u*31+y*17+v*13);let q=Math.abs(seed*7919)%233280;const rnd=()=>(q=(q*9301+49297)%233280)/233280;
    for(let i=0;i<many;i++){const h=1-2*(i+.5)/many,a=i*2.39996+rnd()*.5,w=Math.sqrt(1-h*h),N=[w*Math.cos(a),h,w*Math.sin(a)],k=r*(.74+.3*rnd()),cx=N[0]*k,cy=N[1]*k*flat,cz=N[2]*k,t=[-Math.sin(a),0,Math.cos(a)],b=[N[1]*t[2],N[2]*t[0]-N[0]*t[2],-N[1]*t[0]],roll=rnd()*6.3,L=s*(.7+.6*rnd());
      // 잎 세 장이 한 점에서 벌어진다
      for(let j=0;j<3;j++){const e=roll+j*2.1,d=[0,1,2].map(m=>t[m]*Math.cos(e)+b[m]*Math.sin(e)+N[m]*.55),o=[0,1,2].map(m=>-t[m]*Math.sin(e)+b[m]*Math.cos(e)),f=p.length/3,C=[cx,cy,cz];for(const [x,z]of[[0,0],[.5,.34],[1.15,0],[.5,-.34]]){for(let m=0;m<3;m++)p.push(C[m]+(d[m]*x+o[m]*z)*L);n.push(...N);}idx.push(f,f+1,f+2,f,f+2,f+3,f,f+2,f+1,f,f+3,f+2);cs.push(N[1]*.5+.5+rnd()*.35);}}
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(idx);const first=this.p.length/3;this.geo(g,color,{u,y,v});
    c0.set(color);const A=c0.clone(),B=c1.set(top).clone();for(let i=0;i<p.length/3;i++){const k=Math.min(1,Math.max(0,cs[i>>2]-.15)),at=(first+i)*3,dark=.62+.45*k;c0.copy(A).lerp(B,k);const sh=this.c[at+1]/Math.max(1e-4,A.g);this.c[at]=c0.r*dark*sh;this.c[at+1]=c0.g*dark*sh;this.c[at+2]=c0.b*dark*sh;}return this;
  }
  // 도형을 옮겨 붙인다. at은 (u,y,v) 자리
  geo(g,color,{u=0,y=0,v=0,rx=0,ry=0,rz=0,glow=0,kind=PLAIN,quat=null}={}){
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(u,y,v),quat??new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(1,1,1)));const {position:p,normal:n,uv}=g.attributes,first=this.p.length/3;
    // 크기에 따라 나눠 담는다. 멀어지면 작은 조각부터 그리지 않고(LOD), 빛나는 것과 작은 조각은 그림자를 드리우지 않는다.
    g.computeBoundingBox();const {min,max}=g.boundingBox,size=Math.max(max.x-min.x,max.y-min.y,max.z-min.z),part=this.bits&&size<SIZES[2]?size<SIZES[1]?size<SIZES[0]?2:1:0:-1,list=part<0?glow>.5?this.lit:this.i:this.bits[part],from=list.length;
    if(glow>.5||kind===LED){const a=max.x-min.x,b=max.y-min.y,c=max.z-min.z;this.shine((min.x+max.x)/2,(min.y+max.y)/2,(min.z+max.z)/2,color,Math.max(a*b,b*c,a*c)*(kind===LED?.1:.22)+.03*Math.max(a,b,c));}
    for(let i=0;i<p.count;i++)this.put(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv?.getX(i)??0,uv?.getY(i)??0,color,kind,glow);if(g.index)for(const i of g.index.array)list.push(first+i);else for(let i=0;i<p.count;i++)list.push(first+i);if(part===0&&glow<=.5)for(let i=from;i<list.length;i++)this.shade.push(list[i]);g.dispose();return this;
  }
  box(u,y,v,w,h,d,color,o={}){return this.geo(new T.BoxGeometry(w,h,d),color,{u,y,v,...o});}
  tube(u,y,v,r,h,color,o={}){return this.geo(new T.CylinderGeometry(o.top??r,r,h,o.sides??8,1,!!o.open),color,{u,y,v,...o});}
  ball(u,y,v,r,color,glow=0){return this.geo(new T.IcosahedronGeometry(r,r<.3?0:1),color,{u,y,v,glow});}
  hoop(u,y,v,r,t,color,tilt=0){const g=new T.TorusGeometry(r,t,r<.7?4:5,r<.7?16:28);if(!tilt)g.rotateX(Math.PI/2);return this.geo(g,color,{u,y,v,glow:.95});}
  disc(u,y,v,r,inner,color){const g=new T.RingGeometry(inner,r,28);g.rotateX(-Math.PI/2);return this.geo(g,color,{u,y,v,glow:.9});}
  beam(a,b,t,color,glow=0){const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p),l=d.length();return this.geo(new T.BoxGeometry(t,l,t),color,{u:(a[0]+b[0])/2,y:(a[1]+b[1])/2,v:(a[2]+b[2])/2,glow,quat:new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())});}
  // 색이 흐르는 전광판. w, h는 반 너비와 반 높이
  // 포스터 판. 그림(assets/signs/posters.webp)에서 모양이 맞는 칸을 고른다
  panel(u,y,v,w,h,color,other,ry=0){const g=new T.PlaneGeometry(w*2,h*2),t=g.attributes.uv,[a,b,c,d]=poster(w/h,Math.abs(Math.round(this.x*3+this.z*5+u*7+v*11+y)));for(let i=0;i<t.count;i++)t.setXY(i,a+t.getX(i)*c,b+t.getY(i)*d);return this.geo(g,color,{u,y,v,ry,kind:LED,glow:Math.max(0,NEONS.indexOf(other))+.1});}
  tier(t){
    const color=t.color??this.main,q={},m=[],round=Math.min(t.c,t.w0,t.d0)>Math.min(t.w0,t.d0)*.9,seg=round?6:t.c<.8&&t.glow?1:3,cell=NARROW[t.kind],rows=[];
    // 둘레의 점. 평평한 벽마다 창이 딱 맞게 들어가고 모서리는 벽으로 남는다.
    const mid=cut(t,.4,{});let U=0;for(let i=0;i<4;i++){for(let j=0;j<=seg;j++){const a=(i+j/seg)*Math.PI/2;m.push({sx:i===0||i===3?1:-1,sz:i<2?1:-1,a:Math.cos(a),b:Math.sin(a),U});if(round&&j<seg)U+=mid.c*Math.PI/2/seg/cell;}
      if(round&&i===3)U=Math.round(U);const face=2*(i%2?mid.d-mid.c:mid.w-mid.c);if(!round)U+=Math.max(1,Math.round(face/cell));}
    if(round){const k=Math.max(3,Math.round(U))/U;for(const e of m)e.U*=k;U*=k;}m.push({...m[0],U});
    for(let j=0;j<=t.n;j++){const k=j/t.n;cut(t,k,q);const cs=Math.cos(q.t),sn=Math.sin(q.t),y=t.y0+(t.y1-t.y0)*k,k1=Math.min(1,k+.05),k0=Math.max(0,k-.05),wa=cut(t,k1,{}),wb=cut(t,k0,{}),lean=-((wa.w-wb.w)/((k1-k0)*(t.y1-t.y0))),row=[];
      for(const e of m){const a=e.sx*(q.w-q.c)+e.a*q.c,b=e.sz*(q.d-q.c)+e.b*q.c,l=Math.hypot(1,lean),yy=y+(j===t.n&&t.tilt?t.tilt*b/q.d:0);
        row.push(this.put(q.u+a*cs-b*sn,yy,q.v+a*sn+b*cs,(e.a*cs-e.b*sn)/l,lean/l,(e.a*sn+e.b*cs)/l,e.U,t.kind===SHOP||t.kind>6?k:yy/TALL[t.kind],color,t.kind,t.glow));}rows.push(row);}
    // 가게 앞과 네온 띠는 둘레를 따라 빛을 낸다
    if(t.kind===SHOP||t.kind===9||t.glow>.5){const y=(t.y0+t.y1)/2,out=t.kind===SHOP?1.3:.6;for(let i=0;i+1<m.length;i++){const A=rows[0][i]*3,B=rows[0][i+1]*3,ax=this.p[A],az=this.p[A+2],dx=this.p[B]-ax,dz=this.p[B+2]-az,l=Math.hypot(dx,dz),n=Math.ceil(l/3);if(l<.3)continue;const nx=dz/l,nz=-dx/l;for(let k=0;k<n;k++){const X=ax+dx*(k+.5)/n-this.x,Z=az+dz*(k+.5)/n-this.z,mid=((ax-this.x)*nx+(az-this.z)*nz)>0?1:-1,wx=X+nx*out*mid,wz=Z+nz*out*mid;
      this.shine(wx*this.fz-wz*this.fx,t.kind===SHOP?2.3:y,wx*this.fx+wz*this.fz,t.kind===SHOP?k%3?0xffb070:NEONS[(this.hue+k)%4]:t.kind===9?0xffa050:color,l/n*(t.kind===SHOP?.42:t.kind===9?.16:.2));}}}
    for(let j=0;j<t.n;j++)for(let i=0;i+1<m.length;i++){const a=rows[j][i],b=rows[j][i+1],d=rows[j+1][i],c=rows[j+1][i+1];this.i.push(a,d,c,a,c,b);}
    const lid=(row,up,col)=>{const at=row.slice(0,-1).map(i=>[this.p[i*3],this.p[i*3+1],this.p[i*3+2]]),first=this.p.length/3,l=Math.hypot(1,t.tilt/q.d||0),x=this.x,y=this.y,z=this.z,fx=this.fx,fz=this.fz;
      for(const [X,Y,Z]of at){const dx=X-x,dz=Z-z;this.put(dx*fz-dz*fx,Y-y,dx*fx+dz*fz,0,up/l,up>0?-(t.tilt/q.d||0)/l:0,0,0,col,PLAIN,t.glow);}for(let i=1;i+1<at.length;i++)up>0?this.i.push(first,first+i+1,first+i):this.i.push(first,first+i,first+i+1);};
    if(this.bits&&t.kind>0&&t.kind<6&&!round&&t.n===1&&!t.bow&&!t.t0&&!t.t1&&t.w0===t.w1&&t.d0===t.d1)this.relief(t,color);
    if(t.slim)return this;lid(rows[t.n],1,t.glow?color:t.roof);if(t.y0>5)lid(rows[0],-1,t.glow?color:t.roof);return this;
  }
  // 벽의 깊이. 가까이서만 보이는 얇은 조각으로 층 사이의 띠, 창살, 기둥, 발코니, 차양을 진짜로 튀어나오게 한다. 자리는 벽 무늬(WALL)의 창과 꼭 맞는다.
  relief(t,color){
    const k=t.kind,cell=NARROW[k],tall=TALL[k],top=Math.min(t.y1-(t.tilt?Math.abs(t.tilt)*1.02:0),t.y0<9?RISE:0),tone=c1.set(color),g=tone.r*.3+tone.g*.59+tone.b*.11,wall=tone.lerp(c0.setRGB(g,g,g),.2).multiplyScalar(.86).getHex(),dark=c1.set(wall).multiplyScalar(.55).getHex(),pale=c1.set(wall).multiplyScalar(1.5).addScalar(.02).getHex();if(top-t.y0<1.5)return;
    const faces=[[0,1],[1,0],[-1,0],[0,-1]];let seed=this.seed*13+Math.round(t.y0);const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
    for(const [n,[fu,fv]]of faces.entries()){const L=(fu?t.d0:t.w0)-t.c,O=(fu?t.w0:t.d0),cells=Math.max(1,Math.round(2*L/cell)),w=2*L/cells;if(L<.6)continue;
      // 구역을 넷으로 나눈 조각 가운데 이 벽이 있는 곳에 담는다. 보이지 않는 쪽은 통째로 그리지 않는다.
      const {fx,fz}=this,mu=t.u0+fu*O,mv=t.v0+fv*O,to=this.part?.(this.x+mu*fz+mv*fx,this.z-mu*fx+mv*fz)??this,keep=to.rise;if(to!==this){const {x,y,z,seed,hue,main}=this;Object.assign(to,{x,y,z,fx,fz,seed,hue,main});}
      // a는 벽을 따라, o는 벽에서 바깥으로. 보이는 면만 만든다.
      const P=(a,y,o,nu,ny,no,c)=>to.put(t.u0+fu*(O+o)+fv*a,y,t.v0+fv*(O+o)-fu*a,fu*no+fv*nu,ny,fv*no-fu*nu,0,0,c,PLAIN,0),quad=(A,B,C,D)=>keep.push(A,B,C,A,C,D);
      const block=(a0,a1,y0,y1,o,c,{ends=false,under=true,over=true,from=0}={})=>{
        quad(P(a0,y0,o,0,0,1,c),P(a1,y0,o,0,0,1,c),P(a1,y1,o,0,0,1,c),P(a0,y1,o,0,0,1,c));
        if(over)quad(P(a0,y1,o,0,1,0,c),P(a1,y1,o,0,1,0,c),P(a1,y1,from,0,1,0,c),P(a0,y1,from,0,1,0,c));if(under)quad(P(a0,y0,from,0,-1,0,c),P(a1,y0,from,0,-1,0,c),P(a1,y0,o,0,-1,0,c),P(a0,y0,o,0,-1,0,c));
        if(ends){quad(P(a1,y0,o,1,0,0,c),P(a1,y0,from,1,0,0,c),P(a1,y1,from,1,0,0,c),P(a1,y1,o,1,0,0,c));quad(P(a0,y0,from,-1,0,0,c),P(a0,y0,o,-1,0,0,c),P(a0,y1,o,-1,0,0,c),P(a0,y1,from,-1,0,0,c));}};
      const fin=(a,half,y0,y1,o,c)=>block(a-half,a+half,y0,y1,o,c,{ends:true,under:false,over:false}),first=Math.ceil((t.y0+.01)/tall),last=Math.floor(top/tall);
      if(k===SHOP){ // 기둥, 받침돌, 차양
        for(let i=0;i<=cells;i++)fin(-L+i*w,i%cells?.2:.34,0,t.y1,.2,wall);block(-L,L,t.y1-1.02,t.y1-.02,.12,dark);
        for(let i=0;i<cells;i++){const a=-L+(i+.5)*w,h=w*.43,p=rnd();if(w<2.4)continue;
          if(p<.55){const c=AWNING[(rnd()*AWNING.length)|0],y1=3.9,y0=3.35,o=1.15,ny=.9,no=.43;for(let j=0;j<6;j++){const x0=a-h+j*h/3,x1=x0+h/3,cc=j%2?c:0xd8d4cc;quad(P(x0,y0,o,0,ny,no,cc),P(x1,y0,o,0,ny,no,cc),P(x1,y1,.13,0,ny,no,cc),P(x0,y1,.13,0,ny,no,cc));quad(P(x0,y0-.2,o,0,0,1,cc),P(x1,y0-.2,o,0,0,1,cc),P(x1,y0,o,0,0,1,cc),P(x0,y0,o,0,0,1,cc));quad(P(x0,y1,.13,0,-1,0,dark),P(x1,y1,.13,0,-1,0,dark),P(x1,y0,o,0,-1,0,dark),P(x0,y0,o,0,-1,0,dark));}}
          else if(p<.85)block(a-h,a+h,3.62,3.8,.95,dark,{ends:true});
          block(a-h,a+h*-.25,.0,.42,.16,pale,{ends:true,under:false});block(a+h*.25,a+h,.0,.42,.16,pale,{ends:true,under:false});}
        continue;
      }
      if(k===GLASSY){for(let y=first;y<=last;y++)block(-L,L,y*tall-.24,y*tall+.24,.09,dark);for(let i=0;i<=cells;i++)fin(-L+i*w,.06,t.y0,top,.17,wall);}
      else if(k===RIBBON){for(let y=first;y<=last;y++){const lo=Math.max(t.y0,(y-.18)*tall),hi=Math.min(top,(y+.3)*tall);block(-L,L,lo,hi,.24,wall);block(-L,L,hi,hi+.1,.34,pale);}}
      else if(k===FINS){for(let i=0;i<=cells;i++)fin(-L+i*w,w*.17,t.y0,top,.34,wall);for(let y=first;y<=last;y++)block(-L,L,y*tall-.36,y*tall+.3,.16,dark);}
      else{for(let y=first;y<=last;y++)block(-L,L,y*tall-.1,y*tall+.12,.16,pale);for(const e of[-1,1])fin(e*(L-.12),.14,t.y0,top,.16,wall);
        for(let y=first;y<last;y++)for(let i=0;i<cells;i++){const p=rnd(),a=-L+(i+.5)*w,Y=y*tall;if(p<.3&&n){const h=w*.42,o=.85;block(a-h,a+h,Y-.06,Y+.1,o,pale,{ends:true});block(a-h,a+h,Y+.95,Y+1.03,o,dark,{ends:true,from:o-.07});for(let j=0;j<=6;j++)fin(a-h+.03+j*(h*2-.06)/6,.025,Y+.1,Y+.95,o-.02,dark);}
          else if(p<.44){block(a+.1,a+.95,Y+.14,Y+.72,.5,0x9a9ca8,{ends:true});block(a+.2,a+.66,Y+.2,Y+.66,.52,0x2a2c34,{over:false,under:false});}
          else if(p<.6)block(a-w*.32,a+w*.32,Y+tall*.22-.08,Y+tall*.22+.02,.2,wall,{ends:true});}}
      if(top===t.y1){block(-L-.1,L+.1,t.y1-.34,t.y1+.34,.26,wall,{ends:true});} // 옥상 난간
    }
  }
  // 가로등: 휘어진 기둥 끝에 둥근 등이 달린다. 앞(v)이 길 쪽이다.
  lamp(neon){const p=[[0,0,0],[0,4.6,.05],[0,5.6,.45],[0,6.1,1.2],[0,6.15,2.1]];for(let i=0;i+1<p.length;i++)this.beam(p[i],p[i+1],.2-.02*i,0x5c6278);return this.tube(0,.25,0,.3,.5,0x1b1d28).box(0,1.7,.13,.1,2.2,.06,neon,{glow:.95}).box(0,6.08,1.9,.5,.16,1.3,0x1b1d28).box(0,5.98,1.9,.4,.07,1.15,0xfff2c8,{glow:1});}
  // 고속도로 한 변(side)의 난간. own인 구간만 그리고, 다른 길과 이어지는 곳은 비운다.
  rail(way,n,side,own){
    const L=way.length,step=2.4,count=Math.ceil(L/step),half=way.half,level=(a,b)=>Math.abs(a-b)<=1.2,neon=n?n%2?0x00e5ff:0xffdc1c:0xff2e92;this.at(0,0,0,[0,1],{r:.5,neon:0,main:0});
    // 길 전체를 한 번만 살펴 두고 칸마다 다시 쓴다
    const at=i=>{const s=Math.min(L,i*step),p=alongWay(way,s);const y=way.smooth(s)+1;return {x:p.x,z:p.z,y,c:Math.cos(p.yaw)*side,s:-Math.sin(p.yaw)*side};};
    const open=e=>{const x=e.x+e.c*(half-.4),z=e.z+e.s*(half-.4),y=e.y-1;return n?highwayHits(x,z,8).some(o=>!o.n&&o.d<=RING_HALF+.5&&level(o.y,y))||roadHits(x,z,8).some(r=>r.d<=VERGE&&level(r.y,y)):highwayHits(x,z,8).some(o=>o.n&&o.d<=RAMP_HALF-.9&&level(o.y,y));};
    const line=RAILS.get(way)?.[side]??(()=>{const l=[];for(let i=0;i<=count;i++){const e=at(i);e.open=open(e);l.push(e);}const all=RAILS.get(way)??{};all[side]=l;RAILS.set(way,all);return l;})();
    let a=line[0],shut=a.open;for(let i=1;i<=count;i++){const b=line[i],next=b.open,mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
      if(own(mx,mz)&&!(shut&&next))for(const [[u0,h0],[u1,h1],col]of RAIL){const l=Math.hypot(u1-u0,h1-h0),nu=-(h1-h0)/l,ny=(u1-u0)/l,glow=col==='neon'||col===0xffdc1c?.95:0,color=col==='neon'?neon:col,v=[[a,u0,h0],[b,u0,h0],[b,u1,h1],[a,u1,h1]].map(([e,u,h])=>this.put(e.x+e.c*(half+u),e.y+h,e.z+e.s*(half+u),nu*e.c,ny,nu*e.s,0,0,color,PLAIN,glow));
        side<0?this.i.push(v[0],v[1],v[2],v[0],v[2],v[3]):this.i.push(v[0],v[2],v[1],v[0],v[3],v[2]);}
      a=b;shut=next;}
  }
  building(b){this.at(b.cx,b.floor+1,b.cz,b.face,b.spec);for(const t of b.tiers)this.tier(t);b.bits(this);return this;}
  build(){
    const g=new T.BufferGeometry(),many=this.p.length/3,n=new Int8Array(many*4),c=new Uint16Array(many*4);for(const [k,a,s]of[['position',this.p,3],['uv',this.uv,2],['aFace',this.f,4]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
    for(let i=0;i<many;i++)for(let k=0;k<3;k++){n[i*4+k]=Math.round(this.n[i*3+k]*127);c[i*4+k]=Math.min(1,this.c[i*3+k])*65535;}g.setAttribute('normal',new T.BufferAttribute(n,4,true));g.setAttribute('color',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(c,4),3,0,true));
    const lists=[this.far,this.i,this.lit,...this.bits,this.near,this.nearLit,this.rise],all=new Uint32Array(lists.reduce((n,l)=>n+l.length,0)),ends=[];let at=0;for(const l of lists){all.set(l,at);at+=l.length;ends.push(at);}g.setIndex(new T.BufferAttribute(all,1));g.userData.ends=[...ends.slice(2,5),ends[7],at];g.userData.far=this.far.length;g.setDrawRange(this.far.length,at-this.far.length);g.computeBoundingBox();g.computeBoundingSphere();return g;
  }
  // 그림자만 드리우는 덩어리. 자리는 본체와 같이 쓰고 큰 조각만 잇는다.
  cast(g){const s=new T.BufferGeometry(),ix=new Uint32Array(this.i.length+this.shade.length+this.near.length);ix.set(this.i);ix.set(this.shade,this.i.length);ix.set(this.near,this.i.length+this.shade.length);s.setAttribute('position',g.attributes.position);s.setIndex(new T.BufferAttribute(ix,1));s.boundingBox=g.boundingBox;s.boundingSphere=g.boundingSphere;return s;}
}
// 조각의 크기(칸)와, 그 크기보다 작은 조각을 빼는 거리. 화면에서 서너 점으로 보일 때 뺀다.
const RISE=HANDHELD?28:46,AWNING=[0x8c2f3c,0x2c5a6e,0x3c5c48,0x9a6a2c,0x4a4f86]; // 벽의 깊이를 만드는 높이, 차양의 색
const SHOWN=HANDHELD?26:42; // 벽의 깊이를 그리는 거리
const SIZES=[.35,.9,2],GONE=(HANDHELD?[45,95,190]:[75,150,300]);
// ---------- 벽 무늬 ----------
const PARS=`varying vec4 vFace;varying vec2 vWall;varying float vBake;varying float vTall;uniform sampler2D uPosters,uShops;uniform float uCity;uniform float uEnd;vec3 nwGlow=vec3(0.0);float nwLit=0.0;
float nwH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float nwBand(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.0-smoothstep(b-w,b+w,x));}
float nwN2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(nwH(i),nwH(i+vec2(1.0,0.0)),f.x),mix(nwH(i+vec2(0.0,1.0)),nwH(i+vec2(1.0)),f.x),f.y);}
vec3 nwNeon(float i){return i<.5?vec3(.02,.76,1.0):i<1.5?vec3(1.0,.03,.29):i<2.5?vec3(1.0,.72,.02):vec3(.37,.11,1.0);}`;

// 고화질에서만 쓰는 벽의 재질: 창 안쪽의 방, 유리에 비친 도시, 판과 콘크리트의 결
const REAL=`uniform sampler2D uNwSurface;vec2 nwBump=vec2(0.0);
// 창 너머의 방. r은 방 안에서의 자리(0~1), d는 방 크기로 나눈 눈길. 눈길이 벽, 바닥, 천장 가운데 어디에 닿는지 셈해서 깊이가 보인다.
vec3 nwRoom(vec2 r,vec3 d,float h,vec3 light,float shop){
  vec3 k=1.0/max(abs(d),vec3(1e-3));float tx=(d.x>0.0?1.0-r.x:r.x)*k.x,ty=(d.y>0.0?1.0-r.y:r.y)*k.y,tz=k.z,t=min(tz,min(tx,ty));vec2 p=clamp(r+d.xy*t,0.0,1.0);float z=min(t*d.z,1.0);vec3 c;
  vec3 wallc=mix(vec3(.62,.58,.55),vec3(.5,.56,.66),step(.5,fract(h*19.0)));
  if(ty<=min(tx,tz)){if(d.y>0.0)c=vec3(.5)+1.5*step(abs(fract(p.x*2.0)-.5),.09)*step(.12,z)*step(z,.85);else c=vec3(.2,.16,.14)+.1*step(.5,fract(p.x*5.0));}
  else if(tx<=tz){c=wallc*.62;c*=1.0-.35*step(.45,p.y)*step(p.y,.8)*step(abs(z-.5),.18);if(shop>.5)c=mix(c,vec3(.5)*(.35+1.1*nwH(floor(vec2(z*9.0,p.y*5.0))+h)),step(.12,fract(p.y*5.0)));}
  else{c=wallc*.9;
    if(shop>.5){float type=fract(h*29.0);
      if(type<.45){vec2 s=vec2(p.x*22.0,p.y*7.0),i=floor(s),f=fract(s);float g=nwH(i+h*9.0),row=nwH(vec2(i.y,h*5.0));vec3 good=mix(mix(vec3(.85,.32,.25),vec3(.9,.78,.4),row),mix(vec3(.3,.62,.75),vec3(.8,.78,.74),g),step(.5,nwH(vec2(floor(i.x/4.0),i.y+h))));c=mix(vec3(.12,.11,.14),good*(.5+.5*g),step(.16,f.y)*step(f.y,.55+.35*g)*step(.12,f.x)*step(p.y,.8));}
      else if(type<.75){float shelf=step(.48,p.y)*step(p.y,.82);vec2 s=vec2(p.x*30.0,(p.y-.48)*9.0),i=floor(s),f=fract(s);float g=nwH(i+h);vec3 glass=mix(vec3(.2,.6,.45),vec3(.9,.5,.2),g);c=mix(c*.55,glass*(.5+.8*(1.0-f.y)),shelf*step(.25,f.x)*step(f.x,.75)*step(f.y,.5+.3*g));c=mix(c,vec3(.17,.1,.07),step(p.y,.34));c+=vec3(.6,.4,.2)*(1.0-smoothstep(.0,.02,abs(p.y-.345)));}
      else{vec2 s=vec2(p.x*9.0,0.0);float i=floor(s.x),f=fract(s.x)-.5,g=nwH(vec2(i,h*7.0));float cloth=step(abs(f),.28+.1*p.y)*step(.3,p.y)*step(p.y,.62);c=mix(c*.8,mix(vec3(.16,.17,.24),mix(vec3(.75,.25,.3),vec3(.8,.76,.7),step(.5,fract(g*7.0))),step(.35,g)),cloth);c=mix(c,vec3(.75),1.0-smoothstep(.0,.012,abs(p.y-.66)));}}
    else{float desk=step(p.y,.3+.16*fract(h*7.0))*step(abs(p.x-.2-.6*fract(h*23.0)),.2);c=mix(c,vec3(.13,.1,.12),desk);float art=step(abs(p.y-.62),.14)*step(abs(p.x-.25-.5*fract(h*41.0)),.13);c=mix(c,nwNeon(floor(fract(h*67.0)*4.0))*.9,art*step(.45,fract(h*83.0)));}
  }
  return c*light*(1.45-.7*z);
}
// 유리에 비친 도시: 하늘 앞에 선 건물들과 그 창불. 실제로 한 번 더 그리지 않고 방향만으로 만들어 낸다.
vec3 nwCity(vec3 r,vec3 p){
  vec3 sky=nwSkyBase(vec3(r.x,abs(r.y),r.z));float a=atan(r.z,r.x)*4.5+(p.x+p.z)*.013,i=floor(a),h=.1+.5*nwH(vec2(i,3.0)),y=abs(r.y);if(y>h)return sky*.9;
  vec2 w=vec2(fract(a)*4.0,(y+p.y*.004)*26.0),c=floor(w),f=fract(w);float on=step(.6,nwH(c+i*7.0))*smoothstep(.05,.3,f.x)*smoothstep(.95,.7,f.x)*smoothstep(.1,.4,f.y)*smoothstep(.95,.7,f.y);vec3 lamp=mix(vec3(.95,.66,.42),nwNeon(mod(i,4.0)),.2);
  return mix(sky*.35,vec3(.02,.02,.05),.6)+lamp*on*.3+nwNeon(mod(i+1.0,4.0))*(1.0-smoothstep(.0,.05,abs(fract(a)-.5)))*step(.45,nwH(vec2(i,9.0)))*.3;
}
`;
const WALL=(basic)=>`{
  float kind=floor(vFace.x+.5),seed=floor(vFace.y+.5);vec3 bake=diffuse*${basic?'vBake':'1.0'};
  ${basic?'':`vec3 wN=normalize(vNwNormal),wV=normalize(vNwWorld-cameraPosition),wT=vec3(-wN.z,0.0,wN.x);float wNV=max(-dot(wN,wV),.02);`}
  if(kind<.5){if(vFace.w>.5){nwGlow=vColor*${basic?'1.0':'(.72+.3*wNV)+vec3(.3)*wNV*wNV*wNV'};diffuseColor.rgb=vec3(0.0);nwLit=1.0;}
    ${basic?'':`else{vec2 g=abs(wN.y)>.6?vNwWorld.xz:vec2(dot(vNwWorld,wT),vNwWorld.y);vec4 a=texture2D(uNwSurface,g*.19),b=texture2D(uNwSurface,vec2(g.x*.6,g.y*.045));if(wN.y<-.7&&vTall>4.0){vec2 e=abs(fract(vNwWorld.xz/vec2(4.0,4.0))-.5);diffuseColor.rgb*=1.0-.5*smoothstep(.485,.492,max(e.x,e.y));}diffuseColor.rgb*=(.74+.3*a.a)*(1.0-.16*smoothstep(.5,.8,b.b));nwBump=(a.xy-.5)*.35;}`}
  }
  else if(kind>6.5){
    vec2 q=vWall,f=fract(q),w=fwidth(q)*.8+.002;float blur=clamp((max(w.x,w.y)-.3)*2.2,0.0,1.0);
    if(kind<7.5){ // 기와: 둥근 수키와 줄과 겹친 자국. 처마 쪽은 네온에 젖어 빛난다
      float r=sin(f.x*3.14159),tile=mix(smoothstep(.1,.95,r),.6,blur),lap=nwBand(f.y,.0,.12,w.y)*(1.0-blur);diffuseColor.rgb*=(.55+.85*tile)*(1.0-.4*lap);nwGlow+=nwNeon(floor(vFace.z+.5))*(.05+.1*pow(tile,3.0))*(1.0-blur*.5);
    }else if(kind<8.5){ // 단청: 초록 바탕에 붉고 푸른 꽃과 흰 줄
      vec2 c=vec2((f.x-.5)*1.7,(f.y-.5)*1.0);float d=length(c),a=atan(c.y,c.x),petal=.3+.05*cos(a*6.0),m=max(w.x,w.y);vec3 j=vec3(.015,.28,.2);j=mix(j,vec3(.02,.1,.5),step(abs(f.x-.5),.5)*step(.38,abs(f.x-.5)));j=mix(j,vec3(.75,.06,.07),1.0-smoothstep(petal,petal+m,d));j=mix(j,vec3(1.0,.62,.1),1.0-smoothstep(.15,.15+m,d));j=mix(j,vec3(.95,.93,.85),nwBand(f.x,.1,.125,w.x)+nwBand(f.x,.875,.9,w.x));j=mix(j,vec3(.5,.03,.05),1.0-nwBand(f.y,.13,.87,w.y));j=mix(j,vec3(.16,.19,.17),blur*.8);diffuseColor.rgb=j*${basic?'vBake':'1.0'};nwGlow+=j*.3;
    }else{ // 창호지 창: 나무 기둥 사이의 살창으로 등불이 비친다
      vec2 id=floor(q);float h=nwH(id+seed*1.3),pane=nwBand(f.x,.09,.91,w.x)*nwBand(f.y,.16,.9,w.y),bars=1.0-nwBand(fract(f.x*5.0),.1,.9,w.x*5.0)*nwBand(fract(f.y*4.0),.1,.9,w.y*4.0);bars=mix(bars,.3,clamp(max(w.x*5.0,w.y*4.0)*1.6-.3,0.0,1.0));float door=nwBand(f.x,.485,.515,w.x),on=step(.16,h);
      vec3 light=mix(vec3(1.0,.52,.17),vec3(1.0,.72,.38),fract(h*17.0));light=mix(light,nwNeon(floor(vFace.z+.5)),step(.82,fract(h*31.0))*.7);light*=.62+.4*smoothstep(1.0,.1,distance(f,vec2(.5+.2*(h-.5),.6)));float man=step(.7,fract(h*53.0))*(1.0-smoothstep(.07,.09,length((f-vec2(.5,.52))*vec2(1.0,1.4))))+step(.7,fract(h*53.0))*nwBand(f.x,.36,.64,.03)*step(f.y,.42);light*=1.0-.5*clamp(man,0.0,1.0)*(1.0-blur);
      float lit=pane*on*(1.0-max(bars,door));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.08,.12)*${basic?'vBake':'1.0'},pane*(1.0-on)*(1.0-bars));diffuseColor.rgb*=1.0-lit;nwGlow+=light*lit*.95;nwLit=lit;
    }
  }else if(kind>5.5){
    vec3 c=texture2D(uPosters,vWall).rgb; // 뒤에서 불이 비치는 포스터
    nwGlow=c*.9;diffuseColor.rgb=vec3(0.0);nwLit=1.0;
  }else{
    // 벽 좌표가 칸 경계에 딱 걸리면 점마다 다른 칸으로 읽혀 창문에 잡티가 생긴다. 아주 조금 비켜 읽는다.
    vec2 q=vWall+vec2(.0031,.0017),id=floor(q),f=fract(q),w=fwidth(vWall)*.75+.002;float blur=clamp((max(w.x,w.y)-.2)*2.6,0.0,1.0);
    vec2 lo,hi;float some,cover;
    if(kind<1.5){lo=vec2(.05,.07);hi=vec2(.95,.93);some=.18;cover=.77;}else if(kind<2.5){lo=vec2(-.1,.3);hi=vec2(1.1,.82);some=.26;cover=.52;}
    else if(kind<3.5){lo=vec2(.2,.24);hi=vec2(.8,.8);some=.34;cover=.34;}else if(kind<4.5){lo=vec2(.24,.05);hi=vec2(.76,.95);some=.22;cover=.47;}else{lo=vec2(.06,.1);hi=vec2(.94,.68);some=.9;cover=.5;}
    float pane=nwBand(f.x,lo.x,hi.x,w.x)*nwBand(f.y,lo.y,hi.y,w.y);if(kind<4.5)pane=mix(pane,cover,blur);
    vec2 cell=kind<1.5?floor(id/vec2(2.0,1.0)):kind<2.5?floor(id/vec2(3.0,1.0)):id;float h=nwH(cell+seed*1.7),far=nwH(floor(q/vec2(3.0,4.0))+seed*2.3),on=mix(step(h,some),step(far,some)*.8,blur);
    vec2 g=(f-lo)/(hi-lo);float blind=step(.62,fract(h*71.0));vec3 light=vec3(0.0),glass=vec3(0.0);
    if(pane>.004&&kind<4.5){ // 창이 없는 자리에서는 창 안쪽을 셈하지 않는다
    float tone=fract(h*37.0+far);light=tone<.46?vec3(.95,.52,.2):tone<.74?vec3(.92,.72,.46):tone<.9?vec3(.5,.68,.86):nwNeon(floor(vFace.z+.5))*.9; // 거의가 전구빛과 형광등이고, 열에 하나만 네온에 물든 방이다
    // 켜진 방: 천장 쪽이 밝고, 몇 칸은 블라인드가 내려와 있다
    light*=mix(.5,1.05,smoothstep(.0,.9,g.y));light*=mix(1.0,mix(.45,1.0,step(.5,fract(g.y*6.0))),blind*(1.0-blur)*step(.35,g.y));light*=1.0-.55*nwBand(g.x,.3+.3*h,.5+.3*h,.02)*step(g.y,.42)*(1.0-blur);
    // 꺼진 유리: 하늘빛이 비스듬히 비친다
    float slope=fract((vWall.x*.35+vWall.y*.5)*.17+seed*.13),sheen=step(.62,slope)*.5+step(.9,slope)*.5;glass=mix(vec3(.014,.014,.07),vec3(.07,.05,.28),clamp(vTall/90.0,0.0,1.0))+mix(vec3(.03,.13,.26),vec3(.22,.04,.2),clamp(vTall/70.0,0.0,1.0))*sheen;}
    vec3 wallc=diffuseColor.rgb;
    if(kind>4.5){ // 1층 가게: 밝은 진열창, 문, 줄무늬 차양
      float shop=nwH(vec2(id.x,seed)),shut=step(.86,shop);vec3 a=nwNeon(floor(fract(shop*13.0)*4.0));vec3 warm=mix(vec3(1.0,.6,.28),a,.45);float door=nwBand(f.x,.4,.6,w.x)*step(f.y,.6),bars=max(nwBand(fract(f.x*4.0),.0,.06,w.x*4.0),nwBand(f.y,.38,.41,w.y));
      light=warm*mix(.65,1.0,g.y);light=mix(light,warm*.28,step(fract(f.x*3.0+shop),.5)*step(f.y,.24+.16*fract(shop*51.0)));light=mix(light,vec3(.02,.03,.09),clamp(bars+nwBand(f.x,.395,.41,w.x)+nwBand(f.x,.59,.605,w.x),0.0,1.0));light=mix(light,mix(warm,vec3(1.0),.35),door*.6);
      glass=vec3(.13,.13,.2)*(.7+.3*step(.5,fract(f.y*22.0)));on=1.0-shut;float awn=nwBand(f.y,.7,.79,w.y)*nwBand(f.x,.03,.97,w.x);wallc=mix(wallc,(step(.5,fract(f.x*8.0))>.5?a:vec3(.85,.83,.95))*bake,awn);
      float board=nwBand(f.y,.81,.95,w.y)*nwBand(f.x,.08,.92,w.x);wallc=mix(wallc,vec3(.012,.014,.04)*bake,board);nwGlow+=a*board*(nwBand(f.y,.81,.825,w.y)+nwBand(f.y,.935,.95,w.y))*.9;vec2 sg=vec2((f.x-.5)/.384+.5,(f.y-.825)/.11);if(board>.0&&blur<.9&&abs(sg.x-.5)<.5&&abs(sg.y-.5)<.5){float pick=floor(shop*15.99);nwGlow+=textureLod(uShops,(vec2(mod(pick,4.0),3.0-floor(pick/4.0))+clamp(sg,.02,.98))*.25,log2(max(1.0,max(w.x*900.0,w.y*1100.0)))).rgb*(1.0-blur)*.9;}
    }else{float slab=nwBand(f.y,.0,.045,w.y)*(1.0-blur);wallc*=1.0-.35*slab;wallc*=.93+.14*nwH(floor(q/vec2(4.0,5.0))+seed);}
    ${basic?`diffuseColor.rgb=mix(wallc,glass*bake,pane*(1.0-on));diffuseColor.rgb*=1.0-pane*on;nwGlow+=light*pane*on*.92;nwLit=pane*on;`:`
    vec2 size=kind<1.5?vec2(1.9,3.2):kind<2.5?vec2(3.2,3.4):kind<3.5?vec2(2.5,3.1):kind<4.5?vec2(1.5,7.5):vec2(5.0,5.0),m=q*size;float near=1.0-blur;
    // 벽: 건물마다 금속판, 콘크리트, 작은 타일 가운데 하나. 이음매, 판마다 다른 색, 빗물이 흘러내린 자국이 남는다.
    float style=fract(seed*.377),tone2=dot(wallc,vec3(.3,.59,.11));vec4 grain=texture2D(uNwSurface,m*.23),stain=texture2D(uNwSurface,vec2(m.x*.31,m.y*.021)+seed*.07);vec2 mw=fwidth(m);
    if(pane<.996){ // 유리에는 벽의 결이 없다
    vec2 plate=style<.4?vec2(1.9,1.07):style<.75?vec2(3.2,3.4):vec2(.6,.3),pq=m/plate;if(style>=.75)pq.x+=.5*mod(floor(pq.y),2.0);
    vec2 pw=mw/plate+.001,pf=fract(pq),pe=min(pf,1.0-pf)*plate;float seam=(1.0-smoothstep(.0,style<.75?.035:.02,min(pe.x,pe.y)))*(1.0-clamp(max(pw.x,pw.y)*3.0,0.0,1.0)),each=nwH(floor(pq)+seed);
    wallc=mix(vec3(tone2),wallc,.85)*(.8+.3*each*(1.0-clamp(max(pw.x,pw.y)*1.5-.2,0.0,1.0)))*(.78+.4*grain.a);wallc*=1.0-.42*smoothstep(.46,.78,stain.b)*(style<.4?.6:1.0);wallc*=1.0-.6*seam;wallc*=.72+.28*smoothstep(0.0,5.0,vTall+.5);
    nwBump=(grain.xy-.5)*(style<.4?.12:.5)*near+(style<.4?(vec2(each,fract(each*9.0))-.5)*.05:vec2(0.0));
    if(kind>.5&&kind<4.5&&style>.4){vec2 o=abs(pf-.5)*plate;wallc*=1.0-.5*near*(1.0-smoothstep(.05,.07,length(o-vec2(plate.x*.5-.5,plate.y*.5-.6))));}}
    // 창: 벽보다 안으로 들어가 있어 위와 옆에 그늘이 지고, 아래에는 턱이 있다
    float room=kind<1.5?2.0:kind<2.5?3.0:1.0,shop=step(4.5,kind);vec2 wide=vec2(size.x*room,size.y*(kind>3.5&&kind<4.5?.5:1.0)),r=vec2(fract(q.x/room),fract(q.y*(kind>3.5&&kind<4.5?2.0:1.0)));vec3 d=vec3(dot(wV,wT)/wide.x,wV.y/wide.y,wNV/(shop>.5?4.5:3.4));
    vec2 rim=min(f-lo,hi-f)*size;float deep=smoothstep(.0,.16,min(rim.x,(hi.y-f.y)*size.y));
    if(blur<.95&&pane*on>.01){vec3 in3=nwRoom(r,d,h,kind>4.5?mix(vec3(1.0,.72,.45),nwNeon(floor(fract(h*13.0)*4.0)),.3)*1.1:mix(light,vec3(max(light.r,max(light.g,light.b))),.2)*1.4,shop);
      in3=mix(in3,light*.8,blind*step(.35,g.y)*(1.0-shop)*step(.3,fract(g.y*9.0))*.85);if(shop>.5){float fr=max(nwBand(fract(f.x*4.0),.0,.05,w.x*4.0),max(nwBand(f.y,.37,.4,w.y),max(nwBand(f.x,.39,.41,w.x),nwBand(f.x,.59,.61,w.x))));in3*=1.0-fr*.94;}
      else{float fr=kind<1.5?nwBand(f.x,.48,.52,w.x):kind<3.5?nwBand(fract(g.x*2.0),.0,.05,w.x*3.0):0.0;in3*=1.0-.85*fr;}light=mix(in3,light*.62,blur);}else light*=.62;
    float fr=min(1.0,(kind<1.5?.2:.1)+.8*pow(1.0-wNV,3.0));vec3 back=vec3(0.0);if(pane>.02){vec3 ref=reflect(wV,normalize(wN+wT*(nwH(floor(q)+seed)-.5)*.035+vec3(0.0,(nwH(floor(q)+seed+5.0)-.5)*.03,0.0)));back=blur<.9&&vFogDepth<${HANDHELD?'60.0':'90.0'}?nwCity(ref,vNwWorld):mix(vec3(.02,.02,.05),nwSkyBase(vec3(ref.x,abs(ref.y),ref.z)),smoothstep(.1,.5,abs(ref.y)))*.6;}
    float clear=pane*(shop>.5?on:1.0);if(shop>.5){glass=mix(vec3(tone2),glass,.5);}
    diffuseColor.rgb=mix(wallc,shop>.5?glass*bake:vec3(.006,.008,.016),pane*(1.0-on));diffuseColor.rgb*=1.0-pane*on;
    nwGlow+=light*pane*on*mix(.35,1.0,deep)*(1.0-fr*.7)*.95+back*fr*clear*mix(.3,1.0,deep)*(1.0-.5*on);nwLit=pane*on;
    if(kind<4.5)diffuseColor.rgb+=bake*wallc*near*(1.0-pane)*smoothstep(.1,.0,abs((f.y-lo.y)*size.y+.05))*step(lo.x,f.x)*step(f.x,hi.x)*.9;`}
  }
}`;
const FOG=basic=>`{float d=vFogDepth,near=smoothstep(fogNear,fogFar,d),haze=smoothstep(fogNear,uEnd,d)*.74+.16*near;haze=mix(haze,near,1.0-smoothstep(3.0,30.0,vTall));haze=max(haze*(1.0-.3*nwLit),smoothstep(uEnd*.78,uEnd,d));
${basic?'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);':'vec3 nwFogDir=nwHorizonDir(normalize(vNwWorld-cameraPosition));gl_FragColor.rgb=mix(gl_FragColor.rgb,nwSkyOut(nwDeep(nwSkyBase(nwFogDir),normalize(vNwWorld-cameraPosition).y)),haze);'}}`;
// 물과 젖은 길에 비칠 건물(mirror.js). 창과 간판 빛까지 그리고 안개 대신 멀수록 비워 둔다.
export function mirrored(u,own){const m=new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,toneMapped:false,fog:false});return dressed(m,{...u,...own},true,true);}
function dressed(m,u,basic,flip=false){
  const lit=m.onBeforeCompile;m.onBeforeCompile=shader=>{if(!basic)lit(shader);Object.assign(shader.uniforms,u);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aFace;varying vec4 vFace;varying vec2 vWall;varying float vBake;varying float vTall;').replace('#include <begin_vertex>',`#include <begin_vertex>\nvFace=aFace;vWall=uv;vBake=${SHADE.base}+${SHADE.y}*normal.y+${SHADE.z}*normal.z;vTall=position.y-67.0;`);
    let f=shader.fragmentShader.replace('#include <common>','#include <common>\n'+PARS).replace('#include <color_fragment>','#include <color_fragment>\n'+WALL(basic));
    if(!basic){const at=f.indexOf('void main()');f=f.slice(0,at)+REAL+f.slice(at);}
    if(basic)f=f.replace('#include <opaque_fragment>','outgoingLight+=nwGlow;\n#include <opaque_fragment>').replace('#include <fog_fragment>',flip?'if(vTall+67.0<uY-.02)discard;gl_FragColor=vec4(sqrt(min(gl_FragColor.rgb,1.0)),1.0-smoothstep(90.0,150.0,vAway));':FOG(true));
    if(flip){f='uniform float uY;varying float vAway;\n'+f;shader.vertexShader='uniform vec3 uEye;varying float vAway;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAway=distance(position.xz,uEye.xz);');}
    else if(!basic){f=f.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=nwGlow;').replace('vec3 nwFlatN = nwN;','vec3 nwFlatN = nwN;nwN=normalize(nwN+vec3(-nwN.z,0.0,nwN.x)*nwBump.x+vec3(0.0,nwBump.y,0.0));');const i=f.lastIndexOf('#ifdef USE_FOG'),j=f.indexOf('#endif',i)+6;f=f.slice(0,i)+FOG(false)+f.slice(j);}
    shader.fragmentShader=f;};
  const key=m.customProgramCacheKey();m.customProgramCacheKey=()=>'nd-building-'+(flip?'mirror':basic?'basic':key);return m;
}
// ---------- 가게 간판 ----------
// 그림은 assets/signs/shops.webp(네 칸씩 네 줄)이고, 벽에서 조금 튀어나온 상자다.
let boards=null;const shopBoard=()=>boards??=fadeAway(new T.MeshBasicMaterial({map:signMap('shops'),toneMapped:false}));
function boardShape(spots){
  const p=[],uv=[];for(const {x,y,z,f:[fx,fz],w,h,i}of spots)signBox(p,uv,[x,y,z],[fz,-fx],[fx,fz],w,h,.16,[(i%4)/4,1-((i>>2)%4+1)/4,.25,.25],false);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();return g;
}
// 한 칸의 건물을 모두 합친 도형들. 건물이 없으면 null. 일꾼(build-worker.js)에서도 돌기 때문에 화면이나 재질은 여기서 만지지 않는다.
export function* tileShapes(gen,i,j){
  const x0=i*TILE,z0=j*TILE,own=(x,z)=>x>=x0&&x<x0+TILE&&z>=z0&&z<z0+TILE,list=buildingsIn(gen,x0,z0,x0+TILE-1,z0+TILE-1).filter(b=>own(b.cx,b.cz)),shell=new Shell(),signs=[],quarters=[0,1,2,3].map(()=>new Shell()),part=(x,z)=>quarters[(x>=x0+TILE/2?1:0)+(z>=z0+TILE/2?2:0)];shell.part=part; // 거리의 물건은 한 칸을 넷으로 나눠 담아 보이는 쪽만 그린다
  for(const b of list){yield;shell.building(b);if(b.venue){const near=part(b.cx,b.cz);near.at(b.cx,b.floor+1,b.cz,b.face,b.spec);roomInside(near,b.venue);yield;}const t=b.tiers[0];if(t.kind!==SHOP||b.venue)continue;const n=Math.floor(b.spec.r*16),flat=t.c<Math.min(t.w0,t.d0)*.6;if(!flat)continue;
    for(const [k,[a,e]]of[[0,1],[1,0],[-1,0],[0,-1]].entries()){const W=(a?t.d0:t.w0)-t.c,out=(a?t.w0:t.d0)+.42,count=Math.max(1,Math.floor(W*2/5));for(let m=0;m<count;m++){if((n+k*5+m*3)%4===3)continue;const s=(m-(count-1)/2)*(W*2/count),u=a*out+(a?0:s),v=e*out+(a?s:0),[fx,fz]=b.face;signs.push({x:b.cx+u*fz+v*fx,y:b.floor+1+4.42,z:b.cz-u*fx+v*fz,f:[a*fz+e*fx,-a*fx+e*fz],w:1.7,h:.62,i:(n+k*5+m*7)%16});}}}
  for(const t of TOWNS){const c=t.at(0,0);if(!own(c.x,c.z))continue;for(const b of townHouses(t)){yield;shell.building(b);}for(const s of shopsOf(t)){yield;s(shell);}}
  for(const l of LAMPS){if(!own(l.x,l.z))continue;const q=gen.columnInfo(l.x,l.z);if(q.waterTop>q.h&&lightGap(l.x,l.z)>0&&beomGap(l.x,l.z)>0||highwayGap(l.x+.5,l.z+.5)<=1.5)continue;const n=(l.x*7+l.z*3)&3;shell.at(l.x+.5,l.y+1,l.z+.5,l.out,{r:.5,neon:NEONS[n%2],main:0x4a5284}).lamp(NEONS[n%2]);}
  for(const [n,w]of HIGHWAYS.entries())for(const side of[-1,1]){yield;shell.rail(w,n,side,own);}
  yield*drawBridge(shell,own);yield*drawSeaBridge(shell,own);
  // 라이트 시티의 거리: 멀리서는 보이지 않는 작은 것들이라 따로 모아 가까울 때만 그린다.
  if(lightGap(x0+TILE/2,z0+TILE/2)<TILE){for(const p of PROPS)if(own(p.x,p.z)){const near=part(p.x,p.z);near.at(p.x,LIGHT.floor+1,p.z,p.face,p.q);p.draw(near,p.q);if(near.p.length%5<1)yield;}yield;for(const w of WIRES)if(own(w.x,w.z)){drawWire(part(w.x,w.z),w);yield;}for(const p of ARCHES)if(own(p.x,p.z))drawArch(shell,p);}
  if(beomGap(x0+TILE/2,z0+TILE/2)<TILE){const c=beom();drawWall(shell,own);yield;drawFence(shell,own);yield;for(const p of c.props)if(own(p.x,p.z)){const near=part(p.x,p.z);near.at(p.x,BEOM.floor+1,p.z,p.face,p.q);p.draw(near,p.q);if(near.p.length%5<1)yield;}yield;for(const q of quarters)drawCanal(q,(x,z)=>own(x,z)&&part(x,z)===q);yield;for(const w of c.wires)if(own(w.x,w.z)){drawLanterns(part(w.x,w.z),w);yield;}}
  const road=yield*paveTile(gen,own);
  if(!shell.p.length&&!quarters.some(q=>q.p.length)&&!road)return null;yield;
  const glow=bakeGlow([shell,...quarters].flatMap(s=>s.lamps),x0,z0);yield;const body=shell.build();yield;const out={glow,body,shade:shell.cast(body),board:signs.length?boardShape(signs):null,detail:[],road};yield;
  for(const near of quarters)if(near.p.length){const g=near.build();yield;out.detail.push({g,shade:near.cast(g)});yield;}
  return out;
}
// 그래픽 카드에 올린 배열은 다시 쓰지 않으므로 메모리에서 지운다. 건물은 도시 하나에 수십 MB라 휴대폰에서 크게 아낀다.
function gone(){this.array=new this.array.constructor(0);}
function spare(g){if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();for(const a of[...Object.values(g.attributes),g.index])if(a)(a.data??a).onUploadCallback=gone;}
export class Buildings{
  constructor({scene,world,gfx}){
    Object.assign(this,{scene,world,gfx});this.uniforms={uCity:{value:0},uEnd:{value:REACH},uPosters:{value:signMap('posters')},uShops:{value:signMap('shops')}};this.basic=dressed(new T.MeshBasicMaterial({vertexColors:true}),this.uniforms,true);this.high=dressed(gfx.litMaterial({vertexColors:true},SHADE),this.uniforms,false);
    this.road=roadMaterials(gfx);this.root=new T.Group();this.root.name='buildings';this.root.userData.deep=true;this.root.matrixWorldAutoUpdate=false;scene.add(this.root);this.tiles=new Map();
    this.early=new Early();this.shades=new T.Group();gfx.casters=this.shades.children; // 그림자만 드리우는 모양. 장면에는 넣지 않고 그림자를 그릴 때만 쓴다
  }
  set visible(on){this.root.visible=on;}
  // 벽의 셰이더는 무겁다. 건물의 깊이만 먼저 깔아 두면 다른 건물에 가린 벽은 색칠하지 않는다. 깊이를 아주 조금 뒤로 밀어 제 벽은 가리지 않게 한다.
  // 손으로 드는 기기의 그래픽 칩은 가린 면을 스스로 걸러 내므로 오히려 손해라 쓰지 않는다.
  first(o){if(HANDHELD)return;const q=o.userData.first=new T.Mesh(o.geometry,this.depth??=new T.MeshBasicMaterial({colorWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2}));q.matrixAutoUpdate=false;q.visible=false;q.renderOrder=-1000;this.root.add(q);}
  // 그래픽 카드가 그림을 잃었다가(휴대폰에서 다른 앱을 쓸 때) 돌아오면 지운 배열 대신 건물을 새로 만든다
  again(){this.leave(null);this.home='';}
  // 도형들을 장면에 올린다.
  place(s){
    if(!s)return null;const put=(g,m,light=true,first=light)=>{spare(g);const o=new T.Mesh(g,m);o.receiveShadow=light;o.matrixAutoUpdate=false;this.root.add(o);if(first)this.first(o);return o;},shade=g=>{spare(g);const o=new T.Mesh(g);o.matrixAutoUpdate=false;o.visible=false;this.shades.add(o);return o;};
    const mesh=put(s.body,this.basic),board=s.board?put(s.board,shopBoard(),false):null,detail=s.detail.map(d=>put(d.g,this.basic)),pave=s.road?put(s.road,this.road.basic,true,false):null;if(pave)pave.renderOrder=-1; // 길을 땅보다 먼저 그려서 길 밑에 깔린 땅은 칠하지 않는다
    this.gfx.glow.fresh=true;return {mesh,board,detail,pave,glow:s.glow,shade:[shade(s.shade),...s.detail.map(d=>shade(d.shade))]};
  }
  // 멀리 떠나온 구역은 지워서 메모리를 돌려준다. 돌아오면 다시 만든다. 경계를 오가며 지었다 헐었다 하지 않게 한 칸 반 더 멀어져야 지운다.
  leave(eye){for(const [key,t]of this.tiles){const [i,j]=key.split(',').map(Number);if(eye&&Math.hypot((i+.5)*TILE-eye.x,(j+.5)*TILE-eye.z)<REACH+TILE*1.5)continue;if(t)for(const o of[t.mesh,t.board,t.pave,...t.detail,...t.shade])if(o){o.removeFromParent();if(o.userData.first)this.root.remove(o.userData.first);o.geometry.dispose();}this.tiles.delete(key);}}
  // 멈칫하지 않게 한 프레임에 조금씩(1.5ms, 가까운 칸은 2.6ms, 처음 몇 칸은 8ms) 나눠 만든다.
  // 순간이동한 뒤 불러오는 화면에서 기다릴 일: 둘레 건물이 다 만들어졌는가. 기다리는 동안에는 rush로 더 빨리 만든다.
  built(p){if(!this.visible)return true;this.rush=true;const i=Math.floor(p.x/TILE),j=Math.floor(p.z/TILE);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(!this.tiles.has((i+a)+','+(j+b)))return false;return true;}
  update(time,eye,on,camera){
    this.visible=on;if(!on)return;this.uniforms.uCity.value=time;this.basic.color.copy(this.world.matOpaque.color);this.road.basic.color.copy(this.world.matOpaque.color);const high=this.gfx.quality==='high',material=high?this.high:this.basic,ci=Math.floor(eye.x/TILE),cj=Math.floor(eye.z/TILE),n=Math.ceil(REACH/TILE);let best=null,near=Infinity;
    for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){const key=i+','+j,d=Math.hypot((i+.5)*TILE-eye.x,(j+.5)*TILE-eye.z);if(!this.tiles.has(key)&&d<REACH&&d<near&&!this.world.builder?.wanted.has(key)){near=d;best=[i,j,key];}}
    const away=this.world.builder?.ready&&!this.job?this.world.builder:null;if(away){for(const t of away.tiles.splice(0,1)){away.wanted.delete(t.key);const made=this.place(away.open(t.shapes));this.tiles.set(t.key,made);if(made)this.world._note?.(made.mesh);}if(best&&away.wanted.size<2&&!away.wanted.has(best[2])){away.wanted.add(best[2]);away.ask({kind:'tile',key:best[2],i:best[0],j:best[1]});}this.rush=false;}
    else if(!this.job&&best)this.job={key:best[2],steps:tileShapes(this.world.gen,best[0],best[1])};
    if(this.job){const end=performance.now()+(this.rush?16:this.tiles.size<9?8:Math.max(.7,(near<170?2.6:1.5)-(this.world.spent??0)*.35));this.rush=false;let step;do step=this.job.steps.next();while(!step.done&&performance.now()<end);if(step.done){const t=this.place(step.value);this.tiles.set(this.job.key,t);if(t)this.world._note?.(t.mesh);this.job=null;}}
    if(this.home!==ci+','+cj){this.home=ci+','+cj;this.leave(eye);}
    // 화면에 걸치지 않는 구역은 뺀다.
    _view.setFromProjectionMatrix(_pv.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix));const seen=m=>_view.intersectsBox(m.geometry.boundingBox);
    const trim=m=>{const b=m.geometry.boundingBox,d=m.userData.gap=Math.hypot(Math.max(b.min.x-eye.x,0,eye.x-b.max.x),Math.max(b.min.z-eye.z,0,eye.z-b.max.z)),{ends:e,far}=m.geometry.userData,close=d<GONE[0],from=close?far:0;m.geometry.setDrawRange(from,e[close?d<SHOWN?4:3:d<GONE[1]?2:d<GONE[2]?1:0]-from);};
    if(high)this.gfx.glow.update(eye,this.tiles,TILE);
    this.early.begin();for(const [key,t]of this.tiles){if(!t)continue;const [i,j]=t.ij??=key.split(',').map(Number),d=Math.hypot((i+.5)*TILE-eye.x,(j+.5)*TILE-eye.z);t.mesh.userData.near=d<REACH+TILE*.7;t.mesh.visible=t.mesh.userData.near&&seen(t.mesh);if(t.mesh.userData.near)trim(t.mesh);t.shade[0].visible=high&&d<TILE*1.6;for(let k=1;k<t.shade.length;k++)t.shade[k].visible=high&&d<TILE;t.mesh.material=material;t.mesh.renderOrder=1+Math.round(d);if(t.mesh.userData.near)this.early.look(t.mesh,d);if(t.board)t.board.visible=d<150;if(t.pave){t.pave.visible=d<NEAR+20;t.pave.material=high?this.road.high:this.road.basic;}for(const m of t.detail){const b=m.geometry.boundingBox,near=d<NEAR;m.userData.near=near;m.visible=near&&seen(m);if(near)trim(m);m.material=material;if(near)this.early.look(m,d);m.renderOrder=1+Math.round(Math.hypot((b.min.x+b.max.x)/2-eye.x,(b.min.z+b.max.z)/2-eye.z));}}this.early.end();
    if(!HANDHELD)for(const t of this.tiles.values())if(t)for(const m of[t.mesh,...t.detail]){const q=m.userData.first;q.visible=high&&m.visible&&m.userData.gap<90;q.renderOrder=m.renderOrder-1000;}
  }
}
