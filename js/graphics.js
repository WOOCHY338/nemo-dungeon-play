// graphics.js — 화질 모드별 화면 구성.
// 기본: 기존 화면 그대로(단색 하늘·단색 안개·낮밤 밝기 틴트·톤 매핑 없음).
// 고화질: 하늘 셰이더(해 고도에 따른 그라데이션·노을·해·달·별·구름) + 바라보는 방향의 하늘색으로 녹아드는 안개
//         + 햇빛(밤에는 달빛) 조명·그림자·하늘색 그늘(lighting.js) + 톤 매핑. 물·텍스처는 이후 단계에서 더한다.
import { GlowMap } from './glow-map.js';
import * as THREE from '../lib/three.module.js';
import { Early } from './early.js';
import { CHUNK, worldMaterialOptions } from './world.js';
import { useTiles } from './textures.js';
import {
  FACE_PARS_GLSL, LIGHT_GLSL, LIT_PARS_GLSL, SHADOW, SHADOW_GLSL, SURFACE_GLSL, TONE, WATER_GLSL, WET_GLSL, TONE_MAPPINGS,
  bakedShadeGlsl, createLightState, lightState, shadeKey, shadowSteps, snapShadowCenter, sunVisible,
} from './lighting.js';
import { surfaceTexture } from './surface.js';
import { Mirror } from './mirror.js';

const hex = (h) => new THREE.Color(h);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// three.js는 양면이면서 투명한 재질을 그릴 때마다 뒷면과 앞면으로 나눠 두 번 그리고, 그때마다 셰이더를 새로 고른다(한 장에 몇 ms).
// 이 게임의 것은 모두 납작한 빛과 물이라 한 번이면 된다. 재질을 만드는 곳이 많아서 여기서 한꺼번에 정한다.
Object.defineProperty(THREE.Material.prototype, 'forceSinglePass', { configurable: true, get: () => true, set() {} });

// 기본 화질 색: 네온 불빛에 물든 보랏빛 하늘. 멀리 있는 것은 이 색으로 묻힌다.
const BASIC = {
  skyDay: hex(0x8088bc), skyNight: hex(0x123454),
  tintDay: new THREE.Color(1.02, .93, 1.04), tintNight: new THREE.Color(0.6, 0.55, 0.9),
};

// 고화질 하늘 팔레트. night → day 로 섞은 뒤 해가 수평선 근처일수록 set 쪽으로 섞는다.
const HQ = {
  zenith: { night: hex(0x04061c), day: hex(0x1f6a98), set: hex(0x2c1a74) },
  horizon: { night: hex(0x14506e), day: hex(0xb0868e), set: hex(0xbe4462) },
  cloudLight: { night: hex(0x7a3a8c), day: hex(0xffd8d0), set: hex(0xffb060) },
  cloudShade: { night: hex(0x101238), day: hex(0x6c7cae), set: hex(0x8a2c74) },
  glow: hex(0xff5a2a),
  haloDay: hex(0xffa070), haloSet: hex(0xff6a3a),
  sunDay: hex(0xffe08a), sunSet: hex(0xffc23a),
  moon: hex(0x8fe6ff),
};

export function createSkyState() {
  return {
    sunDir: new THREE.Vector3(), day: 0, set: 0, stars: 0,
    zenith: new THREE.Color(), horizon: new THREE.Color(), glow: new THREE.Color(), halo: new THREE.Color(),
    sun: new THREE.Color(), moon: new THREE.Color(), cloudLight: new THREE.Color(), cloudShade: new THREE.Color(),
  };
}

function mix3(out, c, day, set) { return out.copy(c.night).lerp(c.day, day).lerp(c.set, set); }

// 하루 시각 t(0~1, 0=자정·0.25=해돋이·0.5=정오·0.75=해넘이) → 하늘 상태. 해는 동(+X)에서 떠서 남(+Z)으로 많이 기운 궤도로 서(-X)로 진다. LOW가 클수록 해가 낮게 떠서(한낮에 39도) 그림자가 길다.
const LOW = 1.25;
export function skyState(t, s = createSkyState()) {
  const a = (t - 0.25) * Math.PI * 2;
  s.sunDir.set(Math.cos(a), Math.sin(a), LOW).normalize();
  const e = s.sunDir.y;
  s.day = smooth(-0.07, 0.2, e);
  s.set = Math.exp(-(((e - 0.04) / 0.13) ** 2));
  s.stars = 1 - smooth(-0.2, 0.04, e);
  mix3(s.zenith, HQ.zenith, s.day, s.set * 0.65);
  mix3(s.horizon, HQ.horizon, s.day, s.set * 0.8);
  mix3(s.cloudLight, HQ.cloudLight, s.day, s.set * 0.85);
  mix3(s.cloudShade, HQ.cloudShade, s.day, s.set * 0.7);
  s.glow.copy(HQ.glow).multiplyScalar(0.5 * s.set);
  s.halo.copy(HQ.haloDay).lerp(HQ.haloSet, s.set).multiplyScalar((0.14 + 0.24 * s.set) * smooth(-0.05, 0.05, e));
  s.sun.copy(HQ.sunDay).lerp(HQ.sunSet, s.set).multiplyScalar(1.15);
  s.moon.copy(HQ.moon).multiplyScalar(0.35 + 0.55 * s.stars);
  return s;
}

