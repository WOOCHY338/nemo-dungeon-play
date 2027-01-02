// ink.js — 다 그린 장면에 거는 화면 효과. 고화질에서는 만화 외곽선, 건물 안쪽 그늘(AO), 먼 안개와 빛줄기, 블룸을 한 번에 섞는다.
// 외곽선: 평평한 면에서는 깊이 버퍼 값(1/거리의 1차식)이 화면에서 곧게 변하므로, 이웃 값과의 두 번째 차이가 0이 아니면 모서리나 윤곽이다.
// 가볍게 하는 법: 그늘과 안개는 1/3 크기 그림 한 장에, 블룸은 1/4보다 작은 그림에 그린다. 그래도 느리면 장면을 조금 작게 그려 늘린다(Pace).
import { HANDHELD } from './device.js';
import * as T from '../lib/three.module.js';
import { SHADOW_GLSL } from './lighting.js';
const KEY='nd_ink',LOW=HANDHELD?1/4:1/3;
const VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const DEPTH='uniform highp sampler2D uDepth;uniform float uNear,uFar;float inv(vec2 uv){return 1.0/uNear-texture2D(uDepth,uv).x*(1.0/uNear-1.0/uFar);}\n';
const FRAG=`uniform sampler2D uColor;uniform vec2 uTexel;uniform float uAngle,uFogNear,uFogFar,uLine;varying vec2 vUv;
${DEPTH}
#ifdef FULL
uniform sampler2D uLow,uGlow;uniform vec2 uLowSize;uniform vec3 uFogColor,uShaft;
// 작은 그림을 늘릴 때 거리가 비슷한 칸을 더 믿는다. 그래야 물체 테두리에 안개가 번지지 않는다.
vec4 lowAt(float z){float s=sqrt(min(z,200.0)/200.0);vec4 one=texture2D(uLow,vUv);if(abs(one.a-s)<.0035)return one; // 둘레가 모두 같은 거리면 한 번만 읽어도 같다
  vec2 p=vUv*uLowSize-.5,b=floor(p),f=p-b;vec4 sum=vec4(0.0);float all=0.0;
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec4 q=texture2D(uLow,(b+vec2(float(i),float(j))+.5)/uLowSize);float k=((i==1?f.x:1.0-f.x)*(j==1?f.y:1.0-f.y)+.04)/(.004+abs(q.a-s));sum+=q*k;all+=k;}return sum/all;}
#endif
void main(){
  vec4 own=texture2D(uColor,vUv);vec3 col=own.rgb;float w=inv(vUv);vec2 x=vec2(uTexel.x,0.0),y=vec2(0.0,uTexel.y);
  float l=inv(vUv-x),r=inv(vUv+x),u=inv(vUv+y),d=inv(vUv-y);
  float bend=max(abs(l+r-2.0*w),abs(u+d-2.0*w))/w;
  // 비스듬히 누운 면(언덕, 길)은 한 점 사이의 거리 차이가 커서 윤곽처럼 보인다. 앞뒤 면의 기울기를 넘어 뚝 끊긴 곳만 윤곽으로 본다.
  float a=abs(l-w),b=abs(r-w),c=abs(u-w),e=abs(d-w),k=0.0,wide=max(max(a,b),max(c,e))/w;
  // 가까운 쪽이 이웃이면 그 거리로 옅어진다. 하늘과 맞닿은 윤곽도 물체의 거리를 따른다.
  float z=1.0/max(w,max(max(l,r),max(u,d)));
  // 선이 생길 수 없는 점(화면의 대부분)은 더 읽지 않는다
  if(z<55.0&&(wide>.014||bend>1.3*uAngle)){
    float cut=max(max(a-1.6*max(b,abs(inv(vUv-x*2.0)-l)),b-1.6*max(a,abs(inv(vUv+x*2.0)-r))),max(c-1.6*max(e,abs(inv(vUv+y*2.0)-u)),e-1.6*max(c,abs(inv(vUv-y*2.0)-d))))/w;
    float line=smoothstep(.014,.045,cut),crease=smoothstep(1.3,2.2,bend/uAngle)*.03*(1.0-smoothstep(.006,.016,wide)),fade=1.0-smoothstep(uFogNear,uFogFar*.96,z);
    k=max(line*.13*(1.0-smoothstep(14.0,55.0,z)),crease*(1.0-smoothstep(10.0,32.0,z)))*fade*uLine; // 먼 곳의 선은 뭉쳐서 까맣게 보이므로 지운다
    // 풀잎(meadow.js가 알파로 표시한다)에는 선을 긋지 않는다
    if(k>.01)k*=step(.7,min(own.a,min(min(texture2D(uColor,vUv-x).a,texture2D(uColor,vUv+x).a),min(texture2D(uColor,vUv-y).a,texture2D(uColor,vUv+y).a))));
  }
  #ifdef FULL
  vec4 low=lowAt(1.0/w);float top=max(col.r,max(col.g,col.b));
  col*=mix(low.r,1.0,max(smoothstep(.62,.95,top),own.a<.7?.7:0.0)); // 스스로 빛나는 것은 그늘지지 않는다
  #endif
  col=mix(col,col*vec3(.3,.32,.4),k); // 검은 선 대신 제 색을 짙게 한 옅은 테두리
  #ifdef FULL
  col=mix(col,uFogColor,low.g*.82)+uShaft*low.b;
  vec3 glow=texture2D(uGlow,vUv).rgb;col=1.0-(1.0-min(col,1.0))*(1.0-min(glow,1.0));
  #endif
  // 색 보정: 영화처럼 밝은 곳은 부드럽게 눌러 하얗게 타지 않게 하고, 어두운 곳은 깊게 가라앉힌다. 그늘은 청록, 불빛은 따뜻한 쪽으로 민다.
  float lum=dot(col,vec3(.3,.59,.11));col=mix(vec3(lum),col,1.04);col+=mix(vec3(-.012,.006,.02),vec3(.03,.008,-.012),smoothstep(.06,.7,lum))*(1.0-smoothstep(.8,1.0,lum));
  col=clamp(col,0.0,1.0);col=mix(col,col*col*(3.0-2.0*col),.62);vec2 q=vUv-.5;col*=1.0-smoothstep(.25,.95,dot(q,q)*1.9)*.42;
  gl_FragColor=vec4(col,1.0);
}`;
// 번진 빛 셋을 작은 그림 한 장으로 합친다. 마지막 단계가 점마다 세 번 읽지 않고 한 번만 읽는다.
const GLOW_FRAG=`varying highp vec2 vUv;uniform sampler2D uMap,uB,uS;void main(){gl_FragColor=vec4(texture2D(uMap,vUv).rgb*.3+texture2D(uB,vUv).rgb*.6+texture2D(uS,vUv).rgb*vec3(.34,.42,.62),1.0);}`;
// 밝은 불빛이 옆으로 길게 번지는 빛줄기
const STREAK_FRAG=`varying highp vec2 vUv;uniform sampler2D uMap;uniform highp vec2 uStep;void main(){vec3 c=vec3(0.0);float all=0.0;for(int i=-5;i<=5;i++){float k=1.0-abs(float(i))/6.0;c+=texture2D(uMap,vUv+vec2(float(i)*uStep.x*2.6,0.0)).rgb*k;all+=k;}gl_FragColor=vec4(c/all*1.25,1.0);}`;
// 작은 그림 한 장: 빨강 그늘, 초록 안개의 짙기, 파랑 안개에 비친 햇빛 줄기, 알파 거리
const LOW_FRAG=`varying vec2 vUv;uniform vec3 uF,uR,uU,uEye,uSunDirW;uniform vec2 uTan;uniform float uGround,uIndoor;uniform sampler2D uNwSurface;uniform float uNwShadowFade;
${DEPTH}${SHADOW_GLSL}
vec3 at(vec2 uv){vec2 n=(uv*2.0-1.0)*uTan;return vec3(n,-1.0)/inv(uv);}
void main(){
  float w=inv(vUv),z=1.0/w,ign=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));float ao=1.0;
  if(z<70.0){
    vec3 p=vec3((vUv*2.0-1.0)*uTan,-1.0)*z;vec2 e=1.0/vec2(textureSize(uDepth,0));e*=2.0;
    vec3 a=at(vUv+vec2(e.x,0.0))-p,b=p-at(vUv-vec2(e.x,0.0)),c=at(vUv+vec2(0.0,e.y))-p,d=p-at(vUv-vec2(0.0,e.y));
    vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    vec2 span=min(vec2(2.8)/(2.0*uTan*z),vec2(.2));float sum=0.0;
    for(int i=0;i<9;i++){float t=(float(i)+ign)*2.39996,k=(float(i)+.6)/9.0;k*=mix(.55,1.0,k);vec3 v=at(vUv+vec2(cos(t),sin(t))*k*span)-p;float q=dot(v,v);sum+=max(dot(v,n)-.05-z*.004,0.0)/(q+.12)*(1.0-smoothstep(4.0,12.0,q));}
    ao=mix(clamp(1.0-sum*.27,.2,1.0),1.0,smoothstep(45.0,70.0,z));
  }
  // 안개 속을 여덟 걸음 나아가며 낮은 곳에 고인 짙기와 그 자리에 해가 드는지를 더한다
  vec3 dir=uF+uR*((vUv.x*2.0-1.0)*uTan.x)+uU*((vUv.y*2.0-1.0)*uTan.y);float len=length(dir),far=min(z,96.0)*len,start=uIndoor>.5?6.0:12.0,seen=1.0,shine=0.0;dir/=len;
  if(far>start){float stepLen=(far-start)/8.0;for(int i=0;i<8;i++){vec3 q=uEye+dir*(start+(float(i)+ign)*stepLen);
    float thick=exp(-max(q.y-uGround,0.0)*.05)*(.35+1.3*texture2D(uNwSurface,q.xz*.0065+vec2(uTime*.0016,q.y*.004)).a)*smoothstep(start,start+38.0,distance(q,uEye));
    float gone=1.0-exp(-thick*stepLen*(uIndoor>.5?.007:.0105));float lit=0.0;
    if(uIndoor<.5){lit=1.0;vec4 s=(uNwShadowW.x>=uNwShadowW.y?uNwShadowM[0]:uNwShadowM[1])*vec4(q,1.0);if(all(greaterThan(s.xy,vec2(0.0)))&&all(lessThan(s.xyz,vec3(1.0))))lit=uNwShadowW.x>=uNwShadowW.y?texture(uNwShadow0,s.xyz):texture(uNwShadow1,s.xyz);vec2 o=abs(s.xy-.5)*2.0;lit=mix(lit,1.0,smoothstep(.75,1.0,max(o.x,o.y)));} // 그림자 그림의 가장자리에서 빛이 뚝 끊기지 않게 한다
    shine+=seen*gone*lit;seen*=1.0-gone;}}
  float toward=.3+.9*pow(max(dot(dir,uNwLightDir),0.0),4.0);
  gl_FragColor=vec4(ao,1.0-seen,shine*toward,sqrt(min(z,200.0)/200.0));
}`;
// 밝고 색이 진한 곳(네온, 전광판, 등)만 남긴다
const BRIGHT_FRAG=`varying highp vec2 vUv;uniform sampler2D uMap;uniform highp vec2 uStep;vec3 pick(vec2 o){vec3 c=texture2D(uMap,vUv+o*uStep).rgb;float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));return c*smoothstep(.66,.98,hi)*min(1.0,.22+(hi-lo)*1.25);}
void main(){gl_FragColor=vec4((pick(vec2(-1.0,-1.0))+pick(vec2(1.0,-1.0))+pick(vec2(-1.0,1.0))+pick(vec2(1.0,1.0)))*.25,1.0);}`;
// 그늘의 점무늬를 없앤다. 거리가 비슷한 이웃 열여섯 칸을 고르게 섞는다.
const SOFT_FRAG=`varying highp vec2 vUv;uniform sampler2D uMap;uniform highp vec2 uStep;void main(){vec4 m=texture2D(uMap,vUv),s=vec4(0.0);float all=0.0;for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec4 q=texture2D(uMap,vUv+(vec2(float(i),float(j))-1.5)*uStep);float k=1.0/(.004+abs(q.a-m.a));s+=q*k;all+=k;}gl_FragColor=vec4((s/all).rgb,m.a);}`;
const BLUR_FRAG=`varying highp vec2 vUv;uniform sampler2D uMap;uniform highp vec2 uStep;void main(){vec3 c=texture2D(uMap,vUv).rgb*4.0;for(int i=0;i<4;i++){float s=i<2?1.0:-1.0,t=(i==0||i==3)?1.0:-1.0;c+=texture2D(uMap,vUv+vec2(s,t)*uStep*1.5).rgb*2.0;c+=texture2D(uMap,vUv+(i<2?vec2(0.0,t):vec2(-t,0.0))*uStep*3.0).rgb;}gl_FragColor=vec4(c/16.0,1.0);}`;

