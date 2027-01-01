// Shared campaign/simulator tuning. Legacy A2 constants remain a separate comparison fixture.
export const initialCandidate = {
  version: 'casual-v2', maxLevel: 20,
  hp: { base: 100, perLevel: 5 }, attackPerLevel: 1.5,
  xp: { base: 100, perLevel: 50 },
  startingXp: 20, firstClearXp: 110, startingGold: 30, firstClearGold: 30,
  armorDenominator: 60, armorCap: .6,
  weapons: { sword: { damage: 25, interval: .5, cost: 0 }, axe: { damage: 42, interval: .85, cost: 0 }, bow: { damage: 32, interval: .65, cost: .1 } },
  gearAttack: 5, gearArmor: 2,
  potion: { heal: .4, threshold: .45, cooldown: 12, stock: 3, price: 8 },
  partyHp: [1, 1.6, 2.2, 2.8], bossPartyHp: [1, 1.8, 2.6, 3.4],
  groups: [1, 2, 2, 3, 2, 3], travelSeconds: 240, retrySeconds: 35,
  tiers: [
    { level: 1, hp: 75, damage: 10, bossHp: 700, bossDamage: 18, xp: 120, gold: 25 },
    { level: 5, hp: 115, damage: 15, bossHp: 1050, bossDamage: 25, xp: 240, gold: 40 },
    { level: 10, hp: 170, damage: 21, bossHp: 1500, bossDamage: 33, xp: 360, gold: 55 },
    { level: 15, hp: 230, damage: 27, bossHp: 2000, bossDamage: 42, xp: 480, gold: 70 },
  ],
  enemyInterval: 2.4, enemyTelegraph: .8, bossInterval: 3.2, bossTelegraph: 1,
};
export const config = structuredClone(initialCandidate);
config.attackMultiplier = .8; // Apply to the complete hit, including level and equipment bonuses.
config.xp.perLevel = 70;
config.maxLevel = 42; // 코리아 아일랜드를 더하면서 30에서 올렸다.
// 2026-12-28 필드 5·6과 던전 5·6을 더하면서 20에서 올렸다.
config.firstClearXp = 130;
// 검은 한 마리에게 강하고 도끼는 앞의 여러 마리를 함께 때린다(2026-12-28). power는 한 방 전체에 곱하므로 레벨이 올라도 둘의 비율이 같다.
// 도끼는 한 마리당 초당 피해가 검의 약 75%라, 두 마리를 함께 때릴 때부터 검보다 낫다. arc는 닿는 거리(m)와 부채꼴의 절반 각도다.
config.weapons.sword.power = 1.1;
config.weapons.axe = { damage: 45, interval: .9, cost: 0, power: .82, arc: { reach: 2.9, half: Math.PI / 3 } };
// 창은 멀리서 앞의 두 마리를 꿰뚫고, 망치는 느리지만 넓게 때리며 멀리 밀어낸다(2026-12-30). 한 마리당 초당 피해는 검이 가장 높다.
// max는 한 번에 맞는 수, push는 맞은 몬스터가 밀리는 거리(m, 우두머리와 예고 중인 몬스터는 밀리지 않는다).
config.weapons.sword.push = .3; config.weapons.axe.push = .35;
config.weapons.spear = { damage: 30, interval: .6, cost: 0, power: 1, push: .25, max: 2, arc: { reach: 4.2, half: Math.PI / 12 } };
config.weapons.hammer = { damage: 62, interval: 1.15, cost: 0, power: .86, push: 1.1, arc: { reach: 2.8, half: Math.PI / 4 } };
// 전투 동작(2026-12-30). 세 번 이어 때리면 마지막이 세다. 셋의 평균은 1.07배라 초당 피해는 전과 비슷하다.
// 모아치기: 꾹 눌러 압력을 채웠다가 놓는다. 채우는 시간은 무기 간격 × charge(최소 minCharge초)라 무거운 무기일수록 오래 걸린다.
// 모아치기와 세 번째 공격은 몬스터의 공격을 끊는다. 우두머리는 모아치기를 daze번 맞으면 dazeTicks 동안 기절한다.
config.moves = { combo: [.9, .9, 1.4], comboGap: 1.1, heavy: 2.6, charge: 1.2, minCharge: .6, heavyReach: .7, heavyPush: 2.6, daze: 4, dazeTicks: 150 };
config.weapons.bow.cost = 0; // Basic arrows do not create a compulsory upkeep loop.
config.tiers.forEach((tier, i) => {
  tier.damage = [3, 5, 7, 9][i];
  tier.bossDamage = [5, 10, 13, 16][i];
  tier.bossHp = [1500, 2100, 2900, 3800][i];
});
// 장비 올리기(2026-12-28). 확률은 없다. 배열 순서는 1~6등급이다(5, 6등급은 레벨 상한을 30으로 올리면서 더했다).
// 레벨이 천천히 오르면 그만큼 크레딧이 더 쌓이므로 가격도 함께 올렸다. 구역마다 한 등급씩 맞추는 속도는 전과 같다.
config.upgrade = { level: [2, 6, 11, 16, 21, 26], weapon: [160, 800, 2100, 4500, 6000, 8000], armor: [100, 450, 1200, 2600, 3200, 4000] };
export const MAX_TIER = config.upgrade.level.length;
// 체력 회복. 1초에 한 번 최대 체력의 비율만큼 찬다. 싸우고 나서 calm초가 지나야 시작한다.
config.regen = { field: .04, safe: .2, calm: 5 };
export const profiles = {
  novice: { hit: .65, avoid: .35, tempo: 1.3, travel: 1.25 },
  regular: { hit: .85, avoid: .65, tempo: 1.1, travel: 1 },
  skilled: { hit: .95, avoid: .85, tempo: 1, travel: .85 },
};
