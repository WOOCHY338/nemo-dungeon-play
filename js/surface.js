// surface.js — 땅과 벽의 잔무늬 한 장. 한 번 읽으면 네 가지가 같이 나오게 묶어서 느린 컴퓨터에서도 가볍다.
// 빨강·초록: 울퉁불퉁한 방향(노멀 맵, 금 포함), 파랑: 거칠기 맵, 알파: 얼룩(바닥 노이즈). 가로세로가 끊김 없이 이어진다.
import * as T from '../lib/three.module.js';
const N = 128;
const hash = (x, y, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
// period칸마다 되풀이되는 부드러운 노이즈
function noise(u, v, period, k) {
  const x = u * period, y = v * period, X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), at = (i, j) => hash(mod(X + i, period), mod(Y + j, period), k);
  return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
}
const fbm = (u, v, period, k) => { let sum = 0, a = .5; for (let i = 0; i < 4; i++, period *= 2, a *= .5) sum += a * noise(u, v, period, k + i); return sum / .9375; };
// 조각난 무늬의 경계까지의 거리. 0에 가까우면 금이 간 자리다.
function crack(u, v, period, k) {
  const x = u * period, y = v * period, X = Math.floor(x), Y = Math.floor(y); let near = 9, next = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const px = X + i + hash(mod(X + i, period), mod(Y + j, period), k), py = Y + j + hash(mod(X + i, period), mod(Y + j, period), k + 1), d = Math.hypot(px - x, py - y); if (d < near) { next = near; near = d; } else if (d < next) next = d; }
  return next - near;
}
export function surfaceData(size = N) {
  const h = new Float32Array(size * size), gap = new Float32Array(size * size), out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, bend = (fbm(u, v, 8, 40) - .5) * .06, c = crack(u + bend, v - bend, 5, 70), open = noise(u, v, 4, 90) > .42 ? 1 : 0;
    gap[y * size + x] = open * Math.max(0, 1 - c / .05); h[y * size + x] = fbm(u, v, 16, 1) * .7 + noise(u, v, 64, 9) * .3 - gap[y * size + x] * .8;
  }
  const at = (x, y) => h[mod(y, size) * size + mod(x, size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, dx = (at(x - 1, y) - at(x + 1, y)) * 2.2, dy = (at(x, y - 1) - at(x, y + 1)) * 2.2, l = Math.hypot(dx, dy, 1), u = x / size, v = y / size;
    out[i * 4] = Math.round((dx / l * .5 + .5) * 255); out[i * 4 + 1] = Math.round((dy / l * .5 + .5) * 255);
    out[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, (fbm(u, v, 6, 20) - .5) * 1.9 + .5 + gap[i] * .4)) * 255); // 낮으면 젖은 듯 매끈하다
    out[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, (fbm(u, v, 5, 30) - .5) * 1.7 + .5)) * 255);
  }
  return out;
}
export function surfaceTexture() {
  const map = new T.DataTexture(surfaceData(), N, N, T.RGBAFormat); map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true; return map;
}
// 블록마다 [빛이 스며드는 정도(표면 아래 산란), 거칠기, 울퉁불퉁한 정도]. 0~1이고, 고화질 재질만 읽는다.
import * as B from './blocks.js';
const KIND = new Map();
const put = (value, ...ids) => ids.forEach((id) => KIND.set(id, value));
put([1, .8, .25], B.LEAVES, B.SPRUCE_LEAVES); put([.3, .7, .35], B.SNOW, B.SNOW_GRASS); put([.55, .12, .2], B.ICE); put([.5, .6, .5], B.CORAL); put([0, .05, 0], B.GLASS);
put([.12, .95, .85], B.GRASS); put([0, .95, .9], B.DIRT, B.SAND, B.GRAVEL); put([0, .75, 1], B.STONE, B.COBBLE, B.BRICK, B.BEDROCK); put([0, .5, .9], B.BASALT, B.SEA_BRICKS, B.SANDSTONE);
put([0, .38, .7], B.STONE_BRICKS, B.CUT_SANDSTONE, B.PLANKS); put([0, .1, .08], B.CITY_WINDOW); put([0, .3, .25], B.CITY_ROOF, B.CITY_BRASS, B.CITY_GEAR, B.CITY_GREEN, B.CITY_PURPLE);
export const surfaceKind = (id) => KIND.get(id) ?? [0, .7, .6];
