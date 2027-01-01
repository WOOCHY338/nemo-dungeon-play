// dungeons.js — 던전 열두 개와 투기장의 모양·몬스터·우두머리·불빛. 서버 충돌, 클라이언트 화면, 시험이 같은 자료를 쓴다.
// 섬에서 보이지 않는 남쪽 바다 밖(z >= DUNGEON_Z)에 두고, 입구에서 +z 쪽으로 방이 이어진다. 같은 좌표를 여러 일행이 쓰고 서버가 일행을 나눈다.
import {AIR,GRASS,DIRT,STONE,COBBLE,LOG,LEAVES,PLANKS,BRICK,SNOW,GRAVEL,STONE_BRICKS,CUT_SANDSTONE,GOLD,ICE,SAND,COAL_ORE,IRON_ORE,GOLD_ORE,DIAMOND_ORE,BASALT,MAGMA,SEA_BRICKS,CORAL,GLASS,CITY_WINDOW,CITY_ROOF,CITY_BRASS,CITY_GEAR,CITY_GREEN,CITY_PURPLE} from '../js/blocks.js';
import {monsterSpec} from './catalog.js';
import {MONSTER_TYPES,rawDamage,goldFor,xpAt} from './monster-balance.js';
// 가시거리 10에서 카메라가 188m까지 그린다. 걸어갈 수 있는 가장 남쪽이 z 110이고 거기서 보이는 땅은 z 271까지라서 272부터면 보이지 않는다.
export const DUNGEON_Z=272;
const START=280,FLOOR=72,HALF=34,LENGTH=170;
export const PARTY_MAX=4;
export const PARTY_HP=[1,1.5,2,2.5],BOSS_PARTY_HP=[1,1.8,2.6,3.4];
const hash=(x,y,z)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1440662683);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;};
const pick=(r,table)=>{for(const [b,p]of table){if(r<p)return b;r-=p;}return table[0][0];};
const THEMES={
 mine:{wall:[[STONE,.66],[COBBLE,.18],[COAL_ORE,.07],[IRON_ORE,.05],[GOLD_ORE,.02],[DIRT,.02]],floor:[[STONE,.45],[GRAVEL,.35],[COBBLE,.2]],path:[[PLANKS,1]],pillar:LOG,beam:PLANKS,
  lamp:[1,.74,.42],ambient:[.36,.33,.34],fog:0x1b1613,portal:0xf08a24},
 vine:{wall:[[STONE_BRICKS,.5],[COBBLE,.2],[LEAVES,.24],[DIRT,.06]],floor:[[GRASS,.6],[DIRT,.25],[COBBLE,.15]],path:[[COBBLE,.7],[GRASS,.3]],pillar:LOG,beam:LEAVES,
  lamp:[.95,.95,.5],ambient:[.33,.42,.34],fog:0x122015,portal:0x3fbf4a},
 fortress:{wall:[[STONE_BRICKS,.82],[BRICK,.12],[COBBLE,.06]],floor:[[STONE_BRICKS,.72],[COBBLE,.28]],path:[[CUT_SANDSTONE,1]],pillar:CUT_SANDSTONE,beam:BRICK,
  lamp:[1,.68,.4],ambient:[.36,.34,.4],fog:0x1a1720,portal:0xc23fd6},
 ice:{wall:[[ICE,.42],[SNOW,.3],[STONE,.25],[DIAMOND_ORE,.03]],floor:[[SNOW,.72],[ICE,.28]],path:[[ICE,.5],[SNOW,.5]],pillar:ICE,beam:SNOW,
  lamp:[.44,.62,.82],ambient:[.34,.4,.5],fog:0x16222f,portal:0x2f9be8},
 // edge: 방의 벽을 따라 바닥에 까는 블록. rubble: 벽에 붙은 잔해.
 lava:{wall:[[BASALT,.74],[STONE,.12],[COBBLE,.06],[MAGMA,.08]],floor:[[BASALT,.72],[GRAVEL,.18],[COBBLE,.1]],path:[[STONE_BRICKS,1]],pillar:BASALT,beam:STONE_BRICKS,edge:MAGMA,rubble:MAGMA,
  lamp:[1,.56,.26],ambient:[.42,.34,.33],fog:0x241009,portal:0xe8381c},
 temple:{wall:[[SEA_BRICKS,.8],[CUT_SANDSTONE,.1],[CORAL,.06],[COBBLE,.04]],floor:[[SAND,.62],[SEA_BRICKS,.38]],path:[[CUT_SANDSTONE,1]],pillar:CUT_SANDSTONE,beam:SEA_BRICKS,edge:SAND,rubble:CORAL,
  lamp:[.62,.95,.82],ambient:[.34,.43,.46],fog:0x0d2b31,portal:0x1fc4a4},
 // 코리아 아일랜드: 잠긴 용궁, 대숲 아래의 도깨비 굴, 백호의 얼음굴, 무너진 궁궐
 sunken:{wall:[[SEA_BRICKS,.6],[CUT_SANDSTONE,.14],[CORAL,.2],[GOLD,.06]],floor:[[SAND,.5],[SEA_BRICKS,.5]],path:[[GOLD,.3],[CUT_SANDSTONE,.7]],pillar:BRICK,beam:BRICK,edge:CORAL,rubble:CORAL,
  lamp:[.5,.9,1],ambient:[.3,.42,.52],fog:0x0a2340,portal:0x35c8ff},
 grove:{wall:[[DIRT,.3],[COBBLE,.2],[LEAVES,.3],[LOG,.2]],floor:[[GRASS,.5],[DIRT,.3],[COBBLE,.2]],path:[[PLANKS,1]],pillar:LOG,beam:LOG,edge:LEAVES,
  lamp:[.5,1,.6],ambient:[.3,.42,.36],fog:0x0c2016,portal:0x54ff9c},
 den:{wall:[[ICE,.3],[SNOW,.34],[STONE,.3],[CUT_SANDSTONE,.06]],floor:[[SNOW,.6],[STONE,.4]],path:[[CUT_SANDSTONE,1]],pillar:BRICK,beam:SNOW,edge:ICE,rubble:ICE,
  lamp:[1,.7,.42],ambient:[.38,.43,.54],fog:0x1a2638,portal:0xffffff},
 palace:{wall:[[BRICK,.6],[PLANKS,.2],[STONE_BRICKS,.2]],bands:{0:CITY_GREEN,6:CITY_BRASS},floor:[[STONE_BRICKS,.7],[CUT_SANDSTONE,.3]],path:[[BRICK,1]],pillar:BRICK,beam:CITY_GREEN,rubble:STONE_BRICKS,
  lamp:[1,.72,.36],ambient:[.42,.35,.34],fog:0x241016,portal:0xffb02e},
 // bands: 벽을 일곱 칸마다 가로지르는 띠
 holo:{wall:[[BASALT,1]],bands:{1:CITY_BRASS,4:CITY_PURPLE,5:CITY_PURPLE},floor:[[BASALT,1]],path:[[CITY_BRASS,1]],pillar:CITY_BRASS,beam:CITY_PURPLE,edge:CITY_BRASS,rubble:CITY_GEAR,
  lamp:[1,.56,.86],ambient:[.42,.36,.52],fog:0x1c0a26,portal:0xff2e92},
 // capsules: 방 양옆에 빈 캡슐을 줄지어 세우고, 벽에도 캡슐 칸을 층층이 넣는다.
 lab:{wall:[[STONE_BRICKS,.8],[CUT_SANDSTONE,.2]],floor:[[CUT_SANDSTONE,.7],[STONE_BRICKS,.3]],path:[[BASALT,1]],pillar:CITY_PURPLE,beam:CITY_BRASS,rubble:CITY_GEAR,capsules:true,
  lamp:[.86,.8,1],ambient:[.36,.35,.46],fog:0x170d22,portal:0xff3f6c},
};
// reward: xp는 깰 때마다, first는 처음 깼을 때만 더 주는 경험치다. first가 다음 구역의 시작 레벨로 올려 주고, 다시 깰 때는 필드에서 사냥하는 것과 비슷하게 오른다.
const PLANS=[
 {id:1,name:'버려진 자기부상역',theme:'mine',x:-360,recommend:5,shift:[-5,6,-4,0],rooms:[['mine-slime','mine-slime','cave-bat','cave-bat'],['cave-bat','cave-bat','mine-slime','acorn-ram','acorn-ram'],['acorn-ram','acorn-ram','acorn-ram','cave-bat','cave-bat']],levels:[4,5,5],
  boss:{model:'mine-slime',name:'형광 왕슬라임',level:6,hp:900,scale:3.3,minion:'mine-slime',order:['sweep','hop','slam','sweep','leap','hop'],
   hint:'세 번 잇달아 뛰니 계속 움직이세요'},reward:{xp:30,first:350,gold:80}},
 {id:2,name:'폐기된 생체농장',theme:'vine',x:-120,recommend:10,shift:[6,-5,5,0],rooms:[['mushroom-scout','mushroom-scout','vine-beast','vine-beast'],['shell-turtle','shell-turtle','mushroom-scout','mushroom-scout','vine-beast'],['vine-beast','vine-beast','vine-beast','shell-turtle','shell-turtle']],levels:[9,10,10],
  boss:{model:'vine-alpha',name:'케이블짐승 대왕',level:11,hp:1300,scale:1.8,minion:'mushroom-scout',order:['sweep','vines','slam','sweep','leap','vines'],
   hint:'덩굴을 세 갈래로 뻗으니 사이로 피하세요'},reward:{xp:50,first:980,gold:180}},
 {id:3,name:'보안 기지',theme:'fortress',x:120,recommend:14,shift:[-6,5,-5,0],rooms:[['tunnel-archer','tunnel-archer','stone-guard','stone-guard'],['stone-guard','stone-guard','crystal-crab','tunnel-archer','tunnel-archer'],['stone-guard','stone-guard','stone-guard','crystal-crab','crystal-crab']],levels:[13,14,14],
  boss:{model:'stone-captain',name:'경비대장 로봇',level:15,hp:1800,scale:1.7,minion:'tunnel-archer',order:['sweep','rush','slam','sweep','leap','rush'],
   hint:'길게 돌진하니 옆으로 피하세요'},reward:{xp:60,first:1650,gold:320}},
 {id:4,name:'얼어붙은 서버',theme:'ice',x:360,recommend:19,shift:[5,-6,6,0],rooms:[['icicle-penguin','icicle-penguin','ember-lizard','ember-lizard'],['basalt-beetle','basalt-beetle','icicle-penguin','icicle-penguin','ember-lizard'],['frost-cub','frost-cub','basalt-beetle','basalt-beetle','icicle-penguin']],levels:[18,19,19],
  boss:{model:'frost-cub',name:'냉각곰 왕',level:20,hp:2400,scale:2.6,minion:'icicle-penguin',order:['sweep','ring','slam','sweep','leap','ring'],
   hint:'얼음 고리를 세우니 그때는 바로 곁에 붙으세요'},reward:{xp:80,first:2200,gold:500}},
 {id:5,name:'과열 핵융합로',theme:'lava',x:-240,recommend:24,shift:[-5,6,-6,5,0],rooms:[['fire-mine-slime','fire-mine-slime','fire-cave-bat','fire-cave-bat'],['fire-vine-beast','fire-vine-beast','fire-mine-slime','fire-mine-slime','fire-cave-bat'],['fire-tunnel-archer','fire-tunnel-archer','fire-vine-beast','fire-vine-beast','fire-mine-slime'],['fire-stone-guard','fire-stone-guard','fire-tunnel-archer','fire-tunnel-archer']],levels:[23,24,24,24],
  boss:{model:'ember-lizard',name:'과열도마뱀 대왕',level:25,hp:2700,scale:3,minion:'fire-mine-slime',order:['sweep','flames','slam','sweep','leap','flames'],
   hint:'불을 좌우로 번갈아 뿜으니 반대쪽으로 피하세요'},reward:{xp:130,first:3000,gold:1600}},
 // 두 번째 방에는 중간 우두머리가 있다. 공통 공격만 쓴다.
 {id:6,name:'침수된 연구소',theme:'temple',x:240,recommend:29,shift:[6,-5,5,0],rooms:[['conch-crab','conch-crab','jellyfish','jellyfish'],['jellyfish','jellyfish'],['spike-puffer','spike-puffer','sand-scorpion','sand-scorpion']],levels:[28,28,29],
  mid:{room:1,model:'sand-scorpion',name:'용접전갈 대장',level:29,hp:1200,scale:1.55,order:['sweep','slam','sweep','leap']},
  boss:{model:'king-octopus',name:'메가 문어',level:30,hp:3200,scale:2.3,minion:'jellyfish',order:['sweep','arms','slam','sweep','leap','arms'],
   hint:'다리를 여러 방향으로 뻗으니 그 사이로 피하세요'},reward:{xp:180,first:3800,gold:2400}},
 // 마지막 던전. 구역이 없고 입구는 가장 높은 건물 앞(tower.js)이다. 우두머리 제로는 앞의 우두머리들이 쓰던 공격을 모두 쓴다.
 // look: 'zero'이면 화면이 model 대신 주인공 모습으로 그린다(model-view.js). model은 크기와 규칙에만 쓴다.
 {id:7,name:'꼭대기 기억 연구실',theme:'lab',x:0,recommend:30,shift:[5,0],rooms:[['fire-stone-guard','fire-stone-guard','fire-tunnel-archer','fire-tunnel-archer','sand-scorpion']],levels:[29],
  boss:{model:'stone-captain',look:'zero',name:'제로',level:30,hp:4200,scale:1,minion:'fire-cave-bat',order:['sweep','rush','slam','hop','sweep','vines','leap','ring','sweep','flames','arms'],
   hint:'지금까지 본 공격을 모두 쓰니 바닥을 잘 보세요'},reward:{xp:250,first:4000,gold:4000}},
 // 라이트 시티의 홀로 투기장. 몬스터와 우두머리의 세기는 들어온 사람의 레벨에 맞춘다(solo-game.js의 startRun).
 {id:8,name:'홀로 투기장',theme:'holo',x:480,recommend:1,shift:[0,0,0],rooms:[['mine-slime','cave-bat','acorn-ram','cave-bat'],['tunnel-archer','tunnel-archer','stone-guard','crystal-crab']],levels:[1,1],
  boss:{model:'stone-captain',name:'홀로 챔피언',level:1,hp:900,scale:1.9,minion:'cave-bat',order:['sweep','ring','slam','hop','sweep','vines','rush'],
   hint:'고리를 세울 때는 바로 곁에 붙으세요'},reward:{xp:40,first:0,gold:60}},
 // 9~13: 코리아 아일랜드. 10, 11, 12의 우두머리가 수호 구슬을 하나씩 가지고 있고, 셋을 모으면 13이 열린다.
 {id:9,name:'잠긴 용궁',theme:'sunken',x:600,recommend:31,shift:[-5,6,-5,0],rooms:[['net-crab','net-crab','lantern-jelly','lantern-jelly'],['iron-turtle','iron-turtle','net-crab','net-crab','lantern-jelly'],['tide-puffer','tide-puffer','iron-turtle','lantern-jelly','lantern-jelly']],levels:[30,30,31],
  boss:{model:'iron-turtle',name:'용궁 거북장군',level:32,hp:4200,scale:2.9,minion:'lantern-jelly',order:['sweep','flames','slam','arms','leap','flames'],
   hint:'물대포를 좌우로 뿜으니 반대쪽으로 피하세요'},reward:{xp:260,first:4200,gold:2800}},
 {id:10,name:'도깨비 굴',theme:'grove',x:720,recommend:33,shift:[6,-5,6,0],rooms:[['ghost-flame','ghost-flame','dokkaebi','dokkaebi'],['bamboo-boar','bamboo-boar','ghost-flame','ghost-flame','mask-dancer'],['mask-dancer','mask-dancer','dokkaebi','dokkaebi','bamboo-boar']],levels:[32,33,33],
  boss:{model:'dokkaebi',name:'도깨비 대장',level:34,hp:4700,scale:2.1,minion:'ghost-flame',order:['sweep','hop','slam','rain','sweep','hop'],
   hint:'요술 방망이를 하늘에서 떨어뜨리니 계속 움직이세요'},reward:{xp:290,first:4600,gold:3100}},
 {id:11,name:'백호의 얼음굴',theme:'den',x:840,recommend:36,shift:[-6,5,-6,0],rooms:[['moon-hare','moon-hare','snow-ram','snow-ram'],['stone-elder','stone-elder','moon-hare','moon-hare','snow-ram'],['tiger-cub','tiger-cub','stone-elder','snow-ram','snow-ram']],levels:[35,36,36],
  boss:{model:'guard-tiger',look:'whitetiger',name:'백호',level:37,hp:5300,scale:1.5,minion:'tiger-cub',order:['sweep','rush','ring','sweep','leap','rush','vines'],
   hint:'달려든 뒤에 오래 쉬니 그때 때리세요'},reward:{xp:320,first:5000,gold:3400}},
 {id:12,name:'무너진 근정전',theme:'palace',x:960,recommend:39,shift:[5,-6,5,0],rooms:[['palace-guard','palace-guard','palace-archer','palace-archer'],['egg-ghost','egg-ghost','palace-guard','palace-archer','palace-archer'],['fire-haetae','fire-haetae','palace-guard','palace-guard','egg-ghost']],levels:[38,39,39],
  boss:{model:'palace-guard',name:'그림자 대장군',level:40,hp:6000,scale:2,minion:'palace-archer',order:['sweep','rush','slam','vines','sweep','rain','ring'],
   hint:'하늘에서 창이 떨어지면 붉은 자국 사이로 피하세요'},reward:{xp:350,first:5400,gold:3800}},
 // 두 번째 방의 중간 우두머리가 빼앗긴 수호 호랑이 범이다. 쓰러지면 기억을 되찾는다(shared/story.js의 memory 장면).
 {id:13,name:'기억 회사 본사',theme:'lab',x:1080,recommend:41,shift:[5,-5,0],rooms:[['palace-guard','palace-guard','palace-archer','palace-archer','fire-haetae'],['egg-ghost','egg-ghost']],levels:[40,40],
  mid:{room:1,model:'guard-tiger',look:'beom',name:'기억을 잃은 범',level:41,hp:4200,scale:1.8,order:['sweep','rush','leap','sweep','ring','flames']},
  boss:{model:'chairman',look:'chairman',name:'회장',level:42,hp:7600,scale:1.15,minion:'egg-ghost',order:['sweep','rain','rush','slam','hop','flames','ring','rain','arms','vines'],
   hint:'범과 함께 싸우니 체력이 떨어지면 잠깐 물러나세요'},reward:{xp:420,first:7000,gold:7000}},
];
// 던전 몬스터는 필드와 같은 종이라도 방 레벨에 맞춘다. 같은 레벨 필드 몬스터와 체력·경험치가 비슷하다.
const hpAt=level=>30+6*level+.42*level*level,BODY={fast:.9,normal:1,heavy:1.15};
export function dungeonSpec(model,level){
 const base=monsterSpec(model),t=MONSTER_TYPES[base.type];
 return {...base,level,hp:Math.round(hpAt(level)*BODY[base.type]),xp:xpAt(level),gold:goldFor(level),damage:Math.round(rawDamage(level)*t.power*10)/10,aggro:8,leash:18,respawn:Infinity,upper:false};
}
// 우두머리 공격. 앞의 세 가지는 모두가 함께 쓰고, 그 뒤는 하나씩만 쓰는 고유 공격이다. power는 rawDamage에 곱하는 배수다.
// near: 이 거리까지 다가간 뒤에 쓴다. 없으면 어디서든 쓴다.
export const BOSS_ATTACKS=Object.freeze({
 sweep:{range:4.8,half:Math.PI/3,windup:58,recovery:75,power:1.1,near:3.6},
 slam:{range:6.2,windup:88,recovery:100,power:1.7,near:4},
 leap:{range:3.6,windup:82,recovery:90,power:1.4},
 // 형광 왕슬라임: 세 번 잇달아 뛴다. 뛸 때마다 그 순간 사람이 있는 곳을 겨눈다.
 hop:{range:2.5,windup:48,recovery:110,power:.9,times:3,pause:10},
 // 케이블짐승 대왕: 덩굴이 세 갈래로 솟는다. 갈래 사이와 옆, 등 뒤가 안전하다.
 vines:{len:13,w:1.9,spread:.6,windup:84,recovery:95,power:1.5,near:9},
 // 경비대장 로봇: 벽이나 기둥까지 돌진하고, 끝나면 다른 공격보다 두 배 오래 멈춘다.
 rush:{len:26,w:3,speed:15,windup:78,recovery:190,power:1.5},
 // 냉각곰 왕: 얼음 고리가 솟는다. 곁에 붙거나 아주 멀리 있어야 안전하다.
 ring:{r0:3.8,range:10.5,windup:112,recovery:95,power:1.6,near:10},
 // 과열도마뱀 대왕: 겨눈 사람의 왼쪽 절반과 오른쪽 절반에 번갈아 세 번 뿜는다. 뿜지 않는 쪽으로 건너가면 된다.
 flames:{range:9.5,half:.85,offset:.8,windup:64,recovery:110,power:1.1,times:3,pause:10,near:6},
 // 메가 문어: 다리를 여섯 방향으로 뻗고 다시 겨눠 한 번 더 뻗는다. 다리 사이가 안전하다.
 arms:{len:15,w:2,count:6,windup:80,recovery:110,power:1.3,times:2,pause:14,near:8},
 // 코리아 아일랜드의 우두머리: 겨눈 사람과 그 둘레에 하늘에서 떨어진다. 자국 사이가 안전하다.
 rain:{range:2.2,out:4.6,count:5,windup:86,recovery:80,power:1.4,times:2,pause:12},
});
// 방에 아무도 없어 우두머리가 제자리로 돌아갈 때 되찾는 체력의 비율
export const BOSS_REST=.2;
// b: 던전의 boss 또는 mid. 중간 우두머리는 같은 레벨 몬스터 세 마리만큼의 경험치와 크레딧을 준다.
export function bossSpec(b){
 const s=monsterSpec(b.model),k=b.scale;
 return {...s,name:b.name,level:b.level,hp:b.hp,xp:b.room===undefined?0:xpAt(b.level)*3,gold:b.room===undefined?0:goldFor(b.level)*3,targetHeight:s.targetHeight/s.sizeScale*k,targetWidth:s.targetWidth/s.sizeScale*k,sizeScale:k,speed:2.3,aggro:14,leash:b.room===undefined?26:20,respawn:Infinity,upper:false,fire:false,special:null,range:BOSS_ATTACKS.sweep.range,startRange:3.6};
}
function build(plan){
 const theme=THEMES[plan.theme],last=plan.rooms.length,W=HALF*2,floor=new Int16Array(W*LENGTH).fill(-1),ceil=new Int16Array(W*LENGTH),solid=new Map(),lamps=[],rooms=[],doors=[],doorways=[];
 const cell=(u,w)=>u+HALF+w*W,open=(u0,u1,w0,w1,f,h)=>{for(let w=w0;w<=w1;w++)for(let u=u0;u<=u1;u++){const i=cell(u,w);floor[i]=f;ceil[i]=f+h;}};
 const put=(u,y,w,b)=>solid.set(u+','+y+','+w,b),lamp=(u,y,w,power=1)=>lamps.push({x:plan.x+u+.5,y:y+.5,z:START+w+.5,power});
 const pillar=(u,w,f,h)=>{for(let y=0;y<h;y++)put(u,f+y,w,theme.pillar);};
 let y=FLOOR,w=2,at=plan.shift[0];
 open(at-5,at+5,w,w+10,y,6);rooms.push({kind:'entry',u:at,w0:w,w1:w+10,half:5,floor:y,height:6});lamp(at-5,y+3,w+5);lamp(at+5,y+3,w+5);w+=11;
 for(let i=0;i<=last;i++){
  const next=plan.shift[i],boss=i===last,length=7,cu=Math.round((at+next)/2);
  if(i){doors.push(START+w);doorways.push({x:plan.x+cu+.5,y,z:START+w,width:5,height:5});}
  // 복도는 두 칸 내려간다. 앞뒤 방의 가운데가 달라도 이어지게 두 방 사이에 놓는다.
  for(let k=0;k<length;k++)open(cu-2,cu+2,w+k,w+k,y-(k>=2?1:0)-(k>=5?1:0),5+(k>=5?1:0));
  lamp(cu+2,y+2,w+3,.7);w+=length;y-=2;at=next;
  const half=boss?15:11,depth=boss?30:20,height=boss?12:8;open(at-half,at+half,w,w+depth-1,y,height);
  const room={kind:boss?'boss':'room',u:at,w0:w,w1:w+depth-1,half,floor:y,height};rooms.push(room);
  const rows=boss?[4,14,24]:[4,14];
  for(const k of rows)for(const s of [-1,1]){lamp(at+s*half,y+(boss?5:4),w+k,boss?1.5:1);}
  if(boss)lamp(at,y+height-2,w+15,1.6);
  // 기둥은 벽에서 두 칸 안쪽. 방 가운데는 비워 둔다.
  for(const k of boss?[3,26]:[2,17])for(const s of [-1,1]){const u=at+s*(half-3);pillar(u,w+k,y,height);if(plan.theme==='fortress'){pillar(u+1,w+k,y,height);pillar(u,w+k+1,y,height);pillar(u+1,w+k+1,y,height);}}
  // 빈 캡슐: 가운데가 빈 3x3 유리통. 몬스터 자리와 방 가운데를 피해 벽 쪽에만 세운다.
  if(theme.capsules)for(const k of boss?[8,12,16,20]:[6,10,14])for(const s of [-1,1])for(let du=-1;du<=1;du++)for(let dw=-1;dw<=1;dw++)for(let h=0;h<5;h++){
   if(du&&dw&&h&&h<4)continue;put(at+s*(half-2)+du,y+h,w+k+dw,h===0?CITY_BRASS:h===4?CITY_ROOF:du||dw?GLASS:AIR);}
  // 천장 들보
  for(const k of rows)for(let u=at-half;u<=at+half;u++)put(u,y+height-1,w+k,theme.beam);
  // 벽 쪽 잔해: 길을 막지 않게 벽에 붙인다
  for(let k=6;k<depth-4;k+=1)for(const s of [-1,1])if(hash(plan.id*31+k,i,s)<.2){const u=at+s*half;put(u,y,w+k,theme.rubble??(plan.theme==='mine'?(hash(k,s,9)<.3?GOLD_ORE:COBBLE):plan.theme==='vine'?LEAVES:plan.theme==='ice'?ICE:STONE_BRICKS));}
  w+=depth;
 }
 // 벽의 캡슐 칸: 두 칸마다 유리 하나, 네 층마다 네온 띠 하나. 바닥에서 한 칸 위부터 천장 아래까지 층층이 넣는다.
 const rack=(u,yy,ww)=>{const r=rooms.find(r=>r.kind!=='entry'&&Math.abs(u-r.u)===r.half+1&&ww>r.w0&&ww<r.w1);if(!r)return null;const h=yy-r.floor;return h<1||h>=r.height-1?null:h%4===0?CITY_BRASS:(ww-r.w0)%2?CITY_WINDOW:STONE_BRICKS;};
 const wall=(u,yy,ww)=>(theme.capsules&&rack(u,yy,ww))||theme.bands?.[((yy-FLOOR)%7+7)%7]||(plan.theme==='fortress'&&(yy-FLOOR)%5===0?CUT_SANDSTONE:pick(hash(plan.x+u,yy,ww),theme.wall));
 const openAt=(u,ww)=>u>=-HALF&&u<HALF&&ww>=0&&ww<LENGTH?cell(u,ww):-1;
 // 벽에서 두 칸까지는 가장자리 블록을 깐다(과열 핵융합로, 침수된 연구소).
 const edged=(u,ww)=>theme.edge&&rooms.some(r=>r.kind!=='entry'&&ww>=r.w0&&ww<=r.w1&&Math.abs(u-r.u)>=r.half-1)&&hash(plan.x+u,7,ww)<.8;
 const columns=new Map();
 // 한 세로줄의 블록을 아래에서 위로 만든다. 열린 칸이면 바닥·빈 곳·천장, 열린 칸 옆이면 벽, 그 밖은 비운다.
 function column(u,ww){
  const k=u+','+ww;if(columns.has(k))return columns.get(k);let out=null;const i=openAt(u,ww);
  if(i>=0&&floor[i]>=0){const f=floor[i],c=ceil[i],onPath=rooms.some(r=>ww>=r.w0&&ww<=r.w1&&Math.abs(u-r.u)<=1)||!rooms.some(r=>ww>=r.w0&&ww<=r.w1);out={from:f-2,blocks:[]};
   // 옆 칸의 천장이 더 높거나 바닥이 더 낮으면(방과 복도가 만나는 곳) 그 차이도 벽으로 채운다.
   let lo=f,hi=c;for(const [du,dw]of [[1,0],[-1,0],[0,1],[0,-1]]){const j=openAt(u+du,ww+dw);if(j>=0&&floor[j]>=0){lo=Math.min(lo,floor[j]);hi=Math.max(hi,ceil[j]);}}out.from=lo-2;
   for(let yy=lo-2;yy<=hi+1;yy++)out.blocks.push(yy<f?(yy===f-1?edged(u,ww)?theme.edge:pick(hash(plan.x+u,3,ww),onPath?theme.path:theme.floor):STONE):yy<c?solid.get(u+','+yy+','+ww)??AIR:wall(u,yy,ww));
  }else{let lo=999,hi=-1;for(let dw=-2;dw<=2;dw++)for(let du=-2;du<=2;du++){const j=openAt(u+du,ww+dw);if(j>=0&&floor[j]>=0){lo=Math.min(lo,floor[j]);hi=Math.max(hi,ceil[j]);}}
   if(hi>=0){out={from:lo-2,blocks:[]};for(let yy=lo-2;yy<=hi+1;yy++)out.blocks.push(wall(u,yy,ww));}}
  columns.set(k,out);return out;
 }
 const world=r=>({x:plan.x+r.u+.5,y:r.floor,z:START+(r.w0+r.w1)/2+.5});
 // 몬스터 자리: 방 한가운데를 기준으로 좌우 앞뒤에 나눈다.
 const spots=[[-5,6],[5,6],[-5,14],[5,14],[0,10]];
 const mid=plan.mid?{...plan.mid,home:{x:plan.x+rooms[plan.mid.room+1].u+.5,y:rooms[plan.mid.room+1].floor,z:START+rooms[plan.mid.room+1].w0+12.5}}:null;
 const list=plan.rooms.map((models,i)=>{const r=rooms[i+1];return models.map((model,k)=>({model,level:plan.levels[i],x:plan.x+r.u+spots[k][0]+.5,y:r.floor,z:START+r.w0+spots[k][1]+.5}));});
 const bossRoom=rooms.at(-1),entry=rooms[0];
 return Object.freeze({...plan,theme:plan.theme,colors:theme,mid,rooms:rooms.map(r=>({...r,center:world(r),x0:plan.x+r.u-r.half,x1:plan.x+r.u+r.half,z0:START+r.w0,z1:START+r.w1})),monsters:list,doors,doorways,lamps,column:(x,z)=>column(x-plan.x,z-START),
  entry:{x:plan.x+entry.u+.5,y:entry.floor,z:START+entry.w0+3.5,yaw:Math.PI},bossHome:{x:plan.x+bossRoom.u+.5,y:bossRoom.floor,z:START+bossRoom.w0+18.5},exit:{x:plan.x+bossRoom.u+.5,y:bossRoom.floor,z:START+bossRoom.w1-2.5},
  x0:plan.x-HALF,x1:plan.x+HALF-1,z0:START,z1:START+LENGTH-1});
}
export const DUNGEONS=PLANS.map(build);
export const dungeonOf=id=>DUNGEONS[id-1];
export const dungeonNear=(x,z)=>z<DUNGEON_Z?null:DUNGEONS.find(d=>x>=d.x0-4&&x<=d.x1+4)??null;
// 꼭짓점 하나의 밝기(r,g,b). 불빛마다 거리로 약해지고, 어두운 구석에는 바탕 밝기만 남는다.
const REACH=15;
export function lampLight(d,lamps,x,y,z,out){
 const c=d.colors;let sum=0;for(const l of lamps){const r=Math.hypot(l.x-x,l.y-y,l.z-z);if(r<REACH){const k=1-r/REACH;sum+=k*k*l.power;}}
 sum=Math.min(1.25,sum*1.15);for(let i=0;i<3;i++)out[i]=c.ambient[i]+sum*c.lamp[i]*.9;return out;
}
export const lampsNear=(d,x0,x1,z0,z1)=>d.lamps.filter(l=>l.x>x0-REACH&&l.x<x1+REACH&&l.z>z0-REACH&&l.z<z1+REACH);
