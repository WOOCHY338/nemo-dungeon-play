// people.mjs — 사람 모델과 동작을 한 파일로 굽는다: assets/models/people.bin(도형·동작)과 people.webp(살결·가죽 그림).
// 쓰는 법: node tools/people.mjs <원본 폴더> <npm 꾸러미 폴더>
// 원본 폴더에는 Quaternius의 CC0 꾸러미가 있어야 한다: base/(Universal Base Characters), outfits/(Modular Character Outfits), men/, women/(Ultimate Modular Men·Women), ual.glb(Universal Animation Library)
// 꾸러미 폴더(node_modules)에는 meshoptimizer, sharp, three-mesh-bvh, three@0.160이 있어야 한다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const [src,deps]=process.argv.slice(2),need=createRequire(path.resolve(deps,'x.js')),load=n=>import(pathToFileURL(need.resolve(n)).href);
const T=await load('three'),{MeshBVH}=await load('three-mesh-bvh'),{MeshoptSimplifier:S}=await load('meshoptimizer'),sharp=need('sharp');await S.ready;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const out=path.resolve(import.meta.dirname,'../assets/models');

// ---------- 뼈대 ----------
// 쉬는 자세(회전 0)는 팔을 내린 차렷이고, 살을 묶는 자세는 팔을 벌린 T자다.
const BONES=['root','torso','chest','neck','head'],PARENT=[-1,0,1,2,3];
for(const s of['L','R']){const at=BONES.length;BONES.push('clav_'+s,'arm_'+s,'forearm_'+s,'hand_'+s,'fingers_'+s,'tips_'+s,'leg_'+s,'shin_'+s,'foot_'+s,'toe_'+s);PARENT.push(2,at,at+1,at+2,at+3,at+4,0,at+6,at+7,at+8);}
const ID=Object.fromEntries(BONES.map((b,i)=>[b,i]));
// 원본의 뼈 이름 → 이 뼈대
const UE={pelvis:'root',root:'root',spine_01:'torso',spine_02:'torso',spine_03:'chest',neck_01:'neck',Head:'head'},QM={Root:'root',Hips:'root',Abdomen:'torso',Torso:'torso',Chest:'chest',Neck:'neck',Head:'head',Head_end:'head'};
for(const [l,s]of[['l','L'],['r','R']]){Object.assign(UE,{['clavicle_'+l]:'clav_'+s,['upperarm_'+l]:'arm_'+s,['lowerarm_'+l]:'forearm_'+s,['hand_'+l]:'hand_'+s,['thigh_'+l]:'leg_'+s,['calf_'+l]:'shin_'+s,['foot_'+l]:'foot_'+s,['ball_'+l]:'toe_'+s,['ball_leaf_'+l]:'toe_'+s});
  for(const f of['index','middle','ring','pinky'])Object.assign(UE,{[`${f}_01_${l}`]:'fingers_'+s,[`${f}_02_${l}`]:'tips_'+s,[`${f}_03_${l}`]:'tips_'+s,[`${f}_04_leaf_${l}`]:'tips_'+s});for(const k of['01','02','03','04_leaf'])UE[`thumb_${k}_${l}`]='hand_'+s;
  Object.assign(QM,{['Shoulder.'+s]:'clav_'+s,['UpperArm.'+s]:'arm_'+s,['LowerArm.'+s]:'forearm_'+s,['Hand.'+s]:'hand_'+s,['UpperLeg.'+s]:'leg_'+s,['LowerLeg.'+s]:'shin_'+s,['Foot.'+s]:'foot_'+s,['Foot.'+s+'_end']:'foot_'+s});
  for(const f of['Index','Middle','Ring','Pinky'])Object.assign(QM,{[`${f}2.${s}`]:'fingers_'+s,[`${f}3.${s}`]:'tips_'+s,[`${f}4.${s}`]:'tips_'+s,[`${f}4.${s}_end`]:'tips_'+s});for(const k of['Thumb2','Thumb3'])QM[k+'.'+s]='hand_'+s;QM['Thumb3.'+s+'_end']='hand_'+s;}

// ---------- glTF 읽기 ----------
const KIND={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},WIDE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},UNIT={5120:127,5121:255,5122:32767,5123:65535};
function gltf(file){
  let b=fs.readFileSync(file),g,bin;if(file.endsWith('.glb')){const n=b.readUInt32LE(12);g=JSON.parse(b.subarray(20,20+n));bin=b.subarray(28+n);}else{g=JSON.parse(b);bin=fs.readFileSync(path.join(path.dirname(file),path.basename(g.buffers[0].uri)));}
  const read=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],K=KIND[a.componentType],w=WIDE[a.type],step=v.byteStride||w*K.BYTES_PER_ELEMENT,at=(v.byteOffset||0)+(a.byteOffset||0),r=new Float64Array(a.count*w),d=new DataView(bin.buffer,bin.byteOffset),get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];for(let k=0;k<a.count;k++)for(let j=0;j<w;j++)r[k*w+j]=d[get](at+k*step+j*K.BYTES_PER_ELEMENT,true)/(a.normalized?UNIT[a.componentType]:1);return r;};
  const nodes=g.nodes.map(n=>({n,name:n.name,m:n.matrix?new T.Matrix4().fromArray(n.matrix):new T.Matrix4().compose(V(...(n.translation??[0,0,0])),new T.Quaternion(...(n.rotation??[0,0,0,1])),V(...(n.scale??[1,1,1])))}));g.nodes.forEach((n,i)=>{for(const c of n.children??[])nodes[c].up=nodes[i];});
  const world=o=>o.w??=o.up?world(o.up).clone().multiply(o.m):o.m.clone();nodes.forEach(world);return {g,read,nodes,by:Object.fromEntries(nodes.map(o=>[o.name,o]))};
}
// 묶인 메시를 묶은 자세의 세계 좌표로 편다. keep(이름)이 거짓인 메시는 버린다.
function soup(file,names,keep=()=>true){
  const f=gltf(file),list=[];
  for(const o of f.nodes){if(o.n.mesh===undefined)continue;const me=f.g.meshes[o.n.mesh];
    for(const p of me.primitives){const mat=f.g.materials[p.material]?.name??'';if(!keep(o.name,mat))continue;
      const P=f.read(p.attributes.POSITION),N=f.read(p.attributes.NORMAL),U=p.attributes.TEXCOORD_0===undefined?null:f.read(p.attributes.TEXCOORD_0),idx=Array.from(f.read(p.indices)),n=P.length/3,pos=[],nor=[],J=[],W=[];
      const skin=o.n.skin===undefined?null:f.g.skins[o.n.skin],jo=skin&&f.read(p.attributes.JOINTS_0),we=skin&&f.read(p.attributes.WEIGHTS_0),ib=skin&&f.read(skin.inverseBindMatrices),mats=skin?skin.joints.map((j,k)=>f.nodes[j].w.clone().multiply(new T.Matrix4().fromArray(ib,k*16))):null,home=skin?.joints.map(j=>{let q=f.nodes[j];while(q&&!names[q.name])q=q.up;return ID[names[q?.name]??'root'];});
      for(let i=0;i<n;i++){const v=V(P[i*3],P[i*3+1],P[i*3+2]),m=V(N[i*3],N[i*3+1],N[i*3+2]);
        if(skin){const a=V(),b=V(),sum={};for(let k=0;k<4;k++){const w=we[i*4+k];if(!w)continue;const M=mats[jo[i*4+k]];a.addScaledVector(v.clone().applyMatrix4(M),w);b.addScaledVector(m.clone().transformDirection(M),w);const h=home[jo[i*4+k]];sum[h]=(sum[h]??0)+w;}pos.push(a);nor.push(b.normalize());J.push(sum);}
        else{pos.push(v.applyMatrix4(o.w));nor.push(m.transformDirection(o.w));J.push({[ID.head]:1});}}
      list.push({mesh:o.name,mat,pos,nor,uv:U,bone:J,idx});}}
  return {list,f};
}
const jointsOf=(f,names)=>{const J=[];for(const o of f.nodes){const k=names[o.name];if(k!==undefined&&k in ID){const i=ID[k];if(!J[i])J[i]=V().setFromMatrixPosition(o.w);}}return J;};
const UEfirst={root:'pelvis',torso:'spine_01',chest:'spine_03',neck:'neck_01',head:'Head'},QMfirst={root:'Hips',torso:'Abdomen',chest:'Chest',neck:'Neck',head:'Head'};
for(const [l,s]of[['l','L'],['r','R']]){Object.assign(UEfirst,{['clav_'+s]:'clavicle_'+l,['arm_'+s]:'upperarm_'+l,['forearm_'+s]:'lowerarm_'+l,['hand_'+s]:'hand_'+l,['fingers_'+s]:'middle_01_'+l,['tips_'+s]:'middle_02_'+l,['leg_'+s]:'thigh_'+l,['shin_'+s]:'calf_'+l,['foot_'+s]:'foot_'+l,['toe_'+s]:'ball_'+l});Object.assign(QMfirst,{['clav_'+s]:'Shoulder.'+s,['arm_'+s]:'UpperArm.'+s,['forearm_'+s]:'LowerArm.'+s,['hand_'+s]:'Hand.'+s,['fingers_'+s]:'Middle2.'+s,['tips_'+s]:'Middle3.'+s,['leg_'+s]:'UpperLeg.'+s,['shin_'+s]:'LowerLeg.'+s,['foot_'+s]:'Foot.'+s,['toe_'+s]:'Foot.'+s});}
const rest=(f,first)=>BONES.map(b=>V().setFromMatrixPosition(f.by[first[b]].w));

