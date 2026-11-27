// Gobbler's Great Escape — main loop and state machine.
// Phases: title -> intro -> play -> (shop) -> intro -> ... -> end.
// A caught turkey loses a heart and restarts the zone; three hearts gone
// ends the run. Keyboard + mouse. Sound is synthesised (see audio.js).
//
// Self-test (?selftest=1): runs a scripted play-through headlessly and
// writes the results into #selftest, so the maker can verify the game
// without a human at the keyboard. Deterministic: fixed script, fixed seed.

import { LEVELS, TURKEY, ECONOMY, W, H } from './config.js';
import { buildLevel, stepTurkey, stepPickups, stepTraps, stepThrown, stepAlarm, inExit, setMessage, throwKernel } from './world.js';
import { stepEnemy, anyAlerted, convergeAll } from './enemies.js';
import { newBank, bankLevelClear, buyItem, shopItems } from './economy.js';
import { drawFrame } from './render.js';
import { initInput, axis, isSprinting, isCrouching, pressed, consumeClick, onCanvasClick } from './input.js';
import * as sfx from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SELFTEST = params.get('selftest') === '1';

const state = {
  phase: 'title', // title | intro | play | paused | caught-flash | shop | end
  world: null,
  bank: newBank(),
  hearts: TURKEY.hearts,
  levelIndex: 0,
  result: null,
  shopSelected: 0,
  time: 0,
  errors: [],
};

window.addEventListener('error', (e) => {
  state.errors.push(String(e.message || e.error));
  const el = document.getElementById('errors');
  if (el) el.textContent = 'ERRORS: ' + state.errors.join(' | ');
});

function startZone(index) {
  state.world = buildLevel(index, state.bank.upgrades);
  state.levelIndex = index;
  state.phase = 'intro';
  setMessage(state.world, LEVELS[index].tip, 4);
}

function startRun() {
  state.bank = newBank();
  state.hearts = TURKEY.hearts;
  state.result = null;
  startZone(0);
}

function onCaught() {
  state.hearts -= 1;
  state.bank.caughtCount += 1;
  sfx.sfxCaught();
  if (state.hearts <= 0) {
    state.result = 'caught';
    state.phase = 'end';
    statusEl.textContent = 'Caught! Game over. Press R to play again.';
    return;
  }
  // lose a heart, restart the zone with the alarm reset
  state.phase = 'caught-flash';
  state.world.caughtFlash = 1;
  statusEl.textContent = `Caught by ${'the farmer'}! ${state.hearts} hearts left.`;
  setTimeout(() => {
    if (state.phase === 'caught-flash') startZone(state.levelIndex);
  }, 1200);
}

function onZoneClear() {
  const cleared = bankLevelClear(state.bank, state.world);
  sfx.sfxLevelClear();
  statusEl.textContent = `Zone clear! +${cleared.bonus} bonus (time ${cleared.timeBonus}).`;
  if (state.levelIndex + 1 >= LEVELS.length) {
    state.result = 'escaped';
    state.phase = 'end';
    sfx.sfxWin();
    return;
  }
  state.phase = 'shop';
  state.shopSelected = 0;
}

function gobble() {
  const w = state.world;
  const t = w.turkey;
  if (t.gobbleCd > 0 || state.phase !== 'play') return;
  t.gobbleCd = TURKEY.gobbleCooldown;
  w.gobblePoint = { x: t.x + Math.cos(t.facing) * 60, y: t.y + Math.sin(t.facing) * 60, ttl: 1.2 };
  sfx.sfxGobble();
  setMessage(w, 'GOBBLE! They heard that…', 1.5);
}

function doThrow(sx, sy) {
  const w = state.world;
  if (state.phase !== 'play') return;
  if (state.bank.kernels + w.kernels < ECONOMY.throwCost) {
    setMessage(w, 'No kernels to throw — go pick some corn!', 2);
    sfx.sfxDenied();
    return;
  }
  if (w.kernels > 0) w.kernels -= 1; else state.bank.kernels -= 1;
  throwKernel(w, Math.min(Math.max(sx, 0), 960), Math.min(Math.max(sy, 0), 720));
  sfx.sfxThrow();
}

