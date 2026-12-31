// 규약이나 지형이 바뀌면 숫자를 올린다. 예전 화면을 열어 둔 사람은 새로고침 안내를 받는다. deploy.sh는 'nw-combat-'까지만 확인한다.
export const VERSION = 'nw-combat-6';
export const SEED = 20261029;
export const STEP = 1 / 60;
export const MAX_PLAYERS = 25;
export const SOCKET_PATH = '/nemodungeon-next/socket.io';
export const KEYS = ['forward','back','left','right','jump','sprint','attack','charge','dash'];
export const EMPTY = Object.freeze(Object.fromEntries(KEYS.map(k => [k, false])));
export function readInput(m) {
  if (!m || !Number.isSafeInteger(m.seq) || m.seq < 1 || !Number.isFinite(m.yaw) || Math.abs(m.yaw) > Math.PI || !Number.isFinite(m.pitch) || Math.abs(m.pitch) > 1.55) return null;
  if (!m.keys || KEYS.some(k => typeof m.keys[k] !== 'boolean') || Object.keys(m.keys).some(k => !KEYS.includes(k))) return null;
  if (Object.keys(m).some(k => !['seq','yaw','pitch','keys'].includes(k))) return null;
  return { seq:m.seq, yaw:m.yaw, pitch:m.pitch, keys:Object.fromEntries(KEYS.map(k=>[k,m.keys[k]])) };
}
export const wrapYaw = n => ((n + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