// ---------- 뼈대 둘(남, 여) ----------
const rigs=['Male','Female'].map(k=>rest(gltf(path.join(src,`outfits/${k}_Ranger.gltf`)),UEfirst));
for(const r of rigs){const z=r[ID.leg_L].z;for(const p of r)p.z-=z;for(const s of['L','R']){const m=s==='L'?1:-1;for(const b of['clav_','arm_','forearm_','hand_','fingers_','tips_','leg_','shin_','foot_','toe_']){const p=r[ID[b+s]],q=r[ID[b+(s==='L'?'R':'L')]];if(s==='L'){p.y=q.y=(p.y+q.y)/2;p.z=q.z=(p.z+q.z)/2;p.x=(Math.abs(p.x)+Math.abs(q.x))/2;q.x=-p.x;}}}for(const b of['root','torso','chest','neck','head'])r[ID[b]].x=0;}
// 살을 원본의 뼈에서 이 뼈로 옮긴다. 마디 길이는 맞추고 굵기는 k배만 한다.
function refit(list,from,to,k=1){
  const kid={torso:'chest',chest:'neck',neck:'head'};for(const s of['L','R'])Object.assign(kid,{['clav_'+s]:'arm_'+s,['arm_'+s]:'forearm_'+s,['forearm_'+s]:'hand_'+s,['hand_'+s]:'fingers_'+s,['fingers_'+s]:'tips_'+s,['leg_'+s]:'shin_'+s,['shin_'+s]:'foot_'+s});
  const move=BONES.map((b,i)=>{const a=from[i],c=to[i],M=new T.Matrix3().set(k,0,0,0,k,0,0,0,k);if(kid[b]){const j=ID[kid[b]],d=from[j].clone().sub(a),e=to[j].clone().sub(c),axis=Math.abs(d.y)>Math.abs(d.x)?1:0,s=clamp(Math.abs(e.getComponent(axis)/d.getComponent(axis)),.75,1.45);M.elements[axis*4]=s;}return p=>p.clone().sub(a).applyMatrix3(M).add(c);});
  for(const g of list)g.pos=g.pos.map((p,i)=>{const r=V();for(const b in g.bone[i])r.addScaledVector(move[b](p),g.bone[i][b]);return r;});return list;
}

