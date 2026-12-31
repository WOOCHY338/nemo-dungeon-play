// telegraph.js — 공격이 닿을 자리를 바닥에 붉게 그린다. 모양은 서버가 판정하는 shared/attacks.js와 같다.
// 블록 한 칸마다 면을 하나씩 그 칸의 땅 높이에 깔고, 모양은 셰이더가 잘라 낸다. 비탈에서도 땅에 붙어 보인다.
import * as T from '../lib/three.module.js';
import { inside,along,heightAt } from '../shared/attacks.js';
const VERT='attribute vec2 aLocal;varying vec2 vLocal;void main(){vLocal=aLocal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
// vLocal: x는 옆으로 벗어난 거리, y는 앞으로 나아간 거리. uK까지 차오르면 공격이 나간다.
const FRAG=`varying vec2 vLocal;uniform int uShape;uniform vec3 uSize;uniform float uK;uniform vec3 uColor;
void main(){float edge,k;float r=length(vLocal);
if(uShape==2){edge=min(min(vLocal.y,uSize.x-vLocal.y),uSize.y*.5-abs(vLocal.x));k=vLocal.y/uSize.x;}
else if(uShape==1){edge=min(uSize.x-r,(uSize.y-abs(atan(vLocal.x,vLocal.y)))*r);k=r/uSize.x;}
else{edge=uSize.x-r;if(uSize.z>0.0)edge=min(edge,r-uSize.z);k=(r-uSize.z)/(uSize.x-uSize.z);}
if(edge<0.0)discard;gl_FragColor=vec4(uColor,edge<.09?.95:k<=uK?.66:.32);
#include <colorspace_fragment>
}`;
const COLOR=new T.Color(0xe23d1f);
// 한 모양이 덮는 칸들. ground(x,y,z)는 그 자리의 땅 높이이고 없으면 null이다.
export function cells(part,ground){
  const list=[],reach=part.s==='lane'?part.len+part.w:part.r,x0=Math.floor(part.x-reach),x1=Math.floor(part.x+reach),z0=Math.floor(part.z-reach),z1=Math.floor(part.z+reach);
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const c={x:x+.5,z:z+.5};if(!inside(part,c,.75))continue;const y=heightAt(part,c),g=ground(c.x,y+1.4,c.z);
    if(g===null||Math.abs(g-y)>2.2)continue;list.push({x,y:g+.05,z});
  }
  return list;
}
export function markGeometry(part,ground){
  const list=cells(part,ground),pos=new Float32Array(list.length*12),local=new Float32Array(list.length*8),index=[],turned={...part,yaw:part.yaw??0};
  list.forEach((c,i)=>{[[0,0],[1,0],[1,1],[0,1]].forEach(([dx,dz],k)=>{const p={x:c.x+dx,z:c.z+dz},{at,side}=along(turned,p);pos.set([p.x,c.y,p.z],(i*4+k)*3);local.set([side,at],(i*4+k)*2);});const n=i*4;index.push(n,n+2,n+1,n,n+3,n+2);});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aLocal',new T.BufferAttribute(local,2));g.setIndex(index);return g;
}
export class Telegraph{
  constructor(tele,ground){
    this.tele=tele;this.root=new T.Group();this.k={value:0};
    for(const part of tele.parts){
      const size=part.s==='lane'?[part.len,part.w,0]:part.s==='cone'?[part.r,part.half,0]:[part.r,0,part.r0??0];
      const m=new T.Mesh(markGeometry(part,ground),new T.ShaderMaterial({uniforms:{uShape:{value:part.s==='lane'?2:part.s==='cone'?1:0},uSize:{value:new T.Vector3(...size)},uK:this.k,uColor:{value:COLOR}},vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,toneMapped:false}));
      m.frustumCulled=false;m.renderOrder=2;this.root.add(m);
    }
  }
  progress(k){this.k.value=Math.max(.02,Math.min(1,k));}
  dispose(){for(const m of this.root.children){m.geometry.dispose();m.material.dispose();}this.root.removeFromParent();}
}
