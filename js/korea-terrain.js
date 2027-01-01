// korea-terrain.js — 코리아 아일랜드의 땅 높이와 겉면. worldgen.js의 columnInfo가 바다 한가운데 서쪽에서 이 파일을 부른다.
// 세로로 긴 반도 모양이다. 동쪽에 산줄기가 남북으로 뻗고 서쪽은 들판이며, 북동쪽에 흰 바위산인 백호산이 솟는다.
import { GRASS,DIRT,STONE,SAND,GRAVEL,SNOW } from './blocks.js';
import { KOREA,KOREA_ISLAND } from '../shared/regions.js';
import { BEOM,beomGap } from '../shared/beom-city.js';
const SEA=62,clamp=v=>v<0?0:v>1?1:v,smooth=t=>(t=clamp(t),t*t*(3-2*t));
// 가운데에서 바닷가까지의 거리. 15도마다 하나이고 0은 동쪽, 6은 남쪽이다.
const SHAPE=[238,232,262,284,296,300,306,300,288,274,262,252,250,246,256,276,298,306,312,318,316,300,272,246];
const edge=a=>{const k=((a/(Math.PI*2)*24)%24+24)%24,i=Math.floor(k),f=k-i,e=f*f*(3-2*f);return SHAPE[i]*(1-e)+SHAPE[(i+1)%24]*e;};
// 산: [가운데에서 옆, 앞뒤, 높이, 반지름]
const PEAKS=[[150,-226,58,84],[188,-128,26,56],[178,-52,20,48],[186,26,17,42],[-16,-276,18,44],[-150,214,18,48],[-172,-226,14,44],[104,232,15,40]];
// 마을과 문 둘레는 정한 높이로 고른다
const PADS=KOREA.map(r=>({x:(r.camp.x+r.gate.x)/2,z:(r.camp.z+r.gate.z)/2,y:r.camp.y-1}));
export const KOREA_X=KOREA_ISLAND.x/2;
export function koreaLand(gen,x,z){
  const dx=x-KOREA_ISLAND.x,dz=z-KOREA_ISLAND.z,dist=Math.hypot(dx,dz),a=Math.atan2(dz,dx),hills=gen.nHills.fbm2D(x*.01+40,z*.01-17,4);
  const d=dist/(edge(a)*(1+.05*gen.nCoast.fbm2D(Math.cos(a)*2.4+9,Math.sin(a)*2.4-5,3)+.025*gen.nCoast.noise2D(x*.022,z*.022)));
  if(d>=1)return {h:SEA-2-Math.min(18,(d-1)*70)+hills*1.5,d,dist,peak:0};
  let peak=0;for(const [px,pz,h,r]of PEAKS){const q=Math.hypot(dx-px,dz-pz)/r;if(q<1.3){const ridge=gen.nMountain.fbm2D(x*.03+5,z*.03,3),k=Math.max(0,1-q*(1+.16*ridge));peak+=h*k**1.45;}}
  let h=SEA+5+hills*3.4+3*smooth((.85-d)/.5)+peak;h=SEA-2+smooth((1-d)/.1)*(h-(SEA-2));
  for(const p of PADS){const q=Math.hypot(x-p.x,z-p.z);if(q<58){const k=smooth((58-q)/34);h=h*(1-k)+p.y*k;}}
  const gap=beomGap(x,z);if(gap<46){const k=smooth((46-gap)/40);h=h*(1-k)+BEOM.floor*k;}
  return {h,d,dist,peak};
}
export function koreaColumn(gen,x,z){
  const {h:raw,d,peak}=koreaLand(gen,x,z),h=Math.round(Math.min(120,Math.max(10,raw))),wet=h<SEA,humid=gen.nHumid.fbm2D(x*.003,z*.003,3);
  let biome=d>=.95&&h<SEA-2?5:peak>11?4:humid>-.02?1:0,surface=GRASS,filler=DIRT;
  if(biome===5||wet)surface=filler=h<SEA-8?GRAVEL:SAND;else if(biome===4){surface=h>=101?SNOW:h>=90?STONE:GRASS;filler=h>=90?STONE:DIRT;}else if(h<=SEA+1&&d>.8)surface=filler=SAND;
  return {h,biome,surface,filler,fillerDepth:3,temp:0,humid,mtn:0,waterTop:SEA};
}