// ---------- 도형 다듬기 ----------
// 한 몸: 꼭짓점 {p,n,uv,bone,slot,k(밝기)}과 삼각형. 자리가 같은 꼭짓점을 찾아 매끈한 법선을 다시 만든다.
const keyOf=p=>Math.round(p.x*5e3)+','+Math.round(p.y*5e3)+','+Math.round(p.z*5e3);
function join(list,slotOf){const m={p:[],n:[],uv:[],bone:[],slot:[],tri:[]};for(const g of list){const at=m.p.length,slot=slotOf(g);g.pos.forEach((p,i)=>{m.p.push(p);m.n.push(g.nor[i]);m.uv.push(g.uv?[g.uv[i*2],g.uv[i*2+1]]:null);m.bone.push(g.bone[i]);m.slot.push(typeof slot==='function'?slot(i,g):slot);});for(const i of g.idx)m.tri.push(i+at);}return m;}
function creased(m,angle){ // 면을 풀어 꺾인 각이 angle보다 작은 면끼리 법선을 섞고, 같은 것끼리 다시 묶는다
  const F=m.tri.length/3,fn=[],at=new Map(),cos=Math.cos(angle);
  for(let f=0;f<F;f++){const [a,b,c]=[0,1,2].map(k=>m.p[m.tri[f*3+k]]);fn.push(b.clone().sub(a).cross(c.clone().sub(a)));for(let k=0;k<3;k++){const q=keyOf(m.p[m.tri[f*3+k]]);at.has(q)?at.get(q).push(f*3+k):at.set(q,[f*3+k]);}}
  const un=fn.map(v=>v.clone().normalize()),r={p:[],n:[],uv:[],bone:[],slot:[],tri:[]},seen=new Map();
  const turn=c=>{const f=c/3|0,k=c%3,[a,b,d]=[0,1,2].map(j=>m.p[m.tri[f*3+(k+j)%3]]);return b.clone().sub(a).angleTo(d.clone().sub(a))||.01;};
  for(let c=0;c<m.tri.length;c++){const f=c/3|0,i=m.tri[c],q=keyOf(m.p[i]),n=V();for(const d of at.get(q)){const g=d/3|0;if(un[g].dot(un[f])>=cos)n.addScaledVector(un[g],turn(d)*Math.sqrt(fn[g].length()+1e-9));}n.normalize();if(!n.lengthSq())n.copy(m.n[i]);
    const key=q+'|'+[n.x,n.y,n.z].map(v=>Math.round(v*24))+'|'+m.slot[i]+'|'+(m.uv[i]??[]).map(v=>v.toFixed(4));let j=seen.get(key);if(j===undefined){seen.set(key,j=r.p.length);r.p.push(m.p[i].clone());r.n.push(n);r.uv.push(m.uv[i]);r.bone.push(m.bone[i]);r.slot.push(m.slot[i]);}r.tri.push(j);}
  return r;
}
// 굽은 삼각형으로 나누기(PN): 각진 모델의 윤곽을 둥글린다. want(삼각형)인 것만, 변이 long보다 긴 곳만 나눈다.
function rounder(m,long,want=()=>true){
  const r={p:[...m.p],n:[...m.n],uv:[...m.uv],bone:[...m.bone],slot:[...m.slot],tri:[]},mids=new Map(),same=new Map(),cut=new Set(),K=(a,b)=>{const x=keyOf(m.p[a]),y=keyOf(m.p[b]);return x<y?x+'/'+y:y+'/'+x;};
  for(let f=0;f<m.tri.length;f+=3)if(want(f/3))for(let k=0;k<3;k++){const a=m.tri[f+k],b=m.tri[f+(k+1)%3];if(m.p[a].distanceTo(m.p[b])>long)cut.add(K(a,b));}
  const mid=(a,b)=>{if(!cut.has(K(a,b)))return -1;const k=a<b?a+'_'+b:b+'_'+a;if(mids.has(k))return mids.get(k);const p=m.p[a],q=m.p[b],e=q.clone().sub(p),c1=p.clone().addScaledVector(e,1/3).addScaledVector(m.n[a],-e.dot(m.n[a])/3),c2=q.clone().addScaledVector(e,-1/3).addScaledVector(m.n[b],e.dot(m.n[b])/3),x=p.clone().add(q).multiplyScalar(.125).addScaledVector(c1,.375).addScaledVector(c2,.375),lin=p.clone().add(q).multiplyScalar(.5),bone={};for(const s of[m.bone[a],m.bone[b]])for(const j in s)bone[j]=(bone[j]??0)+s[j]/2;
    r.p.push(lin.lerp(x,.85));r.n.push(m.n[a].clone().add(m.n[b]).normalize());r.uv.push(m.uv[a]&&m.uv[b]?m.uv[a].map((v,i)=>(v+m.uv[b][i])/2):null);r.bone.push(bone);r.slot.push(m.slot[a]);mids.set(k,r.p.length-1);const e2=K(a,b);same.has(e2)?same.get(e2).push(r.p.length-1):same.set(e2,[r.p.length-1]);return r.p.length-1;};
  for(let f=0;f<m.tri.length;f+=3){const [a,b,c]=m.tri.slice(f,f+3),x=mid(a,b),y=mid(b,c),z=mid(c,a),n=(x>=0)+(y>=0)+(z>=0);
    if(!n)r.tri.push(a,b,c);else if(n===3)r.tri.push(a,x,z,x,b,y,z,y,c,x,y,z);else{const loop=[a];if(x>=0)loop.push(x);loop.push(b);if(y>=0)loop.push(y);loop.push(c);if(z>=0)loop.push(z);/* 새 점에서 부채꼴로 */const s=loop.findIndex(i=>i===x||i===y||i===z);for(let i=1;i+1<loop.length;i++)r.tri.push(loop[s],loop[(s+i)%loop.length],loop[(s+i+1)%loop.length]);}}
  // 법선이 갈라진 모서리에서도 벌어지지 않게 같은 변의 새 점은 한자리에 모은다
  for(const l of same.values())if(l.length>1){const c=V();for(const i of l)c.add(r.p[i]);c.divideScalar(l.length);for(const i of l)r.p[i]=c.clone();}
  return r;
}
// 자리가 같은 꼭짓점의 법선이 갈라져 벌어지지 않게 자리를 맞춘다
function weld(m){const at=new Map();m.p.forEach((p,i)=>{const k=keyOf(p);at.has(k)?at.get(k).push(i):at.set(k,[i]);});return at;}
// 옷 주름: 팔꿈치·무릎·허리처럼 접히는 곳에 살짝 비낀 골을 판다. 법선도 같이 기울인다.
function wrinkle(m,rig,slots,amount=1){
  const H=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s);},noise=(x,y,z)=>{const i=[x,y,z].map(Math.floor),f=[x-i[0],y-i[1],z-i[2]].map(t=>t*t*(3-2*t));let r=0;for(let k=0;k<8;k++){const a=k&1,b=k>>1&1,c=k>>2;r+=H(i[0]+a,i[1]+b,i[2]+c)*(a?f[0]:1-f[0])*(b?f[1]:1-f[1])*(c?f[2]:1-f[2]);}return r;};
  const spots=[];for(const s of['L','R'])for(const [b,r,ax]of[['forearm_',.11,0],['shin_',.13,1],['arm_',.1,0],['foot_',.1,1],['leg_',.13,1]])spots.push([rig[ID[b+s]],r,ax]);spots.push([rig[ID.torso],.13,1]);
  const high=(p)=>{let h=0;for(const [c,r,ax]of spots){const d=p.distanceTo(c);if(d>r*1.6)continue;const w=1-smooth(r*.35,r*1.6,d),t=ax?p.y:p.x,u=ax?Math.atan2(p.x-c.x,p.z-c.z):Math.atan2(p.y-c.y,p.z-c.z),q=Math.sin((t*62+u*1.15+noise(p.x*14,p.y*14,p.z*14)*5.2))*.5+.5;h+=w*(q*q*(3-2*q)-.5);}return h*.0042+(noise(p.x*9+7,p.y*7,p.z*9)-.5)*.0036;};
  const P=m.p.map(p=>p.clone());m.p.forEach((_,i)=>{if(!slots.includes(m.slot[i]))return;const p=P[i],n=m.n[i],e=.004,g=V(high(V(p.x+e,p.y,p.z))-high(V(p.x-e,p.y,p.z)),high(V(p.x,p.y+e,p.z))-high(V(p.x,p.y-e,p.z)),high(V(p.x,p.y,p.z+e))-high(V(p.x,p.y,p.z-e))).multiplyScalar(amount*.5/e);g.addScaledVector(n,-g.dot(n));m.w??=[];m.w[i]=high(p)/.0042;m.nn??=[];m.nn[i]=n.clone().sub(g.multiplyScalar(1.5)).normalize();});
  if(m.nn)m.n=m.n.map((n,i)=>m.nn[i]??n);
}
const geo=m=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(m.p.flatMap(p=>[p.x,p.y,p.z]),3));g.setIndex([...m.tri]);return g;};
// 구석 그늘: 꼭짓점마다 위쪽 반구로 빛줄기를 쏘아 막히는 만큼 어둡게 한다
const RAYS=[...Array(40)].map((_,i)=>{const y=Math.sqrt((i+.5)/40),a=i*2.39996,r=Math.sqrt(1-y*y);return V(Math.cos(a)*r,y,Math.sin(a)*r);});
function shadow(m,others=[]){
  const all=[m,...others],g=new T.BufferGeometry(),pos=[],idx=[];for(const o of all){const at=pos.length/3;for(const p of o.p)pos.push(p.x,p.y,p.z);for(const i of o.tri)idx.push(i+at);}g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const bvh=new MeshBVH(g),ray=new T.Ray(),q=new T.Quaternion(),up=V(0,1,0);m.k=m.p.map((p,i)=>{const n=m.n[i];q.setFromUnitVectors(up,n);let open=0;for(const r of RAYS){ray.direction.copy(r).applyQuaternion(q);ray.origin.copy(p).addScaledVector(n,.004);const hit=bvh.raycastFirst(ray,T.DoubleSide);open+=hit&&hit.distance<.28?smooth(0,.28,hit.distance)*.8:1;}let k=.42+.58*Math.pow(open/RAYS.length,1.1);if(m.w?.[i])k*=1+clamp(m.w[i],-1,1)*.16;return clamp(k,.25,1.15);});
}
// 줄이기: 꼭짓점은 첫 단계의 것만 쓰고 단계마다 삼각형 목록만 다르다
function levels(m,counts){
  const n=m.p.length,pos=new Float32Array(n*3),A=7,attr=new Float32Array(n*A);m.p.forEach((p,i)=>{p.toArray(pos,i*3);m.n[i].toArray(attr,i*A);attr[i*A+3]=m.slot[i]*3;attr[i*A+4]=m.k?.[i]??1;attr[i*A+5]=m.uv[i]?.[0]??0;attr[i*A+6]=m.uv[i]?.[1]??0;});
  const lods=[];let base=new Uint32Array(m.tri);for(const c of counts){const want=Math.min(base.length,Math.round(c)*3);const [r]=S.simplifyWithAttributes(base,pos,3,attr,A,[.25,.25,.25,1,.3,1,1],null,want,.2,lods.length>1?['Permissive']:[]);lods.push(r);}
  const use=new Map(),keep=[];for(const i of lods[0])if(!use.has(i)){use.set(i,keep.length);keep.push(i);}for(const l of lods)for(const i of l)if(!use.has(i)){use.set(i,keep.length);keep.push(i);}
  return {...m,p:keep.map(i=>m.p[i]),n:keep.map(i=>m.n[i]),uv:keep.map(i=>m.uv[i]),bone:keep.map(i=>m.bone[i]),slot:keep.map(i=>m.slot[i]),k:keep.map(i=>m.k?.[i]??1),lods:lods.map(l=>Array.from(l,i=>use.get(i)))};
}

