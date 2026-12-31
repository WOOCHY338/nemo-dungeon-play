// sw.js — 게임을 휴대폰에 받아 두어 인터넷 없이도 켜지게 한다. 받을 목록은 offline.json(tools/offline.mjs가 만든다)이다.
// 새 판이 올라오면 뒤에서 바뀐 파일만 받고, 다 받으면 화면(main.js)에 알려 바로 새 판으로 바꾼다.
const PRE='nd-game-',DONE='offline-done',num=k=>Number(k.split('-')[2]);
// 다 받은 판 가운데 가장 새것. 받는 중인 판은 쓰지 않아서 옛 파일과 새 파일이 섞이지 않는다.
async function latest(){for(const k of (await caches.keys()).filter(k=>k.startsWith(PRE)).sort((a,b)=>num(b)-num(a))){const c=await caches.open(k);if(await c.match(DONE))return {name:k,cache:c};}return null;}
const hex=b=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join('');
const say=async m=>{for(const w of await self.clients.matchAll({type:'window',includeUncontrolled:true}))w.postMessage(m);};
let busy=null;
async function load(){
  const r=await fetch('offline.json',{cache:'no-store'});if(!r.ok)throw Error('offline.json');
  const list=await r.json(),hashes=list.hashes??{},name=PRE+list.version,old=await latest();if(old&&num(old.name)>=list.version)return;
  const had=old?await(await old.cache.match(DONE)).json().catch(()=>null):null,known=had?.hashes??{},c=await caches.open(name),files=['./',...list.files],all=files.length,update=!!old;let done=0;
  const next=async()=>{for(let f;(f=files.shift())!==undefined;){const key=f==='./'?'index.html':f,hash=hashes[key];
    if(!await c.match(f)){
      const kept=hash&&known[key]===hash?await old.cache.match(f):null;
      if(kept)await c.put(f,kept);
      else{const r=await fetch(f,{cache:'no-cache'});if(!r.ok)throw Error(f);
        // 올린 직후에는 옛 파일이 올 수 있다. 지문이 다르면 그만두고 다음에 다시 받는다.
        if(hash&&hex(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer()))!==hash)throw Error('옛 파일: '+f);await c.put(f,r);}
    }
    if(++done%5===0&&done<all)await say({done,all,update});}};
  await Promise.all(Array.from({length:6},next));
  if(await c.match(DONE))return;await c.put(DONE,new Response(JSON.stringify({hashes})));await say({done:all,all,update});
  for(const k of await caches.keys())if(k.startsWith(PRE)&&k!==name)await caches.delete(k);
}
const refresh=()=>busy??=load().finally(()=>busy=null);
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(refresh());});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='check')e.waitUntil(refresh().catch(()=>{}));});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==location.origin)return;
  if(e.request.mode==='navigate')e.waitUntil(refresh().catch(()=>{}));
  e.respondWith((async()=>{const hit=await(await latest())?.cache.match(e.request,{ignoreSearch:true});return hit||fetch(e.request);})());
});
