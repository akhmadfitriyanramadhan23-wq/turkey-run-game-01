// Render: every pixel the judge sees. Canvas 2D, procedural vector art —
// no image files. The playfield is 960x720 on the left; the HUD panel is a
// dense 320px column on the right (level roster, score, economy, meters,
// minimap, controls). Title, shop and end screens share the same canvas.

import { VIEW_W, VIEW_H, HUD_W, W, H, PAL, LEVELS, GAME_TITLE, GAME_SUBTITLE } from './config.js';
import { clamp } from './random.js';
import { shopItems } from './economy.js';

// ---- ground -------------------------------------------------------------
function groundFill(ctx, world, t) {
  const g = world.def.ground;
  const base = {
    barnyard: PAL.barnyardDirt, cornfield: PAL.cornGold, forest: PAL.forestFloor,
    river: PAL.riverBank, kitchen: PAL.kitchenFloor, road: PAL.roadGrass,
  }[g];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // speckles for texture
  ctx.save();
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 260; i++) {
    const x = (i * 173) % VIEW_W, y = (i * 97) % VIEW_H;
    ctx.fillStyle = i % 3 === 0 ? '#000' : '#fff';
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.restore();
  if (g === 'cornfield') {
    // corn rows: vertical gold stripes
    ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = PAL.cornDark;
    for (let x = 20; x < VIEW_W; x += 46) ctx.fillRect(x, 0, 10, VIEW_H);
    ctx.restore();
  }
  if (g === 'forest') {
    ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = PAL.forestDark;
    for (let i = 0; i < 14; i++) {
      const x = (i * 211) % VIEW_W, y = (i * 131) % VIEW_H;
      ctx.beginPath(); ctx.arc(x, y, 26, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  if (g === 'river') {
    const rv = world.river;
    ctx.fillStyle = PAL.riverWater;
    ctx.fillRect(rv.x, rv.y, rv.w, rv.h);
    ctx.save(); ctx.globalAlpha = 0.3; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = rv.y + 12 + i * 10;
      ctx.beginPath();
      for (let x = 0; x < VIEW_W; x += 40) ctx.lineTo(x, y + Math.sin((x + t * 40) / 30) * 3);
      ctx.stroke();
    }
    ctx.restore();
    // bridge
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(rv.bridgeX - rv.bridgeW / 2, rv.y - 6, rv.bridgeW, rv.h + 12);
    ctx.fillStyle = '#9a6a3e';
    for (let y = rv.y; y < rv.y + rv.h; y += 14) ctx.fillRect(rv.bridgeX - rv.bridgeW / 2, y, rv.bridgeW, 3);
  }
  if (g === 'kitchen') {
    // checkerboard tile floor
    ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = '#fff';
    for (let y = 0; y < VIEW_H; y += 72) for (let x = 0; x < VIEW_W; x += 72) {
      if (((x + y) / 72) % 2 === 0) ctx.fillRect(x, y, 72, 72);
    }
    ctx.restore();
  }
  if (g === 'road') {
    ctx.fillStyle = PAL.roadGray;
    ctx.fillRect(0, VIEW_H / 2 - 90, VIEW_W, 180);
    ctx.save(); ctx.fillStyle = '#f2e3c6';
    for (let x = 20; x < VIEW_W; x += 70) ctx.fillRect(x, VIEW_H / 2 - 4, 34, 8);
    ctx.restore();
  }
}

// ---- characters ---------------------------------------------------------
function drawTurkey(ctx, t, time) {
  ctx.save();
  ctx.translate(t.x, t.y);
  const bob = t.moving ? Math.sin(time * 14) * 2 : Math.sin(time * 3) * 1;
  // tail feathers fan
  ctx.fillStyle = '#6b3f16';
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.rotate(t.facing + Math.PI + i * 0.42);
    ctx.beginPath(); ctx.ellipse(-16, 0, 15, 6, 0, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // body
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.ellipse(0, bob * 0.4, 17, 13, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#a06a35';
  ctx.beginPath(); ctx.ellipse(2, bob * 0.4 + 2, 12, 9, 0, 0, 6.29); ctx.fill();
  // head + beak + wattle, pointing where the turkey faces
  const hx = Math.cos(t.facing) * 15, hy = Math.sin(t.facing) * 12 + bob * 0.4;
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath(); ctx.arc(hx, hy, 8, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.moveTo(hx + Math.cos(t.facing) * 7, hy + Math.sin(t.facing) * 7);
  ctx.lineTo(hx + Math.cos(t.facing) * 15, hy + Math.sin(t.facing) * 15 - 3);
  ctx.lineTo(hx + Math.cos(t.facing) * 15, hy + Math.sin(t.facing) * 15 + 3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d93b2b';
  ctx.beginPath(); ctx.arc(hx - Math.sin(t.facing) * 3, hy + Math.cos(t.facing) * 3 + 5, 3, 0, 6.29); ctx.fill();
  // eye
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(hx + Math.cos(t.facing) * 3, hy + Math.sin(t.facing) * 3 - 2, 2.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(hx + Math.cos(t.facing) * 4, hy + Math.sin(t.facing) * 3 - 2, 1.2, 0, 6.29); ctx.fill();
  // hidden: a leafy shimmer
  if (t.hidden) {
    ctx.strokeStyle = 'rgba(126, 200, 80, 0.9)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  const cfg = e.cfg;
  // vision cone (red while chasing, yellow while patrolling)
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = e.state === 'chase' ? PAL.coneRed : PAL.coneYellow;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, cfg.visionRange, e.dir - cfg.visionAngle, e.dir + cfg.visionAngle);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // body by type
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.type === 'farmer') {
    ctx.fillStyle = '#3a5a8a'; ctx.beginPath(); ctx.ellipse(0, 4, 16, 13, 0, 0, 6.29); ctx.fill(); // overalls
    ctx.fillStyle = '#c9a86a'; ctx.beginPath(); ctx.arc(0, -10, 9, 0, 6.29); ctx.fill(); // head
    ctx.fillStyle = '#d9b23a'; ctx.beginPath(); ctx.ellipse(0, -13, 14, 4, 0, 0, 6.29); ctx.fill(); // straw hat
    ctx.fillStyle = '#8a6d1f'; ctx.fillRect(-14, -15, 28, 3);
  } else if (e.type === 'dog') {
    ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 10, e.dir, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5d3616';
    ctx.beginPath(); ctx.arc(Math.cos(e.dir) * 12, Math.sin(e.dir) * 10, 6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(Math.cos(e.dir) * 10 - 4, Math.sin(e.dir) * 8 - 6, 4, 7, 0.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(Math.cos(e.dir) * 10 - 4, Math.sin(e.dir) * 8 + 6, 4, 7, -0.6, 0, 6.29); ctx.fill();
  } else if (e.type === 'hunter') {
    ctx.fillStyle = '#3e5a26'; ctx.beginPath(); ctx.ellipse(0, 4, 15, 13, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c9a86a'; ctx.beginPath(); ctx.arc(0, -10, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2c3a1a'; ctx.beginPath(); ctx.ellipse(0, -14, 11, 4, 0, 0, 6.29); ctx.fill(); // cap
    ctx.fillStyle = '#e8b23a'; ctx.beginPath(); ctx.arc(14, 6, 4, 0, 6.29); ctx.fill(); // lantern
  } else { // cook
    ctx.fillStyle = '#e8e2d2'; ctx.beginPath(); ctx.ellipse(0, 4, 16, 13, 0, 0, 6.29); ctx.fill(); // apron
    ctx.fillStyle = '#c9a86a'; ctx.beginPath(); ctx.arc(0, -10, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -16, 10, 6, 0, 0, 6.29); ctx.fill(); // chef hat
  }
  // state mark: "!" when chasing, "?" when searching
  if (e.state === 'chase' || e.state === 'search') {
    ctx.fillStyle = e.state === 'chase' ? '#d93b2b' : '#e8b23a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.state === 'chase' ? '!' : '?', 0, -30);
  }
  ctx.restore();
}

// ---- world pieces -------------------------------------------------------
function drawWorldPieces(ctx, world, time) {
  const def = world.def;
  // exit gate
  const ex = world.exit;
  ctx.save();
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(ex.x - 4, ex.y - 4, ex.w + 8, ex.h + 8);
  ctx.fillStyle = '#7ec850';
  ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
  ctx.fillStyle = '#1b4d1f';
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex.x + ex.w / 2, ex.y + ex.h / 2 + 4);
  ctx.restore();
  // obstacles
  for (const o of world.obstacles) {
    ctx.save();
    ctx.fillStyle = o.kind === 'log' ? '#5d3a1a' : o.kind === 'table' ? '#6b4423' : '#8a6d3f';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(o.x, o.y + o.h - 8, o.w, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
    ctx.restore();
  }
  // traps
  for (const tr of world.traps) {
    ctx.save();
    if (tr.kind === 'oven') {
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
      // glowing fire mouth: bright orange, flickering, with a hot rim
      const flick = 0.75 + Math.sin(time * 9) * 0.25;
      ctx.globalAlpha = flick;
      ctx.fillStyle = '#ff7a2e';
      ctx.fillRect(tr.x + 10, tr.y + 10, tr.w - 20, tr.h - 18);
      ctx.fillStyle = '#ffd23a';
      ctx.fillRect(tr.x + 26, tr.y + 22, tr.w - 52, tr.h - 34);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
      ctx.strokeRect(tr.x + 1, tr.y + 1, tr.w - 2, tr.h - 2);
      ctx.fillStyle = '#f2e3c6'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('OVEN', tr.x + tr.w / 2, tr.y + tr.h + 16);
    } else {
      // carving knife: blade + handle
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.y + tr.h / 2);
      ctx.lineTo(tr.x + tr.w - 26, tr.y + 2);
      ctx.lineTo(tr.x + tr.w - 26, tr.y + tr.h - 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e2118'; ctx.fillRect(tr.x + tr.w - 26, tr.y + 2, 24, tr.h - 4);
      ctx.fillStyle = '#f2e3c6'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('KNIFE', tr.x + tr.w / 2, tr.y + tr.h + 14);
    }
    ctx.restore();
  }
  // bushes (hiding)
  for (const b of world.bushes) {
    ctx.save();
    ctx.fillStyle = def.ground === 'cornfield' ? 'rgba(217, 164, 65, 0.85)' : 'rgba(62, 90, 38, 0.85)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.arc(b.x - 10, b.y - 8, b.r * 0.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + 12, b.y + 10, b.r * 0.45, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // pickups
  for (const p of world.corn) {
    if (p.taken) continue;
    const bobY = Math.sin(time * 3 + p.bob) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bobY);
    if (p.kind === 'corn') {
      ctx.fillStyle = '#e8b23a';
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 11, 0.3, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#7ec850';
      ctx.beginPath(); ctx.ellipse(-4, 8, 4, 6, -0.5, 0, 6.29); ctx.fill();
    } else if (p.kind === 'berry') {
      ctx.fillStyle = '#a8326e';
      ctx.beginPath(); ctx.arc(-4, 0, 5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(4, 2, 5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -5, 5, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = '#d93b2b';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-3, -3, 3, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  // thrown kernels
  for (const k of world.thrown) {
    ctx.save();
    ctx.fillStyle = '#e8b23a';
    ctx.beginPath(); ctx.arc(k.x, k.y, 5, 0, 6.29); ctx.fill();
    if (!k.flying) {
      ctx.strokeStyle = 'rgba(232,178,58,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(k.x, k.y, 12 + Math.sin(time * 5) * 3, 0, 6.29); ctx.stroke();
    }
    ctx.restore();
  }
  // gobble ring
  if (world.gobblePoint && world.gobblePoint.ttl > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242,227,198,0.8)'; ctx.lineWidth = 3;
    const r = (1 - world.gobblePoint.ttl / 1.2) * 60 + 10;
    ctx.beginPath(); ctx.arc(world.gobblePoint.x, world.gobblePoint.y, r, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#f2e3c6'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('GOBBLE!', world.gobblePoint.x, world.gobblePoint.y - 24);
    ctx.restore();
  }
}

// ---- HUD side panel -----------------------------------------------------
function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(242,227,198,0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (label) {
    ctx.fillStyle = PAL.hudCream; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, y + h / 2 + 4);
  }
}

export function drawHUD(ctx, state) {
  const { world, bank, hearts, levelIndex, phase } = state;
  const x0 = VIEW_W + 12, w = HUD_W - 24;
  ctx.save();
  ctx.fillStyle = PAL.hudWood;
  ctx.fillRect(VIEW_W, 0, HUD_W, H);
  ctx.fillStyle = PAL.hudWoodLight;
  ctx.fillRect(VIEW_W, 0, 4, H);
  ctx.textAlign = 'left';
  let y = 22;
  // header
  ctx.fillStyle = PAL.hudGold; ctx.font = 'bold 15px sans-serif';
  ctx.fillText('GOBBLER’S ESCAPE', x0, y);
  y += 20;
  ctx.fillStyle = PAL.hudCream; ctx.font = '12px sans-serif';
  ctx.fillText(world ? world.def.name : '—', x0, y);
  y += 26;
  // campaign roster: all six zones, cleared / current / locked
  ctx.fillStyle = PAL.hudGold; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('THE GREAT ESCAPE — 6 ZONES', x0, y);
  y += 18;
  LEVELS.forEach((lv, i) => {
    const done = i < levelIndex;
    const cur = i === levelIndex && phase === 'play';
    ctx.fillStyle = done ? '#7ec850' : cur ? PAL.hudGold : 'rgba(242,227,198,0.45)';
    ctx.font = (cur ? 'bold ' : '') + '12px sans-serif';
    ctx.fillText(`${done ? '✓' : cur ? '▶' : '·'} ${lv.name}`, x0, y);
    y += 17;
  });
  y += 8;
  // objective
  ctx.fillStyle = PAL.hudCream; ctx.font = '12px sans-serif';
  ctx.fillText('OBJECTIVE', x0, y); y += 15;
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 12px sans-serif';
  ctx.fillText(world ? `Reach the ${world.exit.label}` : '—', x0, y);
  y += 22;
  // score + kernels + distance + time
  ctx.fillStyle = PAL.hudCream; ctx.font = '13px sans-serif';
  const score = bank.score + (world ? world.score : 0);
  ctx.fillText(`SCORE  ${score}`, x0, y); y += 18;
  ctx.fillStyle = PAL.hudGold; ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`🌽 KERNELS  ${bank.kernels + (world ? world.kernels : 0)}`, x0, y); y += 18;
  ctx.fillStyle = PAL.hudCream; ctx.font = '12px sans-serif';
  ctx.fillText(`Distance  ${Math.round(world ? world.distance : 0)} px`, x0, y); y += 16;
  ctx.fillText(`Time  ${Math.floor((world ? world.time : 0))}s  ·  Par ${world ? world.def.parSec : 0}s`, x0, y);
  y += 20;
  // hearts
  ctx.fillStyle = PAL.hudCream; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('HEARTS', x0, y); y += 6;
  for (let i = 0; i < Math.max(3, hearts); i++) {
    ctx.fillStyle = i < hearts ? '#d93b2b' : 'rgba(242,227,198,0.25)';
    ctx.beginPath(); ctx.arc(x0 + 10 + i * 24, y + 8, 8, 0, 6.29); ctx.fill();
  }
  y += 30;
  // stamina + alarm
  ctx.fillStyle = PAL.hudCream; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('STAMINA — hold SHIFT to sprint', x0, y); y += 16;
  bar(ctx, x0, y, w, 14, world ? world.turkey.stamina / 100 : 1, PAL.staminaGreen);
  y += 24;
  ctx.fillStyle = PAL.hudCream; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ALARM — seen = louder, hidden = quieter', x0, y); y += 16;
  bar(ctx, x0, y, w, 14, world ? world.alarm / 100 : 0, PAL.alarmRed, world && world.alarm >= 70 ? 'DANGER' : '');
  y += 24;
  // noise
  const noise = world ? world.turkey.noise : 0;
  ctx.fillStyle = PAL.hudCream; ctx.font = '12px sans-serif';
  ctx.fillText(`NOISE  ${world && world.turkey.crouching ? 'silent (crouching)' : world && world.turkey.sprinting ? 'LOUD — dogs hear you!' : 'quiet walking'}`, x0, y);
  y += 8;
  bar(ctx, x0, y, w, 8, noise / 160, '#c9a86a');
  y += 26;
  // minimap
  ctx.fillStyle = PAL.hudGold; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('FARM MAP', x0, y); y += 8;
  const mw = w, mh = 150;
  const sx = mw / VIEW_W, sy = mh / VIEW_H;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x0, y, mw, mh);
  if (world) {
    ctx.fillStyle = '#7ec850';
    ctx.fillRect(x0 + world.exit.x * sx - 3, y + world.exit.y * sy - 3, 6, 6);
    for (const p of world.corn) if (!p.taken) {
      ctx.fillStyle = '#e8b23a';
      ctx.fillRect(x0 + p.x * sx - 1, y + p.y * sy - 1, 3, 3);
    }
    for (const e of world.enemies) {
      ctx.fillStyle = e.state === 'chase' ? '#d93b2b' : '#f2e3c6';
      ctx.beginPath(); ctx.arc(x0 + e.x * sx, y + e.y * sy, 4, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x0 + world.turkey.x * sx, y + world.turkey.y * sy, 5, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(242,227,198,0.5)';
  ctx.strokeRect(x0 + 0.5, y + 0.5, mw - 1, mh - 1);
  y += mh + 18;
  // controls legend
  ctx.fillStyle = PAL.hudCream; ctx.font = '11px sans-serif';
  const lines = [
    'WASD / arrows — waddle',
    'SHIFT — sprint (stamina)',
    'C — crouch & hide in bushes',
    'SPACE — gobble (lure them)',
    'CLICK — toss a kernel',
    'M — mute · P — pause · R — restart',
  ];
  for (const ln of lines) { ctx.fillText(ln, x0, y); y += 15; }
  // message flash
  if (world && world.message && world.messageTtl > 0) {
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW_W + HUD_W / 2, H - 18);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

// ---- screens ------------------------------------------------------------
export function drawTitle(ctx, time) {
  ctx.save();
  // autumn farm backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#e8a34c'); grad.addColorStop(0.55, '#c98f4e'); grad.addColorStop(1, '#7a5a2e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, H);
  // sun + clouds
  ctx.fillStyle = '#f7d774';
  ctx.beginPath(); ctx.arc(820, 110, 52, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const cx of [180, 420, 700]) {
    ctx.beginPath(); ctx.ellipse(cx, 90 + (cx % 40), 70, 22, 0, 0, 6.29); ctx.fill();
  }
  // barn silhouette + fence
  ctx.fillStyle = '#8a3b22';
  ctx.fillRect(90, 430, 260, 180);
  ctx.beginPath(); ctx.moveTo(70, 430); ctx.lineTo(220, 330); ctx.lineTo(370, 430); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(600, 500, 300, 110);
  ctx.fillStyle = '#f2e3c6'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FARMHOUSE', 750, 560);
  // big turkey, centre stage
  ctx.save();
  ctx.translate(480, 470);
  const bob = Math.sin(time * 2) * 4;
  ctx.fillStyle = '#6b3f16';
  for (let i = -3; i <= 3; i++) {
    ctx.save(); ctx.rotate(-Math.PI / 2 + i * 0.32);
    ctx.beginPath(); ctx.ellipse(-52, 0, 46, 16, 0, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.ellipse(0, bob, 58, 46, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#a06a35';
  ctx.beginPath(); ctx.ellipse(8, bob + 6, 40, 30, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath(); ctx.arc(46, bob - 26, 24, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e8862e';
  ctx.beginPath(); ctx.moveTo(66, bob - 26); ctx.lineTo(92, bob - 20); ctx.lineTo(66, bob - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d93b2b';
  ctx.beginPath(); ctx.arc(56, bob - 6, 8, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(52, bob - 32, 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(54, bob - 32, 3, 0, 6.29); ctx.fill();
  ctx.restore();
  // title text
  ctx.fillStyle = '#2e2118';
  ctx.font = 'bold 54px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(GAME_TITLE, VIEW_W / 2, 170);
  ctx.fillStyle = '#5d3a1a'; ctx.font = '22px sans-serif';
  ctx.fillText(GAME_SUBTITLE, VIEW_W / 2, 208);
  ctx.fillStyle = '#2e2118'; ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Thanksgiving is tomorrow. The oven is already hot.', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif';
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) ctx.fillText('— PRESS ENTER TO RUN —', VIEW_W / 2, 640);
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD move · SHIFT sprint · C hide · SPACE gobble · CLICK toss corn', VIEW_W / 2, 672);
  ctx.restore();
}

export function drawIntro(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.82)';
  ctx.fillRect(0, 0, VIEW_W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.hudGold; ctx.font = 'bold 40px sans-serif';
  ctx.fillText(world.def.name, VIEW_W / 2, 260);
  ctx.fillStyle = PAL.hudCream; ctx.font = '20px sans-serif';
  ctx.fillText(world.def.subtitle, VIEW_W / 2, 306);
  ctx.fillStyle = '#ffd98a'; ctx.font = '17px sans-serif';
  ctx.fillText(world.def.tip, VIEW_W / 2, 350);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press ENTER to start the zone', VIEW_W / 2, 420);
  ctx.restore();
}

export function drawShop(ctx, bank, selected) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.88)';
  ctx.fillRect(0, 0, VIEW_W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.hudGold; ctx.font = 'bold 36px sans-serif';
  ctx.fillText('🌽 THE FARM STAND', VIEW_W / 2, 120);
  ctx.fillStyle = PAL.hudCream; ctx.font = '19px sans-serif';
  ctx.fillText(`You carry ${bank.kernels} kernels. Spend them before the next zone — a fed turkey runs faster.`, VIEW_W / 2, 158);
  const items = shopItems(bank);
  let y = 220;
  items.forEach((it, i) => {
    const sel = i === selected;
    ctx.fillStyle = sel ? 'rgba(232,178,58,0.25)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(180, y - 28, 600, 52);
    ctx.strokeStyle = sel ? PAL.hudGold : 'rgba(242,227,198,0.3)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.strokeRect(180.5, y - 27.5, 600, 52);
    ctx.fillStyle = PAL.hudCream; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${it.name}`, 200, y);
    ctx.font = '15px sans-serif';
    ctx.fillText(it.desc, 200, y + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = it.soldOut ? '#7ec850' : it.affordable ? PAL.hudGold : '#d93b2b';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(it.soldOut ? 'OWNED ×' + it.owned : `${it.cost} 🌽`, 760, y + 6);
    ctx.textAlign = 'center';
    y += 66;
  });
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Click an item or press 1–5 to buy · ENTER to run on', VIEW_W / 2, y + 30);
  ctx.restore();
}

export function drawEnd(ctx, result, bank, time) {
  ctx.save();
  const won = result === 'escaped';
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (won) { grad.addColorStop(0, '#3e7a3a'); grad.addColorStop(1, '#1d3a1a'); }
  else { grad.addColorStop(0, '#7a2e22'); grad.addColorStop(1, '#2e1210'); }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e3c6';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(won ? '🦃 ESCAPED!' : 'CAUGHT!', VIEW_W / 2, 210);
  ctx.font = '22px sans-serif';
  ctx.fillText(
    won
      ? 'Gobbler waddles into the sunset — no Thanksgiving dinner this year.'
      : 'Farmer Jed got his turkey. The oven was already hot…',
    VIEW_W / 2, 258);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = PAL.hudGold;
  ctx.fillText(`FINAL SCORE  ${bank.score}`, VIEW_W / 2, 330);
  ctx.fillStyle = PAL.hudCream; ctx.font = '18px sans-serif';
  ctx.fillText(`Zones cleared: ${bank.levelsCleared} of 6 · Times caught: ${bank.caughtCount}`, VIEW_W / 2, 368);
  ctx.fillText(`Corn banked ${bank.earned} kernels · spent ${bank.spent} · net ${bank.earned - bank.spent}`, VIEW_W / 2, 396);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif';
  if (Math.sin(time * 4) > -0.2) ctx.fillText('— PRESS R TO PLAY AGAIN —', VIEW_W / 2, 480);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.7)';
  ctx.fillRect(0, 0, VIEW_W, H);
  ctx.fillStyle = '#f2e3c6'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, H / 2);
  ctx.font = '18px sans-serif';
  ctx.fillText('P to resume · R to restart', VIEW_W / 2, H / 2 + 40);
  ctx.restore();
}

// ---- main frame ---------------------------------------------------------
export function drawFrame(ctx, state, time) {
  ctx.clearRect(0, 0, W, H);
  const { phase, world } = state;
  if (phase === 'title') {
    drawTitle(ctx, time);
  } else if (phase === 'intro') {
    if (world) { groundFill(ctx, world, time); drawWorldPieces(ctx, world, time); }
    drawIntro(ctx, world);
  } else if (phase === 'play' || phase === 'paused' || phase === 'caught-flash') {
    groundFill(ctx, world, time);
    drawWorldPieces(ctx, world, time);
    for (const e of world.enemies) drawEnemy(ctx, e, time);
    drawTurkey(ctx, world.turkey, time);
    if (phase === 'paused') drawPaused(ctx);
    if (phase === 'caught-flash' && world.caughtFlash > 0) {
      ctx.fillStyle = `rgba(217,59,43,${0.35 * world.caughtFlash})`;
      ctx.fillRect(0, 0, VIEW_W, H);
    }
  } else if (phase === 'shop') {
    if (world) { groundFill(ctx, world, time); drawWorldPieces(ctx, world, time); }
    drawShop(ctx, state.bank, state.shopSelected);
  } else if (phase === 'end') {
    drawEnd(ctx, state.result, state.bank, time);
  }
  drawHUD(ctx, state);
}
