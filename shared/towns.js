// towns.js — 구역마다 하나씩 있는 네온 도시의 자리. 가게 세 곳의 위치를 규칙(가까이 있는가)과 화면(주인, 간판)이 같이 쓴다.
// 도시 안의 자리는 (u,v)로 적는다. u는 사냥터 반대쪽이 +, v는 던전 문 쪽이 +이고 가운데가 (0,0)이다.
import { REGIONS,KOREA } from './regions.js';
import { LIGHT,inLight } from './light-city.js';
import { BEOM,inBeom } from './beom-city.js';
const axis=(x,z)=>Math.abs(x)>Math.abs(z)?[Math.sign(x),0]:[0,Math.sign(z)];
export const SHOPS=[
 {kind:'smith',name:'볼트 무기고',keeper:'기술자 볼트',u:0,v:-7,face:[0,1],look:{face:3,color:1}},
 {kind:'store',name:'라임 암시장',keeper:'해커 라임',u:7,v:0,face:[-1,0],look:{face:13,color:4}},
 {kind:'rides',name:'제트 모터스',keeper:'딜러 제트',u:5,v:6.5,face:[-1,0],look:{face:6,color:3}},
];
// 코리아 아일랜드의 가게 주인들. 이름과 차림이 다르다.
const KEEPERS={9:['뱃사공 바우','해녀 순이','딜러 물개'],10:['대장간 쇠돌','방물장수 분이','딜러 깨비'],11:['포수 막둥','약초꾼 달래','딜러 산이'],12:['문지기 돌쇠','궁녀 연이','딜러 무쇠'],13:['장인 무영','보따리 옥분','딜러 번개']},STORES={9:['달빛 대장간','나루 잡화','물길 모터스'],10:['도깨비 대장간','도깨비 만물상','깨비 모터스'],11:['호랑이 대장간','산골 약방','구름 모터스'],12:['궁궐 무기고','궁녀의 보따리','어가 모터스'],13:['범 무기고','종로 만물상','번개 모터스']};
// 구역 여섯 곳, 라이트 시티의 광장(7), 코리아 아일랜드의 구역 넷(9~12), 범 시티의 광장(13)
export const TOWNS=[...REGIONS,LIGHT,...KOREA,BEOM].map(r=>{
 const light=r===LIGHT||r===BEOM,plaza=!r.camp.radius,out=light?[1,0]:plaza?[0,1]:axis(r.camp.x-r.center.x,r.camp.z-r.center.z),side=light?[0,1]:plaza?[1,0]:axis(r.gate.x-r.camp.x,r.gate.z-r.camp.z);
 const at=(u,v)=>({x:r.camp.x+u*out[0]+v*side[0],y:r.camp.y,z:r.camp.z+u*out[1]+v*side[1]});
 const turn=([u,v])=>[u*out[0]+v*side[0],u*out[1]+v*side[1]];
 return {region:r.id,plaza,out,side,at,shops:SHOPS.map((s,i)=>({...s,...(KEEPERS[r.id]?{keeper:KEEPERS[r.id][i],name:STORES[r.id][i],look:{face:(r.id*3+i*5)%20,color:(r.id+i*2)%7}}:{}),facing:turn(s.face),keeperAt:at(s.u-s.face[0],s.v-s.face[1]),front:at(s.u+s.face[0]*1.5,s.v+s.face[1]*1.5)}))};
});
export const SHOP_REACH=3;
const byId=new Map(TOWNS.map(t=>[t.region,t]));
export const townOf=id=>byId.get(id);
export const shopNear=(p,region)=>townOf(inLight(p)?LIGHT.id:inBeom(p)?BEOM.id:region).shops.find(s=>Math.hypot(p.x-s.front.x,p.z-s.front.z)<=SHOP_REACH&&Math.abs(p.y-s.front.y)<3)??null;
