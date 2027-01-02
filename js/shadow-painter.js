// shadow-painter.js — 그림자 지도를 여러 장면에 나눠 그린다. 한 번에 그리면 그 장면만 오래 걸려서 달릴 때 툭툭 끊긴다.
// 남는 지도 한 장에 조금씩 그리고, 다 그리면 쓰던 것과 맞바꾼다. 그동안은 전의 지도를 그대로 쓴다.
// 그림자를 드리우는 것은 땅과 건물뿐이라 three.js의 그림자 기능(빛마다 물건 전부를 훑는다)을 쓰지 않고 직접 그린다.
import * as T from '../lib/three.module.js';
import { HANDHELD } from './device.js';
const SLICE=HANDHELD?40e3:60e3,CALLS=12,HALF=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
export class ShadowPainter{
  constructor(renderer,make,{radius,depth,up}){
    Object.assign(this,{renderer,spare:make(),job:null,drawn:0});const c=this.camera=new T.OrthographicCamera(-radius,radius,radius,-radius,1,depth*2);c.up.copy(up);
    // 뒷면의 깊이를 적는다. 앞면을 적으면 빛을 받는 면에 제 그림자가 얼룩진다.
    this.stage=new T.Scene();this.stage.matrixWorldAutoUpdate=false;this.stage.overrideMaterial=new T.MeshBasicMaterial({side:T.BackSide,colorWrite:false,fog:false,toneMapped:false});
  }
  // meshes: 그림자를 드리울 것들, done(지도, 행렬): 다 그렸을 때
  begin(from,to,meshes,done,whole=false){
    const c=this.camera;c.position.copy(from);c.lookAt(to);c.updateMatrixWorld();this.job={meshes,done,at:0,matrix:new T.Matrix4().multiplyMatrices(HALF,c.projectionMatrix).multiply(c.matrixWorldInverse)};this.step(whole);
  }
  step(whole=false){
    const j=this.job;if(!j)return;const r=this.renderer,auto=r.autoClear,list=[];let n=0;
    while(j.at<j.meshes.length&&(whole||n<SLICE&&list.length<CALLS)){const m=j.meshes[j.at++],g=m.geometry,d=g.drawRange;if(!m.parent)continue; // 그리는 사이에 치운 것
      n+=Math.min(d.count,g.index?.count??g.attributes.position.count)/3;list.push(m);}
    const seen=list.map(m=>m.visible);for(const m of list)m.visible=true;
    r.autoClear=false;r.setRenderTarget(this.spare);if(!j.begun){j.begun=true;r.clear();}this.stage.children=list;r.render(this.stage,this.camera);r.setRenderTarget(null);r.autoClear=auto;list.forEach((m,i)=>{m.visible=seen[i];});this.stage.children=[];this.drawn=n;
    if(j.at>=j.meshes.length){this.job=null;this.spare=j.done(this.spare,j.matrix);}
  }
}
