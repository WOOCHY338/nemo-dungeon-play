// beast-kit.mjs — 몬스터를 짓는 도구(beasts.mjs가 쓴다): CC0 모델 읽기, 도형 다듬기, 장갑판 씌우기, 부품, 동작 굽기.
// 좌표는 미터(위 +y, 앞 +z). 한 몸은 {p,n,uv,bone,slot,tri}이고 bone은 {뼈 이름:몫}, slot은 색 자리의 이름이다.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
export const need=createRequire(path.resolve(process.argv[3],'x.js')),load=n=>import(pathToFileURL(need.resolve(n)).href);
export const T=await load('three');const {MeshBVH}=await load('three-mesh-bvh'),{MeshoptSimplifier:S}=await load('meshoptimizer');await S.ready;
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);},lerp=(a,b,t)=>a+(b-a)*t;
export const rng=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};

// ---------- glTF ----------
const KIND={5120:['getInt8',1],5121:['getUint8',1],5122:['getInt16',2],5123:['getUint16',2],5125:['getUint32',4],5126:['getFloat32',4]},WIDE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},UNIT={5120:127,5121:255,5122:32767,5123:65535};
export function gltf(file){
  const b=fs.readFileSync(file),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),d=new DataView(bin.buffer,bin.byteOffset);
  const read=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],[get,size]=KIND[a.componentType],w=WIDE[a.type],step=v.byteStride||w*size,at=(v.byteOffset||0)+(a.byteOffset||0),r=new Float64Array(a.count*w);for(let k=0;k<a.count;k++)for(let j=0;j<w;j++)r[k*w+j]=d[get](at+k*step+j*size,true)/(a.normalized?UNIT[a.componentType]:1);return r;};
  const nodes=g.nodes.map(o=>{const m=o.matrix?new T.Matrix4().fromArray(o.matrix):null,t=V(...(o.translation??[0,0,0])),q=new T.Quaternion(...(o.rotation??[0,0,0,1])),s=V(...(o.scale??[1,1,1]));if(m)m.decompose(t,q,s);return {n:o,name:o.name,t,q,s};});g.nodes.forEach((o,i)=>{for(const c of o.children??[])nodes[c].up=nodes[i];});
  const local=(o,pose)=>{const p=pose?.get(o);return new T.Matrix4().compose(p?.translation??o.t,p?.rotation??o.q,p?.scale??o.s);};
  const worlds=pose=>{const w=new Map(),of=o=>{let m=w.get(o);if(!m){m=local(o,pose);if(o.up)m.premultiply(of(o.up));w.set(o,m);}return m;};nodes.forEach(of);return w;};
  return {g,read,nodes,worlds,rest:worlds(null)};
}
// 묶인 메시를 쉬는 자세로 펴고, drop에 맞는 뼈의 몫은 남는 가장 가까운 윗뼈로 넘긴다
export function soup(f,{drop=null,keep=()=>true}={}){
  const joints=new Set((f.g.skins??[]).flatMap(s=>s.joints.map(j=>f.nodes[j]))),home=o=>{while(o&&(!joints.has(o)||drop?.test(o.name)))o=o.up;return o?.name??'root';},list=[];
  for(const o of f.nodes){if(o.n.mesh===undefined)continue;
    for(const p of f.g.meshes[o.n.mesh].primitives){const mat=f.g.materials[p.material]?.name??'',skin=o.n.skin===undefined?null:f.g.skins[o.n.skin];if(!keep(mat,!!skin,o.name))continue;
      const P=f.read(p.attributes.POSITION),U=p.attributes.TEXCOORD_0===undefined?null:f.read(p.attributes.TEXCOORD_0),idx=p.indices===undefined?[...Array(P.length/3).keys()]:Array.from(f.read(p.indices)),jo=skin&&f.read(p.attributes.JOINTS_0),we=skin&&f.read(p.attributes.WEIGHTS_0),ib=skin&&f.read(skin.inverseBindMatrices),mats=skin?.joints.map((j,k)=>f.rest.get(f.nodes[j]).clone().multiply(new T.Matrix4().fromArray(ib,k*16))),names=skin?.joints.map(j=>home(f.nodes[j])),pos=[],bone=[];
      for(let i=0;i<P.length/3;i++){const v=V(P[i*3],P[i*3+1],P[i*3+2]);if(!skin){pos.push(v.applyMatrix4(f.rest.get(o)));bone.push({[home(o)]:1});continue;}
        const a=V(),sum={};let all=0;for(let k=0;k<4;k++)all+=we[i*4+k];for(let k=0;k<4;k++){const w=we[i*4+k]/(all||1);if(!w)continue;a.addScaledVector(v.clone().applyMatrix4(mats[jo[i*4+k]]),w);const h=names[jo[i*4+k]];sum[h]=(sum[h]??0)+w;}pos.push(a);bone.push(sum);}
      list.push({mat,pos,bone,idx,uv:U});}}
  return list;
}

