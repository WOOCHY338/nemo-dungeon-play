// early.js — 아직 화면에 나온 적 없는 물건을 한 장면에 하나씩 그래픽 카드에 미리 올려 둔다. 그러지 않으면 고개를 확 돌릴 때 수백 개를 한꺼번에 올리느라 멈칫한다.
// 삼각형 0개로 한 번 그리면 배열만 올라가고 화면에는 아무것도 나오지 않는다.
export class Early{
  constructor(){this.done=new WeakSet();this.now=null;this.next=null;this.best=Infinity;}
  // 장면마다: begin → 물건마다 look → end
  begin(){const n=this.now;if(n){n.mesh.visible=false;n.mesh.frustumCulled=true;n.mesh.geometry.setDrawRange(n.start,n.count);this.now=null;}this.next=null;this.best=Infinity;}
  look(mesh,far){if(mesh.visible)this.done.add(mesh);else if(far<this.best&&!this.done.has(mesh)){this.best=far;this.next=mesh;}}
  end(){const mesh=this.next;if(!mesh)return;const {start,count}=mesh.geometry.drawRange;this.now={mesh,start,count};this.done.add(mesh);mesh.geometry.setDrawRange(0,0);mesh.frustumCulled=false;mesh.visible=true;}
}
