import './quiet.js';
import * as THREE from '../lib/three.module.js';
import { World, CHUNK } from './world.js';
import { buildAtlas } from './textures.js';
import { Graphics } from './graphics.js';
import { GraphicsSettings } from './graphics-settings.js';
import { ModelLibrary } from './model-library.js';
import { EntryFlow } from './entry-flow.js';
import { CombatModels, RemoteModels } from './model-view.js';
import { Player,DASH_WAIT } from '../shared/player.js';
import { VERSION, SEED, STEP, EMPTY, wrapYaw } from '../shared/protocol.js';
import { mergeSnapshot } from '../shared/snapshot.js';
import { Hud, GEAR_NAMES, WEAPON_NOTES } from './hud.js';
import { Effects,reducedMotion } from './effects.js';
import { GameAudio } from './audio.js';
import { Music, trackFor } from './music.js';
import { guardian,dressed } from './guardians.js';
import { Builder } from './builder.js';
import { GameWorldGen } from './game-worldgen.js';
import { Places } from './places.js';
import { Travel,objective,placeName,risky } from './travel.js';
import { josa } from './words.js';
import { landing } from './attack-effects.js';
import { Link } from './link.js';
import { Ink } from './ink.js';
import { Meadow } from './meadow.js';
import { Rain } from './rain.js';
import { FarSea } from './far-sea.js';
import { Touch, touchOnly } from './touch.js';
import { icon } from './icons.js';
import { Shop } from './shop.js';
import { WEAPONS,LOOT,owns } from '../shared/arms.js';
import { shopNear } from '../shared/towns.js';
import { soloSocket } from './solo-socket.js';
import { Rides } from './rides.js';
import { Traffic } from './traffic.js';
import { TrainView } from './train.js';
import { LineGuide } from './line-guide.js';
import { RIDES,RIDE_KINDS,WATERCRAFT,waterNear,rideSpec,carCrashAt,trainNear,liftNear,turnstileNear,passing,passDoors } from '../shared/vehicles.js';
import { trainAt,insidePoint,STATIONS,LINES,FARE } from '../shared/rail.js';
import { isSolid,isLiquid } from './blocks.js';
import { REGIONS,regionOf,confine,bearing,openSea } from '../shared/regions.js';
import { overStrait } from '../shared/highway.js';
import { BEOM,inBeom } from '../shared/beom-city.js';
import { QuestView,favorGoal } from './quest-view.js';
import { LIGHT, inLight } from '../shared/light-city.js';
import { spotNear, venueAt } from '../shared/light-venues.js';
import { RACE, PAINTS, ARENA } from '../shared/city-life.js';
import { counter, offer, machine, REST_TEXT } from './venue.js';
import { lift, paved } from '../shared/pavement.js';
import { dungeonOf } from '../shared/dungeons.js';
import { TOWER_DUNGEON as TOWER,HQ_DUNGEON as HQ,ORB_DUNGEONS,orbs,gateAt } from '../shared/tower.js';
import { ENDINGS,pendingStory } from '../shared/story.js';
import { StoryView } from './story-view.js';
import { Cinema } from './cinema.js';
import { Pilot,ChaseCam,VIEWS } from './third-person.js';
import { HeroView } from './hero-view.js';
const $=id=>document.getElementById(id),KEY='nd-world-v1-token',NICK='nd-world-v1-name';
const read=k=>{try{return localStorage.getItem(k);}catch{return null;}},save=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
// The replacement starts fresh; remove only the retired dungeon's browser records.
if(location.pathname.startsWith('/nemodungeon/'))for(const key of ['nn-hero-v4','nn-character-v1']){try{localStorage.removeItem(key);}catch{}}
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});}catch(e){$('entry-loading').hidden=true;$('entry-error').hidden=false;$('load-error').textContent='WebGL을 사용할 수 없어 게임을 열지 못했어요.';$('retry-entry').onclick=()=>location.reload();throw e;}
document.exitPointerLock??=()=>{}; // 휴대폰에는 마우스 잠금이 없다
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;$('game').appendChild(renderer.domElement);
const canvas=renderer.domElement,scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,124);
scene.fog=new THREE.Fog(0x1c2160,36,92);
const atlas=buildAtlas(THREE),world=new World(THREE,{scene,atlas,seed:SEED,renderDistance:6}),gfx=new Graphics({scene,atlas,renderer}),library=new ModelLibrary(gfx),avatars=new RemoteModels(scene,library,world),player=new Player();
world.gen=new GameWorldGen(SEED); // 도시와 던전까지 있는 이 게임의 지형. 첫 청크를 만들기 전에 바꾼다.
world.builder=new Builder(world,SEED);
gfx.attach(world);const spawn=world.findSpawn();player.setPosition(spawn.x,spawn.y,spawn.z);world.setCenter(spawn.x,spawn.z);
const visuals=new CombatModels({scene,camera,world,library});
const audio=new GameAudio({store:(()=>{try{return localStorage;}catch{return null;}})()}),effects=new Effects({scene,camera,layer:$('floats'),vignette:$('hurt-edge'),banner:$('banner')});
const music=new Music(audio);
// 3인칭: pilot은 키를 몸의 방향으로 바꾸고, chase는 카메라를, hero는 내 몸을 맡는다
const pilot=new Pilot(),chase=new ChaseCam(camera,(x,y,z)=>isSolid(world.getBlock(x,y,z)),(()=>{try{return localStorage;}catch{return null;}})()),hero=new HeroView({scene,library,world});
const steer=input=>pilot.step(STEP,player,input,{first:chase.view==='first',tilt:touching?touch.tilt:null,list,weapon:self?.progress.weapon,free:!crashView});
const lookBy=(dx,dy)=>{chase.looked=performance.now();player.look(dx,dy);player.yaw=wrapYaw(player.yaw);if(!chase.inner(player))player.pitch=Math.max(-1.3,Math.min(.95,player.pitch));};
// 멀리서 쏘거나 돌진하는 공격은 더 먼 곳에서도 경고음을 낸다.
visuals.onWindup=m=>{if(m.boss||Math.hypot(m.x-player.pos.x,m.z-player.pos.z)<(m.tele?12:5))audio.play('warn');};
visuals.onLand=(m,tele)=>landing({effects,audio,player},m,tele);
let dustAt=0;visuals.onDash=(m,p)=>{if(effects.time-dustAt<.05)return;dustAt=effects.time;effects.burst(p.x,p.y+.2,p.z,{count:m.boss?3:1,color:[0xb9b09d,0xd6cfc0],speed:1,size:m.boss?.6:.3,life:.6,up:.6,alpha:.6});};
const ink=new Ink(renderer);$('ink').checked=ink.on;$('ink').addEventListener('change',e=>ink.toggle(e.target.checked));
avatars.eye=camera.position;const places=new Places({scene,world,gfx,camera,library}),rides=new Rides({scene,world,gfx,library}),trains=new TrainView({scene,world,gfx,camera});
canvas.addEventListener('webglcontextrestored',()=>places.buildings.again());
const meadow=new Meadow({scene,world,gfx}),rain=new Rain(scene),farSea=new FarSea(scene);
const traffic=new Traffic({scene,world,gfx,library,onTalk:(text,x,y,z)=>effects.label(text,x,y,z,'talk',3),onSound:(...a)=>audio.play(...a)});
if(gfx.mirror){gfx.mirror.city=places.buildings;gfx.mirror.actors=()=>{const v=rides.now;return [...traffic.solids,...hero.meshes,...(v&&v.root.visible?[v.body,v.spin]:[])];};}
// 탈것 화면에서 쓰는 값: s는 그림에 넘기는 상태, y는 턱을 넘을 때 부드럽게 따라가는 높이, turn은 직전 기차 방향
const lineGuide=new LineGuide($('line'));
const rideView={pass:0,s:{kind:'',x:0,y:0,z:0,heading:0,speed:0,turn:0,climb:0,boost:false,grounded:true,appearance:null,time:0},y:null,turn:null,stop:0};
// 아이폰은 손가락을 뗄 때만 소리를 켤 수 있다
for(const type of ['pointerdown','keydown','touchend','click'])window.addEventListener(type,()=>audio.unlock(),{capture:true});
for(const type of ['gesturestart','dblclick'])document.addEventListener(type,e=>e.preventDefault()); // 아이폰이 화면을 확대하지 않게 한다
const settings=new GraphicsSettings({renderer,scene,camera,world,gfx,avatars,
  onQuality(high){visuals.setQuality(high);},
  onDowngrade(){message('화면이 느려서 기본 화질로 바꿨어요. 설정에서 바꿀 수 있어요.');}
});
let socket=null,link=null,self=null,list=[],state='entry',locked=false,dragMode=false,dragging=false,seq=0,pending=[],keys={...EMPTY},acc=0,last=performance.now(),lastHud=0,hurt=0,swingTime=0,lastSwings=0,lastHit=0,played=false;
let swingLength=.28,hitStop=0;
const SWING_TIME={sword:.3,axe:.42,spear:.32,hammer:.62},WEIGHT={sword:1,axe:1.2,spear:.9,hammer:1.8};
let lastShot=null,lastPal=null,gunSide=1,goal=null,sunk=false,shore=false;let lastMini=0,warmed='';let evades=0,ready=false,eye={x:0,y:0,z:0},prev=null; // eye는 물리 계산 사이를 이어 그린 눈의 자리, prev는 직전 계산의 자리
let shownOpen=0,roared=false,lastClear=0,greeting=null,relock=false;
let samples=[],frameTimes=[],receivedBytes=0,networkStart=performance.now(),lastStatus='',lastSnapshot=null;
const lookKeys=new Set();
const entry=new EntryFlow({library,onStart:enter,
  onEdit:look=>new Promise((resolve,reject)=>{if(!socket?.connected)return reject(Error('다시 접속해 주세요.'));socket.timeout(5000).emit('action',{type:'appearance',value:look},(error,r)=>error||!r?.ok?reject(Error(r?.error||'외형을 저장하지 못했어요.')):resolve());}),
  onEditing(open){settings.resetGuard();if(state!=='play')return;if(open){freeze();locked=false;document.exitPointerLock();$('hud').hidden=true;$('pause').hidden=true;}else{$('hud').hidden=false;syncPause();}}
});
const hud=new Hud({onUpgrade:(slot,offer)=>action('upgrade',slot,()=>{audio.play('upgrade');hud.note(`${GEAR_NAMES[slot]} ${offer.tier}등급이 됐어요. ${offer.effect}`,true);})});
const message=(text,hold)=>hud.message(text,hold);
// 대답에 담긴 자료나 오류 문구를 돌려준다. 지도와 던전 입장 창이 쓴다.
const request=(type,value,reply)=>{if(!socket?.connected)return;socket.timeout(4000).emit('action',{type,value},(err,r)=>reply(r?.data,err?'요청이 전달되지 않았어요.':r?.ok?'':r?.error||'요청 오류'));};
const travel=new Travel({gen:world.gen,request,onClose:()=>{syncPause();resumeLock();}});
const shop=new Shop({action:(type,value,text,sound)=>request(type,value,(_,error)=>{audio.play(error?'refuse':sound);shop.note(error||text,!error);}),onClose:()=>{syncPause();resumeLock();}});
const quests=new QuestView({scene,action:(type,value)=>action(type,value),onClose:()=>{syncPause();resumeLock();},onMap:()=>openTravel(()=>travel.showMap(self,goal))});
// 이야기 창. 끝까지 본 것만 규칙에 알린다. storyFrom은 마지막으로 알릴 때의 progress라서 같은 장면이 두 번 뜨지 않는다.
let storyFrom=null,storyAt=0,nextScene=null;const heroName=()=>entry.character?.name||'나';
const cinema=new Cinema({gfx,library,combat:visuals,ink,buildings:places.buildings,world});cinema.onCue=name=>audio.play(name);
const story=new StoryView({cinema,onLetter:who=>audio.play('letter',who),
  onDone(scene){if(Object.values(ENDINGS).includes(scene))return;storyFrom=self?.progress;storyAt=0;request('story',scene.id,(_,error)=>{if(error)message(error);});},
  onChoose(id){storyFrom=self?.progress;storyAt=0;nextScene=ENDINGS[id];request('ending',id,(_,error)=>{if(error)message(error);});},
  onClose(){if(nextScene&&state==='play'){const s=nextScene;nextScene=null;story.show(s,heroName(),self?.progress.appearance);return;}nextScene=null;syncPause();resumeLock();}
});
// 볼 이야기가 있으면 안전할 때 연다. 중간에 닫으면 1분 뒤에 다시 보여 준다.
function tellStory(now){
  if(state!=='play'||!locked||!self||self.hp<=0||player.ride||now<storyAt||self.progress===storyFrom||!(self.safe||self.place.cleared||self.place.k==='dungeon'&&self.progress.freed&&!list.some(m=>m.hp>0&&m.engaged))||story.open||travel.open||shop.open||quests.open||$('inventory').open||$('settings').open||entry.editing)return;
  const scene=pendingStory(self.progress);if(!scene||self.place.k==='dungeon'&&!self.place.cleared&&scene.id!=='memory')return;storyAt=now+60000;openTravel(()=>story.show(scene,heroName(),self?.progress.appearance));
}
// 창을 열기 전에 게임을 조작하고 있었으면 창을 닫은 뒤 바로 이어서 조작한다. 브라우저가 막으면 쉬는 화면이 남는다.
function resumeLock(){if(!relock||state!=='play'||story.open||travel.open||shop.open||quests.open||$('inventory').open||!(self?.hp>0))return;relock=false;if(dragMode){locked=true;syncPause();}else try{canvas.requestPointerLock()?.catch(()=>{});}catch{}}
function freeze(){touch.release();keys={...EMPTY};lookKeys.clear();if(socket?.connected&&self){const go=steer({...EMPTY}),m={seq:++seq,yaw:go.yaw,pitch:player.pitch,keys:go.keys};socket.emit('input',m);pending.push(m);}}
// 탈것 사고: 부서지는 모습을 잠깐 보여 준 뒤 게임 오버 화면을 띄운다.
let crashes=0,crashView=null,crashAsk=0;
function smash(){
  const s=rideView.s,x=s.x??player.pos.x,y=s.y??player.pos.y,z=s.z??player.pos.z,floor=world.floorBelow(x,y+1,z,40)??y,car=self.crash?.ride==='car';
  crashView={until:performance.now()+1900,x,y:y+1,z,from:camera.position.clone(),age:0};rides.wreck(s,floor);audio.play('crash');effects.hurt();effects.shake(4);
  effects.explode(x,y+.9,z,{shell:car?[0xffd21f,0xf2f0ff,0x191c2c]:[0xffd21f,0xff2e88,0x191c2c],floor,size:car?1.15:.85,burn:0});const wreck=rides.crash?.ride.o.position;if(wreck)effects.fire(()=>[wreck.x,Math.max(floor,wreck.y-.2),wreck.z],14,car?1.1:.75);
  setTimeout(syncPause,1950);
}
function crashCamera(dt){const c=crashView,k=1-Math.exp(-(c.age+=dt)*1.6),a=.35*k;const dx=c.from.x-c.x,dz=c.from.z-c.z,l=Math.max(2.5,Math.hypot(dx,dz)),r=l+(6.4-l)*k,t=Math.atan2(dx,dz)+a,x=c.x+Math.sin(t)*r,z=c.z+Math.cos(t)*r;let y=c.y+2.6;if(isSolid(world.getBlock(Math.floor(x),Math.floor(y),Math.floor(z)))){camera.position.set(c.from.x,c.y+2.2+k,c.from.z);}else camera.position.set(x,y,z);camera.lookAt(c.x,c.y-.4,c.z);camera.rotateY(.22*k);}
function syncPause(){if(state!=='play')return;$('pause').hidden=crashView&&performance.now()<crashView.until||locked||$('inventory').open||$('settings').open||story.open||travel.open||shop.open||quests.open||entry.editing;const down=self?.hp<=0;const wreck=down&&self.crash;$('pause-title').textContent=wreck?'게임 오버':down?'쓰러졌어요':played?'멈춤':'이렇게 해요';$('pause').dataset.kind=down?'down':'';$('pause-text').hidden=!wreck;$('pause-text').textContent=wreck?`사고가 났어요! ${self.crash.how==='car'?'다른 차와':'벽에'} 시속 ${Math.round(self.crash.speed*9)}km로 부딪혔어요.`:'';$('controls').hidden=down;$('respawn').hidden=!down;$('respawn').className=down?'primary':'';$('resume').hidden=down;$('resume').textContent=played?'계속하기':'시작하기';const inside=self?.place.k==='dungeon';$('respawn').textContent=!inside?'가까운 도시에서 다시 일어나기':self.place.cleared?'밖으로 나가기':'다시 도전하기';$('give-up').hidden=inside?down&&self.place.cleared:down||!self;$('give-up').textContent=inside?'던전에서 나가기':'가까운 도시로 돌아가기';}
function capture(){if(self?.hp>0&&state==='play'){played=true;if(touching){dragMode=true;locked=true;fullscreen();syncPause();return;}const fallback=()=>{dragMode=true;locked=true;syncPause();message('오른쪽 버튼을 누르고 움직이면 시점이 돌아가요.');};try{canvas.requestPointerLock()?.catch(fallback);}catch{fallback();}}}
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;if(!locked)freeze();syncPause();});
window.addEventListener('blur',()=>{freeze();if(dragMode){locked=false;syncPause();}});document.addEventListener('visibilitychange',()=>{settings.resetGuard();if(document.hidden){freeze();music.update(null);}audio.sleep(document.hidden);});
function apply(s){
  const before=lastSnapshot?.self;s=mergeSnapshot(lastSnapshot,s);lastSnapshot=s;
  self=s.self;list=s.monsters;library.zeroLook=self.progress.appearance;const moved=arrive(before,self);react(before,self);
  const was={...player.pos},yaw=moved??player.yaw,pitch=moved===null?player.pitch:0;player.restore(self.body);player.yaw=yaw;player.pitch=pitch;
  pending=pending.filter(m=>m.seq>self.ack);for(const m of pending){player.yaw=m.yaw;player.pitch=m.pitch;player.update(STEP,m.keys,world);confine(player,self.place);}player.yaw=yaw;player.pitch=pitch;if(moved!==null){pilot.reset(yaw);chase.snap();}
  if(Math.hypot(player.pos.x-was.x,player.pos.y-was.y,player.pos.z-was.z)>2)prev=null;
  const ids=new Set(s.players.map(p=>p.id));for(const id of avatars.map.keys())if(!ids.has(id))avatars.remove(id);
  for(const p of s.players){if(!avatars.map.has(p.id))avatars.add(p);}avatars.applyTick(s.players);
  if((self.crashes??0)>crashes){crashes=self.crashes;hurt=self.hurts;smash();}
  if(self.hurts>hurt){hurt=self.hurts;hero.hurt();effects.hurt();audio.play(self.hp>0?'hurt':'death');}
  if(crashView&&self.hp>0){crashView=null;rides.clear();}
  if(self.swings>lastSwings){lastSwings=self.swings;const weapon=self.progress.weapon;swingLength=Math.min(SWING_TIME[weapon],self.progress.interval*.9);swingTime=swingLength;const {step=0,heavy=false}=self.strike??{};if(heavy)swingLength=swingTime=swingLength*1.25;audio.play({axe:'cleave',spear:'thrust',hammer:'heave'}[weapon]??'swing');if(heavy)audio.play('charged');visuals.swingArc(weapon,step,heavy);hero.strike(weapon,step,heavy);}
  if(self.evades>evades){evades=self.evades;audio.play('evade');message('피했어요! 다음 공격은 바로 모아치기예요.');}
  if(self.charge>=1&&!ready)audio.play('full');ready=self.charge>=1;
  if(self.hp<=0&&locked){locked=false;freeze();document.exitPointerLock();}
  syncPause();
}
// 다른 장소로 옮겨졌으면 그곳을 불러올 때까지 화면을 가린다. 옮겨진 경우에만 바라볼 방향을 돌려준다.
const placeKey=q=>q.k==='field'?'f':'d'+q.id;
let named=0,namedAt=-1e9; // 마지막으로 이름을 알려 준 구역
// 지금 있는 곳. 라이트 시티는 어느 구역에 있든 라이트 시티다.
const SEA_PLACE={id:'sea',name:'두 섬 사이의 바다',camp:{name:'바다'}},SPAN_PLACE={id:'strait',name:'해협 대교',camp:{name:'해협 대교'}};
const whereNow=me=>{const p=me.body.pos;return me.place.k!=='field'?regionOf(me.place.region):inLight(p)?LIGHT:inBeom(p)?BEOM:openSea(p)?SEA_PLACE:overStrait(p)?SPAN_PLACE:regionOf(me.place.region);};
const welcome=(r,text='')=>{named=r.id;namedAt=performance.now();effects.announce(r.name,text||(r===LIGHT?'이름표가 뜬 건물은 들어갈 수 있어요':r===BEOM?'궁궐과 범 타워가 있는 가장 큰 도시예요':r===SPAN_PLACE?'빈센트 아일랜드와 코리아 아일랜드를 잇는 다리예요':r===SEA_PLACE?'바다 몬스터가 나와요. 공격을 누르면 포를 쏴요':`몬스터 레벨 ${r.levels[0]}~${r.levels[1]}`+(risky(self)?', 지금 레벨로는 위험해요':'')),'place',3);};
function arrive(before,now){
  const q=now.place,changed=!before||placeKey(before.place)!==placeKey(q),far=before&&Math.hypot(before.body.pos.x-now.body.pos.x,before.body.pos.z-now.body.pos.z)>20;
  const a=before?.progress.found,found=a?now.progress.found.findIndex((v,k)=>v&&!a[k]):-1,cheer=()=>{const r=found+1===BEOM.id?BEOM:regionOf(found+1);named=r.id;namedAt=performance.now();effects.announce(`${josa(r.camp.name,'을','를')} 찾았어요`,'이제 지도에서 바로 올 수 있어요','clear',4);audio.play('found');};
  if(!changed&&!far){
    // 걸어서 이웃 구역으로 넘어갔을 때는 화면을 가리지 않고 이름만 알려 준다. 경계를 오가며 자꾸 뜨지 않게 조금 쉰다.
    if(found>=0)cheer();
    else if(q.k==='field'&&whereNow(now).id!==named&&performance.now()-namedAt>6000)welcome(whereNow(now));
    return null;
  }
  const inside=q.k==='dungeon',d=inside?dungeonOf(q.id):null,r=inside?null:whereNow(now);
  {effects.dropBanners();places.show(q);sunk=false;settings.setIndoor(d?d.colors.fog:null);avatars.clear();visuals.clear();travel.close();shop.close();shownOpen=inside?q.opened:0;
    greeting=()=>{if(inside)effects.announce(d.name,(q.id===ARENA?'내 레벨에 맞는 상대가 나와요. ':`권장 레벨 ${d.recommend}. `)+'방을 비우면 다음 문이 열려요','place',3);else if(found>=0)cheer();else welcome(r);if(before)audio.play('travel');};}
  pending=[];world.setCenter(now.body.pos.x,now.body.pos.z);if(state==='play'){state='loading';$('loading-title').textContent=inside?d.name:now.safe||!r.center?r.camp.name:r.name;$('load-progress').value=0;$('loading').hidden=false;}
  return inside?d.entry.yaw:r===LIGHT||r===BEOM?0:!r.center?now.body.yaw:Math.atan2(now.body.pos.x-r.center.x,now.body.pos.z-r.center.z);
}
// 서버가 준 값이 지난번과 달라진 만큼만 보여 준다: 맞힌 피해, 얻은 경험치와 크레딧, 레벨 상승.
function react(before,now){
  const hit=now.lastHit;let spot=null;
  if(hit&&hit.n>lastHit){lastHit=hit.n;const all=[hit,...hit.more??[]];if(hit.shot)tracer(hit.id);
    // 도끼는 한 번에 여러 마리를 맞힌다. 획득 글은 가장 가까운 몬스터 위에 띄운다.
    for(const hit of all.reverse()){const m=list.find(m=>m.id===hit.id),at=visuals.monsters.get(hit.id)?.position??m;if(!m||!at)continue;spot={x:at.x,y:at.y+m.height,z:at.z};effects.label(String(hit.amount),spot.x,at.y+m.height*.8,spot.z,hit.kill?'kill':hit.heavy||hit.step===2?'heavy':'damage');if(hit.daze){effects.label('기절',spot.x,spot.y+.5,spot.z,'daze',1.4);audio.play('daze');}const dx=at.x-player.pos.x,dz=at.z-player.pos.z,d=Math.hypot(dx,dz)||1,near=Math.max(0,m.width*.45),dir={x:dx/d,z:dz/d};effects.impact(at.x-dir.x*near,at.y+m.height*.55,at.z-dir.z*near,{power:WEIGHT[now.progress.weapon],kill:hit.kill,heavy:hit.heavy,weapon:now.progress.weapon,dir,main:hit===all[all.length-1]});}
    // 맞힌 순간 무기를 아주 잠깐 느리게 해서 손맛을 낸다. 규칙의 시간은 멈추지 않는다.
    const killed=all.some(h=>h.kill);hitStop=reducedMotion()?0:(killed||hit.heavy?.07:.045)*Math.sqrt(WEIGHT[now.progress.weapon]);const mark=$('crosshair');mark.classList.remove('hit','kill');void mark.offsetWidth;mark.classList.add(killed?'kill':'hit');
    audio.play(killed?'kill':'hit',now.progress.weapon);}
  // 빗나간 포와, 곁에서 싸우는 친구가 맞힌 것
  const shot=now.shot;if(shot&&shot.n>(lastShot??0)){if(lastShot!==null&&shot.id===null)tracer(null);lastShot=shot.n;}else lastShot??=0;
  const pal=now.friendHit;if(pal&&pal.n>(lastPal??0)){if(lastPal!==null){const m=list.find(m=>m.id===pal.id),at=visuals.monsters.get(pal.id)?.position??m;if(at){const h=m?.height??1.4;effects.label(String(pal.amount),at.x,at.y+h*.9,at.z,pal.kill?'kill':'friend');effects.impact(at.x,at.y+h*.5,at.z,{power:pal.kind==='beom'?1.6:.8,kill:pal.kill,main:false,weapon:'sword'});audio.play(pal.kill?'kill':'hit','sword');}}lastPal=pal.n;}else lastPal??=0;
  const q=now.place,boss=list.find(m=>m.boss&&m.engaged&&m.hp>0);if(q.k==='dungeon'&&q.opened>shownOpen){shownOpen=q.opened;audio.play('door');const d=dungeonOf(q.id),last=q.opened>=d.monsters.length,mid=d.mid?.room===q.opened?d.mid:null;
    effects.announce(last?'우두머리 방이 열렸어요':'문이 열렸어요',last?`${josa(d.boss.name,'은','는')} ${d.boss.hint}`:mid?`체력이 가득 찼어요. ${josa(mid.name,'이','가')} 지키는 방이에요`:'체력이 가득 찼어요','door',last?4.5:mid?3.4:2.4);}
  if(boss&&!roared){roared=true;audio.play('roar');}else if(!boss)roared=false;
  {const n=now.city?.news;if(n&&n.n!==cityNews){if(cityNews!==null){effects.announce(n.title,n.text,'',3.2);audio.play(n.sound);}cityNews=n.n;}else if(!n&&cityNews===null)cityNews=0;}
  const c=now.lastClear;if(c&&c.n>lastClear){lastClear=c.n;storyAt=performance.now()+5000;audio.play('clear');const d=dungeonOf(c.dungeon),gear=c.slot?`${GEAR_NAMES[c.slot]} ${c.tier}등급`:'';
    effects.announce(c.dungeon===ARENA?'결투에서 이겼어요':`${josa(d.name,'을','를')} 깼어요`,[`경험치 ${c.xp}`,`${c.gold}크레딧`,c.chips?`네온칩 ${c.chips}개`:'',gear].filter(Boolean).join(', ')+(!c.first?'':c.dungeon===TOWER?'. 제로를 이겼어요':c.dungeon===HQ?'. 회장을 막았어요':ORB_DUNGEONS.includes(c.dungeon)?`. 수호 구슬 ${orbs(now.progress.done)}/3`:c.dungeon<=REGIONS.length?`. 깬 던전 ${now.progress.cleared}/${REGIONS.length}`:''),'clear',5);}
  const a=before?.progress,b=now.progress;if(!a||!b||a===b)return;
  if(b.kills>a.kills&&b.cleared===a.cleared&&now.lastClear?.n===before.lastClear?.n){const d=player.dir();spot??={x:player.pos.x+d.x*2,y:player.pos.y+1.4,z:player.pos.z+d.z*2};effects.label('+'+(b.xp-a.xp)+' 경험치',spot.x,spot.y+.55,spot.z,'xp',1.4);if(b.gold>a.gold)effects.label('+'+(b.gold-a.gold)+' 크레딧',spot.x,spot.y+.3,spot.z,'gold',1.4);b.loot.forEach((n,i)=>{if(n>a.loot[i])effects.label(`+${n-a.loot[i]} ${LOOT[i].name}`,spot.x,spot.y+.8,spot.z,'loot',1.8);});audio.play('xp');}
  if(b.level>a.level){effects.announce('레벨 '+b.level,'체력이 가득 차고 공격이 세졌어요');audio.play('levelup');const d=player.dir();for(let i=-1;i<=1;i++)effects.burst(player.pos.x+Math.cos(player.yaw)*i+d.x*2.2,player.pos.y+.6,player.pos.z-Math.sin(player.yaw)*i+d.z*2.2,{count:16,color:[0x9be27a,0xffe07a,0xffffff],up:4.4,speed:1.4,size:.09,life:1.3,kind:'ember',spread:.5});}
}
// 배와 차에서 쏘는 포의 빛줄기. 맞을 것이 없으면 보는 쪽으로 멀리 날아간다.
function tracer(id){
  const f=player.dir(),s=rideView.s,h=player.heading,wide=player.ride==='car'?.7:.9,m=id===null?null:list.find(m=>m.id===id),at=id===null?null:visuals.monsters.get(id)?.position??m,to=at?{x:at.x,y:at.y+(m?.height??2)*.5,z:at.z}:{x:player.pos.x+f.x*46,y:player.pos.y+1+f.y*46,z:player.pos.z+f.z*46};gunSide=-gunSide;
  const x=(s.x??player.pos.x)-Math.sin(h)*2+Math.cos(h)*wide*gunSide,y=(s.y??player.pos.y)+.9,z=(s.z??player.pos.z)-Math.cos(h)*2-Math.sin(h)*wide*gunSide,d=Math.hypot(to.x-x,to.y-y,to.z-z)||1,n=Math.min(16,Math.ceil(d/2.6)),v=[(to.x-x)/d,(to.y-y)/d,(to.z-z)/d];
  for(let i=0;i<n;i++)effects.bit('spark',x+v[0]*d*i/n,y+v[1]*d*i/n,z+v[2]*d*i/n,{vx:v[0]*70,vy:v[1]*70,vz:v[2]*70,size:.13,life:.1,color:i%2?0x7fe8ff:0xffffff,delay:i*.006});
  effects.bit('star',x,y,z,{size:.75,life:.1,color:0x9ff0ff});if(player.ride!=='sub'&&to.y<64)effects.bit('ring',to.x,63.1,to.z,{size:1.1,life:.35,color:0xd8f6ff,alpha:.7});audio.play('gun');
}
async function enter(character){
  entry.hide();$('loading').hidden=false;$('load-progress').value=0;state='joining';link?.close();
  return new Promise(resolve=>{
    link=new Link({
      connect:()=>socket=soloSocket({world,paused:()=>state!=='play'||!locked||document.hidden}),
      hello:()=>({version:VERSION,seed:SEED,nick:character.name,token:read(KEY),appearance:entry.character?.appearance??character.appearance}),
      onJoin(r,again){
        save(KEY,r.token);save(NICK,character.name);entry.accept(r.snapshot.self.progress.appearance);if(!again)window.ijAnalytics?.trackGameStart('nemodungeon');
        // 다시 들어왔을 때는 보던 방향과 쉬고 있던 화면을 그대로 둔다.
        const yaw=player.yaw,pitch=player.pitch;seq=0;pending=[];keys={...EMPTY};hurt=r.snapshot.self.hurts;crashes=r.snapshot.self.crashes??0;crashView=null;evades=r.snapshot.self.evades??0;prev=null;lastSwings=r.snapshot.self.swings;lastHit=r.snapshot.self.lastHit?.n??0;lastClear=r.snapshot.self.lastClear?.n??0;lastShot=lastPal=null;shownOpen=0;roared=false;if(!again)played=false;lastSnapshot=null;hud.reset();effects.clear();player.restore(r.snapshot.self.body);apply(r.snapshot);if(again){player.yaw=yaw;player.pitch=pitch;}
        state='loading';if(!again)$('loading-title').textContent='불러오는 중';$('load-progress').value=0;$('loading').hidden=false;$('pause').hidden=true;world.setCenter(player.pos.x,player.pos.z);acc=0;resolve();
      },
      onSnapshot(s){if(self)apply(s);},
      onLost(){
        relock=false;keys={...EMPTY};lookKeys.clear();pending=[];state='lost';closeWindows();if(entry.editing)entry.cancel();$('pause').hidden=true;$('loading-title').textContent='다시 연결하는 중';$('load-progress').removeAttribute('value');$('loading').hidden=false;
      },
      onEnd(text,code){
        const inGame=!!self;leave();
        if(code==='name'&&!inGame){entry.busy=false;entry.rename(text);}else{entry.error(text);$('new-save').hidden=inGame||!text.includes('저장');}
        resolve();
      }
    });
    link.open();
  });
}
function closeWindows(){nextScene=null;story.close();$('inventory').close();$('settings').close();travel.close();shop.close();quests.close();}
// 게임 화면을 치운다. 이어서 첫 화면에 무엇을 보일지는 부른 쪽이 정한다.
function leave(){
  state='entry';self=null;storyFrom=null;storyAt=0;relock=false;greeting=null;keys={...EMPTY};lookKeys.clear();document.exitPointerLock();closeWindows();places.show(null);sunk=false;settings.setIndoor(null);quests.point(null);$('hud').hidden=true;$('loading').hidden=true;$('pause').hidden=true;entry.editing=false;rides.clear();audio.engine?.('',0,false);avatars.clear();visuals.clear();effects.clear();list=[];
}
// 새 버전을 다 받았으면 다시 열어 바로 적용한다. 노는 중에는 끊지 않고, 첫 화면이거나 던전 밖에서 화면을 내렸을 때 바꾼다.
let updated=false;
function renew(){if(!updated||!(state==='entry'?document.hidden||!$('nickname').value||$('join-form').hidden:document.hidden&&self?.place.k==='field'))return false;updated=false;location.reload();return true;}
$('new-save').onclick=()=>{try{localStorage.removeItem(KEY);}catch{}$('new-save').hidden=true;entry.error('시작하면 새 기록을 만들어요.');};
function action(type,value,done){if(!socket?.connected)return;socket.timeout(4000).emit('action',{type,value},(err,r)=>{const text=err?'요청이 전달되지 않았어요.':r?.ok?'':r?.error||'요청 오류';if(text)audio.play('refuse');else if(type==='potion'||type==='restock')audio.play('potion');if($('inventory').open)hud.note(text);else message(text);if(!text)done?.();if(type==='respawn'&&r?.ok)syncPause();});}
$('resume').onclick=capture;$('respawn').onclick=()=>action('respawn');$('give-up').onclick=()=>self?.hp<=0?action('respawn','camp'):action(self?.place.k==='dungeon'?'exit':'home');$('leave').onclick=()=>{link?.close();leave();entry.show('welcome');renew();};
const equip=weapon=>{if(self&&!owns(self.progress.owned,weapon)){message(`${GEAR_NAMES[weapon]}는 도시의 무기고에서 살 수 있어요.`.replace('창는','창은'));return;}action('equip',weapon,()=>message(`${GEAR_NAMES[weapon]}: ${WEAPON_NOTES[weapon]}`));};
for(const [id,name]of[...WEAPONS.map(w=>[w,w]),['potion','potion'],['equipment','gear'],['call-bike','bike'],['call-car','car'],['call-boat','boat'],['call-sub','sub'],['open-quests','quest'],['open-map','map']])$(id).prepend(icon(name));
// 창 안의 단추를 누르면 스위치 소리가 난다. 사기, 올리기처럼 자기 소리가 있는 일은 그 소리가 뒤따른다.
document.addEventListener('click',e=>{if(e.target.closest?.('button')&&!e.target.closest('.toolbar'))audio.play('switch');});
// 손가락으로 할 때는 들고 있는 무기 하나만 보이고, 누르면 다음 무기로 바꾼다.
for(const w of WEAPONS)$(w).onclick=()=>{if(!touching||self?.progress.weapon!==w)return equip(w);const mine=WEAPONS.filter(k=>owns(self.progress.owned,k));if(mine.length<2)message('도시의 무기고에서 다른 무기를 살 수 있어요.');else equip(mine[(mine.indexOf(w)+1)%mine.length]);};$('potion').onclick=()=>action('potion');$('restock').onclick=()=>action('restock');
function inventory(){if(!self||self.hp<=0)return;relock=locked;freeze();locked=false;document.exitPointerLock();hud.note('');hud.gearKey='';$('inventory').showModal();$('pause').hidden=true;hud.inventory(self);}
$('equipment').onclick=inventory;$('close-inventory').onclick=()=>$('inventory').close();$('inventory').addEventListener('close',()=>{syncPause();resumeLock();});
function openSettings(){freeze();locked=false;document.exitPointerLock();$('settings').showModal();syncPause();}
$('pause-settings').onclick=openSettings;
// 라이트 시티의 건물 안: 가까이 있는 자리에서 F로 할 일
const nearSpot=()=>self&&self.hp>0&&self.place.k==='field'&&!player.ride?spotNear(player.pos):null;
const city=(value,done)=>action('city',value,done);
function useSpot(s){
  if(s.to){city({do:'move'},()=>{audio.play('lift');effects.announce(s.act==='up'?'라이트 타워 전망대':'로비',s.act==='up'?'망원경으로 데이터 조각을 찾아보세요':'','',2.2);});return;}
  if(s.act==='scope'){city({do:'scope'},()=>{audio.play('found');message('가까운 데이터 조각에 빛기둥이 섰어요. 한 번 더 보면 다음 조각을 찾아요.');});return;}
  if(s.act==='arena'){openTravel(()=>travel.showGate(self));return;}
  if(s.act==='wardrobe'){relock=false;locked=false;freeze();document.exitPointerLock();entry.openEditor();return;}
  const job=(o,value,done)=>openTravel(()=>shop.show(offer(s,{...o,run:()=>{const busy=self.city.event;request('city',busy&&o.quit?{do:'quit'}:value,(_,error)=>{if(error){audio.play('refuse');shop.note(error,false);return;}shop.close();done?.();});}}),self)),on=self.city.event;
  if(s.act==='game'){openTravel(()=>shop.show(machine(s,{sound:name=>audio.play(name),send:(id,score,back)=>request('city',{do:'score',id,score},(r,error)=>{if(error){shop.note(error,false);return;}if(r?.pay)audio.play('buy');back(r);})}),self));return;}
  if(s.act==='bounty'){on==='bounty'?job({title:'해결사 제인',text:`아직 ${self.city.goal.text.replace('현상금: ','')}가 남았어. 그만둘 거야?`,go:'일 그만두기',quit:true}):job({title:'해결사 제인',text:'네 실력에 맞는 구역을 골라 줄게. 몬스터를 정해진 수만큼 잡으면 네온칩을 줘.',go:'현상금 일 맡기'},{do:'bounty'},()=>message('현상금 일을 맡았어요. 오른쪽 위에 남은 수가 보여요.'));return;}
  if(s.act==='delivery'){job({title:'배달 담당 콩이',text:'이 도시 어딘가로 라면을 가져다줘. 불기 전에 도착하면 네온칩을 줄게. 오토바이를 타도 돼.',go:'배달 맡기'},{do:'delivery'},()=>{audio.play('board');message('빛기둥이 선 곳으로 가세요.');});return;}
  if(s.act==='race'){job({title:'정비사 볼트',text:`네온 순환로 한 바퀴야. 오토바이는 빌려줄게. ${self.progress.city.best.race?`네 기록은 ${(self.progress.city.best.race/60).toFixed(1)}초야.`:'36초 안에 들어오면 금메달이야.'} 부딪혀도 다시 달릴 수 있어.`,go:'레이스 나가기'},{do:'race'},()=>{player.yaw=wrapYaw(RACE.start.yaw);player.pitch=-.08;audio.play('ride');effects.announce('네온 순환로 레이스','첫 번째 문을 지나면 시계가 움직여요','',2.6);});return;}
  if(s.act==='sleep'){job({title:'지배인 뭉게',text:REST_TEXT,go:'캡슐에서 자기'},{do:'sleep'},()=>{audio.play('potion');settings.toggleDayNight();effects.announce('잘 잤어요','10분 동안 경험치를 20% 더 얻어요','',2.8);});return;}
  openTravel(()=>shop.show(counter(s),self));
}
const nearShop=()=>self&&self.hp>0&&self.place.k==='field'?shopNear(player.pos,self.place.region):null;
const nearGate=()=>self&&self.hp>0&&self.place.k==='field'?gateAt(player.pos,self.place.region):0; // 던전 번호. 없으면 0
// 아직 들어갈 수 없는 던전이면 그 까닭을 준다
const shutWhy=id=>id===TOWER&&self.progress.cleared<REGIONS.length?'던전 여섯 곳을 모두 깨면 열려요.':id===HQ&&self.progress.seen2<6?orbs(self.progress.done)<3?'수호 구슬 셋을 모으면 열려요.':'이야기를 조금 더 보면 열려요.':'';
const GUN_HELP='공격을 누르면 바다 몬스터에게 포를 쏴요.',CALL_HELP={bike:'W로 달리고 A, D로 방향을 바꿔요. Space로 뛰어요.',car:'W로 달리고 A, D로 방향을 바꿔요. Space로 올라가고 C로 내려가요.',boat:'W로 달리고 A, D로 방향을 바꿔요. '+GUN_HELP,sub:'Space로 떠오르고 C로 가라앉아요. '+GUN_HELP};
function openTravel(show){if(!self||self.hp<=0||state!=='play')return;relock=locked;freeze();locked=false;document.exitPointerLock();show();$('pause').hidden=true;}
// 탈것을 부르거나, 이미 타고 있으면 내린다.
// 내 발소리, 점프, 착지. 걷거나 달린 거리를 재서 걸음마다 울린다.
const feet={x:0,z:0,far:0,ground:true,fall:0};
function footsteps(dt){
  const p=player.pos,d=Math.hypot(p.x-feet.x,p.z-feet.z),ground=player.onGround,walking=state==='play'&&self?.hp>0&&!player.ride&&dt>0;
  if(walking&&d<3){if(ground){feet.far+=d;if(feet.far>(d/dt>5?2.1:1.6)){feet.far=0;audio.play('step',.8);}}if(feet.ground&&!ground&&player.vel.y>2)audio.play('jump');if(ground&&!feet.ground&&feet.fall<-4)audio.play('land',Math.min(1,-feet.fall/14));}
  if(!ground)feet.fall=player.vel.y;else feet.fall=0;feet.x=p.x;feet.z=p.z;feet.ground=ground;
}
function callRide(kind){if(!self||self.hp<=0||state!=='play')return;const off=player.ride===kind,p=self.progress;if(!off&&!p.freeRides&&!p.rides[kind].length){audio.play('refuse');message(`${josa(RIDES[kind].name,'은','는')} 도시의 제트 모터스에서 살 수 있어요.`);return;}action('ride',off?'':kind,()=>{audio.play(off?'unride':'ride');if(!off)message(touching?'스틱으로 달리고 방향도 바꿔요.'+(WATERCRAFT.includes(kind)?' '+GUN_HELP:''):CALL_HELP[kind]);});}
for(const k of RIDE_KINDS)$('call-'+k).onclick=()=>callRide(k);$('open-quests').onclick=()=>openTravel(()=>quests.show(self));
// F로 할 수 있는 기차 일. 던전 문과 가게가 먼저다.
function trip(){
  if(!self||self.hp<=0||self.place.k!=='field'||player.ride&&player.ride!=='train')return null;
  if(player.ride==='train'){const t=trainAt(player.clock,player.train);return t.station&&t.doors>.5?{type:'alight',text:'기차에서 내리기',sound:'unride'}:null;}
  const gate=turnstileNear(player.pos);if(gate)return {type:'turnstile',text:!gate.enter?'개찰구로 나가기':self.ticket?'개찰구 지나기':`${FARE}크레딧 내고 들어가기`,sound:gate.enter?'buy':'switch'};
  const l=liftNear(player.pos);if(l)return {type:'lift',text:l.text,sound:'lift'};
  const i=trainNear(player.pos,player.clock);return i>=0?{type:'board',text:`${LINES[trainAt(player.clock,i).line].name} 타기`+(self.ticket?'':` (${FARE}크레딧)`),sound:'board'}:null;
}
$('open-map').onclick=()=>openTravel(()=>travel.showMap(self,goal));
$('close-settings').onclick=()=>$('settings').close();
$('volume').value=audio.volume;$('volume-val').textContent=audio.volume;$('volume').addEventListener('input',e=>{audio.setVolume(e.target.value);$('volume-val').textContent=audio.volume;});$('volume').addEventListener('change',()=>audio.play('xp'));
$('settings').addEventListener('close',()=>{settings.resetGuard();syncPause();});
// 손가락 조작. 손가락만 있는 기기면 처음부터, 둘 다 되는 기기면 화면을 처음 만질 때 켠다.
const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
const touch=new Touch({root:$('hud'),onKey(name,on){if(on&&(!locked||!(self?.hp>0)))return;keys[name]=on;},onLook(dx,dy){if(locked)lookBy(dx,dy);},onView:()=>nextView(),onMenu(){locked=false;freeze();syncPause();}});
let touching=false;
function useTouch(){
  if(touching)return;touching=true;document.body.classList.add('touch-on');
  $('controls').innerHTML=[['왼쪽 아래를 밀기','움직이기. 끝까지 밀면 달리기'],['빈 곳을 밀기','둘러보기'],['시점','3인칭과 1인칭 바꾸기'],['공격','누르고 있으면 계속 공격'],['모아치기','꾹 눌렀다 놓기'],['대시','공격 피하기'],['무기 그림','누를 때마다 다음 무기'],['가운데 글','던전, 가게, 기차에서 누르기']].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
}
// 넓게 보이게 전체 화면으로 바꾸고 가로로 돌린다. 아이폰처럼 안 되는 기기에서는 그대로 한다.
function fullscreen(){const el=document.documentElement;if(document.fullscreenElement||!el.requestFullscreen||new URLSearchParams(location.search).has('touch'))return;try{el.requestFullscreen({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});}catch{}}
if(touchOnly())useTouch();
// 인터넷 주소(https)로 열면 게임을 기기에 받아 둔다(sw.js). 컴퓨터에서 고치며 볼 때는 옛 파일이 남지 않게 쓰지 않는다.
if(navigator.serviceWorker&&(location.protocol==='https:'||new URLSearchParams(location.search).has('offline'))){
  const note=$('offline-note'),app=matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches||navigator.standalone;
  // 이미 받아 둔 게임으로 열렸으면 새로 받는 것은 모두 새 버전이다(옛 sw.js는 update를 알려 주지 않는다).
  const had=!!navigator.serviceWorker.controller;let worker=null;
  navigator.serviceWorker.addEventListener('message',({data:d})=>{
    d.update||=had;note.hidden=false;if(d.done<d.all){note.textContent=`${d.update?'새 버전을':'게임을'} 받는 중 ${Math.floor(d.done/d.all*100)}%`;return;}
    if(d.update){note.textContent='새 버전을 받았어요.';updated=true;if(!renew()&&state!=='entry')message('새 버전을 받았어요. 게임에서 나가면 바로 바뀌어요.');return;}
    note.textContent=app?'다 받았어요. 인터넷 없이도 켜져요.':'다 받았어요. 공유 단추에서 “홈 화면에 추가”를 누르면 앱처럼 켜져요.';});
  // 켜 둔 채로도 새 버전을 찾는다: 다시 화면으로 돌아왔을 때와 5분마다.
  const check=()=>{if(document.hidden)return;worker?.update().catch(()=>{});navigator.serviceWorker.controller?.postMessage('check');};document.addEventListener('visibilitychange',()=>{renew();check();});setInterval(check,300000);
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{worker=r;return r.update();}).catch(()=>{});
}window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')useTouch();},{capture:true});
$('prompt').addEventListener('click',()=>press('KeyF'));
$('touch-look').value=touch.speed;$('touch-look').addEventListener('input',e=>touch.setSpeed(Number(e.target.value)));
function setView(v){chase.set(v);$('view').value=v;if(state==='play')message(VIEWS.find(([id])=>id===v)[1]+' 시점');}
const nextView=()=>{chase.next();setView(chase.view);};$('view').value=chase.view;$('view').addEventListener('change',e=>setView(e.target.value));
const keyMap={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',Space:'jump',ShiftLeft:'sprint',ShiftRight:'sprint',KeyR:'charge',KeyC:'dash'};
document.addEventListener('keydown',e=>{
  if(state!=='play'||entry.editing||$('settings').open||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
  if(e.code==='Escape'&&dragMode){locked=false;freeze();syncPause();return;}
  if(e.code==='KeyT'&&!e.repeat){settings.toggleDayNight();return;}
  if(story.open)return;
  if(e.code==='KeyM'&&!e.repeat){e.preventDefault();if($('map').open)$('map').close();else if(!$('inventory').open&&!$('gate').open&&!shop.open&&!quests.open)openTravel(()=>travel.showMap(self,goal));return;}
  if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();if(quests.open)quests.close();else if(!$('inventory').open&&!travel.open&&!shop.open)openTravel(()=>quests.show(self));return;}
  if(quests.open)return;
  if(e.code==='KeyF'&&!e.repeat&&nearGate()&&!travel.open&&!$('inventory').open){e.preventDefault();if(shutWhy(nearGate())){audio.play('refuse');message(shutWhy(nearGate()));}else openTravel(()=>travel.showGate(self));return;}
  if(e.code==='KeyF'&&!e.repeat&&!travel.open&&!$('inventory').open){if(shop.open){shop.close();return;}const spot=nearSpot();if(spot){e.preventDefault();useSpot(spot);return;}const s=nearShop();if(s){e.preventDefault();openTravel(()=>shop.show(s,self));return;}const t=trip();if(t&&locked){e.preventDefault();action(t.type,undefined,()=>audio.play(t.sound));return;}}
  if(travel.open||shop.open)return;
  if(e.code==='KeyE'&&!e.repeat){e.preventDefault();if($('inventory').open)$('inventory').close();else inventory();return;}
  if(!locked||self?.hp<=0)return;
  if(e.code.startsWith('Arrow')){chase.looked=performance.now();e.preventDefault();lookKeys.add(e.code);}
  if(keyMap[e.code]){e.preventDefault();keys[keyMap[e.code]]=true;}
  if(!e.repeat){const slot=['Digit1','Digit2','Digit3','Digit4'].indexOf(e.code);if(slot>=0)equip(WEAPONS[slot]);if(e.code==='KeyQ')action('potion');if(e.code==='KeyV')callRide('bike');if(e.code==='KeyG')callRide('car');if(e.code==='KeyB')callRide('boat');if(e.code==='KeyN')callRide('sub');if(e.code==='KeyX')nextView();}
});
document.addEventListener('keyup',e=>{if(keyMap[e.code])keys[keyMap[e.code]]=false;lookKeys.delete(e.code);});
canvas.addEventListener('mousedown',e=>{if(touching&&!e.movementX&&e.sourceCapabilities?.firesTouchEvents)return;if(!locked){capture();return;}if(e.button===0)keys.attack=true;if(e.button===2){if(dragMode)dragging=true;else keys.charge=true;}});
window.addEventListener('mouseup',e=>{if(e.button===0)keys.attack=false;if(e.button===2){keys.charge=false;dragging=false;}});canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('mousemove',e=>{if(locked&&(!dragMode||dragging))lookBy(e.movementX,e.movementY);});
let rolledAt=0;canvas.addEventListener('wheel',e=>{e.preventDefault();const now=performance.now();if(!locked||now-rolledAt<260||Math.abs(e.deltaY)<4)return;const order=['first','near','far'],i=order.indexOf(chase.view),to=order[Math.max(0,Math.min(2,i+Math.sign(e.deltaY)))];if(to===chase.view)return;rolledAt=now;setView(to);},{passive:false});
window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
let loadAt=0,aim=null,cityNews=null;
function drawHud(){if(!self)return;hud.draw(self);{const v=self.place.k==='field'&&!player.ride&&venueAt(player.pos);$('zone').textContent=v?v.name:placeName(self);}travel.update(self);{const pin=quests.pinned(self.progress);goal=objective(self,list,pin&&self.place.k==='field'?favorGoal(pin,self.progress,player.pos):null);}aim=goal.target??null;quests.card(goal,aim?bearing(player.pos,0,aim).distance:null);if(quests.open)quests.draw(self);
  shore=self.hp>0&&self.place.k==='field'&&!player.ride&&player.pos.y<72&&!!waterNear(player,world);$('arrow').hidden=!aim;const boss=list.find(m=>(m.boss||m.big)&&m.engaged&&m.hp>0);$('boss').hidden=!boss;lineGuide.update(player,player.clock,!!boss||self.city.event==='race'||self.place.k!=='field');if(boss){$('boss-name').textContent=boss.name;$('boss-hp').max=boss.maxHp;$('boss-hp').value=boss.hp;}const gate=nearGate(),room=gate?null:nearSpot(),store=gate||room?null:nearShop(),go=gate||store||room?null:trip(),can=gate||room||store||go;$('prompt').hidden=!(can&&locked);if(can)$('prompt').innerHTML=`${touching?'':'<kbd>F</kbd> '}${gate?dungeonOf(gate).name+(shutWhy(gate)?' (잠김)':' 들어가기'):room?room.text:store?store.name+' 구경하기':go.text}`;drawRide();if(shop.open)shop.draw(self);if(self.error!==lastStatus){lastStatus=self.error;message(self.error,true);}}
const RIDE_HELP={bike:'A, D 방향, Shift 빠르게, Space 뛰기, V 내리기',car:'A, D 방향, Space 위로, C 아래로, Shift 빠르게, G 내리기',boat:'A, D 방향, Shift 빠르게, 공격 포 쏘기, B 내리기',sub:'A, D 방향, Space 위로, C 아래로, Shift 빠르게, 공격 포 쏘기, N 내리기',train:'안을 걸어 다닐 수 있어요'};
function drawRide(){
  const k=player.ride,p=self.progress;for(const id of RIDE_KINDS){const b=$('call-'+id),wet=WATERCRAFT.includes(id);b.classList.toggle('unowned',!p.freeRides&&!p.rides[id].length);b.setAttribute('aria-pressed',String(k===id));if(wet)b.hidden=!(shore||k===id);}$('hud').classList.toggle('riding',!!k);$('ride').hidden=!k||passing(k);if(!k||passing(k)){rideView.stop=0;return;}
  $('ride-speed').textContent=Math.round(Math.abs(player.speed)*9);$('ride').style.setProperty('--go',Math.min(1,Math.abs(player.speed)/(RIDES[k]?.grades.at(-1).boost??30)).toFixed(2));$('ride-name').textContent=rideSpec(player)?.name??LINES[trainAt(player.clock,player.train).line].name;$('ride-help').textContent=touching?(k==='train'?RIDE_HELP.train:'끝까지 밀면 빠르게'):RIDE_HELP[k];
  if(k==='train'){const at=trainAt(player.clock,player.train).station;if(at&&at!==rideView.stop){audio.play('arrive');const q=STATIONS.find(q=>q.id===at),other=STATIONS.find(o=>o.id===q.transfer);message(`${q.name}역이에요. F를 눌러 내릴 수 있어요.`+(other?` ${LINES[other.line].name}으로 갈아탈 수 있어요.`:''));}rideView.stop=at;}
}
// 기차와 탈것을 그린다. 카메라 자리는 third-person.js의 ChaseCam이 정한다.
function rideCamera(dt,mix,now){
  const k=player.ride,out=!!RIDES[k],wet=WATERCRAFT.includes(k),s=rideView.s,clock=player.clock-1+mix;
  trains.update(clock,camera.position,k==='train'?player.train:-1,passDoors(player));if(passing(k)&&player.v!==rideView.pass&&(player.v===3||player.v===1))audio.play('switch');rideView.pass=player.v;
  // 기차가 휘면 보는 방향도 같이 돌아간다.
  if(k==='train'){const t=trainAt(player.clock,player.train),turn=insidePoint(t.s,t.line,player.u,player.v,0).yaw;if(rideView.turn!==null)player.yaw=wrapYaw(player.yaw+Math.atan2(Math.sin(turn-rideView.turn),Math.cos(turn-rideView.turn)));rideView.turn=turn;}else rideView.turn=null;
  if(out){const jump=eye.y-(rideView.y??eye.y);rideView.y=Math.abs(jump)>3?eye.y:eye.y-jump*Math.exp(-dt*(eye.road?90:k==='car'?40:16));}else rideView.y=null;
  s.kind=out?k:'';s.grade=player.grade;s.pick=self.progress.pick;s.shore=shore||openSea(player.pos);s.time=now/1000;s.appearance=self.progress.appearance;if(out){s.x=eye.x;s.y=rideView.y;s.z=eye.z;s.heading+=Math.atan2(Math.sin(player.heading-s.heading),Math.cos(player.heading-s.heading))*(1-Math.exp(-dt*25));s.speed=player.speed;s.turn=player.turn;s.climb=player.vel.y;s.boost=player.boost;s.grounded=player.onGround||eye.road;if(eye.road){const f=Math.sign(player.speed||1),dx=-Math.sin(player.heading)*f,dz=-Math.cos(player.heading)*f,a=paved(eye.x+dx,eye.z+dz,eye.y,1.2),b=paved(eye.x-dx,eye.z-dz,eye.y,1.2);s.climb=a&&b?(a.h-b.h)/2*Math.max(4,Math.abs(player.speed)):0;}}else s.heading=player.heading;
  if(out)rides.of(k,player.grade).repaint(PAINTS[self.progress.city.paint[k]??0][1]);
  rides.update(dt,s);audio.engine?.(state==='play'&&locked&&!passing(k)?k:'',Math.min(1,Math.abs(player.speed)/(rideSpec(player)?.boost??28)*(.9+player.grade*.05)),player.boost);
  if(!out)return;
  if(wet)spray(dt,s,k);else{const bike=k==='bike',hard=Math.abs(player.speed)>9?Math.max(0,Math.abs(player.turn)-.55)*1.6:0,stop=rides.brake>.5&&player.speed>7?.7:0;effects.drive(dt,{x:s.x,y:s.y,z:s.z,heading:s.heading,speed:player.speed,slide:bike?Math.min(1,Math.max(hard,stop)):0,boost:player.boost?1:0,tail:bike?1.05:2,ground:s.grounded});}
}
// 3인칭에서 보이는 내 몸. 탈것을 타거나, 눈으로 보거나, 카메라가 몸에 닿을 만큼 가까우면 감춘다.
function drawHero(dt){
  const on=self&&state!=='entry'&&!player.ride&&!crashView&&!(self.hp<=0&&self.crash)&&!cinema.playing&&chase.back>.72;$('hud').classList.toggle('third',!chase.inner(player));if(!on){hero.hide();visuals.holdSlash(null);return;}
  const top=player._waterTop(world);hero.update(dt,{x:eye.x,y:eye.y+(eye.lag??0),z:eye.z,face:pilot.face,vx:player.vel.x,vz:player.vel.z,vy:player.vel.y,ground:player.onGround,slip:player.slipping,hp:self.hp,charge:self.charge??0,water:top>-Infinity?top:null,yaw:player.yaw,pitch:player.pitch,fight:pilot.fight>0,far:chase.back,progress:self.progress});visuals.holdSlash(hero.root);
}
// 배가 가르는 물보라와 잠수정의 물방울
let foam=0;
function spray(dt,s,k){
  if(reducedMotion())return;const v=Math.abs(player.speed),fx=-Math.sin(s.heading),fz=-Math.cos(s.heading),under=k==='sub'&&isLiquid(world.getBlock(Math.floor(s.x),Math.floor(s.y+2.2),Math.floor(s.z)));foam+=dt*(under?4+v*.5:v>3?6+v*1.5:0);
  for(;foam>=1;foam--){const a=Math.random()<.5?-1:1;
    if(under)effects.bit('ring',s.x-fx*2.2+(Math.random()-.5),s.y+.6+Math.random()*.6,s.z-fz*2.2+(Math.random()-.5),{vy:1.6,size:.05+Math.random()*.1,life:1.1,color:0xd8f6ff,alpha:.55,grow:1.6});
    else{const bow=Math.random()<.55,f=bow?1.9:-2.3,w=bow?.55:.7,x=s.x+fx*f+fz*a*-w,z=s.z+fz*f-fx*a*-w;effects.bit(Math.random()<.8?'drop':'smoke',x,63.1,z,{vx:-fz*a*(1.4+v*.1)+fx*v*.3,vy:1.1+v*.07,vz:fx*a*(1.4+v*.1)+fz*v*.3,size:.1+v*.004,life:.5,color:0xeefaff,alpha:.7});}}
}
function drawMonsters(dt){
  visuals.update(list,dt,player);visuals.friends(self?.allies??[],dt,hero.root.visible?{x:eye.x,z:eye.z,yaw:pilot.face}:null);const reach=(player.ride?50:10)+chase.back,foe=pilot.foe;
  let target=null,best=Infinity;const dir=player.dir(),o=camera.position;
  for(const m of list){if(m.hp<=0||m.boss&&!m.sea)continue;const p=visuals.monsters.get(m.id)?.position||m;
    const dx=p.x-o.x,dy=p.y+m.height*.65-o.y,dz=p.z-o.z,d=Math.hypot(dx,dy,dz);
    if(d<reach&&d<best&&(dx*dir.x+dy*dir.y+dz*dir.z)/d>.97){target=m;best=d;}
  }
  if(foe){const m=list.find(m=>m.id===foe.id);if(m?.hp>0&&!m.boss)target=m;}
  hud.target(target,self?.progress.level??1);
}
// 처음 그리는 물건이 있으면 그 순간 셰이더를 만드느라 화면이 멈칫한다. 불러오는 화면 뒤에서 숨은 것까지 모두 한 번 그려 둔다.
function warm(){
  if(self?.place.k==='field'&&!places.warm)return false;const key=gfx.quality+(self?.place.k==='dungeon')+ink.on;if(key===warmed)return true;warmed=key;
  const extra=[...library.templates.keys()].map(id=>{const a=library.actor(id);a.updateMaterial(world.matOpaque.color,true);scene.add(a.root);return a;}),back=[],water=new THREE.Mesh([...world.chunks.values()].find(c=>c.mesh)?.mesh.geometry,world.matTransparent);scene.add(water);for(const a of[guardian(library,'beom'),dressed(library,'mine-slime','mine')]){a.updateMaterial(world.matOpaque.color,true);scene.add(a.root);extra.push(a);}
  scene.traverse(o=>{back.push([o,o.visible,o.frustumCulled,o.isInstancedMesh?o.count:null]);o.visible=true;o.frustumCulled=false;if(o.isInstancedMesh&&!o.count){o.count=1;o.setMatrixAt(0,new THREE.Matrix4().makeScale(0,0,0));if(!o.instanceColor&&Object.values(effects.spikeMeshes).includes(o))o.setColorAt(0,new THREE.Color(1,1,1));}});
  // 던전에만 있는 재질과 그림자 동그라미의 견본. 그리지는 않고 셰이더만 미리 만든다.
  const see={transparent:true,depthWrite:false},basic=(o,many)=>{const m=new THREE.MeshBasicMaterial(o);samples.add(many?new THREE.InstancedMesh(BOX,m,1):new THREE.Mesh(BOX,m));},BOX=new THREE.BoxGeometry(),samples=new THREE.Group();
  basic({toneMapped:false},true);basic({},true);basic({});basic(see);basic({...see,side:THREE.DoubleSide});basic({...see,side:THREE.DoubleSide,toneMapped:false,fog:false});
  ink.render(scene,camera);scene.add(samples);const to=renderer.getRenderTarget();renderer.setRenderTarget(ink.on||gfx.quality==='high'?ink.target:null);renderer.compile(scene,camera);renderer.setRenderTarget(to);scene.remove(samples);
  // 한 번 만든 셰이더는 지우지 않는다. 몬스터나 던전이 사라졌다 다시 나올 때마다 새로 만들면 그때 화면이 멈칫한다.
  for(const p of renderer.info.programs)if(!p.kept){p.kept=true;p.usedTimes++;}
  for(const [o,v,f,n]of back){o.visible=v;o.frustumCulled=f;if(n!==null)o.count=n;}for(const a of extra)a.dispose();scene.remove(water);return true;
}
// 카메라가 물에 잠기면 빛과 안개를 물빛으로 바꾼다
function dive(){if(self?.place.k!=='field')return;const c=camera.position,in1=isLiquid(world.getBlock(Math.floor(c.x),Math.floor(c.y+(sunk?.12:-.05)),Math.floor(c.z)));if(in1===sunk)return;sunk=in1;settings.setIndoor(sunk?0x1b87a6:null);$('deep').hidden=!sunk;}
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000,dt=Math.min(raw,.1);last=now;atlas.tick(now/1000);world.workBudgetMs=player.ride&&player.ride!=='train'&&Math.abs(player.speed)>32?5.5:4;const began=performance.now();world.setCenter(player.pos.x,player.pos.z);world.tick(state==='loading'?8:2,state==='loading'?4:2,state==='loading'?8:4);world.spent=performance.now()-began;
  if(locked){player.yaw=wrapYaw(player.yaw+((lookKeys.has('ArrowLeft')?1:0)-(lookKeys.has('ArrowRight')?1:0))*dt*1.5);player.pitch=Math.max(-1.55,Math.min(1.55,player.pitch+((lookKeys.has('ArrowUp')?1:0)-(lookKeys.has('ArrowDown')?1:0))*dt));}
  if(state==='loading'){
    let ready=0;for(let z=-2;z<=2;z++)for(let x=-2;x<=2;x++){const ch=world.chunks.get((world.pcx+x)+','+(world.pcz+z));if(ch?.generated&&!ch.dirty)ready++;}
    $('load-progress').value=ready/25*100;
    loadAt||=now;if(world.centerReady(2)&&(places.buildings.built(player.pos)||now-loadAt>5000)&&warm()){state='play';loadAt=0;settings.resetGuard();$('loading').hidden=true;$('hud').hidden=false;greeting?.();greeting=null;syncPause();resumeLock();}
  }
  if(state==='play'&&self){acc+=dt;let n=0;while(acc>=STEP&&n++<6){const input=locked&&self.hp>0&&world.centerReady(1)?{...keys}:{...EMPTY};const go=steer(input),view=player.yaw,m={seq:++seq,yaw:go.yaw,pitch:player.pitch,keys:go.keys};socket.emit('input',m);pending.push(m);if(self.hp>0){prev={...player.pos};const sliding=player.slipping;player.yaw=go.yaw;player.update(STEP,go.keys,world);player.yaw=view;if(player.slipping&&!sliding&&!player.ride){audio.play('dash');effects.burst(player.pos.x,player.pos.y+.2,player.pos.z,{count:7,color:[0xc9c4ba,0xe6e2da],speed:2,size:.3,life:.5,up:.5,alpha:.55});}confine(player,self.place);}acc-=STEP;}if(pending.length>120){pending=[];player.restore(self.body);message('연결이 느려 위치를 맞추고 있어요.');}
    frameTimes.push(raw*1000);if(frameTimes.length>6000)frameTimes.shift();
  }else acc=0;
  // 물리는 1초에 60번, 화면은 그보다 자주 그려진다. 두 계산 자리 사이를 이어 그려야 카메라가 멈칫거리지 않는다.
  const mix=prev&&state==='play'?Math.min(1,acc/STEP):1,from=prev??player.pos;eye.x=from.x+(player.pos.x-from.x)*mix;eye.y=from.y+(player.pos.y-from.y)*mix;eye.z=from.z+(player.pos.z-from.z)*mix;
  // 길 위에서는 계단 블록 대신 매끈한 노면을 따라 보고 달린다.
  {const raw=eye.y;eye.road=false;if(self?.place.k==='field'&&player.ride!=='train'){eye.y=lift(eye.x,raw,eye.z);const p=paved(eye.x,eye.z,eye.y,1);eye.road=!!p&&p.out<.5&&eye.y<=p.h+.05;}}
  // 걸어서 턱을 오르내린 만큼은 눈높이가 천천히 따라간다.
  {const jump=eye.y-(eye.last??eye.y);eye.last=eye.y;eye.lag=(eye.lag??0)*Math.exp(-dt*13);if(!player.ride&&player.onGround&&Math.abs(jump)>.25&&Math.abs(jump)<1.6)eye.lag=Math.max(-1.2,Math.min(1.2,eye.lag-jump));else if(player.ride||Math.abs(jump)>=1.6)eye.lag=0;}
  if(lookKeys.size)chase.looked=now;if(state==='play'&&locked)chase.follow(dt,player,pilot,now,touching);if(self)rideCamera(dt,mix,now);chase.place(dt,eye,player,{lag:eye.lag??0,aim:self?.charge??0,calm:reducedMotion(),height:RIDES[player.ride]&&rideView.y!==null?rideView.y:eye.y});drawHero(dt);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');if(crashView)crashCamera(dt);effects.applyShake(camera,dt);dive();quests.point(state==='play'&&self?.place.k==='field'?aim:null,eye,now/1000);settings.update(raw,dt,state==='play'&&!entry.editing);avatars.update(dt,gfx.lightAt,(x,y,z)=>world.floorBelow(x,y,z));drawMonsters(dt);effects.sun.copy(world.matOpaque.color);effects.update(dt,innerWidth,innerHeight);places.update(dt,self?.place,camera.position);farSea.update(camera,world.matTransparent.color,self?.place.k==='field'&&!sunk&&gfx.quality==='basic');meadow.update(dt,camera.position,player.pos,1-ink.pace.level/3);rain.update(dt,camera,gfx,world,1-ink.pace.level/4);audio.rain?.(state==='play'?rain.amount*(.35+.65*rain.open):0);places.light?.life.update(dt,now/1000,self,player,eye);traffic.update(dt,{on:self?.place.k==='field'&&(state==='play'||state==='loading'&&world.centerReady(2)),run:state==='play'&&locked,pos:player.pos,riding:!!player.ride,train:player.ride==='train'?player.train:-1,clock:player.clock-1+mix,eye:camera});if(self?.hp>0&&locked&&RIDES[player.ride]&&now>crashAsk){const p={x:player.pos.x,y:player.pos.y,z:player.pos.z,heading:player.heading,speed:player.speed,kind:player.ride,grade:player.grade};const t=traffic.hit(p);if(t?.hard||!t&&Math.abs(p.speed)>=carCrashAt(rideSpec(player))&&places.hit(p)){crashAsk=now+1000;action('crash');}else if(t){crashAsk=now+350;action('bump');player.speed*=.55;audio.play('land');effects.shake(.8);effects.burst(p.x-Math.sin(p.heading),p.y+.7,p.z-Math.cos(p.heading),{count:14,color:[0xffc04a,0xfff0b8],speed:4.5,size:.035,life:.4,up:2.2,kind:'spark'});}}audio.around?.(traffic.near);footsteps(dt);if(aim)$('arrow').style.transform=`rotate(${(-bearing(player.pos,player.yaw,aim).angle).toFixed(3)}rad)`;const held=Math.min(hitStop,dt);hitStop-=held;swingTime=Math.max(0,swingTime-(dt-held*.75));const charge=self?.ready?1:self?.charge??0;visuals.updateWeapon(self,state==='play'&&self?.hp>0&&!player.ride&&!hero.root.visible,swingTime/swingLength,charge,dt,player);hud.moves(charge,1-player.dashWait/DASH_WAIT);if(touching)touch.update(player.ride||'',charge,1-player.dashWait/DASH_WAIT);
  story.update(dt);$('hud').classList.toggle('film',cinema.playing);if(cinema.playing)cinema.render(dt,innerWidth/innerHeight,renderer.domElement.height);else ink.render(scene,camera);entry.render(dt);samples.push(raw);if(samples.length>60)samples.shift();if(self&&state==='play'&&now-lastMini>(touching?110:66)){lastMini=now;travel.mini($('minimap'),self,player.pos,chase.inner(player)?player.yaw:pilot.face,list,aim);}if(now-lastHud>200){lastHud=now;drawHud();tellStory(now);places.setTower(!!self&&self.progress.cleared>=REGIONS.length);places.setHq(!!self&&self.progress.seen2>=6);music.update(document.hidden?null:trackFor(state,self,music.name));$('fps').textContent=Math.round(samples.length/samples.reduce((a,b)=>a+b,0))+' fps';}
}
requestAnimationFrame(frame);
entry.boot();
// Read-only diagnostics for local verification; no state-changing test hooks.
Object.defineProperty(window,'dungeonDiagnostics',{value:()=>({state,entry:entry.phase,appearance:entry.character?.appearance,models:{loaded:library.templates.size,monsters:visuals.monsters.size,players:avatars.map.size,weapon:visuals.weaponId},graphics:{...settings.diagnostics(),scale:ink.pace.scale},position:{...player.pos},camera:{...eye},yaw:player.yaw,ride:player.ride,heading:player.heading,speed:player.speed,clock:player.clock,place:self?.place,hp:self?.hp,monsters:list.length,players:avatars.map.size+Number(!!self),pending:pending.length,frames:frameTimes.slice(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,memory:{...renderer.info.memory},traffic:traffic.diagnostics(),music:{name:music.name,voices:[...music.voices].map(([name,v])=>({name,level:v.gain.gain.value}))},receivedBytes,networkSeconds:(performance.now()-networkStart)/1000})});
