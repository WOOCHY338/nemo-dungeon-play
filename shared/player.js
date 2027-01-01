// player.js — 1인칭 플레이어: 마우스 시점 · WASD 이동 · 중력/점프 · 물속 수영 · AABB 충돌 · 서버 공유 물리
import { isSolid, isLiquid, waterHeight, BUILDING } from '../js/blocks.js';
import { RIDES, WATERCRAFT, DRAFT, SUB_TOP, waterNear, drive, walkTrain, passThrough, passing } from './vehicles.js';

const HW = 0.3;        // 몸 반폭
const PH = 1.8;        // 키
const EYE = 1.62;      // 눈 높이
const GRAVITY = -30;
const JUMP_V = 9.2;
const WALK = 4.7;
const SPRINT = 7.6;
const WATER_WALK = 3.4;
const WATER_SPRINT = 4.8;
const WATER_GRAVITY = -6;
const WATER_SINK = 2.2;
const WATER_DRAG = 10;
const SWIM_UP = 4.6;
const SWIM_ACCEL = 30;
const SURFACE_DEPTH = 0.45;
const SURFACE_EXIT_DEPTH = 0.65;
const WATER_EXIT_V = JUMP_V;
const E = 1e-3;
// 부스터 대시(단위는 1/60초). 발이 땅에 있을 때만 하고, 앞의 DASH_SAFE 동안은 맞지 않는다.
const DASH_V = 15;
const DASH_TICKS = 13;
export const DASH_WAIT = 54;
const DASH_SAFE = 17;

export class Player {
  constructor() {


    this.pos = { x: 0, y: 40, z: 0 };  // 발 위치
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;     // Y축 회전(좌우)
    this.pitch = 0;   // X축 회전(상하)
    this.onGround = false;
    this.dashWait = 0; this.dashX = 0; this.dashZ = 0; this.dashHeld = false;
    this.swift = 0; this.clock = 0; this.halt(); // clock은 기차 시각이다. 입력을 하나 처리할 때마다 1씩 는다.

    this.reach = 5; // 부수기·놓기·조준 테두리 공통 거리(칸). 2026-09-28 4 → 5(마인크래프트 크리에이티브와 같음)
  }

  // 대시로 공격을 피하는 중인가
  get slipping() { return this.dashWait > DASH_WAIT - DASH_SAFE; }
  get hw() { return RIDES[this.ride]?.half ?? HW; }
  get ph() { return RIDES[this.ride]?.tall ?? PH; }
  // 탈것에서 내린 상태로 되돌린다. train/u/v는 기차 번호와 기차 안의 자리다.
  halt() { this.ride = ''; this.grade = 0; this.crash = 0; this.heading = this.yaw; this.speed = 0; this.turn = 0; this.boost = false; this.train = 0; this.u = 0; this.v = 0; }
  // 그 자리에 몸이 들어가지 않으면 true
  inside(world) { const a = this.hw - E, p = this.pos; return this._slab(world, Math.floor(p.x - a), Math.floor(p.x + a), Math.floor(p.y + E), Math.floor(p.y + this.ph - E), Math.floor(p.z - a), Math.floor(p.z + a)); }
  // 오토바이나 하늘 차에 올라탄다. 둘레가 조금 울퉁불퉁하면 살짝 떠서 탄다. 자리가 없으면 false.
  mount(kind, world, grade = 0) {
    if (WATERCRAFT.includes(kind)) { // 가까운 물 위에 띄운다
      const at = waterNear(this, world, kind === 'sub' ? 3 : 2); if (!at) return false; const was = { ...this.pos }; this.halt(); this.ride = kind; this.grade = grade;
      this.pos.x = at.x; this.pos.z = at.z; this.pos.y = at.y - (kind === 'sub' ? SUB_TOP : DRAFT); if (!this.inside(world)) { this.dashWait = 0; this.vel.x = this.vel.y = this.vel.z = 0; return true; }
      Object.assign(this.pos, was); this.halt(); return false;
    }
    const y = this.pos.y; this.halt(); this.ride = kind; this.grade = grade; for (let k = 0; k < 3; k++) { this.pos.y = y + k; if (!this.inside(world)) { this.dashWait = 0; this.vel.x = this.vel.z = 0; return true; } }
    this.pos.y = y; this.halt(); return false;
  }
  setPosition(x, y, z) { this.halt(); this.dashWait = 0; this.pos.x = x; this.pos.y = y; this.pos.z = z; this.vel.x = this.vel.y = this.vel.z = 0; }

