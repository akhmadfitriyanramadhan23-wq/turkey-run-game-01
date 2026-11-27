// Seeded randomness, so a level layout and a staged screenshot are the same
// every run. mulberry32: small, fast, deterministic.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a point inside the playfield, away from the given rects.
export function scatter(rng, w, h, margin, avoid, tries = 40) {
  for (let i = 0; i < tries; i++) {
    const x = margin + rng() * (w - margin * 2);
    const y = margin + rng() * (h - margin * 2);
    let ok = true;
    for (const r of avoid) {
      if (x > r.x - 46 && x < r.x + r.w + 46 && y > r.y - 46 && y < r.y + r.h + 46) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return { x: w / 2, y: h / 2 };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Shortest signed turn from angle `from` toward `to`.
export function angleDiff(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Does segment (ax,ay)-(bx,by) cross rect r? (line-of-sight blocking)
export function segmentHitsRect(ax, ay, bx, by, r) {
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [ax - r.x, r.x + r.w - ax, ay - r.y, r.y + r.h - ay];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; }
    else {
      const t = q[i] / p[i];
      if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
  }
  return true;
}

// Circle vs rect: does the circle overlap the rect (collision)?
export function circleHitsRect(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return dist(cx, cy, nx, ny) < r;
}
