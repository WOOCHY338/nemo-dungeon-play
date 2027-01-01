// attack-effects.js — 예고한 공격이 나가는 순간의 조각, 솟는 기둥, 소리, 흔들림. 판정은 서버가 이미 끝냈다.
import { forward } from '../shared/attacks.js';
const FIRE=[0xffb02e,0xff6a1a,0xffe07a],SHOCK=[0xfff27a,0x8ff0ff,0xffffff],SEA=[0xe58aa8,0xc45c8a,0x7fd8c8];
const DUST=[0xb9b09d,0x978d7c,0xd6cfc0],STONE=[0x8a8478,0x6a655c],ICE=[0xd8f0ff,0x8cc8f2,0x63a9e0];
// 모양 안의 점들. 고리와 부채꼴은 바깥으로 갈수록 많이 놓는다.
export function scatter(part,step){
  const out=[];
  if(part.s==='lane'){const f=forward(part.yaw);for(let d=step*.7;d<part.len;d+=step)for(const s of part.w>1.6?[-.25,.25]:[0])out.push({x:part.x+f.x*d-f.z*s*part.w,y:part.y+(part.y1-part.y)*d/part.len,z:part.z+f.z*d+f.x*s*part.w,d});return out;}
  for(let r=(part.r0??0)+step*.6;r<part.r;r+=step){const half=part.s==='cone'?part.half:Math.PI,n=Math.max(1,Math.round(r*half*2/step));for(let i=0;i<n;i++){const f=forward((part.yaw??0)-half+(i+.5)*half*2/n);out.push({x:part.x+f.x*r,y:part.y,z:part.z+f.z*r,d:r});}}
  return out;
}
export function landing({effects,audio,player},m,tele){
  if(!tele)return;const part=tele.parts[0],near=Math.hypot(m.x-player.pos.x,m.z-player.pos.z),end=part.s==='lane'?{x:part.x+forward(part.yaw).x*part.len,y:part.y1,z:part.z+forward(part.yaw).z*part.len}:part;
  // 바다의 공격은 물기둥으로 보인다
  if(m.sea){const wet=[0xffffff,0xbfeaff,0x6fd0ff];if(near<60)audio.play(['charge','lob','rain'].includes(tele.kind)?'splash':'zap');effects.shake(near<14?.35:.1);for(const p of tele.parts)for(const s of p.s==='circle'?[p,...[0,1,2,3].map(i=>({x:p.x+Math.cos(i*1.57)*p.r*.55,y:p.y,z:p.z+Math.sin(i*1.57)*p.r*.55}))]:scatter(p,5))effects.burst(s.x,s.y+.2,s.z,{count:6,color:wet,speed:2.4,size:.34,up:5.5,life:.8,kind:'drop'});if(m.base==='mine-puffer')effects.explode(m.x,m.y+.6,m.z,{shell:[0xff3040,0xffc64a,0x191c2c],floor:m.y-2,size:.9,burn:0});return;}
  const heavy=(size=1)=>{audio.play('slam');effects.shake(.35*size);effects.bit('ground',m.x,m.y+.12,m.z,{size:4.6*size,life:.5,color:0xffe2b0});effects.burst(m.x,m.y+.25,m.z,{count:18,color:DUST,speed:6,size:.62,up:1.1,life:.8,alpha:.75});effects.burst(m.x,m.y+.2,m.z,{count:14,color:STONE,speed:4,size:.13,up:5,life:1,kind:'shard',floor:m.y});};
  switch(tele.kind){
    case 'vines':audio.play('vines');effects.shake(.25);for(const p of tele.parts)for(const s of scatter(p,.95))effects.spike(s.x,s.y,s.z,{color:s.d%2>1?0x3f8f3a:0x63b04a,form:'vine',height:2,width:.5,delay:s.d*.012});return;
    case 'rain':audio.play('slam');effects.shake(.35);for(const p of tele.parts){effects.bit('ground',p.x,p.y+.1,p.z,{size:p.r*2,life:.5,color:0xffd28a});for(let i=0;i<5;i++){const a=i*1.26;effects.spike(p.x+Math.cos(a)*p.r*.5,p.y,p.z+Math.sin(a)*p.r*.5,{color:[0xffc64a,0xd8542e,0x2ff0e0][i%3],height:2.6,width:.55,delay:i*.02});}effects.burst(p.x,p.y+.3,p.z,{count:9,color:STONE,speed:4,size:.12,up:4,life:.8,kind:'shard',floor:p.y});}return;
    case 'ring':audio.play('ice');effects.shake(.4);for(const [i,s] of scatter(part,1.75).entries())effects.spike(s.x,s.y,s.z,{color:ICE[i%ICE.length],height:2.1,width:.8,delay:(s.d-part.r0)*.02,life:.9});return;
    case 'arms':audio.play('splash');effects.shake(.35);for(const p of tele.parts)for(const [i,s]of scatter(p,1.7).entries())effects.spike(s.x,s.y,s.z,{color:SEA[i%SEA.length],form:'vine',height:1.7,width:.7,delay:s.d*.012});return;
    case 'flames':audio.play('flame');effects.shake(.2);for(const s of scatter(part,1.35))if(Math.hypot(s.x-player.pos.x,s.z-player.pos.z)>1.2)effects.burst(s.x,s.y+.4,s.z,{count:2,color:FIRE,speed:.7,size:.62,up:1.8,life:.6,kind:'flame',spread:.5});return;
    case 'shock':if(near<16)audio.play('zap');for(const s of scatter(part,.95)){effects.bit('bolt',s.x,s.y+.35+Math.random()*.4,s.z,{size:.75,life:.32,color:SHOCK[Math.random()*3|0]});effects.burst(s.x,s.y+.2,s.z,{count:1,color:SHOCK,speed:1.6,size:.03,up:3,life:.35,kind:'spark'});}return;
    case 'spines':if(near<18)audio.play('arrow');for(const p of tele.parts)for(const s of scatter(p,1.2))effects.burst(s.x,s.y+.8,s.z,{count:1,color:[0xfff3d0,0xe8b25a],speed:.9,size:.16,up:2.4,life:.5,kind:'shard',floor:s.y});return;
    case 'sting':if(near<14)audio.play('thud');effects.burst(end.x,end.y+.4,end.z,{count:10,color:[0xe3c07c,0xfff0c8],speed:3.4,size:.035,kind:'spark'});return;
    case 'sweep':case 'slam':case 'hop':case 'rush':heavy();return;
    case 'leap':if(m.boss){heavy();return;}if(near<14)audio.play('thud');effects.burst(m.x,m.y+.15,m.z,{count:7,color:DUST,speed:2.8,size:.36,up:.7,alpha:.65});return;
    case 'charge':if(near<14)audio.play('thud');effects.burst(m.x,m.y+.2,m.z,{count:8,color:DUST,speed:2.8,size:.4,up:.8,alpha:.65});return;
    case 'shot':if(near<18)audio.play('arrow');effects.burst(end.x,end.y+1.1,end.z,{count:7,color:[0xf3e3bd,0xffffff],speed:3,size:.03,life:.3,kind:'spark'});return;
    case 'lob':if(near<16)audio.play('spore');effects.bit('ground',part.x,part.y+.1,part.z,{size:part.r??2,life:.45,color:0xc98af0});effects.burst(part.x,part.y+.3,part.z,{count:10,color:[0x8a4fb0,0xb57ad6,0x6a3a90],speed:2.4,size:.5,up:1.2,life:.8,alpha:.75});effects.burst(part.x,part.y+.3,part.z,{count:12,color:[0xd9a3f0,0xb06bd6],speed:3,size:.08,up:4,life:.7,kind:'drop'});return;
    case 'breath':/* 눈앞의 조각은 화면을 가리므로 뺀다 */if(near<16)audio.play('flame');for(const s of scatter(part,.95))if(Math.hypot(s.x-player.pos.x,s.z-player.pos.z)>1.2)effects.burst(s.x,s.y+.35,s.z,{count:1,color:FIRE,speed:.6,size:.55,up:1.3,life:.5,kind:'flame',spread:.4});return;
  }
}
