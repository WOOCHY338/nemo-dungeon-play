// build-worker.js — 화면 뒤에서 땅과 건물 도형을 만드는 일꾼. 화면을 그리는 쪽은 결과만 받아 올리므로 빠르게 달려도 멈칫하지 않는다.
// 지형은 씨앗만으로 정해지므로 여기서 만든 것과 게임 쪽에서 만든 것이 늘 같다.
import * as T from '../lib/three.module.js';
import { World } from './world.js';
import { GameWorldGen } from './game-worldgen.js';
import { tileShapes } from './buildings.js';
import { packer } from './pack.js';
import { LANES,BEOM_SKY,lane } from './sky-lanes.js';
import { paintScreens,screenSize } from './screens.js';
let world=null,tile=null;const jobs=[],tiles=[],bell=new MessageChannel(),[KEEP,MOST]=/[?&]hand\b/.test(location.search)?[9,360]:[14,500];
onmessage=({data:m})=>{
  if(m.kind==='start'){world=new World(T,{scene:new T.Scene(),atlas:{tileIndex:m.tileIndex},seed:m.seed});world.gen=new GameWorldGen(m.seed);world._commit=(old,a,material,three,cast)=>{if(!a.ni)return null;const p=packer(),g=p.pack(world._geometry(a,three,cast));g.attrs=p.attrs;return {g,move:p.move};};postMessage({kind:'ready',draw:typeof OffscreenCanvas!=='undefined'&&!!new OffscreenCanvas(1,1).getContext('2d')});return;}
  if(m.kind==='screen'){screen(m);return;}
  (m.kind==='tile'||m.kind==='lanes'?tiles:jobs).push(m);bell.port2.postMessage(0);
};
// 전광판 영상 한 장. 그림으로 넘기면 받는 쪽이 위아래를 뒤집을 수 없어 여기서 뒤집어 보낸다.
let front=null,back=null;
function screen({t,calm}){const [w,h,k]=screenSize;if(!front){front=new OffscreenCanvas(w,h).getContext('2d');front.scale(k,k);front.textAlign='center';back=new OffscreenCanvas(w,h).getContext('2d');back.setTransform(1,0,0,-1,0,h);}paintScreens(front,t,calm);back.drawImage(front.canvas,0,0);const image=back.canvas.transferToImageBitmap();postMessage({kind:'screen',image},[image]);}
function* sky({city}){const spec=city==='beom'?BEOM_SKY:undefined,out=[];for(const plan of spec?.lanes??LANES){out.push(lane(world.gen,plan,spec));yield;}postMessage({kind:'lanes',city,lanes:out});return false;}
function chunk({kind,cx,cz}){
  if(kind==='gen'){const c=world._ensureGenerated(cx,cz),data=c.data.slice();postMessage({kind,cx,cz,data,top:c.roof()},[data.buffer]);return;}
  for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++)world._ensureGenerated(cx+x,cz+z);
  const c=world._ensureGenerated(cx,cz);c.mesh=c.tmesh=null;world.buildMesh(c);const {mesh:s,tmesh:t,pool}=c;c.mesh=c.tmesh=null;postMessage({kind,cx,cz,solid:s?.g??null,clear:t?.g??null,pool},[...s?.move??[],...t?.move??[]]);
  if(world.chunks.size>MOST)for(const [k,o]of world.chunks)if(Math.max(Math.abs(o.cx-cx),Math.abs(o.cz-cz))>KEEP)world.chunks.delete(k);world._last=null;
}
// 땅이 먼저다. 건물은 몇 밀리초씩 나눠 만들며 그 사이에 들어온 땅 일을 끼워 넣는다.
bell.port1.onmessage=()=>{
  const end=performance.now()+8;
  while(performance.now()<end){
    if(jobs.length){chunk(jobs.shift());continue;}
    if(!tile&&tiles.length){const m=tiles.shift();tile={key:m.key,steps:m.kind==='lanes'?sky(m):tileShapes(world.gen,m.i,m.j)};}
    if(!tile)return;const step=tile.steps.next();if(!step.done)continue;
    if(step.value===false){tile=null;continue;}const s=step.value,p=packer(),shapes=s&&{body:p.pack(s.body),shade:p.pack(s.shade),board:p.pack(s.board),road:p.pack(s.road),glow:s.glow,detail:s.detail.map(d=>({g:p.pack(d.g),shade:p.pack(d.shade)}))};postMessage({kind:'tile',key:tile.key,shapes:shapes&&{...shapes,attrs:p.attrs}},[...p.move,...s?.glow?[s.glow.buffer]:[]]);tile=null;
  }
  bell.port2.postMessage(0);
};