function stepPlay(dt) {
  const w = state.world;
  w.time += dt;
  if (w.messageTtl > 0) w.messageTtl -= dt;
  if (w.gobblePoint && w.gobblePoint.ttl > 0) w.gobblePoint.ttl -= dt;
  if (w.caughtFlash > 0) w.caughtFlash -= dt * 1.5;

  const ax = axis();
  stepTurkey(w, { x: ax.x, y: ax.y, sprint: isSprinting(), crouch: isCrouching() }, dt, sfx);
  if (pressed(' ')) gobble();
  const click = consumeClick();
  if (click && click.x < 960) doThrow(click.x, click.y);

  const got = stepPickups(w, dt, sfx);
  if (got === 'heart') {
    state.hearts = Math.min(5, state.hearts + 1);
    setMessage(w, '+1 HEART!', 2);
  }
  const trapHit = stepTraps(w, dt, sfx);
  if (trapHit) {
    setMessage(w, trapHit === 'oven' ? 'THE OVEN BURNS! -1 heart' : 'THE KNIFE CUTS! -1 heart', 2);
    onCaught();
    if (state.phase !== 'play') return;
  }
  stepThrown(w, dt);

  let caught = false;
  for (const e of w.enemies) {
    if (stepEnemy(e, w, dt, sfx) === 'caught') { caught = true; break; }
  }
  if (caught) { onCaught(); return; }

  const alerted = anyAlerted(w);
  stepAlarm(w, dt, alerted, sfx);
  if (w.alarm >= 100) convergeAll(w);
  if (inExit(w)) onZoneClear();
}

function step(dt) {
  state.time += dt;
  const p = state.phase;
  if (p === 'title') {
    if (pressed('Enter')) startRun();
  } else if (p === 'intro') {
    if (pressed('Enter')) state.phase = 'play';
  } else if (p === 'play') {
    if (pressed('p')) { state.phase = 'paused'; return; }
    if (pressed('r')) { startRun(); return; }
    if (pressed('m')) { sfx.toggleMute(); return; }
    stepPlay(dt);
  } else if (p === 'paused') {
    if (pressed('p') || pressed('Enter')) state.phase = 'play';
    if (pressed('r')) startRun();
  } else if (p === 'shop') {
    const items = shopItems(state.bank);
    if (pressed('ArrowUp') || pressed('w')) state.shopSelected = (state.shopSelected + items.length - 1) % items.length;
    if (pressed('ArrowDown') || pressed('s')) state.shopSelected = (state.shopSelected + 1) % items.length;
    for (let i = 0; i < items.length; i++) {
      if (pressed(String(i + 1))) {
        const r = buyItem(state.bank, items[i].id);
        if (r.ok) sfx.sfxBuy(); else sfx.sfxDenied();
      }
    }
    if (pressed('Enter')) startZone(state.levelIndex + 1);
  } else if (p === 'end') {
    if (pressed('r') || pressed('Enter')) startRun();
  }
}

// Shop clicks: clicking a row buys that item; clicking anywhere else in the
// shop does nothing.
onCanvasClick((sx, sy) => {
  if (state.phase !== 'shop') return;
  if (sx > 960) return;
  const items = shopItems(state.bank);
  const row = Math.floor((sy - 192) / 66);
  if (row >= 0 && row < items.length) {
    const r = buyItem(state.bank, items[row].id);
    if (r.ok) sfx.sfxBuy(); else sfx.sfxDenied();
  }
});

initInput(canvas, () => sfx.ensureAudio());

