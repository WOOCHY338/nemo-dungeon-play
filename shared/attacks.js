// attacks.js — 바닥에 미리 보여 주는 공격의 모양과 수치. 서버 판정, 화면의 붉은 자국, 시험용 조종이 같은 함수를 쓴다.
// 예고(tele)는 {kind, wind, parts}이고 parts의 모양은 세 가지다. 각도 0은 -Z를 본다.
//   circle {x,y,z,r,r0?}      원. r0이 있으면 가운데가 빈 고리이고 그 안은 안전하다
//   cone   {x,y,z,r,half,yaw} 부채꼴. half는 절반 각도
//   lane   {x,y,z,y1,len,w,yaw} 길. y1은 끝의 높이
export const cm=n=>Math.round(n*100)/100;
export const forward=yaw=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
// 길의 방향으로 나아간 거리와 옆으로 벗어난 거리
export function along(part,p){const f=forward(part.yaw),dx=p.x-part.x,dz=p.z-part.z;return {at:dx*f.x+dz*f.z,side:dz*f.x-dx*f.z};}
// margin: 가장자리에서 이만큼 떨어진 곳까지 안쪽으로 본다.
export function inside(part,p,margin=0){
  if(part.s==='lane'){const {at,side}=along(part,p);return at>=-margin&&at<=part.len+margin&&Math.abs(side)<=part.w/2+margin;}
  const dx=p.x-part.x,dz=p.z-part.z,r=Math.hypot(dx,dz);if(r>part.r+margin||(part.r0&&r<part.r0-margin))return false;
  if(part.s!=='cone'||r<.01)return true;
  const f=forward(part.yaw),off=Math.acos(Math.max(-1,Math.min(1,(dx*f.x+dz*f.z)/r)))-part.half;return off<=0||r<=margin||(off<Math.PI/2&&r*Math.sin(off)<=margin);
}
export const heightAt=(part,p)=>part.s==='lane'?part.y+(part.y1-part.y)*Math.max(0,Math.min(1,along(part,p).at/part.len)):part.y;
// 발 높이가 크게 다르면(절벽 위아래) 맞지 않는다. 제자리에서 뛰는 높이는 1.4m라 뛰어서 피할 수는 없다.
export const REACH_Y=2.4;
export const covers=(tele,p,margin=0)=>tele.parts.some(part=>inside(part,p,margin)&&Math.abs((p.y??part.y)-heightAt(part,p))<REACH_Y);

// 필드 몬스터의 다른 공격. 구역마다 한두 종이고 같은 종이 나오는 던전에서도 쓴다.
// power는 그 몬스터의 공격력에 곱하는 배수, windup·recovery·cooldown은 틱(1/60초), min~max는 쓰기 시작하는 거리(m).
// aggro가 있으면 알아차리는 거리를 바꾼다.
export const SPECIALS=Object.freeze({
  // 1구역: 처음 온 사람이 바닥의 붉은 자국을 배우는 공격이다. 약하고 느리다. 형광 왕슬라임이 같은 방식으로 뛴다.
  'mine-slime':{kind:'leap',power:1,windup:62,recovery:80,cooldown:300,min:2.6,max:6,r:1.4},
  // 2구역: 떨어질 자리에서 벗어나야 한다.
  'mushroom-scout':{kind:'lob',power:1.1,windup:76,recovery:80,cooldown:200,min:2.8,max:8,r:1.8,aggro:7.5},
  // 3구역: 궁수는 늘 멀리서 쏘고, 멧돼지는 길게 달려든 뒤 한동안 멈춘다.
  'tunnel-archer':{kind:'shot',power:1,windup:58,recovery:95,cooldown:0,min:0,max:9,over:3,w:.9,aggro:8},
  'moss-boar':{kind:'charge',power:1.5,windup:52,recovery:110,cooldown:300,min:2.8,max:7.5,over:2,w:1.5,speed:10,aggro:7},
  // 4구역
  'icicle-penguin':{kind:'charge',power:1.3,windup:46,recovery:100,cooldown:260,min:2.6,max:7.5,over:3,w:1.3,speed:12,aggro:7},
  'ember-lizard':{kind:'breath',power:1.4,windup:64,recovery:95,cooldown:240,min:0,max:4,r:5.2,half:Math.PI/7},
  // 5구역: 앞 구역에서 배운 공격이 조금 빠르고 넓게 다시 나온다.
  'fire-mine-slime':{kind:'leap',power:1.1,windup:56,recovery:80,cooldown:260,min:2.6,max:6.5,r:1.7},
  'fire-vine-beast':{kind:'charge',power:1.4,windup:50,recovery:105,cooldown:280,min:2.8,max:7.5,over:2,w:1.5,speed:11,aggro:7},
  'fire-tunnel-archer':{kind:'shot',power:1,windup:54,recovery:95,cooldown:0,min:0,max:9,over:3,w:.9,aggro:8},
  // 6구역: 전기해파리에게서는 물러나고, 기뢰복어의 가시는 사이로 피하고(메가 문어의 다리와 같은 모양이다), 용접전갈의 꼬리는 옆으로 피한다.
  'jellyfish':{kind:'shock',power:1.3,windup:66,recovery:95,cooldown:220,min:0,max:3.2,r:3.4},
  'spike-puffer':{kind:'spines',power:1.2,windup:64,recovery:95,cooldown:230,min:0,max:6,len:7,w:.9,count:6,aggro:7},
 'sand-scorpion':{kind:'sting',power:1.5,windup:52,recovery:110,cooldown:210,min:0,max:4.6,len:5.8,w:1.2},
  // 코리아 아일랜드: 구역마다 두세 종이 배운 공격을 섞어 쓴다.
  'lantern-jelly':{kind:'shock',power:1.3,windup:62,recovery:95,cooldown:210,min:0,max:3.4,r:3.6},
  'iron-turtle':{kind:'breath',power:1.4,windup:64,recovery:100,cooldown:230,min:0,max:4.4,r:5.6,half:Math.PI/7},
  'tide-puffer':{kind:'spines',power:1.2,windup:62,recovery:95,cooldown:220,min:0,max:6,len:7,w:.9,count:8,aggro:7},
  'dokkaebi':{kind:'leap',power:1.4,windup:56,recovery:95,cooldown:250,min:2.6,max:7,r:2},
  'bamboo-boar':{kind:'charge',power:1.5,windup:48,recovery:110,cooldown:270,min:2.8,max:8.5,over:3,w:1.6,speed:12,aggro:7.5},
  'mask-dancer':{kind:'lob',power:1.2,windup:68,recovery:80,cooldown:170,min:2.6,max:9,r:2.1,aggro:8},
  'moon-hare':{kind:'leap',power:1.2,windup:46,recovery:70,cooldown:190,min:2.4,max:7.5,r:1.7},
  'stone-elder':{kind:'shock',power:1.6,windup:74,recovery:110,cooldown:230,min:0,max:3.6,r:4.2},
  'tiger-cub':{kind:'charge',power:1.3,windup:42,recovery:95,cooldown:230,min:2.6,max:8,over:3,w:1.4,speed:13,aggro:8},
  'palace-archer':{kind:'shot',power:1.1,windup:50,recovery:85,cooldown:0,min:0,max:10,over:3,w:.9,aggro:9},
  'palace-guard':{kind:'sting',power:1.5,windup:50,recovery:105,cooldown:200,min:0,max:5,len:6.4,w:1.3},
  'fire-haetae':{kind:'breath',power:1.5,windup:60,recovery:100,cooldown:220,min:0,max:5,r:6.2,half:Math.PI/6},
});
