// World: builds one zone from its config (deterministic layout from the
// zone seed) and owns the per-frame simulation of the turkey, pickups,
// traps and the exit — enemies live in enemies.js and are stepped from here.

import { LEVELS, VIEW_W, VIEW_H, TURKEY, ALARM, ECONOMY, ENEMY } from './config.js';
import { mulberry32, scatter, clamp, dist, circleHitsRect } from './random.js';
import { createEnemy } from './enemies.js';

export function buildLevel(index, upgrades) {
  const def = LEVELS[index];
  const rng = mulberry32(def.seed);
  const obstacles = [];
  const avoid = [
    { x: def.start.x * VIEW_W - 60, y: def.start.y * VIEW_H - 60, w: 120, h: 120 },
    { x: def.exit.x * VIEW_W - 60, y: def.exit.y * VIEW_H - 60, w: 120, h: 120 },
  ];
  for (let i = 0; i < def.obstacles; i++) {
    const p = scatter(rng, VIEW_W, VIEW_H, 70, avoid);
    const w = 50 + rng() * 70, h = 40 + rng() * 60;
    obstacles.push({ x: p.x - w / 2, y: p.y - h / 2, w, h, kind: def.ground === 'forest' ? 'log' : def.ground === 'kitchen' ? 'table' : 'crate' });
    avoid.push({ x: p.x - w / 2 - 30, y: p.y - h / 2 - 30, w: w + 60, h: h + 60 });
  }
  const bushes = [];
  for (let i = 0; i < def.bushes; i++) {
    const p = scatter(rng, VIEW_W, VIEW_H, 60, avoid);
    bushes.push({ x: p.x, y: p.y, r: 42 + rng() * 22 });
    avoid.push({ x: p.x - 60, y: p.y - 60, w: 120, h: 120 });
  }
  const corn = [];
  for (let i = 0; i < def.corn; i++) {
    const p = scatter(rng, VIEW_W, VIEW_H, 40, avoid.slice(0, 2));
    corn.push({ x: p.x, y: p.y, kind: 'corn', taken: false, bob: rng() * 6.28 });
  }
  for (let i = 0; i < def.berries; i++) {
    const p = scatter(rng, VIEW_W, VIEW_H, 40, avoid.slice(0, 2));
    corn.push({ x: p.x, y: p.y, kind: 'berry', taken: false, bob: rng() * 6.28 });
  }
  for (let i = 0; i < def.hearts; i++) {
    const p = scatter(rng, VIEW_W, VIEW_H, 40, avoid.slice(0, 2));
    corn.push({ x: p.x, y: p.y, kind: 'heart', taken: false, bob: rng() * 6.28 });
  }
  const traps = (def.traps || []).map((t) => ({
    kind: t.kind, x: t.x * VIEW_W, y: t.y * VIEW_H, w: t.w, h: t.h, label: t.label, cooldown: 0,
  }));
  const exit = {
    x: def.exit.x * VIEW_W, y: def.exit.y * VIEW_H, w: def.exit.w, h: def.exit.h, label: def.exit.label,
  };
  const enemies = def.enemies.map((e) => createEnemy(e.type, e.way));
  // The river zone has a real river: a water band the turkey must cross on
  // the one bridge. It is a movement blocker everywhere but the bridge gap.
  const river = def.ground === 'river'
    ? { x: 0, y: VIEW_H * 0.42, w: VIEW_W, h: 90, bridgeX: VIEW_W * 0.5, bridgeW: 90 }
    : null;

  const speedMul = 1 + 0.18 * (upgrades.wings || 0);
  const noiseMul = Math.pow(0.5, upgrades.feet || 0);
  const alarmMul = (upgrades.jammer || 0) > 0 ? 0.6 : 1;
  const magnetR = (upgrades.magnet || 0) > 0 ? 90 : 34;

  return {
    index, def, obstacles, bushes, corn, traps, exit, enemies, river,
    turkey: {
      x: def.start.x * VIEW_W, y: def.start.y * VIEW_H,
      r: TURKEY.radius, stamina: TURKEY.staminaMax, exhausted: false,
      gobbleCd: 0, facing: 0, moving: false, sprinting: false, crouching: false,
      hidden: false, stepAcc: 0,
    },
    alarm: 0, reinforced: false, alarmMul,
    speedMul, noiseMul, magnetR,
    kernels: 0, // kernels picked up this zone (added to the bank on clear)
    score: 0, // points earned this zone
    distance: 0,
    time: 0,
    thrown: [], // distraction kernels in flight / on the ground
    gobblePoint: null, // {x,y,ttl} where the last gobble echoed
    message: null, messageTtl: 0,
    caughtFlash: 0,
  };
}

