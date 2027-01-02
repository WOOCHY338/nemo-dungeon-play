// lighting.js — 고화질 햇빛 조명·그림자(3단계)의 계산과 셰이더 조각.
// 지형·캐릭터·손은 기본 화질용으로 면 음영을 정점 색에 구워 두었다. 고화질 재질(graphics.js)은 그 음영을 법선으로 나눠
// AO×하늘빛(동굴 어두움)만 남기고, 해(밤에는 달) 직사광 + 하늘색 주변광을 곱한다. 그림자는 three.js 그림자 맵을 쓴다.
import * as THREE from '../lib/three.module.js';
import { FACE_SHADE, HEIGHT } from './world.js';
import { isOpaque } from './blocks.js';
import { HANDHELD } from './device.js';
import { GLOW_GLSL } from './glow-map.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 빛 세기는 톤 매핑 전 값이다(알베도에 곱하는 배수). 해 1.0이면 해를 정면으로 받는 면이 텍스처 밝기 그대로 밝아진다.
export const LIGHT = {
  sun: 0.72,               // 정오 햇빛
  moon: 0.36,             // 달빛
  sunDay: 0xffc9b0,       // 한낮 햇빛 색
  sunSet: 0xff6f5a,       // 해 뜰 때·질 때 햇빛 색
  moonColor: 0x6fc8ff,    // 달빛 색
  ambDay: 0.5,           // 위를 향한 면이 받는 하늘빛(낮)
  ambNight: 0.36,         // 같은 값(밤) — 밤에도 지형이 보이는 밝기
  ground: 0.7,            // 아래를 향한 면은 하늘빛의 이만큼(땅에서 되비친 빛)
  side: 0.22,             // 옆면이 해 방위 쪽 하늘에서 더 받는 몫 — 그늘진 옆면끼리도 방향이 구분된다
  sat: 0.48,              // 그늘의 하늘색 채도(0 회색 ~ 1 하늘색 그대로)
};

// 그림자 맵: 플레이어 둘레 radius칸(가로·세로 2×radius)을 size 텍셀로. depth는 빛 쪽으로 카메라를 띄우는 거리.
// angleStep(도): 그림자 맵은 해 방향을 이 각도 단위로 끊은 방향으로만 그린다. 해 방향이 매 프레임 바뀌는 대로 그리면
// 그림자 맵이 매번 조금씩 다르게 그려져 테두리가 텍셀 단위로 떨린다. 끊기만 하면 약 0.67초(낮밤 480초 기준)마다
// 그림자가 한 번씩 건너뛰어 보여서(2026-09-25 사용자 지적), 이웃한 두 방향의 그림자 맵을 해 위치에 따라 섞는다(shadowSteps).
// recenter(칸): 플레이어가 그림자 맵 중심에서 빛 방향에 수직으로 이만큼 멀어지면 그 맵을 다시 그린다.
// soft: 그림자 테두리를 번지게 하는 폭(텍셀). blend: 두 방향을 섞는 구간의 비율. 나머지 시간에는 맵을 한 장만 읽는다.
export const SHADOW = { soft: HANDHELD ? 3.6 : 6.5, blend: 0.45, size: HANDHELD ? 1024 : 2048, radius: 64, depth: 320, bias: HANDHELD ? -0.0004 : -0.0002, normalBias: HANDHELD ? 0.08 : 0.05, fade: 0.12, angleStep: 1, recenter: 9 };

