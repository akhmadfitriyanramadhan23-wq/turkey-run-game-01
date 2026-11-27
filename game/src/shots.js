// Staged screenshots: ?shot=<name>&seed=<n> puts the game into a fixed,
// fully-played-looking state so the four screenshots are deterministic
// renders of the real game — a mid-action cover, the title, the kitchen
// gauntlet, and the escape. Same seed + same shot = same pixels.

import { LEVELS, VIEW_W, VIEW_H } from './config.js';
import { buildLevel } from './world.js';
import { newBank, bankLevelClear } from './economy.js';

function place(state, levelIdx, setup) {
  const world = buildLevel(levelIdx, {});
  state.world = world;
  state.levelIndex = levelIdx;
  state.phase = 'play';
  setup(world);
  return state;
}

// The cover: zone 3 (Forest), mid-chase. Alarm half full, a dog closing in,
// the hunter's cone sweeping, corn half-collected, HUD dense.
function stageAction(state) {
  return place(state, 2, (world) => {
    const t = world.turkey;
    t.x = 470; t.y = 380; t.facing = -0.5; t.stamina = 62; t.moving = true; t.sprinting = true;
    world.alarm = 55;
    world.kernels = 9; world.score = 480; world.distance = 2314; world.time = 38;
    world.corn.forEach((p, i) => { if (i % 2 === 0) p.taken = true; });
    const [dog1, dog2, hunter] = world.enemies;
    dog1.x = 560; dog1.y = 330; dog1.dir = 2.6; dog1.state = 'chase'; dog1.target = { x: t.x, y: t.y };
    dog2.x = 300; dog2.y = 520; dog2.dir = -0.6; dog2.state = 'search'; dog2.target = { x: 430, y: 430 };
    hunter.x = 700; hunter.y = 180; hunter.dir = 2.2; hunter.state = 'patrol';
    world.thrown.push({ x: 620, y: 300, tx: 620, ty: 300, flying: false, ttl: 5 });
    world.gobblePoint = { x: 620, y: 300, ttl: 0.8 };
    state.bank.kernels = 23; state.bank.score = 1250; state.bank.earned = 31; state.bank.spent = 8;
    state.hearts = 2;
  });
}

// The kitchen: zone 5, the oven glowing, Cook Marge closing in, knife trap
// armed, alarm high.
function stageKitchen(state) {
  return place(state, 4, (world) => {
    const t = world.turkey;
    t.x = 380; t.y = 480; t.facing = 0.4; t.stamina = 41; t.moving = true;
    world.alarm = 78;
    world.kernels = 12; world.score = 920; world.distance = 5120; world.time = 52;
    world.corn.forEach((p, i) => { if (i % 3 !== 0) p.taken = true; });
    const [cook, farmer, dog] = world.enemies;
    cook.x = 480; cook.y = 420; cook.dir = 2.9; cook.state = 'chase'; cook.target = { x: t.x, y: t.y };
    farmer.x = 700; farmer.y = 200; farmer.dir = 2.4; farmer.state = 'search'; farmer.target = { x: 560, y: 300 };
    dog.x = 200; dog.y = 620; dog.dir = -1.2; dog.state = 'patrol';
    state.bank.kernels = 41; state.bank.score = 2980; state.bank.earned = 59; state.bank.spent = 18;
    state.bank.upgrades = { wings: 1, feet: 1, heart: 0, magnet: 1, jammer: 0 };
    state.hearts = 3;
  });
}

// The escape: final screen, all six zones cleared.
function stageEscaped(state) {
  state.phase = 'end';
  state.result = 'escaped';
  state.bank.score = 6840;
  state.bank.kernels = 12; state.bank.earned = 96; state.bank.spent = 62;
  state.bank.levelsCleared = 6; state.bank.caughtCount = 2;
  state.world = buildLevel(5, {});
  state.levelIndex = 5;
  return state;
}

// The caught end: for completeness (not a shipped screenshot).
function stageCaught(state) {
  state.phase = 'end';
  state.result = 'caught';
  state.bank.score = 2410;
  state.bank.levelsCleared = 2; state.bank.caughtCount = 3;
  state.world = buildLevel(2, {});
  state.levelIndex = 2;
  return state;
}

export function applyShot(state, shot) {
  state.bank = newBank();
  state.hearts = 3;
  state.shopSelected = 0;
  switch (shot) {
    case 'action': return stageAction(state);
    case 'kitchen': return stageKitchen(state);
    case 'escaped': return stageEscaped(state);
    case 'caught': return stageCaught(state);
    case 'title':
    default:
      state.phase = 'title';
      state.world = buildLevel(0, {});
      state.levelIndex = 0;
      return state;
  }
}

export function shotNames() {
  return ['action', 'title', 'kitchen', 'escaped'];
}
