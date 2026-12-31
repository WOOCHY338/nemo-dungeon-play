// neon-tiles.js — 사이버펑크 블록 그림(16×16). textures.js가 이 함수들을 불러 아틀라스를 그린다.
// 바탕은 젖은 아스팔트와 콘크리트, 검푸른 강철이고 빛은 하늘색·분홍·노랑 네온 셋뿐이다. 모두 코드로 직접 그린다.
import { mulberry32 } from './noise.js';

const TS = 16;
const FLAT = .4; // 만화처럼 면을 고르게 칠하려고 얼룩을 이만큼만 남긴다
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const css = (c, d = 0) => `rgb(${clamp(c[0] + d)},${clamp(c[1] + d)},${clamp(c[2] + d)})`;
const C = {
  ink: [14, 14, 26], asphalt: [50, 52, 70], asphaltLight: [72, 76, 98], concrete: [92, 94, 116], concreteDark: [62, 63, 82], concreteLight: [126, 130, 154],
  steel: [70, 78, 104], steelLight: [122, 136, 168], steelDark: [36, 40, 60], panel: [32, 35, 54], panelLight: [54, 60, 88],
  cyan: [38, 226, 255], cyanLight: [190, 250, 255], cyanDark: [14, 112, 150], pink: [255, 46, 146], pinkLight: [255, 182, 220], pinkDark: [142, 16, 84],
  yellow: [250, 222, 52], yellowLight: [255, 246, 176], orange: [255, 122, 40], warm: [255, 206, 122],
};
const rect = (ctx, x, y, w, h, c, d = 0) => { ctx.fillStyle = css(c, d); ctx.fillRect(x, y, w, h); };
// 바탕을 칠하고 칸마다 밝기를 조금씩 흩뜨린다.
function grain(ctx, y0, c, amt, seed) {
  const r = mulberry32(seed);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) rect(ctx, x, y0 + y, 1, 1, c, (r() * 2 - 1) * amt * FLAT);
}
function dots(ctx, y0, c, n, seed) { const r = mulberry32(seed); for (let i = 0; i < n; i++) rect(ctx, (r() * TS) | 0, y0 + ((r() * TS) | 0), 1, 1, c); }
// 벽돌 쌓기: 벽돌마다 밝기가 조금 다르고 위쪽 모서리가 밝다.
function bricks(ctx, y0, base, joint, w, h, seed, amt = 9) {
  const r = mulberry32(seed);
  rect(ctx, 0, y0, TS, TS, joint);
  for (let row = 0; row < TS / h; row++) for (let i = -1; i <= TS / w; i++) {
    const x0 = i * w + (row % 2 ? w / 2 : 0), shade = i < 0 ? 0 : (r() * 2 - 1) * amt;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const px = x0 + x; if (px < 0 || px >= TS) continue;
      rect(ctx, px, y0 + row * h + y, 1, 1, base, shade + (y === 0 ? 9 : 0) + (r() * 2 - 1) * 5 * FLAT);
    }
  }
}
// 리벳을 박은 금속판
function plate(ctx, y0, base, light, dark, seed, rivet = true) {
  grain(ctx, y0, base, 6, seed);
  rect(ctx, 0, y0, TS, 1, light); rect(ctx, 0, y0, 1, TS, light);
  rect(ctx, 0, y0 + 15, TS, 1, dark); rect(ctx, 15, y0, 1, TS, dark);
  if (rivet) for (const x of [2, 12]) for (const y of [2, 12]) { rect(ctx, x, y0 + y, 2, 2, dark); rect(ctx, x, y0 + y, 1, 1, light); }
}
// 세로로 선 둥근 관. 가운데가 밝고 양 끝이 어둡다.
function tube(ctx, y0, base, light, dark, seed) {
  const r = mulberry32(seed), shade = [-34, -20, -8, 6, 22, 34, 26, 14, 6, 0, -6, -12, -18, -26, -34, -42];
  for (let x = 0; x < TS; x++) for (let y = 0; y < TS; y++) rect(ctx, x, y0 + y, 1, 1, base, shade[x] + (r() * 2 - 1) * 4);
  for (const y of [0, 14]) { rect(ctx, 0, y0 + y, TS, 2, dark); rect(ctx, 0, y0 + y, TS, 1, base, 10); for (const x of [2, 7, 12]) rect(ctx, x, y0 + y, 1, 1, light); }
}
// 금속 틀에 끼운 빛나는 유리창
function pane(ctx, y0, x, y, w, h, base, light, dark) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rect(ctx, x + i, y0 + y + j, 1, 1, base, (j < h / 2 ? 14 : -14) + (i < 2 ? 12 : 0));
  rect(ctx, x + 1, y0 + y + 1, 1, Math.max(1, h - 4), light); rect(ctx, x, y0 + y + h - 1, w, 1, dark);
}
function ore(ctx, y0, c, light, seed) {
  painters.stone(ctx, y0); const r = mulberry32(seed);
  for (let i = 0; i < 6; i++) { const x = 1 + ((r() * 12) | 0), y = 1 + ((r() * 12) | 0); rect(ctx, x, y0 + y, 2, 2, c); rect(ctx, x, y0 + y, 1, 1, light); rect(ctx, x + 1, y0 + y + 2, 1, 1, C.ink); }
}
// 옆면 위쪽에 얹힌 겉흙이나 재
function cap(ctx, y0, c, seed, amt) { const r = mulberry32(seed); for (let x = 0; x < TS; x++) { const h = 3 + ((r() * 3) | 0); for (let y = 0; y < h; y++) rect(ctx, x, y0 + y, 1, 1, c, (r() * 2 - 1) * amt); rect(ctx, x, y0 + h, 1, 1, C.ink, 14); } }

