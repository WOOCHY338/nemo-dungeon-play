// offline.mjs — 기기에 받아 둘 파일 목록(offline.json)을 만든다. 게임 파일을 고쳤으면 올리기 전에 꼭 `node tools/offline.mjs`를 실행한다.
// 파일마다 지문(sha-256)을 적어 두어서, 이미 받은 기기는 바뀐 파일만 새로 받는다. 바뀐 것이 없으면 version을 그대로 둔다.
import { readFileSync,readdirSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,root));
const walk=dir=>readdirSync(new URL(dir+'/',root),{withFileTypes:true}).filter(e=>!e.name.startsWith('.')).sort((a,b)=>a.name<b.name?-1:1).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
const files=['index.html','style.css','manifest.webmanifest',...['js','shared','lib','assets'].flatMap(walk)];
const hashes=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(read(f)).digest('hex')]));
let old={};try{old=JSON.parse(read('offline.json'));}catch{}
if(JSON.stringify(old.hashes)===JSON.stringify(hashes))console.log('바뀐 파일이 없어요. version',old.version);
else{const version=Math.max(Date.now(),(old.version??0)+1);writeFileSync(new URL('offline.json',root),JSON.stringify({version,files,hashes}));console.log(`파일 ${files.length}개, version ${version}`);}
