// quality.js — 화질 설정(자동/고화질/기본)과 저사양 자동 끄기 판단. THREE 비의존(node 테스트 가능).

export const PREF_KEY = 'nd_gfx';              // 'auto' | 'high' | 'basic'
export const AUTO_OFF_KEY = 'nd_gfx_autooff3';  // 게임이 크게 가벼워지면 숫자를 올려 한 번 더 시험한다. '1' = 자동 모드가 이 기기에서 성능 때문에 기본 화질로 내린 적 있음
export const FPS_MIN = 22;        // 이 값 미만이
export const LOW_SECONDS = 10;    // 이 시간(초) 이상 이어지면 기본 화질로 내린다
export const WARMUP_SECONDS = 3;  // 시작·전환 직후의 로딩 부하는 재지 않는다

const PREFS = ['auto', 'high', 'basic'];

export function readPref(storage) {
  try { const v = storage?.getItem(PREF_KEY); return PREFS.includes(v) ? v : 'auto'; } catch { return 'auto'; }
}
export function writePref(storage, v) {
  try { storage?.setItem(PREF_KEY, v); } catch { /* 저장 제한 환경 */ }
}
export function readAutoOff(storage) {
  try { return storage?.getItem(AUTO_OFF_KEY) === '1'; } catch { return false; }
}
export function writeAutoOff(storage, on) {
  try { if (on) storage?.setItem(AUTO_OFF_KEY, '1'); else storage?.removeItem(AUTO_OFF_KEY); } catch { /* 저장 제한 환경 */ }
}

// GPU 가속이 없는 소프트웨어 렌더러인지. GPU 이름으로 성능 등급을 매기지는 않는다(이름만으로는 부정확하다).
export function isSoftwareRenderer(name) {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name || ''));
}

// 시작 화질. 사용자가 직접 고른 값이 우선이고, 자동이면 소프트웨어 렌더러·WebGL1·이전 자동 끄기 기록이 있을 때 기본.
export function initialQuality({ pref, autoOff = false, software = false, webgl2 = true }) {
  if (pref === 'basic') return 'basic';
  if (pref === 'high') return 'high';
  return autoOff || software || !webgl2 ? 'basic' : 'high';
}

// 실행 중 FPS 감시. 약 1초 구간마다 FPS를 구하고, min 미만인 구간이 seconds 이상 이어지면 sample()이 true를 돌려준다.
export class FpsGuard {
  constructor({ min = FPS_MIN, seconds = LOW_SECONDS, warmup = WARMUP_SECONDS } = {}) {
    this.min = min; this.seconds = seconds; this.warmup = warmup;
    this.reset();
  }
  reset() { this.wait = this.warmup; this.t = 0; this.frames = 0; this.low = 0; }
  sample(dt) {
    if (!(dt > 0)) return false;
    if (this.wait > 0) { this.wait -= dt; return false; }
    this.t += dt; this.frames++;
    if (this.t < 1) return false;
    const fps = this.frames / this.t;
    this.low = fps < this.min ? this.low + this.t : 0;
    this.t = 0; this.frames = 0;
    return this.low >= this.seconds;
  }
}
