// world.js — 복셀 월드: 청크 저장 · 면 컬링 메싱(+AO) · 청크 스트리밍.
// 지형/바이옴/동굴/나무 생성은 순수 모듈 worldgen.js로 분리(THREE 비의존·node 테스트 가능).
import { unpack } from './pack.js';
import { lift } from '../shared/pavement.js';
import { WorldGen, CHUNK, HEIGHT, SEA } from './worldgen.js';
import { isPlazaProtected } from './plaza.js';
import { waterLevel, waterHeight, isLiquid } from './blocks.js';
import * as B from './blocks.js';
import { surfaceKind } from './surface.js';
import { useTiles } from './textures.js';
import { SPAN } from './toon-tiles.js';
import { AIR, BEDROCK, BLOCKS, isOpaque, isTransparent, DOORWAY, BUILDING, LEAVES, SPRUCE_LEAVES, GRASS, DIRT, STONE, SAND, SNOW, GRAVEL, SNOW_GRASS, ICE, CORAL, COAL_ORE, IRON_ORE, GOLD_ORE, REDSTONE_ORE, DIAMOND_ORE } from './blocks.js';

export { CHUNK, HEIGHT, SEA }; // main.js 등에서 import해 사용(예: 안개 거리 계산)

const VOL = CHUNK * CHUNK * HEIGHT;
const li = (x, y, z) => x + z * CHUNK + y * CHUNK * CHUNK; // 청크 로컬 인덱스
const key = (cx, cz) => cx + ',' + cz;

class Chunk {
  constructor(cx, cz, data = new Uint8Array(VOL)) {
    this.cx = cx; this.cz = cz;
    this.data = data;    // 일꾼이 만들어 줄 청크는 받을 때까지 null이다
    this.generated = false;
    this.dirty = true;
    this.version = 0;
    this.mesh = null;   // 불투명
    this.tmesh = null;  // 투명(물·유리)
    this.pool = -1;     // 물 높이. 물이 없으면 -1
    this.top = -1;      // 이 위로는 모두 공기. 다 만든 뒤 처음 쓸 때 잰다
  }
  get(x, y, z) { return this.data[li(x, y, z)]; }
  set(x, y, z, v) { this.data[li(x, y, z)] = v; if (v !== AIR && this.top >= 0 && y > this.top) this.top = y; }
  // 가장 높은 블록의 높이. 빈 하늘을 훑지 않게 해 준다.
  roof() {
    if (this.top >= 0) return this.top;
    let i = this.data.length - 1; while (i > 0 && this.data[i] === AIR) i--;
    const top = (i / (CHUNK * CHUNK)) | 0; if (this.generated) this.top = top; return top;
  }
}

// 면 정의(THREE.js voxel 예제 검증 테이블): dir=법선, kind=타일 종류, corners=꼭짓점(pos+uv)
// 인덱스 패턴 (n,n+1,n+2, n+2,n+1,n+3) 와 짝을 이뤄 바깥쪽이 정면이 된다.
const FACES = [
  { dir: [-1, 0, 0], kind: 'side', corners: [{ pos: [0, 1, 0], uv: [0, 1] }, { pos: [0, 0, 0], uv: [0, 0] }, { pos: [0, 1, 1], uv: [1, 1] }, { pos: [0, 0, 1], uv: [1, 0] }] },
  { dir: [1, 0, 0], kind: 'side', corners: [{ pos: [1, 1, 1], uv: [0, 1] }, { pos: [1, 0, 1], uv: [0, 0] }, { pos: [1, 1, 0], uv: [1, 1] }, { pos: [1, 0, 0], uv: [1, 0] }] },
  { dir: [0, -1, 0], kind: 'bottom', corners: [{ pos: [1, 0, 1], uv: [1, 0] }, { pos: [0, 0, 1], uv: [0, 0] }, { pos: [1, 0, 0], uv: [1, 1] }, { pos: [0, 0, 0], uv: [0, 1] }] },
  { dir: [0, 1, 0], kind: 'top', corners: [{ pos: [0, 1, 1], uv: [1, 1] }, { pos: [1, 1, 1], uv: [0, 1] }, { pos: [0, 1, 0], uv: [1, 0] }, { pos: [1, 1, 0], uv: [0, 0] }] },
  { dir: [0, 0, -1], kind: 'side', corners: [{ pos: [1, 0, 0], uv: [0, 0] }, { pos: [0, 0, 0], uv: [1, 0] }, { pos: [1, 1, 0], uv: [0, 1] }, { pos: [0, 1, 0], uv: [1, 1] }] },
  { dir: [0, 0, 1], kind: 'side', corners: [{ pos: [0, 0, 1], uv: [0, 0] }, { pos: [1, 0, 1], uv: [1, 0] }, { pos: [0, 1, 1], uv: [0, 1] }, { pos: [1, 1, 1], uv: [1, 1] }] },
];
// 면별 고정 밝기(top 밝고 bottom 어둡게) — 마인크래프트식 음영을 버텍스 컬러에 굽는다.
// 고화질 조명(lighting.js)은 이 값으로 나눠 AO×하늘빛만 되찾는다.
export const FACE_SHADE = [0.62, 0.62, 0.5, 1.0, 0.8, 0.8];
const AO_LEVELS = [0.5, 0.7, 0.86, 1.0]; // 가려진 정도 0~3
// 면별 접선 축(법선이 아닌 두 축) — AO 샘플용
const TANGENTS = [[1, 2], [1, 2], [0, 2], [0, 2], [0, 1], [0, 1]];
// 하늘을 막는 블록 아래로 depth칸 들어간 곳의 밝기(동굴이 어둡다). 메싱·캐릭터·손이 같은 값을 쓴다.
export const skyShade = (depth) => (depth <= 0 ? 1 : Math.max(0.22, 1 - depth * 0.085));
const blocksSky = (b) => b !== AIR && isOpaque(b) && b !== LEAVES && b !== SPRUCE_LEAVES;

