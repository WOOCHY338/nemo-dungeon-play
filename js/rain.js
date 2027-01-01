// rain.js — 카메라 둘레에 내리는 비. 빗줄기 하나하나의 자리는 셰이더가 시각으로 계산하고, 둘레 상자를 벗어나면 반대쪽에서 다시 나온다. 그리기 한 번이다.
// 오다 그치다 한다. 지붕 밑에 서면 눈앞의 비는 걷히고 소리만 작게 남는다.
import * as T from '../lib/three.module.js';
import { reducedMotion } from './effects.js';
const MANY=1500,smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
// 시각(초)마다의 비의 세기 0~1. 7분쯤을 한 바퀴로 절반 남짓 내린다
export const rainAt=t=>smooth(-.15,.45,Math.sin(t*.0151+.55)+.25*Math.sin(t*.041));
export class Rain{
  constructor(scene){
    const g=new T.InstancedBufferGeometry(),spot=new Float32Array(MANY*4);for(let i=0;i<spot.length;i++)spot[i]=Math.random();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aSpot',new T.InstancedBufferAttribute(spot,4));g.instanceCount=0;
    this.uniforms={uTime:{value:0},uEye:{value:new T.Vector3()},uRight:{value:new T.Vector3()},uAlpha:{value:0}};this.time=0;this.amount=0;this.open=1;this.look=0;this.roof=false;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,toneMapped:false,
      vertexShader:`attribute vec4 aSpot;uniform float uTime;uniform vec3 uEye,uRight;varying float vK,vTint,vY;const vec3 BOX=vec3(30.0,20.0,30.0);
void main(){float fast=17.0+aSpot.w*7.0;vec3 drift=vec3(2.6,-fast,1.2),p=mod(aSpot.xyz*BOX+drift*uTime-uEye,BOX)-BOX*.5+uEye;float d=distance(p.xz,uEye.xz);vec3 fall=normalize(drift);
p+=uRight*position.x*(.008+d*.0015)-fall*position.y*(.5+.5*aSpot.w);vY=position.y;vK=smoothstep(1.0,3.0,d)*(1.0-smoothstep(11.0,15.0,d));vTint=aSpot.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`,
      fragmentShader:`uniform float uAlpha;varying float vK,vTint,vY;void main(){gl_FragColor=vec4(mix(vec3(.45,.75,1.0),vec3(1.0,.5,.85),step(.72,vTint)),vK*vY*(1.0-vY)*4.0*uAlpha);}`}));
    this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;this.mesh.renderOrder=900;this.mesh.visible=false;scene.add(this.mesh);
  }
  // slim: 느린 기기에서 1보다 작다
  update(dt,camera,gfx,world,slim=1){
    // 머리 위 열두 칸 안에 지붕이 있으면 비를 걷는다. 그보다 높은 다리 밑에서는 그대로 들이친다.
    if((this.look-=dt)<=0){this.look=.2;const {x,y,z}=camera.position;this.roof=false;for(let h=1;h<13&&!this.roof;h++)this.roof=world.opaqueAt(Math.floor(x),Math.floor(y)+h,Math.floor(z));}
    this.time+=dt;const on=!gfx.indoor,fall=on?rainAt(this.time):0;this.amount=fall;this.open+=((this.roof?0:1)-this.open)*Math.min(1,dt*4);gfx.uniforms.uNwRain.value=fall;
    const k=fall*this.open*(reducedMotion()?.35:1);this.mesh.visible=k>.02;if(!this.mesh.visible)return;
    const u=this.uniforms,e=camera.matrixWorld.elements;u.uTime.value=this.time%600;u.uEye.value.copy(camera.position);u.uRight.value.set(e[0],0,e[2]).normalize();u.uAlpha.value=.6*k;this.mesh.geometry.instanceCount=Math.ceil(MANY*(gfx.quality==='high'?1:.5)*(.4+.6*fall)*slim);
  }
}