// ---------- 그림 한 장 ----------
// 살결과 가죽의 그림은 평균색으로 나눠 결만 남긴다. 색은 꼭짓점이 정한다.
const AW=2048,AH=1280,atlas=new Float32Array(AW*AH*3).fill(1),cells=[];
async function pixels(file,w,h=w){const {data}=await sharp(path.join(src,file)).resize(w,h).removeAlpha().raw().toBuffer({resolveWithObject:true});return data;}
let penX=8,penY=8,row=0;const place=(w,h)=>{if(penX+w>AW){penX=0;penY+=row;row=0;}const at=[penX,penY];if(process.env.SHOW)console.log('그림',w,h,at);penX+=w;row=Math.max(row,h);if(penY+h>AH)throw Error('그림이 넘친다 '+[w,h,penY]);return at;};
// 쓰는 삼각형들의 그림 자리(섬)만 오려 담고 uv를 새 자리로 바꾼다
const FACE=[.352,.375];
async function paint(m,pick,files,size,shade,small=0){
  const list=m.uv.map((u,i)=>u&&pick(m.slot[i])?i:-1).filter(i=>i>=0);if(!list.length)return;
  const up=new Int32Array(m.p.length).map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},same=new Map();for(const i of list){const k=m.uv[i].map(v=>v.toFixed(5)).join();if(same.has(k))up[find(i)]=find(same.get(k));else same.set(k,i);}
  for(let f=0;f<m.tri.length;f+=3){const [a,b,c]=m.tri.slice(f,f+3);if(m.uv[a]&&pick(m.slot[a])){up[find(a)]=find(b);up[find(b)]=find(c);}}
  let box=new Map();for(const i of list){const r=find(i),[u,v]=m.uv[i],b=box.get(r)??box.set(r,[9,9,-9,-9,[]]).get(r);b[0]=Math.min(b[0],u);b[1]=Math.min(b[1],v);b[2]=Math.max(b[2],u);b[3]=Math.max(b[3],v);b[4].push(i);}
  // 얼굴은 크게 오려 담고, 목과 귀처럼 결이 적은 곳은 그림 전체를 작게 줄인 것에서 가져온다
  const inFace=b=>b[0]>=0&&b[1]>=0&&b[2]<FACE[0]&&b[3]<FACE[1],near=[],rest=[];for(const b of box.values())(small&&!inFace(b)?rest:near).push(...b[4]);
  box=small?[[0,0,...FACE,near]]:[[Math.min(...[...box.values()].map(b=>b[0])),Math.min(...[...box.values()].map(b=>b[1])),Math.max(...[...box.values()].map(b=>b[2])),Math.max(...[...box.values()].map(b=>b[3])),near]];if(rest.length)box.push([0,0,1,1,rest,small]);
  const PAD=3,full=size;
  for(const [u0,v0,u1,v1,ids,own]of box){const size=own??full,img=await Promise.all(files.map(f=>pixels(f,size)));const x0=Math.floor(u0*size)-PAD,y0=Math.floor(v0*size)-PAD,w=Math.ceil(u1*size)+PAD-x0,h=Math.ceil(v1*size)+PAD-y0,[X,Y]=place(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=(((y0+y)%size+size)%size*size+((x0+x)%size+size)%size)*3,c=shade(img.map(d=>[d[s]/255,d[s+1]/255,d[s+2]/255]),(x0+x)/size,(y0+y)/size);for(let k=0;k<3;k++)atlas[((Y+y)*AW+X+x)*3+k]=c[k];}
    for(const i of ids)m.uv[i]=[(m.uv[i][0]*size-x0+X)/AW,(m.uv[i][1]*size-y0+Y)/AH];}
}

// ---------- 색 자리 ----------
// 꼭짓점은 색 대신 색 자리 번호를 갖는다. 누가 입느냐에 따라 게임에서 색을 칠한다(js/people.js의 palette).
const SLOT=['raw','skin','hair','cloth','trim','legs','boots','shirt','metal','leather','dark','glow','brow','lip','tipped'],SL=Object.fromEntries(SLOT.map((s,i)=>[s,i]));
const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11;

const parts=[]; // {name, 단계별 삼각형, 꼭짓점}
const add=(name,m)=>{parts.push({name,...m});console.log(name.padEnd(16),'꼭짓점',m.p.length,'삼각형',m.lods.map(l=>l.length/3).join(' '));};

// ---------- 머리 ----------
const BASE=['Male','Female'].map((k,g)=>{const file=path.join(src,`base/Superhero_${k}_FullBody.gltf`),s=soup(file,UE);return {...s,from:rest(s.f,UEfirst)};});
const heads=[],eyeStep=[],eyeBox=[0,110],eyeTone=(c,u,v,k)=>{const l=lum(c),warm=c[0]-c[2];/* 갈색인 곳만 물들인다 */const t=k&&warm>.06&&l<.5&&c[1]<c[0]*.86?1:0,w=[[1,1,1],[.55,1.15,2.1],[.75,1.45,.75],[1.15,1.3,1.5]][k];return c.map((x,i)=>(t?l*1.5*w[i]:x)*1.06);};
for(const g of[0,1]){
  const {list,from}=BASE[g],rig=rigs[g],shift=rig[ID.head].clone().sub(from[ID.head]);shift.x=0;const neck=from[ID.neck],low=neck.y-.045;
  const body=list.find(l=>/superhero/i.test(l.mesh)),eyes=list.find(l=>/Eyes/.test(l.mesh)),keep=i=>{const p=body.pos[i];return p.y>low&&Math.abs(p.x)<.105&&p.y>neck.y-.045+Math.max(0,-(p.z-neck.z))*.55;};
  const idx=[];for(let f=0;f<body.idx.length;f+=3){const t=body.idx.slice(f,f+3);if(t.every(keep))idx.push(...t);}
  const m=join([{...body,idx},eyes],l=>l===eyes?SL.raw:SL.skin);
  m.p=m.p.map(p=>{const t=1-smooth(neck.y-.02,neck.y+.045,p.y),q=p.clone().add(shift);/* 옷깃 안으로 들어가게 목 아래를 오므린다 */const cx=0,cz=neck.z+shift.z+.012,r=Math.hypot(q.x-cx,q.z-cz),lim=.056+.02*(1-t);if(t>0&&r>lim){const k=1+(lim/r-1)*t;q.x=cx+(q.x-cx)*k;q.z=cz+(q.z-cz)*k;}return q;});
  m.bone=m.p.map((p,i)=>{const b=m.bone[i],h=b[ID.head]??0,n=b[ID.neck]??0,c=Math.max(0,1-h-n);return m.slot[i]===SL.raw?{[ID.head]:1}:{[ID.head]:h,[ID.neck]:n,[ID.chest]:c};});
  const file=g?'base/T_Superhero_Female_Dark_BaseColor.png':'base/T_Superhero_Male_Dark.png',avg=[.72,.5,.355];shadow(m);
  const fix=levels(m,[3600,1500,560]);
  await paint(fix,s=>s===SL.skin,[file,g?'base/T_Superhero_Female_Normal.png':'base/T_Superhero_Male_Normal.png'],1280,([c,n],u,v)=>{const s=.86+.3*(n[1]-.5)+.14*n[2];/* 정수리의 깎은 머리 자국은 지운다 */return c.map((x,k)=>clamp(x/avg[k]*s,0,1.35));},500);
  // 눈동자 색 넷: 갈색, 파랑, 초록, 잿빛. uv를 옆 칸으로 밀어 고른다
  const first=penX;await paint(fix,s=>s===SL.raw,['base/T_Eye_Brown.png'],128,([c],u,v)=>eyeTone(c,u,v,0));const wide=penX-first,Y=penY;for(let k=1;k<4;k++){const X=place(wide,1)[0];if(penY!==Y||X!==first+wide*k)throw Error('눈 그림이 줄을 넘는다');for(let y=0;y<eyeBox[1];y++)for(let x=0;x<wide;x++){const a=((Y+y)*AW+first+x)*3,b=((Y+y)*AW+X+x)*3,c=eyeTone([atlas[a]/1.06,atlas[a+1]/1.06,atlas[a+2]/1.06],0,0,k);for(let j=0;j<3;j++)atlas[b+j]=c[j];}}eyeStep[g]=wide/AW;
  heads.push(fix);add('head'+g,fix);
}

