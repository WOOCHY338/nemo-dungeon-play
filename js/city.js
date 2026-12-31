// city.js — 구역 원 바깥에 서는 마천루. 자리와 모양이 좌표만으로 정해지므로 어느 청크에서 만들어도 이어진다.
// 규칙과 부딪히지 않게 모든 구역 원, 도시, 던전 문, 광장, 길, 하늘 선로에서 떨어진 곳에만 세운다.
// 건물은 CELL칸마다 하나이고 가운데에서 REACH칸을 넘지 않는다. 그래서 사이의 골목은 어디나 11칸(CELL-REACH*2-1)이 넘고, 차가 곧게 날아서 지나간다.
import { HEIGHT } from './worldgen.js';
import { AIR, LOG, SPRUCE_LOG, STONE_BRICKS, CUT_SANDSTONE, BRICK, BASALT, CITY_WINDOW, CITY_ROOF, CITY_BRASS, CITY_GEAR, CITY_GREEN, CITY_PURPLE } from './blocks.js';
import { REGIONS } from '../shared/regions.js';
import { roadDistance } from '../shared/roads.js';
import { highwayGap } from '../shared/highway.js';
import { railDistance } from '../shared/rail.js';
import { protectedDistance } from './plaza.js';

// ROOM: 길 가운데에서 건물 가운데까지의 거리. 건물 모서리와 길 사이에 갓길이 남는다
const ROOM = 16;
const CELL = 26, REACH = 7, NEAR = REACH + 4, FAR = 78, SKY = 172; // SKY: 가장 높은 건물의 지붕 높이. 안테나만 이 위로 나온다
const rand = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const inDisc = (dx, dz, r) => dx * dx + dz * dz <= r * r + r * .8;

// 벽 한 칸. t는 벽을 따라 잰 자리, k는 높이, w는 벽의 반 너비, top은 지붕 높이. look은 창문 무늬 네 가지다.
function facade(t, k, w, top, { main, glass, r, look }) {
  const a = Math.abs(t);
  if (k === top || k === 5) return CITY_BRASS;
  if (k <= 4) return k === 3 && a < w ? glass : main; // 1층 가게 간판
  if (a === w) return r < .3 ? glass : CUT_SANDSTONE; // 모서리 기둥. 몇 채는 모서리가 통째로 네온이다
  if (r > .8 && a <= 1) return glass; // 꼭대기까지 이어지는 세로 전광판
  if (r > .3 && a <= 1 && k >= top - 9 && k <= top - 3) return glass;
  if (look === 0) return k % 3 === 0 ? k % 9 === 0 && t % 2 === 0 ? CITY_GEAR : main : CITY_WINDOW; // 층마다 가로줄
  if (look === 1) return a % 3 === (w - 1) % 3 ? main : k % 16 === 0 ? CITY_BRASS : CITY_WINDOW; // 세로 기둥
  if (look === 2) return k % 14 > 11 ? k % 14 === 12 ? main : CITY_BRASS : CITY_WINDOW; // 거의 다 유리
  return rand(t, k >> 1, a + 7) < .32 ? main : k % 20 === 0 ? CITY_GEAR : CITY_WINDOW; // 드문드문 꺼진 창
}
// 네모난 몸통. a, b는 가운데에서 잰 자리, wa, wb는 반 너비. 밖이면 AIR다.
const box = (a, b, wa, wb, k, top, q) => { const A = Math.abs(a), B = Math.abs(b); return A > wa || B > wb ? AIR : A < wa && B < wb ? q.main : A === wa ? facade(b, k, wb, top, q) : facade(a, k, wa, top, q); };
// 화면과 간판을 달 수 있는 평평한 벽. f는 벽이 보는 쪽(u,v 기준), out은 가운데에서 벽까지, half는 반 너비, lo~hi는 쓸 수 있는 높이.
const wall = (f, out, half, lo, hi) => ({ f, out, half, lo, hi });
const around = (w, lo, hi) => [[0, 1], [1, 0], [-1, 0], [0, -1]].map((f) => wall(f, w, w, lo, hi));