// ---------- 도형 ----------
export const blank=()=>({p:[],n:[],uv:[],bone:[],slot:[],tri:[]});
const keyOf=p=>Math.round(p.x*4e3)+','+Math.round(p.y*4e3)+','+Math.round(p.z*4e3);
const main=b=>{let r='root',w=0;for(const k in b)if(b[k]>w){w=b[k];r=k;}return r;};
export const mainBone=main;
export function append(m,o){const at=m.p.length;for(const k of['p','n','uv','bone','slot'])for(const v of o[k])m[k].push(v);for(const i of o.tri)m.tri.push(i+at);return m;}
// 꺾인 각이 angle보다 작은 면끼리 법선을 섞는다
export function creased(m,angle){
  const F=m.tri.length/3,fn=[],at=new Map(),cos=Math.cos(angle),r=blank(),seen=new Map();
  for(let f=0;f<F;f++){const [a,b,c]=[0,1,2].map(k=>m.p[m.tri[f*3+k]]);fn.push(b.clone().sub(a).cross(c.clone().sub(a)));for(let k=0;k<3;k++){const q=keyOf(m.p[m.tri[f*3+k]]);at.has(q)?at.get(q).push(f*3+k):at.set(q,[f*3+k]);}}
  const un=fn.map(v=>v.clone().normalize());
  for(let c=0;c<m.tri.length;c++){const f=c/3|0,i=m.tri[c],q=keyOf(m.p[i]),n=V();for(const d of at.get(q)){const g=d/3|0;if(un[g].dot(un[f])>=cos)n.addScaledVector(un[g],Math.sqrt(fn[g].length()+1e-9));}n.normalize();if(!n.lengthSq())n.set(0,1,0);
    const key=q+'|'+[n.x,n.y,n.z].map(v=>Math.round(v*24))+'|'+m.slot[i]+'|'+(m.uv[i]??[]).map(v=>v.toFixed(4));let j=seen.get(key);if(j===undefined){seen.set(key,j=r.p.length);r.p.push(m.p[i].clone());r.n.push(n);r.uv.push(m.uv[i]);r.bone.push(m.bone[i]);r.slot.push(m.slot[i]);}r.tri.push(j);}
  return r;
}
// 굽은 삼각형으로 나눠 각진 윤곽을 둥글린다. 변이 long보다 긴 곳만 나눈다.
export function rounder(m,long){
  const r={p:[...m.p],n:[...m.n],uv:[...m.uv],bone:[...m.bone],slot:[...m.slot],tri:[]},mids=new Map(),same=new Map();
  const mid=(a,b)=>{if(m.p[a].distanceTo(m.p[b])<=long)return -1;const k=a<b?a+'_'+b:b+'_'+a;if(mids.has(k))return mids.get(k);const p=m.p[a],q=m.p[b],e=q.clone().sub(p),c1=p.clone().addScaledVector(e,1/3).addScaledVector(m.n[a],-e.dot(m.n[a])/3),c2=q.clone().addScaledVector(e,-1/3).addScaledVector(m.n[b],e.dot(m.n[b])/3),x=p.clone().add(q).multiplyScalar(.125).addScaledVector(c1,.375).addScaledVector(c2,.375),bone={};for(const s of[m.bone[a],m.bone[b]])for(const j in s)bone[j]=(bone[j]??0)+s[j]/2;
    r.p.push(x);r.n.push(m.n[a].clone().add(m.n[b]).normalize());r.uv.push(m.uv[a]&&m.uv[b]?m.uv[a].map((v,i)=>(v+m.uv[b][i])/2):null);r.bone.push(bone);r.slot.push(m.slot[a]);mids.set(k,r.p.length-1);const A=keyOf(p),B=keyOf(q),e2=A<B?A+'/'+B:B+'/'+A;same.has(e2)?same.get(e2).push(r.p.length-1):same.set(e2,[r.p.length-1]);return r.p.length-1;};
  for(let f=0;f<m.tri.length;f+=3){const [a,b,c]=m.tri.slice(f,f+3),x=mid(a,b),y=mid(b,c),z=mid(c,a),n=(x>=0)+(y>=0)+(z>=0);
    if(!n)r.tri.push(a,b,c);else if(n===3)r.tri.push(a,x,z,x,b,y,z,y,c,x,y,z);else{const loop=[a];if(x>=0)loop.push(x);loop.push(b);if(y>=0)loop.push(y);loop.push(c);if(z>=0)loop.push(z);const s=loop.findIndex(i=>i===x||i===y||i===z);for(let i=1;i+1<loop.length;i++)r.tri.push(loop[s],loop[(s+i)%loop.length],loop[(s+i+1)%loop.length]);}}
  for(const l of same.values())if(l.length>1){const c=V();for(const i of l)c.add(r.p[i]);c.divideScalar(l.length);for(const i of l)r.p[i]=c.clone();}
  return r;
}
// 장갑판: rule(가운데, 법선, 뼈, 자리)이 같은 이름을 준 면들을 한 판으로 묶어 h만큼 띄운다. 판 둘레의 얇은 옆면은 seam 색이라 이음새가 빛난다.
export function plates(m,rule,{h=.02,slot='plate',seam='dark',gap=.012,calm=5}={}){
  const F=m.tri.length/3,groups=new Map(),out=blank(),keep=[];
  for(let f=0;f<F;f++){const ids=m.tri.slice(f*3,f*3+3),[a,b,c]=ids.map(i=>m.p[i]),n=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),mid=a.clone().add(b).add(c).divideScalar(3),k=rule(mid,n,main(m.bone[ids[0]]),m.slot[ids[0]]);if(k){const o=typeof k==='string'?{key:k}:k;groups.has(o.key)?groups.get(o.key).f.push(f):groups.set(o.key,{...o,f:[f]});}else keep.push(f);}
  const hidden=new Set();
  for(const g of groups.values()){if(g.f.length<4)continue;
    const H=g.h??h,at=new Map(),vs=[],tri=[];for(const f of g.f){const t=[];for(let k=0;k<3;k++){const i=m.tri[f*3+k],q=keyOf(m.p[i]);let v=at.get(q);if(!v){at.set(q,v={id:vs.length,p:m.p[i].clone(),n:V(),bone:m.bone[i],near:new Set(),edge:false});vs.push(v);}v.n.add(m.n[i]);t.push(v.id);}if(new Set(t).size===3)tri.push(t);}
    const edges=new Map();for(const t of tri)for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],q=Math.min(a,b)+'_'+Math.max(a,b);edges.has(q)?edges.set(q,null):edges.set(q,[a,b]);vs[a].near.add(b);vs[b].near.add(a);}
    const rim=[...edges.values()].filter(Boolean);const ring=vs.map(()=>[]);for(const [a,b]of rim){vs[a].edge=vs[b].edge=true;ring[a].push(b);ring[b].push(a);}for(const v of vs)v.n.normalize();
    for(let s=0;s<calm*2;s++){const next=vs.map((v,i)=>{if(!v.edge||ring[i].length!==2)return v.p;const c=vs[ring[i][0]].p.clone().add(vs[ring[i][1]].p).multiplyScalar(.5).sub(v.p);c.addScaledVector(v.n,-c.dot(v.n));return v.p.clone().addScaledVector(c,s%2?-.52:.5);});vs.forEach((v,i)=>v.p=next[i]);}
    const top=vs.map(v=>{const p=v.p.clone();if(v.edge){const inward=V();for(const j of v.near)if(!vs[j].edge)inward.add(vs[j].p.clone().sub(v.p));if(inward.lengthSq()>0)p.addScaledVector(inward.normalize(),Math.min(gap,.02));return p.addScaledVector(v.n,H*.72);}return p.addScaledVector(v.n,H);});
    const at0=out.p.length,S0=g.slot??slot,S1=g.seam??seam,push=(p,v,s)=>{out.p.push(p);out.n.push(v.n.clone());out.uv.push(null);out.bone.push(v.bone);out.slot.push(s);return out.p.length-1;};vs.forEach((v,i)=>push(top[i],v,S0));for(const t of tri)out.tri.push(...t.map(i=>i+at0));
    for(const [a,b]of rim){const q=[top[a],top[b]],low=[vs[a],vs[b]].map((v,k)=>q[k].clone().addScaledVector(v.n,-H*.95)),i=[push(q[0].clone(),vs[a],S1),push(q[1].clone(),vs[b],S1),push(low[1],vs[b],S1),push(low[0],vs[a],S1)];out.tri.push(i[0],i[3],i[2],i[0],i[2],i[1]);}
    // 판에 다 덮인 바닥 면은 버린다
    for(const f of g.f)if([0,1,2].every(k=>!at.get(keyOf(m.p[m.tri[f*3+k]])).edge))hidden.add(f);}
  const base={...m,tri:[]};for(let f=0;f<F;f++)if(!hidden.has(f))base.tri.push(...m.tri.slice(f*3,f*3+3));
  return append(append(blank(),base),out);
}
// three 도형 하나를 부품으로. bone은 이름이거나 (점)=>몫. at, r(각도), s(크기)
export function part(g,slot,bone,{at=[0,0,0],r=[0,0,0],s=1,order='XYZ'}={}){
  const M=new T.Matrix4().compose(V(...at),new T.Quaternion().setFromEuler(new T.Euler(...r,order)),typeof s==='number'?V(s,s,s):V(...s)),m=blank();g=g.clone().applyMatrix4(M);const P=g.attributes.position,N=g.attributes.normal,flip=M.determinant()<0;
  for(let i=0;i<P.count;i++){const p=V().fromBufferAttribute(P,i);m.p.push(p);m.n.push(V().fromBufferAttribute(N,i).normalize());m.uv.push(null);m.bone.push(typeof bone==='function'?bone(p):typeof bone==='object'?bone:{[bone]:1});m.slot.push(slot);}
  m.tri=g.index?Array.from(g.index.array):[...Array(P.count).keys()];if(flip)for(let i=0;i<m.tri.length;i+=3)[m.tri[i],m.tri[i+1]]=[m.tri[i+1],m.tri[i]];
  // 겹친 삼각형(극점)은 버린다
  const t=[];for(let i=0;i<m.tri.length;i+=3){const [a,b,c]=m.tri.slice(i,i+3);if(m.p[b].clone().sub(m.p[a]).cross(m.p[c].clone().sub(m.p[a])).lengthSq()>1e-14)t.push(a,b,c);}m.tri=t;return m;
}
// 점들을 지나는 관. radii는 숫자이거나 (0~1)=>굵기, bone은 이름이거나 (0~1)=>몫
export function tube(points,radii,slot,bone,{sides=8,seg=points.length*4,flat=1,cap=true}={}){
  const c=new T.CatmullRomCurve3(points.map(p=>V(...p))),fr=c.computeFrenetFrames(seg,false),m=blank(),R=typeof radii==='function'?radii:()=>radii,B=typeof bone==='function'?bone:()=>({[bone]:1});
  for(let i=0;i<=seg;i++){const t=i/seg,p=c.getPointAt(t),r=Math.max(.0008,R(t));for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,n=fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i],Math.sin(a)*flat);m.p.push(p.clone().addScaledVector(n,r));m.n.push(n.normalize());m.uv.push(null);m.bone.push(B(t));m.slot.push(typeof slot==='function'?slot(t,j):slot);}}
  for(let i=0;i<seg;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides;m.tri.push(a,b,a+sides,b,b+sides,a+sides);}
  if(cap)for(const i of[0,seg]){const k=m.p.length,t=i/seg;m.p.push(c.getPointAt(t));m.n.push(fr.tangents[i].clone().multiplyScalar(i?1:-1));m.uv.push(null);m.bone.push(B(t));m.slot.push(m.slot[i*sides]);for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides;m.tri.push(...(i?[k,a,b]:[k,b,a]));}}
  return m;
}
export const mirror=m=>{const r={...m,p:m.p.map(p=>V(-p.x,p.y,p.z)),n:m.n.map(p=>V(-p.x,p.y,p.z)),bone:m.bone.map(b=>Object.fromEntries(Object.entries(b).map(([k,w])=>[swapSide(k),w]))),tri:[...m.tri],uv:[...m.uv],slot:[...m.slot]};for(let i=0;i<r.tri.length;i+=3)[r.tri[i],r.tri[i+1]]=[r.tri[i+1],r.tri[i]];return r;};
export const swapSide=k=>/\.L$/.test(k)?k.slice(0,-1)+'R':/\.R$/.test(k)?k.slice(0,-1)+'L':/\.L\./.test(k)?k.replace('.L.','.R.'):k;
export const ball=(d=3)=>new T.IcosahedronGeometry(1,d);
export const cyl=(a,b,h,n=14)=>new T.CylinderGeometry(a,b,h,n,1);
export const box=(w,h,d,b=.18)=>{const k=Math.min(w,h,d)*b,s=new T.Shape(),x=w/2-k,y=h/2-k;s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d-k*2,bevelEnabled:true,bevelSize:k,bevelThickness:k,bevelSegments:1});g.translate(0,0,-d/2+k);return g;};

