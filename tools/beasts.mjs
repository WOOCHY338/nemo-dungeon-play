// beasts.mjs — 몬스터 31종의 몸과 동작을 굽는다: node tools/beasts.mjs <모델 묶음 폴더> <node_modules 폴더> <옛 몸의 크기표.json>
// 짐승과 로봇의 몸·동작은 Quaternius의 CC0 모델이고, 장갑판·부품·결 그림과 슬라임·박쥐·펭귄·해파리·복어·문어는 여기서 짓는다.
// 결과: assets/models/beasts.bin(도형·동작), beasts.webp(쇠와 고무의 결, 로봇의 칠)
import fs from 'node:fs';
import path from 'node:path';
import { T,V,need,clamp,smooth,lerp,rng,gltf,soup,blank,append,creased,rounder,plates,part,tube,mirror,ball,cyl,box,shade,unwrap,levels,mainBone } from './beast-kit.mjs';
import { CREATURES } from './beast-list.mjs';
const sharp=need('sharp'),[src,,old]=process.argv.slice(2),out=path.resolve(import.meta.dirname,'../assets/models'),OLD=JSON.parse(fs.readFileSync(old)),FPS=20;

// ---------- 결 그림 ----------
// 왼쪽 위부터 로봇 넷(512), 아랫줄에 쇠(metal)·고무(rubber)·껍데기(shell)·민무늬(plain). 결 한 칸은 340이고 가장자리를 이어 512로 넓혔다.
const AW=2048,AH=1024,K=340,R=512,MECH=['George','Leela','Mike','Stan'],cells={mech0:[0,0,.25],mech1:[.25,0,.25],mech2:[.5,0,.25],mech3:[.75,0,.25]};
const TILES=['metal','rubber','shell','plain'];TILES.forEach((t,i)=>{cells[t]=[i*.25+1/AW,.5+1/AH,(K-2)/AW,0];});
const scaleY=AW/AH;// unwrap은 정사각 그림을 생각한다: y는 나중에 늘린다
const hash=(x,y,s)=>{const q=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return q-Math.floor(q);},noise=(x,y,n,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>hash((a%n+n)%n,(b%n+n)%n,s);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v);},fbm=(u,v,n,s)=>noise(u*n,v*n,n,s)*.55+noise(u*n*2,v*n*2,n*2,s+1)*.28+noise(u*n*4,v*n*4,n*4,s+2)*.17;
const grooves=(()=>{const q=[];const cut=(x,y,w,h,d)=>{const r=hash(x*9,y*9,d);if(d>3||w*h<.05){q.push([x,y,w,h]);return;}if(w>h){const c=w*(.35+.3*r);cut(x,y,c,h,d+1);cut(x+c,y,w-c,h,d+1);}else{const c=h*(.35+.3*r);cut(x,y,w,c,d+1);cut(x,y+c,w,h-c,d+1);}};cut(0,0,1,1,0);return q;})();
const TEX={
  metal(u,v){const g=grooves.find(([x,y,w,h])=>u>=x&&v>=y&&u<x+w&&v<y+h)??grooves[0],[x,y,w,h]=g,e=Math.min(u-x,v-y,x+w-u,y+h-v),e2=Math.min(u-x,v-y),t=hash(x*7,y*7,3),n=fbm(u,v,8,1),scr=Math.pow(noise(u*90,v*6,90,9),14)*.5+Math.pow(noise(u*5,v*110,110,12),16)*.5;let k=.94+(t-.5)*.14+(n-.5)*.22;k*=1-.5*smooth(.012,.003,e);if(e>.008&&e<.018)k*=1.18;k+=scr*.35;k*=1-.35*smooth(.52,.78,fbm(u,v,5,21));
    for(const [cx,cy]of[[x+.035,y+.035],[x+w-.035,y+.035],[x+.035,y+h-.035],[x+w-.035,y+h-.035]]){const d=Math.hypot(u-cx,v-cy);if(d<.014)k*=d>.0095?.62:1.16;}if(t>.72&&w>.16&&h>.16){const q=((v-y)/.028)%1,inx=u>x+.05&&u<x+w-.05&&v>y+.05&&v<y+h-.05;if(inx)k*=q<.45?.5:1.06;}return k;},
  rubber(u,v){const n=fbm(u,v,10,31),a=(u*20+v*20)%1,b=(u*20-v*20+40)%1,w=Math.max(Math.sin(a*Math.PI),Math.sin(b*Math.PI));return .78+.3*w*w+(n-.5)*.25;},
  shell(u,v){const n=fbm(u,v,6,51),q=fbm(u,v,14,61);return .96+(n-.5)*.34+(q-.5)*.2-.3*smooth(.6,.8,fbm(u,v,4,71));},
  plain(u,v){return 1+(fbm(u,v,6,81)-.5)*.1;}};