// ---------- 머리카락 ----------
const box=(list)=>{const b=new T.Box3();for(const p of list)b.expandByPoint(p);return b;};
const skulls=heads.map(h=>{const ids=h.slot.map((s,i)=>s===SL.skin&&h.bone[i][ID.head]>.6?i:-1).filter(i=>i>=0),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(h.p.flatMap(p=>[p.x,p.y,p.z]),3));g.setIndex([...h.lods[0]]);return {box:box(ids.map(i=>h.p[i])),bvh:new MeshBVH(g),g};});
// 머리통 안으로 파고든 머리카락을 겉으로 밀어낸다
function outside(m,k,gap){const t={},a=V(),b=V(),c=V(),n=V(),ix=k.g.index.array,P=k.g.attributes.position;for(const p of m.p){k.bvh.closestPointToPoint(p,t);const f=t.faceIndex*3;a.fromBufferAttribute(P,ix[f]);b.fromBufferAttribute(P,ix[f+1]);c.fromBufferAttribute(P,ix[f+2]);n.copy(b).sub(a).cross(c.sub(a)).normalize();const d=p.clone().sub(t.point).dot(n);if(d<gap)p.addScaledVector(n,gap-d);}}
const shiftOf=g=>{const d=rigs[g][ID.head].clone().sub(BASE[g].from[ID.head]);d.x=0;return d;};
for(const [name,file,g,tex]of[['parted','Hair_SimpleParted',0,1],['buzz','Hair_Buzzed',0,1],['beard','Hair_Beard',0,1],['long','Hair_Long',1,2],['buns','Hair_Buns',1,2],['brow0','Eyebrows_Regular',0,1],['brow1','Eyebrows_Female',1,2]]){
  const s=soup(path.join(src,`base/hairstyles/${file}.gltf`),UE).list,m=join(s,()=>name.startsWith('brow')?SL.brow:SL.hair),d=shiftOf(g);m.p=m.p.map(p=>p.clone().add(d));m.bone=m.p.map(()=>({[ID.head]:1}));
  const img=await pixels(`base/hairstyles/T_Hair_${tex}_BaseColor.png`,1024),nor=await pixels(`base/hairstyles/T_Hair_${tex}_Normal.png`,1024);shadow(m,name.startsWith('brow')||name==='beard'?[]:[{p:heads[g].p,tri:heads[g].lods[0]}]);
  m.k=m.k.map((k,i)=>{const [u,v]=m.uv[i],q=(Math.floor((v%1+1)%1*1023)*1024+Math.floor((u%1+1)%1*1023))*3;return clamp(k*(.35+.95*lum([img[q],img[q+1],img[q+2]])/170)*(.82+.36*nor[q+1]/255),.2,1.25);});m.uv=m.uv.map(()=>null);
  add('hair:'+name,levels(m,name.startsWith('brow')?[500,160,60]:[1900,800,320]));
}
// 머리 모양에 딸려 온 눈썹과 콧수염 조각을 뺀다: 이어진 덩이가 작고 얼굴 앞에 있으면 버린다
function faceless(m,c,sk){const ids=weld(m),root=m.p.map((_,i)=>i),find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i;};for(const l of ids.values())for(const i of l)root[find(i)]=find(l[0]);for(let f=0;f<m.tri.length;f+=3){root[find(m.tri[f])]=find(m.tri[f+1]);root[find(m.tri[f+1])]=find(m.tri[f+2]);}
  const parts2=new Map();m.p.forEach((p,i)=>{const r=find(i);(parts2.get(r)??parts2.set(r,new T.Box3()).get(r)).expandByPoint(p);});const bad=new Set();for(const [r,b]of parts2){const s=b.getSize(V()),o=b.getCenter(V());if(o.z>c.z+.045&&s.y<.045&&o.y<sk.max.y-.06)bad.add(r);}return {...m,tri:m.tri.filter((_,i)=>!bad.has(find(m.tri[i-i%3])))};}
// 각진 꾸러미의 머리 모양: 머리통 크기를 맞추고 둥글린다
for(const [name,file,g,mats]of[['spiky','men/Beach',0,/Hair/],['wavy','men/Casual',0,/Hair/],['tie','men/Casual2',0,/Hair/],['slick','men/Suit',0,/Hair/],['rough','men/Adventurer',0,/Hair/],['hawk0','men/Punk',0,/Red/],['bob','women/Casual',1,/Hair_Blond/],['updo','women/Formal',1,/Red/],['hawk1','women/Punk',1,/Pink|Black/],['side','women/SciFi',1,/Hair_Black|Blue/],['loose','women/Soldier',1,/Hair_Brown/],['witch','women/Witch',1,/Hair_Black/]]){
  const all=soup(path.join(src,file+'.glb'),QM,n=>/_Head/.test(n)).list,skin=box(all.filter(l=>/^Skin/.test(l.mat)).flatMap(l=>l.pos.filter(p=>p.y>1.6))),sk=skulls[g].box,hair=all.filter(l=>mats.test(l.mat));
  const top=sk.max.y-skin.max.y,kx=(sk.max.x-sk.min.x)/(skin.max.x-skin.min.x),kz=(sk.max.z-sk.min.z)/(skin.max.z-skin.min.z),c0=skin.getCenter(V()),c1=sk.getCenter(V()),s=clamp((kx+kz)/2,.85,1.35);
  let m=join(hair,l=>name==='hawk1'&&l.mat==='Black'||name==='side'&&l.mat==='Blue'||name==='hawk0'&&l.mat==='Red_Dark'?SL.tipped:SL.hair);m.p=m.p.map(p=>V(c1.x+(p.x-c0.x)*s,sk.max.y+(p.y-skin.max.y)*s,c1.z+(p.z-c0.z)*clamp(kz,.85,1.35)));m.bone=m.p.map(()=>({[ID.head]:1}));m.uv=m.uv.map(()=>null);
  m=faceless(m,c1,sk);if(name==='loose'){const eye=sk.max.y-(sk.max.y-sk.min.y)*.5;m.tri=m.tri.filter((_,i)=>{const t=m.tri.slice(i-i%3,i-i%3+3).map(j=>m.p[j]),x=(t[0].x+t[1].x+t[2].x)/3,y=(t[0].y+t[1].y+t[2].y)/3,z=(t[0].z+t[1].z+t[2].z)/3;return !(Math.abs(x)<.062&&z>c1.z+.05&&y<eye+.075&&Math.max(...t.map(p=>p.y))<eye+.08);});}m=creased(m,1.15);outside(m,skulls[g],.004);m=rounder(m,.022);m=creased(m,1.15);shadow(m,[{p:heads[g].p,tri:heads[g].lods[0]}]);
  // 가닥 결: 위아래로 흐르는 밝고 어두운 줄
  m.k=m.k.map((k,i)=>{const p=m.p[i],a=Math.atan2(p.x-c1.x,p.z-c1.z);return clamp(k*(.9+.16*Math.sin(a*46+p.y*18)+.1*Math.sin(a*19-p.y*33)),.2,1.2);});add('hair:'+name,levels(m,[2300,900,340]));
}

// 투구: 얼굴을 다 덮는다
for(const g of[0,1]){const all=soup(path.join(src,'men/Swat.glb'),QM,n=>/_Head/.test(n)).list,b=box(all.flatMap(l=>l.pos)),sk=skulls[g].box,k=(sk.max.x-sk.min.x+.045)/(b.max.x-b.min.x);let m=join(all,l=>/Visor/.test(l.mat)?SL.glow:/Black/.test(l.mat)?SL.dark:SL.metal);const c=b.getCenter(V()),d=sk.getCenter(V());m.p=m.p.map(p=>V(d.x+(p.x-c.x)*k,sk.max.y+.03+(p.y-b.max.y)*k,d.z+(p.z-c.z)*k));m.bone=m.p.map(()=>({[ID.head]:1}));m.uv=m.uv.map(()=>null);m=creased(m,.8);m=rounder(m,.03);m=creased(m,.8);shadow(m);add('hair:helmet'+g,levels(m,[3000,1100,400]));}