// 톤 매핑(고화질 전용, 빛을 받는 지형·캐릭터·손에만). 하늘·안개는 2단계 색 그대로 둔다.
// filmic: ACES 필름 곡선을 색마다 건 것. aces·agx: three.js 내장 곡선(밝은 색이 하얗게 섞인다).
// ACES는 어두운 값을 크게 누르고(노출 0.85에서 0.015 → 0.0035) 중간 밝기 채도를 올려 그늘진 기반암이 거의 검게 보였다
// (2026-09-25 사용자 지적) → soft로 바꿨다.
// 2026-12-31 사용자 결정으로 다시 ACES를 쓴다. 어두운 곳이 까맣게 눌리지 않게 노출과 주변광을 함께 올렸다.
export const TONE = { mapping: 'linear', exposure: 1 };
export const TONE_MAPPINGS = {
  none: THREE.NoToneMapping, linear: THREE.LinearToneMapping, filmic: THREE.CustomToneMapping,
  aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping,
};
const CUSTOM_TONE = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
if (THREE.ShaderChunk.tonemapping_pars_fragment.includes(CUSTOM_TONE)) {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(CUSTOM_TONE, /* glsl */`vec3 CustomToneMapping( vec3 color ) {
	// ACES 필름 곡선(three.js와 같은 식)을 색마다 따로 건다. three.js의 색 섞기 단계는 빼서 네온이 하얗게 뜨지 않는다.
	vec3 v = color * toneMappingExposure / 0.6;
	return saturate( ( v * ( v + 0.0245786 ) - 0.000090537 ) / ( v * ( 0.983729 * v + 0.4329510 ) + 0.238081 ) );
}`);
}

export function createLightState() {
  return {
    dir: new THREE.Vector3(0, 1, 0),   // 빛이 오는 쪽(단위 벡터). 해가 지평선 아래면 달 방향
    color: new THREE.Color(1, 1, 1),   // 밝기 1로 맞춘 빛 색(선형)
    intensity: 0,                      // 직사광 세기
    moon: false,
    ambSky: new THREE.Color(), ambGround: new THREE.Color(), ambSide: new THREE.Color(),
    azimuth: new THREE.Vector3(1, 0, 0), // 빛의 수평 방위
  };
}

const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
function unitLum(c) { const l = lum(c); return l > 1e-6 ? c.multiplyScalar(1 / l) : c.setRGB(1, 1, 1); }
const _c = new THREE.Color();

// 하늘 상태(graphics.js skyState) → 빛 상태. 해가 지평선을 지나는 순간 직사광이 0이 되므로 해↔달 전환이 보이지 않는다.
export function lightState(s, out = createLightState()) {
  const e = s.sunDir.y;
  out.moon = e < 0;
  out.dir.copy(s.sunDir); // 연속 방향. 그림자 맵 두 장의 방향은 shadowSteps가 이 값에서 나눈다
  if (out.moon) {
    out.dir.negate();
    unitLum(out.color.set(LIGHT.moonColor));
  } else {
    unitLum(out.color.set(LIGHT.sunDay).lerp(_c.set(LIGHT.sunSet), s.set));
  }
  out.intensity = (out.moon ? LIGHT.moon : LIGHT.sun) * smooth(0, 0.1, Math.abs(e)); // 고도 약 6°까지 서서히 밝아진다(게임 시간 8초)
  // 그늘은 하늘빛: 하늘 평균색의 색조(채도 조절)에 낮밤 밝기를 곱한다
  _c.copy(s.zenith).add(s.horizon);
  unitLum(_c);
  const amb = LIGHT.ambNight + (LIGHT.ambDay - LIGHT.ambNight) * s.day;
  out.ambSky.setRGB(1, 1, 1).lerp(_c, LIGHT.sat).multiplyScalar(amb);
  out.ambGround.copy(out.ambSky).multiplyScalar(LIGHT.ground);
  out.ambSide.copy(out.ambSky).multiplyScalar(LIGHT.side);
  out.azimuth.set(out.dir.x, 0, out.dir.z);
  if (out.azimuth.lengthSq() < 1e-8) out.azimuth.set(1, 0, 0); else out.azimuth.normalize();
  return out;
}

