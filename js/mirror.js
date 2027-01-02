// mirror.js — 물과 젖은 길에 비친 도시. 카메라를 물 아래로 뒤집어 땅, 건물, 차를 작은 그림에 한 번 더 그린다(평면 반사).
// 가볍게 하는 법: 가로세로 1/3 크기, 두 프레임에 한 번, 물이 보일 때만, 가까운 청크만, 빛 계산 없는 재질.
import * as T from '../lib/three.module.js';
import { HANDHELD } from './device.js';
import { CHUNK } from './world.js';
import { surfaceKind } from './surface.js';
import { mirrored } from './buildings.js';
const FAR = 84, TOWER = 150, SCALE = HANDHELD ? 1 / 4 : 1 / 3;
const _f = new T.Frustum(), _m = new T.Matrix4(), _flip = new T.Matrix4();
export class Mirror {
  constructor(renderer, atlas, uniforms) {
    this.renderer = renderer; this.uniforms = uniforms; this.count = 0; this.drawn = 0;
    const target = this.target = new T.WebGLRenderTarget(320, 180, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }); uniforms.uNwMirror.value = target.texture;
    renderer.setRenderTarget(target); renderer.clear(); renderer.setRenderTarget(null);
    this.camera = new T.PerspectiveCamera(); this.camera.matrixAutoUpdate = false; this.camera.matrixWorldAutoUpdate = false;
    // 뒤집은 장면은 면의 앞뒤가 바뀌므로 뒷면을 그린다. 색은 밝기의 제곱근으로 적어 어두운 색을 살린다.
    this.material = new T.ShaderMaterial({ side: T.BackSide, toneMapped: false, uniforms: { ...atlas.uniforms, uY: { value: 0 }, uEye: { value: new T.Vector3() }, uLight: { value: new T.Color() } },
      vertexShader: 'attribute vec3 color;varying vec2 vUv;varying vec3 vC,vP;void main(){vUv=uv;vC=color;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}',
      fragmentShader: atlas.glsl + `uniform float uY;uniform vec3 uEye,uLight;varying vec2 vUv;varying vec3 vC,vP;
void main(){if(vP.y<uY-.02)discard;vec4 t=nwTile(vUv);vec3 c=mix(t.rgb*vC*uLight,t.rgb,t.a);gl_FragColor=vec4(sqrt(min(c,1.0)),1.0-smoothstep(${(FAR * .55).toFixed(1)},${FAR.toFixed(1)},distance(vP.xz,uEye.xz)));}` });
    // 차와 탈것: 빛 계산 없이 정점 색만 비춘다
    const body = this.body = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false, fog: false }); body.onBeforeCompile = (shader) => {
      shader.uniforms.uY = this.material.uniforms.uY; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nwAt=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nnwAt=instanceMatrix*nwAt;\n#endif\nvHigh=(modelMatrix*nwAt).y;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uY;varying float vHigh;').replace('#include <fog_fragment>', 'if(vHigh<uY-.02)discard;gl_FragColor=vec4(sqrt(min(gl_FragColor.rgb,1.0)),1.0);'); }; body.customProgramCacheKey = () => 'nd-mirror-body';
    this.towers = null; this.actors = () => []; this.calm = 0; this.last = 0; this.floor = -1;
    // 물을 처음 보는 순간 멈칫하지 않게 셰이더를 미리 만든다
    const dot = new T.Mesh(new T.PlaneGeometry(.01, .01), this.material); dot.frustumCulled = false; renderer.setRenderTarget(target); renderer.render(dot, this.camera); renderer.setRenderTarget(null); dot.geometry.dispose();
  }
  // 앞쪽 바닥 여러 곳 가운데 매끈한 길이 가장 많은 높이. 보도와 차도의 높이가 달라도 화면에 넓게 보이는 쪽을 고른다. 열 번에 한 번만 다시 잰다.
  street(world, eye) {
    if (this.road !== undefined && this.count % 10) return this.road; const votes = new Map(), e = this.view.elements, l = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / l, fz = -e[10] / l;
    for (const [a, b, n] of [[0, 0, 1], [4, 0, 2], [8, 0, 2], [14, 0, 2], [22, 0, 1], [7, -5, 1], [7, 5, 1], [14, -9, 1], [14, 9, 1]]) { const x = eye.x + fx * a - fz * b, z = eye.z + fz * a + fx * b, g = world.groundBelow(x, eye.y, z, 9); if (g !== null && surfaceKind(world.getBlock(Math.floor(x), Math.ceil(g) - 1, Math.floor(z)))[1] < .53) votes.set(g, (votes.get(g) ?? 0) + n + (g === this.road ? 1.5 : 0)); }
    let best = 2; this.road = -1; for (const [g, n] of votes) if (n > best) { best = n; this.road = g; } return this.road;
  }
  // 거울로 삼을 높이. 가까이에 물이 있으면 그 물, 아니면 앞쪽의 매끈한 길이다.
  plane(world, eye) {
    let best = 1e9, y = -1; for (const ch of world.chunks.values()) if (ch.pool > 0 && ch.tmesh?.visible && ch.pool < eye.y) { const d = Math.hypot((ch.cx + .5) * CHUNK - eye.x, (ch.cz + .5) * CHUNK - eye.z); if (d < best) { best = d; y = ch.pool; } }
    if (best > 20) { const g = this.street(world, eye); if (g > 0) return g; }
    return best < FAR ? y : -1;
  }
  // slow: 화면을 줄인 단계(0~3). 느릴수록 작게, 드물게, 가까운 것만 비춘다. 반사를 아예 끄지는 않는다(젖은 길이 말라 보인다).
  render(world, camera, light, slow = 0) {
    const every = slow < 2 ? 2 : slow + 1, shrink = slow < 2 ? 1 : .75, road = slow < 2 ? 60 : 44; this.tall = slow < 2 ? TOWER : 100;
    this.view = camera.matrixWorld; const u = this.uniforms, eye = camera.position, y = this.plane(world, eye), now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000); this.last = now; this.count++; this.drawn = 0;
    // 높이가 바뀌면 비친 그림이 튀지 않게 서서히 다시 나타난다
    if (y !== this.floor) { this.floor = y; this.calm = 0; } this.calm = Math.min(1, this.calm + dt * 2.2); u.uNwMirrorOn.value = y < 0 ? 0 : this.calm;
    if (y < 0) { u.uNwMirrorY.value = -1; return; }
    // 올려다보고 있어서 바닥이 화면에 없으면 쉰다
    { const e = camera.matrixWorld.elements, t = Math.tan(camera.fov * Math.PI / 360); if (-e[9] - t * Math.hypot(e[8], e[10]) * 1.05 > .02) { u.uNwMirrorY.value = y; return; } }
    if (u.uNwMirrorY.value === y && this.count % every) return; // 자리는 uNwMirrorM이 기억하므로 한 번 건너뛰어도 그림이 물에 붙어 있다
    const r = this.renderer, size = r.getDrawingBufferSize(this.size ??= new T.Vector2()), w = Math.max(160, Math.round(size.x * SCALE * shrink)), h = Math.max(90, Math.round(size.y * SCALE * shrink)); if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const c = this.camera, q = this.material.uniforms; u.uNwMirrorY.value = y; q.uY.value = y; q.uEye.value.copy(eye); q.uLight.value.copy(light);
    _flip.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); camera.updateMatrix();
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.matrixWorldInverse.copy(camera.matrix).invert().multiply(_flip); c.matrixWorld.copy(c.matrixWorldInverse).invert();
    u.uNwMirrorM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); _f.setFromProjectionMatrix(_m.copy(u.uNwMirrorM.value));
    const keep = []; for (const ch of world.chunks.values()) { const a = ch.mesh, b = ch.tmesh; if (b) { keep.push([b, b.visible, b.material]); b.visible = false; } if (!a) continue; keep.push([a, a.visible, a.material]); const box = a.geometry.boundingBox; a.visible = box.max.y > y && Math.hypot((ch.cx + .5) * CHUNK - eye.x, (ch.cz + .5) * CHUNK - eye.z) < (y === this.road ? road : FAR + 8) && _f.intersectsBox(box); a.material = this.material; if (a.visible) this.drawn++; }
    const color = r.getClearColor(new T.Color()), alpha = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.target); r.render(world.group, c); const clear = r.autoClear; r.autoClear = false; this.others(r, c, eye, light); r.autoClear = clear; r.setRenderTarget(null); r.setClearColor(color, alpha);
    for (const [o, v, m] of keep) { o.visible = v; o.material = m; }
  }
  // 거울 그림에 땅 말고도 건물과 차를 더 그린다
  others(r, c, eye, light) {
    const draw = (m, material) => { if (!m?.visible || m.isInstancedMesh && !m.count) return; const own = m.material, mask = m.layers.mask, cull = m.frustumCulled; m.material = material; m.layers.mask = 1; m.frustumCulled = !m.isInstancedMesh; r.render(m, c); m.material = own; m.layers.mask = mask; m.frustumCulled = cull; this.drawn++; };
    if (this.city?.root.visible) { this.towers ??= mirrored(this.city.uniforms, { uY: this.material.uniforms.uY, uEye: this.material.uniforms.uEye }); this.towers.color.copy(light);
      for (const m of this.city.root.children) { if (!m.geometry?.attributes.aFace) continue; const b = m.geometry.boundingBox; if (b.max.y > u0(this) && _f.intersectsBox(b) && Math.max(b.min.x - eye.x, eye.x - b.max.x, b.min.z - eye.z, eye.z - b.max.z) < this.tall) { const on = m.visible; m.visible = m.userData.near; const { start, count } = m.geometry.drawRange, { ends } = m.geometry.userData, rough = Math.min(start + count, ends[HANDHELD ? 0 : 1]); m.geometry.setDrawRange(0, rough); draw(m, this.towers); m.geometry.setDrawRange(start, count); m.visible = on; } } } // 화면 밖의 건물도 물웅덩이에는 비친다
    this.body.color.copy(light).multiplyScalar(1.25); for (const m of this.actors()) draw(m, this.body);
  }
}
const u0 = (mirror) => mirror.material.uniforms.uY.value;
