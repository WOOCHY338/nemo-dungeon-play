// studio.js — 일러스트 작업실(브라우저 안에서 돈다. tools/illustrate.mjs가 연다).
// 빛의 자리와 눈의 자리를 조금씩 흔들어 가며 수십 번 그려 겹친다. 그래서 그림자 끝이 부드럽고, 구석이 은은히 어둡고, 먼 곳은 초점이 흐려진다.
// 겹친 그림은 붓결(쿠와하라)로 면을 정리한 뒤 색을 맞춘다.
import * as T from '/lib/three.module.js';
import { SHRINK,TEXEL } from '/js/people.js';

const V=(x,y,z)=>new T.Vector3(x,y,z),halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b);}return r;};
const QUAD='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Studio{
  constructor(w,h){
    this.w=w;this.h=h;const r=this.r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setSize(w,h,false);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NoToneMapping;r.outputColorSpace=T.LinearSRGBColorSpace;
    const t=()=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,colorSpace:T.LinearSRGBColorSpace});this.one=t();this.sum=t();this.pp=t();
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2));this.flat=new T.Scene().add(this.quad);this.ortho=new T.Camera();
    this.add=new T.ShaderMaterial({vertexShader:QUAD,fragmentShader:'varying vec2 vUv;uniform sampler2D t;uniform float k;void main(){vec4 c=texture2D(t,vUv);gl_FragColor=vec4(min(c.rgb,vec3(5.)),c.a)*k;}',uniforms:{t:{value:null},k:{value:1}},blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,depthTest:false,depthWrite:false});
  }
  // 둘레의 빛. 네온 판 몇 장을 두른 방을 구워 비침에 쓴다: [[색,세기,방향 x,y,z,크기],…]
  env(scene,panels,base=0x0a0c18,power=1){
    const room=new T.Scene();room.background=new T.Color(base);for(const [c,k,x,y,z,s,s2=s]of panels){const m=new T.Mesh(new T.PlaneGeometry(s,s2),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z).normalize().multiplyScalar(8);m.lookAt(0,0,0);room.add(m);}
    const p=new T.PMREMGenerator(this.r);scene.environment=p.fromScene(room,.02).texture;scene.environmentIntensity=power;
  }
  // lights:[{color,power,at,to,size,angle}] 넓은 빛. dome:{color,power,ground} 하늘빛(그늘진 구석을 만든다)
  shoot(scene,camera,{lights=[],dome,samples=64,focus=null,lens=0,reach=8}){
    const r=this.r,rigs=lights.map(l=>{const s=new T.SpotLight(l.color,l.power,0,l.angle??.6,.6,l.decay??0);s.castShadow=l.shadow!==false;s.shadow.mapSize.set(1024,1024);s.shadow.bias=-.0006;s.shadow.normalBias=.012;s.shadow.camera.near=.3;s.shadow.camera.far=60;scene.add(s,s.target);return s;});
    let sky=null;if(dome){sky=new T.DirectionalLight(dome.color,dome.power);sky.castShadow=true;sky.shadow.mapSize.set(1024,1024);sky.shadow.bias=-.001;sky.shadow.normalBias=.015;Object.assign(sky.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.1,far:reach*6});scene.add(sky,sky.target);}
    const eye=camera.position.clone(),aim=focus??V(0,0,0),q=camera.quaternion.clone(),right=V(1,0,0).applyQuaternion(q),up=V(0,1,0).applyQuaternion(q),fwd=V(0,0,-1).applyQuaternion(q),dist=Math.max(.1,aim.clone().sub(eye).dot(fwd));
    r.setRenderTarget(this.sum);r.setClearColor(0,0);r.clear();r.autoClear=true;
    for(let i=0;i<samples;i++){
      lights.forEach((l,k)=>{const a=halton(i+1,2)*6.283+k,d=Math.sqrt(halton(i+1,3))*(l.size??.5),f=V(...l.to).sub(V(...l.at)).normalize(),x=V(0,1,0).cross(f).normalize(),y=f.clone().cross(x);rigs[k].position.set(...l.at).addScaledVector(x,Math.cos(a)*d).addScaledVector(y,Math.sin(a)*d);rigs[k].target.position.set(...l.to);});
      if(sky){const a=halton(i+1,5)*6.283,y=1-halton(i+1,7)*(1-(dome.low??.05)),s=Math.sqrt(1-y*y);sky.target.position.copy(aim);sky.position.copy(aim).add(V(Math.cos(a)*s,y,Math.sin(a)*s).multiplyScalar(reach*2));}
      // 눈의 자리를 렌즈 크기만큼 흔들되 초점은 그대로 둔다
      const a=halton(i+1,2)*6.283,d=Math.sqrt(halton(i+1,3))*lens,ox=Math.cos(a)*d,oy=Math.sin(a)*d;camera.position.copy(eye).addScaledVector(right,ox).addScaledVector(up,oy);
      camera.setViewOffset(this.w,this.h,halton(i+1,2)-.5,halton(i+1,3)-.5,this.w,this.h);camera.updateProjectionMatrix();const P=camera.projectionMatrix;P.elements[8]-=ox*P.elements[0]/dist;P.elements[9]-=oy*P.elements[5]/dist;camera.projectionMatrixInverse.copy(P).invert();camera.updateMatrixWorld();
      r.setRenderTarget(this.one);r.setClearColor(0,0);r.clear();r.render(scene,camera);this.add.uniforms.t.value=this.one.texture;this.add.uniforms.k.value=1/samples;this.quad.material=this.add;r.autoClear=false;r.setRenderTarget(this.sum);r.render(this.flat,this.ortho);r.autoClear=true;
    }
    camera.position.copy(eye);camera.clearViewOffset();for(const s of[...rigs,sky])if(s){s.removeFromParent();s.target.removeFromParent();s.dispose();}
  }
  pass(src,dst,fragmentShader,uniforms={}){
    const m=new T.ShaderMaterial({vertexShader:QUAD,fragmentShader:'varying vec2 vUv;uniform sampler2D t;uniform vec2 px;\n'+fragmentShader,uniforms:{t:{value:src.texture??src},px:{value:new T.Vector2(1/this.w,1/this.h)},...uniforms},depthTest:false,depthWrite:false,blending:T.NoBlending});
    this.quad.material=m;this.r.setRenderTarget(dst);this.r.render(this.flat,this.ortho);this.r.setRenderTarget(null);m.dispose();
  }
  // 마무리: 번짐 → 톤 → 붓결 → 색. 투명한 바탕은 그대로 남는다.
  finish({exposure=1,bloom=.35,threshold=.9,brush=4,mix=.8,shadow=[.02,.012,.06],warm=[1.03,1,.97],sat=1.12,contrast=1.08,vignette=.25}={}){
    const t=()=>new T.WebGLRenderTarget(this.w,this.h,{type:T.HalfFloatType}),a=t(),b=t(),c=t();
    this.pass(this.sum,a,'uniform float th;void main(){vec4 c=texture2D(t,vUv);gl_FragColor=vec4(max(c.rgb-th,0.),1.);}',{th:{value:threshold}});
    for(const s of[1.5,4,10,22]){for(const d of[[1,0],[0,1]]){this.pass(d[0]?a:b,d[0]?b:a,'uniform vec2 d;void main(){vec4 c=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);c+=texture2D(t,vUv+d*px*float(i))*g;w+=g;}gl_FragColor=c/w;}',{d:{value:new T.Vector2(d[0]*s*this.w/1600,d[1]*s*this.w/1600)}});}}
    this.pass(this.sum,b,`uniform sampler2D g;uniform float e,bl;
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      void main(){vec4 c=texture2D(t,vUv);vec3 v=(c.rgb+texture2D(g,vUv).rgb*bl)*e;v=aces(v);gl_FragColor=vec4(pow(v,vec3(1./2.2)),c.a);}`,{g:{value:a.texture},e:{value:exposure},bl:{value:bloom}});
    // 결을 따라 누운 붓: 방향을 재고, 여덟 조각 가운데 가장 고른 쪽의 색을 쓴다
    this.pass(b,a,`void main(){vec3 l=vec3(.3,.59,.11);float s[9];int k=0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s[k++]=dot(texture2D(t,vUv+px*1.5*vec2(x,y)).rgb,l);
      float gx=s[2]+2.*s[5]+s[8]-s[0]-2.*s[3]-s[6],gy=s[6]+2.*s[7]+s[8]-s[0]-2.*s[1]-s[2];gl_FragColor=vec4(gx*gx,gy*gy,gx*gy,1.);}`);
    for(const d of[[1,0],[0,1]])this.pass(d[0]?a:c,d[0]?c:a,'uniform vec2 d;void main(){vec4 c=vec4(0.);float w=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)/9.);c+=texture2D(t,vUv+d*px*float(i))*g;w+=g;}gl_FragColor=c/w;}',{d:{value:new T.Vector2(...d)}});
    this.pass(b,c,`uniform sampler2D g;uniform float R,mixed;void main(){vec3 j=texture2D(g,vUv).xyz;float D=sqrt((j.x-j.y)*(j.x-j.y)+4.*j.z*j.z),l1=.5*(j.x+j.y+D),l2=.5*(j.x+j.y-D);vec2 v=vec2(l1-j.x,-j.z);v=length(v)>1e-6?normalize(v):vec2(0.,1.);float an=(l1+l2)>1e-6?(l1-l2)/(l1+l2):0.,A=1.+an;mat2 M=mat2(v.x,v.y,-v.y,v.x);
      vec4 own=texture2D(t,vUv);vec3 tot=vec3(0.);float W=0.;for(int s=0;s<8;s++){float a=float(s)*.7853982;vec3 m=vec3(0.),q=vec3(0.);float n=0.;for(int i=0;i<3;i++)for(int k=1;k<=5;k++){float b=a+(float(i)-1.)*.26,rr=R*float(k)/5.;vec2 o=M*(vec2(cos(b),sin(b))*rr*vec2(A,1./A));vec4 c=texture2D(t,vUv+o*px);float w=exp(-rr*rr/(R*R)*1.2)*(c.a+.001);m+=c.rgb*w;q+=c.rgb*c.rgb*w;n+=w;}m/=n;q=abs(q/n-m*m);float w=1./(1.+pow(900.*(q.r+q.g+q.b),4.));tot+=m*w;W+=w;}
      gl_FragColor=vec4(mix(own.rgb,tot/max(W,1e-6),mixed*step(1e-6,W)),own.a);}`,{g:{value:a.texture},R:{value:brush},mixed:{value:mix}});
    this.r.setRenderTarget(null);this.r.setClearColor(0,0);this.r.clear();
    this.pass(c,null,`uniform vec3 sh,wa;uniform float sat,con,vig;void main(){vec4 c=texture2D(t,vUv);vec3 b=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*.25,v=c.rgb+(c.rgb-b)*.55;
      float l=dot(v,vec3(.3,.59,.11));v=mix(vec3(l),v,sat);v=(v-.5)*con+.5;v*=mix(vec3(1.),wa,l);v+=sh*(1.-l)*(1.-l);vec2 q=vUv-.5;v*=1.-vig*smoothstep(.25,.8,length(q));gl_FragColor=vec4(clamp(v,0.,1.),c.a);}`,{sh:{value:V(...shadow)},wa:{value:V(...warm)},sat:{value:sat},con:{value:contrast},vig:{value:vignette}});
    const url=this.r.domElement.toDataURL('image/png');for(const x of[a,b,c])x.dispose();return url;
  }
}
// 재질마다의 결. 살갗은 빛이 안으로 스며 그늘 경계가 붉고, 머리카락은 가닥이 흐르고, 옷은 올이 보인다.
const GRAIN=`float nwH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nwN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(nwH(i),nwH(i+vec3(1,0,0)),f.x),mix(nwH(i+vec3(0,1,0)),nwH(i+vec3(1,1,0)),f.x),f.y),mix(mix(nwH(i+vec3(0,0,1)),nwH(i+vec3(1,0,1)),f.x),mix(nwH(i+vec3(0,1,1)),nwH(i+vec3(1,1,1)),f.x),f.y),f.z);}
varying vec3 vOwn;
`;
export function grained(m,kind,{skin=0,lift=1,own='position/8192.'}={}){
  m.shadowSide=T.DoubleSide;m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vOwn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOwn='+own+';');
    let f=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*='+lift.toFixed(2)+';'+({
      hair:'vec3 hq=vOwn-vec3(0.,1.70,-.02);float ha=atan(hq.x,hq.z),hs=nwN(vec3(ha*34.+nwN(vOwn*18.)*2.2,vOwn.y*9.,length(hq.xz)*30.)),hb=nwN(vec3(ha*95.+nwN(vOwn*18.)*6.,vOwn.y*14.,2.));diffuseColor.rgb*=.5+.75*hs*hs+.5*hb*hb;',
      cloth:'float cw=nwN(vOwn*vec3(520.,520.,520.)),cf=nwN(vOwn*vec3(22.,9.,22.));diffuseColor.rgb*=.78+.22*cw+.3*(cf-.4);',skin:'float sw=nwN(vOwn*160.);diffuseColor.rgb*=.95+.08*sw;vec3 tq=diffuseColor.rgb*vColor.rgb;float tl=min(tq.r,min(tq.g,tq.b)),th=max(tq.r,max(tq.g,tq.b));if(vOwn.y<1.625&&tl>th*.8&&th>.3)diffuseColor.rgb*=.25;',metal:'float mw=nwN(vOwn*vec3(14.,3.,14.));diffuseColor.rgb*=.8+.35*mw;'}[kind]??'')+'\n')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+({hair:'roughnessFactor=mix(.28,.62,hb);',cloth:'roughnessFactor=clamp(roughnessFactor+.22*(cf-.5)+.12*(cw-.5),.12,1.);',skin:'roughnessFactor=clamp(roughnessFactor+.16*(sw-.5),.2,1.);',metal:'roughnessFactor=clamp(roughnessFactor+.3*(mw-.5),.08,1.);'}[kind]??''))
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(kind==='hair'?'totalEmissiveRadiance+=diffuseColor.rgb*.16;':''))
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+({hair:'normal=normalize(normal+(hs-.5)*.55*normalize(cross(normal,vec3(0.,1.,.001))));',cloth:'{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float h0=cf*.006+cw*.0006;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);vec3 gr=sign(de)*(dFdx(h0)*r1+dFdy(h0)*r2);normal=normalize(abs(de)*normal-gr);}'}[kind]??''));
    if(skin)f=f.replace('#include <lights_physical_pars_fragment>',()=>T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`float nwW=dot(geometryNormal,directLight.direction);vec3 irradiance=mix(vec3(dotNL),vec3(saturate((nwW+.32)/1.32),saturate((nwW+.13)/1.13),saturate((nwW+.08)/1.08)),${skin.toFixed(2)})*directLight.color;`));
    s.fragmentShader=f.replace('#include <common>','#include <common>\n'+GRAIN);};
  m.customProgramCacheKey=()=>'grain'+kind+skin+lift+own;return m;
}
// 사람 하나를 작업실 재질로 세운다. 머리, 머리카락, 몸이 저마다 다른 재질이다.
export function person(lib,look,gear={},{clip='idle',time=.3,tone=0}={}){
  const P=lib.people,a=lib.actor('player');let args=null;const pack=P.pack;P.pack=function(...x){args=x;return pack.apply(this,x);};P.made.clear();lib.applyAppearance(a,look,gear,tone);P.pack=pack;a.sample(clip,time);
  const [names,lights,colors,h,girl]=args,root=a.root,skeleton=a.outfit.solid.skeleton;a.outfit.solid.visible=a.outfit.glow.visible=false;
  const put=(list,material,glow)=>{if(!list.length)return;const s=pack.call(P,list,[],colors,h,girl),g=glow?s.glow[0]:s.solid[0];if(!g.index.count)return;const m=new T.SkinnedMesh(g,material);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.bind(skeleton,SHRINK);root.add(m);return m;};
  const mat=(o,kind,skin=0)=>grained(new T.MeshPhysicalMaterial({vertexColors:true,map:P.map,...o}),kind,{skin,lift:TEXEL}),lit=new T.MeshBasicMaterial({vertexColors:true});lit.color.setScalar(3.2);
  const pick=re=>names.filter(n=>re.test(n)),glows=[...names,...lights];
  put(pick(/^head/),mat({roughness:.46,clearcoat:.12,clearcoatRoughness:.35,specularIntensity:.55},'skin',.9));put(pick(/^hair/),mat({roughness:.34,sheen:.6,sheenRoughness:.4,sheenColor:0x8a90ff,specularIntensity:.9,side:T.DoubleSide},'hair'));put(pick(/^body/),mat({roughness:.52,metalness:.08,clearcoat:.25,clearcoatRoughness:.4},'cloth',.25));put(lights,mat({roughness:.4},'metal'));
  put(glows,lit,true);root.updateMatrixWorld(true);return a;
}
// 뼈를 조금 돌린다(모델 좌표 기준)
export function turn(a,name,x=0,y=0,z=0){const b=a.outfit.bones[a.outfit.people.bones.indexOf(name)],p=b.parent.getWorldQuaternion(new T.Quaternion()),q=new T.Quaternion().setFromEuler(new T.Euler(x,y,z));b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));a.root.updateMatrixWorld(true);}
// 초점이 나간 네온 거리(얼굴 그림의 뒤)
export function bokeh(seed,hue,{w=14,h=9,z=-9}={}){
  let s=seed*9301+49297;const rnd=()=>(s=(s*9301+49297)%233280)/233280,c=document.createElement('canvas');c.width=1024;c.height=660;const g=c.getContext('2d'),k=g.createLinearGradient(0,0,0,660);k.addColorStop(0,`hsl(${hue+20} 62% 9%)`);k.addColorStop(.55,`hsl(${hue} 58% 20%)`);k.addColorStop(1,`hsl(${hue-30} 50% 7%)`);g.fillStyle=k;g.fillRect(0,0,1024,660);
  for(let i=0;i<22;i++){const x=rnd()*1024,b=40+rnd()*110,t=rnd()*300;g.fillStyle=`hsl(${hue+rnd()*30} 45% ${5+rnd()*10}%)`;g.fillRect(x,t,b,660);for(let n=0;n<14;n++)if(rnd()<.6){g.fillStyle=`hsl(${[hue+150,45,190,325][rnd()*4|0]} 95% ${45+rnd()*25}%)`;g.globalAlpha=.35+rnd()*.65;g.fillRect(x+rnd()*b*.8,t+20+rnd()*500,6+rnd()*22,4+rnd()*40);g.globalAlpha=1;}}
  for(let i=0;i<46;i++){const x=rnd()*1024,y=200+rnd()*380,r=7+rnd()*24,q=[hue+150,45,190,325,hue][rnd()*5|0];g.globalAlpha=.25+rnd()*.5;g.fillStyle=`hsl(${q} 95% 62%)`;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalAlpha*=.9;g.strokeStyle=`hsl(${q} 100% 78%)`;g.lineWidth=2;g.stroke();}g.globalAlpha=1;
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:m}));p.material.color.setScalar(1.5);p.position.set(0,1.6,z);return p;
}
export { T,V };
