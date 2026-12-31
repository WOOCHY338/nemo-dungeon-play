// mirror.js — 물에 비친 도시. 카메라를 물 아래로 뒤집어 땅과 건물만 작은 그림에 한 번 더 그린다(평면 반사).
// 가볍게 하는 법: 가로세로 1/3 크기, 두 프레임에 한 번, 물이 보일 때만, 가까운 청크만, 빛 계산 없는 재질.
import * as T from '../lib/three.module.js';
import { CHUNK } from './world.js';
const FAR = 84, SCALE = 1 / 3;
const _f = new T.Frustum(), _m = new T.Matrix4(), _flip = new T.Matrix4();
export class Mirror {
  constructor(renderer, atlas, uniforms) {
    this.renderer = renderer; this.uniforms = uniforms; this.count = 0; this.drawn = 0;
    const target = this.target = new T.WebGLRenderTarget(320, 180, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }); uniforms.uNwMirror.value = target.texture;
    renderer.setRenderTarget(target); renderer.clear(); renderer.setRenderTarget(null);
    this.camera = new T.PerspectiveCamera(); this.camera.matrixAutoUpdate = false; this.camera.matrixWorldAutoUpdate = false;
    // 뒤집은 장면은 면의 앞뒤가 바뀌므로 뒷면을 그린다. 색은 밝기의 제곱근으로 적어 어두운 색을 살린다.
    this.material = new T.ShaderMaterial({ side: T.BackSide, toneMapped: false, uniforms: { uMap: { value: atlas.texture }, uGlowMap: { value: atlas.glow }, uY: { value: 0 }, uEye: { value: new T.Vector3() }, uLight: { value: new T.Color() } },
      vertexShader: 'attribute vec3 color;varying vec2 vUv;varying vec3 vC,vP;void main(){vUv=uv;vC=color;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}',
      fragmentShader: `uniform sampler2D uMap,uGlowMap;uniform float uY;uniform vec3 uEye,uLight;varying vec2 vUv;varying vec3 vC,vP;
void main(){if(vP.y<uY-.02)discard;vec3 c=texture2D(uMap,vUv).rgb*vC*uLight+texture2D(uGlowMap,vUv).rgb*.95;gl_FragColor=vec4(sqrt(min(c,1.0)),1.0-smoothstep(${(FAR * .55).toFixed(1)},${FAR.toFixed(1)},distance(vP.xz,uEye.xz)));}` });
    // 물을 처음 보는 순간 멈칫하지 않게 셰이더를 미리 만든다
    const dot = new T.Mesh(new T.PlaneGeometry(.01, .01), this.material); dot.frustumCulled = false; renderer.setRenderTarget(target); renderer.render(dot, this.camera); renderer.setRenderTarget(null); dot.geometry.dispose();
  }
  // 보이는 물 가운데 가장 가까운 것의 높이를 거울로 삼는다
  plane(world, eye) {
    let best = 1e9, y = -1; for (const ch of world.chunks.values()) if (ch.pool > 0 && ch.tmesh?.visible && ch.pool < eye.y) { const d = Math.hypot((ch.cx + .5) * CHUNK - eye.x, (ch.cz + .5) * CHUNK - eye.z); if (d < best) { best = d; y = ch.pool; } }
    return best < FAR ? y : -1;
  }
  render(world, camera, light) {
    const u = this.uniforms, eye = camera.position, y = this.plane(world, eye); this.count++; this.drawn = 0;
    if (y < 0) { u.uNwMirrorY.value = -1; return; }
    if (u.uNwMirrorY.value === y && this.count % 2) return; // 자리는 uNwMirrorM이 기억하므로 한 번 건너뛰어도 그림이 물에 붙어 있다
    const r = this.renderer, size = r.getDrawingBufferSize(this.size ??= new T.Vector2()), w = Math.max(160, Math.round(size.x * SCALE)), h = Math.max(90, Math.round(size.y * SCALE)); if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const c = this.camera, q = this.material.uniforms; u.uNwMirrorY.value = y; q.uY.value = y; q.uEye.value.copy(eye); q.uLight.value.copy(light);
    _flip.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); camera.updateMatrix();
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.matrixWorldInverse.copy(camera.matrix).invert().multiply(_flip); c.matrixWorld.copy(c.matrixWorldInverse).invert();
    u.uNwMirrorM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); _f.setFromProjectionMatrix(_m.copy(u.uNwMirrorM.value));
    const keep = []; for (const ch of world.chunks.values()) { const a = ch.mesh, b = ch.tmesh; if (b) { keep.push([b, b.visible, b.material]); b.visible = false; } if (!a) continue; keep.push([a, a.visible, a.material]); const box = a.geometry.boundingBox; a.visible = box.max.y > y && Math.hypot((ch.cx + .5) * CHUNK - eye.x, (ch.cz + .5) * CHUNK - eye.z) < FAR + 8 && _f.intersectsBox(box); a.material = this.material; if (a.visible) this.drawn++; }
    const color = r.getClearColor(new T.Color()), alpha = r.getClearAlpha(), on = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setClearColor(0, 0); r.setRenderTarget(this.target); r.render(world.group, c); r.setRenderTarget(null); r.setClearColor(color, alpha); r.shadowMap.enabled = on;
    for (const [o, v, m] of keep) { o.visible = v; o.material = m; }
  }
}
