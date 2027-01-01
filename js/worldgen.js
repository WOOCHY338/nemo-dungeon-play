// worldgen.js — 순수 절차적 지형 생성(THREE 비의존, node 테스트 가능).
// 제주도형 섬(2026-09-27): 가운데 큰 산(꼭대기 호수·눈) → 오름 → 평지 → 모래사장 → 바다.
// 산에서 시작한 강 세 줄기가 평지를 지나 바다로 흐른다. 섬 밖은 끝없는 바다다.
// 그 위에 삼선형 보간 동굴 → 광맥 → 오크/가문비 나무.
// 같은 시드 → 항상 같은 결과(결정론). 멀티플레이는 base 지형을 시드로만 공유하므로
// 이 로직이 바뀌면 모든 접속 클라이언트가 같은 버전이어야 한다(docs/nemoworld-graphics-upgrade-plan.md 4.3).
// 서버는 base 지형과 다른 블록만 저장한다 — 지형을 바꾸면 저장된 편집을 함께 비워야 한다.

import { Noise, rand2D, mulberry32 } from './noise.js';
import { PLAZA, isPlazaProtected, plazaBlock, plazaSpawn, inPond, pondBlock, protectedDistance } from './plaza.js';
import { KOREA_X, koreaColumn } from './korea-terrain.js';
import {
  AIR, GRASS, DIRT, STONE, SAND, GRAVEL, SNOW, LOG, LEAVES, WATER, BEDROCK,
  SPRUCE_LOG, SPRUCE_LEAVES,
  COAL_ORE, IRON_ORE, GOLD_ORE, REDSTONE_ORE, DIAMOND_ORE,
} from './blocks.js';

export const CHUNK = 16;     // 청크 가로/세로(X,Z)
export const HEIGHT = 192;   // 월드 높이(128 → 192: 높은 빌딩과 하늘을 나는 차)
const LAND_TOP = 128;        // 땅과 나무는 모두 이 아래에 있다. 길과 도시 자리가 여기에 맞춰져 있으니 바꾸지 않는다
export const SEA = 62;       // 해수면(top water block y)

// DESERT·SNOWY는 섬 지형에서 나오지 않는다(id는 호환을 위해 남긴다).
export const BIOME = { PLAINS: 0, FOREST: 1, DESERT: 2, SNOWY: 3, MOUNTAINS: 4, OCEAN: 5 };
export const BIOME_NAMES = ['평원', '숲', '사막', '설원', '산', '바다'];

// 섬 배치. 북=-Z. 광장(원점)이 섬 남쪽 평지에 오도록 섬 중심을 북쪽에 둔다.
// 섬 지름 약 600칸, 북쪽 끝은 편집 한계(|z|≤512) 안에 든다.
export const ISLAND = Object.freeze({
  cx: 0, cz: -210, radius: 300,
  mountain: 0.42,   // 산이 차지하는 반지름 비율(해안선 기준)
  crater: 11,       // 꼭대기 호수 반지름(칸)
  snowBelowLake: 4,  // 호수 수면보다 이만큼 낮은 곳부터 눈(시드마다 산 높이가 달라 호수 기준)
  rockBelowLake: 11, // 그 아래 이만큼까지는 돌
  rivers: 3, oreums: 10,
  plazaPlain: 70,   // 광장 둘레 이 거리 안은 숲 대신 평원
  northView: { range: 150, half: 40 * Math.PI / 180 }, // 광장 북쪽(산 쪽) 부채꼴에는 나무를 두지 않는다
});