  look(dx, dy, sens = 0.0024) {
    // 바닥/하늘을 수직으로 볼수록(=pitch가 ±90°에 가까울수록) 같은 yaw가
    // 화면 전체를 회전시켜 어지럽다. pitch가 수직에 가까울수록 좌우 감도를
    // 낮춰 완화한다(수평 1.0 → 수직 0.4). 0으로는 두지 않아 회전은 유지.
    const yawDamp = 0.4 + 0.6 * Math.cos(this.pitch);
    this.yaw -= dx * sens * yawDamp;
    this.pitch -= dy * sens;
    const lim = 1.55;
    if (this.pitch > lim) this.pitch = lim;
    if (this.pitch < -lim) this.pitch = -lim;
  }


  // 시선 방향 단위벡터
  // 눈 위치(월드 좌표) — 낚시 조준(fishing.js findCastTarget)에 쓴다.
  eyePos() { return { x: this.pos.x, y: this.pos.y + EYE, z: this.pos.z }; }

  dir() {
    const cp = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cp,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp,
    };
  }

  update(dt, input, world) {
    dt = Math.min(dt, 0.05); // 큰 프레임 점프 시 터널링 방지
    this.clock++; if (this.ride === 'train') return walkTrain(this, dt, input); if (passing(this.ride)) return passThrough(this, dt, input); if (this.ride) return drive(this, dt, input, world);

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let mf = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    let ms = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const len = Math.hypot(mf, ms);
    if (len > 0) { mf /= len; ms /= len; }

    // 한 칸 턱은 걸어서 오르내린다. 땅과 길이 매끈하게 그려지므로 보이지 않는 계단에 걸리면 안 된다.
    const waterTop = this._waterTop(world), walking = this.onGround && !input.jump;
    const inWater = waterTop > -Infinity;

    // 요(yaw) 기준 전후/좌우 → 월드 XZ
    const fwd = { x: -sin, z: -cos };
    const rgt = { x: cos, z: -sin };
    const speed = (inWater
      ? (input.sprint ? WATER_SPRINT : WATER_WALK)
      : (input.sprint && !input.charge ? SPRINT : WALK)) * (inWater ? 1 : 1 + this.swift);
    this.vel.x = (fwd.x * mf + rgt.x * ms) * speed;
    this.vel.z = (fwd.z * mf + rgt.z * ms) * speed;
    // 누른 방향으로 대시한다. 방향을 누르지 않았으면 뒤로 물러난다.
    if (this.dashWait > 0) this.dashWait--;
    if (input.dash && !this.dashHeld && !this.dashWait && this.onGround && !inWater) {
      const f = len ? mf : -1; this.dashX = fwd.x * f + rgt.x * ms; this.dashZ = fwd.z * f + rgt.z * ms; this.dashWait = DASH_WAIT;
    }
    this.dashHeld = Boolean(input.dash);
    if (this.dashWait > DASH_WAIT - DASH_TICKS) { const k = DASH_V * (.55 + .45 * (this.dashWait - DASH_WAIT + DASH_TICKS) / DASH_TICKS); this.vel.x = this.dashX * k; this.vel.z = this.dashZ * k; }

    // 수평 이동 + 충돌 해소 (수면에서 물가 블록에 닿았는지 판정하기 위해 먼저 처리)
    this.pos.x += this.vel.x * dt;
    const hitX = !(walking && !inWater && this._climb(world)) && this._resolveX(world);
    this.pos.z += this.vel.z * dt;
    const hitZ = !(walking && !inWater && this._climb(world)) && this._resolveZ(world);
    const hitWall = hitX || hitZ;

    if (inWater) {
      const submerged = waterTop - this.pos.y;
      if (input.jump) {
        if (hitWall && submerged <= SURFACE_EXIT_DEPTH && this.vel.y <= SWIM_UP) {
          this.vel.y = WATER_EXIT_V;
          this.onGround = false;
        } else if (this.vel.y > SWIM_UP) {
          this.vel.y += WATER_GRAVITY * dt;
        } else {
          if (this.vel.y < -WATER_SINK) {
            this.vel.y += (-WATER_SINK - this.vel.y) * Math.min(1, WATER_DRAG * dt);
          }
          const targetVy = Math.max(-1.2, Math.min(SWIM_UP, ((submerged - SURFACE_DEPTH) / 0.35) * SWIM_UP));
          if (this.vel.y < targetVy) this.vel.y = Math.min(targetVy, this.vel.y + SWIM_ACCEL * dt);
          else this.vel.y = Math.max(targetVy, this.vel.y - SWIM_ACCEL * dt);
        }
      } else if (this.vel.y < -WATER_SINK) {
        this.vel.y += (-WATER_SINK - this.vel.y) * Math.min(1, WATER_DRAG * dt);
      } else {
        this.vel.y = Math.max(-WATER_SINK, this.vel.y + WATER_GRAVITY * dt);
      }
    } else {
      this.vel.y = Math.max(-55, this.vel.y + GRAVITY * dt);
      if (input.jump && this.onGround && !this.jumpHeld) { this.vel.y = JUMP_V; this.onGround = false; }
    }
    this.jumpHeld = Boolean(input.jump);

    this.pos.y += this.vel.y * dt;
    this._resolveY(world);
    if (walking && !inWater && !this.onGround && this.vel.y <= 0) {
      const a = this.hw - E, p = this.pos, y = Math.round(p.y) - 2;
      if (p.y > y + 1.5 && this._slab(world, Math.floor(p.x - a), Math.floor(p.x + a), y, y, Math.floor(p.z - a), Math.floor(p.z + a))) { p.y = y + 1; this.vel.y = 0; this.onGround = true; }
    }
  }
  // 막힌 것이 한 칸 높이이고 그 위에 몸이 들어가면 올라선다. 난간, 계산대 같은 건물 블록은 뛰어야 넘는다.
  _climb(world) {
    if (!this.inside(world)) return false; const a = this.hw - E, p = this.pos, y = p.y, low = Math.floor(y + E);
    for (let x = Math.floor(p.x - a); x <= Math.floor(p.x + a); x++) for (let z = Math.floor(p.z - a); z <= Math.floor(p.z + a); z++) if (world.getBlock(x, low, z) === BUILDING) return false;
    p.y = low + 1;
    if (!this.inside(world)) { this.vel.y = 0; return true; } this.pos.y = y; return false;
  }

  _waterTop(world) {
    const HW = this.hw, PH = this.ph, x0 = Math.floor(this.pos.x - HW + E), x1 = Math.floor(this.pos.x + HW - E);
    const z0 = Math.floor(this.pos.z - HW + E), z1 = Math.floor(this.pos.z + HW - E);
    const y0 = Math.floor(this.pos.y + E), y1 = Math.floor(this.pos.y + PH - E);
    let top = -Infinity;
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) {
          const id = world.getBlock(x, y, z);
          if (isLiquid(id)) {
            const h = y + waterHeight(id);
            if (h > this.pos.y + E && h > top) top = h;
          }
        }
    return top;
  }

  _slab(world, x0, x1, y0, y1, z0, z1) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++)
          if (isSolid(world.getBlock(x, y, z))) return true;
    return false;
  }
  // 오토바이는 물 위를 달린다.
  _waves(world, x0, x1, y, z0, z1) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (isLiquid(world.getBlock(x, y, z))) return true; return false; }
  _resolveX(world) {
    const HW = this.hw, PH = this.ph;
    const y0 = Math.floor(this.pos.y + E), y1 = Math.floor(this.pos.y + PH - E);
    const z0 = Math.floor(this.pos.z - HW + E), z1 = Math.floor(this.pos.z + HW - E);
    if (this.vel.x > 0) { const x = Math.floor(this.pos.x + HW); if (this._slab(world, x, x, y0, y1, z0, z1)) { this.pos.x = x - HW - E; this.vel.x = 0; return true; } }
    else if (this.vel.x < 0) { const x = Math.floor(this.pos.x - HW); if (this._slab(world, x, x, y0, y1, z0, z1)) { this.pos.x = x + 1 + HW + E; this.vel.x = 0; return true; } }
    return false;
  }
  _resolveZ(world) {
    const HW = this.hw, PH = this.ph;
    const y0 = Math.floor(this.pos.y + E), y1 = Math.floor(this.pos.y + PH - E);
    const x0 = Math.floor(this.pos.x - HW + E), x1 = Math.floor(this.pos.x + HW - E);
    if (this.vel.z > 0) { const z = Math.floor(this.pos.z + HW); if (this._slab(world, x0, x1, y0, y1, z, z)) { this.pos.z = z - HW - E; this.vel.z = 0; return true; } }
    else if (this.vel.z < 0) { const z = Math.floor(this.pos.z - HW); if (this._slab(world, x0, x1, y0, y1, z, z)) { this.pos.z = z + 1 + HW + E; this.vel.z = 0; return true; } }
    return false;
  }
  _resolveY(world) {
    const HW = this.hw, PH = this.ph;
    const x0 = Math.floor(this.pos.x - HW + E), x1 = Math.floor(this.pos.x + HW - E);
    const z0 = Math.floor(this.pos.z - HW + E), z1 = Math.floor(this.pos.z + HW - E);
    this.onGround = false;
    if (this.vel.y <= 0) {
      const y = Math.floor(this.pos.y - E);
      if (this._slab(world, x0, x1, y, y, z0, z1) || this.ride === 'bike' && this._waves(world, x0, x1, y, z0, z1)) { this.pos.y = y + 1; this.vel.y = 0; this.onGround = true; }
    } else {
      const y = Math.floor(this.pos.y + PH);
      if (this._slab(world, x0, x1, y, y, z0, z1)) { this.pos.y = y - PH - E; this.vel.y = 0; }
    }
  }

  snapshot() { return { pos: {...this.pos}, vel: {...this.vel}, yaw: this.yaw, pitch: this.pitch, onGround: this.onGround, jumpHeld: this.jumpHeld, dashWait: this.dashWait, dashX: this.dashX, dashZ: this.dashZ, dashHeld: this.dashHeld, swift: this.swift, clock: this.clock, ride: this.ride, grade: this.grade, heading: this.heading, speed: this.speed, turn: this.turn, boost: this.boost, train: this.train, u: this.u, v: this.v }; }
  restore(s) { Object.assign(this.pos, s.pos); Object.assign(this.vel, s.vel); this.yaw=s.yaw; this.pitch=s.pitch; this.onGround=s.onGround; this.jumpHeld=s.jumpHeld; this.dashWait=s.dashWait??0; this.dashX=s.dashX??0; this.dashZ=s.dashZ??0; this.dashHeld=!!s.dashHeld; this.clock=s.clock??this.clock; this.swift=s.swift??0; this.halt(); if(s.ride)Object.assign(this,{ride:s.ride,grade:s.grade??0,heading:s.heading,speed:s.speed,turn:s.turn,boost:s.boost,train:s.train,u:s.u,v:s.v}); }
}