const TEXEL=2.1,enc=v=>{const l=clamp(v/TEXEL);return Math.round(255*(l<=.0031308?l*12.92:1.055*Math.pow(l,1/2.4)-.055));};
async function picture(){
  const base=Buffer.alloc(AW*AH*3,enc(1));
  for(const [i,name]of MECH.entries()){const f=gltf(path.join(src,'mech_pack',name+'.glb')),v=f.g.bufferViews[f.g.images[0].bufferView],b=fs.readFileSync(path.join(src,'mech_pack',name+'.glb')),n=b.readUInt32LE(12),im=b.subarray(28+n).subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),raw=await sharp(im).resize(R,R,{kernel:'lanczos3'}).sharpen({sigma:.7}).removeAlpha().raw().toBuffer();
    for(let y=0;y<R;y++)for(let x=0;x<R;x++)for(let c=0;c<3;c++){const s=raw[(y*R+x)*3+c]/255,l=s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);base[(y*AW+x+i*R)*3+c]=enc(l*1.25);}}
  for(const [i,t]of TILES.entries())for(let y=0;y<R;y++)for(let x=0;x<R;x++){const k=enc(clamp(TEX[t]((x%K)/K,(y%K)/K),.1,1.9));for(let c=0;c<3;c++)base[((y+R)*AW+x+i*R)*3+c]=k;}
  await sharp(base,{raw:{width:AW,height:AH,channels:3}}).webp({quality:90}).toFile(path.join(out,'beasts.webp'));
}

// ---------- 동작 ----------
const Q=(r=[0,0,0])=>new T.Quaternion().setFromEuler(new T.Euler(...r,'YXZ'));
// 원본 동작을 우리 뼈에 맞춰 다시 적는다. spec: [원본 이름, {from,to(쓸 구간 0~1), at(원본에서 때리는 때), t(길이), still, add(0~1)=>{뼈:{r,p}}}]
function clipOf(f,rig,N,[name,o={}]){
  const inv=N.clone().invert(),a=f.g.animations.find(x=>x.name.split('|').pop()===name);if(!a)throw Error('동작이 없다 '+name+': '+f.g.animations.map(x=>x.name));
  const ch=a.channels.map(c=>({node:f.nodes[c.target.node],path:c.target.path,t:f.read(a.samplers[c.sampler].input),v:f.read(a.samplers[c.sampler].output)})),len=Math.max(...ch.map(c=>c.t.at(-1))),from=(o.from??0)*len,to=(o.to??1)*len,dur=o.t??(to-from),n=Math.max(2,Math.round(dur*FPS)+1);
  const pose=time=>{const p=new Map();for(const c of ch){if(c.path==='scale')continue;let i=0;while(i+2<c.t.length&&c.t[i+1]<time)i++;const j=Math.min(i+1,c.t.length-1),k=j===i?0:clamp((time-c.t[i])/(c.t[j]-c.t[i]||1)),w=c.path==='rotation'?4:3,x=[...c.v.subarray(i*w,i*w+w)],y=[...c.v.subarray(j*w,j*w+w)];if(!p.has(c.node))p.set(c.node,{});p.get(c.node)[c.path]=w===4?new T.Quaternion(...x).slerp(new T.Quaternion(...y),k):V(...x).lerp(V(...y),k);}return f.worlds(p);};
  const frames=[];for(let i=0;i<n;i++){let k=i/(n-1);const s=o.hit?(k<.62?k/.62*o.hit:o.hit+(k-.62)/.38*(1-o.hit)):k,w=pose(from+(to-from)*s);
    const world=rig.bones.map(b=>{const node=b.node;if(!node)return {q:new T.Quaternion(),x:b.at.clone(),free:true};const M=N.clone().multiply(w.get(node)).multiply(f.rest.get(node).clone().invert()).multiply(inv),q=new T.Quaternion();M.decompose(V(),q,V());return {q,x:b.at.clone().applyMatrix4(M)};});
    frames.push(localOf(rig,world,o.add?.(k,i/(n-1))));}
  return {t:dur,n,frames};
}
function localOf(rig,world,add){return rig.bones.map((b,i)=>{const u=b.up<0?{q:new T.Quaternion(),x:V()}:world[b.up],iq=u.q.clone().invert(),e=add?.[b.name];let q,p;if(world[i].free){const r=b.up<0?V():rig.bones[b.up].at;q=new T.Quaternion();p=b.at.clone().sub(r);world[i]={q:u.q.clone(),x:p.clone().applyQuaternion(u.q).add(u.x)};}else{q=iq.clone().multiply(world[i].q);p=world[i].x.clone().sub(u.x).applyQuaternion(iq);}if(e){if(e.r)q.multiply(Q(e.r));if(e.p)p.add(V(...e.p));}return {q,p};});}
// 손으로 짠 동작: pose(이름, 0~1) => {뼈:{r,p}}
function posed(rig,pose,name,t){const n=Math.round(t*FPS)+1,frames=[];for(let i=0;i<n;i++){const e=pose(name,i/(n-1))??{};frames.push(rig.bones.map(b=>{const a=e[b.name]??{},u=b.up<0?V():rig.bones[b.up].at;return {q:Q(a.r),p:b.at.clone().sub(u).add(V(...(a.p??[0,0,0])))};}));}return {t,n,frames};}
// 한 순간의 자세로 꼭짓점을 옮긴다
function bend(rig,frame,m){const W=[];rig.bones.forEach((b,i)=>{const l=new T.Matrix4().compose(frame[i].p,frame[i].q,V(1,1,1));W[i]=b.up<0?l:W[b.up].clone().multiply(l);});const M=rig.bones.map((b,i)=>W[i].clone().multiply(new T.Matrix4().makeTranslation(-b.at.x,-b.at.y,-b.at.z)));return m.p.map((p,i)=>{const r=V();for(const k in m.bone[i])r.addScaledVector(p.clone().applyMatrix4(M[rig.id[k]]),m.bone[i][k]);return r;});}

