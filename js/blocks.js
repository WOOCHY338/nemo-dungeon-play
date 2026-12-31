// blocks.js — 블록 종류 정의(이름·면별 텍스처·불투명/투명/액체/충돌 여부)
// 텍스처는 모두 textures.js에서 캔버스로 직접 그리는 독자 픽셀아트. 원작 에셋 미사용.

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const COBBLE = 4;
export const SAND = 5;
export const SANDSTONE = 6;
export const LOG = 7;
export const LEAVES = 8;
export const PLANKS = 9;
export const GLASS = 10;
export const BRICK = 11;
export const SNOW = 12;
export const GRAVEL = 13;
export const WATER = 14;
export const BEDROCK = 15;
export const DIAMOND = 16;
export const GOLD = 17;
// M5 제작 결과 블록(풀큐브)
export const CRAFTING_TABLE = 18;
export const STONE_BRICKS = 19;
export const CUT_SANDSTONE = 20;
export const FURNACE = 21;
// Phase 1b 신규(바이옴·광물) — 모두 풀큐브(메셔 변경 불필요). 서버 MAX_BLOCK_ID도 함께 상향(rooms.js).
export const SNOW_GRASS = 22;
export const SPRUCE_LOG = 23;
export const SPRUCE_LEAVES = 24;
export const ICE = 25;
export const COAL_ORE = 26;
export const IRON_ORE = 27;
export const GOLD_ORE = 28;
export const REDSTONE_ORE = 29;
export const DIAMOND_ORE = 30;
// 과거 저장 데이터와 물 렌더링 호환용. 물은 지형에만 남기고 설치·확산하지 않는다.
export const FLOW_MIN = 31;
export const FLOW_MAX = 37;
export const FALLING_WATER = 38;
// 이 게임에만 있는 블록: 핵융합 지대과 과열 핵융합로, 가라앉은 해안과 침수된 연구소에 쓴다. 네모네모월드의 blocks.js에는 없다.
export const BASALT = 39;
export const MAGMA = 40;
export const SEA_BRICKS = 41;
export const CORAL = 42;
// 구역 바깥의 네온 도시(city.js)에만 쓰는 블록
export const CITY_WINDOW = 43;
export const CITY_ROOF = 44;
export const CITY_BRASS = 45;
export const CITY_GEAR = 46;
export const CITY_GREEN = 47;
export const CITY_PURPLE = 48;
// 막기만 하고 보이지 않는 칸. 움직이는 문(승강기, 개찰구)의 그림은 train.js가 그린다.
export const DOORWAY = 49;
// 건물이 서 있는 칸. 막기만 하고 보이지 않는다. 겉모습은 buildings.js가 그린다.
export const BUILDING = 50;

// block(이름, top타일, side타일, bottom타일, 추가속성)
function block(name, top, side, bottom, extra = {}) {
  return { name, top, side, bottom, opaque: true, ...extra };
}
// 모든 면이 같은 타일
const uni = (name, tile, extra) => block(name, tile, tile, tile, extra);

