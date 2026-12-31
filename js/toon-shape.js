// toon-shape.js — 상자로 만든 모델을 둥근 카툰 모양으로 바꾸고, 도트 그림을 매끈한 색면 그림으로 다시 그린다.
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
// 상자들로 된 지오메트리를 찾아 하나씩 부풀린다. 뼈대와 그림 자리는 가장 가까운 원래 꼭짓점의 것을 잇는다. 상자가 아닌 조각은 그대로 둔다.
export function puff(geometry,{n=4,power=4,grow=1.07}={}){
  const src=geometry.index?geometry.toNonIndexed():geometry,P=src.attributes.position,key=i=>`${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`,V=i=>new T.Vector3().fromBufferAttribute(P,i);
  // 같은 평면에서 긴 변을 나눠 갖는 삼각형 둘을 사각형으로 묶는다
  const quads=[],loose=[],tris=[];for(let i=0;i+2<P.count;i+=3){const k=[key(i),key(i+1),key(i+2)],v=[V(i),V(i+1),V(i+2)],m=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(),e=[0,1,2].map(j=>v[(j+1)%3].distanceToSquared(v[(j+2)%3])),far=e.indexOf(Math.max(...e));tris.push({i,k,m,far,used:false});}
  tris.forEach((t,n)=>{if(t.used)return;const [a,b,c]=[(t.far+2)%3,t.far,(t.far+1)%3],mate=tris.find((o,at)=>at>n&&!o.used&&o.m.dot(t.m)>.98&&o.k.includes(t.k[a])&&o.k.includes(t.k[c])&&!o.k.includes(t.k[b]));if(!mate)return loose.push(t.i,t.i+1,t.i+2);mate.used=true;const d=mate.k.findIndex(k=>!t.k.includes(k));quads.push({v:[t.i+a,t.i+b,t.i+c,mate.i+d],k:[t.k[a],t.k[b],t.k[c],mate.k[d]]});});
  const boxes=[];{const home=quads.map((_,i)=>i),find=i=>{while(home[i]!==i)i=home[i]=home[home[i]];return i;},seen=new Map();quads.forEach((q,i)=>q.k.forEach(k=>seen.has(k)?home[find(i)]=find(seen.get(k)):seen.set(k,i)));const sets=new Map();quads.forEach((q,i)=>{const r=find(i);if(!sets.has(r))sets.set(r,[]);sets.get(r).push(q);});
    // 모서리를 맞대고 붙은 상자들은 여섯 면씩 차례로 나눈다
    for(const set of sets.values()){let cur=[],keys=new Set();for(const q of set){const next=new Set([...keys,...q.k]);if(next.size>8||cur.length>=6){boxes.push(cur);cur=[];keys=new Set(q.k);}else keys=next;cur.push(q);}boxes.push(cur);}}
  const names=Object.keys(src.attributes).filter(k=>k!=='position'&&k!=='normal'),out=Object.fromEntries(['position','normal',...names].map(k=>[k,[]])),index=[];let count=0;
  const copy=i=>{for(const k of names){const a=src.attributes[k];for(let c=0;c<a.itemSize;c++)out[k].push(a.array[i*a.itemSize+c]);}};
  const plain=i=>{const p=V(i),m=src.attributes.normal;out.position.push(p.x,p.y,p.z);out.normal.push(m.getX(i),m.getY(i),m.getZ(i));copy(i);index.push(count++);};
  for(const i of loose)plain(i);
  for(const box of boxes){
    const at=new Map();for(const q of box)q.k.forEach((k,j)=>at.set(k,V(q.v[j])));const base=box[0],near=new Map([...at.keys()].map(k=>[k,new Set()]));for(const q of box)q.k.forEach((k,j)=>{near.get(k).add(q.k[(j+1)%4]);near.get(k).add(q.k[(j+3)%4]);});
    const low=base.k,high=low.map(k=>[...near.get(k)].find(o=>!low.includes(o)));if(at.size!==8||high.includes(undefined)){for(const q of box)for(const j of[0,1,2,0,2,3])plain(q.v[j]);continue;}
    // 칸 좌표(±1)로 꼭짓점 여덟 개를 적는다: x는 a→b, y는 a→d, z는 바닥→위
    const grid=new Map();low.forEach((k,j)=>{const x=j===1||j===2?1:-1,y=j>1?1:-1;grid.set(k,[x,y,-1]);grid.set(high[j],[x,y,1]);});const corner=[...grid].map(([k,g])=>[g,at.get(k)]),mid=new T.Vector3();for(const [,p]of corner)mid.addScaledVector(p,1/8);
    const axis=[0,1,2].map(a=>{const e=new T.Vector3();for(const [g,p]of corner)e.addScaledVector(p,g[a]/8);return e;}),len=axis.map(e=>e.length()||1e-6),unit=axis.map((e,i)=>e.clone().divideScalar(len[i])),flip=new T.Vector3().crossVectors(unit[0],unit[1]).dot(unit[2])<0,small=Math.max(...len)<.16,thin=Math.min(...len)<.012&&!small;
    for(const f of hull(thin?1:n,thin?64:small?2.3:power)){
      const owner=box.find(q=>q.k.every(k=>grid.get(k)[f.a]===f.s)),any=owner??box[0],uv=src.attributes.uv,first=count;
      for(const v of f.at){const p=new T.Vector3();for(const [g,c]of corner)p.addScaledVector(c,(1+g[0]*v.p[0])*(1+g[1]*v.p[1])*(1+g[2]*v.p[2])/8);p.sub(mid).multiplyScalar(thin?1:grow).add(mid);
        const m=new T.Vector3();for(let a=0;a<3;a++)m.addScaledVector(unit[a],v.m[a]/len[a]);m.normalize();out.position.push(p.x,p.y,p.z);out.normal.push(m.x,m.y,m.z);
        let best=any.v[0],dist=1e9,U=0,W=0,sum=0;any.v.forEach((i,j)=>{const g=grid.get(any.k[j]),b=(1+g[f.b]*(v.u*2-1))/2,c=(1+g[f.c]*(v.v*2-1))/2,w=owner?b*c:+(j===0),d=1-w;if(d<dist){dist=d;best=i;}if(uv){U+=uv.getX(i)*w;W+=uv.getY(i)*w;sum+=w;}});
        const start=out.uv?.length;copy(best);if(uv&&owner){out.uv[start]=U/sum;out.uv[start+1]=W/sum;}count++;}
      for(const [a,b,c,d]of f.quads)index.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]).map(i=>first+i));
    }
  }
  const g=new T.BufferGeometry();for(const k of Object.keys(out)){const a=src.attributes[k],Type=k==='position'||k==='normal'||k==='uv'?Float32Array:a.array.constructor;g.setAttribute(k,new T.BufferAttribute(new Type(out[k]),a.itemSize,k==='uv'||k==='position'||k==='normal'?false:a.normalized));}
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere();return g;
}

