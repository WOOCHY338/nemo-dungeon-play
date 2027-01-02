// meadow.js — 바람에 눕는 풀밭과 들꽃, 나무에 돋은 잎, 풀밭의 바위. 실제로 그려진 땅(청크 메시)의 잔디 면 위에 포기를 심어서 비탈에서도 뜨거나 묻히지 않는다.
// 포기 하나는 잎 여러 장이고, 흔들림·밟힘·멀어지며 작아지는 것은 모두 셰이더가 한다. 청크 하나에 그리기 한 번이다.
import * as T from '../lib/three.module.js';
import { HANDHELD } from './device.js';
import { CHUNK, normalShade } from './world.js';
import { AIR, GRASS, LEAVES, SPRUCE_LEAVES } from './blocks.js';
import { roadDistance, VERGE } from '../shared/roads.js';
import { highwayHits } from '../shared/highway.js';
const LOOK={high:HANDHELD?{reach:38,per:5.5,blades:5,leaf:1.7}:{reach:48,per:7,blades:7,leaf:2.2},basic:{reach:28,per:2.4,blades:4,leaf:1}};
const hash=(x,z,k)=>{let h=Math.imul(x*73856093^z*19349663^k*83492791,0x5bd1e995);h^=h>>>13;h=Math.imul(h,0x5bd1e995);return((h^h>>>15)>>>0)/4294967296;};

// 잎 뭉치: 마름모 잎 네 장이 사방으로 벌어진다. position=(폭, 길이 0~1, 0)
function sprig(){
  const p=[],l=[],n=[],ix=[];
  for(let i=0;i<4;i++){const leaf=[i*1.571+hash(i,1,1),.55+.35*hash(i,2,2),.75+.4*hash(i,3,3),0],b=p.length/3;for(const [x,y]of[[0,0],[-.15,.5],[.15,.5],[0,1]]){p.push(x,y,0);l.push(...leaf);n.push(0,1,0);}ix.push(b,b+2,b+1,b+1,b+2,b+3);}
  return {position:new T.Float32BufferAttribute(p,3),normal:new T.Float32BufferAttribute(n,3),aLeaf:new T.Float32BufferAttribute(l,4),index:new T.Uint16BufferAttribute(ix,1)};
}
const LEAF_PARS='attribute vec3 aOut;\n',LEAF=`#include <begin_vertex>
{ float seed=fract(aAt.w*7.13),far=distance(aAt.xyz,uEyeAt),keep=1.0-smoothstep(uReach*.68,uReach,far+seed*6.0),turn=aLeaf.x+aAt.w*6.283,h=position.y;
  vec3 up=aOut,a=normalize(abs(up.y)<.9?cross(up,vec3(0.0,1.0,0.0)):vec3(1.0,0.0,0.0)),b=cross(up,a),fan=a*cos(turn)+b*sin(turn),way=normalize(up*(1.0-aLeaf.y*.55)+fan*aLeaf.y+vec3(0.0,-.18,0.0)),side=normalize(cross(way,up)+vec3(1e-4));
  float gust=nwGust(aAt.xz),size=.58*aLeaf.z*keep*(.8+.5*seed);
  transformed=aAt.xyz-up*.1+(way*h+side*position.x*(1.0+far*.02))*size+vec3(.83,-.12,.55)*(gust*.1+.035*sin(uWind*3.7+seed*40.0+turn))*h*keep;
  vBlade=vec3(h*.8+.2*seed,gust,0.0);vTone=aTone; }`,LEAF_FRAG=`{ vec3 c=mix(mix(vec3(.09,.012,.16),mix(vec3(.58,.05,.30),vec3(.24,.07,.52),smoothstep(.2,.9,vBlade.y)),vBlade.x),mix(vec3(.012,.07,.15),vec3(.05,.42,.52),vBlade.x),vTone.y);
  diffuseColor.rgb=(c+vec3(.16,.05,.16)*vBlade.x*smoothstep(.6,1.0,vBlade.y))*vTone.x*uTint; }`;
