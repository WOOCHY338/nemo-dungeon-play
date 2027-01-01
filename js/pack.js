// pack.js — 도형을 일꾼과 주고받기 좋게 풀고 다시 묶는다. 여러 도형이 같이 쓰는 배열(그림자 도형의 자리 등)은 한 번만 보낸다.
export function packer(){
  const attrs=[],ids=new Map(),move=new Set();
  const put=a=>{if(!a)return -1;let n=ids.get(a);if(n===undefined){const o=a.isInterleavedBufferAttribute?{array:a.data.array,stride:a.data.stride,size:a.itemSize,offset:a.offset,norm:a.normalized}:{array:a.array,size:a.itemSize,norm:a.normalized};move.add(o.array.buffer);n=attrs.push(o)-1;ids.set(a,n);}return n;};
  const pack=g=>{if(!g)return null;if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();const b=g.boundingBox,s=g.boundingSphere;return {a:Object.entries(g.attributes).map(([k,v])=>[k,put(v)]),i:put(g.index),box:[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z],ball:[s.center.x,s.center.y,s.center.z,s.radius],data:g.userData};};
  return {attrs,move,pack};
}
// attrs를 도형끼리 나눠 쓰게 한 번 만든 것은 자리에 남겨 둔다.
export function unpack(T,g,attrs=g.attrs){
  if(!g)return null;const get=n=>{const o=attrs[n];return o.made??=o.stride?new T.InterleavedBufferAttribute(new T.InterleavedBuffer(o.array,o.stride),o.size,o.offset,o.norm):new T.BufferAttribute(o.array,o.size,o.norm);},out=new T.BufferGeometry();
  for(const [k,n]of g.a)out.setAttribute(k,get(n));if(g.i>=0)out.setIndex(get(g.i));const [a,b,c,d,e,f]=g.box,[x,y,z,r]=g.ball;out.boundingBox=new T.Box3(new T.Vector3(a,b,c),new T.Vector3(d,e,f));out.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),r);out.userData=g.data;return out;
}
