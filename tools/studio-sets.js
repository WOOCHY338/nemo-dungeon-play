// studio-sets.js — 그림마다의 무대: 누가 어떤 빛 아래 어떤 자세로 있는가
import { Studio,person,turn,bokeh,T,V } from './studio.js';
import { Graphics } from '/js/graphics.js';
import { ModelLibrary } from '/js/model-library.js';
import { buildAtlas } from '/js/textures.js';

export async function library(){const gfx=new Graphics({scene:new T.Scene(),atlas:buildAtlas(T),renderer:null});gfx.quality='basic';const lib=new ModelLibrary(gfx);await lib.load();return lib;}
const MOODS=[[255,0x28e0ff,0xff3a9a],[205,0xff4aa0,0x35c8ff],[315,0x3af0ff,0xffa040],[180,0xffb040,0x40e0ff],[280,0x40ffd0,0xff4080]];
// 세 방향에서 비춘다: 앞 위의 따뜻한 큰 빛, 뒤 양쪽의 네온 두 줄
const portrait=(side,[,rim,rim2],to)=>[{color:0xffe2cc,power:3.1,at:[side*1.7,2.75,2.3],to,size:.42,angle:.4},{color:rim,power:9,at:[-side*1.9,2.2,-1.5],to,size:.25,angle:.4},{color:rim2,power:6,at:[side*2.1,1.9,-1.2],to,size:.25,angle:.4},{color:0x6a7cff,power:.7,at:[-side*2.2,1.2,1.6],to,size:.9,angle:.5}];
const ENV=(s,side,[,a,b])=>s.map=[['#ffe8d8',3,side*2,2.4,2.4,5],[a,5,-side*3,.8,-1,4,9],[b,4,side*3,.4,-1.4,4,9],['#8090ff',.6,0,-1,3,8]];
function bust(st,lib,look,{side=1,mood=MOODS[0],yaw=.3,cam=[0,1.665,2.1],at=[0,1.655,0],fov=13.5,samples=56,seed=1,finish={}}){
  const scene=new T.Scene();st.env(scene,ENV({},side,mood),0x10142a,.5);const a=person(lib,look,{},{time:.4+seed*.13});a.root.rotation.y=yaw*side;scene.add(a.root);a.root.updateMatrixWorld(true);turn(a,'head',-.1,-yaw*side*.62,side*.05);
  const head=a.outfit.bones[lib.people.bones.indexOf('head')].getWorldPosition(V(0,0,0));const bg=bokeh(seed+3,mood[0],{w:6.4,h:4.2,z:-7});scene.add(bg);
  const c=new T.PerspectiveCamera(fov,st.w/st.h,.05,60);c.position.set(head.x+cam[0],cam[1],head.z+cam[2]);c.lookAt(head.x+at[0],at[1],head.z+at[2]);c.updateMatrixWorld();
  const L=portrait(side,mood,[head.x,1.62,head.z]);
  st.shoot(scene,c,{lights:L,dome:{color:0x9aa6ff,power:.55},samples,focus:V(head.x,1.66,head.z+.09),lens:.012,reach:1.6});return st.finish({exposure:1.02,bloom:.3,brush:3.2,mix:.75,...finish});
}
export async function faces(range='0-19',save){const [a,b]=range.split('-').map(Number),lib=await library(),st=new Studio(1024,1024);for(let i=a;i<=(b??a);i++)await save('face-'+String(i).padStart(2,'0'),bust(st,lib,{face:i,color:i%10},{side:i%2?-1:1,mood:MOODS[i%5],seed:i,samples:40,finish:{brush:5}}));}
export async function icon(_,save){const lib=await library(),st=new Studio(1536,1536);await save('icon',bust(st,lib,{face:12,color:2},{side:-1,mood:MOODS[0],yaw:.46,samples:64,seed:5,fov:12.2,finish:{brush:6,bloom:.4}}));}
// 탈것 재질: 또렷한 색은 펄이 든 차체 칠, 어두운 색은 고무와 유리, 빛나는 곳은 그대로 밝다
function coat(){
  const m=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.4,metalness:.3,clearcoat:1,clearcoatRoughness:.06});m.shadowSide=T.DoubleSide;
  m.onBeforeCompile=s=>{s.vertexShader='attribute float aGlow;varying float vG;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aGlow;');
    s.fragmentShader='varying float vG;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat hi=max(vColor.r,max(vColor.g,vColor.b)),lo=min(vColor.r,min(vColor.g,vColor.b)),st=(hi-lo)/max(hi,.001),paintK=smoothstep(.35,.6,st)*smoothstep(.06,.16,hi),darkK=1.-smoothstep(.05,.16,hi);diffuseColor.rgb=mix(diffuseColor.rgb,pow(diffuseColor.rgb,vec3(1.15))*.9,paintK);')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.34,.30,paintK),.42,darkK);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(.72,.38,max(paintK,darkK));')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=step(.5,vG)*vColor.rgb*2.6;if(vG>.5)diffuseColor.rgb=vec3(0.);');};return m;
}
const STAGE={bike:[[255,0x28e0ff,0xff3a9a],[28,0xff8a2a,0x3ad0ff],[335,0xff4a70,0x50b0ff],[275,0xb060ff,0x30ffe0]],car:[[200,0x40d0ff,0xff60b0],[45,0xffc040,0x40a0ff],[350,0xff5070,0x40e0ff],[268,0xa060ff,0xff50c0]],boat:[[195,0x60e0ff,0xff9050],[330,0xff60a0,0x40e0ff],[215,0x50a0ff,0xffb050],[160,0x40ffc0,0x50a0ff]],sub:[[190,0x40e0ff,0xffd050],[170,0x40ffe0,0xff70a0],[205,0x50b0ff,0xff8050],[235,0x7080ff,0x40ffe0]]};
export async function rides(range,save){
  const {Showcase}=await import('/js/rides.js'),gfx=new Graphics({scene:new T.Scene(),atlas:buildAtlas(T),renderer:null}),st=new Studio(1056,704),SHOW=[['bike',1],['car',0],['bike',2],['car',1],['bike',3],['car',2],['car',3],['bike',0],['boat',1],['boat',0],['sub',0],['sub',1],['boat',3]];
  const WATER=await import('/js/water-models.js');const jobs=['bike','car','boat','sub'].filter(k=>!range||k===range).flatMap(k=>[0,1,2,3].map(i=>[k,i]));
  for(const [kind,i]of jobs){const scene=new T.Scene(),mood=STAGE[kind][i],paint=coat();let show;const n=SHOW.findIndex(([k,j])=>k===kind&&j===i);
    const make=()=>{let g;if(n>=0){show=new Showcase(gfx,n+1);g=show.turn;for(const m of show.meshes)m.material=paint;}else{g=new T.Group();g.add(new T.Mesh(WATER[kind+'Of'](i),paint));for(const [x,y,f,size=1]of WATER.PROPS[kind][i]){const m=new T.Mesh(WATER.propShape(),paint);m.position.set(x,y,-f);m.scale.setScalar(size);g.add(m);}}g.scale.setScalar(1);g.traverse(o=>{o.castShadow=o.receiveShadow=true;o.frustumCulled=false;});return g;};
    const a=make(),b=new T.Box3().setFromObject(a),size=b.getSize(V(0,0,0)),L=size.z;a.position.y=-b.min.y;const wet=kind==='boat'||kind==='sub';if(wet)a.rotation.x=-.03;
    const mirror=make();mirror.scale.y=-1;mirror.position.y=b.min.y;if(wet)mirror.rotation.x=.03;const all=new T.Group();all.add(a,mirror);all.rotation.y=Math.PI-(kind==='bike'?.72:.66);scene.add(all);
    const floor=new T.Mesh(new T.PlaneGeometry(L*40,L*40),new T.MeshPhysicalMaterial({color:0x0c1020,roughness:.16,metalness:.2,transparent:true,opacity:.8}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const bg=bokeh(i*7+kind.length,mood[0],{w:L*5.6,h:L*3.6,z:-L*3});bg.position.y=L*1.1;scene.add(bg);
    st.env(scene,[['#ffffff',5,-1,3,1.4,9,3],[mood[1],6,-3,.9,-1,3,9],[mood[2],5,3,.9,-.8,3,9],['#dfe8ff',3,.4,1.1,3,8,1.2],['#8090ff',.8,0,-2,1,9]],0x0a0e20,.95);
    const c=new T.PerspectiveCamera(20,1.5,.1,400),dir=V(-.1,.3,1).normalize(),H=size.y;let D=L*2;c.position.set(0,0,0);
    for(let k=0;k<8;k++){c.position.copy(dir).multiplyScalar(D).add(V(0,H*.42,0));c.lookAt(0,H*.42,0);c.updateMatrixWorld();c.updateProjectionMatrix();let x=0;a.updateWorldMatrix(true,true);for(let q=0;q<8;q++){const v=V(q&1?b.max.x:b.min.x,q&2?size.y:0,q&4?b.max.z:b.min.z).applyAxisAngle(V(0,1,0),all.rotation.y).project(c);x=Math.max(x,Math.abs(v.x),Math.abs(v.y)*1.1);}D*=x/.86;}
    c.position.copy(dir).multiplyScalar(D).add(V(0,H*.42,0));c.lookAt(0,H*.42,0);c.updateMatrixWorld();
    st.shoot(scene,c,{lights:[{color:0xfff0e0,power:3,at:[-L*.8,L*1.3,L*1.2],to:[0,H*.4,0],size:L*.3,angle:.7},{color:mood[1],power:7,at:[-L*1.2,L*.6,-L],to:[0,H*.4,0],size:L*.15,angle:.7},{color:mood[2],power:6,at:[L*1.3,L*.6,-L*.6],to:[0,H*.4,0],size:L*.15,angle:.7}],dome:{color:0xaab4ff,power:.7},samples:40,focus:V(0,H*.4,L*.2),lens:L*.008,reach:L});
    await save(kind+'-'+i,st.finish({exposure:1.05,bloom:.35,brush:4,mix:.7,threshold:1,contrast:1.1}));}
}
// 첫 화면: 게임에서 찍은 거리(illustrate.mjs의 배경 그림) 앞에 주인공과 오토바이를 세운다. 카메라 높이와 기울기를 거리 사진과 맞춰 발이 땅에 붙는다.
// size는 '너비x높이'이고, 세로로 긴 그림(휴대폰)은 사람을 가운데로 옮긴다.
export async function title(size='1920x1080',save){
  const [w,h]=size.split('x').map(Number),tall=h>w,lib=await library(),st=new Studio(w,h),scene=new T.Scene(),{Showcase}=await import('/js/rides.js'),img=await new T.TextureLoader().loadAsync('/backdrop.png');img.colorSpace=T.SRGBColorSpace;
  const c=new T.PerspectiveCamera(58,w/h,.1,300);c.position.set(0,1.5,0);c.rotation.x=.1;c.updateMatrixWorld();c.updateProjectionMatrix();
  // 배경은 카메라에 딱 맞는 먼 판이다
  const D=60,H=2*D*Math.tan(29*Math.PI/180),ar=img.image.width/img.image.height,back=new T.Mesh(new T.PlaneGeometry(H*ar*1.04,H*1.04),new T.MeshBasicMaterial({map:img}));back.material.color.setScalar(1.55);back.position.set(0,0,-D).applyMatrix4(c.matrixWorld);back.quaternion.copy(c.quaternion);scene.add(back);
  st.env(scene,[['#ffd8e8',2.2,0,2,-4,6,3],['#28e0ff',5,-4,.8,-1,3,9],['#ff3a9a',5,4,.6,-1,3,9],['#ffe8d8',2.5,1,2,3,4,4]],0x1a1630,.8);
  const paint=coat(),X=tall?.15:1.12,Z=-2.15,hero=person(lib,{face:12,color:2},{},{time:.35});hero.root.position.set(X,0,Z);hero.root.rotation.y=-.42;scene.add(hero.root);hero.root.updateMatrixWorld(true);turn(hero,'head',-.04,.3,0);
  const bike=f=>{const g=new Showcase(lib.gfx,f).turn;g.traverse(o=>{if(o.isMesh){o.material=paint;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});return g;};
  const a=bike(5),b=new T.Box3().setFromObject(a),at=V(tall?-.5:.25,-b.min.y,-4.7);a.position.copy(at);a.rotation.y=2.55;a.scale.setScalar(1);scene.add(a);
  const wet=bike(5),ghost=coat();ghost.transparent=true;ghost.opacity=.28;ghost.depthWrite=true;wet.traverse(o=>{if(o.isMesh){o.material=ghost;o.castShadow=false;}});wet.scale.y=-1;wet.position.set(at.x,b.min.y,at.z);wet.rotation.y=2.55;scene.add(wet);
  const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.5}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const to=[X,1.4,Z];st.shoot(scene,c,{lights:[{color:0xffe6d4,power:2.7,at:[X-1.3,2.7,.1],to,size:.5,angle:.8},{color:0x28dcff,power:9,at:[X-2.4,2.3,-4.2],to,size:.3,angle:.8},{color:0xff4aa0,power:8,at:[X+2.2,2.1,-3.9],to,size:.3,angle:.8}],dome:{color:0xa8a0ff,power:.6},samples:48,focus:V(X,1.5,Z+.05),lens:.006,reach:9});
  await save('title-'+size,st.finish({exposure:1.1,bloom:.3,brush:3,mix:.6,vignette:.22}));
}
