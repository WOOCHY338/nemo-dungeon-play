// sky-cars.js — 도시 하늘의 찻길을 줄지어 달리는 차. 라이트 시티(light-view.js)와 범 시티(beom-view.js)가 같이 쓴다.
import * as T from '../lib/three.module.js';
import { car,shape,METAL } from './cyber.js';
import { softBox } from './toon-shape.js';
import { lane } from './sky-lanes.js';
import { HANDHELD } from './device.js';
const FLYERS=HANDHELD?200:320;
// 하늘을 나는 차의 모양 다섯. 앞은 +x다. 셋은 cyber.js의 차이고, 옆면이 전광판인 짐차와 납작한 경주차를 더한다.
const van=()=>shape('sky-van',p=>{const hull=(x,y,z,w,h,d,c)=>p.geo(softBox(w,h,d,3,4),c,{x,y,z});hull(-.6,.5,0,5,2,2.1,0x4a5088);hull(2.5,.1,0,1.7,1.3,2,0x8a92c8);hull(2.75,.45,0,1.35,.6,1.8,0x101a34);for(const s of[-1,1]){p.box(-.6,.6,s*1.07,4.2,1.3,.06,0xff2e92).box(-.6,.6,s*1.11,3.2,.34,.04,0xffdc1c).box(.9,.2,s*1.11,.7,.3,.04,0x26e2ff);for(const x of[-2.2,2])p.tube(x,-.5,s*1.05,.55,.34,METAL.dark,{sides:12}).tube(x,-.7,s*1.05,.46,.08,0x26e2ff,{sides:12});}p.box(3.36,-.1,0,.08,.16,1.5,0xf4fbff).box(-3.12,.1,0,.08,.2,1.7,0xff2430);});
const racer=()=>shape('sky-racer',p=>{const hull=(x,y,z,w,h,d,c,rz=0)=>p.geo(softBox(w,h,d,3,4),c,{x,y,z,rz});hull(0,0,0,4.6,.5,1.7,0xa45cff);hull(1.9,-.08,0,1.6,.28,1.1,0xa45cff,-.08);hull(-.3,.3,0,1.9,.5,1.1,0x101a34);p.box(-2.1,.78,0,.5,.08,2.1,0x2a2d48).box(-2.1,.5,.8,.3,.5,.08,0x2a2d48).box(-2.1,.5,-.8,.3,.5,.08,0x2a2d48).box(0,-.27,0,3.4,.07,1.2,0x26e2ff).box(2.68,-.06,0,.06,.1,.9,0xf4fbff).box(-2.32,.06,0,.08,.14,1.3,0xff2430);for(const s of[-1,1])p.geo(softBox(1.7,.34,.5,3,3),0x3a2d6c,{x:-1,y:-.02,z:s*1});});
const MIX=[[()=>car(0)],[()=>car(1)],[van],[()=>car(2)],[racer]];
const _m=new T.Matrix4(),_q=new T.Quaternion(),_v=new T.Vector3(),_one=new T.Vector3(1,1,1),_e=new T.Euler(0,0,0,'YXZ'),_w=new T.Matrix4(),_view=new T.Frustum(),_ball=new T.Sphere(new T.Vector3(),11);
// 움직인 것만 그래픽 카드로 보낸다. 자리를 넉넉히 잡아 둔 묶음도 지금 그릴 만큼(count)만 보내고, 그릴 것이 없으면 보내지 않는다.
export function send(m){if(!m.count)return;for(const [a,n]of[[m.instanceMatrix,16],[m.instanceColor,3]])if(a){a.clearUpdateRanges();a.addUpdateRange(0,m.count*n);a.needsUpdate=true;}}
export class SkyCars{
  // 거리 위 여러 높이의 하늘 길(sky-lanes.js)을 줄지어 달리는 차. 모양마다 인스턴스 하나, 뒤에 끌리는 빛줄기도 인스턴스 하나로 그린다.
  constructor({root,world,gfx,metal},lanes,city){
    Object.assign(this,{root,world,gfx,metal,plans:lanes,city});
    const many=(g,m,n)=>{const o=new T.InstancedMesh(g,m,n);o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.count=0;this.root.add(o);return o;};
    this.fly=MIX.map(([make],k)=>many(make(),this.metal.current,Math.ceil(FLYERS/MIX.length)+1));
    const g=new T.BufferGeometry(),p=[],c=[],add=(a,w,h,t)=>{const q=new T.Color(t),v=[[-2.1,a-w,-h],[-2.1,a+w,h],[-9.5,a,0]];v.forEach(([x,z,y],i)=>{p.push(x,y+.05,z);const k=i<2?.55:0;c.push(q.r*k,q.g*k,q.b*k);});};for(const s of[-.55,.55])add(s,.2,0,0xff2440),add(s,0,.16,0xff2440);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));this.trail=many(g,new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false}),FLYERS);this.trail.renderOrder=5;
    this.lanes=[];this.cars=[...Array(FLYERS)].map((_,i)=>({lane:i%lanes.length,k:(i/lanes.length|0)%MIX.length,at:(i/lanes.length|0)/(FLYERS/lanes.length)+((i*37)%11)*.002,off:2.1+((i*13)%7)*.16,lift:0,up:((i*29)%9)*.18,x:0,y:-99,z:0}));
  }
  // 하늘 길은 일꾼이 찾는다. 일꾼이 없으면 한 프레임에 하나씩 직접 찾는다.
  routes(){
    const b=this.world.builder;if(b?.ready&&this.lanes.length<this.plans.length){const k=this.city?'beom':'light',got=b.lanes.get(k);if(got)this.lanes=got;else if(!this.sent){this.sent=true;b.ask({kind:'lanes',city:k});}return;}
    if(this.lanes.length<this.plans.length)this.lanes.push(lane(this.world.gen,this.plans[this.lanes.length],this.city));}
  // 하늘 길의 차와 부딪혔는가
  hit({x,y,z}){return this.cars.some(p=>Math.abs(p.y-.4-y-.6)<1.5&&Math.hypot(p.x-x,p.z-z)<1.7)||false;}
  update(time,t,camera,eye){
    this.routes();const dt=Math.min(.1,Math.max(0,time-(this.last??time)));this.last=time;const most=this.gfx.quality==='high'?FLYERS:160,used=this.fly.map(()=>0);let n=0;
    // 화면 밖의 차는 그리지 않고, 안개에 다 묻힌 차는 빛줄기만 그린다
    const e=camera.matrixWorld.elements,far=(this.root.parent?.fog?.far??1e9)+5;_view.setFromProjectionMatrix(_w.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix));
    for(let i=0;i<most;i++){const c=this.cars[i],l=this.lanes[c.lane];if(!l){c.y=-99;continue;}const s=(c.at*l.n+t*(13+l.y%5))%l.n,a=s|0,b=(a+1)%l.n,f=s-a,yaw=l.yaw[a],o=c.off;
      const px=l.x[a]+(l.x[b]-l.x[a])*f+Math.cos(yaw)*o,pz=l.z[a]+(l.z[b]-l.z[a])*f-Math.sin(yaw)*o,py=l.y+c.up+Math.sin(t+i)*.25;
      // 하늘차를 탄 사람이 다가오면 위로 비켜 준다
      const d=Math.hypot(px-eye.x,pz-eye.z),want=d<16&&Math.abs(py-eye.y)<7?6*Math.min(1,(16-d)/8):0;c.lift+=(want-c.lift)*Math.min(1,dt*3.5);c.x=px;c.y=py+c.lift;c.z=pz;
      _ball.center.set(px,c.y,pz);if(!_view.intersectsSphere(_ball))continue;const deep=(e[12]-px)*e[8]+(e[13]-c.y)*e[9]+(e[14]-pz)*e[10];
      _e.set(l.bank[a],yaw+Math.PI/2,c.lift*.03);_m.compose(_v.set(px,c.y,pz),_q.setFromEuler(_e),_one);if(deep<far)this.fly[c.k].setMatrixAt(used[c.k]++,_m);this.trail.setMatrixAt(n++,_m);}
    this.trail.count=n;send(this.trail);this.fly.forEach((m,k)=>{m.count=used[k];send(m);m.material=this.metal.current;});
  }
}