// ---------- 몸과 옷 ----------
const MAT={Skin:'skin',Skin_Darker:'skin',Black:'dark',Grey:'boots',Gold:'metal',Metal:'metal',Metal_Dark:'metal',Brown:'legs',Brown2:'leather',Brown_02:'legs',White:'shirt',Red_Dark:'trim',LightBlue:'legs',Blue:'cloth',Purple:'cloth',Green:'cloth',LightGreen:'trim',LightBrown:'shirt',DarkBrown:'leather',Orange:'legs',Pink:'cloth',LimeGreen:'cloth',Red:'trim',Suit:'cloth',Tie:'glow',Swat:'cloth',Swat_Black:'trim',Worker_Yellow:'glow',Worker_Vest:'cloth',SciFi_Light:'cloth',SciFi_MainDark:'dark',SciFi_Light_Accent:'trim',SciFi_Main:'legs',Beige:'shirt',Earrings:'metal'};
// [이름, 성별, 파일, 재질별로 바꿀 색 자리]
const MODULAR=[
  ['swat',0,'men/Swat',{Skin:'dark'}],['swat',1,'women/Soldier',{Swat:'legs',Black:'cloth',Grey:'boots'},'sleeves'],
  ['hoodie',0,'men/Casual',{'Legs/Skin':'legs','Feet/Purple':'boots'}],['hoodie',1,'women/SciFi',{'Body/Black':'legs','Legs/Black':'legs',LightBlue:'trim',Metal:'metal','Feet/Black':'boots'}],
  ['tee',0,'men/Punk',{Black:'cloth','Legs/LightBlue':'legs','Feet/Black':'boots','Feet/Skin':'boots'}],['tee',1,'women/Punk',{Black:'legs','Feet/Black':'boots','Body/Black':'shirt'},'waist'],
  ['work',0,'men/Worker',{Worker_Yellow:'glow',Black:'boots'}],['work',1,'women/Worker',{'Feet/Skin':'boots',Black:'boots',Brown2:'leather'}],
  ['coat',0,'men/Suit',{Black:'boots'}],['coat',1,'women/Suit',{Black:'cloth','Legs/Black':'legs','Feet/Black':'boots','Feet/Skin':'boots'}],
  ['space',0,'men/Spacesuit',{}],['space',1,'men/Spacesuit',{}],
  ['knight',0,'men/King',{Blue:'cloth',Beige:'trim',DarkBrown:'leather'}],['knight',1,'men/King',{Blue:'cloth',Beige:'trim',DarkBrown:'leather'}],
];
// 살을 평면 planes(점 → 떨어진 거리)에서 반듯하게 자르고 삼각형마다 꼭짓점을 따로 둔다. mid는 그 삼각형의 가운데다.
function level(m,planes){let list=[];for(let f=0;f<m.tri.length;f+=3)list.push(m.tri.slice(f,f+3).map(i=>({p:m.p[i],n:m.n[i],bone:m.bone[i],slot:m.slot[i]})));
  const cut=(a,b,d,e)=>{const t=d/(d-e),bone={};for(const j in a.bone)bone[j]=(bone[j]??0)+a.bone[j]*(1-t);for(const j in b.bone)bone[j]=(bone[j]??0)+b.bone[j]*t;return {p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t),bone,slot:a.slot};};
  for(const far of planes)list=list.flatMap(t=>{const d=t.map(v=>far(v.p));if(t[0].slot!==SL.skin||d.every(v=>v<=1e-4)||d.every(v=>v>=-1e-4))return [t];const up=[],low=[];for(let i=0;i<3;i++){const j=(i+1)%3;if(d[i]>=0)up.push(t[i]);if(d[i]<=0)low.push(t[i]);if(d[i]*d[j]<0){const c=d[i]>0?cut(t[i],t[j],d[i],d[j]):cut(t[j],t[i],d[j],d[i]);up.push(c);low.push(c);}}return [up,low].flatMap(l=>l.length<3?[]:l.slice(2).map((_,i)=>[l[0],l[i+1],l[i+2]]));});
  const r={p:[],n:[],uv:[],bone:[],slot:[],tri:[],mid:[]};for(const t of list){const c=t[0].p.clone().add(t[1].p).add(t[2].p).divideScalar(3);for(const v of t){r.tri.push(r.p.length);r.p.push(v.p.clone());r.n.push(v.n);r.uv.push(null);r.bone.push(v.bone);r.slot.push(v.slot);r.mid.push(c);}}return r;}
for(const [name,g,file,swap,fix]of MODULAR){
  const s=soup(path.join(src,file+'.glb'),QM,n=>!/_Head/.test(n)),rig=rigs[g];refit(s.list,rest(s.f,QMfirst),rig,1.02);
  let m=join(s.list,l=>{const part=l.mesh.split('_')[1];return SL[swap[part+'/'+l.mat]??swap[l.mat]??MAT[l.mat]??'cloth'];});
  // 드러난 배와 목둘레 살은 옷으로 덮는다
  const NECK=1.455,SLEEVE=rig[ID.forearm_L].x+.02,centre=p=>Math.abs(p.x)<rig[ID.arm_L].x+.01;m=level(m,[...[NECK,.9,rig[ID.neck].y-.02].map(y=>p=>p.y-y),p=>Math.abs(p.x)-SLEEVE]);m.slot=m.slot.map((k,i)=>{const p=m.p[i];if(k!==SL.skin)return k;if(m.mid[i].y<NECK&&m.mid[i].y>.9&&centre(m.mid[i]))return SL.shirt;if(m.mid[i].y<.9&&Math.abs(p.x)<.3)return SL.legs;if(fix==='sleeves'&&Math.abs(m.mid[i].x)<SLEEVE&&p.y>1.2)return SL.shirt;return k;});
  // 목에 붙은 원래 살은 새 목과 겹치므로 뺀다
  const tri=[];for(let f=0;f<m.tri.length;f+=3){const t=m.tri.slice(f,f+3);if(t.every(i=>m.slot[i]===SL.skin&&m.p[i].y>rig[ID.neck].y-.02&&Math.abs(m.p[i].x)<.09))continue;tri.push(...t);}m.tri=tri;
  m.uv=m.uv.map(()=>null);m=creased(m,.96);const soft=f=>m.slot[m.tri[f*3]]!==SL.skin;m=rounder(m,.034,soft);m=creased(m,.96);if(m.tri.length<36000)m=rounder(m,.03,f=>m.slot[m.tri[f*3]]!==SL.skin);m=creased(m,1.0);
  wrinkle(m,rig,[SL.cloth,SL.shirt,SL.legs],1);shadow(m,[{p:heads[g].p,tri:heads[g].lods[0]}]);add(`body:${name}${g}`,levels(m,[7600,2600,900]));
}
// 가죽 옷: 원본이 촘촘하고 그림이 있다. 그림의 색으로 색 자리를 나눈다
{
  const img=await pixels('outfits/T_Ranger_BaseColor.png',1024),orm=await pixels('outfits/T_Ranger_ORM.png',1024),at=(d,[u,v])=>{const q=(clamp(Math.floor((v%1+1)%1*1024),0,1023)*1024+clamp(Math.floor((u%1+1)%1*1024),0,1023))*3;return [d[q]/255,d[q+1]/255,d[q+2]/255];};
  let shared=null;
  for(const g of[0,1]){
    const s=soup(path.join(src,`outfits/${g?'Female':'Male'}_Ranger.gltf`),UE,n=>!/Hood/.test(n)),d=rigs[g][ID.leg_L].z-rest(s.f,UEfirst)[ID.leg_L].z;for(const l of s.list)for(const p of l.pos)p.z+=d;
    let m=join(s.list,l=>/Regular/.test(l.mat)?SL.skin:SL.cloth);
    // 삼각형마다 한 자리로 정한다
    const vote=new Map(),F=m.tri.length/3,kind=[];for(let f=0;f<F;f++){const t=m.tri.slice(f*3,f*3+3);if(m.slot[t[0]]===SL.skin){kind.push(SL.skin);continue;}const uv=[0,1].map(k=>(m.uv[t[0]][k]+m.uv[t[1]][k]+m.uv[t[2]][k])/3),c=at(img,uv),o=at(orm,uv),y=(m.p[t[0]].y);let k;if(o[2]>.45)k=SL.metal;else if(c[1]>c[0]*1.12)k=y<1.0&&lum(c)<.2?SL.legs:lum(c)<.13?SL.shirt:SL.cloth;else k=y<.56?SL.leather:y>.86&&y<1.06?SL.trim:SL.leather;const ax=Math.abs((m.p[t[0]].x+m.p[t[1]].x+m.p[t[2]].x)/3);if(ax>.23&&(k===SL.cloth||k===SL.shirt))k=SL.shirt;kind.push(k);}
    const r={p:[],n:[],uv:[],bone:[],slot:[],tri:[]},seen=new Map();for(let f=0;f<F;f++)for(let j=0;j<3;j++){const i=m.tri[f*3+j],q=i+'|'+kind[f];let k=seen.get(q);if(k===undefined){seen.set(q,k=r.p.length);r.p.push(m.p[i]);r.n.push(m.n[i]);r.uv.push(kind[f]===SL.skin?null:m.uv[i]);r.bone.push(m.bone[i]);r.slot.push(kind[f]);}r.tri.push(k);}
    {const near={p:r.p.filter(p=>p.y>rigs[g][ID.neck].y-.035&&Math.abs(p.x)<.12)};outside(near,skulls[g],.013);}
    shadow(r,[{p:heads[g].p,tri:heads[g].lods[0]}]);const fix=levels(r,[9000,3200,1100]);fix.raw=fix.uv.map(u=>u&&[...u]);
    if(!shared){ // 그림 전체를 한 번만 담는다
      const SZ=760,[c,o,n]=await Promise.all(['outfits/T_Ranger_BaseColor.png','outfits/T_Ranger_ORM.png','outfits/T_Ranger_Normal.png'].map(f=>pixels(f,SZ))),[X,Y]=place(SZ,SZ),mean={};shared=[X,Y,SZ];
      // 가까운 색끼리의 평균으로 나눠 결만 남긴다
      const L=new Float32Array(SZ*SZ);for(let i=0;i<SZ*SZ;i++)L[i]=lum([c[i*3],c[i*3+1],c[i*3+2]])/255;const blur=await sharp(Buffer.from(Float32Array.from(L,v=>v*255).map(Math.round)),{raw:{width:SZ,height:SZ,channels:1}}).blur(26).raw().toColourspace('b-w').toBuffer();
      for(let i=0;i<SZ*SZ;i++){const k=clamp(L[i]/Math.max(.03,blur[i]/255),.35,1.9),ao=.5+.5*o[i*3]/255,ny=n[i*3+1]/255-.5,nz=n[i*3+2]/255,v=clamp(k**1.25*ao*(.66+.34*nz+1.0*ny),.06,1.4),x=i%SZ,y=i/SZ|0,q=((Y+y)*AW+X+x)*3;atlas[q]=atlas[q+1]=atlas[q+2]=v;}}
    const [X,Y,SZ]=shared;fix.uv=fix.uv.map(u=>u&&[(((u[0]%1+1)%1)*SZ+X)/AW,(((u[1]%1+1)%1)*SZ+Y)/AH]);add('body:hunt'+g,fix);
  }
}