// 빛 방향(해 궤도 위, z 고정) → 그 방향을 끼고 있는 angleStep 단위 두 방향. k는 앞 방향의 번호(0 ~ n-1, 한 바퀴 n개),
// f는 앞 방향에서 뒤 방향까지 온 비율(0~1). 앞 방향 그림자에 1-f, 뒤 방향 그림자에 f를 곱해 섞으면 두 맵은 그대로 둔 채
// 그림자가 해를 따라 부드럽게 옮겨 간다. 번호가 하나 오를 때 뒤 방향이 앞 방향이 되므로(비율 1 → 1) 끊기지 않는다.
export function shadowSteps(dir, out = { k: 0, k1: 1, n: 1, f: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }) {
  const step = SHADOW.angleStep * Math.PI / 180;
  if (!(step > 0)) { out.k = out.k1 = 0; out.n = 1; out.f = 0; out.a.copy(dir); out.b.copy(dir); return out; }
  const n = Math.round(2 * Math.PI / step), r = Math.hypot(dir.x, dir.y);
  const p = Math.atan2(dir.y, dir.x) / step, k0 = Math.floor(p);
  out.n = n; out.f = p - k0;
  out.k = ((k0 % n) + n) % n; out.k1 = (out.k + 1) % n;
  out.a.set(r * Math.cos(out.k * step), r * Math.sin(out.k * step), dir.z);
  out.b.set(r * Math.cos(out.k1 * step), r * Math.sin(out.k1 * step), dir.z);
  return out;
}

// 그림자 카메라 중심을 그림자 맵 텍셀 격자에 맞춘다(플레이어가 움직여도 그림자 테두리가 떨리지 않게).
// 기저는 Matrix4.lookAt과 같다: z = 빛 방향, x = up×z, y = z×x. 빛 방향 성분은 그대로 둔다.
const _x = new THREE.Vector3(), _y = new THREE.Vector3();
export function snapShadowCenter(p, dir, up, texel, out = new THREE.Vector3()) {
  _x.crossVectors(up, dir).normalize();
  _y.crossVectors(dir, _x);
  const u = p.dot(_x), v = p.dot(_y);
  return out.copy(p)
    .addScaledVector(_x, Math.round(u / texel) * texel - u)
    .addScaledVector(_y, Math.round(v / texel) * texel - v);
}

// (x,y,z)에서 빛 쪽으로 maxDist칸 안에 불투명 블록이 있으면 0, 없으면 1. 손(1인칭)이 그늘에 있는지 판단한다.
export function sunVisible(getBlock, x, y, z, d, maxDist = 64) {
  let bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tDX = d.x !== 0 ? Math.abs(1 / d.x) : Infinity;
  const tDY = d.y !== 0 ? Math.abs(1 / d.y) : Infinity;
  const tDZ = d.z !== 0 ? Math.abs(1 / d.z) : Infinity;
  let tMX = sx > 0 ? (bx + 1 - x) / d.x : sx < 0 ? (x - bx) / -d.x : Infinity;
  let tMY = sy > 0 ? (by + 1 - y) / d.y : sy < 0 ? (y - by) / -d.y : Infinity;
  let tMZ = sz > 0 ? (bz + 1 - z) / d.z : sz < 0 ? (z - bz) / -d.z : Infinity;
  for (let i = 0; i < maxDist * 3; i++) {
    if (tMX < tMY && tMX < tMZ) { if (tMX > maxDist) break; bx += sx; tMX += tDX; }
    else if (tMY < tMZ) { if (tMY > maxDist) break; by += sy; tMY += tDY; }
    else { if (tMZ > maxDist) break; bz += sz; tMZ += tDZ; }
    if (by >= HEIGHT) break; // 월드 위로 나가면 하늘
    if (isOpaque(getBlock(bx, by, bz))) return 0;
  }
  return 1;
}

// ---------- 셰이더 조각 ----------
const f = (v) => Number(v).toFixed(6);