// ---------- 한 종 짓기 ----------
const TIMES={idle:2,walk:1,attack:1,hit:.5,death:1},KEYS=Object.keys(TIMES);
const PLATE_LOD=[6200,2000];
function build(id,o){
  let m,f=null,N=new T.Matrix4(),bones;
  if(o.file){
    f=gltf(path.join(src,o.file+'.glb'));const list=soup(f,{drop:o.drop,keep:o.keep});const b=new T.Box3();for(const g of list)for(const p of g.pos)b.expandByPoint(p);const s=o.high/(b.max.y-b.min.y),c=b.getCenter(V());N=new T.Matrix4().makeScale(s,s,s).multiply(new T.Matrix4().makeTranslation(-c.x,-b.min.y,-c.z));
    m=blank();const named=new Set(['root']);for(const g of list){const at=m.p.length;g.pos.forEach((p,i)=>{m.p.push(p.applyMatrix4(N));m.n.push(V(0,1,0));m.uv.push(g.uv?[g.uv[i*2],g.uv[i*2+1]]:null);m.bone.push(g.bone[i]);for(const k in g.bone[i])named.add(k);const t=typeof o.slots==='function'?o.slots(g.mat):o.slots[g.mat]??'body';m.slot.push(t);});for(const i of g.idx)m.tri.push(i+at);}
    const use=f.nodes.filter(x=>named.has(x.name)),used=new Set(use),upOf=x=>{let u=x.up;while(u&&!used.has(u))u=u.up;return u;},order=[];const visit=x=>{if(order.includes(x))return;const u=upOf(x);if(u)visit(u);order.push(x);};use.forEach(visit);
    bones=[{name:'root',at:V(),up:-1},...order.filter(x=>x.name!=='root').map(x=>({name:x.name,node:x,at:V().setFromMatrixPosition(f.rest.get(x)).applyMatrix4(N)}))];bones.forEach((b,i)=>{if(i){const u=upOf(b.node);b.up=u&&u.name!=='root'?bones.findIndex(q=>q.node===u):0;}});
    const rn=f.nodes.find(x=>x.name==='root'&&named.has('root'));if(rn){bones[0].node=rn;bones[0].at=V().setFromMatrixPosition(f.rest.get(rn)).applyMatrix4(N);}
  }else{m=blank();bones=[{name:'root',at:V(),up:-1}];}
  for(const [name,up,...at]of o.bones??[])bones.push({name,up:bones.findIndex(b=>b.name===up),at:V(...at)});
  const rig={bones,id:Object.fromEntries(bones.map((b,i)=>[b.name,i])),at:n=>{const i=rig.id[n];if(i===undefined)throw Error(id+': 뼈가 없다 '+n+' / '+bones.map(b=>b.name));return bones[i].at;}};
  if(o.file){
    // 다리 끝 자리를 재고, 새로 지을 부위(cut)는 떼어 낸다
    rig.tip={};m.p.forEach((p,i)=>{const b=mainBone(m.bone[i]),t=rig.tip[b];if(!t||p.distanceToSquared(rig.at(b))>t.distanceToSquared(rig.at(b)))rig.tip[b]=p.clone();});if(o.cut){const t=[];for(let i=0;i<m.tri.length;i+=3)if([0,1,2].every(k=>!Object.entries(m.bone[m.tri[i+k]]).some(([b,w])=>w>.05&&o.cut.test(b))))t.push(...m.tri.slice(i,i+3));m.tri=t;}
    m=creased(m,o.crease??1.2);if(o.shape)m.p=m.p.map((p,i)=>o.shape(p.clone(),mainBone(m.bone[i]),rig,m.n[i],m.bone[i])??p);m=creased(m,o.crease??1.2);
    for(let i=0;i<(o.smooth??2);i++)m=creased(rounder(m,o.long??.07),o.crease??1.2);
    if(o.plates)m=plates(m,(c,n,b,s)=>o.plates(c,n,b,s,rig),o.plate);
  }
  // 살갗에서 (x,z) 위의 꼭대기, (y,z) 옆의 바깥. 부품을 몸에 붙일 자리를 찾는다
  {const P=m.p.map((p,i)=>[p,mainBone(m.bone[i]),m.n[i]]),near=(ok,d)=>{let b=null,v=1e9;for(const q of P){if(!ok(q))continue;const e=d(q);if(e<v){v=e;b=q;}}return b;};
  rig.over=(x,z,re=/./)=>{const q=near(([,b,n])=>n.y>.15&&re.test(b),([p])=>Math.hypot(p.x-x,p.z-z)-p.y*.08);return Object.assign(q[0].clone(),{bone:q[1]});};rig.beside=(y,z,s,re=/./)=>{const q=near(([p,b])=>p.x*s>0&&re.test(b),([p])=>Math.hypot(p.y-y,p.z-z)-p.x*s*.5);return Object.assign(q[0].clone(),{bone:q[1]});};}
  for(const q of[].concat(o.parts?.(rig)??[]))append(m,q);
  for(const b of m.bone)for(const k in b)if(!(k in rig.id))throw Error(id+': 뼈가 없다 '+k);
  m=creased(m,o.edge??.75);const names=Object.keys(o.colors);m=shade(m,o.high*.28);m=levels(unwrap(m,o.colors,cells,o.tile??.62),names,o.tris??PLATE_LOD);
  const clips={};for(const k of KEYS)clips[k]=o.clips?.[k]?clipOf(f,rig,N,o.clips[k]):posed(rig,o.pose,k,TIMES[k]);
  // 쉬는 자세의 키와 발밑을 잰다
  const now=bend(rig,clips.idle.frames[0],m),b=new T.Box3();for(const p of now)b.expandByPoint(p);const low=o.float??b.min.y;for(const k of KEYS)for(const fr of clips[k].frames)fr[0].p.y-=low;b.min.y-=low;b.max.y-=low;
  const anchors={};for(const [name,[bone,mode,k,x]]of Object.entries(o.anchors??{})){const q=new T.Box3(),list=[].concat(bone);now.forEach((p,i)=>{if(list.includes(mainBone(m.bone[i])))q.expandByPoint(p.clone().sub(V(0,low,0)));});const a=OLD[id][name],mid=q.getCenter(V()),s=(k??1)*(q.max.x-q.min.x)/(a[3]-a[0]),y=mode==='top'?[a[4],q.max.y]:mode==='low'?[a[1],q.min.y]:[(a[1]+a[4])/2,mid.y];anchors[name]={bone:list[0],s:+s.toFixed(4),from:[(a[0]+a[3])/2,y[0],(a[2]+a[5])/2],to:[mid.x+(x?.[0]??0),y[1]+(x?.[1]??0),mid.z+(x?.[2]??0)].map(v=>+v.toFixed(4))};}
  console.log(id.padEnd(16),'꼭짓점',String(m.p.length).padEnd(6),'삼각형',m.lods.map(l=>l.length/3).join(' ').padEnd(11),'뼈',bones.length,'크기',b.getSize(V()).toArray().map(v=>v.toFixed(2)).join('×'));
  return {m,rig,clips,names,box:b,anchors,colors:o.colors};
}