// 광장에서 산 쪽으로 트인 부채꼴 안인가(나무 배치 제외용).
export function inNorthView(x, z) {
  const dx = x - PLAZA.x, dz = PLAZA.z - z; // dz > 0 = 북쪽
  if (dz <= 0) return Math.hypot(dx, dz) <= PLAZA.radius + 4;
  return Math.hypot(dx, dz) <= ISLAND.northView.range && Math.abs(Math.atan2(dx, dz)) <= ISLAND.northView.half;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

// 청크 로컬 인덱스 — world.js의 li와 동일(y 곱수는 CHUNK*CHUNK=256, HEIGHT 무관).
const idx = (x, y, z) => x + z * CHUNK + y * (CHUNK * CHUNK);

export class WorldGen {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.nCoast = new Noise((this.seed ^ 0x1a2b3c) >>> 0);
    this.nHills = new Noise((this.seed ^ 0x4d5e6f) >>> 0);
    this.nMountain = new Noise((this.seed ^ 0x71f3a5) >>> 0);
    this.nHumid = new Noise((this.seed ^ 0xc4e7d8) >>> 0);
    this.nCaveA = new Noise((this.seed ^ 0x35f1e2) >>> 0);
    this.nCaveB = new Noise((this.seed ^ 0x68a4b7) >>> 0);
    this.nCavern = new Noise((this.seed ^ 0xfa1c39) >>> 0);
    this.rivers = [];
    this.oreums = [];
    // 호수 수면은 둘레에서 가장 낮은 곳보다 2칸 아래 — 물이 둘레 밖으로 드러나지 않는다.
    let rim = Infinity;
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2, r = ISLAND.crater + 1;
      rim = Math.min(rim, Math.round(this._landHeight(ISLAND.cx + Math.cos(a) * r, ISLAND.cz + Math.sin(a) * r).h));
    }
    this.lakeLevel = rim - 2;
    this.snowLine = this.lakeLevel - ISLAND.snowBelowLake;
    this.rockLine = this.lakeLevel - ISLAND.rockBelowLake;
    this._layoutRivers();
    this._layoutOreums();
  }

  // 섬 모양·산·언덕만 계산한 높이(오름·강 제외). d = 해안선까지의 상대 거리(1 = 해안).
  _landHeight(x, z) {
    const dx = x - ISLAND.cx, dz = z - ISLAND.cz;
    const dist = Math.hypot(dx, dz);
    const a = Math.atan2(dz, dx);
    // 원을 따라 노이즈를 읽어 해안선이 한 바퀴 돌아 이어지게 한다.
    const coast = ISLAND.radius * (1 + 0.1 * this.nCoast.fbm2D(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 3)
      + 0.03 * this.nCoast.noise2D(x * 0.02, z * 0.02));
    const d = dist / coast;
    const hills = this.nHills.fbm2D(x * 0.01, z * 0.01, 4);
    let h;
    if (d >= 1) {
      h = SEA - 2 - Math.min(18, (d - 1) * 70) + hills * 1.5;
    } else {
      const plain = SEA + 4 + hills * 3 + 6 * smooth((0.78 - d) / 0.4);
      h = SEA - 2 + smooth((1 - d) / 0.12) * (plain - (SEA - 2));
      const m = Math.max(0, 1 - d / ISLAND.mountain);
      if (m > 0) {
        const ridge = this.nMountain.fbm2D(x * 0.02, z * 0.02, 3);
        h += Math.pow(m, 1.6) * 44 * (1 + 0.12 * ridge) + hills * m * 5;
      }
    }
    return { h, d, dist };
  }

  // 강: 산 중턱에서 바다까지 구불구불한 선. 꼭짓점마다 수면 높이를 두고 아래로만 내려가게 한다.
  _layoutRivers() {
    const rand = mulberry32((this.seed ^ 0x5eed17) >>> 0);
    const toPlaza = Math.atan2(PLAZA.z - ISLAND.cz, PLAZA.x - ISLAND.cx);
    // 광장 방향을 피해 세 방향으로 나눈다(광장 양옆 둘, 반대편 하나).
    const bases = [toPlaza + 1.15, toPlaza - 1.15, toPlaza + Math.PI];
    const SEG = 72;
    for (let r = 0; r < ISLAND.rivers; r++) {
      const base = bases[r] + (rand() - 0.5) * 0.4;
      const bend = (rand() - 0.5) * 0.5, p1 = rand() * 6.28, p2 = rand() * 6.28;
      const pts = [];
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        const d = 0.2 + t * 0.95;
        const ang = base + bend * t + 0.12 * Math.sin(t * 9 + p1) + 0.05 * Math.sin(t * 23 + p2);
        const R = ISLAND.radius * d;
        pts.push({ x: ISLAND.cx + Math.cos(ang) * R, z: ISLAND.cz + Math.sin(ang) * R, t, w: 0 });
      }
      let W = Infinity;
      for (const p of pts) {
        W = Math.min(W, Math.round(this._landHeight(p.x, p.z).h) - 2);
        p.w = Math.max(SEA, W);
      }
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      const pad = 16;
      this.rivers.push({ pts, box: [x0 - pad, x1 + pad, z0 - pad, z1 + pad] });
    }
  }

  // 가장 가까운 강 위치: { s: 중심선까지 거리, w: 수면, half: 강 반폭 }
  _nearestRiver(x, z) {
    let best = null;
    for (const rv of this.rivers) {
      const [x0, x1, z0, z1] = rv.box;
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const pts = rv.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const ex = b.x - a.x, ez = b.z - a.z;
        const u = clamp01(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez));
        const s = Math.hypot(x - (a.x + ex * u), z - (a.z + ez * u));
        if (!best || s < best.s) {
          const t = a.t + (b.t - a.t) * u;
          best = { s, w: Math.round(a.w + (b.w - a.w) * u), half: 1.6 + t * 2.4 };
        }
      }
    }
    return best;
  }

  // 오름: 평지에 흩어진 작은 둥근 언덕. 광장·강·서로 떨어지게 둔다.
  _layoutOreums() {
    const rand = mulberry32((this.seed ^ 0x0e12ee) >>> 0);
    for (let tries = 0; tries < 400 && this.oreums.length < ISLAND.oreums; tries++) {
      const ang = rand() * Math.PI * 2, d = 0.46 + rand() * 0.38;
      const x = ISLAND.cx + Math.cos(ang) * ISLAND.radius * d;
      const z = ISLAND.cz + Math.sin(ang) * ISLAND.radius * d;
      const r = 14 + rand() * 12, hgt = 8 + rand() * 10;
      if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < r + PLAZA.radius + 40) continue;
      const rv = this._nearestRiver(x, z);
      if (rv && rv.s < r + 10) continue;
      if (this.oreums.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 10)) continue;
      if (this._landHeight(x, z).d > 0.88) continue;
      this.oreums.push({ x, z, r, hgt });
    }
  }

  columnInfo(x, z) {
    if (x < KOREA_X) return koreaColumn(this, x, z);
    const land = this._landHeight(x, z);
    let h = land.h;
    let waterTop = SEA;

    for (const o of this.oreums) {
      const od = Math.hypot(x - o.x, z - o.z) / o.r;
      if (od < 1) h += o.hgt * Math.pow(1 - od * od, 1.5);
    }

    // 꼭대기 호수(백록담): 둥글게 파고 물을 채운다.
    if (land.dist < ISLAND.crater) {
      const c = land.dist / ISLAND.crater;
      h = Math.min(h, this.lakeLevel - 1 - Math.round(4 * (1 - c * c)));
      waterTop = this.lakeLevel;
    } else if (land.dist < ISLAND.crater + 2.5) {
      h = Math.max(h, this.lakeLevel + 1);
    }

    // 강: 물길은 수면 아래로 파고, 둑 바깥은 수면 쪽으로 완만하게 낮춘다.
    let bank = false;
    const rv = this._nearestRiver(x, z);
    if (rv) {
      const bankTop = rv.w + 1;
      if (rv.s < rv.half) {
        h = Math.min(h, rv.w - 1 - (rv.s < rv.half * 0.5 ? 1 : 0));
        waterTop = Math.max(waterTop, rv.w);
      } else if (rv.s < rv.half + 10) {
        const k = smooth((rv.s - rv.half) / 10);
        if (h > bankTop) h = bankTop + (h - bankTop) * k;
        else if (rv.s < rv.half + 2 && rv.w > SEA) h = bankTop; // 물이 옆으로 새지 않게 둑을 둔다
        bank = rv.s < rv.half + 1.5;
      }
    }

    h = Math.round(Math.min(LAND_TOP - 8, Math.max(10, h)));
    const wet = h < waterTop;
    const humid = this.nHumid.fbm2D(x * 0.0013, z * 0.0013, 3);

    let biome;
    if (land.d >= 0.95 && h < SEA - 2) biome = BIOME.OCEAN;
    else if (land.d < ISLAND.mountain && h > SEA + 20) biome = BIOME.MOUNTAINS;
    else if (humid > 0.06 && Math.hypot(x - PLAZA.x, z - PLAZA.z) > ISLAND.plazaPlain) biome = BIOME.FOREST;
    else biome = BIOME.PLAINS;

    let surface = GRASS, filler = DIRT;
    const fillerDepth = 3;
    if (biome === BIOME.OCEAN || wet) {
      surface = h < waterTop - 8 ? GRAVEL : wet && waterTop > SEA && h < waterTop - 1 ? GRAVEL : SAND;
      filler = surface;
    } else if (biome === BIOME.MOUNTAINS) {
      surface = h >= this.snowLine ? SNOW : h >= this.rockLine ? STONE : GRASS;
      filler = h >= this.rockLine ? STONE : DIRT;
    } else if ((h <= SEA + 1 && land.d > 0.8) || bank) {
      surface = SAND; filler = SAND;
    }
    const mtn = land.d < ISLAND.mountain ? 1 - land.d / ISLAND.mountain : 0;
    return { h, biome, surface, filler, fillerDepth, temp: 0, humid, mtn, waterTop };
  }

  // 나무를 얼마나 남길지(0~1). 게임 쪽(GameWorldGen)이 길과 역 옆을 비우는 데 쓴다.
  treeScale() { return 1; }

  biomeAt(x, z) { return this.columnInfo(x, z).biome; }

  // 낚시: 그 열의 물이 어떤 물인가(fish-data WATER_KINDS). 자연 지형 기준이라 땅 위에 부은 물은 연못으로 친다.
  waterKind(x, z) {
    if (inPond(x, z)) return 'pond';
    if (this._landHeight(x, z).dist < ISLAND.crater + 1) return 'lake';
    const rv = this._nearestRiver(x, z);
    if (rv && rv.s < rv.half + 1) return 'river';
    return this.columnInfo(x, z).h < SEA ? 'sea' : 'pond';
  }

  findSpawn() { return plazaSpawn(); }

  *plazaSteps(chunk) {
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const wx = chunk.cx * CHUNK + x, wz = chunk.cz * CHUNK + z;
      const distance = protectedDistance(wx, wz); // 광장·연못 사각형 기준
      if (distance > 16) continue;
      yield;
      if (isPlazaProtected(wx, 0, wz)) {
        const block = inPond(wx, wz) ? pondBlock : plazaBlock;
        for (let y = 1; y < LAND_TOP; y++) chunk.data[idx(x, y, z)] = block(wx, y, wz);
      } else {
        // 가장자리의 흙 절벽을 완만한 계단 지형으로 연결한다. 이 주변부는 편집 가능하다.
        const natural = this.columnInfo(wx, wz);
        const delta = Math.round((natural.h - PLAZA.floor) * distance / 16);
        const h = PLAZA.floor + Math.max(-distance, Math.min(distance, delta));
        for (let y = 1; y < LAND_TOP; y++) {
          chunk.data[idx(x, y, z)] = y > h ? (y <= SEA ? WATER : AIR) : y === h ? GRASS : y >= h - 2 ? DIRT : STONE;
        }
      }
    }
  }

  generate(chunk) {
    for (const _ of this.generateSteps(chunk)) { /* 동기 호출 호환 */ }
  }

  // 열/노이즈 샘플/나무 후보 단위로 양보. 계산 순서와 시드 결과는 동일하다.
  *generateSteps(chunk) {
    const cx = chunk.cx, cz = chunk.cz;
    const data = chunk.data;
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const seed = this.seed;

    const colCache = new Map();
    const col = (wx, wz) => {
      const k = (wx - x0 + 8) * 64 + (wz - z0 + 8);
      let c = colCache.get(k);
      if (!c) { c = this.columnInfo(wx, wz); colCache.set(k, c); }
      return c;
    };

    let maxH = 0;
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        yield;
        const wx = x0 + lx, wz = z0 + lz;
        const info = col(wx, wz);
        const h = info.h;
        if (h > maxH) maxH = h;
        for (let y = 0; y <= h; y++) {
          let id;
          if (y === 0) id = BEDROCK;
          else if (y <= 2 && rand2D(wx * 7 + y, wz * 7, seed ^ 0xbed) < 0.55) id = BEDROCK;
          else if (y === h) id = info.surface;
          else if (y > h - 1 - info.fillerDepth) id = info.filler;
          else id = STONE;
          data[idx(lx, y, lz)] = id;
        }
        for (let y = h + 1; y <= info.waterTop; y++) data[idx(lx, y, lz)] = WATER;
      }
    }

    // 광맥: 청크 시드 LCG 랜덤워크로 돌(STONE)을 광물로 치환(동굴 전에 — 동굴이 광맥을 노출)
    {
      let os = (Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263) ^ (seed | 0)) >>> 0;
      const oreRand = () => { os = (Math.imul(os, 1664525) + 1013904223) >>> 0; return os / 4294967296; };
      const ores = [
        [COAL_ORE, 14, 12, 92, 5, 13], [IRON_ORE, 9, 6, 54, 4, 8],
        [GOLD_ORE, 3, 4, 30, 3, 6], [REDSTONE_ORE, 5, 4, 16, 4, 7], [DIAMOND_ORE, 3, 4, 13, 3, 5],
      ];
      for (const [oid, tries, ymin, ymax, smin, smax] of ores) {
        for (let t = 0; t < tries; t++) {
          yield;
          let ex = (oreRand() * CHUNK) | 0, ez = (oreRand() * CHUNK) | 0;
          let ey = ymin + ((oreRand() * (ymax - ymin)) | 0);
          const n = smin + ((oreRand() * (smax - smin + 1)) | 0);
          for (let k = 0; k < n; k++) {
            if (ex >= 0 && ex < CHUNK && ez >= 0 && ez < CHUNK && ey > 2 && ey < LAND_TOP) {
              const i = idx(ex, ey, ez);
              if (data[i] === STONE) data[i] = oid;
            }
            const dir = (oreRand() * 6) | 0;
            if (dir === 0) ex++; else if (dir === 1) ex--; else if (dir === 2) ez++; else if (dir === 3) ez--; else if (dir === 4) ey++; else ey--;
          }
        }
      }
    }

    // 동굴: 4x4x4 격자에 노이즈를 평가하고 블록마다 삼선형 보간(노이즈 호출 ~15배 절감)
    const P = 4;
    const GX = CHUNK / P + 1, GZ = CHUNK / P + 1;
    const GY = Math.ceil((maxH + 2) / P) + 1;
    const gridA = new Float32Array(GX * GY * GZ);
    const gridB = new Float32Array(GX * GY * GZ);
    const gridC = new Float32Array(GX * GY * GZ);
    const gi = (gx, gy, gz) => gx + gz * GX + gy * GX * GZ;
    for (let gy = 0; gy < GY; gy++)
      for (let gz = 0; gz < GZ; gz++)
        for (let gx = 0; gx < GX; gx++) {
          yield;
          const wx = x0 + gx * P, wy = gy * P, wz = z0 + gz * P, g = gi(gx, gy, gz);
          gridA[g] = this.nCaveA.noise3D(wx * 0.017, wy * 0.026, wz * 0.017);
          gridB[g] = this.nCaveB.noise3D(wx * 0.017, wy * 0.026, wz * 0.017);
          gridC[g] = this.nCavern.noise3D(wx * 0.009, wy * 0.015, wz * 0.009);
        }
    const lerp = (a, b, t) => a + (b - a) * t;
    const sample = (grid, x, y, z) => {
      const gx = x / P, gy = y / P, gz = z / P;
      const x1 = gx | 0, y1 = gy | 0, z1 = gz | 0;
      const fx = gx - x1, fy = gy - y1, fz = gz - z1;
      const c000 = grid[gi(x1, y1, z1)], c100 = grid[gi(x1 + 1, y1, z1)];
      const c010 = grid[gi(x1, y1 + 1, z1)], c110 = grid[gi(x1 + 1, y1 + 1, z1)];
      const c001 = grid[gi(x1, y1, z1 + 1)], c101 = grid[gi(x1 + 1, y1, z1 + 1)];
      const c011 = grid[gi(x1, y1 + 1, z1 + 1)], c111 = grid[gi(x1 + 1, y1 + 1, z1 + 1)];
      return lerp(
        lerp(lerp(c000, c100, fx), lerp(c001, c101, fx), fz),
        lerp(lerp(c010, c110, fx), lerp(c011, c111, fx), fz),
        fy,
      );
    };
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        yield;
        const info = col(x0 + lx, z0 + lz);
        const top = info.h <= info.waterTop + 1 ? info.h - 4 : info.h; // 물 밑은 동굴을 뚫지 않는다
        for (let y = 3; y <= top; y++) {
          const i = idx(lx, y, lz);
          const cur = data[i];
          if (cur === AIR || cur === WATER || cur === BEDROCK) continue;
          const a = sample(gridA, lx, y, lz), b = sample(gridB, lx, y, lz);
          const r = 0.0042 + (y < 24 ? 0.002 : 0);
          let carve = a * a + b * b < r;
          if (!carve && y < 40) carve = sample(gridC, lx, y, lz) < -0.74;
          if (carve) data[i] = AIR;
        }
      }
    }

    // 나무 — 마진 ±3 스캔. 오크(잔디)·가문비(설원/산).
    const set = (wx, wy, wz, id, replaceLeaves = false) => {
      const lx = wx - x0, lz = wz - z0;
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || wy < 1 || wy >= LAND_TOP) return;
      const i = idx(lx, wy, lz), cur = data[i];
      if (cur === AIR || (replaceLeaves && (cur === LEAVES || cur === SPRUCE_LEAVES))) data[i] = id;
    };
    const M = 3;
    for (let wz = z0 - M; wz < z0 + CHUNK + M; wz++) {
      for (let wx = x0 - M; wx < x0 + CHUNK + M; wx++) {
        yield;
        const info = col(wx, wz);
        const { h, biome, surface } = info;
        if (h <= SEA || h < info.waterTop) continue;
        if (surface !== GRASS) continue;
        if (inNorthView(wx, wz)) continue;
        const spruce = biome === BIOME.MOUNTAINS;
        let chance = 0;
        if (biome === BIOME.FOREST) chance = 0.045;
        else if (biome === BIOME.PLAINS) chance = 0.005;
        else if (biome === BIOME.MOUNTAINS) chance = 0.03;
        if (chance === 0) continue;
        const rnd = rand2D(wx, wz, seed ^ 0x7ee5);
        if (rnd >= chance || rnd >= chance * this.treeScale(wx, wz)) continue;
        const hb = (rand2D(wx, wz, seed ^ 0x73ee) * 1000) | 0;
        if (spruce) {
          const th = 6 + (hb % 3);
          for (let k = 1; k <= th; k++) set(wx, h + k, wz, SPRUCE_LOG);
          for (let ly = 2; ly <= th + 1; ly++) {
            const d = th + 1 - ly;
            const rad = d === 0 ? 0 : d === 1 ? 1 : (d % 2 === 0 ? 1 : 2);
            for (let dz = -rad; dz <= rad; dz++)
              for (let dx = -rad; dx <= rad; dx++) {
                if (dx === 0 && dz === 0 && ly <= th) continue;
                if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
                set(wx + dx, h + ly, wz + dz, SPRUCE_LEAVES, true);
              }
          }
          set(wx, h + th + 1, wz, SPRUCE_LEAVES);
        } else {
          const th = 4 + (hb % 3);
          for (let k = 1; k <= th; k++) set(wx, h + k, wz, LOG);
          for (let ly = th - 2; ly <= th + 1; ly++) {
            const rad = ly <= th - 1 ? 2 : 1;
            for (let dz = -rad; dz <= rad; dz++)
              for (let dx = -rad; dx <= rad; dx++) {
                if (dx === 0 && dz === 0 && ly <= th) continue;
                const corner = Math.abs(dx) === rad && Math.abs(dz) === rad;
                if (corner && (rad === 2 || ly === th + 1) && rand2D(wx + dx * 31 + ly, wz + dz * 17, seed) < 0.6) continue;
                set(wx + dx, h + ly, wz + dz, LEAVES, true);
              }
          }
        }
        const lxT = wx - x0, lzT = wz - z0;
        if (lxT >= 0 && lxT < CHUNK && lzT >= 0 && lzT < CHUNK) data[idx(lxT, h, lzT)] = DIRT;
      }
    }
    yield* this.plazaSteps(chunk);
  }
}
