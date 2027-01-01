// solo-game.js — 혼자 하는 버전의 게임 규칙. 원래 서버가 하던 몬스터 움직임, 전투, 보상, 던전 진행을 브라우저 안에서 계산한다.
// 화면(main.js)은 원래 서버에게 하던 것과 똑같이 입력을 보내고 스냅숏을 받는다.
import { GameWorldGen } from './game-worldgen.js';
import { CHUNK, HEIGHT } from './worldgen.js';
import { AIR, BEDROCK, LOG, LEAVES, SPRUCE_LOG, SPRUCE_LEAVES, CITY_ROOF, BUILDING, isSolid, isLiquid } from './blocks.js';
import { isPlazaProtected } from './plaza.js';
import { Player } from '../shared/player.js';
import { SEED, STEP } from '../shared/protocol.js';
import { REGIONS, AREAS, GATE_REACH, regionOf, inCamp, confine, zoneOf, inWorld, openSea, inKorea } from '../shared/regions.js';
import { BEOM, inBeom } from '../shared/beom-city.js';
import { roadDistance } from '../shared/roads.js';
import { highwayGap } from '../shared/highway.js';
import { dungeonOf, dungeonSpec, bossSpec, BOSS_ATTACKS, BOSS_REST } from '../shared/dungeons.js';
import { config, MAX_TIER } from '../shared/balance-config.js';
import { stats, damage, levelFor, xpRequired } from '../shared/stats.js';
import { MODELS, SPECIES, monsterSpec } from '../shared/catalog.js';
import { rawDamage } from '../shared/monster-balance.js';
import { covers, forward, along, REACH_Y } from '../shared/attacks.js';
import { WEAPONS, WEAPON_PRICE, LOOT, LOOT_CHANCE, BOSS_LOOT, lootOf, sellPrice, lootValue, owns } from '../shared/arms.js';
import { shopNear } from '../shared/towns.js';
import { LIGHT, inLight } from '../shared/light-city.js';
import { FARE } from '../shared/rail.js';
import { RIDES, RIDE_KINDS, WATERCRAFT, readRides, trainNear, board, alight, liftNear, turnstileNear, pass, passing } from '../shared/vehicles.js';
import { TOWER_DUNGEON as TOWER, TOWER_GATE, HQ_DUNGEON as HQ, HQ_GATE, orbs, gateAt } from '../shared/tower.js';
import { CityRules } from './city-rules.js';
import { readCity, ARENA, ARENA_GATE } from '../shared/city-life.js';
import { spotNear } from '../shared/light-venues.js';
import { SeaRules } from './sea-rules.js';
import { AllyRules } from './ally-rules.js';
import { FAVORS, readFavors, favorDone, favorOpen, favorCount } from '../shared/quests.js';
import { SCENES, SCENES2, pendingStory, zeroJoined } from '../shared/story.js';
import { appearance, validAppearance } from '../shared/appearance.js';

const ARMOR = ['head', 'chest', 'hands', 'legs', 'feet'], SLOTS = [...WEAPONS, ...ARMOR];
const SWORD = { reach: 2.9, half: Math.PI / 6 };
const MELEE_HALF = Math.PI / 3;
const BODY = .4;
const CORPSE_TICKS = 70;
const LEAP_KINDS = ['leap', 'hop'];
const TREE = [LOG, LEAVES, SPRUCE_LOG, SPRUCE_LEAVES, CITY_ROOF, BUILDING];
// 섬을 바둑판처럼 나눈 칸. 플레이어 가까운 칸에만 몬스터를 두고, 멀어지면 치운다. ON은 화면이 만든 땅(약 96칸)보다 안쪽이어야 한다.
const CELL = 36, ON = 72, OFF = 104, HERD = 5, WILD = 3, SIGHT = 84;
// 구역마다 하나씩 있는 강한 몬스터. fire는 불꽃 모델이 따로 있는 종만 쓴다.
const UPPER = { 1: ['mine-slime', true], 2: ['vine-alpha', false], 3: ['stone-captain', false], 4: ['frost-cub', false], 5: ['fire-stone-guard', false], 6: ['sand-scorpion', false], 9: ['iron-turtle', false], 10: ['dokkaebi', false], 11: ['tiger-cub', false], 12: ['palace-guard', false] };
const PLACES = 13; // 던전과 도시 번호의 끝. 저장의 done과 found는 번호에서 1을 뺀 자리에 적는다
const LANDS = id => { const land = SPECIES[id].land; return land === 'korea' ? 9 : land ? 0 : 1; }; // 그 종이 사는 섬의 첫 구역 번호
const countCleared = done => REGIONS.filter(r => done[r.id - 1]).length; // 1부의 던전 여섯 곳 가운데 깬 수
const ELITES = ['vine-alpha', 'stone-captain', 'king-octopus'];

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const between = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fail = text => { throw Error(text); };

// 화면이 이미 만든 청크가 있으면 그것을 읽고, 없는 곳만 같은 생성기로 직접 만든다.
class Terrain {
  constructor(world) { this.world = world; this.gen = world?.gen ?? new GameWorldGen(SEED); this.chunks = new Map(); this.last = null; }
  // 바로 앞에 읽은 청크를 기억한다. 화면이 청크를 바꿀 수 있으므로 한 틱이 시작될 때마다 잊는다.
  forget() { this.last = null; }
  // 화면이 그 자리의 땅을 만들었는가. 아직이면 몬스터를 두거나 움직이지 않는다(여기서 만들면 게임이 멈칫한다).
  ready(x, z) { return !this.world || !!this.world.chunks.get(Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK))?.generated; }
  getBlock(x, y, z) {
    if (y < 0) return BEDROCK;
    if (y >= HEIGHT) return AIR;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), last = this.last; let chunk = last?.chunk;
    if (last?.cx !== cx || last.cz !== cz) { chunk = this.chunkAt(cx, cz); this.last = { cx, cz, chunk }; }
    return chunk.data[(x - cx * CHUNK) + (z - cz * CHUNK) * CHUNK + y * CHUNK * CHUNK];
  }
  chunkAt(cx, cz) {
    const key = cx + ',' + cz, seen = this.world?.chunks.get(key); if (seen?.generated) return seen;
    let chunk = this.chunks.get(key); if (!chunk) { chunk = { cx, cz, data: new Uint8Array(CHUNK * CHUNK * HEIGHT) }; this.gen.generate(chunk); this.chunks.set(key, chunk); }
    return chunk;
  }
  solid(x, y, z) { return isSolid(this.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))); }
  // y 근처에서 설 수 있는 높이. 한 칸은 오르고 세 칸까지는 내려간다.
  floor(x, y, z) {
    const X = Math.floor(x), Z = Math.floor(z), base = Math.round(y);
    for (let h = base + 1; h >= base - 3; h--) {
      if (!isSolid(this.getBlock(X, h - 1, Z))) continue;
      return isSolid(this.getBlock(X, h, Z)) || isSolid(this.getBlock(X, h + 1, Z)) || isLiquid(this.getBlock(X, h, Z)) ? null : h;
    }
    return null;
  }
  surface(x, z) {
    const X = Math.floor(x), Z = Math.floor(z);
    for (let y = Math.min(HEIGHT - 1, this.gen.columnInfo(X, Z).h + 18); y > 0; y--) {
      const b = this.getBlock(X, y, Z);
      if (b !== AIR) return isSolid(b) && !TREE.includes(b) ? y + 1 : null;
    }
    return null;
  }
  // 두 점 사이가 벽으로 막히지 않았는가
  clear(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / .4);
    for (let i = 1; i < n; i++) { const k = i / n; if (this.solid(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k)) return false; }
    return true;
  }
}