export const BLOCKS = {
  [GRASS]: block('잔디', 'grass_top', 'grass_side', 'dirt'),
  [DIRT]: uni('흙', 'dirt'),
  [STONE]: uni('돌', 'stone'),
  [COBBLE]: uni('조약돌', 'cobblestone'),
  [SAND]: uni('모래', 'sand'),
  [SANDSTONE]: block('사암', 'sandstone_top', 'sandstone_side', 'sandstone_top'),
  [LOG]: block('나무 줄기', 'log_top', 'log_side', 'log_top'),
  [LEAVES]: uni('나뭇잎', 'leaves'),
  [PLANKS]: uni('나무 판자', 'planks'),
  [GLASS]: uni('유리', 'glass', { opaque: false, transparent: true }),
  [BRICK]: uni('벽돌', 'brick'),
  [SNOW]: uni('눈', 'snow'),
  [GRAVEL]: uni('자갈', 'gravel'),
  [WATER]: uni('물', 'water', { opaque: false, transparent: true, liquid: true, solid: false }),
  [BEDROCK]: uni('기반암', 'bedrock'),
  [DIAMOND]: uni('다이아몬드', 'diamond'),
  [GOLD]: uni('금 블록', 'gold'),
  [CRAFTING_TABLE]: block('제작대', 'table_top', 'table_side', 'planks'),
  [STONE_BRICKS]: uni('석재벽돌', 'stonebricks'),
  [CUT_SANDSTONE]: uni('다듬은 사암', 'cut_sandstone'),
  [FURNACE]: block('화로', 'cobblestone', 'furnace', 'cobblestone'),
  [SNOW_GRASS]: block('눈 잔디', 'snow', 'grass_side_snow', 'dirt'),
  [SPRUCE_LOG]: block('가문비 줄기', 'spruce_log_top', 'spruce_log_side', 'spruce_log_top'),
  [SPRUCE_LEAVES]: uni('가문비 잎', 'leaves_spruce'),
  [ICE]: uni('얼음', 'ice'),
  [COAL_ORE]: uni('석탄 광석', 'coal_ore'),
  [IRON_ORE]: uni('철 광석', 'iron_ore'),
  [GOLD_ORE]: uni('금 광석', 'gold_ore'),
  [REDSTONE_ORE]: uni('레드스톤 광석', 'redstone_ore'),
  [DIAMOND_ORE]: uni('다이아 광석', 'diamond_ore'),
  [BASALT]: uni('검은 돌', 'basalt'),
  [MAGMA]: uni('용암 돌', 'magma'),
  [SEA_BRICKS]: uni('바다 벽돌', 'sea_bricks'),
  [CORAL]: uni('산호', 'coral'),
  [CITY_WINDOW]: block('불 켜진 창', 'cut_sandstone', 'city_window', 'cut_sandstone'),
  [CITY_ROOF]: uni('태양광판', 'city_roof'),
  [CITY_BRASS]: uni('네온 띠', 'city_brass'),
  [CITY_GEAR]: block('환풍기', 'stonebricks', 'city_gear', 'stonebricks'),
  [CITY_GREEN]: block('하늘색 전광판', 'city_brass', 'city_green', 'city_brass'),
  [CITY_PURPLE]: block('분홍 전광판', 'city_brass', 'city_purple', 'city_brass'),
  [DOORWAY]: uni('자동문', 'glass', { opaque: false }),
  [BUILDING]: uni('건물', 'glass', { opaque: false }),
};
for (let id = FLOW_MIN; id <= FALLING_WATER; id++) {
  BLOCKS[id] = uni('흐르는 물', 'water', { opaque: false, transparent: true, liquid: true, solid: false });
}

export const waterLevel = id => id === WATER || id === FALLING_WATER ? 8 : id >= FLOW_MIN && id <= FLOW_MAX ? id - FLOW_MIN + 1 : 0;
export const waterHeight = id => id === WATER || id === FALLING_WATER ? 1 : waterLevel(id) / 8;

export function isOpaque(id) { const b = BLOCKS[id]; return !!(b && b.opaque); }
export function isTransparent(id) { const b = BLOCKS[id]; return !!(b && b.transparent); }
export function isLiquid(id) { const b = BLOCKS[id]; return !!(b && b.liquid); }
// 충돌(서 있을 수 있는) 블록인가 — 물은 통과, 공기는 통과.
export function isSolid(id) {
  if (id === AIR) return false;
  const b = BLOCKS[id];
  if (!b) return false;
  return b.solid !== false && !b.liquid;
}
// 레이캐스트로 부술 수 있는 대상(공기·액체 제외).
export function isPickable(id) {
  return id !== AIR && !isLiquid(id);
}
export function blockName(id) { const b = BLOCKS[id]; return b ? b.name : '?'; }

