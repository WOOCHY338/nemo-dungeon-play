// far-sea.js — 기본 화질에서 불러온 바다가 끝나는 곳을 안개까지 이어 주는 둥근 판. 고화질의 물은 이미 수평선까지 녹아든다.
import * as T from '../lib/three.module.js';
import { islandGap } from '../shared/regions.js';
export class FarSea{
  constructor(scene){this.mesh=new T.Mesh(new T.RingGeometry(56,128,40,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff}));this.mesh.frustumCulled=false;this.mesh.visible=false;this.color=new T.Color(0x0f3aa6);scene.add(this.mesh);}
  update(camera,tint,on){const p=camera.position;this.mesh.visible=on&&islandGap(p)>330;if(!this.mesh.visible)return;this.mesh.position.set(p.x,62.7,p.z);this.mesh.material.color.copy(this.color).multiply(tint);}
}