// 기본 화질에서 정점 색에 구운 면 음영. 'face' = 지형(FACE_SHADE, 법선 축별), {base,y,z} = 캐릭터·손(법선 y·z의 1차식).
export function bakedShadeGlsl(shade) {
  if (!shade) return '';
  if (shade === 'face') {
    const [nx, px, ny, py, nz, pz] = FACE_SHADE; // 면 순서 [-x,+x,-y,+y,-z,+z]
    return `float nwBakedShade( vec3 n ) {
	vec3 q = n * n; return q.x * ( n.x > 0.0 ? ${f(px)} : ${f(nx)} ) + q.y * ( n.y > 0.0 ? ${f(py)} : ${f(ny)} ) + q.z * ( n.z > 0.0 ? ${f(pz)} : ${f(nz)} );
}
`;
  }
  return `float nwBakedShade( vec3 n ) { return ${f(shade.base)} + ${f(shade.y)} * n.y + ${f(shade.z)} * n.z; }\n`;
}
export const shadeKey = (shade) => (!shade ? 'none' : shade === 'face' ? 'face' : `${shade.base},${shade.y},${shade.z}${shade.hero ? ',hero' : ''}${shade.gloss ? ',gloss' : ''}`);

// 조명 재질이 공유하는 uniform 선언과 함수(월드 좌표계).
export const LIT_PARS_GLSL = /* glsl */`
varying vec3 vNwWorld;
varying vec3 vNwNormal;
uniform vec3 uNwAmbSky;
uniform vec3 uNwAmbGround;
uniform vec3 uNwAmbSide;
uniform vec3 uNwAzimuth;
uniform float uNwShadowFade;
uniform float uNwNeon;
${GLOW_GLSL}// 하늘빛 주변광: 위는 하늘색, 아래는 땅 반사, 옆면은 해 방위 쪽이 조금 더 밝다
vec3 nwAmbient( vec3 n ) {
	vec3 a = mix( uNwAmbGround, uNwAmbSky, n.y * 0.5 + 0.5 );
	a += uNwNeon * ( vec3( 0.26, 0.03, 0.17 ) * max( dot( n, vec3( - 0.78, 0.22, 0.58 ) ), 0.0 ) + vec3( 0.0, 0.2, 0.34 ) * max( dot( n, vec3( 0.76, 0.26, - 0.6 ) ), 0.0 ) ); // 양쪽에서 드는 네온 빛: 한쪽은 자홍, 맞은쪽은 하늘색
	return a + uNwAmbSide * ( 1.0 - abs( n.y ) ) * ( 0.5 + 0.5 * dot( n, uNwAzimuth ) );
}
`;

// 해(달) 그림자. 맵 두 장 가운데 몫(uNwShadowW)이 있는 것만 읽는다. 먼저 바깥 네 곳을 읽어 모두 같으면(완전히 밝거나 그늘이면) 끝낸다.
// 다르면 그림자 테두리이므로 안쪽 네 곳을 더 읽어 넓고 부드럽게 번지게 한다. 화면 대부분은 네 번만 읽는다.
export const SHADOW_GLSL = /* glsl */`
uniform highp sampler2DShadow uNwShadow0;
uniform highp sampler2DShadow uNwShadow1;
uniform mat4 uNwShadowM[2];
uniform vec2 uNwShadowW;
uniform vec3 uNwLightDir;
uniform vec3 uNwLightColor;
uniform float uTime;
float nwSunMap( highp sampler2DShadow map, vec3 c, vec2 spin ) {
	vec2 e = min( c.xy, 1.0 - c.xy );
	float edge = min( e.x, e.y );
	if ( edge <= 0.0 || c.z >= 1.0 ) return 1.0;
	c.z -= 0.00012;
	vec2 a = spin * ${f(SHADOW.soft / SHADOW.size)}, b = vec2( - a.y, a.x );
	float s = texture( map, vec3( c.xy + a, c.z ) ) + texture( map, vec3( c.xy - a, c.z ) ) + texture( map, vec3( c.xy + b, c.z ) ) + texture( map, vec3( c.xy - b, c.z ) );
	if ( s > 0.01 && s < 3.99 ) {
		vec2 d = ( a + b ) * 0.52, e = ( a - b ) * 0.52;
		s += texture( map, vec3( c.xy + d, c.z ) ) + texture( map, vec3( c.xy - d, c.z ) ) + texture( map, vec3( c.xy + e, c.z ) ) + texture( map, vec3( c.xy - e, c.z ) );
		s *= 0.125;
	} else s *= 0.25;
	return mix( 1.0, s, smoothstep( 0.0, uNwShadowFade, edge ) );
}
float nwSun( vec3 at, vec3 n ) {
	vec4 p = vec4( at + n * 0.07, 1.0 );
	float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 1.5708;
	vec2 spin = vec2( cos( turn ), sin( turn ) );
	// 두 맵을 섞는 동안에도 점마다 한 장만 읽는다. 몫만큼의 점이 그 맵을 고르므로 섞은 것과 같아 보이고 값은 절반이다.
	if ( fract( turn * 4.37 + 0.31 ) < uNwShadowW.x ) return nwSunMap( uNwShadow0, ( uNwShadowM[ 0 ] * p ).xyz, spin );
	return nwSunMap( uNwShadow1, ( uNwShadowM[ 1 ] * p ).xyz, spin );
}
`;

