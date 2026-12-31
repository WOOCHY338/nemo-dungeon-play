// light-view.js — 라이트 시티에만 있는 볼거리: 광장의 홀로그램, 도시 이름 간판, 하늘 길을 달리는 차들, 라이트 타워의 빛줄기, 가게 주인, 건물의 화면과 간판.
// 눈에 보이기만 한다. 건물은 buildings.js, 거리의 차와 사람은 traffic.js가 맡는다.
import * as T from '../lib/three.module.js';
import { LIGHT,lightGap,lotAt } from '../shared/light-city.js';
import { LIGHT_BUILDINGS,dressWalls } from './city.js';
import { signMesh,car,Smoke } from './cyber.js';
import { screenMesh } from './screens.js';
import { Keepers } from './keepers.js';
import { reducedMotion } from './effects.js';
const FLYERS=54,_m=new T.Matrix4(),_q=new T.Quaternion(),_v=new T.Vector3(),_one=new T.Vector3(1,1,1),_up=new T.Vector3(0,1,0);
// 네온 글자판. 도시 어귀의 문과 광장에서 쓴다.
function letters(text,color,{size=150,back=null}={}){
  const cv=document.createElement('canvas'),c=cv.getContext('2d'),font=`900 ${size}px "Arial Black","Malgun Gothic",sans-serif`;c.font=font;cv.width=Math.ceil(c.measureText(text).width+90);cv.height=size+80;c.font=font;c.textAlign='center';c.textBaseline='middle';
  if(back){c.fillStyle=back;c.fillRect(0,0,cv.width,cv.height);c.strokeStyle=color;c.lineWidth=10;c.strokeRect(12,12,cv.width-24,cv.height-24);}c.lineJoin='round';c.lineWidth=16;c.strokeStyle=color;c.strokeText(text,cv.width/2,cv.height/2+4);c.fillStyle='#fffdf0';c.fillText(text,cv.width/2,cv.height/2+4);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return {map,ratio:cv.width/cv.height};
}
const HOLO=`varying vec2 vUv;uniform float uTime;uniform sampler2D uMap;void main(){vec2 u=vUv;if(!gl_FrontFacing)u.x=1.0-u.x;u.x+=step(.985,fract(uTime*.37+floor(vUv.y*14.0)*.13))*.02;vec4 t=texture2D(uMap,u);float line=.78+.22*step(.5,fract(vUv.y*46.0-uTime*2.0));gl_FragColor=vec4(t.rgb*1.15,t.a*line*.94);if(gl_FragColor.a<.03)discard;
#include <colorspace_fragment>
}`,UV='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const BEAM=`varying vec2 vUv;uniform vec3 uColor;void main(){gl_FragColor=vec4(uColor,(1.0-vUv.y)*(1.0-vUv.y)*.3);
#include <colorspace_fragment>
}`;
export class LightCity{
  constructor({scene,world,gfx,library,metal,sign,townSigns}){
    Object.assign(this,{scene,world,gfx,library,metal});this.root=new T.Group();this.root.name='light-city';this.root.userData.deep=true;scene.add(this.root);this.time={value:0};
    const near=[...LIGHT_BUILDINGS].sort((a,b)=>Math.hypot(a.cx-LIGHT.x,a.cz-LIGHT.z)-Math.hypot(b.cx-LIGHT.x,b.cz-LIGHT.z)),{signs,screens}=dressWalls(near,64);this.root.add(signMesh([...townSigns(LIGHT.id),...signs]),screenMesh(screens));
    this.keepers=new Keepers({scene,world,library,sign,metal});this.keepers.show(LIGHT.id);this.smoke=new Smoke(scene,20);
    this.smoke.set([...Array(14)].map((_,i)=>{const l=lotAt(i%5,(i*3)%5);return {x:l.x+(i%2?16:-16),y:LIGHT.camp.y,z:l.z+(i%3-1)*9,size:.3,rise:3.4,drift:.5,speed:.26,color:0xb8a8e0};}));
    this.plaza();this.gates();this.flyers();this.beams();this.shown=true;
  }
  near(eye){return lightGap(eye.x,eye.z)<(this.shown?170:150);}
  set visible(on){if(this.shown===on)return;this.shown=on;this.root.visible=this.root.matrixWorldAutoUpdate=this.keepers.visible=this.smoke.mesh.visible=on;}
  holo(text,color,h){const {map,ratio}=letters(text,color),m=new T.Mesh(new T.PlaneGeometry(h*ratio,h),new T.ShaderMaterial({uniforms:{uMap:{value:map},uTime:this.time},vertexShader:UV,fragmentShader:HOLO,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));this.root.add(m);return m;}
  // 광장 한가운데 위에 도는 이름과 고리 셋
  plaza(){
    const {x,y,z}=LIGHT.camp;this.names=[0,1,2].map(i=>{const m=this.holo(i===1?LIGHT.name:LIGHT.english,['#ff2e92','#ffb400','#00b4e8'][i],2.6);m.userData.a=i/3*Math.PI*2;return m;});
    this.rings=[[3.4,.12,0xff2e92],[2.7,.1,0x26e2ff],[2,.09,0xffdc1c]].map(([r,t,c])=>{const m=new T.Mesh(new T.TorusGeometry(r,t,6,40),new T.MeshBasicMaterial({color:c,toneMapped:false,fog:false}));m.position.set(x,y+9.5,z);this.root.add(m);return m;});
    const core=this.core=new T.Mesh(new T.IcosahedronGeometry(1.15,1),new T.MeshBasicMaterial({color:0xfff3b0,toneMapped:false,fog:false}));core.position.set(x,y+9.5,z);this.root.add(core);
  }
  // 큰길이 들어오는 곳마다 도로 위를 가로지르는 이름 간판
  gates(){
    const {map,ratio}=letters(LIGHT.name+'  '+LIGHT.english,'#ff2e92',{back:'#0b0d20'}),board=new T.MeshBasicMaterial({map,toneMapped:false}),steel=new T.MeshBasicMaterial({color:0x4a5284}),neon=new T.MeshBasicMaterial({color:0xffdc1c,toneMapped:false}),box=new T.BoxGeometry(1,1,1),h=2.4,w=h*ratio;
    for(const [x,z,turn]of[[LIGHT.x-54,LIGHT.z+99,0],[LIGHT.x-99,LIGHT.z-90,-Math.PI/2]]){const g=new T.Group(),add=(m,px,py,sx,sy,sz)=>{const b=new T.Mesh(box,m);b.position.set(px,py,0);b.scale.set(sx,sy,sz);g.add(b);};g.position.set(x,LIGHT.camp.y,z);g.rotation.y=turn;
      for(const s of[-1,1])add(steel,s*7.4,4.4,.7,8.8,.7),add(neon,s*7.4,5,.76,.2,.76),add(neon,s*7.4,8.9,.9,.3,.9);add(steel,0,7.2,15.4,3.2,.4);
      for(const s of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(Math.min(14,w),Math.min(14,w)/ratio),board);m.position.set(0,7.2,s*.26);m.rotation.y=s<0?Math.PI:0;g.add(m);}this.root.add(g);}
  }
  // 거리 위 여러 높이의 하늘 길을 줄지어 달리는 차. 인스턴스 셋으로 모두 그린다.
  flyers(){
    this.fly=[0,1,2].map(k=>{const m=new T.InstancedMesh(car(k),this.metal.current,FLYERS/3);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(m);return m;});
    this.lanes=[...Array(FLYERS)].map((_,i)=>{const along=i%2,line=((i*5)%6)*LIGHT.gap-LIGHT.half,dir=i%4<2?1:-1;return {along,line:line+dir*2.6,y:LIGHT.floor+24+((i*7)%6)*11,dir,speed:13+(i*3)%8,at:i*47.3};});
  }
  // 라이트 타워 꼭대기에서 도는 빛줄기
  beams(){
    const t=lotAt(2,1),g=new T.CylinderGeometry(9,.6,120,14,1,true);g.translate(0,60,0);this.lamps=[0,1,2].map(i=>{const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uColor:{value:new T.Color([0xffdc1c,0xff2e92,0x26e2ff][i])}},vertexShader:UV,fragmentShader:BEAM,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));m.position.set(t.x,LIGHT.floor+88,t.z);m.renderOrder=5;this.root.add(m);return m;});
  }
  // 하늘 길의 차와 부딪혔는가
  hit({x,y,z}){return this.shown&&this.spots?.some(p=>Math.abs(p.y-.4-y-.6)<1.5&&Math.hypot(p.x-x,p.z-z)<1.7)||false;}
  update(time,camera,eye){
    const still=reducedMotion(),t=still?3:time,{x,y,z}=LIGHT.camp;this.time.value=t;this.keepers.update(time,eye);this.smoke.update(t,this.world);
    for(const m of this.names){const a=m.userData.a+t*.22;m.position.set(x+Math.sin(a)*8.6,y+14.5,z+Math.cos(a)*8.6);m.rotation.y=a;}
    this.rings.forEach((m,i)=>m.rotation.set(t*(.5+i*.2)+i,t*(.4-i*.13),0));this.core.scale.setScalar(1+.08*Math.sin(t*3));this.core.rotation.y=t;
    this.lamps.forEach((m,i)=>m.rotation.set(.55+.18*Math.sin(t*.3+i*2),t*.16+i*2.1,0,'YXZ'));
    const span=LIGHT.half*2+70;this.lanes.forEach((l,i)=>{const s=(((l.at+t*l.speed)%span)+span)%span-span/2,p=s*l.dir;l.along?_v.set(LIGHT.x+l.line,l.y+Math.sin(t+i)*.3,LIGHT.z+p):_v.set(LIGHT.x+p,l.y+Math.sin(t+i)*.3,LIGHT.z-l.line);
      _q.setFromAxisAngle(_up,l.along?-l.dir*Math.PI/2:l.dir>0?0:Math.PI);(this.spots??=[])[i]={x:_v.x,y:_v.y,z:_v.z};this.fly[i%3].setMatrixAt(i/3|0,_m.compose(_v,_q,_one));});for(const m of this.fly){m.instanceMatrix.needsUpdate=true;m.material=this.metal.current;}
  }
}