// 포기 모양. aLeaf=(뿌리 x, 뿌리 z, 방향, 키), position=(폭, 높이 0~1, 꽃잎이면 1)
function tuft(blades){
  const p=[],l=[],n=[],ix=[];
  const vert=(x,y,z,leaf)=>{p.push(x,y,z);l.push(...leaf);n.push(0,1,0);return p.length/3-1;};
  for(let i=0;i<blades;i++){
    const a=i/blades*6.283+hash(i,3,1),r=.1+.24*hash(i,5,2),leaf=[Math.cos(a)*r,Math.sin(a)*r,a+1.2*hash(i,7,3),.72+.5*hash(i,9,4)];
    const v=[vert(-.045,0,0,leaf),vert(.045,0,0,leaf),vert(-.034,.5,0,leaf),vert(.034,.5,0,leaf),vert(0,1,0,leaf)];ix.push(v[0],v[1],v[2],v[2],v[1],v[3],v[2],v[3],v[4]);
  }
  // 꽃 한 송이: 들꽃 포기에서만 펴지고 나머지에서는 한 점으로 접힌다
  const leaf=[0,0,.4,1.12],c=vert(0,1,1,leaf),ring=Array.from({length:10},(_,i)=>{const r=i%2?.026:.07;return vert(Math.cos(i*.6283)*r,1+Math.sin(i*.6283)*r,.75,leaf);});ix.unshift(...ring.flatMap((v,i)=>[c,v,ring[(i+1)%10]])); // 꽃을 맨 앞에 두어, 먼 포기는 뒤쪽 잎부터 덜 그린다
  return {position:new T.Float32BufferAttribute(p,3),normal:new T.Float32BufferAttribute(n,3),aLeaf:new T.Float32BufferAttribute(l,4),index:new T.Uint16BufferAttribute(ix,1)};
}
const VERT_PARS=`attribute vec4 aLeaf;attribute vec4 aAt;attribute vec2 aTone;uniform float uWind,uReach;uniform vec3 uFoot,uEyeAt;varying vec3 vBlade;varying vec2 vTone;
float nwGust(vec2 p){float a=dot(p,vec2(.83,.55));return .55+.45*sin(a*.32-uWind*1.5+sin(dot(p,vec2(-.11,.17)))*1.7);}
`;
const VERT=`#include <begin_vertex>
{ float seed=fract(aAt.w*7.13),turn=aLeaf.z+aAt.w*6.283,far=distance(aAt.xyz,uEyeAt);
  float flower=step(.955,seed),petal=step(.5,position.z),keep=1.0-smoothstep(uReach*.68,uReach,far+seed*6.0);
  float tall=aLeaf.w*(.44+.42*aTone.y+.2*seed)*keep,h=position.y,wide=(1.0+far*.06)*keep*mix(1.0,flower,petal);
  vec2 side=vec2(cos(turn),sin(turn)),front=vec2(-side.y,side.x),root=aAt.xz+mat2(cos(seed*6.3),sin(seed*6.3),-sin(seed*6.3),cos(seed*6.3))*aLeaf.xy*(.6+.4*keep);
  if(petal>.5){vec2 eye=normalize(uEyeAt.xz-aAt.xz+vec2(1e-4));side=vec2(-eye.y,eye.x);}
  float gust=nwGust(root),bend=h*h;
  vec2 lean=front*(.22+.16*seed)*bend*tall+vec2(.83,.55)*(gust*.42+.07*sin(uWind*4.3+seed*40.0+turn))*bend*tall;
  vec2 away=root-uFoot.xz;float near=1.0-smoothstep(.25,1.15,length(away));near*=1.0-smoothstep(.6,1.6,abs(aAt.y-uFoot.y));lean+=normalize(away+vec2(1e-4))*near*.55*h;
  transformed=vec3(root.x+side.x*position.x*wide+lean.x,aAt.y-.03+min(h,1.0)*tall*(1.0-.35*gust*bend*.6)*(1.0-near*.6)+(petal>.5?(h-1.0)*keep*flower:0.0),root.y+side.y*position.x*wide+lean.y);
  vBlade=vec3(h,gust,position.z*flower);vTone=vec2(aTone.x,fract(seed*53.0)); }`;
const FRAG_PARS='varying vec3 vBlade;varying vec2 vTone;\n';
const FRAG=`{ float h=min(vBlade.x,1.0); vec3 root=vec3(.012,.075,.10),tip=mix(vec3(.03,.30,.34),vec3(.20,.13,.46),vTone.y*.9);
  vec3 c=mix(root,tip,h*h)+mix(vec3(.02,.26,.28),vec3(.34,.05,.30),vTone.y)*h*h*smoothstep(.68,1.0,vBlade.y); // 바람결을 따라 끝이 빛난다
  if(vBlade.z>.5)c=(vTone.y<.34?vec3(.10,.95,1.0):vTone.y<.67?vec3(1.0,.10,.50):vec3(1.0,.78,.08))*mix(.62,1.15,smoothstep(.74,.9,vBlade.z))+vec3(1.0,.9,.6)*smoothstep(.91,.95,vBlade.z);
  diffuseColor.rgb=c*vTone.x*uTint;
  GLOW }`;