// 지형에만 쓰는 값: 표면 성질(물속, 스며드는 빛, 거칠기, 울퉁불퉁), 잔무늬, 물에 비친 그림
export const FACE_PARS_GLSL = /* glsl */`
#define NW_FACE
varying vec4 vNwKind;
uniform sampler2D uNwSurface;
uniform sampler2D uNwMirror;
uniform mat4 uNwMirrorM;
uniform float uNwMirrorY;
vec3 nwTilt( vec3 n, vec2 b ) { vec3 a = abs( n ); return normalize( a.y > 0.5 ? n + vec3( b.x, 0.0, b.y ) : a.x > 0.5 ? n + vec3( 0.0, b.y, b.x ) : n + vec3( b.x, b.y, 0.0 ) ); }
vec2 nwFlat( vec3 n, vec3 p ) { vec3 a = abs( n ); return a.y > 0.5 ? p.xz : a.x > 0.5 ? p.zy : p.xy; }
uniform float uNwWet;
uniform float uNwMirrorOn;
uniform float uNwRain;
// 노이즈는 surface.js가 시작할 때 계산해 둔 그림에서 읽는다. 여기서 읽은 값 둘을 얼룩, 때, 물웅덩이가 함께 쓴다. 같은 그림을 여러 번 읽지 않아 가볍다.
float nwWide = 0.5, nwMid = 0.5; vec2 nwFine = vec2( 0.5 );
// 바닥의 큰 얼룩
void nwGround( inout vec3 n, inout float rough, inout vec3 color ) {
	// 넓은 땅이 밋밋하지 않게 아주 옅은 큰 얼룩만 얹는다
	float wide = texture2D( uNwSurface, nwFlat( n, vNwWorld ) * 0.017 ).a, up = step( 0.5, n.y );
	nwWide = wide;
	color *= 1.0 + ( smoothstep( 0.45, 0.6, wide ) - 0.5 ) * 0.1 * up;
	rough = vNwKind.z;
	if ( up > 0.5 && vNwKind.x < 0.5 ) nwMid = texture2D( uNwSurface, vNwWorld.xz * 0.083 ).a; // 물웅덩이 자리
	// 가까운 면의 결. 아스팔트는 자잘한 알갱이와 닳은 얼룩, 흙과 돌과 벽은 거친 굴곡이다. 멀면 보이지 않으므로 셈하지 않는다.
	float close = 1.0 - smoothstep( 17.0, 27.0, distance( vNwWorld, cameraPosition ) );
	if ( close > 0.0 && vNwKind.x < 0.5 ) {
		vec2 q = nwFlat( n, vNwWorld ); bool road = up > 0.5 && vNwKind.z < 0.53;
		vec4 a = texture2D( uNwSurface, q * ( road ? 0.9 : 0.47 ) ), b = texture2D( uNwSurface, q * ( road ? 3.1 : 1.9 ) ); nwFine = mix( vec2( 0.5 ), a.xy, close );
		float deep = road ? 1.0 : 0.35 + 0.65 * vNwKind.w;
		color *= 1.0 + close * deep * ( 0.55 * ( a.a - 0.5 ) + 0.85 * ( b.r + b.g - 1.0 ) );
		n = nwTilt( n, ( a.xy + b.xy - 1.0 ) * ( road ? 0.5 : 0.8 ) * deep * close );
	}
	if ( up > 0.5 && vNwKind.z < 0.53 ) color *= 0.72 + 0.5 * nwMid;
}
// 물결에 모인 빛무늬. 무늬 둘이 엇갈려 흐르며 겹치는 곳만 밝다.
float nwCaustic( vec3 p ) {
	vec2 u = p.xz * 0.11 + p.y * 0.05;
	float a = texture2D( uNwSurface, u + uTime * vec2( 0.012, 0.007 ) ).a, b = texture2D( uNwSurface, u * 1.21 + vec2( 0.37 ) - uTime * vec2( 0.009, 0.013 ) ).a;
	return pow( clamp( 1.0 - abs( a - b ) * 3.4, 0.0, 1.0 ), 5.0 );
}
`;

