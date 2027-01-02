// city.js — 구역 원 바깥에 서는 마천루와 라이트 시티의 건물. 생김새는 building-shapes.js에 있다. 자리와 모양이 좌표만으로 정해지므로 어느 청크에서 만들어도 이어진다.
// 규칙과 부딪히지 않게 모든 구역 원, 도시, 던전 문, 광장, 길, 하늘 선로에서 떨어진 곳에만 세운다.
// 건물은 CELL칸마다 하나이고 가운데에서 REACH칸을 넘지 않는다. 그래서 사이의 골목은 어디나 11칸(CELL-REACH*2-1)이 넘고, 차가 곧게 날아서 지나간다.
import { HEIGHT } from './worldgen.js';
import { inside, MAKERS, NEONS, GLASSY, RIBBON, FLATS, FINS } from './building-shapes.js';
import { LIGHT, lightGap, LIGHT_PARK, LIGHT_WHEEL } from '../shared/light-city.js';
import { VENUES, roomSolid } from '../shared/light-venues.js';
import { roomShell } from './venue-rooms.js';
import { areasNear } from '../shared/regions.js';
import { KOREAN, crown } from './korea-shapes.js';
import { beomGap } from '../shared/beom-city.js';
import { ROADS, roadDistance, roadHits, alongWay } from '../shared/roads.js';
import { highwayGap, highwayHits } from '../shared/highway.js';
import { railDistance } from '../shared/rail.js';
import { protectedDistance } from './plaza.js';