// 물 깊이 색: 수면 꼭짓점 색에 굽는다(매 프레임 비용 없음, 기본 화질에서도 보인다). 얕은 곳은 밝고 바닥이 비치며,
// 깊은 곳은 짙은 파랑으로 바닥을 가린다. 값은 r·g·b 배수와 불투명도(텍스처 알파에 곱한다).
// 깊이는 그 칸부터 아래로 이어진 물 칸 수(최대 WATER_DEPTH_MAX)이고, 윗면 모서리는 닿은 네 열의 평균을 쓴다.
const WATER_DEPTH_MAX = 8;
const WATER_SHALLOW = [1.0, 1.75, 1.0, 0.62];
const WATER_DEEP = [0.45, 0.55, 0.75, 1.0];
const _tint = [0, 0, 0, 0];
function waterTint(depth) {
  const x = Math.min(1, Math.max(0, (depth - 0.5) / 6.5)), t = x * x * (3 - 2 * x);
  for (let i = 0; i < 4; i++) _tint[i] = WATER_SHALLOW[i] + (WATER_DEEP[i] - WATER_SHALLOW[i]) * t;
  return _tint;
}

// 블록 id로 바로 찾는 표. 메싱 안쪽 고리에서 객체 조회를 없앤다.
const table = (f) => Float32Array.from({ length: 256 }, (_, id) => Number(f(id)));
const OPAQUE = Uint8Array.from(table(isOpaque)), TRANSP = Uint8Array.from(table(isTransparent)), BLOCK_SKY = Uint8Array.from(table(blocksSky));
const WATER_LEVEL = Uint8Array.from(table(waterLevel)), WATER_HEIGHT = table(waterHeight);
// 고화질 재질이 읽는 표면 성질 세 바이트(surface.js). 맨 앞 바이트는 물속 바닥(또는 물)이면 255다.
const KIND = Uint8Array.from({ length: 256 * 3 }, (_, i) => Math.round(surfaceKind((i / 3) | 0)[i % 3] * 255));
// 둥글게 깎아 그리는 블록: 땅과 나뭇잎. 건물에 닿은 모서리는 그대로 두어 틈이 생기지 않는다. 부딪히는 자리는 바뀌지 않는다.
const NATURAL = [GRASS, DIRT, STONE, SAND, SNOW, GRAVEL, SNOW_GRASS, ICE, CORAL, LEAVES, SPRUCE_LEAVES, COAL_ORE, IRON_ORE, GOLD_ORE, REDSTONE_ORE, DIAMOND_ORE], MADE = [B.COBBLE, B.STONE_BRICKS, B.BRICK, B.BASALT, B.MAGMA, B.SEA_BRICKS, B.SANDSTONE, B.CUT_SANDSTONE, B.PLANKS, B.LOG, B.GOLD];
const SOFT = Uint8Array.from(table((id) => NATURAL.includes(id) ? 1 : MADE.includes(id) ? 2 : 0)); // 2는 사람이 쌓은 돌: 조금만 깎는다
const ROUND = 1.42, TRIM = .8, _soft = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, pick: 0, moved: false };
// 꼭짓점 하나의 새 자리와 법선, 그 자리에 가장 많은 땅(pick)을 정한다. base는 둘레 여덟 칸 가운데 가장 작은 칸이다.
// 자연의 땅은 둘레 4×4×4칸에 땅이 찬 정도를 부드럽게 재서, 반이 차는 면까지 옮긴다. 그래서 계단이 이어진 비탈은 매끈한 언덕이 된다.
// 사람이 쌓은 돌은 둘레 여덟 칸만 보고 모서리를 조금 깎는다. 건물에 닿은 모서리는 움직이지 않는다.
const SIDE = 0, SPREAD = [1, 3, 3, 1], SLOPE = [-1, -1, 1, 1], _seen = new Uint8Array(256);
function soften(pad, base, wild) {
  let n = 0, x = 0, y = 0, z = 0, made = 0, hard = false, best = 0, most = 0; _soft.pick = 0; _soft.moved = false;
  for (let k = 0; k < 8; k++) {
    const i = base + (k & 1) + (k & 2 ? LAYER : 0) + (k & 4 ? PAD : 0), id = pad[i]; if (!OPAQUE[id]) continue; if (!SOFT[id]) { hard = true; continue; }
    if (SOFT[id] === 2) made++; n++; x += k & 1 ? 1 : -1; y += k & 2 ? 1 : -1; z += k & 4 ? 1 : -1;
    if (OPAQUE[pad[i + LAYER]] && OPAQUE[pad[i + 1]] && OPAQUE[pad[i - 1]] && OPAQUE[pad[i + PAD]] && OPAQUE[pad[i - PAD]]) continue;
    const c = (_seen[id] += 1 + (OPAQUE[pad[i + LAYER]] ? 0 : 2)); if (c > most || c === most && id > best) { most = c; best = id; }
  }
  for (let k = 0; k < 8; k++) _seen[pad[base + (k & 1) + (k & 2 ? LAYER : 0) + (k & 4 ? PAD : 0)]] = 0;
  if ((made < n || wild) && best) _soft.pick = best; // 모두 쌓은 돌이면 저마다 제 무늬를 지킨다. 던전(wild)의 섞인 벽돌은 서로 이어 붙인다
  if (hard || !n) return;
  const l = Math.hypot(x, y, z), flat = l < .5 || n === 4 && Math.abs(x) + Math.abs(y) + Math.abs(z) === 4;
  if (made && (flat || made === n)) { if (n === 8 || flat) return; const k = (.5 - n / 8) * TRIM / l; _soft.x = x * k; _soft.y = y * k; _soft.z = z * k; _soft.nx = -x / l; _soft.ny = -y / l; _soft.nz = -z / l; _soft.moved = true; return; }
  let d = 0, gx = 0, gy = 0, gz = 0; const from = base - 1 - LAYER - PAD;
  for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const row = from + j * LAYER + k * PAD, w = SPREAD[j] * SPREAD[k];
    for (let i = 0; i < 4; i++) { const id = pad[row + i]; if (!OPAQUE[id]) continue; if (!SOFT[id]) { hard = true; continue; } const v = w * SPREAD[i]; d += v; gx += v / SPREAD[i] * SLOPE[i]; gy += v / SPREAD[j] * SLOPE[j]; gz += v / SPREAD[k] * SLOPE[k]; } }
  if (hard || best === LEAVES || best === SPRUCE_LEAVES) { if (n === 8 || flat) return; const k = (.5 - n / 8) * (hard ? ROUND : 1.2) / l; _soft.x = x * k; _soft.y = y * k; _soft.z = z * k; _soft.nx = -x / l; _soft.ny = -y / l; _soft.nz = -z / l; _soft.moved = true; return; }
  // d/512는 찬 정도, 기울기는 한 칸에 바뀌는 정도다
  const g = Math.hypot(gx, gy, gz); if (g < 24) return; const t = Math.max(-.62, Math.min(.62, (256 - d) / 512 * (128 / g) * 2.6));
  _soft.nx = -gx / g; _soft.ny = -gy / g; _soft.nz = -gz / g; _soft.x = gx / g * t; _soft.y = gy / g * t; _soft.z = gz / g * t; _soft.moved = true;
}
// 법선에 맞춘 면 밝기. 여섯 방향에서는 FACE_SHADE와 같고 그 사이는 부드럽게 이어진다(lighting.js의 nwBakedShade와 같은 식).
export const normalShade = (x, y, z) => x * x * (x > 0 ? FACE_SHADE[1] : FACE_SHADE[0]) + y * y * (y > 0 ? FACE_SHADE[3] : FACE_SHADE[2]) + z * z * (z > 0 ? FACE_SHADE[5] : FACE_SHADE[4]);
// 메싱용 스냅숏: 청크 둘레 두 칸(RIM), 아래 두 층(기반암)·위 두 층(공기)까지 담은 상자.
const RIM = 2, PAD = CHUNK + RIM * 2, LAYER = PAD * PAD, PAD_VOL = LAYER * (HEIGHT + 4);
const at = (x, y, z) => (x + RIM) + (z + RIM) * PAD + (y + 2) * LAYER;
// 면마다 바깥 칸까지의 거리와, 꼭짓점마다 AO를 재는 두 접선 쪽 칸까지의 거리(위 상자의 칸 번호 차이)
const AXIS = [1, LAYER, PAD];
const FACE_STEP = FACES.map((f) => f.dir[0] * AXIS[0] + f.dir[1] * AXIS[1] + f.dir[2] * AXIS[2]);
const AO_STEP = FACES.map((f, fi) => f.corners.map((c) => TANGENTS[fi].map((t) => (c.pos[t] ? 1 : -1) * AXIS[t])));