export const SURFACE_GLSL = /* glsl */`
	vec3 nwN = normalize( vNwNormal );
	#ifdef DOUBLE_SIDED
		nwN *= gl_FrontFacing ? 1.0 : - 1.0;
	#endif
	vec3 nwFlatN = nwN;
	float nwRough = 0.75;
`;

// 빛 한 번에 계산하기. diffuseColor에는 텍스처 × AO×하늘빛(되찾은 정점 색)이 들어 있다. 고화질 재질에는 이 조각이 three의 빛 계산을 대신한다.
export const LIGHT_GLSL = /* glsl */`
	vec3 nwV = normalize( cameraPosition - vNwWorld );
	float nwNL = dot( nwN, uNwLightDir ), nwNV = max( dot( nwN, nwV ), 0.0 ), nwShade = 1.0;
	#ifdef NW_HERO
		float nwDim = - 0.05;
	#else
		float nwDim = nwRough < 0.45 ? - 0.05 : 0.03; // 해를 등진 면은 어차피 그늘이라 그림자를 찾아보지 않는다
	#endif
	#ifdef NW_FACE
		float nwLeaf = vNwKind.y;
	#else
		float nwLeaf = 0.0;
	#endif
	#if defined( NW_FACE ) || defined( NW_GLOSS )
		bool nwDark = false;
	#else
		bool nwDark = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) < 0.016; // 창유리와 불 켜진 창은 햇빛을 거의 받지 않아 그림자가 있어도 보이지 않는다
	#endif
	if ( ! nwDark && dot( uNwLightColor, vec3( 0.333 ) ) > 0.001 && nwNL > nwDim && vFogDepth < fogFar && receiveShadow ) nwShade = smoothstep( 0.06, 0.94, nwSun( vNwWorld, nwFlatN ) );
	// 해를 비스듬히 받을수록 서서히 어두워진다. 살과 옷은 그늘로 넘어가는 경계에 붉은 기가 얇게 남는다.
	float nwBand = smoothstep( - 0.04, 0.45, nwNL ) * 0.5 + clamp( nwNL, 0.0, 1.0 ) * 0.5, nwOn = nwBand * nwShade;
	reflectedLight.directDiffuse += uNwLightColor * nwOn * diffuseColor.rgb;
	vec3 nwNear = nwGlowAt( vNwWorld, nwN );
	reflectedLight.indirectDiffuse += ( nwAmbient( nwN ) + nwNear ) * diffuseColor.rgb;
	#ifdef NW_HERO
		float nwEdge = smoothstep( - 0.1, - 0.02, nwNL ) * ( 1.0 - smoothstep( 0.03, 0.08, nwNL ) ) * nwShade;
		reflectedLight.directDiffuse += vec3( 0.2, 0.03, 0.08 ) * nwEdge * diffuseColor.rgb;
	#endif
	#ifdef NW_FACE
		if ( nwLeaf > 0.0 ) reflectedLight.directDiffuse += uNwLightColor * diffuseColor.rgb * nwLeaf * ( 1.0 - nwOn ) * 0.22;
		if ( vNwKind.x > 0.5 && nwFlatN.y > - 0.5 ) reflectedLight.directDiffuse += ( uNwLightColor * 0.6 + uNwAmbSky * 0.8 ) * step( 0.5, nwCaustic( vNwWorld ) ) * 0.4 * diffuseColor.rgb;
		// 매끈한 바닥과 창에는 해가 또렷한 조각으로 비친다
		if ( nwRough < 0.45 ) reflectedLight.directDiffuse += uNwLightColor * nwShade * smoothstep( 0.93, 1.0, dot( nwN, normalize( nwV + uNwLightDir ) ) ) * 0.2;
	#endif
	#ifdef NW_GLOSS
	if ( vFogDepth < 60.0 ) { // 멀면 비친 그림이 점 하나보다 작다
		// 도장한 차체와 쇠: 하늘, 둘레의 네온, 해가 비친다. 비스듬히 볼수록 거울처럼 또렷하다.
		vec3 nwBack = reflect( - nwV, nwN ); float nwFr = 0.07 + 0.7 * pow( 1.0 - nwNV, 4.0 );
		vec3 nwSeen = mix( vec3( 0.012, 0.012, 0.03 ) + nwNear * 0.12, nwSkyBase( vec3( nwBack.x, max( nwBack.y, 0.0 ), nwBack.z ) ) * 0.9, smoothstep( - 0.08, 0.12, nwBack.y ) );
		nwSeen += nwGlowAt( vNwWorld + nwBack * 4.5, vec3( 0.0 ) ) * ( 1.0 - smoothstep( 0.25, 0.75, abs( nwBack.y ) ) ) * 1.5;
		nwSeen += uNwAmbSky * 1.6 * smoothstep( 0.55, 0.62, nwBack.y ) * ( 1.0 - smoothstep( 0.8, 0.86, nwBack.y ) ) * step( 0.25, fract( nwBack.x * 2.0 + 0.3 ) ); // 줄지어 선 등이 비친 밝은 띠
		reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, nwSeen, nwFr );
		reflectedLight.directDiffuse += uNwLightColor * nwShade * pow( max( dot( nwN, normalize( nwV + uNwLightDir ) ), 0.0 ), 140.0 ) * 1.6;
	}
	#endif
	#ifdef NW_HERO
		// 테두리 빛은 한쪽에만 얇고 은은하게 든다
		float nwRim = smoothstep( 0.7, 0.78, 1.0 - nwNV ) * step( 0.15, dot( nwN, vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ) ) );
		reflectedLight.indirectDiffuse += mix( vec3( 0.34, 0.46, 0.6 ) * 0.4, vec3( 0.1, 0.6, 0.85 ), uNwNeon * 0.8 ) * nwRim;
	#endif
`;