// 아틀라스 행 순서를 정의하는 타일 목록(textures.js가 이 순서대로 그린다).
export const TILES = [
  'grass_top', 'grass_side', 'dirt', 'stone', 'cobblestone', 'sand',
  'sandstone_top', 'sandstone_side', 'log_top', 'log_side', 'leaves',
  'planks', 'glass', 'brick', 'snow', 'gravel', 'water', 'bedrock',
  'diamond', 'gold',
  'table_top', 'table_side', 'stonebricks', 'cut_sandstone', 'furnace',
  // Phase 1b 신규 타일
  'grass_side_snow', 'spruce_log_top', 'spruce_log_side', 'leaves_spruce', 'ice',
  'coal_ore', 'iron_ore', 'gold_ore', 'redstone_ore', 'diamond_ore',
  // 네모네모던전 전용 타일
  'basalt', 'magma', 'sea_bricks', 'coral',
  'city_window', 'city_roof', 'city_brass', 'city_gear', 'city_green', 'city_purple',
];

// 핫바 기본 9칸
export const HOTBAR_DEFAULT = [GRASS, DIRT, STONE, COBBLE, PLANKS, LOG, LEAVES, SAND, GLASS];

// 인벤토리(E)에 노출할 전체 팔레트. 기반암은 부서지지 않아 스폰을 막는 데 쓰여 빼 두었다(2026-09-25 사용자 결정).
export const PALETTE = [
  GRASS, DIRT, STONE, COBBLE, SAND, SANDSTONE, LOG, LEAVES, PLANKS,
  GLASS, BRICK, SNOW, SNOW_GRASS, ICE, GRAVEL, DIAMOND, GOLD,
  SPRUCE_LOG, SPRUCE_LEAVES, COAL_ORE, IRON_ORE, GOLD_ORE, REDSTONE_ORE, DIAMOND_ORE,
  CRAFTING_TABLE, STONE_BRICKS, CUT_SANDSTONE, FURNACE,
];

// ───── 자원 모드(채집·제작) — 솔로 전용. 크리에이티브/멀티는 이 데이터를 쓰지 않는다. ─────
// 채집: 블록을 부쉈을 때 인벤토리에 들어오는 아이템(블록 id). null = 드롭 없음.
export function dropFor(id) {
  if (id === AIR || id === BEDROCK || isLiquid(id)) return null; // 공기·기반암·물: 채집 불가
  if (id === GRASS || id === SNOW_GRASS) return DIRT; // 잔디/눈잔디 → 흙
  if (id === STONE) return COBBLE;   // 돌 → 조약돌
  if (id === LEAVES || id === SPRUCE_LEAVES) return null; // 잎: 드롭 없음(정리용)
  return id;                         // 그 외(광물·얼음 등): 자기 자신
}

// 제작(M5): 마인크래프트식 3×3 그리드. shape=2D 패턴(0=빈칸; 그리드 어디에 놓든 매칭),
// shapeless=재료 묶음(순서·위치 무관). 가마·연료·도구·비큐브(계단/울타리)·제련은 범위 밖.
export const RECIPES = [
  { shapeless: [LOG], out: [PLANKS, 4] },
  { shape: [[PLANKS, PLANKS], [PLANKS, PLANKS]], out: [CRAFTING_TABLE, 1] },
  { shape: [[SAND, SAND], [SAND, SAND]], out: [SANDSTONE, 1] },
  { shape: [[SANDSTONE, SANDSTONE], [SANDSTONE, SANDSTONE]], out: [CUT_SANDSTONE, 4] },
  { shape: [[COBBLE, COBBLE], [COBBLE, COBBLE]], out: [STONE_BRICKS, 4] },
  { shape: [[COBBLE, COBBLE, COBBLE], [COBBLE, 0, COBBLE], [COBBLE, COBBLE, COBBLE]], out: [FURNACE, 1] },
];