// 도트 그림 → 색면 그림: 비슷한 이웃끼리 색을 고르게 펴서 점무늬를 없애고, 대각선을 이어 가며 두 배씩 세 번 키운다.
export function toonTexture(map,{vivid=1.25}={}){
  const {width:w,height:h}=map.image,cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(map.image,0,0);let d=c.getImageData(0,0,w,h).data,W=w,H=h;
  const gap=(a,i,b,j)=>Math.abs(a[i]-b[j])+Math.abs(a[i+1]-b[j+1])+Math.abs(a[i+2]-b[j+2]);
  for(let pass=0;pass<4;pass++){const o=new Uint8ClampedArray(d);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;let r=0,g=0,b=0,n=0;for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){const X=x+u,Y=y+v;if(X<0||Y<0||X>=W||Y>=H||X>>4!==x>>4||Y>>4!==y>>4)continue;const j=(Y*W+X)*4;if(d[j+3]!==d[i+3]||gap(d,i,d,j)>74)continue;r+=d[j];g+=d[j+1];b+=d[j+2];n++;}o[i]=r/n;o[i+1]=g/n;o[i+2]=b/n;}d=o;}
  for(let i=0;i<d.length;i+=4){const l=.3*d[i]+.59*d[i+1]+.11*d[i+2];for(let k=0;k<3;k++)d[i+k]=Math.round((l+(d[i+k]-l)*vivid)/6)*6;}
  for(let pass=0;pass<2;pass++){const o=new Uint8ClampedArray(W*H*16),P=(x,y)=>(Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x)))*4,same=(i,j)=>gap(d,i,d,j)<40;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const e=P(x,y),b=P(x,y-1),a=P(x-1,y),f=P(x+1,y),g=P(x,y+1),q=[same(a,b)&&!same(a,g)&&!same(b,f)?a:e,same(b,f)&&!same(a,b)&&!same(f,g)?f:e,same(a,g)&&!same(a,b)&&!same(g,f)?a:e,same(g,f)&&!same(a,g)&&!same(b,f)?f:e];q.forEach((s,k)=>{const t=((y*2+(k>>1))*W*2+x*2+(k&1))*4;for(let z=0;z<4;z++)o[t+z]=d[s+z];});}
    d=o;W*=2;H*=2;}
  cv.width=W;cv.height=H;c.putImageData(new ImageData(d,W,H),0,0);
  const out=new T.CanvasTexture(cv);out.flipY=map.flipY;out.colorSpace=map.colorSpace;out.wrapS=map.wrapS;out.wrapT=map.wrapT;out.magFilter=T.LinearFilter;out.minFilter=T.LinearFilter;out.generateMipmaps=false;map.dispose();return out;
}
