// illustrate.mjs — 게임 모델로 일러스트를 그린다. node tools/illustrate.mjs <작업> <나가는 폴더> [서버 주소] [배경 그림]
// 작업: faces[:처음-끝] 얼굴 20장, icon 앱 아이콘, rides 탈것 16장, title:너비x높이 첫 화면. 게임 폴더를 여는 웹 서버가 떠 있어야 한다.
import { createRequire } from 'node:module';
import { readFileSync,writeFileSync } from 'node:fs';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),[,,job,out,base='http://localhost:8124',back]=process.argv,[kind,range]=job.split(":");
const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>m.type()==='error'&&!/404/.test(m.text())&&console.log(m.text().slice(0,900)));
await p.exposeFunction('save',(name,url)=>{writeFileSync(out+'/'+name+'.png',Buffer.from(url.split(',')[1],'base64'));});
if(back)await p.route('**/backdrop.png',r=>r.fulfill({contentType:'image/png',body:readFileSync(back)}));await p.route('**/studio.html',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}));await p.goto(base+'/studio.html');
await p.evaluate(async([kind,range])=>{const m=await import('/tools/studio-sets.js');await m[kind](range,window.save);},[kind,range]);await b.close();