// ROOM: 길 가운데에서 건물 가운데까지의 거리. 건물 모서리와 길 사이에 갓길이 남는다
const ROOM = 16;
const CELL = 26, REACH = 7, NEAR = REACH + 4, FAR = 78, SKY = 172; // SKY: 가장 높은 건물의 지붕 높이. 안테나만 이 위로 나온다
// 범 시티의 건물은 beom-build.js가 처음 쓸 때 만든다. 서로 부르는 파일이라 만드는 함수만 나중에 받아 둔다.
let beom = () => ({ buildings: [] });
export const setBeom = (f) => { beom = f; };
export const rand = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// 벽 색. 콘크리트, 벽돌, 석재, 청동, 흑연, 녹청처럼 실제 건물의 재료에서 따왔다.
const WALLS = [0x80828c, 0x8f857a, 0x74493c, 0x484c58, 0x4a5a78, 0xa8a5a0, 0x77604a, 0x4a686c, 0x6a5266, 0x9c886c, 0x5e6470, 0x5f4038];
// 뽑는 몫: 낮은 건물이 여덟에 하나, 나머지는 높은 탑이다.
const KINDS = [['mall', .12], ['tower', .25], ['twins', .35], ['slab', .47], ['halo', .55], ['port', .63], ['round', .72], ['wedge', .8], ['stack', .89], ['mega', .95], ['bulb', 1]];
// 라이트 시티 건물의 벽에 다닥다닥 붙은 것: 실외기, 배관, 발코니 방, 가로 네온, 지붕의 큰 전광판. 앞벽은 영상 화면 자리라 비워 둔다.
const STEEL = 0x5c6278, DARK = 0x1b1d28, FLAT = ['mega', 'slab', 'mono', 'stack'];
function clutter(b, walls, { w, d, H, neon, neon2 }, kind, r) {
  let k = 100; const next = () => r(k++);
  walls.forEach((q, j) => {
    const [fu, fv] = q.f, tall = q.hi - q.lo; if (!j || tall < 7 || q.half < 1.6) return; const put = (t, y, out, a, h, c, color, o) => b.box(q.ou + fu * (q.out + out) + fv * t, y, q.ov + fv * (q.out + out) + fu * t, fu ? c : a, h, fu ? a : c, color, o);
    const side = next() < .5 ? -1 : 1, pipe = side * q.half * (.1 + next() * .25); put(pipe, (q.lo + q.hi) / 2, .2, .26, tall, .26, 0x3e4458); put(pipe + .42, (q.lo + q.hi) / 2, .16, .16, tall, .16, 0x8a5a4c);
    for (let y = q.lo + 2 + next() * 4; y < q.hi - 2; y += 3.2 + next() * 3.6) { const t = (next() * 1.5 - .75) * q.half, p = next();
      if (p < .5) put(t, y, .4, 1.3, .95, .8, [0x8a8fb4, 0x6c7096, 0xa49fb8][(p * 6) | 0]), put(t, y, .82, .7, .7, .06, DARK);
      else if (p < .72) { const a = Math.min(q.half * .8, 2.6); put(t * .4, y, .7, a, 2.5, 1.4, 0x4e5364); put(t * .4, y + .1, 1.42, a * .8, 1.3, .06, p < .6 ? 0xffc27a : neon2, { glow: .85 }); put(t * .4, y - 1.34, .72, a + .2, .16, 1.55, STEEL); }
      else if (p < .86) put(0, y, .3, q.half * 1.7, .09, .09, p < .8 ? neon : neon2, { glow: .95 });
      else { put(t, y, 1, 1.7, .12, 2, STEEL); put(t, y + .45, 1.95, 1.7, .08, .08, neon, { glow: .9 }); } }
  });
  if (FLAT.includes(kind) && next() < .7) { const a = w * .8, h = a * .62, y = H + 2.2 + h; for (const s of [-1, 1]) b.beam([s * a * .7, H, -d * .1], [s * a * .7, y, .1], .3, STEEL).beam([s * a * .7, H, -d * .6], [s * a * .7, y, -.1], .22, STEEL); b.box(0, y, 0, a * 2 + .5, h * 2 + .5, .4, DARK).panel(0, y, .24, a, h, neon, neon2).panel(0, y, -.24, a, h, neon2, neon, Math.PI).box(0, y + h + .4, 0, a * 2 + .7, .16, .5, neon, { glow: .95 }); }
}
// 건물 하나를 완성한다. 앞면은 face(바깥 방향)를 본다. (cx,cz)는 가운데의 세계 자리다.
export function raise({ cx, cz, floor, kind, w, d, H, face, seed, extra }) {
  const r = (k) => rand(Math.floor(cx), Math.floor(cz), k + seed), neon = NEONS[extra?.venue?.neon ?? (r(6) * 4) | 0], other = NEONS.filter((c) => c !== neon)[(r(9) * 3) | 0], [fx, fz] = face;
  const spec = { w, d, H, main: WALLS[(r(5) * WALLS.length) | 0], neon, neon2: other, r: r(7), r2: r(10), kind: [GLASSY, RIBBON, FLATS, FINS][(r(8) * 4) | 0], ...extra?.spec }, made = (MAKERS[kind] ?? KOREAN[kind])(spec), venue = extra?.venue, reach = Math.ceil(Math.abs(fx * fz) < .01 ? Math.max(w, d) : Math.hypot(w, d)) + 1;
  // 들어가는 건물은 1층을 비우고 벽과 문, 창을 따로 그린다.
  if (venue) { made.tiers = made.tiers.filter((t) => t.y1 > 5.6); const above = made.bits, room = roomShell(venue, spec); made.bits = (b) => { above(b); room(b); }; }
  if (extra?.light && !venue && kind !== 'bridge') { const plain = made.bits; made.bits = (b) => { plain(b); clutter(b, made.walls, spec, kind, r); }; }
  if (extra?.crown) { const roof = crown(kind, spec), plain = made.bits; if (roof) made.bits = (b) => { plain(b); roof(b); }; }
  return { ...extra, cx, cz, x: Math.floor(cx), z: Math.floor(cz), floor, reach, H, kind, spec, face, tiers: made.tiers, bits: made.bits, top: Math.min(Math.ceil(made.top), HEIGHT - 2 - floor),
    walls: made.walls.map((q) => ({ ...q, x: cx + q.ou * fz + q.ov * fx, z: cz - q.ou * fx + q.ov * fz, f: [fz * q.f[0] + fx * q.f[1], -fx * q.f[0] + fz * q.f[1]] })),
    foot: (x, z) => { const dx = x + .5 - cx, dz = z + .5 - cz; return Math.abs(dx * fz - dz * fx) < w && Math.abs(dx * fx + dz * fz) < d; },
    // 세계의 칸 (x,z)에서 바닥 위 k번째 칸(1부터)이 막히는가
    solid: (x, z, k) => { const dx = x + .5 - cx, dz = z + .5 - cz, u = dx * fz - dz * fx, v = dx * fx + dz * fz; return (venue ? roomSolid(venue, u, k - .5, v) : null) ?? inside(made.tiers, u, k - .5, v); } };
}

