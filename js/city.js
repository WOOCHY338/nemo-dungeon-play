// city.js — 구역 원 바깥에 서는 마천루와 라이트 시티의 건물. 생김새는 building-shapes.js에 있다. 자리와 모양이 좌표만으로 정해지므로 어느 청크에서 만들어도 이어진다.
// 규칙과 부딪히지 않게 모든 구역 원, 도시, 던전 문, 광장, 길, 하늘 선로에서 떨어진 곳에만 세운다.
// 건물은 CELL칸마다 하나이고 가운데에서 REACH칸을 넘지 않는다. 그래서 사이의 골목은 어디나 11칸(CELL-REACH*2-1)이 넘고, 차가 곧게 날아서 지나간다.
import { HEIGHT } from './worldgen.js';
import { inside, MAKERS, NEONS, GLASSY, RIBBON, FLATS, FINS } from './building-shapes.js';
import { LIGHT, lightGap, lotAt } from '../shared/light-city.js';
import { REGIONS } from '../shared/regions.js';
import { roadDistance } from '../shared/roads.js';
import { highwayGap } from '../shared/highway.js';
import { railDistance } from '../shared/rail.js';
import { protectedDistance } from './plaza.js';

// ROOM: 길 가운데에서 건물 가운데까지의 거리. 건물 모서리와 길 사이에 갓길이 남는다
const ROOM = 16;
const CELL = 26, REACH = 7, NEAR = REACH + 4, FAR = 78, SKY = 172; // SKY: 가장 높은 건물의 지붕 높이. 안테나만 이 위로 나온다
const rand = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// 벽 색. 어두운 하늘 아래에서도 또렷한 색만 쓴다.
const WALLS = [0x4a4f86, 0x5d4a8c, 0x2f6a80, 0x8a86b4, 0x9a5548, 0xc9c4e0, 0x8c2f58, 0x30345c, 0x3f7f78, 0xb87a3c];
// 뽑는 몫: 낮은 건물이 여덟에 하나, 나머지는 높은 탑이다.
const KINDS = [['mall', .12], ['tower', .25], ['twins', .35], ['slab', .47], ['halo', .55], ['port', .63], ['round', .72], ['wedge', .8], ['stack', .89], ['mega', .95], ['bulb', 1]];
// 건물 하나를 완성한다. 앞면은 face(바깥 방향)를 본다. (cx,cz)는 가운데의 세계 자리다.
function raise({ cx, cz, floor, kind, w, d, H, face, seed, extra }) {
  const r = (k) => rand(Math.floor(cx), Math.floor(cz), k + seed), neon = NEONS[(r(6) * 4) | 0], other = NEONS.filter((c) => c !== neon)[(r(9) * 3) | 0], [fx, fz] = face;
  const spec = { w, d, H, main: WALLS[(r(5) * WALLS.length) | 0], neon, neon2: other, r: r(7), r2: r(10), kind: [GLASSY, RIBBON, FLATS, FINS][(r(8) * 4) | 0] }, made = MAKERS[kind](spec), reach = Math.ceil(Math.max(w, d)) + 1;
  return { ...extra, cx, cz, x: Math.floor(cx), z: Math.floor(cz), floor, reach, H, kind, spec, face, tiers: made.tiers, bits: made.bits, top: Math.min(Math.ceil(made.top), HEIGHT - 2 - floor),
    walls: made.walls.map((q) => ({ ...q, x: cx + q.ou * fz + q.ov * fx, z: cz - q.ou * fx + q.ov * fz, f: [fz * q.f[0] + fx * q.f[1], -fx * q.f[0] + fz * q.f[1]] })),
    // 세계의 칸 (x,z)에서 바닥 위 k번째 칸(1부터)이 막히는가
    solid: (x, z, k) => { const dx = x + .5 - cx, dz = z + .5 - cz; return inside(made.tiers, dx * fz - dz * fx, k - .5, dx * fx + dz * fz); } };
}

