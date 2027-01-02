// signs.js — 도시의 간판 그림(assets/signs). tools/signs.mjs로 미리 그려 둔 것을 불러와 모든 간판이 나눠 쓴다.
// 그림이 오기 전에는 어두운 판만 보인다. 글자를 그때그때 캔버스에 그리지 않으므로 시작할 때 멈칫하지 않는다.
import * as T from '../lib/three.module.js';
const cache=new Map();
export function signMap(name){
  if(cache.has(name))return cache.get(name);const t=new T.Texture();t.image={data:new Uint8Array([12,13,20,255]),width:1,height:1};t.isDataTexture=true;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.needsUpdate=true;cache.set(name,t);
  const ask=n=>fetch(new URL(`../assets/signs/${name}.webp`,import.meta.url)).then(r=>r.ok?r.blob():Promise.reject()).then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none'})).then(i=>{t.dispose();t.image=i;t.isDataTexture=false;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;}).catch(()=>{if(n)setTimeout(ask,3000,n-1);});ask(5);return t;
}
// 포스터 그림에서 판의 모양(너비/높이)에 맞는 칸: 세로 여섯, 가로 셋. [왼쪽, 아래, 너비, 높이]
export function poster(ratio,n){
  const tall=ratio<.9,i=((n%(tall?6:3))+(tall?6:3))%(tall?6:3),W=tall?1/6:1/3,H=tall?.75:.25,own=tall?1/3:2,x=i*W,y=tall?.25:0,w=Math.min(1,ratio/own),h=Math.min(1,own/ratio);
  return [x+W*(1-w)/2+.0008,y+H*(1-h)*.5+.0012,W*w-.0016,H*h-.0024];
}
// 두께가 있는 간판 상자. 앞면(과 뒷면)은 그림 한 칸이고 옆면은 그 칸의 테두리 색을 쓴다.
export function signBox(p,uv,at,right,out,w,h,deep,[u,v,uw,vh],both){
  const q=(a,b,c)=>[at[0]+right[0]*a*w+out[0]*c*deep,at[1]+b*h,at[2]+right[1]*a*w+out[1]*c*deep],face=(A,B,C,D,a,b,c,d)=>{p.push(...A,...B,...C,...A,...C,...D);uv.push(...a,...b,...c,...a,...c,...d);},e=uw*.012,f=vh*.012,L=u+e,R=u+uw-e,O=v+f,P=v+vh-f;
  face(q(-1,-1,1),q(1,-1,1),q(1,1,1),q(-1,1,1),[u,v],[u+uw,v],[u+uw,v+vh],[u,v+vh]);if(both)face(q(1,-1,-1),q(-1,-1,-1),q(-1,1,-1),q(1,1,-1),[u,v],[u+uw,v],[u+uw,v+vh],[u,v+vh]);
  face(q(1,-1,1),q(1,-1,-1),q(1,1,-1),q(1,1,1),[R,O],[R,O],[R,P],[R,P]);face(q(-1,-1,-1),q(-1,-1,1),q(-1,1,1),q(-1,1,-1),[L,O],[L,O],[L,P],[L,P]);
  face(q(-1,1,1),q(1,1,1),q(1,1,-1),q(-1,1,-1),[L,P],[R,P],[R,P],[L,P]);face(q(-1,-1,-1),q(1,-1,-1),q(1,-1,1),q(-1,-1,1),[L,O],[R,O],[R,O],[L,O]);
}