// ---------- 저장 ----------
// people.bin과 같은 꼴: [글자 수, 설명(JSON), 자료]. 자리는 1/8192m.
const chunks=[];let size=0;const put=a=>{const pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}const at=size,b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);size+=b.length;return at;};
const only=process.env.ONLY?.split(','),meta={shapes:{},models:{}};
for(const [id,o]of Object.entries(CREATURES)){if(only&&!only.includes(id)&&!only.includes(o.like))continue;
  if(o.like){const a=meta.shapes[o.like]?meta.models[o.like]:null;if(!a)throw Error('먼저 지을 것 '+o.like);meta.models[id]={...a,shape:o.like,colors:paletteOf(CREATURES[o.like].colors,o.colors,a.slots)};continue;}
  const {m,rig,clips,names,box:b,anchors}=build(id,o),n=m.p.length,P=new Int16Array(n*3),M=new Int8Array(n*3),J=new Uint8Array(n*4),W=new Uint8Array(n*4),C=new Uint8Array(n*2),U=new Uint16Array(n*2);
  for(let i=0;i<n;i++){m.p[i].toArray().forEach((v,k)=>P[i*3+k]=clamp(Math.round(v*8192),-32768,32767));m.n[i].toArray().forEach((v,k)=>M[i*3+k]=Math.round(v*127));const e=Object.entries(m.bone[i]).filter(x=>x[1]>.02).sort((x,y)=>y[1]-x[1]).slice(0,4),all=e.reduce((t,x)=>t+x[1],0)||1;let left=255;e.forEach(([k,w],q)=>{const v=q===e.length-1?left:Math.min(left,Math.round(w/all*255));J[i*4+q]=rig.id[k];W[i*4+q]=v;left-=v;});C[i*2]=names.indexOf(m.slot[i]);C[i*2+1]=clamp(Math.round(m.k[i]*200),0,255);U[i*2]=clamp(Math.round(m.uv[i][0]*65535),0,65535);U[i*2+1]=clamp(Math.round(tall(m.uv[i][1])*65535),0,65535);}
  const B=rig.bones.length,cl={};for(const k of KEYS){const c=clips[k],q=new Int16Array(c.n*B*4),moving=[];c.frames.forEach((f,i)=>f.forEach((l,j)=>{const p=i?c.frames[i-1][j].q:l.q;if(l.q.dot(p)<0)l.q.set(-l.q.x,-l.q.y,-l.q.z,-l.q.w);l.q.toArray().forEach((v,w)=>q[(i*B+j)*4+w]=Math.round(v*32767));}));
    // 제자리에 있는 뼈의 자리는 적지 않는다
    for(let j=0;j<B;j++){const h=rig.bones[j].up<0?rig.bones[j].at:rig.bones[j].at.clone().sub(rig.bones[rig.bones[j].up].at);if(c.frames.some(f=>f[j].p.distanceTo(h)>.004)){const a=new Int16Array(c.n*3);c.frames.forEach((f,i)=>f[j].p.toArray().forEach((v,w)=>a[i*3+w]=clamp(Math.round(v*8192),-32768,32767)));moving.push([j,put(a)]);}}
    cl[k]={t:+c.t.toFixed(3),n:c.n,q:put(q),p:moving};}
  meta.shapes[id]={n,p:put(P),m:put(M),j:put(J),w:put(W),c:put(C),u:put(U),l:m.lods.map(l=>[put(Uint16Array.from(l)),l.length]),bones:rig.bones.map(x=>[x.name,x.up,...x.at.toArray().map(v=>+v.toFixed(4))]),clips:cl};
  const slots=names;meta.models[id]={shape:id,slots,colors:paletteOf(o.colors,{},slots),box:[b.min.toArray(),b.max.toArray()].map(a=>a.map(v=>+v.toFixed(3))),anchors};}
function paletteOf(base,over,slots){return slots.map(s=>{const c={...base[s],...(typeof over[s]==='number'?{c:over[s]}:over[s])};return [c.c,c.glow?1:0];});}
// 그림은 가로가 세로의 두 배다
function tall(v){return v<.5?v*scaleY:.5+(v-.5)*scaleY;}
if(!process.env.NOPIC)await picture();
const head=Buffer.from(JSON.stringify(meta)),h=Buffer.concat([head,Buffer.alloc((4-(head.length+4)%4)%4,32)]),first=Buffer.alloc(4);first.writeUInt32LE(h.length);
const dst=process.env.OUT??path.join(out,'beasts.bin');fs.writeFileSync(dst,need('node:zlib').gzipSync(Buffer.concat([first,h,...chunks]),{level:9}));console.log(dst,(fs.statSync(dst).size/1e6).toFixed(2)+'MB');
