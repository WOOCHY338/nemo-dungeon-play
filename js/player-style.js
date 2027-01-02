// player-style.js — 사람의 옷 열 벌(색 0~9)과 얼굴 스무 개의 색과 모양 이름. 몸을 짓는 일은 people.js가 한다.
// 기본 화질에 굽는 면 음영. cyber.js와 rides.js의 SHADE와 같은 값이어야 오토바이에 탔을 때도 밝기가 같다. 고화질은 litMaterial이 이 값을 나눠 낸다.
export const OUTFIT_SHADE={hero:true,base:.82,y:.18,z:.06};
const CYAN=0x2ee6ff,PINK=0xff3fa4,LIME=0x8dff4a,GOLD=0xffd23e,RED=0xff4050;
// 옷 색 번호 순서(남색·붉은색·초록색·청록색·보라색·금색·주황색·분홍색·흰색·검은색). 천의 색은 단추 색과 같은 계열이다.
// 몸의 모양과 등 무늬는 tools/people.mjs의 WEAR가 정한다. mech: 1인칭에서 기계 팔, gloves: 장갑, vest: 소매 없는 옷
export const OUTFITS=[
  {id:'patrol', cloth:0x34507e,trim:0x1c2436,legs:0x2a3550,a:CYAN,mech:'R',gloves:1},
  {id:'rider',  cloth:0x8e2a2e,trim:0x3c2420,legs:0x24222a,leather:0x5e3424,shirt:0x1e1c24,a:GOLD,gloves:1},
  {id:'scout',  cloth:0x3f6a48,trim:0x4a3420,legs:0x1e2c24,leather:0x6a4a2c,shirt:0x1f2e28,a:LIME,mech:'L'},
  {id:'hacker', cloth:0x1f6e78,trim:0x9fc4cc,legs:0x20303c,shirt:0x1c2a34,a:0x3dffd2},
  {id:'dj',     cloth:0x5c3c8c,trim:0x2c2140,legs:0x24222e,shirt:0xb8aec8,a:PINK,vest:1},
  {id:'fixer',  cloth:0xb0822c,trim:0x54402a,legs:0x3e3a34,a:GOLD,mech:'RL',shirt:0x34363e,vest:1},
  {id:'courier',cloth:0xa8542a,trim:0x3a2c28,legs:0x262834,leather:0x5a4030,shirt:0x26242c,a:0xfff04a,gloves:1},
  {id:'pop',    cloth:0xb86488,trim:0xe8dce4,legs:0x342e44,shirt:0x2a2634,a:0xff5fc0},
  {id:'pilot',  cloth:0xbcc4ce,trim:0x4a5468,legs:0x3c465c,leather:0x4a4440,shirt:0xe0e4ea,a:CYAN},
  {id:'shadow', cloth:0x1e2029,trim:0x15161d,legs:0x191a22,shirt:0x8c93a2,a:RED,mech:'R'},
];
// skin 살빛, hair 머리색, tip 물들인 머리, cut 머리 모양, beard 수염, mark 얼굴의 빛나는 이음새, eyes 눈동자(0 갈색, 1 파랑, 2 초록, 3 잿빛). 번호 10부터는 여자다.
export const HEADS=[
  {skin:0xc98f68,hair:0x2a1f19,cut:'buzz',beard:1,eyes:3},
  {skin:0xe0ae88,hair:0x4a2c1c,cut:'parted',mark:'temple'},
  {skin:0xe6b894,hair:0x9a7440,cut:'spiky',eyes:1},
  {skin:0xb87c54,hair:0x1c1e26,tip:0xb02038,cut:'hawk0',eyes:2,mark:'jaw'},
  {skin:0xdda680,hair:0x7a3a22,cut:'slick'},
  {skin:0xe2b492,hair:0x8c8c88,cut:'parted',beard:1,eyes:3,mark:'scar'},
  {skin:0x74482e,hair:0x17120f,cut:'buzz'},
  {skin:0xd8a47c,hair:0x232836,cut:'wavy',eyes:2,mark:'cheek'},
  {skin:0xcf9a74,hair:0x7e5a30,cut:'rough',beard:1,eyes:1},
  {skin:0x9c6644,hair:0x2e1c18,cut:'tie',mark:'line'},
  {skin:0xe2b18e,hair:0x35211a,cut:'long',mark:'cheek'},
  {skin:0xe8bc9a,hair:0x8e6a34,cut:'updo',eyes:1},
  {skin:0xdba984,hair:0x1e2029,cut:'buns',eyes:3,mark:'line'},
  {skin:0xd9a07a,hair:0x7c3220,cut:'loose',eyes:2},
  {skin:0x8a5638,hair:0x241814,cut:'witch',mark:'temple'},
  {skin:0xeac2a4,hair:0xa49e92,cut:'bob',eyes:1,mark:'scar'},
  {skin:0xd39c78,hair:0x44263c,cut:'side',tip:0x1f7f8c},
  {skin:0xe4b490,hair:0x24222e,cut:'bob',eyes:2,mark:'cheek'},
  {skin:0xc08862,hair:0x8a5226,tip:0x2a1c18,cut:'hawk1',eyes:3,mark:'jaw'},
  {skin:0xb47c58,hair:0x4c2c1c,cut:'long',eyes:3},
];