// 메시를 만드는 동안 쓰는, 필요한 만큼 자라는 배열. 청크마다 다시 써서 쓰레기를 만들지 않는다.
class MeshBuffer {
  constructor(cs) { this.cs = cs; this.max = 0; this.n = 0; this.ni = 0; this.grow(2048); }
  grow(max) {
    const next = { pos: new Float32Array(max * 3), norm: new Int8Array(max * 4), uv: new Float32Array(max * 2), col: new Float32Array(max * this.cs), kind: new Uint8Array(max * 4), mix: new Uint8Array(max * 4), corner: new Uint8Array(max * 4), idx: new Uint32Array(max * 1.5) };
    for (const k in next) { if (this[k]) next[k].set(this[k]); this[k] = next[k]; }
    this.max = max;
  }
  reset() { this.n = this.ni = 0; return this; }
}

// 지형 재질 옵션(불투명/투명). 고화질 재질(graphics.js)도 같은 옵션에서 만든다.
export function worldMaterialOptions(THREE, atlas) {
  return {
    opaque: { vertexColors: true },
    transparent: { vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide },
  };
}
// 기본 화질 재질. 빛나는 곳은 낮밤과 관계없이 같은 밝기다.
function basicMaterial(THREE, atlas, options, solid) {
  const m = new THREE.MeshBasicMaterial(options);
  m.onBeforeCompile = (shader) => { useTiles(shader, atlas, solid); if (solid) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,nwTexel.rgb,nwTexel.a);'); };
  m.customProgramCacheKey = () => 'nw-tile-' + solid; return m;
}

export class World {
  constructor(THREE, opts) {
    this.THREE = THREE;
    this.scene = opts.scene;
    this.atlas = opts.atlas;
    this.seed = opts.seed >>> 0;
    this.renderDistance = opts.renderDistance ?? 6;

    this.gen = new WorldGen(this.seed);

    this.chunks = new Map();
    this._genJob = null;
    this._meshJob = null;
    this._edited = new Set();
    this._scratch = [];   // 다시 쓰는 메싱 작업 배열
    this._last = null;    // getBlock이 마지막으로 읽은 청크
    this._idle = false;   // 지금 자리에서 만들 청크가 더 없는가
    this._sweep = '';     // 마지막으로 먼 청크를 치운 자리
    this.meshLog = [];    // 바뀐 메시의 상자. graphics.js가 그림자에 닿는 변화인지 보고 비운다
    this._now = opts.now ?? (() => performance.now());
    this.workBudgetMs = opts.workBudgetMs ?? 4;

    // 변경분 오버레이: "cx,cz" -> Map("lx,y,lz" -> id). 청크 생성 시 base 지형 위에 덮어쓴다(멀티플레이/영속).
    this.overlay = new Map();
    this.group = new THREE.Group();
    this.group.matrixWorldAutoUpdate = false; // 청크 메시는 늘 원점에 있어 행렬을 다시 계산할 일이 없다
    this.scene.add(this.group);
    this.meshVersion = 0; // 청크 메시를 만들거나 없앨 때마다 오른다 — 고화질 그림자 맵을 다시 그릴 때를 알린다(graphics.js)

    // 면별 6개 타일 인덱스 사전 계산 (id → [tileIdx×6])
    const ti = this.atlas.tileIndex;
    this.faceTile = {};
    for (const id in BLOCKS) {
      const b = BLOCKS[id];
      this.faceTile[id] = FACES.map((f) => ti[f.kind === 'top' ? b.top : f.kind === 'bottom' ? b.bottom : b.side]);
    }

    const mo = worldMaterialOptions(THREE, this.atlas);
    this.basicMaterials = { opaque: basicMaterial(THREE, this.atlas, mo.opaque, true), transparent: basicMaterial(THREE, this.atlas, mo.transparent, false) };
    this.matOpaque = this.basicMaterials.opaque;
    this.matTransparent = this.basicMaterials.transparent;

    this.pcx = 0; this.pcz = 0;
    this._buildOffsets();
  }

