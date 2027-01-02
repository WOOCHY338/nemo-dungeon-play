// signs.mjs — 도시의 간판과 포스터를 그려 assets/signs에 담는다. node tools/signs.mjs <글꼴 폴더> <나가는 폴더> [일러스트 폴더] [shops|blades|names|holo|ads|posters]
// 글꼴 폴더에는 npm의 @fontsource 글꼴 묶음(모두 OFL)이 있어야 한다. 글꼴은 그림으로만 구워지고 게임에는 들어가지 않는다.
import { createRequire } from 'node:module';
import { readFileSync,readdirSync,writeFileSync,existsSync } from 'node:fs';
import { join,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright'),[,,fonts,out,pics='',only='']=process.argv,here=dirname(fileURLToPath(import.meta.url)),root=join(fonts,'node_modules/@fontsource');
const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log(e.stack));p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,500)));
await p.route('http://sign/**',r=>{const u=decodeURIComponent(new URL(r.request().url()).pathname);if(u==='/')return r.fulfill({contentType:'text/html',body:'<html></html>'});const f=u.startsWith('/f/')?join(root,u.slice(3)):u.startsWith('/p/')?join(pics,u.slice(3)):join(here,u.slice(1));return existsSync(f)?r.fulfill({body:readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':undefined}):r.fulfill({status:404});});
await p.exposeFunction('save',(name,url)=>writeFileSync(join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64')));
await p.goto('http://sign/');await p.evaluate(async list=>{await Promise.all(list.map(n=>new Promise(ok=>{const l=document.createElement('link');l.rel='stylesheet';l.href='/f/'+n+'/index.css';l.onload=l.onerror=ok;document.head.append(l);})));},readdirSync(root));
await p.evaluate(async only=>{const m=await import('/sign-sets.js');await m.run(only,window.save);},only);await b.close();