export class Meadow{
  constructor({scene,world,gfx}){
    Object.assign(this,{world,gfx});this.root=new T.Group();this.root.name='meadow';this.root.matrixAutoUpdate=false;scene.add(this.root);this.patches=new Map();this.rocks=null;fetch(new URL('../assets/models/rocks.json',import.meta.url)).then(r=>r.json()).then(r=>{this.rocks=Object.values(r);for(const k of[...this.patches.keys()])this.drop(k);}).catch(()=>{});
    this.uniforms={uWind:{value:0},uReach:{value:40},uFoot:{value:new T.Vector3()},uEyeAt:{value:new T.Vector3()},uTint:{value:new T.Color(1,1,1)}};
    this.tile=world.faceTile[GRASS][3];this.leafTiles=[world.faceTile[LEAVES][3],world.faceTile[SPRUCE_LEAVES][3]];this.sprig=sprig();this.shapes=Object.fromEntries(Object.entries(LOOK).map(([k,v])=>[k,tuft(v.blades)]));
    this.materials={high:this.dress(gfx.litMaterial({side:T.DoubleSide},null),'high'),basic:this.dress(new T.MeshBasicMaterial({side:T.DoubleSide}),'basic'),
      highLeaf:this.dress(gfx.litMaterial({side:T.DoubleSide},null),'high',true),basicLeaf:this.dress(new T.MeshBasicMaterial({side:T.DoubleSide}),'basic',true),highRock:gfx.litMaterial({vertexColors:true,flatShading:false},null),basicRock:new T.MeshBasicMaterial({vertexColors:true})};
  }
  dress(m,name,leaf=false){
    const before=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey.bind(m),u=this.uniforms;
    m.onBeforeCompile=s=>{if(name==='high')before(s);Object.assign(s.uniforms,u);
      s.vertexShader=s.vertexShader.replace('#include <common>',()=>'#include <common>\n'+VERT_PARS+(leaf?LEAF_PARS:'')).replace('#include <begin_vertex>',()=>leaf?LEAF:VERT);if(leaf)s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=aOut;');
      // 알파는 화면에 보이지 않고, 잎마다 외곽선이 생기지 않게 ink.js에 알리는 표시로만 쓴다
      s.fragmentShader=s.fragmentShader.replace('#include <common>',()=>'#include <common>\nuniform vec3 uTint;\n'+FRAG_PARS).replace('#include <map_fragment>',()=>(leaf?LEAF_FRAG:FRAG.replace('GLOW',name==='high'?'totalEmissiveRadiance+=vBlade.z>.5?c*.6:mix(vec3(.0,.20,.24),vec3(.26,.02,.20),vTone.y)*pow(h,3.0)*smoothstep(.6,1.0,vBlade.y)*.55;':''))+'\nif(!gl_FrontFacing'+(leaf?'':'&&vBlade.z<.5')+')diffuseColor.rgb*='+(leaf?'.74':'.8')+';').replace('nwN *= gl_FrontFacing ? 1.0 : - 1.0;','') /* 잎 뒷면도 햇빛이 비쳐 든다 */.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=.4;');};
    m.customProgramCacheKey=()=>'nw-meadow-'+name+leaf+(name==='high'?key():'');return m;
  }
  // 땅 메시에서 네 모서리가 모두 잔디이고 위를 보는 면을 골라 포기 자리를 정한다. 섞인 순서로 담아서 앞에서부터 일부만 그려도 고르다.
  seed(mesh,{per,leaf}){
    const leaves=[],rocks=[],g=mesh.geometry,p=g.attributes.position?.array,n=g.attributes.normal?.array,mix=g.attributes.nwMix?.array,col=g.attributes.color?.array,t=this.tile,out=[];if(!p||!mix)return null;
    for(let v=0,c=p.length/3;v<c;v+=4){
      const kind=this.leafTiles.indexOf(mix[v*4]);if(kind>=0){this.sprout(p,n,col,v,kind,leaf,leaves);continue;}
      if(mix[v*4]!==t||mix[v*4+1]!==t||mix[v*4+2]!==t||mix[v*4+3]!==t)continue;let up=127;for(let i=0;i<4;i++)up=Math.min(up,n[(v+i)*4+1]);if(up<88)continue;
      const x=p[v*3],y=p[v*3+1],z=p[v*3+2],cx=Math.floor((x+p[v*3+3]+p[v*3+6]+p[v*3+9])/4),cz=Math.floor((z+p[v*3+5]+p[v*3+8]+p[v*3+11])/4);
      const way=roadDistance(cx+.5,cz+.5);if(way<VERGE+1.4)continue;if(this.world.getBlock(cx,Math.floor(y+.55),cz)!==AIR)continue;if(highwayHits(cx+.5,cz+.5,9).some(o=>o.d<o.way.half+2.2&&Math.abs(o.way.smooth(o.s)-y)<2.5))continue;
      const lush=.5+.5*Math.sin(cx*.13+Math.sin(cz*.09)*2)*Math.cos(cz*.11+Math.sin(cx*.07)*1.6),many=per*(.55+.75*lush);
      if(hash(cx,cz,77)<.006+.01*(1-lush))rocks.push([cx+.5,(y+p[v*3+4]+p[v*3+7]+p[v*3+10])/4,cz+.5,hash(cx,cz,78),Math.min(1,col[v*3])]);
      for(let k=0;k<Math.floor(many+hash(cx,cz,91));k++){
        // 면의 네 꼭짓점 사이 아무 데나
        const a=hash(cx,cz,k*3+1),b=hash(cx,cz,k*3+2),w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],at=[0,0,0];let lit=0;for(let i=0;i<4;i++){for(let j=0;j<3;j++)at[j]+=p[(v+i)*3+j]*w[i];lit+=col[(v+i)*3]*w[i];}
        out.push([at[0],at[1],at[2],hash(cx,cz,k*3+3),Math.min(1,lit),lush,hash(cx,cz,k+50)]);
      }
    }
    out.sort((a,b)=>a[6]-b[6]);leaves.sort((a,b)=>a[6]-b[6]);return {grass:out,leaves,rocks};
  }
  sprout(p,n,col,v,kind,per,out){
    const mid=[0,0,0];for(let i=0;i<4;i++)for(let j=0;j<3;j++)mid[j]+=p[(v+i)*3+j]/4;const X=Math.floor(mid[0]*2),Z=Math.floor(mid[2]*2),Y=Math.floor(mid[1]*2)*7;
    for(let k=0;k<Math.floor(per+hash(X,Z,Y+90));k++){const a=hash(X,Z,Y+k*3+1),b=hash(X,Z,Y+k*3+2),w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],at=[0,0,0],d=[0,0,0];let lit=0;
      for(let i=0;i<4;i++){for(let j=0;j<3;j++){at[j]+=p[(v+i)*3+j]*w[i];d[j]+=n[(v+i)*4+j]*w[i];}lit+=col[(v+i)*3]*w[i];}const l=Math.hypot(...d)||1,o=d.map(x=>x/l),s=normalShade(...o);out.push([...at,hash(X,Z,Y+k+5),Math.min(1,lit/s*(.72+.28*s)),kind,hash(X,Z,Y+k+50),...o]);}
  }
  plant(ch,name){
    const found=this.seed(ch.mesh,LOOK[name]);if(!found)return [];
    return [this.field(ch,found.grass,this.shapes[name],this.materials[name]),this.field(ch,found.leaves,this.sprig,this.materials[name+'Leaf']),this.stones(found.rocks,this.materials[name+'Rock'])].filter(Boolean);
  }
  field(ch,spots,shape,material){
    if(!spots.length)return null;const g=new T.InstancedBufferGeometry(),many=spots.length;for(const k of['position','normal','aLeaf'])g.setAttribute(k,shape[k]);g.setIndex(shape.index);
    const at=new Float32Array(many*4),tone=new Float32Array(many*2),out=spots[0].length>7?new Int8Array(many*4):null;let lo=1e9,hi=-1e9;
    spots.forEach((s,i)=>{for(let j=0;j<4;j++)at[i*4+j]=s[j];tone[i*2]=s[4];tone[i*2+1]=s[5];if(out)for(let j=0;j<3;j++)out[i*4+j]=s[7+j]*127;lo=Math.min(lo,s[1]);hi=Math.max(hi,s[1]);});
    g.setAttribute('aAt',new T.InstancedBufferAttribute(at,4));g.setAttribute('aTone',new T.InstancedBufferAttribute(tone,2));if(out)g.setAttribute('aOut',new T.InstancedBufferAttribute(out,4,true));g.instanceCount=many;
    const x=(ch.cx+.5)*CHUNK,z=(ch.cz+.5)*CHUNK;g.boundingSphere=new T.Sphere(new T.Vector3(x,(lo+hi)/2,z),Math.hypot(CHUNK*.75,(hi-lo)/2+1));
    const m=new T.Mesh(g,material);m.matrixAutoUpdate=false;m.renderOrder=400;m.userData.total=many;this.root.add(m);return m;
  }
  // 바위는 모양이 여러 가지라 청크마다 한 덩어리로 합친다
  stones(list,material){
    if(!list.length||!this.rocks)return null;const p=[],n=[],c=[],ix=[],tint=new T.Color();
    for(const [x,y,z,r,lit]of list){const s=this.rocks[r*997%1*this.rocks.length|0],size=.28+.62*(r*31%1)**2,a=r*6.283,cos=Math.cos(a),sin=Math.sin(a),b=p.length/3;
      for(let i=0;i<s.p.length;i+=3){p.push(x+(s.p[i]*cos+s.p[i+2]*sin)*size,y-.06+s.p[i+1]*size,z+(s.p[i+2]*cos-s.p[i]*sin)*size);n.push(s.n[i]*cos+s.n[i+2]*sin,s.n[i+1],s.n[i+2]*cos-s.n[i]*sin);tint.setRGB(s.c[i]/255*.62,s.c[i+1]/255*.6,s.c[i+2]/255*.95,T.SRGBColorSpace);c.push(tint.r*lit,tint.g*lit,tint.b*lit);}for(const i of s.i)ix.push(b+i);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeBoundingSphere();
    const m=new T.Mesh(g,material);m.matrixAutoUpdate=false;m.renderOrder=399;this.root.add(m);return m;
  }
  drop(key){for(const m of this.patches.get(key)?.meshes??[]){this.root.remove(m);for(const k of['position','normal','aLeaf'])if(m.userData.total)m.geometry.deleteAttribute(k);if(m.userData.total)m.geometry.setIndex(null);m.geometry.dispose();}this.patches.delete(key);}
  // slim: 화면이 느릴수록 1에서 작아진다. 멀리 있는 포기부터 줄인다.
  update(dt,eye,foot,slim=1){
    const on=!this.gfx.indoor,name=this.gfx.quality==='high'?'high':'basic',look=LOOK[name],u=this.uniforms;this.root.visible=on;if(!on)return;
    u.uWind.value=(u.uWind.value+dt)%3600;u.uReach.value=look.reach*(.7+.3*slim);u.uFoot.value.copy(foot);u.uEyeAt.value.copy(eye);if(name==='basic')u.uTint.value.copy(this.world.matOpaque.color);else u.uTint.value.setRGB(1,1,1);this.materials.basicRock.color.copy(u.uTint.value);
    const reach=u.uReach.value,cx=Math.floor(eye.x/CHUNK),cz=Math.floor(eye.z/CHUNK),span=Math.ceil(reach/CHUNK);let work=null,best=1e9;
    for(const [key,p]of this.patches)if(p.name!==name||Math.abs(p.ch.cx-cx)>span+1||Math.abs(p.ch.cz-cz)>span+1)this.drop(key);
    for(let z=cz-span;z<=cz+span;z++)for(let x=cx-span;x<=cx+span;x++){
      const dx=Math.max(0,Math.abs((x+.5)*CHUNK-eye.x)-8),dz=Math.max(0,Math.abs((z+.5)*CHUNK-eye.z)-8),d=Math.hypot(dx,dz),key=x+','+z,p=this.patches.get(key);
      if(d>reach){for(const m of p?.meshes??[])m.visible=false;continue;}
      const ch=this.world.chunks.get(key);if(p&&p.of===ch?.mesh){const k=d<8?1:Math.max(.22,1-(d-8)/reach*1.5);for(const m of p.meshes){m.visible=true;m.renderOrder=400+d; /* 가까운 것부터 그려 뒤에 가려질 잎은 칠하지 않는다 */if(m.userData.total)m.geometry.instanceCount=Math.ceil(m.userData.total*k*(d<8?.75+.25*slim:.45+.55*slim));if(m.material===this.materials[name])m.geometry.setDrawRange(0,18+9*Math.min(look.blades,d<10?7:d<24?5:3));}continue;}
      if(ch?.mesh&&d<best){best=d;work={key,ch};}
    }
    if(work){this.drop(work.key);this.patches.set(work.key,{ch:work.ch,of:work.ch.mesh,name,meshes:this.plant(work.ch,name)});} // 한 프레임에 한 청크씩만 심는다
  }
}