const caches = new WeakMap();
function plan(gen, cx, cz) {
  const x = cx * CELL + 12, z = cz * CELL + 12;
  let near = Infinity, home = null; for (const r of REGIONS) { const d = Math.hypot(x - r.center.x, z - r.center.z) - r.radius; if (d < near) { near = d; home = r; } }
  if (near < NEAR || near > FAR || lightGap(x, z) < REACH + 12 || rand(cx, cz, 1) < .06 || roadDistance(x + .5, z + .5) < ROOM || highwayGap(x + .5, z + .5) < REACH + 3 || protectedDistance(x, z) < REACH + 8 || railDistance(x + .5, z + .5) < REACH + 7) return null;
  for (const r of REGIONS) if (Math.hypot(x - r.gate.x, z - r.gate.z) < 26 || r.camp.radius && Math.hypot(x - r.camp.x, z - r.camp.z) < 25) return null;
  const mid = gen.columnInfo(x, z); if (mid.waterTop > mid.h) return null;
  const floor = mid.h, tower = x === 64 && z === 64, pick = rand(cx, cz, 2), kind = tower ? 'tower' : KINDS.find(([, p]) => pick < p)[0], h = rand(cx, cz, 3);
  // 대부분 45~95칸이고 멀수록 조금 더 높다. 열에 하나쯤은 하늘 끝까지 솟는 큰 탑이고, 몇 채는 일부러 낮다.
  const tall = kind === 'mall' ? 9 + h * 9 : h < .12 ? 24 + h * 130 : h > .88 || tower ? 200 : 45 + (h - .12) / .76 * 42 + Math.min(1, near / 45) * 8;
  const H = Math.min(Math.round(tall), SKY - floor, HEIGHT - 14 - floor); if (H < (kind === 'mall' ? 8 : 24)) return null;
  const w = tower || rand(cx, cz, 4) < .5 ? 6.5 : 5.8, gx = home.center.x - x, gz = home.center.z - z; // 앞면이 가장 가까운 구역 가운데를 본다
  return raise({ cx: x + .5, cz: z + .5, floor, kind, w, d: tower ? 6.5 : w * (.82 + rand(cx, cz, 11) * .18), H, seed: 0, extra: { home }, face: tower ? [0, -1] : Math.abs(gx) > Math.abs(gz) ? [Math.sign(gx), 0] : [0, Math.sign(gz)] });
}
// ---------- 라이트 시티 ----------
// 블록마다 세우는 건물 [종류, 높이]. 큰 건물은 블록 하나를 다 쓰고, 넷이나 둘로 나눈 블록은 사이에 골목이 있다. 가운데(-)는 광장, park는 공원이다.
const LOTS = [
  [['tower', 92], ['quad', 34], ['mega', 74], ['duo', 62], ['bulb', 84]],
  [['quad', 40], ['twist', 96], ['light', 104], ['stack', 88], ['duo', 70]],
  [['mega', 82], ['round', 98], ['-'], ['wedge', 90], ['quad', 44]],
  [['duo', 58], ['stack', 80], ['mono', 102], ['park'], ['port', 72]],
  [['bulb', 76], ['quad', 36], ['twist', 86], ['duo', 66], ['tower', 84]],
];
export const LIGHT_PARK = lotAt(3, 3);
const SMALL = ['tower', 'slab', 'wedge', 'round', 'stack', 'mall', 'halo', 'port'];
const lightList = [];
LOTS.forEach((row, j) => row.forEach(([kind, H], i) => {
  const { x, z } = lotAt(i, j), floor = LIGHT.floor, add = (dx, dz, w, d, kind, H, k) => { const ax = Math.abs(LIGHT.x - x - dx), az = Math.abs(LIGHT.z - z - dz), face = ax > az ? [Math.sign(LIGHT.x - x - dx) || 1, 0] : [0, Math.sign(LIGHT.z - z - dz) || 1]; lightList.push(raise({ cx: x + dx, cz: z + dz, floor, kind, w: face[0] ? d : w, d: face[0] ? w : d, H, seed: 40 + k, face, extra: { light: true } })); };
  if (kind === 'quad') for (let k = 0; k < 4; k++) { const n = SMALL[(rand(i, j, k + 60) * SMALL.length) | 0]; add(k & 1 ? 5.4 : -5.4, k & 2 ? 5.4 : -5.4, 4.1, 4.1, n, Math.round(n === 'mall' ? 11 : H * (.7 + rand(i, j, k + 70) * .8)), k); }
  else if (kind === 'duo') for (const k of [0, 1]) add(k ? 5.2 : -5.2, 0, 4.2, 9.2, ['slab', 'wedge', 'mega', 'tower'][(rand(i, j, k + 80) * 4) | 0], Math.round(H * (k ? .78 : 1.1)), k);
  else if (kind !== '-' && kind !== 'park') add(0, 0, 9.4, 9.4, kind, H, 0);
}));
export const LIGHT_BUILDINGS = lightList;
export function buildingAt(gen, cx, cz) {
  let cache = caches.get(gen); if (!cache) caches.set(gen, cache = new Map());
  const k = cx + ',' + cz; if (!cache.has(k)) cache.set(k, plan(gen, cx, cz)); return cache.get(k);
}
export function buildingsIn(gen, x0, z0, x1, z1) {
  const out = [], from = (v) => Math.floor((v - REACH - 12) / CELL), to = (v) => Math.floor((v + REACH - 12) / CELL) + 1;
  for (let cz = from(z0); cz <= to(z1); cz++) for (let cx = from(x0); cx <= to(x1); cx++) {
    const b = buildingAt(gen, cx, cz); if (b && b.x + REACH >= x0 && b.x - REACH <= x1 && b.z + REACH >= z0 && b.z - REACH <= z1) out.push(b);
  }
  if (lightGap((x0 + x1) / 2, (z0 + z1) / 2) < Math.max(x1 - x0, z1 - z0)) for (const b of LIGHT_BUILDINGS) if (b.cx + b.reach >= x0 && b.cx - b.reach <= x1 + 1 && b.cz + b.reach >= z0 && b.cz - b.reach <= z1 + 1) out.push(b);
  return out;
}
// 건물 벽에 다는 영상 화면과 세로 네온 간판 자리. 앞벽 꼭대기에 벽만 한 화면을, 높은 탑은 그 아래에 하나 더, 옆벽에는 높이마다 간판을 단다.
// 두 구역 사이의 건물은 가까운 구역이 맡아서 화면이 겹치지 않는다.
const MOST = 56;
export function wallsNear(gen, { center, radius }, limit) {
  const R = radius + FAR, d = (b) => Math.hypot(b.x - center.x, b.z - center.z);
  const near = buildingsIn(gen, center.x - R, center.z - R, center.x + R, center.z + R).filter((b) => b.home?.center === center).sort((a, b) => d(a) - d(b)).slice(0, limit);
  return dressWalls(near, MOST);
}
export function dressWalls(near, most) {
  const signs = [], screens = [], more = [];
  near.forEach((b, i) => {
    const at = (w, t, y, away = .5) => ({ x: w.x + w.f[0] * (w.out + away) + w.f[1] * t, y: b.floor + 1 + y, z: w.z + w.f[1] * (w.out + away) - w.f[0] * t, f: w.f });
    const sign = (w, t, y, size, text) => signs.push({ ...at(w, t, y, .15 + size * .95), text, size }); // 간판은 벽에서 옆으로 튀어나온 판이라 클수록 벽에서 멀리 단다
    // 화면은 가로 2, 세로 3이다. 벽 너비를 거의 다 쓰되 세로가 모자라면 줄인다.
    const hang = (list, w, y, room, channel) => { const h = Math.min((w.half - .3) * 1.5, room / 2 - .5); if (h > 1.8) list.push({ ...at(w, 0, y - h - .5), w: h / 1.5, h, channel }); return h * 2 + 2; };
    const [front, ...rest] = b.walls.filter((w) => w.hi > w.lo); if (!front) return; const size = front.hi - front.lo;
    if (i % 4 !== 3 || b.kind === 'slab') { const used = hang(screens, front, front.hi, size, i); if (size > used + 24) hang(more, front, front.lo + (size - used) * .55 + 5, 30, i + 2); }
    else sign(front, 0, front.hi - 9, 1.6, i);
    rest.forEach((w, j) => {
      const tall = w.hi - w.lo; if (tall < 12) return; if (j === 1 && i % 2) { hang(more, w, w.hi, Math.min(tall, 26), i + 1); return; }
      const s = Math.min(1.5, 1 + tall / 100), step = s * 7.6 + 9; for (let y = w.lo + 2 + s * 3.8 + (i * 5 + j * 7) % 8, n = 0; y + s * 3.8 < w.hi - 1 && n < 3; y += step, n++) sign(w, (n + i) % 2 ? w.half - .4 : .4 - w.half, y, s, i * 3 + j * 5 + n);
    });
  });
  return { signs, screens: [...screens, ...more].slice(0, most) };
}