// 기존 낮밤 밝기 곡선(기본·고화질 공통) — 지형 밝기가 두 화질에서 같게 유지된다.
export function dayBrightness(t) {
  const d = Math.sin(t * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  return Math.max(0, Math.min(1, d * 1.3 - 0.1));
}

// 하늘 셰이더와 지형 안개가 같이 쓰는 하늘 기본색(그라데이션 + 노을 + 해 둘레 빛무리). 모두 선형 색.
// nwSkyOut: 하늘 선형 색 → 화면 색. 톤 매핑은 거치지 않는다(2단계 하늘 그대로). 안개도 이 색으로 녹아들어
// 톤 매핑한 지형이 멀어질수록 하늘과 같은 색이 되므로 수평선이 이어진다.
const SKY_BASE_GLSL = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uHalo;
vec3 nwSkyBase(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, (1.0 - exp(-h * 5.0)) * 1.007); // 수평선에서 기울기가 유한해 경계선이 덜 보인다
  float s = max(dot(d, uSunDir), 0.0);
  col += uGlow * pow(s, 3.0) * exp(-h * 5.0);
  col += uHalo * pow(s, 24.0);
  return col;
}
// 수평선 아래 방향은 같은 방위의 수평선으로 본다. 월드 가장자리(렌더 거리 밖)가 안개 낀 지형과 같은 색이 된다.
vec3 nwHorizonDir(vec3 d) {
  if (d.y >= 0.0) return d;
  vec3 h = vec3(d.x, 0.0, d.z);
  float l = length(h);
  return l > 1e-4 ? h / l : vec3(0.0);
}
// 아래를 내려다볼 때는 안개가 짙은 물빛으로 가라앉는다.
vec3 nwDeep(vec3 c, float y) { return mix(c, c * vec3(0.5, 0.66, 0.78), smoothstep(0.03, 0.5, -y)); }
vec3 nwSkyOut(vec3 c) { return linearToOutputTexel(vec4(c, 1.0)).rgb; }
`;

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww; // 항상 가장 먼 깊이 — 지형이 그려진 픽셀은 깊이 테스트로 건너뛴다
}
`;