// 물: 잔물결로 기운 면에 거울 그림(mirror.js)과 하늘을 비춘다. 비스듬히 볼수록 더 비친다. 유리는 그대로 둔다.
export const WATER_GLSL = /* glsl */`
	if ( vNwKind.x > 0.5 && nwFlatN.y > 0.5 ) {
		vec2 u = vNwWorld.xz * 0.13;
		vec2 w = texture2D( uNwSurface, u + uTime * vec2( 0.021, 0.013 ) ).xy + texture2D( uNwSurface, u * 1.7 - uTime * vec2( 0.017, 0.023 ) ).xy - 1.0;
		vec3 wn = normalize( vec3( w.x * 0.3, 1.0, w.y * 0.3 ) );
		float fr = 0.06 + 0.86 * pow( 1.0 - max( dot( wn, nwV ), 0.0 ), 3.0 );
		vec3 back = reflect( - nwV, wn ); back.y = abs( back.y );
		vec3 seen = nwSkyBase( back );
		if ( abs( vNwWorld.y - uNwMirrorY ) < 0.3 ) { vec4 p = uNwMirrorM * vec4( vNwWorld, 1.0 ); vec4 m = texture2D( uNwMirror, p.xy / p.w * 0.5 + 0.5 + w * 0.022 ); seen = mix( seen, m.rgb * m.rgb * 0.8, m.a ); }
		vec3 h = normalize( nwV + uNwLightDir );
		outgoingLight = mix( outgoingLight, seen, fr ) + uNwLightColor * nwShade * pow( max( dot( wn, h ), 0.0 ), 220.0 ) * 2.2;
		diffuseColor.a = mix( diffuseColor.a, 1.0, fr );
	}
`;