// ---------- 마무리 ----------
const RAYS=[...Array(36)].map((_,i)=>{const y=Math.sqrt((i+.5)/36),a=i*2.39996,r=Math.sqrt(1-y*y);return V(Math.cos(a)*r,y,Math.sin(a)*r);});
export function shade(m,far){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(m.p.flatMap(p=>[p.x,p.y,p.z]),3));g.setIndex([...m.tri]);const bvh=new MeshBVH(g),ray=new T.Ray(),q=new T.Quaternion(),up=V(0,1,0);
  m.k=m.p.map((p,i)=>{const n=m.n[i];q.setFromUnitVectors(up,n);let open=0;for(const r of RAYS){ray.direction.copy(r).applyQuaternion(q);ray.origin.copy(p).addScaledVector(n,.005);const hit=bvh.raycastFirst(ray,T.DoubleSide);open+=hit&&hit.distance<far?smooth(0,far,hit.distance)*.85:1;}return clamp(.36+.68*Math.pow(open/RAYS.length,1.15),.25,1.1);});return m;
}
// 그림 자리: 그림이 있는 모델은 제 자리를, 나머지는 면의 방향대로 상자를 씌우듯 결을 입힌다
export function unwrap(m,slots,cells,tile=.62){
  const r={...blank(),k:[]},seen=new Map();
  for(let f=0;f<m.tri.length;f+=3){const ids=m.tri.slice(f,f+3),c=V(),n=V();for(const i of ids){c.add(m.p[i]);n.add(m.n[i]);}c.divideScalar(3);const ax=Math.abs(n.x)>Math.abs(n.y)&&Math.abs(n.x)>Math.abs(n.z)?0:Math.abs(n.y)>Math.abs(n.z)?1:2,uvOf=p=>ax===0?[p.z,p.y]:ax===1?[p.x,p.z]:[p.x,p.y],o=uvOf(c).map(v=>Math.floor(v/tile));
    for(const i of ids){const s=slots[m.slot[i]];if(!s)throw Error('색 자리가 없다 '+m.slot[i]);const cell=cells[s.tex??'metal'],own=m.uv[i]&&s.mech!==undefined,key=own?i+'u':i+'/'+ax+o;let j=seen.get(key);if(j===undefined){seen.set(key,j=r.p.length);for(const k of['p','n','bone','slot','k'])r[k].push(m[k][i]);
      if(own){const q=cells['mech'+s.mech];r.uv.push([q[0]+clamp(m.uv[i][0],.002,.998)*q[2],q[1]+clamp(m.uv[i][1],.002,.998)*q[2]]);}else{const t=uvOf(m.p[i]).map((v,k)=>clamp(v/tile-o[k]+.25,0,1.5));r.uv.push([cell[0]+t[0]*cell[2],cell[1]+t[1]*cell[2]]);}}r.tri.push(j);}}
  return r;
}
export function levels(m,names,counts){
  const n=m.p.length,pos=new Float32Array(n*3),A=5,attr=new Float32Array(n*A);m.p.forEach((p,i)=>{p.toArray(pos,i*3);m.n[i].toArray(attr,i*A);attr[i*A+3]=names.indexOf(m.slot[i])*3;attr[i*A+4]=m.k[i];});
  const lods=[];let base=new Uint32Array(m.tri);for(const [k,c]of counts.entries()){const want=Math.min(base.length,Math.round(c)*3),[r]=S.simplifyWithAttributes(base,pos,3,attr,A,[.2,.2,.2,1,.15],null,want,k?.25:.03,k?['Permissive']:[]);lods.push(r);}
  const use=new Map(),keep=[];for(const l of lods)for(const i of l)if(!use.has(i)){use.set(i,keep.length);keep.push(i);}
  const pick=k=>keep.map(i=>m[k][i]);return {p:pick('p'),n:pick('n'),uv:pick('uv'),bone:pick('bone'),slot:pick('slot'),k:pick('k'),lods:lods.map(l=>Array.from(l,i=>use.get(i)))};
}