  // 화질 전환: 재질 묶음을 바꾸고 이미 만든 청크 메시에도 적용한다. null이면 기본 재질.
  useMaterials(set) {
    const m = set || this.basicMaterials;
    this.matOpaque = m.opaque;
    this.matTransparent = m.transparent;
    for (const c of this.chunks.values()) {
      if (c.mesh) c.mesh.material = m.opaque;
      if (c.tmesh) c.tmesh.material = m.transparent;
    }
  }

  _buildOffsets() {
    const R = this.renderDistance + 1;
    const offs = [];
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++)
        offs.push([dx, dz, dx * dx + dz * dz]);
    offs.sort((a, b) => a[2] - b[2]);
    this.offsets = offs;
    this._idle = false;
  }

  // ---------- 블록 접근 ----------
  getBlock(wx, wy, wz) {
    if (wy < 0) return BEDROCK;   // 아래쪽은 불투명 취급(바닥면 미생성)
    if (wy >= HEIGHT) return AIR;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    let ch = this._last;
    if (!ch || ch.cx !== cx || ch.cz !== cz) {
      ch = this.chunks.get(key(cx, cz));
      if (!ch || !ch.generated) return AIR;
      this._last = ch;
    }
    return ch.data[li(wx - cx * CHUNK, wy, wz - cz * CHUNK)];
  }
  opaqueAt(wx, wy, wz) { return isOpaque(this.getBlock(wx, wy, wz)); }

  // 그 자리의 하늘빛(0.22~1). 메싱의 스카이라이트와 같은 규칙 — 열에서 하늘을 막는 최상단 블록 기준.
  skyLightAt(wx, wy, wz) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    if (y >= HEIGHT) return 1;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const ch = this.chunks.get(key(cx, cz));
    if (!ch || !ch.generated) return 1;
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    let top = Math.max(y, ch.roof());
    for (; top > y; top--) if (blocksSky(ch.data[li(lx, top, lz)])) break;
    return top > y ? skyShade(top - y) : 1;
  }

  // 발 높이 wy 아래로 maxDown칸 안의 가장 가까운 바닥 윗면 높이(물은 수면). 없으면 null. 친구 캐릭터 발밑 그림자에 쓴다.
  groundBelow(wx, wy, wz, maxDown = 6) {
    const x = Math.floor(wx), z = Math.floor(wz);
    for (let y = Math.floor(wy + 0.25); y >= Math.floor(wy) - maxDown && y >= 0; y--) {
      const id = this.getBlock(x, y, z);
      if (id === AIR) continue;
      const top = y + (isLiquid(id) ? waterHeight(id) : 1);
      if (top <= wy + 0.25) return top;
    }
    return null;
  }

  // 눈에 보이는 바닥. 길 위에서는 매끈한 노면의 높이다. 부딪히는 자리를 따질 때는 groundBelow를 쓴다.
  floorBelow(x, y, z, maxDown = 6) { const g = this.groundBelow(x, y, z, maxDown); return g === null ? null : lift(x, g, z); }

  // 그 칸이 편집(플레이어·서버 저장분)으로 놓인 블록인가 — 지형이 만든 블록과 구별할 때 쓴다(예: 기반암 부수기).
  placedAt(wx, wy, wz) {
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    return this.overlay.get(key(cx, cz))?.has((wx - cx * CHUNK) + ',' + wy + ',' + (wz - cz * CHUNK)) ?? false;
  }

  // "cx,cz" 버킷에 로컬 좌표 변경분 기록
  _setOverlay(cx, cz, lx, wy, lz, id) {
    const ck = key(cx, cz);
    let b = this.overlay.get(ck);
    if (!b) { b = new Map(); this.overlay.set(ck, b); }
    b.set(lx + ',' + wy + ',' + lz, id);
  }

  // 편집 데이터/충돌은 즉시 반영, 화면 재계산은 청크별로 모아 tick에서 처리
  isProtected(x, y, z) { return isPlazaProtected(x, y, z); }

  editBlock(wx, wy, wz, id) {
    if (this.isProtected(wx, wy, wz)) return false;
    if (wy < 1 || wy >= HEIGHT) return false;
    if (id !== AIR && !BLOCKS[id]) return false; // 미정의 블록 id 거부 — 서버/클라 id 범위 불일치 시 메싱 throw 방지
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    this._setOverlay(cx, cz, lx, wy, lz, id);
    const ch = this.chunks.get(key(cx, cz));
    if (!ch || !ch.generated) return true; // 미생성 청크면 기록만(생성 시 반영)
    if (ch.get(lx, wy, lz) !== id) {
      ch.set(lx, wy, lz, id);
      // AO는 대각선 청크도 참조한다. 경계 편집 때 해당 이웃까지 무효화한다.
      const xs = [0], zs = [0];
      if (lx === 0) xs.push(-1);
      if (lx === CHUNK - 1) xs.push(1);
      if (lz === 0) zs.push(-1);
      if (lz === CHUNK - 1) zs.push(1);
      for (const dx of xs) for (const dz of zs) {
        const c = this.chunks.get(key(cx + dx, cz + dz));
        if (c && c.generated) {
          c.version++;
          c.dirty = true;
          this._idle = false;
          this._edited.add(c);
        }
      }
    }
    return true;
  }

  // 입장 시 서버 변경분 일괄 적재(메시는 워밍업/스트리밍이 처리)
  loadEdits(arr) {
    for (const e of arr) {
      const x = e[0], y = e[1], z = e[2], id = e[3];
      if (isLiquid(id)) continue; // 설치·확산된 물만 제외하고 원래 자연 지형을 복원한다.
      if (this.isProtected(x, y, z)) continue;
      if (y < 1 || y >= HEIGHT) continue;        // 범위 밖 좌표 무시
      if (id !== AIR && !BLOCKS[id]) continue;    // 미정의 블록 id 무시 — 저장/서버 데이터 방어
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      this._setOverlay(cx, cz, x - cx * CHUNK, y, z - cz * CHUNK, id);
    }
  }

  // 오버레이(청크별 로컬좌표 변경분)를 월드좌표 절대 diff 배열로 직렬화 — 저장/내보내기용(loadEdits의 역).
  serializeEdits() {
    const out = [];
    for (const [ck, bucket] of this.overlay) {
      const c = ck.split(','); const cx = +c[0], cz = +c[1];
      for (const [lk, id] of bucket) {
        const q = lk.split(',');
        out.push([cx * CHUNK + (+q[0]), +q[1], cz * CHUNK + (+q[2]), id]);
      }
    }
    return out;
  }

  // 관리자 리셋: 오버레이 비우고 모든 청크 폐기 → 스트리밍이 base 지형으로 재생성
  resetWorld() {
    this._genJob = this._meshJob = null;
    this._edited.clear();
    this.overlay.clear();
    for (const c of this.chunks.values()) {
      if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); }
      if (c.tmesh) { this.group.remove(c.tmesh); c.tmesh.geometry.dispose(); }
    }
    this.chunks.clear();
    this._last = null; this._idle = false;
    this.meshVersion++;
  }

  // 월드 전체 해제: 메시·그룹·머티리얼 dispose. 아틀라스 텍스처는 World 간 공유라 보존.
  // 고화질 재질은 graphics.js가 소유하고 월드 사이에서 다시 쓰므로 여기서 해제하지 않는다.
  // startGame 에서 새 월드로 교체하기 전에 호출해 씬·GPU 메모리 누수를 막는다.
  dispose() {
    this._genJob = this._meshJob = null;
    this._edited.clear();
    for (const c of this.chunks.values()) {
      if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); }
      if (c.tmesh) { this.group.remove(c.tmesh); c.tmesh.geometry.dispose(); }
    }
    this.chunks.clear();
    this._last = null; this._idle = false;
    this.overlay.clear();
    this.scene.remove(this.group);
    this.basicMaterials.opaque.dispose();
    this.basicMaterials.transparent.dispose();
  }

  // ---------- 지형 생성 (worldgen.js에 위임) ----------
  generateChunk(ch) {
    for (const _ of this._generateSteps(ch)) { /* 동기 테스트/호환 경로 */ }
  }

  *_generateSteps(ch) {
    ch.data ??= new Uint8Array(VOL);
    yield* this.gen.generateSteps(ch);
    // 변경분 오버레이(멀티플레이 서버 저장분·내 편집) 적용 — base 지형/나무보다 우선
    const ov = this.overlay.get(key(ch.cx, ch.cz));
    if (ov) for (const [lk, id] of ov) { const q = lk.split(','); ch.set(+q[0], +q[1], +q[2], id); }
  }

  // ---------- 메싱(면 컬링 + AO) ----------
  buildMesh(ch) {
    for (const _ of this._meshSteps(ch)) { /* 동기 테스트/호환 경로 */ }
  }

  // 청크와 둘레 두 칸을 한 상자로 복사한다. 없는 이웃은 공기, 세상 아래는 기반암이다.
  // 지난번에 쓴 높이(work.used)까지만 지우고, 청크마다 지붕까지만 복사한다. 돌려주는 값은 이 청크의 지붕 높이다.
  _snapshot(ch, work) {
    const pad = work.pad; let used = 0;
    pad.fill(BEDROCK, 0, LAYER * 2); pad.fill(AIR, LAYER * 2, LAYER * (work.used + 3));
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = this.chunks.get(key(ch.cx + dx, ch.cz + dz)); if (!c) continue;
      const data = c.data, roof = c.roof(); if (roof > used) used = roof;
      const x0 = dx < 0 ? CHUNK - RIM : 0, x1 = dx > 0 ? RIM - 1 : CHUNK - 1, z0 = dz < 0 ? CHUNK - RIM : 0, z1 = dz > 0 ? RIM - 1 : CHUNK - 1;
      for (let y = 0; y <= roof; y++) for (let z = z0; z <= z1; z++) {
        let from = li(x0, y, z), to = at(x0 + dx * CHUNK, y, z + dz * CHUNK);
        for (let x = x0; x <= x1; x++) pad[to++] = data[from++];
      }
    }
    work.used = used; return ch.roof();
  }

  *_meshSteps(ch) {
    const T = this.THREE;
    const ox = ch.cx * CHUNK, oz = ch.cz * CHUNK;
    // 계산 중 편집이 와도 일관된 한 시점의 모양을 완성한다. 변경분은 다음 작업으로 병합한다.
    const work = this._scratch.pop() ?? { pad: new Uint8Array(PAD_VOL), used: 0, op: new MeshBuffer(3), tr: new MeshBuffer(4) }; // 투명 메시는 물 깊이 불투명도까지 담는다
    const pad = work.pad, op = work.op.reset(), tr = work.tr.reset();
    const roof = this._snapshot(ch, work);
    // 물 깊이(청크 둘레 한 칸까지)
    const waterDepth = (x, y, z) => {
      let d = 0;
      for (let i = at(x, y, z); d < WATER_DEPTH_MAX && y - d >= 0 && WATER_LEVEL[pad[i]] > 0; i -= LAYER) d++;
      return d;
    };
    // 이 게임의 던전 청크는 햇빛 대신 불빛으로 밝기를 정한다(game-worldgen.js lightFor). 섬에서는 null이다.
    const lamp = this.gen.lightFor?.(ch.cx, ch.cz) ?? null;
    const aoVal = [1, 1, 1, 1];

    // 스카이라이트 표면: 각 열에서 하늘을 막는 최상단 블록(잎 제외). 그 아래로 갈수록 어둡게 → 동굴이 진짜로 어둡다.
    const surf = new Int16Array(CHUNK * CHUNK);
    let top = 0, pool = -1; // top 위로는 모두 공기. pool은 이 청크의 가장 높은 물 높이(-1이면 물 없음)
    for (let z = 0; z < CHUNK; z++) {
      yield;
      for (let x = 0; x < CHUNK; x++) {
        let yy = roof, i = at(x, yy, z);
        for (; yy > 0 && pad[i] === AIR; yy--) i -= LAYER;
        if (yy > top) top = yy;
        for (; yy > 0; yy--, i -= LAYER) if (BLOCK_SKY[pad[i]]) break;
        surf[x + z * CHUNK] = yy;
      }
    }

    for (let y = 0; y <= top; y++) {
      for (let z = 0; z < CHUNK; z++) {
        if ((z & 3) === 0) yield;
        let here = at(0, y, z) - 1;
        for (let x = 0; x < CHUNK; x++) {
          const id = pad[++here];
          if (id === AIR || id === DOORWAY || id === BUILDING) continue;
          const transp = TRANSP[id] === 1, liquid = WATER_LEVEL[id] > 0, height = liquid ? WATER_HEIGHT[id] : 1;
          let skyB = -1;
          for (let fi = 0; fi < 6; fi++) {
            const outside = here + FACE_STEP[fi], nb = pad[outside];
            // 가시성: 불투명은 비불투명 이웃에 면 생성 / 투명은 다른 종류의 비불투명 이웃에만
            if (OPAQUE[nb] === 1) continue;
            const f = FACES[fi], flat = f.dir[1] === 0;
            const neighborWater = WATER_LEVEL[nb] > 0;
            const neighborHeight = neighborWater ? WATER_HEIGHT[nb] : 0;
            if (liquid && neighborWater ? !(flat && height > neighborHeight) : transp && nb === id) continue;
            if (skyB < 0) skyB = skyShade(surf[x + z * CHUNK] - y);

            const out = transp ? tr : op;
            if (out.n + 4 > out.max) out.grow(out.max * 2);
            const { pos, norm, uv, col, idx, cs, kind, mix, corner } = out;
            const tile = this.faceTile[id][fi];
            // 그림 한 장이 네 블록을 덮는다. 옆면은 x나 z, 윗면은 x·z로 자리를 정해 이웃 블록과 이어진다.
            const gu = (f.dir[0] ? oz + z : ox + x) & (SPAN - 1), gv = flat ? SPAN - 1 - (y & (SPAN - 1)) : (oz + z) & (SPAN - 1), soft = SOFT[id] > 0;
            const shade = FACE_SHADE[fi];
            const base = out.n; if (liquid && fi === 3) pool = y + height; // 비치는 면의 높이
            const bottom = liquid && neighborWater && flat ? neighborHeight : 0;

            for (let c = 0; c < 4; c++) {
              const cor = f.corners[c], n = base + c, k = n * cs;
              const px = ox + x + cor.pos[0], py = y + (cor.pos[1] ? height : bottom), pz = oz + z + cor.pos[2];
              pos[n * 3] = px; pos[n * 3 + 1] = py; pos[n * 3 + 2] = pz;
              norm[n * 4] = f.dir[0] * 127; norm[n * 4 + 1] = f.dir[1] * 127; norm[n * 4 + 2] = f.dir[2] * 127;
              kind[n * 4] = liquid || neighborWater ? 255 : 0; kind[n * 4 + 1] = KIND[id * 3]; kind[n * 4 + 2] = KIND[id * 3 + 1]; kind[n * 4 + 3] = KIND[id * 3 + 2];
              uv[n * 2] = (gu + (f.dir[0] ? cor.pos[2] : cor.pos[0])) / SPAN; uv[n * 2 + 1] = tile * 2 + .5 + (gv + (flat ? 1 - cor.pos[1] : cor.pos[2])) / SPAN;

              let bright = shade;
              let look = id;
              if (soft) {
                soften(pad, here + cor.pos[0] - 1 + (cor.pos[1] - 1) * LAYER + (cor.pos[2] - 1) * PAD, lamp !== null); if (_soft.pick) look = _soft.pick;
                if (_soft.moved) {
                  pos[n * 3] += _soft.x; pos[n * 3 + 1] += _soft.y; pos[n * 3 + 2] += _soft.z; bright = normalShade(_soft.nx, _soft.ny, _soft.nz);
                  norm[n * 4] = _soft.nx * 127; norm[n * 4 + 1] = _soft.ny * 127; norm[n * 4 + 2] = _soft.nz * 127;
                }
                kind[n * 4 + 1] = KIND[look * 3]; kind[n * 4 + 2] = KIND[look * 3 + 1]; kind[n * 4 + 3] = KIND[look * 3 + 2];
              }
              // 모서리마다 그림 번호를 모아 둔다. 네 꼭짓점이 같은 네 번호를 갖는다.
              if (!transp) { const a = f.dir[0] ? cor.pos[2] : cor.pos[0], b = flat ? cor.pos[1] : cor.pos[2], t = soft && _soft.pick ? this.faceTile[look][_soft.moved ? (_soft.ny > .58 ? 3 : _soft.ny < -.7 ? 2 : flat ? fi : SIDE) : fi] : tile; for (let j = 0; j < 4; j++) mix[(base + j) * 4 + a + b * 2] = t; corner[n * 4] = a; corner[n * 4 + 1] = b; }
              if (!transp) {
                const step = AO_STEP[fi][c], su = step[0], sv = step[1];
                const s1 = OPAQUE[pad[outside + su]], s2 = OPAQUE[pad[outside + sv]];
                aoVal[c] = AO_LEVELS[s1 && s2 ? 0 : 3 - (s1 + s2 + OPAQUE[pad[outside + su + sv]])];
                bright *= aoVal[c];
              }
              const cb = bright * skyB;
              if (lamp && !transp) { const l = lamp(px, y + cor.pos[1], pz); col[k] = bright * l[0]; col[k + 1] = bright * l[1]; col[k + 2] = bright * l[2]; }
              else if (!transp) col[k] = col[k + 1] = col[k + 2] = cb;
              else if (!liquid) { col[k] = col[k + 1] = col[k + 2] = cb; col[k + 3] = 1; }
              else {
                // 윗면은 모서리에 닿은 네 열의 깊이 평균 → 해안 쪽으로 갈수록 밝아진다. 옆·아래 면(수족관 벽 너머 등)은 맑은 물 색.
                const ex = x + cor.pos[0], ez = z + cor.pos[2];
                const d = fi === 3 ? (waterDepth(ex - 1, y, ez - 1) + waterDepth(ex, y, ez - 1) + waterDepth(ex - 1, y, ez) + waterDepth(ex, y, ez)) / 4 : 0;
                const t = waterTint(d);
                col[k] = cb * t[0]; col[k + 1] = cb * t[1]; col[k + 2] = cb * t[2]; col[k + 3] = t[3];
              }
            }
            // AO 비대칭 줄이려 삼각분할 방향을 선택(flip)
            const flip = !transp && aoVal[0] + aoVal[3] > aoVal[1] + aoVal[2];
            let i = out.ni;
            idx[i++] = base; idx[i++] = base + 1; idx[i++] = flip ? base + 2 : base + 3;
            idx[i++] = flip ? base + 2 : base; idx[i++] = flip ? base + 1 : base + 3; idx[i++] = flip ? base + 3 : base + 2;
            out.ni = i; out.n = base + 4;
          }
        }
      }
    }

    yield;
    ch.mesh = this._commit(ch.mesh, op, this.matOpaque, T, true);
    ch.tmesh = this._commit(ch.tmesh, tr, this.matTransparent, T, false); ch.pool = pool;
    if (this._scratch.length < 2) this._scratch.push(work);
  }

  // 메시 하나를 치운다. 불투명한 메시만 그림자에 영향을 주므로 그것만 적어 둔다.
  _drop(mesh) {
    this.meshVersion++;
    if (mesh.castShadow || mesh.material === this.matOpaque) this._note(mesh);
    this.group.remove(mesh); mesh.geometry.dispose();
  }
  _note(mesh) { if (this.meshLog.length < 600) this.meshLog.push(mesh.geometry.boundingBox); }

  // castShadow: 불투명 지형만 그림자를 드리운다(물·유리는 받기만). 기본 화질은 그림자 맵이 꺼져 있어 영향이 없다.
  _commit(oldMesh, a, material, T, castShadow) {
    if (oldMesh) this._drop(oldMesh);
    if (a.ni === 0) return null;
    return this._show(this._geometry(a, T, castShadow), material, T, castShadow);
  }
  _geometry(a, T, castShadow) {
    const g = new T.BufferGeometry(), n = a.n;
    g.setAttribute('position', new T.BufferAttribute(a.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(a.norm.slice(0, n * 4), 4, true)); // 법선은 여섯 방향뿐이라 한 바이트씩이면 된다
    g.setAttribute('uv', new T.BufferAttribute(a.uv.slice(0, n * 2), 2));
    g.setAttribute('color', new T.BufferAttribute(a.col.slice(0, n * a.cs), a.cs));
    g.setAttribute('nwKind', new T.BufferAttribute(a.kind.slice(0, n * 4), 4, true));
    if (castShadow) { g.setAttribute('nwMix', new T.BufferAttribute(a.mix.slice(0, n * 4), 4)); g.setAttribute('nwCorner', new T.BufferAttribute(a.corner.slice(0, n * 4), 4)); }
    const idx = a.idx.subarray(0, a.ni);
    g.setIndex(new T.BufferAttribute(n > 65535 ? idx.slice() : Uint16Array.from(idx), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
  _show(g, material, T, castShadow) {
    this.meshVersion++;
    const m = new T.Mesh(g, material);
    m.matrixAutoUpdate = false;
    m.frustumCulled = true;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    this.group.add(m);
    if (castShadow) this._note(m);
    return m;
  }

  // ---------- 스트리밍 ----------
  _ensureGenerated(cx, cz) {
    const k = key(cx, cz);
    let ch = this.chunks.get(k);
    if (!ch) { ch = new Chunk(cx, cz); this.chunks.set(k, ch); }
    if (!ch.generated) { this.generateChunk(ch); ch.generated = true; ch.dirty = true; }
    return ch;
  }
  _neighbors8(cx, cz) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const c = this.chunks.get(key(cx + dx, cz + dz));
        if (!c || !c.generated) return false;
      }
    return true;
  }

  setCenter(wx, wz) { this.pcx = Math.floor(wx / CHUNK); this.pcz = Math.floor(wz / CHUNK); }

  // 편집 청크 우선, 그 다음 가까운 지형. 처리 시간은 작은 작업 단위 사이에서 확인한다.
  tick(maxGen = 2, maxMesh = 2, budgetMs = this.workBudgetMs) {
    const cx0 = this.pcx, cz0 = this.pcz, here = cx0 + ',' + cz0 + ',' + this.renderDistance;
    // 자리가 그대로이고 다 만들었으면 후보를 다시 훑지 않는다.
    if (here !== this._sweep) this._idle = false; else if (this._idle) return;
    // 일꾼이 준비되면 땅 만들기를 맡긴다. 하던 일이 있으면 그것부터 여기서 마친다.
    const away = !!this.builder?.ready && !this.overlay.size; if (away && !this._genJob && !this._meshJob) { this._tickAway(maxMesh, here); return; }
    const deadline = this._now() + Math.max(0, budgetMs);
    let generated = 0, meshed = 0;
    const inRange = c => Math.max(Math.abs(c.cx - cx0), Math.abs(c.cz - cz0)) <= this.renderDistance;
    const valid = job => job && this.chunks.get(key(job.chunk.cx, job.chunk.cz)) === job.chunk;
    if (!valid(this._genJob)) this._genJob = null;
    if (!valid(this._meshJob) || (this._meshJob &&
      !inRange(this._meshJob.chunk))) this._meshJob = null;

    const selectMesh = () => {
      const ready = c => c?.generated && c.dirty && inRange(c) && this._neighbors8(c.cx, c.cz);
      let chunk;
      for (const c of this._edited) if (ready(c)) { chunk = c; break; }
      if (!chunk) for (const o of this.offsets) {
        const c = this.chunks.get(key(cx0 + o[0], cz0 + o[1]));
        if (ready(c)) { chunk = c; break; }
      }
      return chunk ? { chunk, version: chunk.version, steps: this._meshSteps(chunk) } : null;
    };
    const selectGen = () => {
      for (const o of this.offsets) {
        const k = key(cx0 + o[0], cz0 + o[1]);
        let chunk = this.chunks.get(k);
        if (chunk?.generated) continue;
        if (!chunk) { chunk = new Chunk(cx0 + o[0], cz0 + o[1]); this.chunks.set(k, chunk); }
        return { chunk, steps: this._generateSteps(chunk) };
      }
      return null;
    };
    // 작업이 없을 때 같은 후보 목록을 매 작은 단위마다 다시 검색하지 않는다.
    let meshUnavailable = false, genUnavailable = false;
    while (this._now() < deadline) {
      let progressed = false;
      if (meshed < maxMesh && !meshUnavailable) {
        this._meshJob ??= away ? null : selectMesh();
        if (this._meshJob) {
          progressed = true;
          if (this._meshJob.steps.next().done) {
            const { chunk, version } = this._meshJob;
            chunk.dirty = chunk.version !== version;
            this._edited.delete(chunk);
            // 재시작만 반복하면 연속 편집 구역은 영원히 완성되지 않는다.
            // 스냅샷을 표시한 뒤 최신 상태를 다시 예약하고 다른 편집 구역에도 차례를 준다.
            if (chunk.dirty) this._edited.add(chunk);
            this._meshJob = null;
            meshed++;
          }
        } else meshUnavailable = true;
      }
      if (this._now() >= deadline) break;
      if (generated < maxGen && !genUnavailable) {
        this._genJob ??= away ? null : selectGen();
        if (this._genJob) {
          progressed = true;
          if (this._genJob.steps.next().done) {
            this._genJob.chunk.generated = true;
            this._genJob.chunk.dirty = true;
            this._genJob = null;
            generated++;
            meshUnavailable = false;
          }
        } else genUnavailable = true;
      }
      if (!progressed) { this._idle = !away && meshUnavailable && genUnavailable; break; }
    }
    this._tidy(here);
  }
  // 일꾼에게 시키고, 다 된 것을 받아 놓는다. 한 프레임에 메시 maxMesh개까지만 올린다.
  _tickAway(maxMesh, here) {
    const b = this.builder, T = this.THREE, cx0 = this.pcx, cz0 = this.pcz, far = c => Math.max(Math.abs(c.cx - cx0), Math.abs(c.cz - cz0));
    let meshed = 0;
    for (let i = 0; i < b.done.length;) {
      const m = b.done[i], k = key(m.cx, m.cz), ch = this.chunks.get(k);
      if (m.kind === 'mesh' && meshed >= maxMesh) { i++; continue; }
      b.done.splice(i, 1); b.asked.delete(m.kind + k);
      if (!ch) continue;
      if (m.kind === 'gen') { if (!ch.generated) { ch.data = m.data; ch.top = m.top; ch.generated = ch.dirty = true; } continue; }
      if (!ch.dirty) continue;
      if (ch.mesh) this._drop(ch.mesh); if (ch.tmesh) this._drop(ch.tmesh);
      ch.mesh = m.solid && this._show(unpack(T, m.solid), this.matOpaque, T, true); ch.tmesh = m.clear && this._show(unpack(T, m.clear), this.matTransparent, T, false);
      ch.pool = m.pool; ch.dirty = false; meshed++;
    }
    if (b.asked.size < b.most) {
      let left = b.most - b.asked.size;
      for (const o of this.offsets) {
        const k = key(cx0 + o[0], cz0 + o[1]); let c = this.chunks.get(k);
        if (!c) { c = new Chunk(cx0 + o[0], cz0 + o[1], null); this.chunks.set(k, c); }
        const kind = !c.generated ? 'gen' : c.dirty && far(c) <= this.renderDistance && this._neighbors8(c.cx, c.cz) ? 'mesh' : '';
        if (!kind || b.asked.has(kind + k)) continue;
        b.asked.add(kind + k); b.ask({ kind, cx: c.cx, cz: c.cz }); if (!--left) break;
      }
      this._idle = !b.asked.size;
    }
    this._tidy(here);
  }
  _tidy(here) {
    const cx0 = this.pcx, cz0 = this.pcz;
    // 멀리 떠난 청크 언로드. 자리가 바뀌었을 때만 살핀다.
    if (here === this._sweep) return;
    this._sweep = here;
    const keep = this.renderDistance + 2;
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.cx - cx0) > keep || Math.abs(c.cz - cz0) > keep) {
        if (c.mesh) this._drop(c.mesh);
        if (c.tmesh) this._drop(c.tmesh);
        if (this._last === c) this._last = null;
        if (this._genJob?.chunk === c) this._genJob = null;
        if (this._meshJob?.chunk === c) this._meshJob = null;
        this._edited.delete(c);
        this.chunks.delete(k);
      }
    }
  }

  // 중심 반경 radius 의 모든 청크가 메시까지 완료됐는가(로딩 완료 판정)
  centerReady(radius) {
    for (let dz = -radius; dz <= radius; dz++)
      for (let dx = -radius; dx <= radius; dx++) {
        const c = this.chunks.get(key(this.pcx + dx, this.pcz + dz));
        if (!c || !c.generated || c.dirty) return false;
      }
    return true;
  }

  // 안전한 스폰 지점(육지) 탐색 — worldgen에 위임(마른 비바다 열).
  findSpawn() { return this.gen.findSpawn(); }
}