// 계단 탑: 위로 가며 두 번 좁아지고 꼭대기에 안테나가 선다.
function tower(q) {
  const { w, H, glass } = q, a = Math.round(H * .56), b = Math.round(H * .82);
  return { top: H + 9, kind: 'tower', walls: [...around(w, 6, a), ...around(w - 1, a + 2, b)], block(u, v, k) {
    const e = Math.max(Math.abs(u), Math.abs(v)), W = k <= a ? w : k <= b ? w - 1 : w - 2, top = k <= a ? a : k <= b ? b : H;
    if (k <= H) return e <= W ? box(u, v, W, W, k, top, q) : e === W + 1 && (k === a + 1 || k === b + 1) ? Math.abs(u) === e && Math.abs(v) === e ? glass : CITY_ROOF : e === w + 1 && k < a && (u === e && v === 1 || v === -e && u === -1) ? LOG : AIR; // 벽을 타고 오르는 전선
    const d = k - H; if (d === 1) return e <= W ? CITY_ROOF : AIR; if (d <= 3 && Math.abs(u - 1) <= 1 && v === 1) return CITY_GEAR;
    return u === -1 && v === -1 && d <= 9 ? d === 9 ? glass : SPRUCE_LOG : AIR;
  } };
}
// 쌍둥이 탑: 낮은 상가 위에 두 채가 서고 하늘 다리 두 개가 잇는다.
function twins(q) {
  const { H, main, glass } = q, low = H - 9, lift = [Math.round(H * .45), Math.round(H * .74)];
  return { top: H + 6, kind: 'twins', walls: [wall([1, 0], 6, 4, 8, H), wall([-1, 0], 6, 4, 8, low), wall([0, 1], 5, 6, 0, 0)], block(u, v, k) {
    if (k <= 6) return k === 6 ? Math.abs(u) <= 6 && Math.abs(v) <= 5 ? Math.abs(v) === 5 || Math.abs(u) < 3 ? CITY_ROOF : main : AIR : box(u, v, 6, 5, k, 6, q);
    if (Math.abs(u) >= 3) { const top = u > 0 ? H : low, c = u - Math.sign(u) * 4.5; if (k <= top) return Math.abs(u) > 6 || Math.abs(v) > 4 ? AIR : Math.abs(c) < 1 && Math.abs(v) < 4 ? main : Math.abs(v) === 4 ? Math.abs(c) > 1 ? k === top ? CITY_BRASS : q.r < .5 ? glass : CUT_SANDSTONE : k % 3 ? CITY_WINDOW : main : facade(v, k, 4, top, q);
      const d = k - top; return d === 1 && Math.abs(u) <= 6 && Math.abs(v) <= 4 ? CITY_ROOF : Math.abs(u) === 5 && v === 0 && d <= 6 ? d === 6 ? glass : SPRUCE_LOG : AIR; }
    const j = lift.findIndex((y) => k >= y && k <= y + 4); if (j < 0 || Math.abs(v) > 2) return AIR; const d = k - lift[j];
    return d === 0 || d === 4 ? CITY_BRASS : Math.abs(v) === 2 ? d === 2 ? CITY_WINDOW : glass : main;
  } };
}
// 판 모양 건물: 넓은 앞면(v가 +인 쪽) 전체가 전광판이다.
function slab(q) {
  const { H, main, glass } = q, other = glass === CITY_GREEN ? CITY_PURPLE : CITY_GREEN;
  return { top: H + 4, kind: 'slab', walls: [wall([0, 1], 3, 5, 9, H - 2), wall([0, -1], 3, 6, 6, H), wall([1, 0], 6, 3, 6, H), wall([-1, 0], 6, 3, 6, H)], block(u, v, k) {
    const a = Math.abs(u), b = Math.abs(v);
    if (k > H) { const d = k - H; return a > 6 || b > 3 ? AIR : d === 1 ? CITY_ROOF : v === 3 ? d <= 4 ? a === 6 || d === 4 ? CITY_BRASS : (a + d) % 4 === 0 ? CUT_SANDSTONE : AIR : AIR : d <= 3 && a >= 3 && a <= 4 && b <= 1 ? CITY_GEAR : AIR; }
    if (v === 3 && a < 6 && k > 7 && k < H) return k % 22 === 7 ? CITY_BRASS : ((k + u * 2 + 400) % 22) < 13 ? glass : ((k + u * 2 + 400) % 22) < 15 ? main : other; // 비스듬히 흐르는 두 색
    return box(u, v, 6, 3, k, H, q);
  } };
}
// 고리 탑: 꼭대기 가까이에 차가 지나갈 만큼 큰 둥근 구멍이 뚫려 있고 둘레가 빛난다.
function halo(q) {
  const { H, main, glass } = q, y = H - 7, foot = Math.round(H * .4);
  return { top: H + 1, kind: 'halo', walls: [wall([0, 1], 5, 6, 6, foot), wall([0, 1], 2, 6, foot + 2, y - 7), wall([0, -1], 2, 6, foot + 2, y - 7), wall([1, 0], 6, 2, foot + 2, y - 7), wall([0, -1], 5, 6, 6, foot)], block(u, v, k) {
    if (k <= foot) return box(u, v, 6, 5, k, foot, q); const d = Math.hypot(u, k - y), a = Math.abs(u), b = Math.abs(v);
    if (b > 2 || a > 6) return k === foot + 1 && a <= 6 && b <= 5 ? CITY_ROOF : AIR;
    if (d < 4.6) return AIR; if (d < 5.7) return b === 1 ? CITY_BRASS : glass;
    if (k > H) return a <= 4 ? CITY_ROOF : AIR; if (k > y && a + (k - y) > 11) return AIR; // 위 모서리를 깎는다
    return k > y - 7 ? a === 6 || k === H || b === 2 && (a + k) % 2 ? CUT_SANDSTONE : main : box(u, v, 6, 2, k, y - 7, q);
  } };
}
// 착륙장 탑: 지붕에 등을 두른 둥근 착륙장이 있다. 넓은 받침은 땅에도 있어서 판이 떠 보이지 않는다.
function port(q) {
  const { H, glass } = q, w = 4;
  return { top: H + 4, kind: 'port', walls: around(w, 6, H - 3), block(u, v, k) {
    const e = Math.max(Math.abs(u), Math.abs(v)), rim = inDisc(u, v, 6) && !inDisc(u, v, 5), d = k - H;
    if (k === 1 && e > w) return inDisc(u, v, 6) ? rim ? CITY_BRASS : STONE_BRICKS : AIR;
    if (d <= 0) return e <= w ? box(u, v, w, w, k, H, q) : d >= -1 && inDisc(u, v, d ? 5 : 6) ? d ? CUT_SANDSTONE : rim ? CITY_BRASS : STONE_BRICKS : AIR;
    if (d === 1) return !inDisc(u, v, 6) ? AIR : rim ? CITY_BRASS : Math.abs(u) === 2 && Math.abs(v) <= 2 || v === 0 && Math.abs(u) < 2 ? glass : BASALT; // 가운데의 H 표시
    return Math.abs(u) === 4 && Math.abs(v) === 4 && d <= 4 && inDisc(u, v, 6) ? d === 4 ? glass : SPRUCE_LOG : AIR;
  } };
}
// 둥근 기업 탑: 층마다 네온 띠를 두르고 전광판이 나선으로 감아 오른다.
function round(q) {
  const { H, main, glass } = q, w = 5;
  return { top: H + 11, kind: 'round', walls: [[0, 1], [1, 0], [-1, 0], [0, -1]].map((f) => wall(f, w, 2, 6, H)), block(u, v, k) {
    if (k <= H) { if (!inDisc(u, v, w)) return k <= 3 && inDisc(u, v, 6) ? k === 3 ? CITY_BRASS : CUT_SANDSTONE : AIR; if (inDisc(u, v, w - 1)) return main;
      const turn = (Math.atan2(v, u) / Math.PI * 14 + k + 280) % 28; return k === H || k % 10 === 0 ? CITY_BRASS : turn < 5 ? glass : k % 10 === 5 ? main : CITY_WINDOW; }
    const d = k - H; if (d <= 4) return inDisc(u, v, 5 - d) ? d === 2 ? glass : CITY_ROOF : AIR; return u === 0 && v === 0 ? d >= 10 ? glass : SPRUCE_LOG : AIR;
  } };
}
// 낮은 상가: 지붕 위에 커다란 광고판과 김이 나는 환풍기가 있다.
function mall(q) {
  const { H, main, glass } = q, w = 6;
  return { top: H + 12, kind: 'mall', walls: around(w, 5, H), block(u, v, k) {
    if (k <= H) return box(u, v, w, w, k, H, q); const d = k - H, a = Math.abs(u); if (a > w || Math.abs(v) > w) return AIR;
    if (v === 4 && a < w) return d === 1 ? a === 3 ? SPRUCE_LOG : AIR : a === w - 1 || d === 2 || d === 12 ? CITY_BRASS : glass;
    return d <= 2 && a >= 3 && a <= 4 && v <= -2 && v >= -4 ? CITY_GEAR : d === 1 && v < 0 && a < 2 ? main : AIR;
  } };
}
// 뽑는 몫: 낮은 건물이 다섯에 하나, 나머지는 높은 탑이다.
const KINDS = [[.1, mall], [.36, tower], [.5, twins], [.65, slab], [.77, halo], [.89, port], [1, round]];