// ---------- 빛나는 선 ----------
// 등 무늬와 얼굴의 이음새를 몸 겉에 붙인다. 몸마다 등이 다르므로 몸마다 굽는다.
function strokes(target,rows,dir,bone,lift=.004){ // rows: [점(x,y)…, 굵기]. dir 쪽에서 몸으로 빛을 쏘아 겉을 찾는다
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(target.p.flatMap(p=>[p.x,p.y,p.z]),3));g.setIndex([...target.lods[0]]);const bvh=new MeshBVH(g),ray=new T.Ray(),m={p:[],n:[],uv:[],bone:[],slot:[],k:[],tri:[]};
  const hit=(x,y)=>{ray.origin.set(x,y,0).addScaledVector(dir,1);ray.direction.copy(dir).negate();const h=bvh.raycastFirst(ray,T.DoubleSide);return h?h.point.addScaledVector(dir,lift):null;};
  for(const {at,w}of rows){const fine=[];for(let i=0;i+1<at.length;i++){const n=Math.max(1,Math.ceil(Math.hypot(at[i+1][0]-at[i][0],at[i+1][1]-at[i][1])/.02));for(let k=0;k<n;k++)fine.push([at[i][0]+(at[i+1][0]-at[i][0])*k/n,at[i][1]+(at[i+1][1]-at[i][1])*k/n]);}fine.push(at.at(-1));
    let last=null;for(let i=0;i<fine.length;i++){const a=fine[Math.max(0,i-1)],b=fine[Math.min(fine.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l*w/2,ny=(b[0]-a[0])/l*w/2,[x,y]=fine[i],s=hit(x+nx,y+ny),t=hit(x-nx,y-ny);if(!s||!t||Math.abs(s.z-t.z)>.03){last=null;continue;}const id=m.p.length;for(const q of[s,t]){m.p.push(q);m.n.push(dir.clone());m.uv.push(null);m.bone.push(bone(q));m.slot.push(SL.glow);m.k.push(1);}if(last!==null)m.tri.push(last,last+1,id,id,last+1,id+1);last=id;}}
  // 앞면이 dir을 향하게 한다
  for(let f=0;f<m.tri.length;f+=3){const [a,b,c]=m.tri.slice(f,f+3).map(i=>m.p[i]);if(b.clone().sub(a).cross(c.clone().sub(a)).dot(dir)<0)[m.tri[f+1],m.tri[f+2]]=[m.tri[f+2],m.tri[f+1]];}
  return {...m,lods:[m.tri,m.tri,[]]};
}
const ring=(r,n=18,a=0,b=1)=>[...Array(n+1)].map((_,i)=>{const t=(a+(b-a)*i/n)*Math.PI*2;return [Math.sin(t)*r,Math.cos(t)*r];});
const SIGNS={up:[[[-.8,-.1],[0,.75],[.8,-.1]],[[-.8,-.75],[0,.1],[.8,-.75]]],bolt:[[[.35,.95],[-.45,.05],[.35,.05],[-.3,-.95]]],tree:[[[0,-.95],[0,.9]],[[-.75,.7],[-.75,.2],[0,-.3],[.75,.2],[.75,.7]]],ring:[ring(.95),ring(.5)],beat:[[[-.95,0],[-.5,0],[-.25,.8],[.1,-.8],[.35,.35],[.5,0],[.95,0]]],gear:[ring(.62,12),...[0,1,2,3,4,5].map(i=>[.68,1].map(r=>[Math.sin(i*1.047)*r,Math.cos(i*1.047)*r]))],go:[[[-.9,.7],[-.2,0],[-.9,-.7]],[[-.25,.7],[.45,0],[-.25,-.7]]],heart:[[[0,-.9],[-.9,.1],[-.75,.7],[-.3,.8],[0,.4],[.3,.8],[.75,.7],[.9,.1],[0,-.9]]],wings:[[[0,-.3],[-.5,.1],[-1,.8]],[[0,-.3],[.5,.1],[1,.8]]],star:[[[0,1],[-.6,-.8],[.95,.3],[-.95,.3],[.6,-.8],[0,1]]]};
// 옷 열 벌(js/player-style.js의 OUTFITS 순서)이 쓰는 몸과 무늬
const WEAR=[['swat','up'],['hunt','bolt'],['hunt','tree'],['hoodie','ring'],['tee','beat'],['work','gear'],['hunt','go'],['hoodie','heart'],['space','wings'],['coat','star']];
const made=new Set();for(const [body,sign]of WEAR)for(const g of[0,1]){const name=`sign:${body}${g}:${sign}`;if(made.has(name))continue;made.add(name);const t=parts.find(p=>p.name===`body:${body}${g}`),y=rigs[g][ID.chest].y+.03,s=.075;add(name,strokes(t,SIGNS[sign].map(at=>({at:at.map(([u,v])=>[u*s,y+v*s]),w:.011})),V(0,0,-1),()=>({[ID.chest]:1})));}
// 얼굴의 이음새: 뺨, 턱, 관자놀이, 이마
const eyesAt=[];
const MARKS={cheek:[[[.038,-.062],[.058,-.05],[.066,-.03]],[[.034,-.072],[.058,-.062]]],jaw:[[[.02,-.118],[.046,-.1],[.06,-.07]]],temple:[[[.05,.03],[.06,.01],[.062,-.012]],[[.044,.04],[.05,.03]]],scar:[[[.03,.045],[.036,.012]],[[.038,-.03],[.046,-.062]]],line:[[[0,-.1],[0,-.118]],[[.012,-.1],[.014,-.116]],[[-.012,-.1],[-.014,-.116]]]};
for(const g of[0,1]){const c=skulls[g].box,eye=(()=>{const h=heads[g],b=box(h.p.filter((_,i)=>h.slot[i]===SL.raw));eyesAt[g]=[(b.max.x*.56),(b.min.y+b.max.y)/2,b.max.z].map(v=>+v.toFixed(4));return (b.min.y+b.max.y)/2;})();for(const k in MARKS)add(`mark:${k}${g}`,strokes(heads[g],MARKS[k].map(at=>({at:at.map(([x,y])=>[x,eye+y]),w:.0032})),V(0,0,1),()=>({[ID.head]:1}),.0012));}

// ---------- 동작 ----------
// 원본 뼈의 T자 자세에서 얼마나 돌았는지를 재어 이 뼈대의 차렷 자세에 얹는다.
const U=gltf(path.join(src,'ual.glb')),FPS=30;
const clipOf=name=>{const a=U.g.animations.find(x=>x.name===name);if(!a)throw Error('동작이 없다 '+name);const ch=a.channels.map(c=>({node:U.nodes[c.target.node],path:c.target.path,t:U.read(a.samplers[c.sampler].input),v:U.read(a.samplers[c.sampler].output),step:a.samplers[c.sampler].interpolation==='STEP'}));return {ch,t:Math.max(...ch.map(c=>c.t.at(-1)))};};
const poseAt=(clip,time)=>{const local=new Map();for(const c of clip.ch){let i=0;while(i+2<c.t.length&&c.t[i+1]<time)i++;const j=Math.min(i+1,c.t.length-1),k=j===i?0:clamp((time-c.t[i])/(c.t[j]-c.t[i]),0,1),n=c.path==='rotation'?4:3,o=local.get(c.node)??local.set(c.node,{}).get(c.node);if(n===4)o.q=new T.Quaternion().fromArray(c.v,i*4).slerp(new T.Quaternion().fromArray(c.v,j*4),c.step?0:k);else o[c.path[0]]=V().fromArray(c.v,i*3).lerp(V().fromArray(c.v,j*3),c.step?0:k);}
  const world=new Map(),of=o=>{if(world.has(o))return world.get(o);const p=V(),q=new T.Quaternion(),s=V();o.m.decompose(p,q,s);const l=local.get(o)??{},m=new T.Matrix4().compose(l.t??p,l.q??q,l.s??s),w=o.up?of(o.up).clone().multiply(m):m;world.set(o,w);return w;};return of;};
const turnOf=m=>{const q=new T.Quaternion();m.decompose(V(),q,V());return q;};
const tpose=poseAt(clipOf('A_TPose'),0),home=BONES.map(b=>turnOf(tpose(U.by[UEfirst[b]]))),hipUE=V().setFromMatrixPosition(tpose(U.by.pelvis));
// 차렷의 뼈를 T자로 벌리는 회전: 왼팔은 z로 +90도
const wide=BONES.map(b=>/^(arm|forearm|hand|fingers|tips)_/.test(b)?new T.Quaternion().setFromAxisAngle(V(0,0,1),(b.endsWith('L')?1:-1)*Math.PI/2):new T.Quaternion());
function bake(name,{from=0,to=1,loop=false,hold=null,still=false,calm=0}={}){const clip=clipOf(name),t0=clip.t*from,t1=clip.t*to,n=Math.max(2,Math.round((t1-t0)*FPS)+1),q=[],p=[];
  for(let i=0;i<n;i++){const of=poseAt(clip,t0+(t1-t0)*i/(n-1)),W=BONES.map((b,k)=>turnOf(of(U.by[UEfirst[b]])).multiply(home[k].clone().invert()).multiply(wide[k]));
    // 편한 자세: 벌린 다리와 팔을 얼마쯤 모으고, 그만큼 골반을 맞춰 발을 땅에 둔다
    let rise=0;if(calm){const I=new T.Quaternion(),low=()=>Math.min(...['L','R'].map(s=>{const a=rigs[0],d=(b,c)=>a[ID[c+s]].clone().sub(a[ID[b+s]]).applyQuaternion(W[ID[b+s]]).y;return d('leg_','shin_')+d('shin_','foot_');})),was=low();for(const s of['L','R']){for(const b of['leg_','shin_'])W[ID[b+s]].slerp(I,calm);const e=new T.Euler().setFromQuaternion(W[ID['foot_'+s]],'YXZ');const turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),-e.y*calm*.5);for(const b of['foot_','toe_'])W[ID[b+s]].premultiply(turn);for(const b of['arm_','forearm_','hand_','fingers_','tips_'])W[ID[b+s]].slerp(I,calm*.55);}rise=was-low();}
    BONES.forEach((b,k)=>{const l=PARENT[k]<0?W[k]:W[PARENT[k]].clone().invert().multiply(W[k]);const at=q.length-BONES.length*4;if(i&&q[at]*l.x+q[at+1]*l.y+q[at+2]*l.z+q[at+3]*l.w<0)l.set(-l.x,-l.y,-l.z,-l.w);q.push(l.x,l.y,l.z,l.w);});
    const h=V().setFromMatrixPosition(of(U.by.pelvis)).sub(hipUE);p.push(still?0:h.x,h.y+rise,still?0:h.z);}
  return {t:t1-t0,n,q,p};}
