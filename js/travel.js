// travel.js — 지도 창과 던전 입장 창. 고른 것을 서버에 요청하고, 갈 수 있는지는 서버가 정한다.
import { spotNear, VENUES } from '../shared/light-venues.js';
import { ARENA } from '../shared/city-life.js';
import { REGIONS,KOREA,regionOf,inKorea,openSea } from '../shared/regions.js';
import { BEOM,BEOM_SHAPE,PAGODA,PALACE,inBeom } from '../shared/beom-city.js';
import { PIERS,mainQuest } from '../shared/quests.js';
import { ROADS } from '../shared/roads.js';
import { LIGHT,LIGHT_SHAPE,inLight } from '../shared/light-city.js';
import { HIGHWAYS,SEA_BRIDGE,overStrait } from '../shared/highway.js';
// 길 여러 개를 지도에 한 번에 그린다.
const drawWays=(c,X,Z,ways,width,color)=>{c.lineJoin=c.lineCap='round';c.lineWidth=width;c.strokeStyle=color;c.beginPath();for(const q of ways)q.points.forEach((o,i)=>i?c.lineTo(X(o.x),Z(o.z)):c.moveTo(X(o.x),Z(o.z)));c.stroke();};
import { DUNGEONS,dungeonOf } from '../shared/dungeons.js';
import { TOWER_GATE,HQ_GATE,gateAt,nearTower,orbs } from '../shared/tower.js';
import { MAX_TIER } from '../shared/balance-config.js';
import { WEAPONS,owns } from '../shared/arms.js';
import { josa } from './words.js';
import { LINES,STATIONS,TRAINS,poseAt,trainAt } from '../shared/rail.js';
import { SEA } from './worldgen.js';
import { SAND,SNOW,STONE } from './blocks.js';
const $=id=>document.getElementById(id);
// 지도의 세 장. 지구는 두 섬과 그 사이의 바다를 한눈에 보여 준다.
const VIEWS={vincent:{name:'빈센트 아일랜드',x0:-320,x1:345,z0:-530,z1:110,step:4,wide:560},korea:{name:'코리아 아일랜드',x0:-1582,x1:-985,z0:-520,z1:95,step:4,wide:560},earth:{name:'온 지구',x0:-1640,x1:390,z0:-640,z1:220,step:8,wide:1120}};
const viewOf=p=>inKorea(p)?'korea':'vincent',SAIL='#4a86a8';
// 땅을 바꾼 구역은 지형 생성기의 겉면 값과 달라서 지도에서 따로 칠한다.
const GROUND={5:[232,205,214],6:[206,214,226]},INK='#15201c',SIGN='#0b6248',WAY='#ffffff',FAST='#ffab2e',SIGNFONT='"Do Hyeon","Malgun Gothic",sans-serif';
const COUNT=['','한','두','세','네','다섯','여섯'];
const RAILS=LINES.map((l,k)=>({color:l.color,points:Array.from({length:Math.ceil(l.length/8)},(_,i)=>{const {x,z}=poseAt(i*8,k);return {x,z};})}));
const drawRail=(c,X,Z,width)=>{for(const r of RAILS)for(const [w,color]of[[width+2,'#ffffff'],[width,r.color]]){c.lineWidth=w;c.strokeStyle=color;c.beginPath();r.points.forEach((o,i)=>i?c.lineTo(X(o.x),Z(o.z)):c.moveTo(X(o.x),Z(o.z)));c.closePath();c.stroke();}};
const flat=(r,x,z)=>Math.hypot(r.center.x-x,r.center.z-z)<=r.radius;
const el=(tag,props={},...children)=>{const e=Object.assign(document.createElement(tag),props);e.append(...children);return e;};
export class Travel{
  constructor({gen,request,onClose,note}){
    Object.assign(this,{gen,request,onClose,note});this.sheets={};this.view=null;this.goal=null;this.friends=[];this.timer=0;this.self=null;
    for(const id of ['map','gate'])$(id).addEventListener('close',()=>{clearInterval(this.timer);this.onClose();});
    $('close-map').onclick=()=>$('map').close();$('close-gate').onclick=()=>$('gate').close();
    $('gate-solo').onclick=()=>this.enter({mode:'solo'});$('gate-open').onclick=()=>this.enter({mode:'open'});$('gate-resume').onclick=()=>this.enter({mode:'join',run:this.info?.resume});
  }
  get open(){return $('map').open||$('gate').open;}
  close(){for(const id of ['map','gate'])if($(id).open)$(id).close();}
  // ---------- 지도 ----------
  showMap(self,goal=null){
    this.self=self;this.goal=goal;this.view=viewOf(self.body.pos);this.friends=[];$('map-message').textContent='';this.rows();this.draw();$('map').showModal();
    const load=()=>this.request('who',undefined,(list,error)=>{if(error)return;this.friends=list;this.rows();this.draw();});load();clearInterval(this.timer);this.timer=setInterval(load,3000);
  }
  update(self){const before=this.self;this.self=self;if($('map').open&&(before?.safe!==self.safe||before?.place.region!==self.place.region))this.rows();}
  tab(id){this.view=id;this.rows();this.draw();}
  rows(){
    $('map-tabs').replaceChildren(...Object.entries(VIEWS).map(([id,v])=>{const b=el('button',{type:'button',textContent:v.name});b.setAttribute('aria-pressed',String(id===this.view));b.onclick=()=>this.tab(id);return b;}));$('map').classList.toggle('earth',this.view==='earth');
    const s=this.self,p=s.progress,here=s.place.k==='field'?s.place.region:null;
    $('map-help').textContent=here===null?'던전 안이에요. 이동하려면 먼저 던전에서 나가야 해요.':s.safe?'노란 집은 찾은 도시예요. 이동을 누르면 바로 가요. 물음표 집은 걸어서 찾아야 해요.':'도시 안에 있을 때만 다른 도시로 바로 갈 수 있어요.';
    const go=(id,there,open=true)=>{const b=el('button',{type:'button',textContent:there?'지금 여기':open?'이동':'못 찾음',disabled:!open||there||here===null||!s.safe});b.onclick=()=>this.request('travel',id,(_,error)=>{if(error)$('map-message').textContent=error;else $('map').close();});return b;},pos=s.body.pos,inCity=here!==null&&(inLight(pos)||inBeom(pos));
    // 라이트 시티는 처음부터 갈 수 있고 범 시티는 한 번 걸어서 찾아야 한다.
    const city=(c,text,there,open)=>{const e=el('div',{className:'region-row light-row'},el('div',{},el('strong',{textContent:c.name}),el('span',{textContent:text})),go(c.id,there,open));e.dataset.state=there?'here':open?'open':'locked';return e;};
    const list=[];if(this.view!=='korea')list.push(city(LIGHT,`들어갈 수 있는 건물 ${VENUES.length}곳, 데이터 조각 ${p.city.found.filter(Boolean).length}/${p.city.found.length}`,here!==null&&inLight(pos),true));
    if(this.view!=='vincent')list.push(city(BEOM,p.found[12]?`궁궐과 범 타워가 있는 가장 큰 도시, 수호 구슬 ${orbs(p.done)}/3`:'코리아 아일랜드 가운데에 있는 가장 큰 도시',here!==null&&inBeom(pos),p.found[12]));
    $('regions').replaceChildren(...list,...(this.view==='earth'?[]:this.view==='korea'?KOREA:REGIONS).map(r=>{
      const d=dungeonOf(r.id),open=p.found[r.id-1],done=p.done[r.id-1],at=r.id===here&&!inCity,friends=this.friends.filter(f=>f.region===r.id);
      const info=el('div',{},el('strong',{textContent:r.name}),el('span',{textContent:`레벨 ${r.levels[0]}~${r.levels[1]}, ${d.name} ${done?'깼어요':`(권장 레벨 ${d.recommend})`}`}));
      if(friends.length)info.append(el('span',{className:'friends',textContent:'친구 '+friends.slice(0,4).map(f=>f.nick+(f.dungeon?'(던전)':'')).join(', ')+(friends.length>4?` 외 ${friends.length-4}명`:'')}));
      const row=el('div',{className:'region-row'},info,go(r.id,at,open));row.dataset.state=at?'here':open?'open':'locked';return row;}));
  }
  background(id){
    if(this.sheets[id])return this.sheets[id];const V=VIEWS[id],STEP=V.step,w=Math.ceil((V.x1-V.x0)/STEP),h=Math.ceil((V.z1-V.z0)/STEP),cv=el('canvas',{width:w,height:h}),c=cv.getContext('2d'),img=c.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=Math.floor(V.x0+i*STEP),z=Math.floor(V.z0+j*STEP),q=this.gen.columnInfo(x,z),painted=inLight({x,z})||inBeom({x,z})?[233,229,222]:GROUND[REGIONS.find(r=>GROUND[r.id]&&flat(r,x,z))?.id],wet=q.waterTop>q.h||q.h<SEA,base=wet?[159,204,224]:painted?painted:q.surface===SNOW?[246,249,250]:q.surface===SAND?[240,229,196]:q.surface===STONE?[207,211,206]:[196,220,182],k=wet?openSea({x,z})?.93:1:.9+Math.min(.12,Math.max(0,(q.h-64)/170));
      img.data.set([base[0]*k,base[1]*k,base[2]*k,255],(j*w+i)*4);}
    c.putImageData(img,0,0);return this.sheets[id]=cv;
  }
  draw(){
    const cv=$('map-canvas'),c=cv.getContext('2d'),V=VIEWS[this.view],earth=this.view==='earth',W=cv.width=V.wide,k=W/(V.x1-V.x0),H=cv.height=Math.round((V.z1-V.z0)*k),X=x=>(x-V.x0)*k,Z=z=>(z-V.z0)*k,s=this.self,p=s.progress,thin=earth?.55:1;
    c.imageSmoothingEnabled=true;c.drawImage(this.background(this.view),0,0,W,H);c.textAlign='center';c.textBaseline='middle';
    drawWays(c,X,Z,ROADS,7*thin,'#8b9892');drawWays(c,X,Z,ROADS,4.5*thin,WAY);if(this.view!=='korea'){drawWays(c,X,Z,HIGHWAYS,9*thin,'#a8590f');drawWays(c,X,Z,HIGHWAYS.slice(1),4*thin,FAST);drawWays(c,X,Z,HIGHWAYS.slice(0,1),6*thin,FAST);}else{drawWays(c,X,Z,[SEA_BRIDGE],9,'#a8590f');drawWays(c,X,Z,[SEA_BRIDGE],5,FAST);}
    // 바닷길
    if(earth){c.setLineDash([12,10]);c.lineWidth=4;c.strokeStyle=SAIL;c.beginPath();c.moveTo(X(PIERS.vincent.x),Z(PIERS.vincent.z));c.bezierCurveTo(X(-460),Z(-90),X(-780),Z(-150),X(PIERS.korea.x),Z(PIERS.korea.z));c.stroke();c.setLineDash([]);}
    for(const q of Object.values(PIERS)){const x=X(q.x),z=Z(q.z);if(x<-20||x>W+20)continue;c.fillStyle='#fff';c.strokeStyle=SAIL;c.lineWidth=3;c.beginPath();c.arc(x,z,9,0,7);c.fill();c.stroke();c.beginPath();c.moveTo(x-5,z+1);c.quadraticCurveTo(x,z+7,x+5,z+1);c.moveTo(x,z+3);c.lineTo(x,z-5);c.stroke();}
    if(this.view==='vincent'){drawRail(c,X,Z,2.5);for(const q of STATIONS){c.fillStyle='#fff';c.strokeStyle=LINES[q.line].color;c.lineWidth=3;c.beginPath();c.arc(X(q.x),Z(q.z),5,0,7);c.fill();c.stroke();}}
    const words=(text,x,z,size=20)=>{c.font=`${size}px `+SIGNFONT;c.lineWidth=5;c.strokeStyle='#ffffffe8';c.fillStyle=INK;const half=c.measureText(text).width/2+6,lx=Math.max(half,Math.min(W-half,x));c.strokeText(text,lx,z);c.fillText(text,lx,z);},dot=(o,done,r=6)=>{c.fillStyle=done?SIGN:'#d5362c';c.beginPath();c.arc(X(o.x),Z(o.z),r,0,7);c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();};
    if(!earth)for(const r of this.view==='korea'?KOREA:REGIONS){const open=p.found[r.id-1],x=X(r.center.x),z=Z(r.center.z),R=r.radius*k;
      c.beginPath();c.arc(x,z,R,0,7);c.fillStyle=open?'#0b624814':'#15201c4d';c.fill();c.lineWidth=3;c.strokeStyle=open?SIGN:'#6c7a74';c.stroke();dot(r.gate,p.done[r.id-1]);
      const tx=X(r.camp.x),tz=Z(r.camp.z);c.fillStyle=open?'#ffc629':'#8b9892';c.beginPath();c.rect(tx-7,tz-5,14,12);c.moveTo(tx-10,tz-5);c.lineTo(tx,tz-14);c.lineTo(tx+10,tz-5);c.closePath();c.fill();c.strokeStyle=INK;c.stroke();if(!open){c.font='bold 12px sans-serif';c.fillStyle='#fff';c.fillText('?',tx,tz+1);}
      words(r.name,x,z+(r.camp.z>r.center.z?-R*.3:R*.45));}
    if(this.view==='vincent')for(const v of VENUES){c.fillStyle='#e0267a';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(X(v.door.x),Z(v.door.z),5,0,7);c.fill();c.stroke();}
    const city=(o,shape)=>{const x=X(o.x),z=Z(o.z);c.strokeStyle=SIGN;c.lineWidth=3;c.beginPath();for(const q of shape)c.lineTo(X(q.x),Z(q.z));c.closePath();c.stroke();c.font='22px '+SIGNFONT;const half=c.measureText(o.name).width/2+10;c.fillStyle=SIGN;c.beginPath();c.roundRect(x-half,z-17,half*2,34,7);c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.roundRect(x-half+3,z-14,half*2-6,28,5);c.stroke();c.fillStyle='#fff';c.fillText(o.name,x,z+1);};
    if(this.view!=='korea')city(LIGHT,LIGHT_SHAPE);if(this.view!=='vincent')city(BEOM,BEOM_SHAPE);
    if(earth){words('빈센트 아일랜드',X(0),Z(60),34);words('코리아 아일랜드',X(-1250),Z(60),34);words('해협 대교',X(-620),Z(-225),26);}
    if(this.view==='korea'){dot(HQ_GATE,p.seen2>=8,8);words('궁궐',X(PALACE.x),Z(PALACE.z),16);words('범 타워',X(PAGODA.x),Z(PAGODA.z),16);}
    if(this.view==='vincent'&&p.cleared>=REGIONS.length)dot(TOWER_GATE,p.zero,8);
    for(const f of this.friends)if(!f.dungeon){c.fillStyle='#1d5ea8';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(X(f.x),Z(f.z),6,0,7);c.fill();c.stroke();}
    // 지금 갈 곳
    const g=this.goal?.target;if(g){const x=X(g.x),z=Z(g.z);if(x>0&&x<W&&z>0&&z<H){c.fillStyle='#ff8a1e';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(x,z);c.bezierCurveTo(x-16,z-18,x-12,z-34,x,z-34);c.bezierCurveTo(x+12,z-34,x+16,z-18,x,z);c.fill();c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(x,z-22,4.5,0,7);c.fill();}}
    if(s.place.k==='field'){const b=s.body.pos;c.save();c.translate(X(b.x),Z(b.z));c.rotate(-(s.body.yaw??0));c.fillStyle='#d5362c';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(0,-13);c.lineTo(9,10);c.lineTo(0,5);c.lineTo(-9,10);c.closePath();c.fill();c.stroke();c.restore();}
  }
  // 화면 오른쪽 위의 작은 지도. 북쪽이 위이고 가운데가 나다. 던전 안에서는 땅 대신 눈금만 보인다.
  mini(cv,self,pos,yaw,monsters,goal=null){
    const c=cv.getContext('2d'),w=cv.width,h=cv.height,k=1.7,X=x=>w/2+(x-pos.x)*k,Z=z=>h/2+(z-pos.z)*k,field=self.place.k==='field',p=self.progress;
    c.fillStyle=field?'#9fcce0':'#dfe5e1';c.fillRect(0,0,w,h);c.imageSmoothingEnabled=true;if(field)for(const id of['vincent','korea']){const V=VIEWS[id];if(X(V.x0)<w&&X(V.x1)>0&&Z(V.z0)<h&&Z(V.z1)>0)c.drawImage(this.background(id),X(V.x0),Z(V.z0),(V.x1-V.x0)*k,(V.z1-V.z0)*k);}
    if(!field){c.fillStyle='#15201c14';for(let q=Math.floor((pos.x-w/k)/16)*16;X(q)<w;q+=16)c.fillRect(X(q),0,1,h);for(let q=Math.floor((pos.z-h/k)/16)*16;Z(q)<h;q+=16)c.fillRect(0,Z(q),w,1);}
    const pin=(o,color,r)=>{const x=Math.max(8,Math.min(w-8,X(o.x))),z=Math.max(8,Math.min(h-8,Z(o.z)));c.fillStyle='#fff';c.beginPath();c.arc(x,z,r+2,0,7);c.fill();c.fillStyle=color;c.beginPath();c.arc(x,z,r,0,7);c.fill();};
    const west=inKorea(pos);if(field){const near=this.ways(pos);drawWays(c,X,Z,near,8,'#8b9892');drawWays(c,X,Z,near,6,WAY);const fast=west?[SEA_BRIDGE]:HIGHWAYS;drawWays(c,X,Z,fast,8,'#a8590f');drawWays(c,X,Z,fast,5.5,FAST);if(!west){
      drawRail(c,X,Z,2);for(const q of STATIONS)pin(q,LINES[q.line].color,3);for(let i=0;i<TRAINS;i++){const a=trainAt(self.body.clock,i),t=poseAt(a.s,a.line);c.fillStyle=INK;c.beginPath();c.arc(X(t.x),Z(t.z),3,0,7);c.fill();}}
      pin(west?BEOM.camp:LIGHT.camp,'#ffc629',4);if(Math.hypot(pos.x-LIGHT.x,pos.z-LIGHT.z)<LIGHT.reach+40){c.font='15px '+SIGNFONT;c.textAlign='center';c.textBaseline='middle';for(const v of VENUES){const x=X(v.door.x),z=Z(v.door.z);if(x<4||x>w-4||z<4||z>h-4)continue;pin(v.door,'#e0267a',4);const tx=Math.max(34,Math.min(w-34,x)),tz=z<20?z+14:z-13;c.lineWidth=4;c.strokeStyle='#ffffffe0';c.strokeText(v.name,tx,tz);c.fillStyle=INK;c.fillText(v.name,tx,tz);}}if(self.city.goal?.target&&!self.city.goal.zone)pin(self.city.goal.target,'#ff8a1e',5);const r=regionOf(self.place.region);pin(r.camp,p.found[r.id-1]?'#ffc629':'#6c7a74',4);pin(r.gate,p.done[r.id-1]?SIGN:'#d5362c',4);if(!west&&p.cleared>=REGIONS.length)pin(TOWER_GATE,p.zero?SIGN:'#d5362c',4);if(west&&p.seen2>5)pin(HQ_GATE,p.seen2>=8?SIGN:'#d5362c',4);if(goal&&!self.city.goal?.target)pin(goal,'#ff8a1e',5);}
    for(const m of monsters)if(m.hp>0){const x=X(m.x),z=Z(m.z),r=m.boss?4:2;if(x>0&&x<w&&z>0&&z<h){c.fillStyle='#d5362c';c.beginPath();c.arc(x,z,r+1,0,7);c.fill();}}
    c.save();c.translate(w/2,h/2);c.rotate(-yaw);c.fillStyle=SIGN;c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(0,-9);c.lineTo(6,7);c.lineTo(0,3);c.lineTo(-6,7);c.closePath();c.stroke();c.fill();c.restore();
  }
  // 작은 지도에 걸치는 길만 그린다. 서 있는 칸이 바뀔 때만 다시 고른다.
  ways(pos){const x=Math.round(pos.x/24),z=Math.round(pos.z/24);if(this.waysAt!==x+','+z){this.waysAt=x+','+z;this.nearWays=ROADS.filter((w,i)=>{const b=(this.boxes??=ROADS.map(w=>w.points.reduce((a,q)=>[Math.min(a[0],q.x),Math.max(a[1],q.x),Math.min(a[2],q.z),Math.max(a[3],q.z)],[1e9,-1e9,1e9,-1e9])))[i];return pos.x>b[0]-90&&pos.x<b[1]+90&&pos.z>b[2]-70&&pos.z<b[3]+70;});}return this.nearWays;}
  // ---------- 던전 입장 ----------
  showGate(self){
    this.self=self;const arena=spotNear(self.body.pos)?.act==='arena',d=dungeonOf(arena?ARENA:gateAt(self.body.pos,self.place.region)),level=self.progress.level;this.info=null;
    $('gate-title').textContent=d.name;$('gate-level').textContent=arena?`레벨 ${level}에 맞춘 상대, ${self.progress.city.wins}번 이김`:`권장 레벨 ${d.recommend}, 지금 레벨 ${level}`;$('gate-level').classList.toggle('low',level<d.recommend);
    $('gate-text').textContent=gateText(d,self.progress);
    $('gate-message').textContent='';$('gate-resume').hidden=true;$('gate-runs').replaceChildren();$('gate').showModal();
    const load=()=>this.request('gate',undefined,(info,error)=>{if(error){$('gate-message').textContent=error;return;}this.info=info;$('gate-resume').hidden=!info.resume;
      $('gate-runs').replaceChildren(...info.runs.map(r=>{const b=el('button',{type:'button',textContent:'함께 가기'});b.onclick=()=>this.enter({mode:'join',run:r.id});return el('div',{className:'region-row'},el('div',{},el('strong',{textContent:r.names.join(', ')}),el('span',{textContent:`${r.names.length}명, ${r.opened?`방 ${r.opened}곳을 비웠어요`:'이제 시작했어요'}`})),b);}));$('gate-friends').hidden=!info.runs.length;});
    load();clearInterval(this.timer);this.timer=setInterval(load,3000);
  }
  enter(value){this.request('enter',value,(_,error)=>{if(error)$('gate-message').textContent=error;else $('gate').close();});}
}
// 던전을 깨면 받는 것. 던전 번호보다 낮은 장비가 있으면 한 칸을 올려 주고, 없으면 크레딧을 두 배로 준다(서버 room.mjs의 retryRewards와 같은 규칙).
export function gateText(d,progress){
  if(d.id===ARENA)return `방 두 곳을 비우고 홀로 챔피언을 쓰러뜨리면 네온칩 ${25+Math.round(progress.level*1.5)}개를 받아요. 몇 번이든 다시 할 수 있어요.`;
  const grows=Object.entries(progress.gear).some(([k,t])=>t<Math.min(d.id,MAX_TIER)&&(!WEAPONS.includes(k)||owns(progress.owned,k)));
  return `방 ${COUNT[d.monsters.length]} 곳을 비우고 ${josa(d.boss.name,'을','를')} 쓰러뜨리면 ${grows?'장비 한 칸이 한 등급 올라요':'크레딧을 두 배로 받아요'}.`;
}
// 지금 무엇을 하면 되는지 한 줄. target이 있으면 화살표와 거리를 함께 보여 준다.
// 필드에서는 지금 레벨에 맞는 몬스터를, 레벨이 차면 던전 문을 가리킨다.
export function prey(self,monsters){
  const alive=monsters.filter(m=>m.hp>0&&!m.upper&&!m.boss);if(!alive.length)return null;
  const fit=alive.filter(m=>m.level<=self.progress.level+1),level=fit.length?Math.max(...fit.map(m=>m.level)):Math.min(...alive.map(m=>m.level)),far=m=>Math.hypot(m.x-self.body.pos.x,m.z-self.body.pos.z);
  return alive.filter(m=>m.level===level).reduce((a,b)=>far(b)<far(a)?b:a);
}
export function objective(self,monsters=[],extra=null){
  const p=self.progress,q=self.place;
  if(q.k==='dungeon'){const d=dungeonOf(q.id);
    if(q.cleared)return {text:'빛나는 문으로 나가면 바깥으로 돌아가요'};
    if(q.opened>=d.monsters.length)return {text:`${josa(d.boss.name,'을','를')} 쓰러뜨리세요`};return {text:`${q.opened+1}번째 방, 몬스터 ${q.left}마리 남음`};}
  if(self.city?.goal)return self.city.goal;
  // 라이트 시티에 처음 왔으면 가까운 건물부터 알려 준다.
  if(inLight(self.body.pos)&&!p.city.jobs&&!p.city.wins&&!p.city.pets.length&&Object.values(p.city.best).every(v=>!v)&&Object.values(p.city.implants).every(v=>!v)){const at=self.body.pos,far=v=>Math.hypot(v.door.x-at.x,v.door.z-at.z),v=VENUES.filter(v=>far(v)>16).reduce((a,b)=>far(b)<far(a)?b:a);return {text:`${v.name}에 들어가 보세요`,target:v.door};}
  return extra??mainQuest(p,self.body.pos,q.region,prey(self,monsters));
}
// 몬스터가 나보다 많이 센 곳인가. 어디든 갈 수 있으므로 이름 옆에 미리 알려 준다.
export const risky=self=>self.place.k==='field'&&!inLight(self.body.pos)&&!inBeom(self.body.pos)&&!openSea(self.body.pos)&&!overStrait(self.body.pos)&&regionOf(self.place.region).levels[0]>self.progress.level+4;
export const placeName=self=>{const q=self.place;if(self.body.ride==='train'){const t=trainAt(self.body.clock,self.body.train);const name=STATIONS.find(q=>q.id===(t.station||t.next)).name;return t.station?name+'역':'다음 역 '+name;}if(q.k==='dungeon')return dungeonOf(q.id).name;if(inLight(self.body.pos))return LIGHT.name+' (안전)';if(inBeom(self.body.pos))return BEOM.name+' (안전)';if(openSea(self.body.pos))return '두 섬 사이의 바다';if(overStrait(self.body.pos))return '해협 대교';const r=regionOf(q.region);return self.safe?`${nearTower(self.body.pos)?'제로의 탑':r.camp.name} (안전)`:`${r.name}, 레벨 ${r.levels[0]}~${r.levels[1]}${risky(self)?' 위험!':''}`;};
export { DUNGEONS };