const caches = new WeakMap();
function plan(gen, cx, cz) {
  const x = cx * CELL + 12, z = cz * CELL + 12;
  let near = Infinity, home = null; const areas = areasNear({ x }), korea = areas[0].id > 6; for (const r of areas) { const d = Math.hypot(x - r.center.x, z - r.center.z) - r.radius; if (d < near) { near = d; home = r; } }
  if (near < NEAR || near > FAR || lightGap(x, z) < REACH + 12 || beomGap(x, z) < REACH + 12 || rand(cx, cz, 1) < (korea ? .42 : .06) || roadDistance(x + .5, z + .5) < ROOM || highwayGap(x + .5, z + .5) < REACH + 3 || protectedDistance(x, z) < REACH + 8 || railDistance(x + .5, z + .5) < REACH + 7) return null;
  for (const r of areas) if (Math.hypot(x - r.gate.x, z - r.gate.z) < 26 || r.camp.radius && Math.hypot(x - r.camp.x, z - r.camp.z) < 25) return null;
  const mid = gen.columnInfo(x, z); if (mid.waterTop > mid.h) return null;
  // 코리아 아일랜드의 들판에는 기와집과 탑이 드문드문 서고, 마천루는 범 시티에만 모여 있다.
  if (korea) { const p = rand(cx, cz, 2), h = rand(cx, cz, 3), dx = home.center.x - x, dz = home.center.z - z, kind = p < .7 ? 'hanok' : p < .93 ? 'pagoda' : 'nuri', w = kind === 'hanok' ? 4 + h * 1.6 : 4.6; if (mid.h > 92) return null;
    return raise({ cx: x + .5, cz: z + .5, floor: mid.h, kind, w, d: kind === 'hanok' ? w * .74 : w, H: kind === 'hanok' ? (h < .5 ? 7 : 12) : kind === 'pagoda' ? 20 + h * 16 : 40 + h * 24, seed: 0, extra: { home }, face: Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)] }); }
  const floor = mid.h, tower = x === 64 && z === 64, pick = rand(cx, cz, 2), kind = tower ? 'tower' : KINDS.find(([, p]) => pick < p)[0], h = rand(cx, cz, 3);
  // 대부분 45~95칸이고 멀수록 조금 더 높다. 열에 하나쯤은 하늘 끝까지 솟는 큰 탑이고, 몇 채는 일부러 낮다.
  const tall = kind === 'mall' ? 9 + h * 9 : h < .12 ? 24 + h * 130 : h > .88 || tower ? 200 : 45 + (h - .12) / .76 * 42 + Math.min(1, near / 45) * 8;
  const H = Math.min(Math.round(tall), SKY - floor, HEIGHT - 14 - floor); if (H < (kind === 'mall' ? 8 : 24)) return null;
  const w = tower || rand(cx, cz, 4) < .5 ? 6.5 : 5.8, gx = home.center.x - x, gz = home.center.z - z; // 앞면이 가장 가까운 구역 가운데를 본다
  return raise({ cx: x + .5, cz: z + .5, floor, kind, w, d: tower ? 6.5 : w * (.82 + rand(cx, cz, 11) * .18), H, seed: 0, extra: { home }, face: tower ? [0, -1] : Math.abs(gx) > Math.abs(gz) ? [Math.sign(gx), 0] : [0, Math.sign(gz)] });
}
// ---------- 라이트 시티 ----------
// 길을 따라 건물을 하나씩 세우고 남은 안쪽 터를 다시 채운다. 건물은 앞의 길을 보고 서므로 휘어진 길을 따라 조금씩 돌아간다. 건물 사이에는 걸어 다닐 골목이 남는다.
const ALLEY = 2.1, SIDEWALK = 7.9; // 건물 사이의 틈, 길 가운데에서 건물까지의 가장 짧은 거리(갓길 6.5칸과 물건 놓을 자리)
const lightList = [];
export const boxOf = (cx, cz, [fx, fz], w, d) => ({ cx, cz, fx, fz, w, d, r: Math.hypot(w, d) });
// 돌아간 네모 둘 사이의 틈이 gap보다 좁은가
export function crowded(a, b, gap) {
  const dx = b.cx - a.cx, dz = b.cz - a.cz; if (Math.hypot(dx, dz) > a.r + b.r + gap) return false;
  const c = Math.abs(a.fx * b.fx + a.fz * b.fz), s = Math.abs(a.fx * b.fz - a.fz * b.fx);
  for (const [p, q] of [[a, b], [b, a]]) if (Math.abs(dx * p.fx + dz * p.fz) > p.d + q.d * c + q.w * s + gap || Math.abs(dx * p.fz - dz * p.fx) > p.w + q.w * c + q.d * s + gap) return false;
  return true;
}
{
  const taken = [], inner = lightWays(), at = { x: 0, y: 0, z: 0, yaw: 0 }; let seed = 7;
  const next = () => rand(seed++, 811, 97), mid = (x, z) => Math.hypot(x - LIGHT.x, z - LIGHT.z);
  const free = (q, under = false) => { // under: 고가도로 밑에 들어가는 낮은 가게
    if (taken.some((o) => crowded(q, o, ALLEY))) return false;
    if (Math.hypot(q.cx - LIGHT_PARK.x, q.cz - LIGHT_PARK.z) < LIGHT_PARK.radius + q.r + 1 || Math.hypot(q.cx - LIGHT_WHEEL.x, q.cz - LIGHT_WHEEL.z) < 12 + q.r) return false;
    for (const u of [-1, -.33, .33, 1]) for (const v of [-1, 0, 1]) { const x = q.cx + u * q.w * q.fz + v * q.d * q.fx, z = q.cz - u * q.w * q.fx + v * q.d * q.fz; if (roadDistance(x, z) < SIDEWALK || lightGap(x, z) > -6.8 || !under && highwayGap(x, z) < 2.4 || under && highwayHits(x, z, 9).some((h) => h.y < LIGHT.floor + 14) || mid(x, z) < 33.5) return false; }
    return true;
  };
  const add = (q, kind, H, extra = {}) => { lightList.push(raise({ cx: q.cx, cz: q.cz, floor: LIGHT.floor, kind, w: q.w, d: q.d, H: Math.round(H), seed: 40 + lightList.length, face: [q.fx, q.fz], extra: { light: true, ...extra } })); };
  for (const v of VENUES) { const q = boxOf(v.cx, v.cz, v.face, v.w, v.d); taken.push(q); add(q, v.kind, v.H, { venue: v }); }
  // 가운데일수록 높다. 큰 탑 사이사이에 낮은 집을 끼워 간판과 하늘이 보이게 한다.
  const place = (q) => {
    const k = mid(q.cx, q.cz), size = Math.min(q.w, q.d), r = next(), t = next();
    if (size < 3.4) return add(q, 'house', 7 + r * 19);
    const core = Math.max(0, 1 - Math.max(0, k - 42) / 88), tall = Math.min(114, 36 + core * 50 + r * (36 + core * 8));
    if (t < .09) return add(q, 'mall', 9 + r * 9); if (size < 5 && t < .24) return add(q, 'house', 9 + r * 14);
    const list = Math.max(q.w, q.d) > size * 1.35 ? ['tower', 'slab', 'wedge', 'stack', 'mega', 'mega'] : size > 7 ? ['tower', 'mega', 'twist', 'stack', 'round', 'mono', 'twins', 'halo', 'port', 'bulb'] : ['tower', 'slab', 'wedge', 'stack', 'mega', 'halo', 'round'];
    add(q, list[(next() * list.length) | 0], size < 5.4 ? tall * .75 : tall);
  };
  // 터를 먼저 다 잡고, 옆 건물과 길에 닿을 때까지 네 변을 조금씩 넓힌 다음에 세운다. 그래서 빈틈이 골목만 남는다.
  const plots = [], claim = (q, under = false) => { taken.push(q); plots.push({ q, under }); };
  const grow = () => { for (let n = 0, moved = true; n < 26 && moved; n++) { moved = false; for (const { q, under } of plots) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const w = q.w + Math.abs(u) * .25, d = q.d + Math.abs(v) * .25; if (Math.max(w, d) > (under ? 5 : 10.5) || Math.max(w, d) > Math.min(w, d) * 2.1) continue;
    const big = boxOf(q.cx + (u * q.fz + v * q.fx) * .25, q.cz + (-u * q.fx + v * q.fz) * .25, [q.fx, q.fz], w, d), i = taken.indexOf(q); taken.splice(i, 1); const ok = free(big, under); taken.push(q); if (ok) { Object.assign(q, big); moved = true; } } } };
  for (const way of inner) for (const side of [1, -1]) for (let s = 2; s < way.length - 4;) {
    let done = 0; // s는 다음 건물의 왼쪽 모서리
    for (const w of [5.2 + next() * 3.6, 4.9, 3.6]) { alongWay(way, s + w, at); const rx = Math.cos(at.yaw) * side, rz = -Math.sin(at.yaw) * side, d = Math.max(3.2, w * (.75 + next() * .4)), back = SIDEWALK + .3 + next() * 1.2 + d, q = boxOf(at.x + rx * back, at.z + rz * back, [-rx, -rz], w, d); if (free(q)) { claim(q); done = w; break; } }
    s += done ? done * 2 + ALLEY : 1.5;
  }
  for (const sizes of [[8.4, 6.8, 5.6, 4.8, 4.1], [3.5, 2.9, 2.3], [2.3, 1.9]]) {
  grow();
  for (const size of sizes) for (let z = LIGHT.z - LIGHT.reach; z < LIGHT.z + LIGHT.reach; z += 2.5) for (let x = LIGHT.x - LIGHT.reach; x < LIGHT.x + LIGHT.reach; x += 2.5) {
    if (lightGap(x, z) > -9 || roadDistance(x, z) < SIDEWALK + size * .7) continue; const px = x + next() * 2, pz = z + next() * 2;
    let way = null, best = Infinity; for (const h of roadHits(px, pz)) if (h.d < best) { best = h.d; way = h; } const yaw = way ? alongWay(way.way, way.s, at).yaw + (way.v < 0 ? 0 : Math.PI) : next() * 6.28;
    const q = boxOf(px, pz, [Math.cos(yaw), -Math.sin(yaw)], size, size * (.8 + next() * .25)); if (free(q)) claim(q); else if (size < 4 && free(q, true)) claim(q, true);
  }
  }
  for (const { q, under } of plots) under ? add(q, 'house', 6 + next() * 3.4) : place(q);
  // 건물과 건물을 잇는 하늘 다리. 길 위를 건너가고, 다른 건물이나 고가도로를 뚫지 않는 곳에만 놓는다. 한 건물에 높이를 달리해 셋까지 건다.
  const tall = lightList.filter((b) => !b.venue && ['tower', 'mega', 'slab', 'round', 'mono', 'stack', 'halo', 'twins', 'wedge'].includes(b.kind) && b.H > 30), used = new Map(), hung = []; let n = 0;
  for (const a of tall) for (const b of tall) {
    if (n > 46 || a === b || (used.get(a) ?? 0) > 2 || (used.get(b) ?? 0) > 2 || hung.some((h) => h.a === b && h.b === a || h.a === a && h.b === b)) continue; const dx = b.cx - a.cx, dz = b.cz - a.cz, l = Math.hypot(dx, dz); if (l < 16 || l > 46) continue;
    const y = Math.round(Math.min(13 + ((n * 17) % 47), Math.min(a.H, b.H) * .56 - 6)); if (y < 12) continue; const f = [dz / l, -dx / l], cx = (a.cx + b.cx) / 2, cz = (a.cz + b.cz) / 2, half = l / 2 - Math.min(a.spec.w, a.spec.d, b.spec.w, b.spec.d) * .7, q = boxOf(cx, cz, f, half, 2);
    if (lightList.some((o) => o !== a && o !== b && !o.hang && o.H > y - 2 && crowded(q, boxOf(o.cx, o.cz, o.face, o.spec.w, o.spec.d), .5))) continue;
    if (hung.some((h) => Math.abs(h.y - y) < 7 && crowded(q, h.q, 1)) || y < 28 && [-1, -.5, 0, .5, 1].some((u) => highwayGap(cx + u * half * f[1], cz - u * half * f[0]) < 3)) continue; hung.push({ a, b, q, y });
    lightList.push(raise({ cx, cz, floor: LIGHT.floor, kind: 'bridge', w: half, d: 1.7, H: y, seed: 40 + n, face: f, extra: { light: true, hang: true } })); used.set(a, (used.get(a) ?? 0) + 1); used.set(b, (used.get(b) ?? 0) + 1); n++;
  }
}
// 도시 안의 길만. 바깥으로 나가는 길은 뺀다.
function lightWays() { return ROADS.filter((w) => w.from === 7 && w.to === 7); }
export const LIGHT_BUILDINGS = lightList;
// (x,z)에 땅에서부터 선 건물이 있는가. pad만큼 넉넉하게 본다.
export const lightBuilt = (x, z, pad = 0) => lightList.some((b) => { if (b.hang) return false; const dx = x - b.cx, dz = z - b.cz; return Math.abs(dx) < b.reach + pad && Math.abs(dz) < b.reach + pad && Math.abs(dx * b.face[1] - dz * b.face[0]) < b.spec.w + pad && Math.abs(dx * b.face[0] + dz * b.face[1]) < b.spec.d + pad; });
export function buildingAt(gen, cx, cz) {
  let cache = caches.get(gen); if (!cache) caches.set(gen, cache = new Map());
  const k = cx + ',' + cz; if (!cache.has(k)) cache.set(k, plan(gen, cx, cz)); return cache.get(k);
}
export function buildingsIn(gen, x0, z0, x1, z1) {
  const out = [], from = (v) => Math.floor((v - REACH - 12) / CELL), to = (v) => Math.floor((v + REACH - 12) / CELL) + 1;
  for (let cz = from(z0); cz <= to(z1); cz++) for (let cx = from(x0); cx <= to(x1); cx++) {
    const b = buildingAt(gen, cx, cz); if (b && b.x + REACH >= x0 && b.x - REACH <= x1 && b.z + REACH >= z0 && b.z - REACH <= z1) out.push(b);
  }
  if (lightGap((x0 + x1) / 2, (z0 + z1) / 2) < Math.max(x1 - x0, z1 - z0) * 1.2 + 12) for (const b of LIGHT_BUILDINGS) if (b.cx + b.reach >= x0 && b.cx - b.reach <= x1 + 1 && b.cz + b.reach >= z0 && b.cz - b.reach <= z1 + 1) out.push(b);
  if (beomGap((x0 + x1) / 2, (z0 + z1) / 2) < Math.max(x1 - x0, z1 - z0) * 1.2 + 12) for (const b of beom().buildings) if (b.cx + b.reach >= x0 && b.cx - b.reach <= x1 + 1 && b.cz + b.reach >= z0 && b.cz - b.reach <= z1 + 1) out.push(b);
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