const CLIPS={idle:['Idle_Loop',{calm:.62}],walk:['Walk_Loop',{still:true}],'walk-formal':['Walk_Formal_Loop',{still:true}],run:['Jog_Fwd_Loop',{still:true}],sprint:['Sprint_Loop',{still:true}],attack:['Sword_Attack'],'attack-thrust':['Punch_Cross'],jab:['Punch_Jab'],'bow-draw':['Spell_Simple_Enter'],'bow-release':['Spell_Simple_Shoot'],jump:['Jump_Start'],fall:['Jump_Loop'],land:['Jump_Land'],hit:['Hit_Chest'],death:['Death01'],talk:['Idle_Talking_Loop',{calm:.3}],dance:['Dance_Loop'],drive:['Driving_Loop'],sit:['Sitting_Idle_Loop'],'sit-talk':['Sitting_Talking_Loop'],guard:['Sword_Idle'],interact:['Interact'],kneel:['Fixing_Kneeling'],swim:['Swim_Fwd_Loop'],roll:['Roll']};
const clips={};for(const k in CLIPS)clips[k]=bake(...CLIPS[k]);
// 걷기 한 번에 나아가는 거리: 디딘 발이 뒤로 밀리는 빠르기로 잰다
const strideOf=name=>{const c=clipOf(name),N=60,foot=[...Array(N+1)].map((_,i)=>{const of=poseAt(c,c.t*i/N);return ['ball_l','ball_r'].map(b=>V().setFromMatrixPosition(of(U.by[b])));});let sum=0;for(let i=0;i<N;i++){const k=foot[i][0].y+foot[i+1][0].y<foot[i][1].y+foot[i+1][1].y?0:1;sum+=Math.max(0,foot[i][k].z-foot[i+1][k].z);}return sum;};
const stride={walk:strideOf('Walk_Loop'),'walk-formal':strideOf('Walk_Formal_Loop'),run:strideOf('Jog_Fwd_Loop'),sprint:strideOf('Sprint_Loop')};console.log('발걸음',stride);

// ---------- 저장 ----------
// [글자 수(4바이트), 설명(JSON), 채움, 자료]. 자리는 1/8192m, 법선은 1/127, 몫은 1/255.
const chunks=[];let size=0;const put=a=>{const pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}const at=size,b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);size+=b.length;return at;};
const meta={bones:BONES,parent:PARENT,slots:SLOT,rigs:rigs.map(r=>r.map(p=>p.toArray().map(v=>+v.toFixed(4)))),stride,parts:{},clips:{},wear:WEAR,eyeStep,eyes:eyesAt};
for(const m of parts){const n=m.p.length,P=new Int16Array(n*3),N=new Int8Array(n*3),J=new Uint8Array(n*4),W=new Uint8Array(n*4),C=new Uint8Array(n*2),hasUv=m.uv.some(Boolean),X=hasUv?new Uint16Array(n*2):null;
  for(let i=0;i<n;i++){m.p[i].toArray().forEach((v,k)=>P[i*3+k]=Math.round(v*8192));m.n[i].toArray().forEach((v,k)=>N[i*3+k]=Math.round(v*127));const e=Object.entries(m.bone[i]).filter(x=>x[1]>.004).sort((a,b)=>b[1]-a[1]).slice(0,4),all=e.reduce((t,x)=>t+x[1],0)||1;let left=255;e.forEach(([b,w],k)=>{const v=k===e.length-1?left:Math.min(left,Math.round(w/all*255));J[i*4+k]=+b;W[i*4+k]=v;left-=v;});C[i*2]=m.slot[i];C[i*2+1]=clamp(Math.round(m.k[i]*200),0,255);if(X){const u=m.uv[i]??[2.5/AW,2.5/AH];X[i*2]=clamp(Math.round(u[0]*65535),0,65535);X[i*2+1]=clamp(Math.round(u[1]*65535),0,65535);}}
  meta.parts[m.name]={n,p:put(P),m:put(N),j:put(J),w:put(W),c:put(C),...(X&&{u:put(X)}),l:m.lods.map(l=>[put(Uint16Array.from(l)),l.length])};}
for(const k in clips){const c=clips[k];meta.clips[k]={t:+c.t.toFixed(4),n:c.n,q:put(Int16Array.from(c.q,v=>Math.round(v*32767))),p:put(Float32Array.from(c.p))};}
meta.white=[2.5/AW,2.5/AH];const head=Buffer.from(JSON.stringify(meta)),h=Buffer.concat([head,Buffer.alloc((4-(head.length+4)%4)%4,32)]),first=Buffer.alloc(4);first.writeUInt32LE(h.length);
fs.writeFileSync(path.join(out,'people.bin'),Buffer.concat([first,h,...chunks]));
// 그림은 1.4배까지 밝은 값을 담으려고 1/1.4로 눌러 담는다(js/people.js가 되돌린다)
await sharp(Buffer.from(Uint8Array.from(atlas,v=>clamp(Math.round(v/1.4*255),0,255))),{raw:{width:AW,height:AH,channels:3}}).webp({quality:88}).toFile(path.join(out,'people.webp'));
console.log('people.bin',(fs.statSync(path.join(out,'people.bin')).size/1e6).toFixed(2)+'MB','people.webp',(fs.statSync(path.join(out,'people.webp')).size/1e6).toFixed(2)+'MB','그림 높이',penY+row);