function readSave(raw) {
  const whole = (v, lo, hi, or) => Number.isFinite(v) ? between(Math.floor(v), lo, hi) : or;
  const s = raw && typeof raw === 'object' ? raw : {}, before = whole(s.cleared, 0, REGIONS.length, 0);
  // 오픈 월드가 되기 전의 저장에는 done(깬 던전)과 found(찾은 도시)가 없다. 그때는 순서대로만 깰 수 있었다.
  const slots = Array.from({ length: PLACES }, (_, i) => i), done = slots.map(i => Array.isArray(s.done) ? !!s.done[i] : i < before), found = slots.map(i => !i || i === LIGHT.id - 1 || i !== 7 && (Array.isArray(s.found) ? !!s.found[i] : i <= before && i < REGIONS.length));
  const town = whole(s.region, 1, PLACES, 1);
  // 가게가 생기기 전의 저장에는 owned와 loot가 없다. 그때는 검과 도끼를 가지고 있었다.
  const owned = { axe: s.owned ? !!s.owned.axe : true, spear: !!s.owned?.spear, hammer: !!s.owned?.hammer };
  return {
    xp: whole(s.xp, 0, 1e7, 0), gold: whole(s.gold, 0, 1e9, config.startingGold), potions: whole(s.potions, 0, config.potion.stock, config.potion.stock),
    kills: whole(s.kills, 0, 1e9, 0), cleared: countCleared(done), done, found, region: found[town - 1] ? town : 1,
    weapon: WEAPONS.includes(s.weapon) && owns(owned, s.weapon) ? s.weapon : 'sword', owned, loot: LOOT.map((_, i) => whole(s.loot?.[i], 0, 9999, 0)), gear: Object.fromEntries(SLOTS.map(k => [k, WEAPONS.includes(k) && !owns(owned, k) ? 0 : whole(s.gear?.[k], 0, MAX_TIER, 0)])),
    // 탈것을 사기 전의 저장에는 rides가 없다. rides는 가진 등급의 번호들, pick은 부를 때 나오는 등급이다. seen은 본 이야기 수, zero는 제로를 이겼는가, ending은 고른 끝이다.
    ...readRides(s.rides, s.pick), seen: whole(s.seen, 0, SCENES.length, 0), zero: !!s.zero, ending: s.zero && ['forgive', 'leave'].includes(s.ending) ? s.ending : '',
    // 2부: seen2는 본 장면 수, freed는 범의 기억을 돌려주었는가, favors는 부탁마다 한 수, partner는 제로와 함께 다니기
    seen2: whole(s.seen2, 0, SCENES2.length, 0), freed: !!s.freed, favors: readFavors(s.favors), partner: s.partner !== false,
    appearance: validAppearance(s.appearance) ? s.appearance : null, city: readCity(s.city),
  };
}

export class SoloGame {
  constructor({ world = null, save = null, look = null, random = Math.random, now = () => performance.now(), freeRides = false } = {}) {
    this.freeRides = freeRides; // 시험 모드. 저장하지 않는다
    this.terrain = new Terrain(world); this.random = random; this.now = now;
    this.data = readSave(save); this.data.appearance = appearance(look ?? this.data.appearance);
    this.body = new Player(); this.monsters = []; this.pending = []; this.cells = new Map(); this.run = null;
    this.tick = 0; this.ack = 0; this.nextId = 1; this.runs = 0; this.swings = 0; this.hurts = 0; this.wait = 0; this.calmAt = 0;
    this.combo = -1; this.comboAt = -999; this.charge = 0; this.ready = false; this.evades = 0; this.dodged = false; this.strikeKind = { step: 0, heavy: false };
    this.crashes = 0; this.crash = null; this.potionAt = -Infinity; this.lastHit = null; this.lastClear = null; this.clears = 0;
    this.city = new CityRules(this); this.sea = new SeaRules(this); this.allies = new AllyRules(this); this.refresh(); this.hp = this.progress.maxHp; this.toCamp(this.data.region);
  }

  // ---------- 저장되는 값과 능력치 ----------
  refresh() {
    const d = this.data, level = levelFor(d.xp), s = this.city.shape(stats(level, [d.gear[d.weapon], ...ARMOR.map(k => d.gear[k])], d.weapon));
    let used = 0; for (let i = 1; i < level; i++) used += xpRequired(i);
    // 화면은 progress가 새 객체로 바뀌었을 때만 보상과 레벨 상승을 보여 준다.
    this.progress = { level, xp: d.xp, xpInLevel: d.xp - used, nextXp: level < config.maxLevel ? xpRequired(level) : 0, gold: d.gold, potions: d.potions, kills: d.kills, cleared: d.cleared, done: [...d.done], found: [...d.found],
      weapon: d.weapon, gear: { ...d.gear }, owned: { ...d.owned }, loot: [...d.loot], rides: structuredClone(d.rides), pick: { ...d.pick }, freeRides: this.freeRides, seen: d.seen, seen2: d.seen2, freed: d.freed, favors: { ...d.favors }, partner: d.partner, zero: d.zero, ending: d.ending, appearance: d.appearance, city: structuredClone(d.city), maxHp: s.maxHp, attack: s.attack, armor: s.armor, interval: s.interval };
  }
  gain(xp, gold) {
    const level = this.progress.level; this.data.xp += Math.round(xp * (1 + this.city.mod('xp'))); this.data.gold += gold; this.refresh();
    if (this.progress.level > level) this.hp = this.progress.maxHp;
  }

  // ---------- 장소 ----------
  get safe() { return this.place.k === 'field' && this.safeAt(this.body.pos); }
  safeAt(p) { return isPlazaProtected(Math.floor(p.x), 0, Math.floor(p.z)) || inCamp(p) || flat(p, TOWER_GATE) <= GATE_REACH + 1 || inLight(p) || inBeom(p); }
  toField(region, p) {
    this.allies?.reset();    this.place = { k: 'field', region }; this.body.setPosition(p.x, p.y, p.z); this.wait = 0; this.ticket = false;
    this.monsters = []; this.pending = []; this.cells.clear(); this.explore();
  }
  // 걸어 다니는 동안: 지금 있는 구역을 알아내고, 처음 온 도시를 찾은 것으로 적는다. data.region은 마지막으로 들른 도시다.
  explore() {
    const p = this.body.pos, region = zoneOf(p, this.place.region); if (region !== this.place.region) this.place = { k: 'field', region };
    if (flat(p, LIGHT.camp) < 16 && Math.abs(p.y - LIGHT.camp.y) < 8) { this.data.region = LIGHT.id; return; }
    if (inBeom(p)) { if (p.y < BEOM.floor + 30) { this.data.region = BEOM.id; this.discover(BEOM.id); } return; }
    const camp = regionOf(region).camp; if (flat(p, camp) > (camp.radius || 12) + 2 || Math.abs(p.y - camp.y) > 8) return;
    this.data.region = region; this.discover(region);
  }
  discover(id) { if (this.data.found[id - 1]) return; this.data.found[id - 1] = true; this.refresh(); }
  // 부탁 하나가 나아간다. 다 하면 그 자리에서 보답을 준다.
  favor(f, value) {
    const d = this.data; if (!favorOpen(f, d) || favorDone(f, d) || d.favors[f.id] === value) return; d.favors[f.id] = value;
    if (favorDone(f, d)) { this.gain(f.reward.xp, f.reward.gold); this.city.tell(`부탁 끝: ${f.title}`, `${f.who}에게서 ${f.reward.gold}크레딧과 경험치 ${f.reward.xp}을 받았어요`, 'clear'); }
    else { this.refresh(); if (f.kind === 'visit') this.city.tell(f.title, `${favorCount(f, d)}/${f.need}`, 'found'); }
  }
  // 부탁받은 곳에 들렀는지 가끔 본다
  visit() { const p = this.body.pos; for (const f of FAVORS) if (f.kind === 'visit') f.places.forEach((q, i) => { if (flat(p, q) < q.r) this.favor(f, this.data.favors[f.id] | 1 << i); }); }
  // 쓰러지거나 갇혔을 때 돌아가는 곳: 찾은 도시 가운데 가장 가까운 곳. 라이트 시티는 처음부터 갈 수 있다.
  nearestTown() { return [...AREAS.filter(r => this.data.found[r.id - 1]), LIGHT, ...this.data.found[BEOM.id - 1] ? [BEOM] : []].reduce((a, b) => flat(b.camp, this.body.pos) < flat(a.camp, this.body.pos) ? b : a).id; }
  // 도시 한가운데에는 화로가 있어서 그 옆에 세운다.
  toCamp(id) { const c = (id === LIGHT.id ? LIGHT : id === BEOM.id ? BEOM : regionOf(id)).camp; this.toField(regionOf(id) ? id : zoneOf(c), { x: c.x, y: c.y, z: c.z + (c.radius ? 2 : 0) }); }
  // id는 던전 번호다. 구역 던전은 구역 번호와 같고, 제로의 탑만 따로 문이 있다.
  toGate(id) { if (id === ARENA) { this.toField(ARENA_GATE.region, ARENA_GATE); return; } const g = id === TOWER ? TOWER_GATE : id === HQ ? HQ_GATE : regionOf(id).gate; this.toField(regionOf(id) ? id : zoneOf(g), { x: g.x + g.facing[0] * 3, y: g.y, z: g.z + g.facing[1] * 3 }); }
  toDungeon(run) {
    this.run = run; const d = dungeonOf(run.id); this.place = { k: 'dungeon', id: run.id }; this.pending = []; this.monsters = run.monsters; this.syncPlace();
    this.body.setPosition(d.entry.x, d.entry.y, d.entry.z); this.wait = 0; this.allies.reset();
  }
  syncPlace() {
    const r = this.run, d = dungeonOf(r.id);
    this.place = { k: 'dungeon', id: r.id, opened: r.opened, cleared: r.cleared, limit: r.opened < d.doors.length ? d.doors[r.opened] - .5 : null, left: r.monsters.filter(m => m.hp > 0 && m.room === r.opened).length };
  }