// 젖은 길: 매끈한 바닥(길, 광장)에 물이 얇게 고인다. 고인 자리는 노이즈로 정하고, 거울 그림(mirror.js)을 세로로 조금 번지게 비춘다.
// 거울 높이와 다른 바닥에는 하늘만 옅게 비친다.
export const WET_GLSL = /* glsl */`
	if ( uNwWet > 0.0 && nwFlatN.y > 0.5 && vNwKind.z < 0.53 && vNwKind.x < 0.3 && vFogDepth < 70.0 ) {
		float low = 1.0 - max( nwV.y, 0.0 ), pool = smoothstep( 0.53, 0.58, nwWide * 0.68 + nwMid * 0.32 ), film = mix( 0.1, 0.8, pool );
		float far = 1.0 - smoothstep( 40.0, 70.0, vFogDepth ), open = smoothstep( 0.25, 0.7, max( vColor.r, max( vColor.g, vColor.b ) ) );
		vec2 w = ( nwFine - 0.5 ) * mix( 0.09, 0.012, pool );
		film = mix( film, 1.15, uNwRain * 0.75 );
		if ( uNwRain > 0.02 && vFogDepth < 20.0 ) { // 빗방울이 떨어져 번지는 동그란 물결
			vec2 g = vNwWorld.xz * 1.7, c = floor( g ); float r = fract( sin( dot( c, vec2( 12.99, 78.23 ) ) ) * 43758.5 ), t = fract( uTime * 1.4 + r ); vec2 d = fract( g ) - 0.5; float l = length( d ) - t * 0.42;
			w += d / ( length( d ) + 0.01 ) * sin( l * 48.0 ) * exp( - l * l * 220.0 ) * ( 1.0 - t ) * 0.3 * uNwRain;
		}
		float fr = ( 0.1 + 0.72 * low * low * ( 0.45 + 0.55 * low ) ) * film * far * uNwWet;
		vec3 back = reflect( - nwV, normalize( vec3( w.x, 1.0, w.y ) ) ); back.y = abs( back.y );
		vec3 seen = nwSkyBase( back ) * open * 0.8;
		if ( abs( vNwWorld.y - uNwMirrorY ) < 0.3 && uNwMirrorOn > 0.0 ) {
			vec4 p = uNwMirrorM * vec4( vNwWorld, 1.0 ); vec2 at = p.xy / p.w * 0.5 + 0.5 + w * vec2( 0.35, 1.0 ); float s = mix( 0.02, 0.005, pool );
			vec4 m = ( texture2D( uNwMirror, at + vec2( 0.0, s * 0.7 ) ) + texture2D( uNwMirror, at - vec2( 0.0, s * 0.7 ) ) ) * 0.5; seen = mix( seen, m.rgb * m.rgb, m.a * uNwMirrorOn * ( 1.0 - smoothstep( 0.12, 0.3, abs( vNwWorld.y - uNwMirrorY ) ) ) ); // 비탈에서는 서서히 사라진다
		}
		outgoingLight = outgoingLight * ( 1.0 - ( 0.3 + 0.25 * uNwRain ) * pool * far * uNwWet * ( 1.0 - 0.5 * fr ) );
		outgoingLight = mix( outgoingLight, seen, fr );
		outgoingLight += uNwLightColor * nwShade * smoothstep( 0.9985, 0.9995, dot( back, uNwLightDir ) ) * pool * far * uNwWet * 1.4;
	}
`;
