// Enemy AI: patrol -> spot -> chase -> search -> patrol.
// Each enemy walks its waypoints, watches a vision cone (blocked by
// obstacles), hears loud turkey noise, and investigates gobbles and thrown
// kernels. The turkey is invisible while hidden in a bush.

import { ENEMY, VIEW_W, VIEW_H } from './config.js';
import { dist, angleTo, angleDiff, segmentHitsRect, circleHitsRect, clamp } from './random.js';

export function createEnemy(type, wayFracs) {
  const cfg = ENEMY[type];
  const way = wayFracs.map(([fx, fy]) => ({ x: fx * VIEW_W, y: fy * VIEW_H }));
  return {
    type, cfg, way, wi: 0,
    x: way[0].x, y: way[0].y,
    dir: 0, state: 'patrol', // patrol | chase | search | investigate
    target: null, // {x,y} for investigate / last seen
    loseT: 0, searchT: 0, pauseT: 0,
    spotted: false, // rose this frame (for the spotted sting + alarm)
    speed: cfg.patrolSpeed,
  };
}

function canSee(e, turkey, obstacles) {
  if (turkey.hidden) return false;
  const d = dist(e.x, e.y, turkey.x, turkey.y);
  if (d > e.cfg.visionRange) return false;
  const ang = angleTo(e.x, e.y, turkey.x, turkey.y);
  if (Math.abs(angleDiff(e.dir, ang)) > e.cfg.visionAngle) return false;
  for (const o of obstacles) {
    if (segmentHitsRect(e.x, e.y, turkey.x, turkey.y, o)) return false;
  }
  return true;
}

function canHear(e, turkey) {
  if (e.type !== 'dog') return false;
  return dist(e.x, e.y, turkey.x, turkey.y) < e.cfg.hearRadius && turkey.noise > 0
    && dist(e.x, e.y, turkey.x, turkey.y) < turkey.noise + e.cfg.hearRadius * 0.4;
}

function moveToward(e, tx, ty, speed, dt, obstacles, river) {
  const d = dist(e.x, e.y, tx, ty);
  if (d < 2) return true;
  const step = Math.min(d, speed * dt);
  const nx = e.x + (tx - e.x) / d * step;
  const ny = e.y + (ty - e.y) / d * step;
  e.dir = angleTo(e.x, e.y, tx, ty);
  const ok = (x, y) => {
    if (x < 10 || x > VIEW_W - 10 || y < 10 || y > VIEW_H - 10) return false;
    for (const o of obstacles) if (circleHitsRect(x, y, e.cfg.radius - 2, o)) return false;
    if (river) {
      const inWater = y > river.y && y < river.y + river.h;
      const onBridge = x > river.bridgeX - river.bridgeW / 2 && x < river.bridgeX + river.bridgeW / 2;
      if (inWater && !onBridge) return false;
    }
    return true;
  };
  if (ok(nx, e.y)) e.x = nx;
  if (ok(e.x, ny)) e.y = ny;
  return d <= step + 1;
}

export function stepEnemy(e, world, dt, sfx) {
  const t = world.turkey;
  const sees = canSee(e, t, world.obstacles);
  const hears = canHear(e, t);
  e.spotted = false;

  if (sees || hears) {
    if (e.state !== 'chase') {
      e.spotted = true;
      sfx.sfxSpotted();
    }
    e.state = 'chase';
    e.target = { x: t.x, y: t.y };
    e.loseT = e.cfg.loseSightSec;
  }

  // Gobble / thrown kernel: investigate the noise, unless already chasing.
  if (e.state !== 'chase') {
    const lure = world.gobblePoint && world.gobblePoint.ttl > 0 ? world.gobblePoint : null;
    const kernel = world.thrown.find((k) => !k.flying && k.ttl > 0 && dist(e.x, e.y, k.x, k.y) < 260);
    if (lure && dist(e.x, e.y, lure.x, lure.y) < 260) {
      e.state = 'investigate'; e.target = { x: lure.x, y: lure.y };
    } else if (kernel) {
      e.state = 'investigate'; e.target = { x: kernel.x, y: kernel.y };
    }
  }

  switch (e.state) {
    case 'patrol': {
      e.speed = e.cfg.patrolSpeed;
      const wp = e.way[e.wi];
      if (moveToward(e, wp.x, wp.y, e.speed, dt, world.obstacles, world.river)) {
        e.wi = (e.wi + 1) % e.way.length;
        e.pauseT = 0.6;
      }
      if (e.pauseT > 0) { e.pauseT -= dt; e.dir += dt * 0.8; }
      break;
    }
    case 'chase': {
      e.speed = e.cfg.chaseSpeed;
      moveToward(e, t.x, t.y, e.speed, dt, world.obstacles, world.river);
      if (!sees && !hears) {
        e.loseT -= dt;
        if (e.loseT <= 0) { e.state = 'search'; e.searchT = e.cfg.searchSec; e.target = { x: t.x, y: t.y }; }
      } else {
        e.loseT = e.cfg.loseSightSec;
        e.target = { x: t.x, y: t.y };
      }
      // Caught?
      if (dist(e.x, e.y, t.x, t.y) < e.cfg.catchRadius + t.r - 6) return 'caught';
      break;
    }
    case 'search': {
      e.speed = e.cfg.patrolSpeed * 1.35;
      const arrived = moveToward(e, e.target.x, e.target.y, e.speed, dt, world.obstacles, world.river);
      e.searchT -= dt;
      if (arrived) e.dir += dt * 2.2; // look around
      if (e.searchT <= 0) { e.state = 'patrol'; e.target = null; }
      break;
    }
    case 'investigate': {
      e.speed = e.cfg.patrolSpeed * 1.5;
      const arrived = moveToward(e, e.target.x, e.target.y, e.speed, dt, world.obstacles, world.river);
      if (arrived) { e.state = 'search'; e.searchT = 2.0; }
      break;
    }
  }
  return null;
}

// At full alarm every enemy hunts the turkey's position directly.
export function convergeAll(world) {
  for (const e of world.enemies) {
    if (e.state !== 'chase') {
      e.state = 'chase';
      e.target = { x: world.turkey.x, y: world.turkey.y };
      e.loseT = 3;
    }
  }
}

export function anyAlerted(world) {
  return world.enemies.some((e) => e.state === 'chase' || e.state === 'search');
}