  // ---------- 몬스터 만들기 ----------
  spawn(spec, home, extra = {}) {
    const m = { id: 'm' + this.nextId++, generation: 1, spec, home: { ...home }, x: home.x, y: home.y, z: home.z, yaw: this.random() * Math.PI * 2 - Math.PI, hp: spec.hp, maxHp: spec.hp,
      phase: 'idle', time: 0, cool: 60 + this.random() * 120, engaged: false, tele: null, landed: 0, dead: 0, rest: this.random() * 200, turn: 0, room: null, boss: null, ...extra };
    this.monsters.push(m); return m;
  }
  // 칸 하나에 살 몬스터. 도시 가까이는 그 구역의 낮은 레벨, 멀수록 높은 레벨이다. 구역 원 안에는 많이, 사이의 들판에는 조금 둔다.
  cellPlan(cell) {
    if (openSea(cell)) return []; const r = regionOf(zoneOf(cell)), land = inKorea(cell) ? 9 : 1, [lo, hi] = r.levels, kinds = MODELS.filter(id => !ELITES.includes(id) && LANDS(id) === land).map(id => monsterSpec(id)).filter(s => s.level >= lo && s.level <= hi).sort((a, b) => a.level - b.level), reach = flat(r.center, r.camp);
    const far = between((flat(cell, r.camp) - 17) / (r.radius + reach - 30), 0, 1), plan = [];
    for (let i = flat(cell, r.center) < r.radius ? HERD : WILD; i > 0; i--) plan.push({ cell, tries: 0, spec: kinds[Math.round(between(far + (this.random() - .5) * .6, 0, 1) * (kinds.length - 1))] });
    // 강한 몬스터는 도시 반대쪽 깊은 곳에 하나만 산다.
    const k = r.radius * .6 / Math.max(1, reach), lair = this.cellAt(r.center.x + (r.center.x - r.camp.x) * k, r.center.z + (r.center.z - r.camp.z) * k);
    if (lair.key === cell.key) {
      const [model, fire] = UPPER[r.id], elite = monsterSpec(model, fire, true);
      if (!fire && !ELITES.includes(model)) Object.assign(elite, { name: '상위 ' + elite.name, hp: Math.round(elite.hp * 1.75), xp: Math.round(elite.xp * 1.75), targetHeight: elite.targetHeight * 1.2, targetWidth: elite.targetWidth * 1.2 });
      plan.push({ cell, tries: -40, spec: elite, upper: true });
    }
    return plan;
  }
  cellAt(x, z) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return { key: i + ',' + j, x: (i + .5) * CELL, z: (j + .5) * CELL }; }
  // 플레이어를 따라 칸을 켜고 끈다. 싸우는 중인 몬스터는 멀어져도 그대로 둔다.
  updateCells() {
    const p = this.body.pos, fresh = [], n = Math.ceil(ON / CELL), here = this.cellAt(p.x, p.z);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = this.cellAt(here.x + i * CELL, here.z + j * CELL); if (flat(c, p) < ON && !this.cells.has(c.key) && inWorld(c.x, c.z)) { this.cells.set(c.key, c); fresh.push(c); } }
    for (const c of fresh.sort((a, b) => flat(a, p) - flat(b, p))) this.pending.push(...this.cellPlan(c));
    for (const c of this.cells.values()) if (flat(c, p) > OFF && !this.monsters.some(m => m.cell === c && m.engaged)) { this.cells.delete(c.key); this.pending = this.pending.filter(q => q.cell !== c); this.monsters = this.monsters.filter(m => m.cell !== c); }
  }
  // 기다리는 몬스터 하나를 세운다. 땅이 아직 없으면 뒤로 미루고, 자리가 없는 칸(바다, 절벽)은 몇 번 해 보고 그만둔다.
  settle() {
    const q = this.pending.shift(); if (!this.terrain.ready(q.cell.x, q.cell.z)) { this.pending.push(q); return; }
    const home = this.findHome(q.cell); if (home) this.spawn(q.spec, home, { cell: q.cell, upper: !!q.upper }); else if (++q.tries < 6) this.pending.push(q);
  }
  // 안전한 곳에서 때리면 몬스터가 돌아가며 회복하므로, 배회해도 검이 닿지 않을 만큼 떨어뜨린다.
  nearSafe(p) { for (let i = 0; i < 16; i++) for (const d of [4, 8]) if (this.safeAt({ x: p.x + Math.cos(i * Math.PI / 8) * d, z: p.z + Math.sin(i * Math.PI / 8) * d })) return true; return this.safeAt(p); }
  findHome(cell) {
    for (let i = 0; i < 24; i++) {
      const p = { x: Math.floor(cell.x + (this.random() - .5) * CELL) + .5, z: Math.floor(cell.z + (this.random() - .5) * CELL) + .5 };
      if (!inWorld(p.x, p.z) || !this.terrain.ready(p.x, p.z) || flat(p, this.body.pos) < 11 || roadDistance(p.x, p.z) < 7.5 || highwayGap(p.x, p.z) < 2 || this.nearSafe(p) || this.monsters.some(m => flat(m.home, p) < 5)) continue;
      const y = this.terrain.surface(p.x, p.z); if (y === null || y > this.terrain.gen.columnInfo(Math.floor(p.x), Math.floor(p.z)).h + 1) continue; // 지붕 위에는 두지 않는다
      if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([x, z]) => this.terrain.floor(p.x + x, y, p.z + z) === null)) continue;
      return { ...p, y };
    }
    return null;
  }
  // 투기장(ARENA)은 들어온 사람의 레벨에 맞춰 세진다.
  startRun(id) {
    const base = dungeonOf(id), L = this.progress.level, d = id === ARENA ? { ...base, monsters: base.monsters.map((l, i) => l.map(q => ({ ...q, level: Math.max(2, L - 2 + i) }))), boss: { ...base.boss, level: L + 1, hp: 420 + 92 * L } } : base, run = { id, key: ++this.runs, opened: 0, cleared: false, monsters: [] }; this.monsters = run.monsters;
    d.monsters.forEach((list, room) => { for (const q of list) this.spawn(dungeonSpec(q.model, q.level), q, { room }); });
    if (d.mid) this.spawn({ ...bossSpec(d.mid), ...(id === HQ && this.data.freed ? { name: '가짜 범' } : {}) }, d.mid.home, { room: d.mid.room, boss: { ...d.mid, step: 0, calls: 0 } });
    this.spawn(bossSpec(d.boss), d.bossHome, { room: d.monsters.length, yaw: 0, boss: { ...d.boss, step: 0, calls: 0, final: true } });
    return run;
  }

  // ---------- 플레이어 ----------
  input(m) {
    this.terrain.forget(); this.ack = m.seq; const b = this.body; b.yaw = m.yaw; b.pitch = m.pitch; if (this.hp <= 0) return;
    b.update(STEP, m.keys, this.terrain); confine(b, this.place); if (b.crash) { this.wreck('wall'); if (this.hp <= 0) return; } if (this.place.k === 'field') this.explore();
    if (!b.slipping) this.dodged = false;
    if (b.ride) { this.charge = 0; if (this.wait > 0) this.wait--; if (m.keys.attack) this.sea.fire(); return; } // 탈것 위에서는 바다에서 포만 쏜다
    // 누르고 있으면 압력이 차고, 놓는 순간 친다. 다 차지 않았으면 보통 공격이 나간다.
    if (this.wait > 0) this.wait--;
    else if (m.keys.charge) this.charge = Math.min(this.fullCharge(), this.charge + 1);
    else if (this.charge > 0) { const full = this.charge >= this.fullCharge(); this.charge = 0; this.swing(full); }
    else if (m.keys.attack) this.swing(this.ready);
    if (this.run?.cleared && this.place.k === 'dungeon' && flat(b.pos, dungeonOf(this.run.id).exit) < 1.7) this.leaveCleared();
  }
  fullCharge() { return Math.round(Math.max(config.moves.minCharge, this.progress.interval * config.moves.charge) / STEP); }
  // heavy는 모아치기다. 대시로 공격을 피하면(ready) 다음 공격이 모으지 않아도 모아치기가 된다.
  swing(heavy = false) {
    const gap = (this.tick - this.comboAt) * STEP - this.progress.interval; this.combo = heavy || gap > config.moves.comboGap ? heavy ? -1 : 0 : (this.combo + 1) % 3; this.comboAt = this.tick;
    const step = Math.max(0, this.combo), blow = { heavy, step, power: heavy ? config.moves.heavy : config.moves.combo[step], far: heavy ? config.moves.heavyReach : 0 }; if (heavy) this.ready = false; this.strikeKind = { step, heavy };
    const arm = config.weapons[this.data.weapon], arc = arm.arc ?? SWORD, max = arm.max ?? (arm.arc ? Infinity : 1), me = this.body.pos; this.wait = Math.round(this.progress.interval / STEP) - 1; this.swings++;
    let hits = this.monsters.filter(m => m.hp > 0 && this.awake(m)).map(m => ({ m, gap: flat(m, me) - m.spec.targetWidth / 2 })).filter(({ m, gap }) => {
      if (gap > arc.reach + blow.far || me.y > m.y + m.spec.targetHeight + 1 || m.y > me.y + 2.8) return false;
      if (gap > .3 && angleGap(facing(me, m), this.body.yaw) > arc.half + Math.atan2(m.spec.targetWidth / 2, Math.max(.5, flat(m, me)))) return false;
      return this.reaches(m);
    }).sort((a, b) => a.gap - b.gap);
    hits = hits.slice(0, max); if (!hits.length) return;
    const record = hits.map(({ m }) => this.strike(m, blow)); this.calmAt = this.tick + config.regen.calm * 60;
    this.lastHit = { n: (this.lastHit?.n ?? 0) + 1, heavy, step, ...record[0], ...(record.length > 1 ? { more: record.slice(1) } : {}) };
    for (const { m } of hits) if (m.hp <= 0) this.slain(m);
    if (this.run && this.place.k === 'dungeon') this.checkRoom();
  }
  // 벽을 사이에 두지 않았는가. 플레이어의 무기와 몬스터의 보통 공격이 같은 규칙을 쓴다. 한쪽만 벽 너머로 때리면 안 된다.
  reaches(m) { return this.terrain.clear(this.body.eyePos(), { x: m.x, y: m.y + m.spec.targetHeight * .6, z: m.z }); }
  strike(m, blow) {
    const amount = Math.max(1, Math.round(damage(this.progress.attack * blow.power, m.spec.armor))), daze = this.stagger(m, blow); m.hp = Math.max(0, m.hp - amount); if (m.phase !== 'return') m.engaged = true;
    // 맞은 몬스터는 뒤로 밀린다. 예고한 공격은 자국과 어긋나면 안 되므로 그대로 둔다.
    if (!m.boss && !m.tele && m.phase !== 'dash') { const me = this.body.pos, d = Math.max(.01, flat(m, me)), n = 7, s = (config.weapons[this.data.weapon].push ?? 0) * (blow.heavy ? config.moves.heavyPush : blow.step === 2 ? 1.6 : 1) / n; m.shove = { x: (m.x - me.x) / d * s, z: (m.z - me.z) / d * s, n }; }
    return { id: m.id, amount, kill: m.hp <= 0, daze };
  }
  // 센 공격은 몬스터가 하려던 공격을 끊는다. 바닥에 자국이 있는 공격은 모아치기로만 끊긴다. landed는 올리지 않는다(공격이 나가지 않았다).
  stagger(m, blow) {
    if (m.boss) {
      if (!blow.heavy || m.phase === 'recovery' && m.dazed) return false; m.pressure = (m.pressure ?? 0) + 1; if (m.pressure < config.moves.daze) return false;
      m.pressure = 0; m.dazed = true; m.recovery = config.moves.dazeTicks;
    } else { if (!['windup', 'dash'].includes(m.phase) || !(blow.heavy || blow.step === 2 && !m.tele)) return false; m.recovery = 45; }
    m.tele = null; m.dash = null; m.combo = null; m.phase = 'recovery'; m.time = 0; return true;
  }
  slain(m) { m.phase = 'dead'; m.tele = null; m.engaged = false; m.dead = 0; this.data.kills++; this.city.slain(m); this.tally(m); if (!(this.place.k === 'dungeon' && this.place.id === ARENA)) this.drop(m); this.gain(m.spec.xp, Math.round(m.spec.gold * (1 + this.city.mod('gold')))); }
  // 쓰러뜨린 몬스터를 부탁에 센다. 본사의 범은 쓰러진 것이 아니라 기억을 되찾은 것이다.
  tally(m) {
    if (m.boss?.look === 'beom') this.data.freed = true; const zone = m.sea ? 0 : this.place.k === 'dungeon' ? 0 : zoneOf(m);
    for (const f of FAVORS) if (f.kind === 'sea' ? m.sea && (!f.base || f.base === m.spec.base) : f.kind === 'kill' && !m.sea && (f.base ? f.base === m.spec.base : f.zone === zone)) this.favor(f, this.data.favors[f.id] + 1);
  }
  // 부품은 그 구역(던전)의 것을 떨어뜨린다. 우두머리는 반드시 여러 개를 준다.
  drop(m) { const kind = lootOf(m.sea ? 'sea' : this.place.k === 'dungeon' ? this.place.id : m.cell ? zoneOf(m.cell) : this.place.region), n = m.boss || m.big ? BOSS_LOOT : this.random() < LOOT_CHANCE ? 1 : 0; if (n) this.data.loot[kind] = Math.min(9999, this.data.loot[kind] + n); }
  hurt(raw) {
    if (this.hp <= 0 || this.sheltered || this.safe) return; if (this.body.slipping) { if (!this.dodged) { this.dodged = true; this.evades++; this.ready = true; } return; }
    this.charge = 0; this.hp = Math.max(0, this.hp - damage(raw, this.progress.armor)); this.hurts++; if (!this.hp) this.body.halt(); this.calmAt = this.tick + config.regen.calm * 60;
  }

  // ---------- 던전 진행 ----------
  checkRoom() {
    const r = this.run, d = dungeonOf(r.id); if (r.cleared) return;
    if (r.monsters.some(m => m.hp > 0 && m.room === r.opened && !(r.opened === d.monsters.length && !m.boss))) { this.syncPlace(); return; }
    if (r.opened < d.monsters.length) { r.opened++; this.hp = this.progress.maxHp; } else this.clearRun(d);
    this.syncPlace();
  }
  clearRun(d) {
    if (d.id === ARENA) { const chips = this.city.won(this.progress.level), xp = 20 + this.progress.level * 5, gold = 30 + this.progress.level * 12; this.run.cleared = true; this.gain(xp, gold); this.hp = this.progress.maxHp; this.lastClear = { n: ++this.clears, dungeon: d.id, xp, gold, chips, slot: null, tier: 0, first: false }; return; }
    const r = this.run, p = this.data, last = d.id === TOWER, first = last ? !p.zero : !p.done[d.id - 1]; r.cleared = true;
    for (const m of r.monsters) if (m.hp > 0) { m.hp = 0; m.phase = 'dead'; m.tele = null; m.dead = 0; }
    const low = [p.weapon, ...ARMOR, ...WEAPONS.filter(w => w !== p.weapon && owns(p.owned, w))].filter(s => p.gear[s] < Math.min(d.id, MAX_TIER)).sort((a, b) => p.gear[a] - p.gear[b])[0];
    const xp = d.reward.xp + (first ? d.reward.first : 0), gold = d.reward.gold * (low ? 1 : 2); if (low) p.gear[low]++;
    if (last) p.zero = true; else p.done[d.id - 1] = true; p.cleared = countCleared(p.done); this.gain(xp, gold); for (const f of FAVORS) if (f.kind === 'clear' && f.dungeon === d.id) this.favor(f, 1); this.hp = this.progress.maxHp;
    this.lastClear = { n: ++this.clears, dungeon: d.id, xp, gold, slot: low ?? null, tier: low ? p.gear[low] : 0, first };
  }
  // 탈것 사고: 그 자리에서 쓰러진다. how는 벽(wall)이나 차(car)다.
  wreck(how) { const b = this.body; if (this.hp <= 0 || !Object.hasOwn(RIDES, b.ride)) return; if (this.city.event?.kind === 'race') { b.speed *= .35; b.crash = 0; return; } this.crash = { how, ride: b.ride, speed: how === 'wall' ? b.crash : Math.abs(b.speed) }; this.crashes++; this.hp = 0; this.hurts++; this.charge = 0; b.halt(); b.vel.x = b.vel.z = 0; }
  leaveCleared() { const id = this.run.id; this.run = null; this.toGate(id); }

  // ---------- 화면이 보내는 요청 ----------
  at(kind) { if (this.place.k !== 'field' || shopNear(this.body.pos, this.place.region)?.kind !== kind) fail('가게 앞으로 가 주세요.'); }
  action({ type, value }) {
    const p = this.data, alive = () => this.hp > 0 || fail('쓰러져 있어요.'), camp = () => this.safe || fail('안전한 곳에서만 할 수 있어요.'), inside = this.place.k === 'dungeon';
    switch (type) {
      case 'appearance': if (!validAppearance(value)) fail('외형을 확인해 주세요.'); p.appearance = appearance(value); break;
      case 'equip': alive(); if (!WEAPONS.includes(value) || !owns(p.owned, value)) fail('무기고에서 살 수 있는 무기예요.'); p.weapon = value; this.charge = 0; this.combo = -1; break;
      case 'buy': {
        alive(); this.at('smith'); if (!WEAPON_PRICE[value]) fail('없는 무기예요.'); if (owns(p.owned, value)) fail('이미 가지고 있어요.'); if (p.gold < WEAPON_PRICE[value]) fail('크레딧이 모자라요.');
        p.gold -= WEAPON_PRICE[value]; p.owned[value] = true; p.gear[value] = 0; p.weapon = value; break;
      }
      case 'buy-ride': {
        alive(); this.at('rides'); const [kind, i] = Array.isArray(value) ? value : [], r = Object.hasOwn(RIDES, kind) && RIDES[kind].grades[i]; if (!r) fail('없는 탈것이에요.');
        if (!this.freeRides && !p.rides[kind].includes(i)) { if (p.gold < r.price) fail('크레딧이 모자라요.'); p.gold -= r.price; p.rides[kind].push(i); } // 이미 가진 것은 고르기만 한다
        p.pick[kind] = i; break;
      }
      // 이야기 한 장면을 끝까지 봤다. value는 본 장면의 번호라서 두 번 보내도 건너뛰지 않는다.
      case 'story': {
        const s = pendingStory(this.progress); if (!s || s.choices || value !== s.id) fail('지금 볼 이야기가 없어요.'); if (p.seen < SCENES.length) { p.seen++; break; }
        p.seen2++; if (s.id === 'signal' && !p.rides.boat.length) { p.rides.boat.push(0); p.pick.boat = 0; } break; // 볼트가 통통배를 준다
      }
      case 'partner': p.partner = !!value; break;
      case 'ending': if (!pendingStory(this.progress)?.choices?.some(c => c.id === value)) fail('지금은 고를 수 없어요.'); p.ending = value; break;
      case 'sell': {
        alive(); this.at('smith'); if (!WEAPON_PRICE[value]) fail('이 무기는 팔 수 없어요.'); if (!owns(p.owned, value)) fail('가지고 있지 않아요.');
        p.gold += sellPrice(value, p.gear[value]); p.owned[value] = false; p.gear[value] = 0; if (p.weapon === value) p.weapon = 'sword'; break;
      }
      case 'sell-loot': {
        alive(); this.at('store'); const kinds = value === 'all' ? LOOT.map((_, i) => i) : [value]; if (!kinds.every(i => LOOT[i])) fail('없는 부품이에요.');
        const gold = lootValue(p.loot.map((n, i) => kinds.includes(i) ? n : 0)); if (!gold) fail('팔 부품이 없어요.'); for (const i of kinds) p.loot[i] = 0; p.gold += gold; break;
      }
      case 'potion': {
        alive(); if (this.hp >= this.progress.maxHp) fail('체력이 가득 차 있어요.'); if (p.potions < 1) fail('회복약이 없어요.');
        if (this.now() - this.potionAt < config.potion.cooldown * 1000) fail('아직 회복약을 마실 수 없어요.');
        this.potionAt = this.now(); p.potions--; this.hp = Math.min(this.progress.maxHp, this.hp + this.progress.maxHp * config.potion.heal); break;
      }
      case 'restock': {
        alive(); camp(); const n = Math.min(config.potion.stock - p.potions, Math.floor(p.gold / config.potion.price)); if (n <= 0) fail(p.potions >= config.potion.stock ? '회복약이 가득 찼어요.' : '크레딧이 모자라요.');
        p.potions += n; p.gold -= n * config.potion.price; break;
      }
      case 'upgrade': {
        alive(); camp(); if (!SLOTS.includes(value) || WEAPONS.includes(value) && !owns(p.owned, value)) fail('없는 장비예요.'); const tier = p.gear[value]; if (tier >= MAX_TIER) fail('이미 최고 등급이에요.');
        const cost = (WEAPONS.includes(value) ? config.upgrade.weapon : config.upgrade.armor)[tier]; if (this.progress.level < config.upgrade.level[tier]) fail(`레벨 ${config.upgrade.level[tier]}부터 올릴 수 있어요.`); if (p.gold < cost) fail('크레딧이 모자라요.');
        p.gold -= cost; p.gear[value]++; break;
      }
      case 'travel': alive(); camp(); if (!Number.isInteger(value) || value < 1 || !p.found[value - 1]) fail('먼저 걸어서 찾아가야 하는 도시예요.'); this.toCamp(value); break;
      case 'ride': {
        alive(); const b = this.body; if (b.ride === 'train') fail('기차 안에서는 탈 수 없어요.'); if (passing(b.ride)) fail('다 지나간 뒤에 불러 주세요.'); if (!value) { if (openSea(b.pos) && b.ride) fail('먼바다에서는 내릴 수 없어요. 섬 가까이에서 내려 주세요.'); b.halt(); break; }
        if (!Object.hasOwn(RIDES, value)) fail('없는 탈것이에요.'); if (!this.freeRides && !p.rides[value].length) fail('도시의 제트 모터스에서 살 수 있어요.'); if (inside) fail('던전 안에서는 탈 수 없어요.'); if (!b.mount(value, this.terrain, p.pick[value])) fail(WATERCRAFT.includes(value) ? '깊은 물가로 가서 불러 주세요.' : '여기는 좁아요. 넓은 곳에서 불러 주세요.'); this.ticket = false; this.charge = 0; this.combo = -1; break;
      }
      case 'bump': alive(); if (Object.hasOwn(RIDES, this.body.ride)) this.body.speed *= .55; break; // 다른 차에 살짝 닿아 느려진다
      case 'crash': alive(); if (!Object.hasOwn(RIDES, this.body.ride)) fail('타고 있지 않아요.'); this.wreck('car'); break; // 화면이 거리의 차와 부딪힌 것을 알린다
      case 'lift': { alive(); const l = !this.body.ride && liftNear(this.body.pos); if (!l) fail('승강기 앞으로 가 주세요.'); this.charge = 0; pass(this.body, l.i); break; }
      case 'board': { alive(); const i = this.body.ride ? -1 : trainNear(this.body.pos, this.body.clock); if (i < 0) fail('문이 열린 기차 앞으로 가 주세요.'); this.pay(); board(this.body, i); this.refresh(); break; }
      // 개찰구: 들어갈 때 요금을 내고, 나올 때는 그냥 나온다. 낸 표는 나올 때까지 쓴다(갈아타기는 공짜).
      case 'turnstile': { alive(); const t = !this.body.ride && turnstileNear(this.body.pos); if (!t) fail('개찰구 앞으로 가 주세요.'); if (t.enter) this.pay(); else this.ticket = false; this.charge = 0; pass(this.body, t.i); break; }
      case 'alight': alive(); if (this.body.ride !== 'train' || !alight(this.body)) fail('역에 서면 내릴 수 있어요.'); break;
      case 'city': { const r = this.city.act(value ?? {}); if (r) return r; break; }
      case 'who': return [];
      case 'gate': this.gate(); return { resume: this.resumable()?.key ?? null, runs: [] };
      case 'enter': {
        alive(); const id = this.gate();
        const old = this.resumable(); if (value?.mode === 'join') { if (!old || old.key !== value.run) fail('이미 끝난 모험이에요.'); this.rest(old); this.toDungeon(old); } else this.toDungeon(this.startRun(id)); break;
      }
      case 'home': alive(); if (inside) fail('던전 안에서는 쓸 수 없어요.'); this.toCamp(this.nearestTown()); break; // 동굴 구멍에 갇혔을 때 나오는 길
      case 'exit': if (!inside) fail('던전 안이 아니에요.'); if (this.run.cleared) this.leaveCleared(); else this.toGate(this.run.id); if (this.hp <= 0) this.hp = this.progress.maxHp; break;
      case 'respawn':
        if (this.hp > 0) fail('아직 쓰러지지 않았어요.'); this.hp = this.progress.maxHp; this.crash = null;
        if (!inside) this.toCamp(this.nearestTown()); else if (this.run.cleared) this.leaveCleared(); else if (value === 'camp') this.toGate(this.run.id); else { this.rest(this.run); this.toDungeon(this.run); }
        break;
      default: fail('알 수 없는 요청이에요.');
    }
    this.refresh(); this.hp = Math.min(this.hp, this.progress.maxHp);
  }
  // 표가 없으면 요금을 받는다. 하늘 차로 승강장에 내린 사람도 기차를 탈 때 낸다.
  pay() { if (this.ticket) return; if (this.data.gold < FARE) fail(`요금 ${FARE}크레딧이 모자라요. 몬스터를 잡으면 모을 수 있어요.`); this.data.gold -= FARE; this.ticket = true; }
  // 지금 앞에 있는 던전 문의 번호. 제로의 탑은 던전 여섯 곳을 모두 깨야 열린다.
  gate() { if (this.place.k === 'field' && spotNear(this.body.pos)?.act === 'arena') return ARENA; const id = this.place.k === 'field' ? gateAt(this.body.pos, this.place.region) : 0; if (!id) fail('던전 문 앞으로 가 주세요.'); if (id === TOWER && this.data.cleared < REGIONS.length) fail('던전 여섯 곳을 모두 깨면 열려요.'); if (id === HQ && this.data.seen2 < 6) fail(orbs(this.data.done) < 3 ? '수호 구슬 셋을 모으면 열려요.' : '이야기를 조금 더 보면 열려요.'); return id; }
  resumable() { return this.run && !this.run.cleared && this.run.id === gateAt(this.body.pos, this.place.region) ? this.run : null; }
  // 다시 도전할 때: 남은 몬스터는 제자리에서 회복하고, 우두머리는 체력의 일부만 되찾는다.
  rest(run) {
    run.monsters = run.monsters.filter(m => m.hp > 0 && !m.minion);
    for (const m of run.monsters) { Object.assign(m, { x: m.home.x, y: m.home.y, z: m.home.z, phase: 'idle', tele: null, dash: null, combo: null, engaged: false, dazed: false, pressure: 0, time: 0, cool: 90 }); m.hp = m.boss ? Math.min(m.maxHp, m.hp + m.maxHp * BOSS_REST) : m.maxHp; }
  }

  // ---------- 1/60초마다 ----------
  step() {
    this.tick++; this.terrain.forget(); { const ride = this.body.ride; this.sheltered = this.safe || ride === 'train' || ['car', 'boat', 'sub'].includes(ride) && !openSea(this.body.pos) || passing(ride); } // 몬스터마다 다시 묻지 않게 한 번만 구한다
    this.city.step(); this.sea.step(); this.allies.step(); if (this.place.k === 'field' && this.tick % 30 === 7 && this.hp > 0) this.visit();
    if (this.place.k === 'field') { if (this.tick % 20 === 1) this.updateCells(); if (this.pending.length && this.tick % 3 === 0) this.settle(); }
    if (this.hp > 0 && this.tick % 60 === 0 && this.tick >= this.calmAt) this.hp = Math.min(this.progress.maxHp, this.hp + this.progress.maxHp * (this.safe ? config.regen.safe : config.regen.field));
    for (const m of [...this.monsters]) this.move(m);
    this.monsters = this.monsters.filter(m => !(this.place.k === 'dungeon' && m.hp <= 0 && m.dead > CORPSE_TICKS)); if (this.place.k === 'dungeon') this.run.monsters = this.monsters;
  }
  awake(m) { return m.room === null || m.room <= this.run.opened; }
  // 몬스터가 노려도 되는가. 던전에서는 그 방에 들어왔을 때만 싸운다.
  hunted(m) {
    if (this.hp <= 0) return false; if (m.room === null) return !this.sheltered;
    const r = dungeonOf(this.run.id).rooms[m.room + 1]; return this.body.pos.z > r.z0 - .5 && this.body.pos.z < r.z1 + 2;
  }
  allowed(m, x, z) {
    if (m.room !== null) { const r = dungeonOf(this.run.id).rooms[m.room + 1]; return x > r.x0 + .6 && x < r.x1 + .4 && z > r.z0 + .6 && z < r.z1 + .4; }
    return inWorld(x, z) && !this.safeAt({ x, z });
  }
  stand(m, x, z, y = m.y) {
    if (!this.allowed(m, x, z)) return null; const h = this.terrain.floor(x, y, z); if (h === null) return null;
    // 내려갈 때는 떠나는 절벽 옆면에 걸리지 않게 원래 높이에서 살피고, 이미 벽에 붙어 있으면 빠져나올 수 있게 한다.
    return this.touches(x, Math.max(h, y), z) && !this.touches(m.x, m.y, m.z) ? null : h;
  }
  touches(x, y, z) { return [[BODY, 0], [-BODY, 0], [0, BODY], [0, -BODY]].some(([a, b]) => this.terrain.solid(x + a, y + 1.1, z + b)); }
  walk(m, to, speed) {
    const d = flat(m, to); if (d < .05) return true; const want = facing(m, to), n = Math.min(d, speed * STEP);
    // 막히면 양옆으로 돌아간다. 한동안 같은 쪽으로 돌아야 기둥 앞에서 떨지 않는다.
    if (m.turn > 0) m.turn--; else m.side = 0;
    for (const off of m.side ? [m.side * .5, m.side, m.side * 1.6, 0] : [0, .6, -.6, 1.2, -1.2, 1.7, -1.7]) {
      const f = forward(want + off), x = m.x + f.x * n, z = m.z + f.z * n, y = this.stand(m, x, z);
      if (y === null) continue; if (off && !m.side) { m.side = Math.sign(off); m.turn = 45; }
      m.x = x; m.z = z; m.y = y; m.yaw = want + off; return true;
    }
    m.side = 0; return false;
  }
  move(m) {
    if (m.sea) { this.sea.move(m); return; }
    if (m.shove && m.hp > 0) { const s = m.shove, x = m.x + s.x, z = m.z + s.z, y = m.tele ? null : this.stand(m, x, z); if (y === m.y) { m.x = x; m.z = z; } if (--s.n <= 0 || y !== m.y) m.shove = null; } // 턱 아래로 떨어지면 때릴 수 없으므로 같은 높이에서만 밀린다
    if (m.hp <= 0) { m.dead++; if (m.room === null && m.dead >= m.spec.respawn) this.revive(m); return; }
    if (!this.awake(m) || m.room === null && !this.terrain.ready(m.x, m.z)) return;
    const me = this.body.pos, d = flat(m, me), hunted = this.hunted(m), level = Math.abs(me.y - m.y); m.time++; if (m.cool > 0) m.cool--;
    if (m.phase === 'windup') { if (m.time >= m.wind) this.release(m); return; }
    if (m.phase === 'dash') { this.dash(m); return; }
    if (m.phase === 'recovery') { if (m.time < m.recovery) return; m.dazed = false; if (m.combo) { this.bossAttack(m, m.combo.kind); return; } this.phase(m, 'idle'); }
    if (m.phase === 'return') {
      m.hp = Math.min(m.maxHp, m.hp + (m.boss ? 0 : m.maxHp / 120));
      if (flat(m, m.home) < .6 || !this.walk(m, m.home, m.spec.speed * 2) || m.time > 600) { if (flat(m, m.home) >= .6) Object.assign(m, { x: m.home.x, y: m.home.y, z: m.home.z }); if (!m.boss) m.hp = m.maxHp; this.phase(m, 'idle'); }
      return;
    }
    if (!m.engaged && hunted && d < m.spec.aggro && level < 5) m.engaged = true;
    if (m.engaged) {
      if (!hunted || (m.room === null && flat(m, m.home) > m.spec.leash) || (d > 20 && !m.boss)) { m.engaged = false; this.phase(m, 'return'); return; }
      if (m.boss) this.bossThink(m, d); else this.think(m, d, level); this.spread(m); return;
    }
    this.wander(m);
  }
  revive(m) { const home = this.findHome(m.cell); if (!home) { m.dead -= 60; return; } this.monsters.splice(this.monsters.indexOf(m), 1); this.spawn(m.spec, home, { cell: m.cell, upper: m.upper }); }
  phase(m, name) { if (m.phase !== name) { m.phase = name; m.time = 0; } }
  wander(m) {
    if (m.boss) return; if (m.goal) { if (flat(m, m.goal) < .3 || m.time > 240 || !this.walk(m, m.goal, m.spec.speed * .5)) { m.goal = null; m.rest = 90 + this.random() * 240; this.phase(m, 'idle'); } return; }
    if (--m.rest > 0) return; const a = this.random() * Math.PI * 2, r = 1.5 + this.random() * 2.5; m.goal = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r }; this.phase(m, 'walk');
  }
  // 서로 겹치지 않게 조금씩 밀어낸다.
  spread(m) {
    for (const o of this.monsters) {
      if (o === m || o.hp <= 0) continue; const gap = (m.spec.targetWidth + o.spec.targetWidth) * .42, dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz); if (d >= gap || d < .001) continue;
      const x = m.x + dx / d * .03, z = m.z + dz / d * .03, y = this.stand(m, x, z); if (y !== null) { m.x = x; m.z = z; m.y = y; }
    }
  }
  think(m, d, level) {
    const me = this.body.pos, s = m.spec, q = s.special, sees = () => this.terrain.clear({ x: m.x, y: m.y + 1.2, z: m.z }, this.body.eyePos());
    m.goal = null; if (q && m.cool <= 0 && d >= q.min && d <= q.max && level < REACH_Y && sees()) { this.special(m, q, d); return; }
    const near = d <= s.startRange && level < REACH_Y && this.reaches(m);
    if (near && q?.kind !== 'shot') { m.yaw = facing(m, me); m.wind = s.windup; m.recovery = s.recovery; m.power = s.damage; m.tele = null; this.phase(m, 'windup'); return; }
    if (near && d <= s.startRange * .8 || !this.walk(m, me, s.speed)) { m.yaw = facing(m, me); this.phase(m, 'idle'); } else this.phase(m, 'walk');
  }

  // ---------- 공격 ----------
  // 플레이어가 서 있는 땅. 뛰어오른 순간에 겨눠도 바닥에 자국이 남게 한다.
  aim() { const p = this.body.pos; for (let y = Math.floor(p.y + .01); y > p.y - 5; y--) if (this.terrain.solid(p.x, y - 1, p.z)) return { x: p.x, y, z: p.z }; return { ...p }; }
  circle(p, r, r0) { return { s: 'circle', x: p.x, y: p.y, z: p.z, r, ...(r0 ? { r0 } : {}) }; }
  cone(m, r, half, yaw) { return { s: 'cone', x: m.x, y: m.y, z: m.z, r, half, yaw }; }
  // 벽이나 갈 수 없는 곳을 만나면 길을 거기서 끊는다. walkable이면 몬스터가 실제로 지나갈 수 있는 곳까지만이다.
  lane(m, len, w, yaw, walkable = false) {
    const f = forward(yaw); let y = m.y, at = 0;
    for (let d = .5; d <= len + .001; d += .5) {
      const x = m.x + f.x * d, z = m.z + f.z * d, h = walkable ? this.stand(m, x, z, y) : this.terrain.floor(x, y, z);
      if (h === null) { if (walkable || this.terrain.solid(x, y + 1.2, z)) break; } else y = h; at = d;
    }
    return { s: 'lane', x: m.x, y: m.y, z: m.z, y1: y, len: Math.max(1, at), w, yaw };
  }
  begin(m, kind, wind, recovery, power, parts) { m.tele = { kind, wind, parts }; m.wind = wind; m.recovery = recovery; m.power = power; m.phase = 'windup'; m.time = 0; }
  // 뛰어내릴 자리에 몬스터가 설 수 없으면 지금 자리에서 가장 가까이 설 수 있는 곳을 고른다.
  landingSpot(m, target) {
    for (let k = 1; k > .05; k -= .1) { const x = m.x + (target.x - m.x) * k, z = m.z + (target.z - m.z) * k, y = this.stand(m, x, z, m.y + (target.y - m.y) * k); if (y !== null) return { x, y, z }; }
    return { x: m.x, y: m.y, z: m.z };
  }
  special(m, q, d) {
    const target = this.aim(); m.yaw = facing(m, target); let parts;
    switch (q.kind) {
      case 'leap': parts = [this.circle(this.landingSpot(m, target), q.r)]; break;
      case 'lob': parts = [this.circle(target, q.r)]; break;
      case 'shot': parts = [this.lane(m, d + q.over, q.w, m.yaw)]; break;
      case 'charge': parts = [this.lane(m, d + q.over, q.w, m.yaw, true)]; m.dash = { speed: q.speed }; break;
      case 'breath': parts = [this.cone(m, q.r, q.half, m.yaw)]; break;
      case 'shock': parts = [this.circle(m, q.r)]; break;
      case 'spines': parts = Array.from({ length: q.count }, (_, i) => this.lane(m, q.len, q.w, m.yaw + i * Math.PI * 2 / q.count)); break;
      case 'sting': parts = [this.lane(m, q.len, q.w, m.yaw)]; break;
    }
    m.cool = q.cooldown + q.windup + q.recovery; this.begin(m, q.kind, q.windup, q.recovery, m.spec.damage * q.power, parts);
  }
  // 예고가 끝난 순간
  release(m) {
    const me = this.body.pos;
    if (!m.tele) { if (this.hunted(m) && flat(m, me) <= m.spec.range && Math.abs(me.y - m.y) < REACH_Y && angleGap(facing(m, me), m.yaw) <= MELEE_HALF && this.reaches(m)) this.hurt(m.power); this.phase(m, 'recovery'); return; }
    if (m.dash) { Object.assign(m.dash, { part: m.tele.parts[0], at: 0, hit: false }); this.phase(m, 'dash'); return; }
    if (covers(m.tele, me)) this.hurt(m.power);
    if (LEAP_KINDS.includes(m.tele.kind)) { const p = m.tele.parts[0]; m.x = p.x; m.y = p.y; m.z = p.z; }
    this.finish(m);
  }
  finish(m) {
    m.landed++; m.tele = null; m.dash = null; this.phase(m, 'recovery');
    if (m.combo && --m.combo.left > 0) m.recovery = BOSS_ATTACKS[m.combo.kind].pause; else m.combo = null;
  }
  dash(m) {
    const q = m.dash, f = forward(q.part.yaw), me = this.body.pos; q.at += q.speed * STEP; const done = q.at >= q.part.len, at = Math.min(q.at, q.part.len), x = q.part.x + f.x * at, z = q.part.z + f.z * at, y = this.stand(m, x, z);
    if (y !== null) { m.x = x; m.z = z; m.y = y; }
    if (!q.hit) { const p = along(q.part, me); if (Math.abs(p.side) <= q.part.w / 2 && p.at <= at + .8 && p.at >= at - 1.2 && Math.abs(me.y - m.y) < REACH_Y) { q.hit = true; this.hurt(m.power); } }
    if (done || y === null) this.finish(m);
  }

  // ---------- 우두머리 ----------
  bossThink(m, d) {
    const b = m.boss, kind = b.order[b.step % b.order.length], a = BOSS_ATTACKS[kind];
    if (b.minion && b.calls < 2 && m.hp <= m.maxHp * (b.calls ? .33 : .66)) { b.calls++; this.callMinions(m); }
    m.chase = (m.chase ?? 0) + 1;
    // 오래 따라가도 닿지 못하면 멀리서도 닿는 뛰어들기로 바꾼다.
    if (a.near && d > a.near) { if (m.chase > 300) { m.chase = 0; this.bossAttack(m, 'leap'); return; } if (this.walk(m, this.body.pos, m.spec.speed)) this.phase(m, 'walk'); else this.phase(m, 'idle'); return; }
    m.chase = 0; b.step++; if (a.times) m.combo = { kind, left: a.times, side: 1 }; this.bossAttack(m, kind);
  }
  bossAttack(m, kind) {
    const a = BOSS_ATTACKS[kind], target = this.aim(), yaw = m.yaw = facing(m, target), power = rawDamage(m.spec.level) * a.power; let parts;
    switch (kind) {
      case 'sweep': parts = [this.cone(m, a.range, a.half, yaw)]; break;
      case 'slam': parts = [this.circle(m, a.range)]; break;
      case 'leap': case 'hop': parts = [this.circle(this.landingSpot(m, target), a.range)]; break;
      case 'vines': parts = [-1, 0, 1].map(k => this.lane(m, a.len, a.w, yaw + k * a.spread)); break;
      case 'rush': parts = [this.lane(m, a.len, a.w, yaw, true)]; m.dash = { speed: a.speed }; break;
      case 'ring': parts = [this.circle(m, a.range, a.r0)]; break;
      case 'flames': parts = [this.cone(m, a.range, a.half, yaw + a.offset * m.combo.side)]; m.combo.side *= -1; break;
      // 겨눈 자리와 그 둘레에 하늘에서 떨어진다
      case 'rain': { const turn = this.random() * Math.PI; parts = [this.circle(target, a.range)]; for (let i = 0; i < a.count - 1; i++) { const q = turn + i * Math.PI * 2 / (a.count - 1), x = target.x + Math.cos(q) * a.out, z = target.z + Math.sin(q) * a.out; if (this.terrain.floor(x, target.y, z) !== null) parts.push(this.circle({ x, y: target.y, z }, a.range)); } break; }
      case 'arms': parts = Array.from({ length: a.count }, (_, i) => this.lane(m, a.len, a.w, yaw + i * Math.PI * 2 / a.count)); break;
    }
    this.begin(m, kind, a.windup, a.recovery, power, parts);
  }
  callMinions(m) {
    const level = m.spec.level - 1; for (const s of [-1, 1]) { const p = { x: m.home.x + s * 6, y: m.home.y, z: m.home.z - 3 }; Object.assign(this.spawn(dungeonSpec(m.boss.minion, level), p, { room: m.room, minion: true }), { engaged: true }); }
  }

  // ---------- 화면에 보내는 자료 ----------
  snapshot() {
    const monsters = this.monsters.filter(m => (m.hp > 0 || m.dead <= CORPSE_TICKS) && this.awake(m) && (m.room !== null || flat(m, this.body.pos) < (m.sea ? 118 : SIGHT))).map(m => ({
      id: m.id, generation: m.generation, model: m.spec.id, base: m.spec.base, look: m.boss?.look, name: m.spec.name, level: m.spec.level, upper: !!m.upper, boss: !!m.boss || !!m.big, sea: !!m.sea, engaged: m.engaged, x: m.x, y: m.y, z: m.z, yaw: m.yaw,
      hp: m.hp, maxHp: m.maxHp, height: m.spec.targetHeight, width: m.spec.targetWidth, phase: m.phase, dazed: !!m.dazed, tele: m.tele, landed: m.landed }));
    return { full: true, tick: this.tick, count: 1, players: [], monsters,
      self: { id: 'me', body: this.body.snapshot(), hp: this.hp, ack: this.ack, hurts: this.hurts, swings: this.swings, strike: this.strikeKind, charge: this.charge / this.fullCharge(), ready: this.ready, evades: this.evades, crashes: this.crashes, crash: this.crash, ticket: !!this.ticket, error: '', safe: this.safe, city: this.city.snapshot(), shot: this.sea.shot, allies: this.allies.snapshot(), friendHit: this.allies.hit, place: this.place, progress: this.progress, lastHit: this.lastHit, lastClear: this.lastClear } };
  }
}