const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uTime;
uniform float uStars;
uniform float uCloudCover;
uniform vec2 uWind;
uniform vec3 uSun;
uniform vec3 uMoon;
uniform vec3 uCloudLight;
uniform vec3 uCloudShade;
${SKY_BASE_GLSL}
float nwHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float nwHash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float nwNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(nwHash(i), nwHash(i + vec2(1.0, 0.0)), u.x), mix(nwHash(i + vec2(0.0, 1.0)), nwHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float nwFbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * nwNoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return v;
}
const float CLOUD_H = 210.0;
vec4 nwClouds(vec3 d) {
  if (d.y < 0.015) return vec4(0.0);
  float t = (CLOUD_H - cameraPosition.y) / d.y;
  if (t <= 0.0) return vec4(0.0);
  vec2 p = (cameraPosition.xz + d.xz * t + uWind * uTime) * 0.0035;
  float n = nwFbm(p);
  float c = smoothstep(uCloudCover, uCloudCover + 0.2, n); // 뭉게구름: 가장자리가 부드럽게 풀린다
  if (c <= 0.0) return vec4(0.0);
  float toward = nwFbm(p + normalize(uSunDir.xz + vec2(1e-4)) * 0.06); // 해 쪽이 옅으면 햇빛이 드는 면
  float lit = clamp(0.55 + (n - toward) * 3.0, 0.0, 1.0);
  vec3 col = mix(uCloudShade, uCloudLight, lit);
  col += uHalo * pow(max(dot(d, uSunDir), 0.0), 6.0) * 0.6; // 해 가까운 구름 가장자리
  col += mix(vec3(0.5, 0.03, 0.3), vec3(0.02, 0.2, 0.42), smoothstep(0.35, 0.65, nwNoise(p * 0.7 + 3.0))) * (1.0 - lit) * (0.25 + 0.55 * uStars); // 도시 불빛이 구름 배를 물들인다
  float fade = smoothstep(0.015, 0.2, d.y) * (1.0 - smoothstep(3000.0, 9000.0, t));
  return vec4(col, c * fade * 0.92);
}
void main() {
  vec3 d = normalize(vDir);
  vec3 col = nwDeep(nwSkyBase(nwHorizonDir(d)), d.y);
  float above = smoothstep(-0.01, 0.01, d.y);
  if (uStars > 0.0) {
    vec3 p = d * 260.0;
    float h = nwHash3(floor(p));
    if (h > 0.996) {
      float r = length(fract(p) - 0.5);
      float tw = 0.65 + 0.35 * sin(uTime * (1.5 + h * 4.0) + h * 91.0);
      col += vec3(0.9, 0.95, 1.0) * smoothstep(0.32, 0.0, r) * tw * uStars * smoothstep(0.0, 0.18, d.y);
    }
  }
  float md = dot(d, -uSunDir);
  // 커다란 달: 얼룩이 진 푸른 얼굴과 둘레의 가는 고리
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)), north = cross(uSunDir, east);
  if (md > 0.97) {
    vec2 m = vec2(dot(d, east), dot(d, north)) / 0.085; float r = length(m), face = smoothstep(1.02, 0.98, r);
    float spot = nwNoise(m * 3.1 + 7.0) * 0.6 + nwNoise(m * 7.3) * 0.4;
    col = mix(col, uMoon * (0.55 + 0.75 * smoothstep(0.3, 0.7, spot)) * (1.0 - 0.45 * smoothstep(-0.2, 1.0, m.x * 0.7 - m.y * 0.5)), face * above * min(1.0, uStars * 1.5));
    vec2 q = vec2(m.x * 0.94 + m.y * 0.34, (m.y * 0.94 - m.x * 0.34) * 4.2); float ring = length(q);
    col += uMoon * (smoothstep(1.5, 1.56, ring) * smoothstep(2.1, 2.0, ring) * (0.35 + 0.65 * step(0.35, fract(ring * 7.0)))) * (1.0 - face * step(0.0, q.y)) * 0.5 * uStars * above;
  }
  col += uMoon * 0.1 * pow(max(md, 0.0), 60.0) * above;
  // 가로줄로 잘린 네온 해
  float sd = dot(d, uSunDir);
  if (sd > 0.98) {
    vec2 m = vec2(dot(d, east), dot(d, north)) / 0.105; float low = 0.5 - m.y * 0.5, cut = smoothstep(0.0, 0.06, abs(fract(low * 8.0) - 0.5) - 0.5 * clamp((low - 0.45) * 1.1, 0.0, 0.8));
    vec3 body = mix(uSun, vec3(1.0, 0.03, 0.28), smoothstep(0.1, 0.95, low));
    col = mix(col, body, smoothstep(1.02, 0.985, length(m)) * mix(1.0, cut, step(0.45, low)) * above * (1.0 - uStars));
  }
  vec4 cl = nwClouds(d);
  col = mix(col, cl.rgb, cl.a);
  gl_FragColor = vec4(nwSkyOut(col), 1.0);
  gl_FragColor.rgb += (nwHash(gl_FragCoord.xy) - 0.5) / 255.0; // 그라데이션 띠 줄이기
}
`;

// 고화질 재질의 안개: 단색 대신 그 방향의 하늘 기본색(수평선에서 하늘과 이어지게).
const FOG_GLSL = /* glsl */`
#ifdef USE_FOG
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  if ( fogFactor > 0.0 ) { vec3 nwFogDir = nwHorizonDir( normalize( vNwWorld - cameraPosition ) );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, nwSkyOut( nwDeep( nwSkyBase( nwFogDir ), normalize( vNwWorld - cameraPosition ).y ) ), fogFactor ); }
#endif
`;

const UP_Z = new THREE.Vector3(0, 0, 1); // 해 궤도는 +Z축과 늘 39°(밤에는 141°)를 이룬다 → 그림자 카메라 up으로 쓰면 퇴화하지 않는다
const _d = new THREE.Vector3(), _c = new THREE.Vector3(), _frustum = new THREE.Frustum(), _view = new THREE.Matrix4(), _inverse = new THREE.Matrix4();
const LIT_UNIFORMS = ['uSunDir', 'uZenith', 'uHorizon', 'uGlow', 'uHalo', 'uTime',
  'uNwAmbSky', 'uNwAmbGround', 'uNwAmbSide', 'uNwAzimuth', 'uNwShadowFade', 'uNwLightDir', 'uNwLightColor', 'uNwShadow0', 'uNwShadow1', 'uNwShadowM', 'uNwShadowW', 'uNwSurface', 'uNwMirror', 'uNwMirrorM', 'uNwMirrorY', 'uNwMirrorOn', 'uNwWet', 'uNwRain', 'uNwNeon', 'uNwGlow', 'uNwGlowAt'];

// 깊이만 담는 그림자 맵. 그래픽 카드가 네 칸을 한 번에 견줘 주므로(sampler2DShadow) 적게 읽어도 테두리가 부드럽다.
function shadowTarget(renderer) {
  const depth = new THREE.DepthTexture(SHADOW.size, SHADOW.size, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const target = new THREE.WebGLRenderTarget(SHADOW.size, SHADOW.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth });
  renderer.setRenderTarget(target); renderer.clear(); renderer.setRenderTarget(null); return target; // 셰이더가 읽기 전에 만들어 둔다
}

export class Graphics {
  constructor({ scene, atlas, renderer = null }) {
    this.scene = scene; scene.userData.gfx = this; // 화면 효과(ink.js)가 찾아 쓴다
    this.renderer = renderer;
    this.quality = 'basic';
    this.time = 0;
    this.state = createSkyState();
    this.light = createLightState();
    this.background = BASIC.skyDay.clone();
    scene.background = this.background;
    this._tint = new THREE.Color();

    const s = this.state, l = this.light;
    this.uniforms = {
      uSunDir: { value: s.sunDir }, uZenith: { value: s.zenith }, uHorizon: { value: s.horizon },
      uGlow: { value: s.glow }, uHalo: { value: s.halo }, uSun: { value: s.sun }, uMoon: { value: s.moon },
      uCloudLight: { value: s.cloudLight }, uCloudShade: { value: s.cloudShade },
      uStars: { value: 0 }, uTime: { value: 0 }, uCloudCover: { value: 0.54 }, uWind: { value: new THREE.Vector2(5, 2) },
      uNwAmbSky: { value: l.ambSky }, uNwAmbGround: { value: l.ambGround }, uNwAmbSide: { value: l.ambSide },
      uNwAzimuth: { value: l.azimuth }, uNwShadowFade: { value: SHADOW.fade },
      uNwLightDir: { value: l.dir }, uNwLightColor: { value: new THREE.Color(0, 0, 0) }, uNwSurface: { value: surfaceTexture() },
      uNwShadow0: { value: null }, uNwShadow1: { value: null }, uNwShadowM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uNwShadowW: { value: new THREE.Vector2() },
      uNwMirror: { value: null }, uNwMirrorM: { value: new THREE.Matrix4() }, uNwMirrorY: { value: -1 }, uNwMirrorOn: { value: 0 }, uNwWet: { value: 0 }, uNwRain: { value: 0 }, uNwNeon: { value: 1 },
      uNwGlow: { value: (this.glow = new GlowMap()).texture }, uNwGlowAt: { value: new THREE.Vector3() },
    };

    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      side: THREE.BackSide, depthWrite: false, toneMapped: false, // 하늘은 톤 매핑하지 않는다
    }));
    sky.frustumCulled = false;
    sky.renderOrder = 1e6; // 불투명 지형 다음, 투명(물·유리) 전에 그린다
    sky.visible = false;
    scene.add(sky);
    this.sky = sky;

    // 해(밤에는 달) 직사광 + 그림자. 빛 둘이 이웃한 두 방향(SHADOW.angleStep 단위)을 하나씩 맡고, 해 위치에 따라 세기를
    // 나눠 두 그림자를 섞는다(shadowSteps). 방향 번호가 짝수인 쪽은 suns[0], 홀수인 쪽은 suns[1]이다.
    // 그림자 맵은 저절로 다시 그리지 않고(autoUpdate 끔) _scheduleShadows가 필요할 때 한 프레임에 한 장까지 다시 그린다.
    this.suns = [0, 1].map(() => {
      const sun = new THREE.DirectionalLight(0xffffff, 0);
      sun.castShadow = true;
      sun.shadow.autoUpdate = false;
      sun.shadow.mapSize.set(SHADOW.size, SHADOW.size);
      sun.shadow.bias = SHADOW.bias;
      sun.shadow.normalBias = SHADOW.normalBias;
      const sc = sun.shadow.camera;
      sc.left = sc.bottom = -SHADOW.radius; sc.right = sc.top = SHADOW.radius;
      sc.near = 1; sc.far = SHADOW.depth * 2;
      sc.up.copy(UP_Z);
      sc.updateProjectionMatrix();
      if (renderer) sun.shadow.map = shadowTarget(renderer);
      sun.visible = false;
      scene.add(sun, sun.target);
      return sun;
    });
    // 빛마다 지금 그림자 맵을 그린 방향 번호·방향·중심·지형이 바뀌었는지(stale)·그린 프레임
    this._slots = this.suns.map(() => ({ k: -1, dir: new THREE.Vector3(0, 1, 0), center: new THREE.Vector3(), stale: false, frame: 0, urgent: false, dirty: true, axes: null }));
    this._steps = shadowSteps(this.light.dir);
    this._frame = 0;
    this._texel = (2 * SHADOW.radius) / SHADOW.size;
    if (renderer) renderer.shadowMap.type = THREE.BasicShadowMap; // 읽기는 nwSun(lighting.js)이 직접 한다
    this.suns.forEach((sun, i) => { this.uniforms['uNwShadow' + i].value = sun.shadow.map?.depthTexture ?? null; this.uniforms.uNwShadowM.value[i] = sun.shadow.matrix; });
    this.mirror = renderer ? new Mirror(renderer, atlas, this.uniforms) : null;

    // 조명 재질 생성기(고화질일 때만 공개). 캐릭터·손도 같은 빛을 받도록 이것으로 재질을 만든다.
    this._makeLit = (params, shade) => this.litMaterial(params, shade);
    this.litFactory = null;
    // 1인칭 손에 넘길 빛(고화질·월드가 있을 때만)과 캐릭터 자리의 하늘빛 조회
    this._world = null;
    this._sunSeen = 1;
    this._hand = { quaternion: new THREE.Quaternion(), dir: this.light.dir, color: this.light.color, intensity: 0, sky: 1 };
    this.handView = null;
    this._lightAt = (x, y, z) => (this._world ? this._world.skyLightAt(x, y, z) : 1);
    this.lightAt = null;

    const opts = worldMaterialOptions(THREE, atlas);
    this.worldMaterials = { opaque: this.litMaterial(opts.opaque, 'face'), transparent: this.litMaterial(opts.transparent, 'face', true) };
    for (const [k, m] of Object.entries(this.worldMaterials)) { const lit = m.onBeforeCompile, solid = k === 'opaque'; m.onBeforeCompile = (shader) => { lit(shader); useTiles(shader, atlas, solid); if (solid) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += nwTexel.rgb * nwTexel.a; diffuseColor.rgb *= 1.0 - nwTexel.a * 0.9;'); }; }
  }

  // 조명 재질: MeshLambertMaterial에 (1) 구운 면 음영 되돌리기 (2) 하늘빛 주변광 (3) 그림자 가장자리 흐림 (4) 하늘색 안개를 넣는다.
  // shade: 'face'(지형) | {base,y,z}(캐릭터·손) | null(음영을 굽지 않은 재질).
  // water: 물과 유리. 물결과 비친 그림을 더한다. 빛은 three의 빛 대신 LIGHT_GLSL이 한 번에 계산한다.
  litMaterial(params, shade = null, water = false) {
    const m = new THREE.MeshLambertMaterial(params);
    const u = this.uniforms, bake = bakedShadeGlsl(shade), face = shade === 'face', hero = !!shade?.hero;
    m.onBeforeCompile = (shader) => {
      for (const k of LIT_UNIFORMS) shader.uniforms[k] = u[k];
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vNwWorld;\nvarying vec3 vNwNormal;\n' + (face ? 'attribute vec4 nwKind;\nvarying vec4 vNwKind;\n' : '') + bake)
        // 색만 나눈다. 물은 정점 알파에 깊이별 불투명도를 담는다.
        .replace('#include <color_vertex>', '#include <color_vertex>' + (bake ? '\n#ifdef USE_COLOR\n\tvColor.rgb /= nwBakedShade( normal );\n#endif' : ''))
        // 투명 양면 재질(물)은 뒷면·앞면을 따로 그린다. 뒷면 차례(FLIP_SIDED)에는 법선을 뒤집는다.
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (face ? '\tvNwKind = nwKind;\n' : '') + '\tvNwNormal = objectNormal;\n#ifdef USE_INSTANCING\n\tvNwNormal = mat3( instanceMatrix ) * vNwNormal;\n#endif\n\tvNwNormal = normalize( mat3( modelMatrix ) * vNwNormal );\n#ifdef FLIP_SIDED\n\tvNwNormal = - vNwNormal;\n#endif')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n\tvec4 nwAt = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n\tnwAt = instanceMatrix * nwAt;\n#endif\n\tvNwWorld = ( modelMatrix * nwAt ).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + (hero ? '#define NW_HERO\n' : '') + (shade?.gloss ? '#define NW_GLOSS\n' : '') + LIT_PARS_GLSL + SHADOW_GLSL + (face ? FACE_PARS_GLSL : '') + SKY_BASE_GLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + SURFACE_GLSL + (face && !water ? '\tnwGround( nwN, nwRough, diffuseColor.rgb );\n' : ''))
        .replace('#include <lights_fragment_begin>', LIGHT_GLSL).replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '')
        .replace('#include <opaque_fragment>', (water ? WATER_GLSL : face ? WET_GLSL : '') + '#include <opaque_fragment>')
        .replace('#include <fog_fragment>', FOG_GLSL);
    };
    m.customProgramCacheKey = () => 'nw-lit-' + shadeKey(shade) + (water ? '-water' : '');
    return m;
  }

  // 화질 전환. 월드가 있으면 재질도 바로 바꾼다. 기본 화질은 톤 매핑·그림자 맵을 끈다(예전 화면 그대로).
  setQuality(q, world) {
    this.quality = q === 'high' ? 'high' : 'basic';
    const hq = this.quality === 'high';
    this.sky.visible = hq;
    for (const sun of this.suns) sun.visible = hq;
    for (const s of this._slots) s.dirty = true; // 켜질 때 두 맵을 새로 그린다
    this.litFactory = hq ? this._makeLit : null;
    if (!hq) { this.handView = null; this.lightAt = null; }
    if (this.renderer) {
      this.renderer.shadowMap.enabled = hq;
      this.renderer.toneMapping = hq ? (TONE_MAPPINGS[TONE.mapping] ?? THREE.NoToneMapping) : THREE.NoToneMapping;
      this.renderer.toneMappingExposure = hq ? TONE.exposure : 1;
    }
    if (world) this.attach(world);
  }

  // 새 월드에 현재 화질의 재질을 입힌다(startGame에서 월드를 만든 직후).
  attach(world) {
    world.useMaterials(this.quality === 'high' ? this.worldMaterials : null);
    for (const s of this._slots) s.dirty = true;
  }

  // 던전 안: 해·하늘을 끄고 안개 색 한 가지와 고른 주변광만 쓴다. 밝고 어두움은 정점 색(횃불)에 들어 있다. null이면 바깥.
  setIndoor(fog) {
    if ((this.indoor?.hex ?? null) === (fog ?? null)) return;
    this.indoor = fog === null || fog === undefined ? null : { hex: fog, color: hex(fog) };
    for (const s of this._slots) s.dirty = true;
  }

  _updateIndoor(world) {
    const s = this.state, l = this.light, c = this.indoor.color;
    this.background.copy(c); this.sky.visible = false;
    if (this.quality === 'high') {
      s.zenith.copy(c); s.horizon.copy(c); s.glow.setRGB(0, 0, 0); s.halo.setRGB(0, 0, 0);
      l.intensity = 0; this.uniforms.uNwNeon.value = 0; this.uniforms.uNwGlowAt.value.z = 0; this.uniforms.uNwLightColor.value.setRGB(0, 0, 0); this.uniforms.uNwShadowW.value.set(0, 0); this.uniforms.uTime.value = this.time; l.ambSky.setRGB(1, 1, 1).multiplyScalar(0.8); l.ambGround.setRGB(1, 1, 1).multiplyScalar(0.5); l.ambSide.setRGB(1, 1, 1).multiplyScalar(0.16);
      for (const sun of this.suns) sun.intensity = 0; // 그림자 맵도 더 그리지 않는다
    } else if (world) { world.matOpaque.color.setRGB(1, 1, 1); world.matTransparent.color.setRGB(1, 1, 1); }
    if (this.scene.fog) this.scene.fog.color.copy(c);
  }

  // 매 프레임: 하늘·안개·빛 갱신. dt는 구름·별 움직임과 손 그늘 전환에 쓴다. camera는 그림자 중심·손 빛에 쓴다.
  update(timeOfDay, dt, world, camera = null) {
    this._updateLight(timeOfDay, dt, world, camera);
    this._cullChunks(world, camera);
  }
  _updateLight(timeOfDay, dt, world, camera) {
    this.time += dt;
    this._world = world || null;
    if (this.indoor) { this._updateIndoor(world); return; }
    this.sky.visible = this.quality === 'high';
    if (this.quality === 'high') {
      const s = skyState(timeOfDay, this.state); // uniforms가 같은 객체를 참조하므로 따로 복사하지 않는다
      const l = lightState(s, this.light);
      this.uniforms.uTime.value = this.time;
      this.uniforms.uStars.value = s.stars; this.uniforms.uNwNeon.value = 1 - 0.5 * s.day;
      this.uniforms.uNwGlowAt.value.copy(this.glow.at); this.uniforms.uNwGlowAt.value.z *= 1 - 0.55 * s.day; // 낮에는 햇빛에 묻힌다
      this.background.copy(s.horizon);
      this._frame++;
      const st = shadowSteps(l.dir, this._steps); st.f = smooth(1 - SHADOW.blend, 1, st.f);
      this.uniforms.uNwLightColor.value.copy(l.color).multiplyScalar(l.intensity); this.uniforms.uNwShadowW.value.setComponent(st.k & 1, 1 - st.f).setComponent(st.k & 1 ? 0 : 1, st.f);
      for (const sun of this.suns) { sun.color.copy(l.color); sun.intensity = 0; }
      this._assign(st.k, st.a, 1 - st.f, l, st.n);
      if (st.k1 !== st.k) this._assign(st.k1, st.b, st.f, l, st.n);
      this._scheduleShadows(world, camera);
      this._updateLocal(dt, world, camera);
    } else {
      const d = dayBrightness(timeOfDay);
      this._tint.copy(BASIC.tintNight).lerp(BASIC.tintDay, d);
      this.background.copy(BASIC.skyNight).lerp(BASIC.skyDay, d);
      if (world) { world.matOpaque.color.copy(this._tint); world.matTransparent.color.copy(this._tint); }
    }
    if (this.scene.fog) this.scene.fog.color.copy(this.background);
  }

  // 방향 번호 k의 빛: 세기 몫(w)을 더하고, 번호가 바뀌었으면(해가 한 칸 넘어감) 새 방향으로 곧 다시 그리게 표시한다.
  // n === 1(angleStep 0, 끊지 않음)이면 방향이 바뀔 때마다 다시 그린다.
  _assign(k, dir, w, l, n) {
    const sun = this.suns[k & 1], s = this._slots[k & 1];
    sun.intensity += Math.PI * l.intensity * w; // Lambert 직사광에는 1/π가 곱해진다
    if (s.k !== k || (n === 1 && !s.dir.equals(dir))) { s.k = k; s.dir.copy(dir); s.urgent = true; }
  }

  // 그림자 맵 다시 그리기. 맵은 세계 좌표에 고정된 그림이라 그대로 두어도 그림자는 제자리에 있다. 다시 그리는 때는
  // (1) 방향이 바뀌었을 때(약 0.33초마다 한 장) (2) 플레이어가 맵 중심에서 recenter칸 넘게 멀어졌을 때 (3) 이 맵에 비치는 지형 메시가 바뀌었을 때뿐이고(멀리서 새로 만든 청크는 상관없다),
  // 한 프레임에 한 장까지다(고화질이 켜지거나 새 월드일 때는 두 장 모두). 움직이는 그림자는 맵에 그리지 않는다 — 친구 캐릭터는
  // 발밑 둥근 그림자를 쓴다(multiplayer.js BLOB, 2026-09-25 사용자 결정).
  // 방향이 바뀐 맵은 그 순간 세기 몫이 0에 가까워, 한두 프레임 늦게 그려져도 보이지 않는다.
  _scheduleShadows(world, camera) {
    const p = camera ? camera.position : null, log = world?.meshLog;
    if (log?.length) {
      // 가까이(48칸 안)에서 바뀐 것은 곧(20프레임), 멀리서 새로 생긴 것은 조금 모았다가(45프레임) 다시 그린다
      for (const s of this._slots) if (s.axes && !(s.stale && s.close)) {
        if (log.length >= 600) s.stale = s.close = true;
        else for (const b of log) if (this._inShadow(s.axes, b)) { s.stale = true; if (!p || Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.z - p.z, 0, p.z - b.max.z)) < 48) { s.close = true; break; } }
      }
      log.length = 0;
    }
    // 빠르게 달릴 때는 가는 쪽으로 미리 당겨 그린다. 그러면 맵 하나로 두 배 먼 길을 간다.
    if (p) {
      const now = performance.now(), dt = (now - (this._wasAt ?? now)) / 1000; this._was ??= p.clone(); this._pace ??= new THREE.Vector3();
      if (dt > 0) { _d.subVectors(p, this._was).divideScalar(dt); if (_d.length() > 120) this._pace.set(0, 0, 0); else this._pace.lerp(_d, Math.min(1, dt * 6)); }
      this._was.copy(p); this._wasAt = now;
    }
    const due = [];
    for (let i = 0; i < 2; i++) {
      const s = this._slots[i];
      const moved = !!p && this._drift(s, p) > SHADOW.recenter;
      if (s.urgent || s.dirty || (moved || s.stale) && (this._frame - s.frame > (moved || s.close ? 20 : 45) || this._drift(s, p) > SHADOW.recenter * 2)) due.push(i); // 달리는 동안 땅이 계속 새로 생겨도 프레임마다 다시 그리지 않는다
    }
    if (!due.length) return;
    const fresh = due.filter((i) => this._slots[i].dirty);
    // 방향이 바뀐 맵 먼저, 그다음 가장 오래전에 그린 맵
    const pick = fresh.length ? fresh : [due.reduce((a, b) => {
      const sa = this._slots[a], sb = this._slots[b];
      if (sa.urgent !== sb.urgent) return sa.urgent ? a : b;
      return sb.frame < sa.frame ? b : a;
    })];
    for (const i of pick) {
      const s = this._slots[i], sun = this.suns[i];
      if (p) snapShadowCenter(_c.copy(this._pace).multiplyScalar(.3).clampLength(0, SHADOW.recenter - 1).add(p), s.dir, UP_Z, this._texel, sun.target.position);
      sun.position.copy(sun.target.position).addScaledVector(s.dir, SHADOW.depth);
      s.center.copy(sun.target.position);
      s.axes = this._axes(s); s.frame = this._frame; s.urgent = s.dirty = s.stale = s.close = false;
      sun.shadow.needsUpdate = true;
    }
    if (world) this._cullCasters(world, pick.map((i) => this._slots[i]));
  }

  // 플레이어가 맵 중심에서 빛 방향에 수직으로 떨어진 거리
  _drift(s, p) {
    _d.subVectors(p, s.center);
    return _d.addScaledVector(s.dir, -_d.dot(s.dir)).length();
  }

  // 그림자 맵에 그릴 지형만 고른다: 청크 상자를 빛 좌표로 옮겨 그림자 카메라 사각형(±radius)과 겹치는지 본다.
  // three.js는 경계 구로 거르는데 높이 128 청크의 경계 구는 반지름이 커서, 거르지 않으면 거의 모든 청크가 그림자 패스에 들어간다.
  // 이번 프레임에 다시 그리는 맵(slots)의 사각형 중 하나라도 겹치면 그린다.
  _cullCasters(world, slots) {
    for (const ch of world.chunks.values()) if (ch.mesh) ch.mesh.castShadow = slots.some((s) => this._inShadow(s.axes, ch.mesh.geometry.boundingBox));
  }
  // 그림자 카메라의 가로·세로 축과 그 축에서 잰 중심
  _axes({ dir, center }) {
    const x = new THREE.Vector3().crossVectors(UP_Z, dir).normalize(), y = new THREE.Vector3().crossVectors(dir, x);
    return { x, y, cu: center.dot(x), cv: center.dot(y) };
  }
  _inShadow({ x, y, cu, cv }, { min: lo, max: hi }) {
    const R = SHADOW.radius, range = (a, c) => {
      const px = lo.x * a.x, qx = hi.x * a.x, py = lo.y * a.y, qy = hi.y * a.y, pz = lo.z * a.z, qz = hi.z * a.z;
      return Math.min(px, qx) + Math.min(py, qy) + Math.min(pz, qz) - c < R && Math.max(px, qx) + Math.max(py, qy) + Math.max(pz, qz) - c > -R;
    };
    return range(x, cu) && range(y, cv);
  }

  // 화면 밖의 청크는 그리지 않는다. three.js는 경계 구로 거르는데 높은 청크는 구가 커서 등 뒤의 것도 남는다.
  // 그림자 맵을 다시 그리는 프레임에는 그림자를 드리우는 청크를 남긴다.
  _cullChunks(world, camera) {
    if (!world || !camera) return;
    camera.updateMatrix(); // 카메라는 장면 바로 아래에 있어 matrix가 곧 세계 행렬이다
    _frustum.setFromProjectionMatrix(_view.multiplyMatrices(camera.projectionMatrix, _inverse.copy(camera.matrix).invert()));
    const casting = this.quality === 'high' && !this.indoor && this.suns.some((s) => s.shadow.needsUpdate);
    const early = this._early ??= new Early(); early.begin();
    for (const ch of world.chunks.values()) {
      const m = ch.mesh, t = ch.tmesh;
      // 가까운 청크부터 그리면 뒤에 가려질 곳의 비싼 색 계산을 건너뛴다. 청크는 모두 원점에 있어 three.js가 스스로 차례를 모른다.
      if (m) { m.visible = casting && m.castShadow || _frustum.intersectsBox(m.geometry.boundingBox); m.renderOrder = 1 + Math.round(Math.hypot((ch.cx + .5) * CHUNK - camera.position.x, (ch.cz + .5) * CHUNK - camera.position.z)); early.look(m, m.renderOrder); }
      if (t) t.visible = _frustum.intersectsBox(t.geometry.boundingBox);
    }
    early.end();
  }

  // 플레이어 자리의 빛: 손이 동굴에서는 어둡고 그늘에서는 직사광을 받지 않게 한다. 캐릭터는 자리의 하늘빛을 조회한다.
  _updateLocal(dt, world, camera) {
    this.lightAt = world ? this._lightAt : null;
    if (!world || !camera) { this.handView = null; return; }
    const p = camera.position, l = this.light, h = this._hand;
    const seen = l.intensity > 0 ? sunVisible((x, y, z) => world.getBlock(x, y, z), p.x, p.y, p.z, l.dir) : 0;
    this._sunSeen += (seen - this._sunSeen) * (1 - Math.exp(-Math.max(0, dt) * 10));
    h.quaternion.copy(camera.quaternion);
    h.intensity = Math.PI * l.intensity * this._sunSeen;
    h.sky = world.skyLightAt(p.x, p.y, p.z);
    this.handView = h;
  }
}
