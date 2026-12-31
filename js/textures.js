// textures.js — 16×16 타일을 캔버스에 직접 그려 세로 스트립 아틀라스로 합친다.
// 세로 스트립(폭 16, 높이 16*N): 타일 i 는 v ∈ [i/N, (i+1)/N]. UV 계산이 단순.
// NearestFilter + 밉맵 끔 → 마인크래프트 특유의 픽셀 룩.

import { TILES } from './blocks.js';
import { painters as tiles, GLOW_TILES, glows } from './neon-tiles.js';

const TS = 16; // 타일 한 변(px)

// 물결(2026-09-25): 물 칸은 WATER_FRAMES장을 WATER_FRAME_TIME초마다 바꿔 보여 준다(atlas.tick). 예전 그림은 4칸마다
// 가로줄을 그린 고정 그림이라 모든 블록에서 줄이 이어져 바다 전체가 줄무늬로 보였다.
export const WATER_FRAMES = 16;
export const WATER_FRAME_TIME = 0.15; // 초
// 한 장(16×16)의 밝기 단계: 0 바탕 · 1 물결 · 2 물마루. 주기가 16칸의 약수인 물결 셋을 겹쳐 블록 경계에서 무늬가 이어지고,
// 물결마다 장당 위상을 정수배로 돌려 마지막 장 다음이 끊김 없이 첫 장이 된다.
export function waterFrame(k) {
  k = ((k % WATER_FRAMES) + WATER_FRAMES) % WATER_FRAMES;
  const out = new Uint8Array(TS * TS), a = (2 * Math.PI) / TS, p = (2 * Math.PI * k) / WATER_FRAMES;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const v = Math.sin(a * (x + y) + p) + 0.8 * Math.sin(a * (x - y) - p) + 0.35 * Math.sin(a * (2 * x - y) + 2 * p);
    out[x + y * TS] = v > 1.35 ? 2 : v > 0.8 ? 1 : 0;
  }
  return out;
}
// 단계별 색 [r, g, b, 알파(0~255)]. 알파는 수면 깊이 불투명도(world.js)와 곱해진다.
// 밝은 칸의 대비를 낮게 둔다. 밉맵이 없어 멀리서는 무늬가 겹쳐 모아레가 생기므로, 대비가 크면 바다가 점무늬로 보인다.
const WATER_RGBA = [[20, 38, 78, 235], [28, 58, 104, 238], [58, 116, 158, 241]];
function waterImage(ctx, k) {
  const img = ctx.createImageData(TS, TS), f = waterFrame(k);
  for (let i = 0; i < TS * TS; i++) img.data.set(WATER_RGBA[f[i]], i * 4);
  return img;
}
const htmlCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// 물 한 칸만 여기서 그린다. 나머지 그림은 neon-tiles.js에 있다.
const painters = {
  ...tiles,
  water(ctx, y0) { ctx.putImageData(waterImage(ctx, 0), 0, y0); }, // 물결 첫 장. 다음 장부터는 atlas.tick이 바꾼다
};

export function buildAtlas(THREE, createCanvas = htmlCanvas) {
  const N = TILES.length;
  const canvas = createCanvas(TS, TS * N);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const tileIndex = {};
  TILES.forEach((name, i) => {
    tileIndex[name] = i;
    const fn = painters[name];
    if (fn) fn(ctx, i * TS);
    else { ctx.fillStyle = '#f0f'; ctx.fillRect(0, i * TS, TS, TS); } // 누락 시 마젠타
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false; // 세로 스트립 아틀라스: 캔버스 위→아래 = v 0→1 이 되도록(타일 행 정렬)
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  // 빛나는 칸만 남긴 그림. 고화질 재질의 emissiveMap으로 쓴다.
  const glowCanvas = createCanvas(TS, TS * N), glowCtx = glowCanvas.getContext('2d');
  const shine = (name, i) => {
    const img = ctx.getImageData(0, i * TS, TS, TS), d = img.data, on = GLOW_TILES.has(name);
    for (let k = 0; k < d.length; k += 4) { if (!on || !glows(d[k], d[k + 1], d[k + 2])) d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = 255; }
    return img;
  };
  TILES.forEach((name, i) => glowCtx.putImageData(shine(name, i), 0, i * TS));
  const glow = new THREE.CanvasTexture(glowCanvas);
  glow.magFilter = glow.minFilter = THREE.NearestFilter; glow.generateMipmaps = false; glow.flipY = false; glow.colorSpace = THREE.SRGBColorSpace;

  // 물결: 장이 바뀔 때만 물 칸을 새로 그리고 텍스처를 다시 올린다(아틀라스 전체 16×560px, 약 35KB). 매 프레임 부르면 된다.
  const waterY = tileIndex.water * TS;
  // 전광판 벽도 같은 때에 다음 장으로 넘어간다. 장마다 미리 그려 둔다.
  const walls = ['city_green', 'city_purple'].map((name) => { const i = tileIndex[name], y = i * TS, frames = Array.from({ length: WATER_FRAMES }, (_, k) => { painters[name](ctx, y, k); return [ctx.getImageData(0, y, TS, TS), shine(name, i)]; }); painters[name](ctx, y, 0); return { y, frames }; });
  const waterImages = Array.from({ length: WATER_FRAMES }, (_, k) => waterImage(ctx, k));
  let waterShown = 0;
  const tick = (seconds) => {
    const k = Math.floor(seconds / WATER_FRAME_TIME) % WATER_FRAMES;
    if (k === waterShown) return false;
    waterShown = k;
    ctx.putImageData(waterImages[k], 0, waterY);
    for (const w of walls) { ctx.putImageData(w.frames[k][0], 0, w.y); glowCtx.putImageData(w.frames[k][1], 0, w.y); } glow.needsUpdate = true;
    texture.needsUpdate = true;
    return true;
  };
  return { texture, glow, canvas, tileIndex, tileCount: N, tileSize: TS, tick };
}
