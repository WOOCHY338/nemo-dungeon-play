// sw.js — 게임을 휴대폰에 받아 두어 인터넷 없이도 켜지게 한다. 받을 목록은 offline.json(tools/offline.mjs가 만든다)이다.
// 새 판이 올라오면 뒤에서 모두 받은 다음, 다음에 켤 때부터 새 판으로 바뀐다.
const PRE='nd-game-',latest=async()=>(await caches.keys()).filter(k=>k.startsWith(PRE)).sort((a,b)=>Number(a.split('-')[2])-Number(b.split('-')[2])).pop();
let busy=null;
async function load(){
  const list=await(await fetch('offline.json',{cache:'no-store'})).json(),name=PRE+list.version;if(await caches.has(name)&&await(await caches.open(name)).match('offline-done'))return;
  const c=await caches.open(name),files=['./',...list.files];let done=0;
  const say=async()=>{for(const w of await self.clients.matchAll({includeUncontrolled:true}))w.postMessage({done,all:files.length});};
  const next=async()=>{for(let f;(f=files.shift())!==undefined;){if(!await c.match(f)){const r=await fetch(f,{cache:'no-cache'});if(!r.ok)throw Error(f);await c.put(f,r);}done++;if(done%5===0)await say();}};
  const all=files.length;await Promise.all(Array.from({length:6},next));await c.put('offline-done',new Response('1'));
  for(const w of await self.clients.matchAll({includeUncontrolled:true}))w.postMessage({done:all,all});
  for(const k of await caches.keys())if(k.startsWith(PRE)&&k!==name)await caches.delete(k);
}
const refresh=()=>busy??=load().finally(()=>busy=null);
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(refresh());});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==location.origin)return;
  if(e.request.mode==='navigate')e.waitUntil(refresh().catch(()=>{}));
  e.respondWith((async()=>{const k=await latest(),hit=k&&await(await caches.open(k)).match(e.request,{ignoreSearch:true});return hit||fetch(e.request);})());
});