// 마지막 한 겹: 계단처럼 깨진 윤곽선을 결 따라 펴고(FXAA), 작게 그린 장면이면 매끈하게 늘린다.
const SMOOTH_FRAG=`varying highp vec2 vUv;uniform sampler2D uMap;uniform highp vec2 uStep;uniform float uSharp;const vec3 L=vec3(.299,.587,.114);
void main(){vec3 m=texture2D(uMap,vUv).rgb;float nw=dot(texture2D(uMap,vUv+vec2(-.5,-.5)*uStep).rgb,L),ne=dot(texture2D(uMap,vUv+vec2(.5,-.5)*uStep).rgb,L),sw=dot(texture2D(uMap,vUv+vec2(-.5,.5)*uStep).rgb,L),se=dot(texture2D(uMap,vUv+vec2(.5,.5)*uStep).rgb,L),c=dot(m,L),lo=min(c,min(min(nw,ne),min(sw,se))),hi=max(c,max(max(nw,ne),max(sw,se)));
float crisp=uSharp*(c-(nw+ne+sw+se)*.25);if(hi-lo<max(.03,hi*.1)){gl_FragColor=vec4(m+crisp,1.0);return;}
vec2 d=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se));d=clamp(d/(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03,.008)),-6.0,6.0)*uStep;
vec3 a=.5*(texture2D(uMap,vUv-d/6.0).rgb+texture2D(uMap,vUv+d/6.0).rgb),b=a*.5+.25*(texture2D(uMap,vUv-d*.5).rgb+texture2D(uMap,vUv+d*.5).rgb);float l=dot(b,L);gl_FragColor=vec4((l<lo||l>hi?a:b)+crisp,1.0);}`;
// 느려지면(한 장에 18.6ms 넘게, 곧 60프레임을 못 지키면) 장면을 한 단계씩 작게 그린다. 끝까지 줄였는데 오히려 느려졌으면 그림 탓이 아니므로 되돌린다.
// 빨라지면 다시 키워 보고, 키우자마자 느려지면 다음에 키울 때까지 두 배로 오래 기다린다. 글자와 단추는 늘 또렷하다. 마지막 단계는 그래도 느릴 때(21ms 넘게)만 쓴다.
// 손으로 드는 기기는 점이 아주 촘촘해서 처음부터 조금 작게 그려도 또렷하다.
export const SCALES=HANDHELD?[.8,.7,.6,.5]:[1,.85,.72,.6];
export class Pace{
  constructor(){this.level=0;this.rest=40;this.sum=this.n=this.good=this.stuck=this.hold=0;this.wait=8;this.trial=null;}
  get scale(){return SCALES[this.level];}
  go(level){this.level=level;this.good=0;this.wait=.4;}
  // dt: 앞 장면과의 시간(초)
  tick(dt){
    if(!(dt>0)||dt>.25){this.sum=this.n=0;return;}this.stuck-=dt;this.hold-=dt;if(this.wait>0){this.wait-=dt;return;}
    this.sum+=dt;this.n++;if(this.sum<(this.sum/this.n>.024?.6:1.2))return;const ms=this.sum/this.n*1000,last=SCALES.length-(ms>21?1:2);this.sum=this.n=0;
    if(ms<=18.6){this.trial=null;this.good=ms<17.3?this.good+1:0;if(this.good>=4&&this.level&&this.hold<=0){this.go(this.level-1);this.hold=20;}return;}
    this.good=0;if(this.stuck>0)return;
    if(this.level<last){this.trial??={ms,level:this.level};if(this.hold>0)this.rest=Math.min(600,this.rest*2);this.hold=this.rest;this.go(this.level+1);}
    else if(this.trial&&this.level>=last){if(ms>this.trial.ms*.95){this.go(this.trial.level);this.stuck=90;}this.trial=null;}
  }
}
// three.js는 숨긴 물건의 자리까지 매번 계산한다. 보이는 것만 계산하고, 숨긴 것은 다시 보일 때 계산하게 표시해 둔다.
// 안개가 다 덮어 하늘과 똑같아진 물건(far보다 먼 것)은 그리지 않는다. 따로 먼 안개를 쓰는 것(userData.deep)과 안개가 없는 것은 그대로 둔다.
const _at=new T.Vector3(),_ball=new T.Sphere(),_view=new T.Frustum(),_pv=new T.Matrix4();
function fogged(o,eye,far){
  const m=o.material;if(!(o.isMesh||o.isSprite)||o.isInstancedMesh)return false;
  // 뼈로 움직이는 몸은 three.js가 화면 밖에 있어도 그린다. 팔다리가 뻗을 몫까지 넉넉히 잡아 화면 밖이면 뺀다.
  if(o.isSkinnedMesh&&!o.frustumCulled){const g=o.geometry;if(!g.attributes.position)return false;if(!g.boundingSphere)g.computeBoundingSphere();const b=g.boundingSphere;_ball.center.setFromMatrixPosition(o.matrixWorld);_ball.radius=(b.center.length()+b.radius)*o.matrixWorld.getMaxScaleOnAxis()*1.6+2;if(!(_ball.radius<1e4))return false;if(!_view.intersectsSphere(_ball))return true;}
  else if(!o.frustumCulled)return false;
  if(Array.isArray(m)||!m.fog||m.isShaderMaterial)return false;
  let c=0,r=.75;if(!o.isSprite){const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();c=g.boundingSphere.center;r=g.boundingSphere.radius;}
  if(c)_at.copy(c).applyMatrix4(o.matrixWorld);else _at.setFromMatrixPosition(o.matrixWorld);const reach=far+r*o.matrixWorld.getMaxScaleOnAxis()*1.05+(o.isSkinnedMesh?3:0);
  // 안개는 거리가 아니라 앞쪽 깊이로 짙어지므로 화면 가장자리 몫까지 넉넉히 잡는다
  return (_at.x-eye.x)*eye.fx+(_at.y-eye.y)*eye.fy+(_at.z-eye.z)*eye.fz>reach;
}
const eye={};
function hide(o,far,cull){
  const gone=cull&&fogged(o,eye,far);if(gone){if(o.layers.mask){o.userData.mask=o.layers.mask;o.layers.mask=0;}}else if(!o.layers.mask&&o.userData.mask)o.layers.mask=o.userData.mask;
  for(const c of o.children)if(c.visible&&!c.userData.deep)hide(c,far,cull);
}
function settle(o,force){
  if(o.matrixAutoUpdate)o.updateMatrix();
  if(o.matrixWorldNeedsUpdate||force){if(o.parent)o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);else o.matrixWorld.copy(o.matrix);o.matrixWorldNeedsUpdate=false;force=true;}
  if(o.isSkinnedMesh){if(o.bindMode==='attached')o.bindMatrixInverse.copy(o.matrixWorld).invert();else o.bindMatrixInverse.copy(o.bindMatrix).invert();}else if(o.isCamera)o.matrixWorldInverse.copy(o.matrixWorld).invert();
  for(const c of o.children){if(!c.visible)c.matrixWorldNeedsUpdate=true;else if(c.matrixWorldAutoUpdate||force)settle(c,force);}
}
const gfxGround=scene=>scene.userData.gfx?._world?.group; // 땅은 graphics.js가 따로 거른다
const target=(w,h,extra={})=>new T.WebGLRenderTarget(w,h,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,...extra});
export class Ink{
  constructor(renderer,store=(()=>{try{return localStorage;}catch{return null;}})()){
    this.renderer=renderer;this.store=store;this.on=true;try{this.on=store?.getItem(KEY)!=='0';}catch{}
    const size=renderer.getDrawingBufferSize(new T.Vector2()),rt=this.target=new T.WebGLRenderTarget(size.x,size.y,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType)});
    // 화면에 바로 그릴 때와 같은 톤 매핑과 색 변환을 텍스처에도 적용하게 한다.
    rt.isXRRenderTarget=true;rt.texture.colorSpace=T.SRGBColorSpace;rt.texture.internalFormat='RGBA8';
    const v=(value)=>({value}),V3=()=>v(new T.Vector3());this.low=target(4,4);this.rough=target(4,4);this.blooms=[target(4,4),target(4,4),target(4,4)];this.streaks=[target(4,4),target(4,4)];this.glow=target(4,4);this.pace=new Pace();this.last=0;this.lock=0;
    this.uniforms={uColor:v(rt.texture),uDepth:v(rt.depthTexture),uTexel:v(new T.Vector2()),uNear:v(.1),uFar:v(100),uAngle:v(.002),uFogNear:v(20),uFogFar:v(90),uLine:v(1),
      uLow:v(this.low.texture),uGlow:v(this.glow.texture),uLowSize:v(new T.Vector2()),uFogColor:v(new T.Color()),uShaft:v(new T.Color()),
      uF:V3(),uR:V3(),uU:V3(),uEye:V3(),uTan:v(new T.Vector2()),uGround:v(66),uIndoor:v(0)};
    const pass=(fragmentShader,uniforms,defines={})=>new T.ShaderMaterial({uniforms,vertexShader:VERT,fragmentShader,defines,depthTest:false,depthWrite:false,toneMapped:false}),half=(...a)=>Object.assign(pass(...a),{precision:'mediump'}); // 색만 섞는 단계는 절반 크기의 수로 셈해도 결과가 같다. 휴대폰 그래픽 칩에서 두 배 가볍다
    this.passes={line:pass(FRAG,this.uniforms),full:pass(FRAG,this.uniforms,{FULL:1}),low:null,bright:half(BRIGHT_FRAG,{uMap:v(null),uStep:v(new T.Vector2())}),soft:half(SOFT_FRAG,{uMap:v(null),uStep:v(new T.Vector2())}),glow:half(GLOW_FRAG,{uMap:v(null),uStep:v(new T.Vector2()),uB:v(this.blooms[1].texture),uS:v(this.streaks[1].texture)}),streak:half(STREAK_FRAG,{uMap:v(null),uStep:v(new T.Vector2())}),blur:half(BLUR_FRAG,{uMap:v(null),uStep:v(new T.Vector2())}),smooth:half(SMOOTH_FRAG,{uMap:v(null),uStep:v(new T.Vector2()),uSharp:v(0)})};this.flat=target(size.x,size.y);
    this.makeLow=u=>pass(LOW_FRAG,{...this.uniforms,...u});
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.passes.line);
    this.quad.frustumCulled=false;this.scene=new T.Scene();this.scene.add(this.quad);this.camera=new T.Camera();this.size=size;
  }
  toggle(on){this.on=on;try{this.store?.setItem(KEY,on?'1':'0');}catch{}}
  draw(material,to){const r=this.renderer;this.quad.material=material;r.setRenderTarget(to);r.render(this.scene,this.camera);}
  render(scene,camera){
    settle(scene,false);scene.matrixWorldAutoUpdate=false;
    if(scene.fog){const e=camera.matrixWorld.elements;eye.x=e[12];eye.y=e[13];eye.z=e[14];eye.fx=-e[8];eye.fy=-e[9];eye.fz=-e[10];_view.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));for(const o of scene.children)if(o.visible&&o!==gfxGround(scene)&&!o.userData.deep)hide(o,scene.fog.far,!this.plain);}
    const r=this.renderer,gfx=scene.userData.gfx,full=gfx?.quality==='high'&&r.capabilities.isWebGL2;if(!full&&(!this.on||!r.capabilities.isWebGL2)){r.render(scene,camera);return;}
    const now=performance.now();if(full&&!this.lock)this.pace.tick((now-this.last)/1000);this.last=now;
    const size=r.getDrawingBufferSize(this.size),scale=full?this.lock||this.pace.scale:1,W=Math.round(size.x*scale),H=Math.round(size.y*scale),u=this.uniforms;if(W!==this.target.width||H!==this.target.height||this.low.width<5){this.target.setSize(W,H);this.flat.setSize(W,H);for(const t of[this.low,this.rough])t.setSize(Math.ceil(W*LOW),Math.ceil(H*LOW));this.blooms.forEach((b,i)=>b.setSize(Math.max(2,W>>(i+2)),Math.max(2,H>>(i+2))));this.glow.setSize(Math.max(2,W>>2),Math.max(2,H>>2));for(const t of this.streaks)t.setSize(Math.max(2,W>>4),Math.max(2,H>>3));}
    const px=Math.max(1,Math.round(H/1000));u.uTexel.value.set(px/W,px/H);u.uNear.value=camera.near;u.uFar.value=camera.far;u.uAngle.value=2*Math.tan(camera.fov*Math.PI/360)*px/H;u.uLine.value=this.on?1:0;
    if(scene.fog){u.uFogNear.value=scene.fog.near;u.uFogFar.value=scene.fog.far;}
    if(full&&gfx._world&&!gfx.indoor)gfx.mirror?.render(gfx._world,camera,gfx.light.ambSky,this.pace.level<2||!!this.lock);if(full)gfx.uniforms.uNwWet.value=gfx.indoor?0:1;
    // 텍스처에 그릴 때 안개와 배경 색만 sRGB로 바뀌지 않아 까맣게 나온다. 그리는 동안만 미리 바꿔 둔다.
    const tints=[scene.fog?.color,scene.background?.isColor?scene.background:null].map((c,i,a)=>c&&a.indexOf(c)===i?c:null),keep=this.keep??=[new T.Color(),new T.Color()];tints.forEach((c,i)=>{if(c){keep[i].copy(c);c.convertLinearToSRGB();}});
    r.setRenderTarget(this.target);r.render(scene,camera);tints.forEach((c,i)=>c?.copy(keep[i]));const {calls,triangles}=r.info.render;
    if(full)this.extras(gfx,camera);
    this.draw(full?this.passes.full:this.passes.line,this.flat);{const m=this.passes.smooth;m.uniforms.uMap.value=this.flat.texture;m.uniforms.uStep.value.set(1/W,1/H);m.uniforms.uSharp.value=scale<1?.4:0;this.draw(m,null);}r.info.render.calls+=calls;r.info.render.triangles+=triangles;
  }
  extras(gfx,camera){
    const u=this.uniforms,g=gfx.uniforms,e=camera.matrixWorld.elements,tan=Math.tan(camera.fov*Math.PI/360),l=gfx.light;
    this.passes.low??=this.makeLow(Object.fromEntries(['uNwShadow0','uNwShadow1','uNwShadowM','uNwShadowW','uNwLightDir','uNwLightColor','uTime','uNwSurface','uNwShadowFade'].map(k=>[k,g[k]])));
    u.uR.value.set(e[0],e[1],e[2]);u.uU.value.set(e[4],e[5],e[6]);u.uF.value.set(-e[8],-e[9],-e[10]);u.uEye.value.copy(camera.position);u.uTan.value.set(tan*camera.aspect,tan);u.uIndoor.value=gfx.indoor?1:0;u.uLowSize.value.set(this.low.width,this.low.height);
    u.uGround.value=gfx.indoor?camera.position.y-2:62;u.uFogColor.value.copy(gfx.indoor?gfx.indoor.color:gfx.state.horizon).multiplyScalar(gfx.indoor?1:.96).convertLinearToSRGB();u.uShaft.value.copy(l.color).multiplyScalar(gfx.indoor?0:Math.min(.16,l.intensity*.24));
    this.draw(this.passes.low,this.rough);
    const step=(m,from,to)=>{m.uniforms.uMap.value=from.texture;m.uniforms.uStep.value.set(1/from.width,1/from.height);this.draw(m,to);},[a,b,c]=this.blooms;step(this.passes.soft,this.rough,this.low);
    step(this.passes.bright,this.target,a);step(this.passes.streak,a,this.streaks[0]);step(this.passes.streak,this.streaks[0],this.streaks[1]);step(this.passes.blur,a,b);step(this.passes.blur,b,c);step(this.passes.blur,c,b);step(this.passes.glow,a,this.glow);
  }
}