const caches = new WeakMap();
function plan(gen, cx, cz) {
  const x = cx * CELL + 12, z = cz * CELL + 12;
  let near = Infinity, home = null; for (const r of REGIONS) { const d = Math.hypot(x - r.center.x, z - r.center.z) - r.radius; if (d < near) { near = d; home = r; } }
  if (near < NEAR || near > FAR || rand(cx, cz, 1) < .06 || roadDistance(x + .5, z + .5) < ROOM || highwayGap(x + .5, z + .5) < REACH + 3 || protectedDistance(x, z) < REACH + 8 || railDistance(x + .5, z + .5) < REACH + 7) return null;
  for (const r of REGIONS) if (Math.hypot(x - r.gate.x, z - r.gate.z) < 26 || r.camp.radius && Math.hypot(x - r.camp.x, z - r.camp.z) < 25) return null;
  const mid = gen.columnInfo(x, z); if (mid.waterTop > mid.h) return null;
  const floor = mid.h, pick = rand(cx, cz, 2), make = KINDS.find(([p]) => pick < p)[1], h = rand(cx, cz, 3);
  // 대부분 45~95칸이고 멀수록 조금 더 높다. 열에 하나쯤은 하늘 끝까지 솟는 큰 탑이고, 몇 채는 일부러 낮다.
  const tall = make === mall ? 9 + h * 9 : h < .12 ? 24 + h * 130 : h > .88 ? 200 : 45 + (h - .12) / .76 * 42 + Math.min(1, near / 45) * 8;
  const H = Math.min(Math.round(tall), SKY - floor, HEIGHT - 14 - floor); if (H < (make === mall ? 8 : 24)) return null;
  const spec = { w: h > .88 || rand(cx, cz, 4) < .5 ? 6 : 5, H, main: [STONE_BRICKS, BASALT, BRICK][(rand(cx, cz, 5) * 3) | 0], glass: rand(cx, cz, 6) < .6 ? CITY_GREEN : CITY_PURPLE, r: rand(cx, cz, 7), look: (rand(cx, cz, 8) * 4) | 0 };
  // 앞면이 가장 가까운 구역 가운데를 본다. 건물 안의 자리는 옆(u)과 앞(v)으로 적는다.
  const gx = home.center.x - x, gz = home.center.z - z, [fx, fz] = Math.abs(gx) > Math.abs(gz) ? [Math.sign(gx), 0] : [0, Math.sign(gz)], { block, walls, top, kind } = make(spec);
  return { x, z, floor, reach: REACH, H, top, kind, home, walls: walls.map((q) => ({ ...q, f: [fz * q.f[0] + fx * q.f[1], -fx * q.f[0] + fz * q.f[1]] })), block: (dx, dz, k) => block(dx * fz - dz * fx, dx * fx + dz * fz, k) };
}
export function buildingAt(gen, cx, cz) {
  let cache = caches.get(gen); if (!cache) caches.set(gen, cache = new Map());
  const k = cx + ',' + cz; if (!cache.has(k)) cache.set(k, plan(gen, cx, cz)); return cache.get(k);
}
export function buildingsIn(gen, x0, z0, x1, z1) {
  const out = [], from = (v) => Math.floor((v - REACH - 12) / CELL), to = (v) => Math.floor((v + REACH - 12) / CELL) + 1;
  for (let cz = from(z0); cz <= to(z1); cz++) for (let cx = from(x0); cx <= to(x1); cx++) {
    const b = buildingAt(gen, cx, cz); if (b && b.x + REACH >= x0 && b.x - REACH <= x1 && b.z + REACH >= z0 && b.z - REACH <= z1) out.push(b);
  } return out;
}
// 건물 벽에 다는 영상 화면과 세로 네온 간판 자리. 앞벽 꼭대기에 벽만 한 화면을, 높은 탑은 그 아래에 하나 더, 옆벽에는 높이마다 간판을 단다.
// 두 구역 사이의 건물은 가까운 구역이 맡아서 화면이 겹치지 않는다.
const MOST = 56;
export function wallsNear(gen, { center, radius }, limit) {
  const R = radius + FAR, d = (b) => Math.hypot(b.x - center.x, b.z - center.z), signs = [], screens = [], more = [];
  const near = buildingsIn(gen, center.x - R, center.z - R, center.x + R, center.z + R).filter((b) => b.home.center === center).sort((a, b) => d(a) - d(b)).slice(0, limit);
  near.forEach((b, i) => {
    const at = (w, t, y, away = 1.58) => ({ x: b.x + .5 + w.f[0] * (w.out + away) + w.f[1] * t, y: b.floor + y, z: b.z + .5 + w.f[1] * (w.out + away) - w.f[0] * t, f: w.f });
    const sign = (w, t, y, size, text) => signs.push({ ...at(w, t, y, .63 + size * .95), text, size }); // 간판은 벽에서 옆으로 튀어나온 판이라 클수록 벽에서 멀리 단다
    // 화면은 가로 2, 세로 3이다. 벽 너비를 거의 다 쓰되 세로가 모자라면 줄인다.
    const hang = (list, w, y, room, channel) => { const h = Math.min((w.half + .2) * 1.5, room / 2 - .5); if (h > 2.2) list.push({ ...at(w, 0, y - h - .5), w: h / 1.5, h, channel }); return h * 2 + 2; };
    const [front, ...rest] = b.walls.filter((w) => w.hi > w.lo), size = front.hi - front.lo;
    if (i % 4 !== 3 || b.kind === 'slab') { const used = hang(screens, front, front.hi, size, i); if (size > used + 24) hang(more, front, front.lo + (size - used) * .55 + 5, 30, i + 2); }
    else sign(front, 0, front.hi - 9, 1.6, i);
    rest.forEach((w, j) => {
      const tall = w.hi - w.lo; if (tall < 12) return; if (j === 1 && i % 2) { hang(more, w, w.hi, Math.min(tall, 26), i + 1); return; }
      const s = Math.min(1.5, 1 + tall / 100), step = s * 7.6 + 9; for (let y = w.lo + 2 + s * 3.8 + (i * 5 + j * 7) % 8, n = 0; y + s * 3.8 < w.hi - 1 && n < 3; y += step, n++) sign(w, (n + i) % 2 ? w.half - .4 : .4 - w.half, y, s, i * 3 + j * 5 + n);
    });
  });
  return { signs, screens: [...screens, ...more].slice(0, MOST) };
}
