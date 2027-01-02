// toon-shape.js — 모서리를 둥글린 상자. 탈것, 건물, 무기, 꾸밈이 같이 쓴다.
import * as T from '../lib/three.module.js';

// 모서리를 부풀려 깎은 상자(한 변 -1~1). 면마다 n×n칸이다. power가 클수록 상자에 가깝다.
const AXES=[[0,1,2],[1,2,0],[2,0,1]],hulls=new Map();
export function hull(n=2,power=4){
  const key=n+'/'+power;if(hulls.has(key))return hulls.get(key);const faces=[];
  for(const [a,b,c]of AXES)for(const s of[-1,1]){const at=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const q=[0,0,0];q[a]=s;q[b]=i/n*2-1;q[c]=j/n*2-1;const l=(Math.abs(q[0])**power+Math.abs(q[1])**power+Math.abs(q[2])**power)**(1/power),p=q.map(v=>v/l),m=p.map(v=>Math.sign(v)*Math.abs(v)**(power-1)),d=Math.hypot(...m);at.push({p,m:m.map(v=>v/d),u:i/n,v:j/n});}
    const quads=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i,q=[k,k+1,k+n+2,k+n+1];quads.push(s>0?q:q.reverse());}faces.push({a,b,c,s,at,quads});}
  hulls.set(key,faces);return faces;
}
// 상자 하나를 부풀린 도형
export function softBox(w,h,d,power=5,n=2){
  const p=[],m=[],index=[];for(const f of hull(n,power)){const first=p.length/3;for(const v of f.at){p.push(v.p[0]*w/2,v.p[1]*h/2,v.p[2]*d/2);const q=new T.Vector3(v.m[0]/w,v.m[1]/h,v.m[2]/d).normalize();m.push(q.x,q.y,q.z);}for(const [a,b,c,e]of f.quads)index.push(first+a,first+b,first+c,first+a,first+c,first+e);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(m,3));g.setIndex(index);return g;
}
