// 광장 규칙은 클라이언트와 Node 24 서버가 함께 사용한다.
// 보호 구역 = 스폰 광장 + 동쪽 출입구 밖 연못(2026-09-27 낚시). 서버 rooms.js·water.js도 isPlazaProtected로 막는다.
import { AIR, STONE, DIRT, SAND, GRASS, WATER, LOG, STONE_BRICKS, CUT_SANDSTONE, LEAVES, PLANKS, GOLD, DIAMOND } from './blocks.js';
import { townBlock } from './town-blocks.js';

export const PLAZA = Object.freeze({ x: 0, z: 0, radius: 12, floor: 66 });

// 연못 구역(양 끝 포함). 바닥 높이는 광장과 같다. 물은 (cx,cz) 중심 타원(반지름 rx·rz), 깊이 depth칸.
// 부두는 광장 출입구에서 물 안쪽으로 들어가는 판자 길(폭 2), 끝에 기둥 둘.
// 2026-09-28 물 면적 2배(반지름 5.5×4.8 → 7.8×6.8, 약 80칸 → 약 160칸). 구역도 x 13~30·z -8~8에서 넓혔다.
// sign: 출입구 옆 '낚시터' 푯말. 기둥(통나무) 둘 위에 판자 판(서쪽·동쪽 면에 글자, pond-sign.js).
export const POND = Object.freeze({
  x0: 13, x1: 34, z0: -10, z1: 10, floor: 66,
  cx: 24, cz: 0, rx: 7.8, rz: 6.8, depth: 3, rim: 1.5,
  dock: { x0: 13, x1: 22, z0: -1, z1: 0 },
  bushes: [[14, -9], [33, -9], [14, 9], [33, 9]],
  sign: { x: 14, z0: 3, z1: 5 },
});

export function inPond(x, z) {
  return x >= POND.x0 && x <= POND.x1 && z >= POND.z0 && z <= POND.z1;
}

export function isPlazaProtected(x, y, z) {
  return (Math.abs(x - PLAZA.x) <= PLAZA.radius && Math.abs(z - PLAZA.z) <= PLAZA.radius) || inPond(x, z);
}

// 보호 구역(광장 사각형·연못 사각형)까지의 체비쇼프 거리. 안이면 0 이하. 둘레 계단 지형(worldgen plazaSteps)에 쓴다.
export function protectedDistance(x, z) {
  const plaza = Math.max(Math.abs(x - PLAZA.x), Math.abs(z - PLAZA.z)) - PLAZA.radius;
  const pond = Math.max(POND.x0 - x, x - POND.x1, POND.z0 - z, z - POND.z1, 0);
  return Math.min(plaza, pond);
}

// 중앙 9×9는 평평한 스폰 공간. 장식은 가장자리에만 배치한다.
export function plazaBlock(x, y, z) {
  const ax = Math.abs(x), az = Math.abs(z), edge = Math.max(ax, az);
  const h = y - PLAZA.floor;
  if (h < 0) return STONE_BRICKS;
  if (h === 0) {
    if (edge === 12 || edge === 5) return STONE_BRICKS;
    if (ax + az <= 2) return ax === 0 || az === 0 ? DIAMOND : GOLD;
    return (ax <= 1 || az <= 1 || (x + z) % 2 === 0) ? CUT_SANDSTONE : STONE_BRICKS;
  }
  const town = townBlock(z, x, h, 1); if (town !== undefined) return town; // 서쪽 무기고, 남쪽 암시장, 북쪽 도시 문
  // 사냥터 쪽 두 모서리의 화단: 테두리·잔디·낮은 생울타리.
  if (ax >= 8 && ax <= 10 && az >= 8 && az <= 10 && z < 0) {
    if (h === 1) return ax === 9 && az === 9 ? GRASS : CUT_SANDSTONE;
    if (h === 2 && ax === 9 && az === 9) return LEAVES;
  }
  // 네 방향 벤치와 낮은 가장자리. 중앙 출입구는 폭 5칸으로 비운다.
  if (((z === -9 && ax >= 4 && ax <= 6) || (x === 9 && az >= 4 && az <= 6)) && h === 1) return PLANKS;
  if (((z === -10 && ax >= 4 && ax <= 6) || (x === 10 && az >= 4 && az <= 6)) && h <= 2) return PLANKS;
  if (edge === 12 && ax > 2 && az > 2 && h === 1) return CUT_SANDSTONE;
  return AIR;
}

// 연못 물 타원 안쪽 정도(1 이하 = 물).
export function pondShape(x, z) {
  return ((x - POND.cx) / POND.rx) ** 2 + ((z - POND.cz) / POND.rz) ** 2;
}

// 연못 구역 한 칸. 물은 모두 원천 물이고 둘레가 평평하게 막혀 있어 흘러 나가지 않는다.
export function pondBlock(x, y, z) {
  const h = y - POND.floor, e = pondShape(x, z), D = POND.dock;
  const dock = x >= D.x0 && x <= D.x1 && z >= D.z0 && z <= D.z1;
  if (dock && h === 0) return PLANKS;
  if (e <= 1) {
    if (h > 0) return AIR;
    if (dock && x === D.x1 && h >= -POND.depth) return LOG; // 부두 끝 기둥(물속)
    if (h > -POND.depth) return WATER;
    if (h >= -POND.depth - 1) return SAND;
    return STONE;
  }
  if (h > 0) {
    if (h === 1 && POND.bushes.some(([bx, bz]) => bx === x && bz === z)) return LEAVES;
    const S = POND.sign;
    if (x === S.x && z >= S.z0 && z <= S.z1) {
      if (h === 1 && (z === S.z0 || z === S.z1)) return LOG; // 기둥
      if (h === 2) return PLANKS; // 글자 판
    }
    return AIR;
  }
  const shore = e <= POND.rim;
  if (h === 0) return shore ? SAND : GRASS;
  if (h >= -3) return shore ? SAND : DIRT;
  return STONE;
}

export function plazaSpawn(random = Math.random) {
  return { x: Math.floor(random() * 9) - 4 + 0.5, y: PLAZA.floor + 1, z: Math.floor(random() * 9) - 4 + 0.5 };
}
