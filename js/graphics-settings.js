import { CHUNK } from './world.js';
import { FpsGuard, FPS_MIN, LOW_SECONDS, initialQuality, isSoftwareRenderer, readAutoOff, readPref, writeAutoOff, writePref } from './quality.js';

// Same defaults, cycle, fog and quality policy as nemoworld/main.js.
export class GraphicsSettings {
  constructor({ renderer, scene, camera, world, gfx, avatars, onQuality, onDowngrade, store, ui = id => document.getElementById(id) }) {
    Object.assign(this, { renderer, scene, camera, world, gfx, avatars, onQuality, onDowngrade, ui });
    this.store = store === undefined ? (() => { try { return window.localStorage; } catch { return null; } })() : store;
    this.pref = readPref(this.store);
    this.guard = new FpsGuard();
    this.timeOfDay = .3;
    this.dayNightOn = true;
    this.distance = 6;
    const gl = renderer.getContext();
    let name = '';
    try {
      name = gl.getParameter(gl.RENDERER) || '';
      if (/^webkit webgl$/i.test(name)) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) name = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || name;
      }
    } catch { /* Browser may hide the renderer name. */ }
    this.gpu = { software: isSoftwareRenderer(name), webgl2: renderer.capabilities.isWebGL2 };
    ui('gfx').value = this.pref;
    ui('gfx').addEventListener('change', e => this.selectQuality(e.target.value));
    ui('rd').addEventListener('input', e => this.setDistance(Number(e.target.value)));
    ui('dn').addEventListener('change', e => { this.dayNightOn = e.target.checked; });
    this.setDistance(6);
    this.applyQuality();
  }

  selectQuality(pref) {
    if (!['auto', 'high', 'basic'].includes(pref)) return;
    this.pref = pref;
    writePref(this.store, pref);
    if (pref === 'auto') writeAutoOff(this.store, false);
    this.applyQuality();
  }

  applyQuality() {
    this.setQuality(initialQuality({ pref: this.pref, autoOff: readAutoOff(this.store), ...this.gpu }));
    this.resetGuard();
  }

  setQuality(q) {
    this.gfx.setQuality(q, this.world);
    this.avatars.setLit(this.gfx.litFactory);
    this.onQuality?.(q === 'high');
    this.gfx.update(this.timeOfDay, 0, this.world, this.camera);
    this.ui('gfx-status').textContent = this.pref === 'high' ? '고화질로 실행해요. 느려져도 자동으로 끄지 않아요.'
      : this.pref === 'basic' ? '기본 화질로 가볍게 실행해요.'
      : q === 'high' ? `지금 고화질이에요. ${FPS_MIN}fps보다 느린 상태가 ${LOW_SECONDS}초 이어지면 기본 화질로 바뀌어요.`
      : this.gpu.software || !this.gpu.webgl2 ? '이 컴퓨터는 그래픽 가속을 쓸 수 없어 기본 화질로 실행해요.'
      : '이 컴퓨터에서 화면이 느려 기본 화질로 바꿨어요. 고화질을 고르면 다시 켤 수 있어요.';
  }

  setDistance(distance) {
    if (!Number.isInteger(distance) || distance < 3 || distance > 10) return;
    this.distance = distance;
    this.world.renderDistance = distance;
    this.world._buildOffsets();
    const far = distance * CHUNK - 4;
    this.scene.fog.near = this.indoor ? 14 : Math.max(8, far - CHUNK * 4.4) /* 안개가 가까이부터 낀다 */;
    this.scene.fog.far = this.indoor ? Math.min(far, 66) : far;
    this.camera.far = this.indoor ? far + CHUNK * 2 : far + 300; // 땅은 안개까지만 있지만 건물(buildings.js)은 더 멀리 보인다
    this.camera.updateProjectionMatrix();
    this.ui('rd-val').textContent = distance;
  }

  // 던전에 들어가고 나올 때 부른다. fog는 던전 안개 색이고 바깥은 null이다.
  setIndoor(fog) { this.indoor = fog !== null && fog !== undefined; this.gfx.setIndoor(fog); this.setDistance(this.distance); this.gfx.update(this.timeOfDay, 0, this.world, this.camera); this.resetGuard(); }
  toggleDayNight() { this.dayNightOn = !this.dayNightOn; this.ui('dn').checked = this.dayNightOn; }
  resetGuard() { this.guard.reset(); }

  update(raw, dt, playing, hidden = document.hidden) {
    if (playing && this.dayNightOn) this.timeOfDay = (this.timeOfDay + dt / 480) % 1;
    this.gfx.update(this.timeOfDay, dt, this.world, this.camera);
    if (playing && !hidden && this.pref === 'auto' && this.gfx.quality === 'high' && this.guard.sample(raw)) {
      writeAutoOff(this.store, true);
      this.setQuality('basic');
      this.onDowngrade?.();
    }
  }

  diagnostics() {
    return { preference: this.pref, quality: this.gfx.quality, distance: this.distance, dayNightOn: this.dayNightOn, timeOfDay: this.timeOfDay,
      fogNear: this.scene.fog.near, fogFar: this.scene.fog.far, cameraFar: this.camera.far, shadows: this.renderer.shadowMap.enabled };
  }
}