// 검은 화면에 켜진 점. rows의 글자 하나가 한 칸이다.
function pixels(ctx, y0, rows, map, ox = 0, oy = 0) { rows.forEach((row, y) => [...row].forEach((k, x) => { if (map[k]) rect(ctx, ox + x, y0 + oy + y, 1, 1, map[k]); })); }
// 회로: 꺾이는 가는 선과 끝점
function traces(ctx, y0, c, end, seed, n = 4) { const r = mulberry32(seed); for (let i = 0; i < n; i++) { let x = 1 + ((r() * 14) | 0), y = 1 + ((r() * 14) | 0); const a = 3 + ((r() * 5) | 0), b = 2 + ((r() * 5) | 0); for (let k = 0; k < a; k++) rect(ctx, (x + k) % 16, y0 + y, 1, 1, c); x = (x + a) % 16; for (let k = 0; k < b; k++) rect(ctx, x, y0 + (y + k) % 16, 1, 1, c); rect(ctx, x, y0 + (y + b) % 16, 1, 1, end); } }

export const painters = {
  // ── 땅: 젖은 포장길, 콘크리트 ──
  grass_top(ctx, y0) { bricks(ctx, y0, [70, 74, 94], [42, 44, 62], 8, 8, 23, 7); const r = mulberry32(31); for (let i = 0; i < 5; i++) rect(ctx, (r() * 14) | 0, y0 + ((r() * 16) | 0), 2, 1, [88, 104, 134]); dots(ctx, y0, [54, 92, 116], 5, 37); },
  grass_side(ctx, y0) { grain(ctx, y0, C.concreteDark, 9, 11); rect(ctx, 0, y0 + 9, TS, 1, C.ink, 20); cap(ctx, y0, [74, 78, 98], 53, 6); rect(ctx, 0, y0 + 1, TS, 1, C.cyanDark); },
  grass_side_snow(ctx, y0) { grain(ctx, y0, C.concreteDark, 9, 11); cap(ctx, y0, [184, 198, 226], 601, 6); },
  dirt(ctx, y0) { grain(ctx, y0, [62, 58, 74], 14, 11); dots(ctx, y0, C.ink, 14, 7); dots(ctx, y0, C.steelLight, 6, 9); },
  stone(ctx, y0) { bricks(ctx, y0, C.concrete, C.concreteDark, 16, 8, 71, 6); dots(ctx, y0, [78, 80, 100], 10, 83); },
  cobblestone(ctx, y0) { bricks(ctx, y0, [82, 86, 108], [50, 52, 72], 4, 4, 97, 10); },
  sand(ctx, y0) { grain(ctx, y0, [140, 134, 146], 8, 131); dots(ctx, y0, [112, 108, 124], 14, 133); dots(ctx, y0, C.cyanDark, 3, 135); },
  gravel(ctx, y0) { grain(ctx, y0, C.asphalt, 14, 269); dots(ctx, y0, C.ink, 12, 271); dots(ctx, y0, C.steelLight, 9, 279); dots(ctx, y0, C.pinkDark, 3, 273); },
  snow(ctx, y0) { grain(ctx, y0, [188, 202, 230], 5, 251); dots(ctx, y0, [164, 180, 214], 10, 257); },
  bedrock(ctx, y0) { plate(ctx, y0, C.steelDark, C.steel, C.ink, 281); },
  // ── 건물 바깥벽 ──
  sandstone_top(ctx, y0) { grain(ctx, y0, C.concreteLight, 7, 137); },
  sandstone_side(ctx, y0) { grain(ctx, y0, C.concreteLight, 6, 139); for (const y of [4, 12]) rect(ctx, 0, y0 + y, TS, 1, C.concreteDark); },
  cut_sandstone(ctx, y0) { plate(ctx, y0, C.steel, C.steelLight, C.steelDark, 421, false); rect(ctx, 3, y0 + 3, 10, 10, C.steelDark); rect(ctx, 4, y0 + 4, 9, 9, C.steel, -8); rect(ctx, 6, y0 + 8, 5, 1, C.steelLight); },
  brick(ctx, y0) { bricks(ctx, y0, [96, 62, 84], [48, 34, 54], 8, 4, 233, 12); },
  stonebricks(ctx, y0) { bricks(ctx, y0, [84, 86, 110], [52, 54, 74], 16, 16, 411, 5); rect(ctx, 0, y0 + 7, TS, 1, [66, 68, 90]); for (const x of [2, 12]) rect(ctx, x, y0 + 2, 1, 1, C.steelLight); },
  sea_bricks(ctx, y0) { plate(ctx, y0, [44, 82, 104], [82, 134, 156], [24, 46, 66], 733); traces(ctx, y0, [70, 128, 150], C.cyan, 739, 2); },
  basalt(ctx, y0) { plate(ctx, y0, C.panel, C.panelLight, C.ink, 701, false); traces(ctx, y0, [76, 62, 96], C.pink, 709, 3); },
  // ── 나무 대신 전선 기둥과 홀로그램 나무 ──
  log_side(ctx, y0) { tube(ctx, y0, C.steel, C.steelLight, C.ink, 157); rect(ctx, 0, y0 + 6, TS, 2, C.cyan); rect(ctx, 5, y0 + 6, 3, 1, C.cyanLight); },
  spruce_log_side(ctx, y0) { tube(ctx, y0, C.panelLight, C.steelLight, C.ink, 617); rect(ctx, 0, y0 + 6, TS, 2, C.pink); rect(ctx, 5, y0 + 6, 3, 1, C.pinkLight); },
  log_top(ctx, y0) { painters._mouth(ctx, y0, C.steel, C.steelLight, C.cyanDark); },
  spruce_log_top(ctx, y0) { painters._mouth(ctx, y0, C.panelLight, C.steelLight, C.pinkDark); },
  _mouth(ctx, y0, base, light, dark) { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const d = Math.hypot(x - 7.5, y - 7.5); rect(ctx, x, y0 + y, 1, 1, d < 4 ? C.ink : d < 5 ? dark : d < 7 ? light : base); } },
  leaves(ctx, y0) { painters._holo(ctx, y0, [20, 44, 66], C.cyanDark, C.cyan, 181); },
  leaves_spruce(ctx, y0) { painters._holo(ctx, y0, [54, 22, 58], C.pinkDark, C.pink, 631); },
  _holo(ctx, y0, base, mid, light, seed) { const r = mulberry32(seed); rect(ctx, 0, y0, TS, TS, base); for (let y = 0; y < TS; y += 4) for (let x = 0; x < TS; x += 4) { const v = r(); if (v < .5) rect(ctx, x, y0 + y, 3, 3, mid); else if (v < .66) { rect(ctx, x, y0 + y, 3, 3, mid); rect(ctx, x + 1, y0 + y + 1, 1, 1, light); } } },
  planks(ctx, y0) { grain(ctx, y0, C.steel, 6, 211); for (let y = 0; y < TS; y += 4) { rect(ctx, 0, y0 + y, TS, 1, C.steelDark); for (let x = (y / 4) % 2 ? 2 : 6; x < TS; x += 8) rect(ctx, x, y0 + y + 2, 3, 1, C.steelLight); } },
  // ── 유리·광물 ──
  glass(ctx, y0) { ctx.clearRect(0, y0, TS, TS); ctx.fillStyle = 'rgba(90,220,255,.18)'; ctx.fillRect(1, y0 + 1, 14, 14); for (const [x, y, w, h] of [[0, 0, 16, 1], [0, 15, 16, 1], [0, 0, 1, 16], [15, 0, 1, 16]]) rect(ctx, x, y0 + y, w, h, C.cyan); },
  ice(ctx, y0) { grain(ctx, y0, [124, 160, 206], 5, 647); for (let i = 3; i < 12; i++) rect(ctx, i, y0 + 14 - i, 2, 1, [204, 232, 255]); for (const [x, y, w, h, c] of [[0, 0, 16, 1, C.steelLight], [0, 0, 1, 16, C.steelLight], [0, 15, 16, 1, C.steelDark], [15, 0, 1, 16, C.steelDark]]) rect(ctx, x, y0 + y, w, h, c); },
  diamond(ctx, y0) { plate(ctx, y0, C.panel, C.steelLight, C.ink, 307, false); pane(ctx, y0, 3, 3, 10, 10, C.cyan, C.cyanLight, C.cyanDark); },
  gold(ctx, y0) { plate(ctx, y0, C.panel, C.steelLight, C.ink, 311, false); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (y > 4 && y < 11 && (x + y) % 8 < 4) rect(ctx, x, y0 + y, 1, 1, C.yellow); },
  coal_ore(ctx, y0) { ore(ctx, y0, C.ink, C.steel, 661); }, iron_ore(ctx, y0) { ore(ctx, y0, C.steelLight, C.cyanLight, 673); }, gold_ore(ctx, y0) { ore(ctx, y0, C.yellow, C.yellowLight, 677); },
  redstone_ore(ctx, y0) { ore(ctx, y0, C.pink, C.pinkLight, 683); }, diamond_ore(ctx, y0) { ore(ctx, y0, C.cyan, C.cyanLight, 691); },
  coral(ctx, y0) { plate(ctx, y0, C.panel, C.steelLight, C.ink, 743, false); for (const x of [2, 7, 12]) { rect(ctx, x, y0 + 2, 2, 12, C.pink); rect(ctx, x, y0 + 3, 1, 8, C.pinkLight); } },
  // 용암 돌 → 달아오른 회로판
  magma(ctx, y0) { grain(ctx, y0, [52, 26, 36], 8, 719); traces(ctx, y0, C.orange, C.yellow, 721, 6); },
  table_top(ctx, y0) { plate(ctx, y0, C.panel, C.steelLight, C.ink, 723); pane(ctx, y0, 4, 4, 8, 8, C.cyan, C.cyanLight, C.cyanDark); },
  table_side(ctx, y0) { plate(ctx, y0, C.panel, C.steelLight, C.ink, 727); rect(ctx, 3, y0 + 4, 10, 1, C.cyan); },
  furnace(ctx, y0) { plate(ctx, y0, C.panel, C.steelLight, C.ink, 431); for (let y = 4; y < 13; y += 3) { rect(ctx, 3, y0 + y, 10, 2, C.ink); rect(ctx, 4, y0 + y, 1, 1, C.cyan); rect(ctx, 11, y0 + y, 1, 1, y === 7 ? C.pink : C.yellow); } },
  // ── 도시에만 쓰는 블록 ──
  // 불 켜진 창과 꺼진 창이 섞인 아파트 벽. 오른쪽 아래에는 실외기가 달렸다.
  city_window(ctx, y0) { grain(ctx, y0, [52, 54, 76], 6, 811); const w = [C.warm, C.panel, C.cyan, [176, 255, 92], C.warm, C.warm, C.pink, C.panel]; [[1, 1], [6, 1], [11, 1], [1, 6], [6, 6], [11, 6], [1, 11], [6, 11]].forEach(([x, y], i) => { rect(ctx, x, y0 + y, 4, 4, C.ink); rect(ctx, x, y0 + y, 4, 3, w[i], w[i] === C.panel ? 0 : -18); }); rect(ctx, 11, y0 + 11, 4, 4, C.steelLight); rect(ctx, 12, y0 + 12, 2, 2, C.ink); },
  // 태양광판
  city_roof(ctx, y0) { grain(ctx, y0, [30, 40, 72], 6, 821); for (let k = 0; k < TS; k += 8) { rect(ctx, k, y0, 1, TS, C.steelLight, -20); rect(ctx, 0, y0 + k, TS, 1, C.steelLight, -20); } for (const x of [4, 12]) rect(ctx, x, y0, 1, TS, [44, 58, 98]); },
  // 층 사이를 두르는 네온 띠
  city_brass(ctx, y0) { plate(ctx, y0, C.panel, C.panelLight, C.ink, 831, false); rect(ctx, 0, y0 + 6, TS, 4, C.cyanDark); rect(ctx, 0, y0 + 7, TS, 2, C.cyan); },
  // 환풍기
  city_gear(ctx, y0) { plate(ctx, y0, C.steel, C.steelLight, C.steelDark, 841); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy); if (d < 6) rect(ctx, x, y0 + y, 1, 1, d < 1.5 ? C.pink : Math.sin(Math.atan2(dy, dx) * 4 + d * .5) > .2 ? C.steelLight : C.ink); } },
  // 전광판 두 가지: 막대그래프와 글자 줄
  city_green(ctx, y0, k = 0) { rect(ctx, 0, y0, TS, TS, [8, 26, 48]); for (let i = 0; i < 5; i++) { const n = 7 + Math.round(Math.sin(i * 1.9 + k / 8 * Math.PI) * 4 + Math.sin(i * 4.1 - k / 8 * Math.PI) * 2); rect(ctx, i * 3 + 1, y0 + 14 - n, 2, n, C.cyanDark); rect(ctx, i * 3 + 1, y0 + 13 - n, 2, 2, C.cyan); } rect(ctx, 0, y0 + 15, TS, 1, C.cyanDark); },
  city_purple(ctx, y0, k = 0) { rect(ctx, 0, y0, TS, TS, [38, 10, 42]); const r = mulberry32(853); for (let x = 1; x < TS; x += 5) { const from = (r() * 16) | 0; for (let i = 0; i < 9; i++) rect(ctx, x, y0 + (from + i + k) % 16, 2, 1, i === 8 ? C.pinkLight : i > 4 ? C.pink : C.pinkDark); } },
};
// 스스로 빛나는 색인가. 밤과 던전에서 네온과 창문이 밝게 남는다(고화질).
export const GLOW_TILES = new Set(['log_side', 'spruce_log_side', 'leaves', 'leaves_spruce', 'diamond', 'gold', 'diamond_ore', 'redstone_ore', 'gold_ore', 'coral', 'magma', 'basalt', 'sea_bricks', 'furnace', 'table_top', 'table_side', 'city_window', 'city_green', 'city_purple', 'city_brass', 'city_gear']);
export const glows = (r, g, b) => { const hi = Math.max(r, g, b); return hi > 120 && (hi - Math.min(r, g, b)) / hi > .5; };
