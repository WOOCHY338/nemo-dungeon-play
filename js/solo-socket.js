// solo-socket.js — Socket.IO 소켓과 같은 모양으로 SoloGame을 감싼다. link.js와 main.js는 서버와 이야기하는 줄로 안다.
import { SoloGame } from './solo-game.js';
import { STEP } from '../shared/protocol.js';
export const SAVE_KEY = 'nd-solo-save-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; } };

// 이 컴퓨터에서 할 때만 local-test.json을 읽는다. freeRides가 true면 탈것이 공짜인 시험 모드다.
// 파일이 없거나 잘못됐거나 1초 안에 오지 않으면 보통 게임이다. 시험 모드는 저장하지 않는다.
export async function localTest() {
  if (!['127.0.0.1', 'localhost'].includes(globalThis.location?.hostname)) return false;
  let timer = 0;
  try {
    const slow = new Promise(done => { timer = setTimeout(done, 1000, null); });
    const read = fetch('./local-test.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    return (await Promise.race([read, slow]))?.freeRides === true;
  } catch { return false; } finally { clearTimeout(timer); }
}

// paused(): 쉬는 화면이나 창이 열려 있으면 true. 그동안 몬스터와 시간이 멈춘다.
export function soloSocket({ world, paused }) {
  const handlers = {}, fire = (name, ...args) => handlers[name]?.(...args), later = fn => setTimeout(fn, 0);
  let game = null, freeRides = false, closed = false, timer = 0, last = 0, left = 0, sent = 0, stored = '', shown = '';
  const save = () => { if (!game) return; const text = JSON.stringify(game.data); if (text === stored) return; try { localStorage.setItem(SAVE_KEY, text); stored = text; } catch {} };
  const run = () => {
    const now = performance.now(); left = Math.min(.1, left + (now - last) / 1000); last = now;
    if (paused()) left = 0; else while (left >= STEP) { left -= STEP; game.step(); }
    // 때리거나 맞은 순간은 다음 차례를 기다리지 않고 바로 알린다. 그래야 손과 화면이 어긋나지 않는다.
    const beat = game.swings + ',' + game.hurts + ',' + game.evades; if (now - sent >= 48 || beat !== shown) { shown = beat; sent = now; save(); fire('snapshot', game.snapshot()); }
  };
  const answer = (name, value, reply) => {
    if (name === 'join') {
      game = new SoloGame({ world, save: load(), look: value.appearance, freeRides }); last = performance.now(); timer = setInterval(run, 16);
      return reply(null, { ok: true, token: 'solo', snapshot: game.snapshot() });
    }
    let result; try { result = { ok: true, data: game.action(value) }; } catch (e) { result = { ok: false, error: e.message }; }
    reply(null, result);
  };
  const socket = {
    connected: false,
    on(name, fn) { handlers[name] = fn; return socket; },
    emit(name, value) { if (name === 'input' && socket.connected && game) game.input(value); },
    timeout: () => ({ emit: (name, value, reply) => later(() => { if (socket.connected) answer(name, value, reply); }) }),
    disconnect() { closed = true; socket.connected = false; clearInterval(timer); removeEventListener('pagehide', save); save(); },
  };
  addEventListener('pagehide', save);
  // 읽는 동안 나갔으면 연결하지 않는다.
  localTest().then(on => later(() => { if (closed) return; freeRides = on; socket.connected = true; fire('connect'); }));
  return socket;
}