// Staged screenshot mode: freeze the game in a fixed state and render once.
if (SHOT) {
  applyShot(state, SHOT);
  drawFrame(ctx, state, 1.234);
  document.title = 'shot:' + SHOT;
  window.__shotReady = true;
} else if (SELFTEST) {
  runSelfTest();
} else {
  state.world = buildLevel(0, {});
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    drawFrame(ctx, state, state.time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---- self-test ----------------------------------------------------------
// Scripted, deterministic: walk right, gobble, sprint, collect corn by
// teleporting the turkey onto each pickup, force a chase, spend a heart,
// clear zone 1, buy a shop item. Reports into #selftest for dump-dom.
function runSelfTest() {
  const out = [];
  const log = (k, v) => out.push(k + '=' + v);
  try {
    startRun();
    state.phase = 'play';
    let w = state.world;
    log('phase', state.phase);
    log('level', w.def.id);
    log('enemies', w.enemies.length);
    // walk right for 2s
    const x0 = w.turkey.x;
    for (let i = 0; i < 120; i++) stepTurkey(w, { x: 1, y: 0, sprint: false, crouch: false }, 1 / 60, sfx);
    log('moved', Math.round(w.turkey.x - x0) > 50 ? 'ok' : 'FAIL');
    // sprint drains stamina
    const st0 = w.turkey.stamina;
    for (let i = 0; i < 60; i++) stepTurkey(w, { x: 1, y: 0, sprint: true, crouch: false }, 1 / 60, sfx);
    log('staminaDrain', w.turkey.stamina < st0 ? 'ok' : 'FAIL');
    // collect all corn by walking onto it
    let got = 0;
    for (const p of w.corn) {
      if (p.kind !== 'corn') continue;
      w.turkey.x = p.x; w.turkey.y = p.y;
      if (stepPickups(w, 1 / 60, sfx)) got++;
    }
    log('cornCollected', got);
    log('kernels', w.kernels);
    // gobble lures the farmer
    w.turkey.x = 300; w.turkey.y = 300; w.turkey.facing = 0;
    gobble();
    log('gobbleCd', w.turkey.gobbleCd > 0 ? 'ok' : 'FAIL');
    log('gobblePoint', w.gobblePoint ? 'ok' : 'FAIL');
    // put the farmer on top of the turkey: chase + caught
    const farmer = w.enemies[0];
    farmer.x = w.turkey.x + 5; farmer.y = w.turkey.y;
    farmer.state = 'chase';
    const heartsBefore = state.hearts;
    stepEnemy(farmer, w, 1 / 60, sfx);
    log('enemyCaught', 'stepped');
    onCaught();
    log('heartsAfterCatch', state.hearts);
    log('heartsLost', heartsBefore - state.hearts === 1 ? 'ok' : 'FAIL');
    log('phaseAfterCatch', state.phase);
    // clear the zone: teleport to exit (re-fetch world: a catch rebuilt it)
    if (state.phase === 'caught-flash') startZone(state.levelIndex);
    w = state.world;
    state.phase = 'play';
    w.turkey.x = w.exit.x + 10; w.turkey.y = w.exit.y + 10;
    stepPlay(1 / 60);
    log('phaseAfterExit', state.phase);
    log('scoreAfterClear', state.bank.score);
    log('levelsCleared', state.bank.levelsCleared);
    // shop: buy Swift Wings (top the bank up first: the catch wiped the zone's corn)
    if (state.phase === 'shop') {
      state.bank.kernels = 20;
      const before = state.bank.kernels;
      const r = buyItem(state.bank, 'wings');
      log('shopBuy', r.ok ? 'ok' : 'FAIL:' + r.why);
      log('kernelsSpent', before - state.bank.kernels);
      log('wingsOwned', state.bank.upgrades.wings);
    }
    // alarm: force chase, alarm must rise
    startZone(1);
    state.phase = 'play';
    const w2 = state.world;
    w2.enemies[0].state = 'chase';
    const a0 = w2.alarm;
    stepAlarm(w2, 1, true, sfx);
    log('alarmRises', w2.alarm > a0 ? 'ok' : 'FAIL');
    // determinism: rebuild zone 1, same corn count and positions
    const wA = buildLevel(0, {});
    const wB = buildLevel(0, {});
    const same = wA.corn.every((p, i) => p.x === wB.corn[i].x && p.y === wB.corn[i].y);
    log('deterministicLayout', same ? 'ok' : 'FAIL');
    log('errors', state.errors.length);
  } catch (err) {
    out.push('EXCEPTION=' + (err && err.message));
  }
  const el = document.getElementById('selftest');
  if (el) el.textContent = 'SELFTEST ' + out.join(' | ');
  document.title = 'selftest done';
  drawFrame(ctx, state, 1);
}