// Move the turkey; returns events the main loop turns into sound/score.
export function stepTurkey(world, input, dt, sfx) {
  const t = world.turkey;
  const speed = (input.crouch ? TURKEY.crouchSpeed : input.sprint && !t.exhausted ? TURKEY.sprintSpeed : TURKEY.walkSpeed) * world.speedMul;
  const nx = t.x + input.x * speed * dt;
  const ny = t.y + input.y * speed * dt;
  t.moving = input.x !== 0 || input.y !== 0;
  t.sprinting = t.moving && input.sprint && !t.exhausted && !input.crouch;
  t.crouching = input.crouch;
  if (t.moving) t.facing = Math.atan2(input.y, input.x);
  // Stamina: sprint drains, rest regens; hitting zero exhausts until recovered.
  if (t.sprinting) {
    t.stamina -= TURKEY.staminaDrain * dt;
    if (t.stamina <= 0) { t.stamina = 0; t.exhausted = true; }
  } else {
    t.stamina += TURKEY.staminaRegen * dt;
    if (t.stamina >= TURKEY.staminaMax) t.stamina = TURKEY.staminaMax;
    if (t.exhausted && t.stamina >= TURKEY.staminaFloor) t.exhausted = false;
  }
  if (t.gobbleCd > 0) t.gobbleCd -= dt;
  // Collision: obstacles, river (except the bridge), playfield bounds.
  const tryMove = (x, y) => {
    if (x < t.r || x > VIEW_W - t.r || y < t.r || y > VIEW_H - t.r) return false;
    for (const o of world.obstacles) if (circleHitsRect(x, y, t.r - 2, o)) return false;
    if (world.river) {
      const rv = world.river;
      const inWater = y > rv.y && y < rv.y + rv.h;
      const onBridge = x > rv.bridgeX - rv.bridgeW / 2 && x < rv.bridgeX + rv.bridgeW / 2;
      if (inWater && !onBridge) return false;
    }
    return true;
  };
  if (tryMove(nx, t.y)) { world.distance += Math.abs(nx - t.x); t.x = nx; }
  if (tryMove(t.x, ny)) { world.distance += Math.abs(ny - t.y); t.y = ny; }
  // Hiding: crouched inside a bush (or cornfield bush) = invisible.
  t.hidden = false;
  if (t.crouching) {
    for (const b of world.bushes) {
      if (dist(t.x, t.y, b.x, b.y) < b.r) { t.hidden = true; break; }
    }
  }
  // Footstep sounds while moving (quieter when crouched).
  if (t.moving) {
    t.stepAcc += dt * (t.sprinting ? 2.2 : 1.4);
    if (t.stepAcc > 0.5) { t.stepAcc = 0; if (!t.crouching) sfx.sfxStep(); }
  }
  // Noise radius right now (dogs hear it).
  t.noise = t.crouching ? TURKEY.noiseCrouch
    : t.sprinting ? TURKEY.noiseSprint * world.noiseMul
    : TURKEY.noiseWalk * world.noiseMul;
  return null;
}

// Pickups: corn, berries, hearts. Magnet pulls nearby corn in.
export function stepPickups(world, dt, sfx) {
  const t = world.turkey;
  let got = null;
  for (const p of world.corn) {
    if (p.taken) continue;
    const d = dist(t.x, t.y, p.x, p.y);
    const pull = world.magnetR;
    if (d < pull && p.kind === 'corn' && d > 26) {
      // magnet: drift toward the turkey
      p.x += (t.x - p.x) / d * 120 * dt;
      p.y += (t.y - p.y) / d * 120 * dt;
    }
    if (d < t.r + 14) {
      p.taken = true;
      if (p.kind === 'corn') { world.kernels += 1; world.score += ECONOMY.cornScore; sfx.sfxPickup(); got = 'corn'; }
      else if (p.kind === 'berry') { world.score += ECONOMY.berryScore; sfx.sfxBerry(); got = 'berry'; }
      else if (p.kind === 'heart') { world.score += ECONOMY.heartPickupScore; sfx.sfxHeart(); got = 'heart'; }
    }
  }
  return got;
}

// Traps (oven / carving knife): standing in one hurts, with a cooldown.
export function stepTraps(world, dt, sfx) {
  const t = world.turkey;
  for (const trap of world.traps) {
    if (trap.cooldown > 0) trap.cooldown -= dt;
    const inside = t.x > trap.x && t.x < trap.x + trap.w && t.y > trap.y && t.y < trap.y + trap.h;
    if (inside && trap.cooldown <= 0) {
      trap.cooldown = 1.2;
      sfx.sfxBurn();
      return trap.kind; // main loop spends a heart
    }
  }
  return null;
}

// Thrown kernels: fly to the target, then sit and attract enemies.
export function stepThrown(world, dt) {
  for (const k of world.thrown) {
    if (k.flying) {
      const d = dist(k.x, k.y, k.tx, k.ty);
      const step = 420 * dt;
      if (d <= step) { k.x = k.tx; k.y = k.ty; k.flying = false; k.ttl = 6; }
      else { k.x += (k.tx - k.x) / d * step; k.y += (k.ty - k.y) / d * step; }
    } else if (k.ttl > 0) {
      k.ttl -= dt;
    }
  }
  world.thrown = world.thrown.filter((k) => k.ttl > 0 || k.flying);
}

export function throwKernel(world, tx, ty) {
  world.thrown.push({ x: world.turkey.x, y: world.turkey.y, tx, ty, flying: true, ttl: 6 });
}

// Alarm: rises while any enemy chases/searches, falls while all calm.
export function stepAlarm(world, dt, anyAlerted, sfx) {
  const before = world.alarm;
  if (anyAlerted) world.alarm += ALARM.risePerSec * world.alarmMul * dt;
  else world.alarm -= ALARM.fallPerSec * dt;
  world.alarm = clamp(world.alarm, 0, 100);
  if (before < ALARM.reinforceAt && world.alarm >= ALARM.reinforceAt && !world.reinforced) {
    world.reinforced = true;
    world.enemies.push(createEnemy('dog', [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]]));
    world.message = 'ALARM! Biscuit’s brother joins the hunt!';
    world.messageTtl = 3;
    sfx.sfxAlarm();
    return 'reinforce';
  }
  if (before < ALARM.convergeAt && world.alarm >= ALARM.convergeAt) {
    world.message = 'FULL ALARM — they all know where you are!';
    world.messageTtl = 3;
    sfx.sfxAlarm();
  }
  return null;
}

export function inExit(world) {
  const t = world.turkey, e = world.exit;
  return t.x > e.x && t.x < e.x + e.w && t.y > e.y && t.y < e.y + e.h;
}

export function setMessage(world, text, ttl = 2.5) {
  world.message = text; world.messageTtl = ttl;
}
