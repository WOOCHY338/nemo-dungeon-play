// travel.js — 지도 창과 던전 입장 창. 고른 것을 서버에 요청하고, 갈 수 있는지는 서버가 정한다.
import { spotNear, VENUES } from '../shared/light-venues.js';
import { ARENA } from '../shared/city-life.js';
import { REGIONS,regionOf } from '../shared/regions.js';
import { ROADS } from '../shared/roads.js';
import { LIGHT,LIGHT_SHAPE,inLight } from '../shared/light-city.js';
import { HIGHWAYS } from '../shared/highway.js';
// 길 여러 개를 지도에 한 번에 그린다.
const drawWays=(c,X,Z,ways,width,color)=>{c.lineJoin=c.lineCap='round';c.lineWidth=width;c.strokeStyle=color;c.beginPath();for(const q of ways)q.points.forEach((o,i)=>i?c.lineTo(X(o.x),Z(o.z)):c.moveTo(X(o.x),Z(o.z)));c.stroke();};
import { DUNGEONS,dungeonOf } from '../shared/dungeons.js';
import { TOWER_GATE,gateAt,nearTower } from '../shared/tower.js';
import { MAX_TIER } from '../shared/balance-config.js';
import { WEAPONS,owns } from '../shared/arms.js';
import { josa,toward } from './words.js';
import { LINES,STATIONS,TRAINS,poseAt,trainAt } from '../shared/rail.js';
import { SEA } from './worldgen.js';
import { SAND,SNOW,STONE } from './blocks.js';
const $=id=>document.getElementById(id);
const VIEW={x0:-320,x1:345,z0:-530,z1:110},STEP=4;
// 땅을 바꾼 구역은 지형 생성기의 겉면 값과 달라서 지도에서 따로 칠한다.
const GROUND={5:[232,205,214],6:[206,214,226]},INK='#15201c',SIGN='#0b6248',WAY='#ffffff',FAST='#ffab2e',SIGNFONT='"Do Hyeon","Malgun Gothic",sans-serif';
const COUNT=['','한','두','세','네','다섯','여섯'];
const RAILS=LINES.map((l,k)=>({color:l.color,points:Array.from({length:Math.ceil(l.length/8)},(_,i)=>{const {x,z}=poseAt(i*8,k);return {x,z};})}));
const drawRail=(c,X,Z,width)=>{for(const r of RAILS)for(const [w,color]of[[width+2,'#ffffff'],[width,r.color]]){c.lineWidth=w;c.strokeStyle=color;c.beginPath();r.points.forEach((o,i)=>i?c.lineTo(X(o.x),Z(o.z)):c.moveTo(X(o.x),Z(o.z)));c.closePath();c.stroke();}};
const flat=(r,x,z)=>Math.hypot(r.center.x-x,r.center.z-z)<=r.radius;
const el=(tag,props={},...children)=>{const e=Object.assign(document.createElement(tag),props);e.append(...children);return e;};
export class Travel{
  constructor({gen,request,onClose,note}){
    Object.assign(this,{gen,request,onClose,note});this.island=null;this.friends=[];this.timer=0;this.self=null;
    for(const id of ['map','gate'])$(id).addEventListener('close',()=>{clearInterval(this.timer);this.onClose();});
    $('close-map').onclick=()=>$('map').close();$('close-gate').onclick=()=>$('gate').close();
    $('gate-solo').onclick=()=>this.enter({mode:'solo'});$('gate-open').onclick=()=>this.enter({mode:'open'});$('gate-resume').onclick=()=>this.enter({mode:'join',run:this.info?.resume});
  }
  get open(){return $('map').open||$('gate').open;}
  close(){for(const id of ['map','gate'])if($(id).open)$(id).close();}
  // ---------- 지도 ----------
  showMap(self){
    this.self=self;this.friends=[];$('map-message').textContent='';this.rows();this.draw();$('map').showModal();
    const load=()=>this.request('who',undefined,(list,error)=>{if(error)return;this.friends=list;this.rows();this.draw();});load();clearInterval(this.timer);this.timer=setInterval(load,3000);
  }
  update(self){const before=this.self;this.self=self;if($('map').open&&(before?.safe!==self.safe||before?.place.region!==self.place.region))this.rows();}
  rows(){
    const s=this.self,p=s.progress,here=s.place.k==='field'?s.place.region:null;
    $('map-help').textContent=here===null?'던전 안이에요. 이동하려면 먼저 던전에서 나가야 해요.':s.safe?'노란 집은 찾은 도시예요. 이동을 누르면 바로 가요. 물음표 집은 걸어서 찾아야 해요.':'도시 안에 있을 때만 다른 도시로 바로 갈 수 있어요.';
    // 라이트 시티는 처음부터 갈 수 있다.
    const there=here!==null&&inLight(s.body.pos),go=el('button',{type:'button',className:'primary',textContent:there?'지금 여기':'이동',disabled:there||here===null||!s.safe});go.onclick=()=>this.request('travel',LIGHT.id,(_,error)=>{if(error)$('map-message').textContent=error;else $('map').close();});
    const light=el('div',{className:'region-row light-row'},el('div',{},el('strong',{textContent:LIGHT.name}),el('span',{textContent:`들어갈 수 있는 건물 ${VENUES.length}곳, 데이터 조각 ${p.city.found.filter(Boolean).length}/${p.city.found.length}`})),go);light.dataset.state=there?'here':'open';
    $('regions').replaceChildren(light,...REGIONS.map(r=>{
      const d=dungeonOf(r.id),open=p.found[r.id-1],done=p.done[r.id-1],friends=this.friends.filter(f=>f.region===r.id);
      const info=el('div',{},el('strong',{textContent:`${r.id}. ${r.name}`}),el('span',{textContent:`레벨 ${r.levels[0]}~${r.levels[1]}, ${d.name} ${done?'깼어요':`(권장 레벨 ${d.recommend})`}`}));
      if(friends.length)info.append(el('span',{className:'friends',textContent:'친구 '+friends.slice(0,4).map(f=>f.nick+(f.dungeon?'(던전)':'')).join(', ')+(friends.length>4?` 외 ${friends.length-4}명`:'')}));
      const button=el('button',{type:'button',textContent:r.id===here&&!there?'지금 여기':open?'이동':'못 찾음',disabled:!open||r.id===here&&!there||here===null||!s.safe});button.onclick=()=>this.request('travel',r.id,(_,error)=>{if(error)$('map-message').textContent=error;else $('map').close();});
      const row=el('div',{className:'region-row'},info,button);row.dataset.state=r.id===here?'here':open?'open':'locked';return row;}));
  }
  background(){
    if(this.island)return this.island;const w=Math.ceil((VIEW.x1-VIEW.x0)/STEP),h=Math.ceil((VIEW.z1-VIEW.z0)/STEP),cv=el('canvas',{width:w,height:h}),c=cv.getContext('2d'),img=c.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=Math.floor(VIEW.x0+i*STEP),z=Math.floor(VIEW.z0+j*STEP),q=this.gen.columnInfo(x,z),painted=inLight({x,z})?[233,229,222]:GROUND[REGIONS.find(r=>GROUND[r.id]&&flat(r,x,z))?.id],wet=q.waterTop>q.h||q.h<SEA,base=wet?[159,204,224]:painted?painted:q.surface===SNOW?[246,249,250]:q.surface===SAND?[240,229,196]:q.surface===STONE?[207,211,206]:[196,220,182],k=wet?1:.9+Math.min(.12,Math.max(0,(q.h-64)/170));
      img.data.set([base[0]*k,base[1]*k,base[2]*k,255],(j*w+i)*4);}
    c.putImageData(img,0,0);return this.island=cv;
  }
  draw(){
    const cv=$('map-canvas'),c=cv.getContext('2d'),k=cv.width/(VIEW.x1-VIEW.x0),X=x=>(x-VIEW.x0)*k,Z=z=>(z-VIEW.z0)*k,s=this.self,p=s.progress;cv.height=Math.round((VIEW.z1-VIEW.z0)*k);
    c.imageSmoothingEnabled=true;c.drawImage(this.background(),0,0,cv.width,cv.height);
    c.textAlign='center';c.textBaseline='middle';
    drawWays(c,X,Z,ROADS,7,'#8b9892');drawWays(c,X,Z,ROADS,4.5,WAY);drawWays(c,X,Z,HIGHWAYS,9,'#a8590f');drawWays(c,X,Z,HIGHWAYS.slice(1),4,FAST);drawWays(c,X,Z,HIGHWAYS.slice(0,1),6,FAST);
    drawRail(c,X,Z,2.5);for(const q of STATIONS){c.fillStyle='#fff';c.strokeStyle=LINES[q.line].color;c.lineWidth=3;c.beginPath();c.arc(X(q.x),Z(q.z),5,0,7);c.fill();c.stroke();}
    for(const r of REGIONS){const open=p.found[r.id-1],x=X(r.center.x),z=Z(r.center.z),R=r.radius*k;
      c.beginPath();c.arc(x,z,R,0,7);c.fillStyle=open?'#0b624814':'#15201c4d';c.fill();
      c.lineWidth=3;c.strokeStyle=open?SIGN:'#6c7a74';c.beginPath();c.arc(x,z,R,0,7);c.stroke();
      const gx=X(r.gate.x),gz=Z(r.gate.z);c.fillStyle=p.done[r.id-1]?SIGN:'#d5362c';c.beginPath();c.arc(gx,gz,6,0,7);c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();
      const tx=X(r.camp.x),tz=Z(r.camp.z);c.fillStyle=open?'#ffc629':'#8b9892';c.beginPath();c.rect(tx-7,tz-5,14,12);c.moveTo(tx-10,tz-5);c.lineTo(tx,tz-14);c.lineTo(tx+10,tz-5);c.closePath();c.fill();c.strokeStyle=INK;c.stroke();if(!open){c.font='bold 12px sans-serif';c.fillStyle='#fff';c.fillText('?',tx,tz+1);}
      c.font='20px '+SIGNFONT;c.lineWidth=5;c.strokeStyle='#ffffffe8';c.fillStyle=INK;const label=r.name;const lx=Math.max(70,Math.min(cv.width-70,x)),lz=z+(r.camp.z>r.center.z?-R*.3:R*.45);c.strokeText(label,lx,lz);c.fillText(label,lx,lz);}
    for(const v of VENUES){c.fillStyle='#e0267a';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(X(v.door.x),Z(v.door.z),5,0,7);c.fill();c.stroke();}
    {const x=X(LIGHT.x),z=Z(LIGHT.z);c.strokeStyle=SIGN;c.lineWidth=3;c.beginPath();for(const o of LIGHT_SHAPE)c.lineTo(X(o.x),Z(o.z));c.closePath();c.stroke();c.font='22px '+SIGNFONT;const half=c.measureText(LIGHT.name).width/2+10;c.fillStyle=SIGN;c.beginPath();c.roundRect(x-half,z-17,half*2,34,7);c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.roundRect(x-half+3,z-14,half*2-6,28,5);c.stroke();c.fillStyle='#fff';c.fillText(LIGHT.name,x,z+1);}
    if(p.cleared>=REGIONS.length){const x=X(TOWER_GATE.x),z=Z(TOWER_GATE.z);c.fillStyle=p.zero?SIGN:'#d5362c';c.beginPath();c.arc(x,z,8,0,7);c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();}
    for(const f of this.friends)if(!f.dungeon){c.fillStyle='#1d5ea8';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(X(f.x),Z(f.z),6,0,7);c.fill();c.stroke();}
    if(s.place.k==='field'){const b=s.body.pos??s.body;c.save();c.translate(X(b.x),Z(b.z));c.rotate(-(s.body.yaw??0));c.fillStyle='#d5362c';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(0,-13);c.lineTo(9,10);c.lineTo(0,5);c.lineTo(-9,10);c.closePath();c.fill();c.stroke();c.restore();}
  }
  // 화면 오른쪽 위의 작은 지도. 북쪽이 위이고 가운데가 나다. 던전 안에서는 땅 대신 눈금만 보인다.
  mini(cv,self,pos,yaw,monsters){
    const c=cv.getContext('2d'),w=cv.width,h=cv.height,k=1.7,X=x=>w/2+(x-pos.x)*k,Z=z=>h/2+(z-pos.z)*k,field=self.place.k==='field',p=self.progress;
    c.fillStyle=field?'#9fcce0':'#dfe5e1';c.fillRect(0,0,w,h);c.imageSmoothingEnabled=true;if(field)c.drawImage(this.background(),X(VIEW.x0),Z(VIEW.z0),(VIEW.x1-VIEW.x0)*k,(VIEW.z1-VIEW.z0)*k);
    if(!field){c.fillStyle='#15201c14';for(let q=Math.floor((pos.x-w/k)/16)*16;X(q)<w;q+=16)c.fillRect(X(q),0,1,h);for(let q=Math.floor((pos.z-h/k)/16)*16;Z(q)<h;q+=16)c.fillRect(0,Z(q),w,1);}
    const pin=(o,color,r)=>{const x=Math.max(8,Math.min(w-8,X(o.x))),z=Math.max(8,Math.min(h-8,Z(o.z)));c.fillStyle='#fff';c.beginPath();c.arc(x,z,r+2,0,7);c.fill();c.fillStyle=color;c.beginPath();c.arc(x,z,r,0,7);c.fill();};
    if(field){drawWays(c,X,Z,ROADS,8,'#8b9892');drawWays(c,X,Z,ROADS,6,WAY);drawWays(c,X,Z,HIGHWAYS,8,'#a8590f');drawWays(c,X,Z,HIGHWAYS,5.5,FAST);
      drawRail(c,X,Z,2);for(const q of STATIONS)pin(q,LINES[q.line].color,3);for(let i=0;i<TRAINS;i++){const a=trainAt(self.body.clock,i),t=poseAt(a.s,a.line);c.fillStyle=INK;c.beginPath();c.arc(X(t.x),Z(t.z),3,0,7);c.fill();}
      pin(LIGHT.camp,'#ffc629',4);if(Math.hypot(pos.x-LIGHT.x,pos.z-LIGHT.z)<LIGHT.reach+40){c.font='15px '+SIGNFONT;c.textAlign='center';c.textBaseline='middle';for(const v of VENUES){const x=X(v.door.x),z=Z(v.door.z);if(x<4||x>w-4||z<4||z>h-4)continue;pin(v.door,'#e0267a',4);const tx=Math.max(34,Math.min(w-34,x)),tz=z<20?z+14:z-13;c.lineWidth=4;c.strokeStyle='#ffffffe0';c.strokeText(v.name,tx,tz);c.fillStyle=INK;c.fillText(v.name,tx,tz);}}if(self.city.goal?.target&&!self.city.goal.zone)pin(self.city.goal.target,'#ff8a1e',5);const r=regionOf(self.place.region);pin(r.camp,p.found[r.id-1]?'#ffc629':'#6c7a74',4);pin(r.gate,p.done[r.id-1]?SIGN:'#d5362c',4);if(p.cleared>=REGIONS.length)pin(TOWER_GATE,p.zero?SIGN:'#d5362c',4);}
    for(const m of monsters)if(m.hp>0){const x=X(m.x),z=Z(m.z),r=m.boss?4:2;if(x>0&&x<w&&z>0&&z<h){c.fillStyle='#d5362c';c.beginPath();c.arc(x,z,r+1,0,7);c.fill();}}
    c.save();c.translate(w/2,h/2);c.rotate(-yaw);c.fillStyle=SIGN;c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(0,-9);c.lineTo(6,7);c.lineTo(0,3);c.lineTo(-6,7);c.closePath();c.stroke();c.fill();c.restore();
  }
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
export function objective(self,monsters=[]){
  const p=self.progress,q=self.place;
  if(q.k==='dungeon'){const d=dungeonOf(q.id);
    if(q.cleared)return {text:'빛나는 문으로 나가면 바깥으로 돌아가요'};
    if(q.opened>=d.monsters.length)return {text:`${josa(d.boss.name,'을','를')} 쓰러뜨리세요`};return {text:`${q.opened+1}번째 방, 몬스터 ${q.left}마리 남음`};}
  if(self.city?.goal)return self.city.goal;
  // 라이트 시티에 처음 왔으면 가까운 건물부터 알려 준다.
  if(inLight(self.body.pos)&&!p.city.jobs&&!p.city.wins&&!p.city.pets.length&&Object.values(p.city.best).every(v=>!v)&&Object.values(p.city.implants).every(v=>!v)){const at=self.body.pos,far=v=>Math.hypot(v.door.x-at.x,v.door.z-at.z),v=VENUES.filter(v=>far(v)>16).reduce((a,b)=>far(b)<far(a)?b:a);return {text:`${v.name}에 들어가 보세요`,target:v.door};}
  if(p.cleared>=REGIONS.length){const d=dungeonOf(REGIONS.length+1);if(p.zero)return {text:'기억을 모두 되찾았어요'};
    return p.level<d.recommend?{text:`몬스터를 잡아 레벨 ${d.recommend}까지 올리세요`,target:prey(self,monsters)}:{text:'가장 높은 건물로 가세요',target:TOWER_GATE};}
  // 순서는 자유다. 지금 있는 구역이 할 만하면 여기 일을, 아니면 아직 못 깬 던전 가운데 가장 쉬운 곳을 알려 준다.
  const here=regionOf(q.region),r=!p.done[q.region-1]&&p.level+3>=here.levels[0]?here:REGIONS.find(r=>!p.done[r.id-1]),d=dungeonOf(r.id);
  if(r.id!==q.region)return p.found[r.id-1]&&self.safe?{text:`M 지도를 열어 ${toward(r.camp.name)} 가세요`,target:r.camp}:{text:`길을 따라 ${toward(r.camp.name)} 가 보세요`,target:r.camp};
  if(p.level<d.recommend)return {text:`몬스터를 잡아 레벨 ${d.recommend}까지 올리세요`,target:prey(self,monsters)};
  return {text:`${d.name}에 도전하세요`,target:r.gate};
}
// 몬스터가 나보다 많이 센 곳인가. 어디든 갈 수 있으므로 이름 옆에 미리 알려 준다.
export const risky=self=>self.place.k==='field'&&!inLight(self.body.pos)&&regionOf(self.place.region).levels[0]>self.progress.level+4;
export const placeName=self=>{const q=self.place;if(self.body.ride==='train'){const t=trainAt(self.body.clock,self.body.train);const name=STATIONS.find(q=>q.id===(t.station||t.next)).name;return t.station?name+'역':'다음 역 '+name;}if(q.k==='dungeon')return dungeonOf(q.id).name;if(inLight(self.body.pos))return LIGHT.name+' (안전)';const r=regionOf(q.region);return self.safe?`${nearTower(self.body.pos)?'제로의 탑':r.camp.name} (안전)`:`${r.name}, 레벨 ${r.levels[0]}~${r.levels[1]}${risky(self)?' 위험!':''}`;};
export { DUNGEONS };
