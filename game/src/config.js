// Gobbler's Great Escape — configuration: canvas, palette, tuning and the
// six-zone campaign. One file, one job: every number the game balances on.
//
// The campaign: Gobbler the turkey escapes Thanksgiving dinner across six
// named zones, each harder than the last. Barnyard -> Cornfield -> Forest
// -> Riverbank -> Farmhouse Kitchen -> Road to Freedom.

export const VIEW_W = 960; // playfield width (HUD panel sits to its right)
export const VIEW_H = 720;
export const HUD_W = 320; // side panel width
export const W = VIEW_W + HUD_W; // full canvas 1280x720
export const H = VIEW_H;

// Autumn palette — one coherent Thanksgiving look across every zone.
export const PAL = {
  barnyardDirt: '#c98f4e',
  barnyardGrass: '#a8a05a',
  cornGold: '#d9a441',
  cornDark: '#8a6d1f',
  forestFloor: '#5d7a3a',
  forestDark: '#3e5a26',
  riverBank: '#b09a6a',
  riverWater: '#4a7fa5',
  kitchenFloor: '#b5763f',
  kitchenWall: '#8a4f2a',
  roadGray: '#7d7d78',
  roadGrass: '#6f8f43',
  hudWood: '#2e2118',
  hudWoodLight: '#4a3524',
  hudCream: '#f2e3c6',
  hudGold: '#e8b23a',
  alarmRed: '#d93b2b',
  staminaGreen: '#7ec850',
  coneYellow: 'rgba(232, 178, 58, 0.28)',
  coneRed: 'rgba(217, 59, 43, 0.35)',
};

// Turkey tuning.
export const TURKEY = {
  radius: 16,
  walkSpeed: 165, // px per second
  sprintSpeed: 255,
  crouchSpeed: 72,
  staminaMax: 100,
  staminaDrain: 32, // per second while sprinting
  staminaRegen: 16, // per second while not sprinting
  staminaFloor: 28, // must recover to this before sprinting again
  gobbleCooldown: 3.0,
  gobbleRadius: 220, // enemies inside come to investigate
  noiseWalk: 55, // radius (px) inside which a dog hears walking
  noiseSprint: 150,
  noiseCrouch: 0,
  hearts: 3,
};

// Enemy tuning, per type.
export const ENEMY = {
  farmer: {
    radius: 18, patrolSpeed: 62, chaseSpeed: 148, visionRange: 210,
    visionAngle: 1.15, // radians, half-angle
    loseSightSec: 2.0, searchSec: 4.0, catchRadius: 24, label: 'Farmer Jed',
  },
  dog: {
    radius: 13, patrolSpeed: 95, chaseSpeed: 205, visionRange: 150,
    visionAngle: 0.9, hearRadius: 170,
    loseSightSec: 1.4, searchSec: 3.0, catchRadius: 20, label: 'Biscuit the Dog',
  },
  hunter: {
    radius: 17, patrolSpeed: 48, chaseSpeed: 132, visionRange: 250,
    visionAngle: 0.85,
    loseSightSec: 2.5, searchSec: 5.0, catchRadius: 24, label: 'Hunter Silas',
  },
  cook: {
    radius: 18, patrolSpeed: 55, chaseSpeed: 140, visionRange: 190,
    visionAngle: 1.0,
    loseSightSec: 2.0, searchSec: 4.0, catchRadius: 24, label: 'Cook Marge',
  },
};

// Alarm: rises while any enemy is alerted, falls while the turkey is hidden.
export const ALARM = {
  risePerSec: 26, // while chased / spotted
  fallPerSec: 9, // while no enemy is alerted
  reinforceAt: 70, // alarm level that spawns one extra dog (once per zone)
  convergeAt: 100, // every enemy hunts the turkey's last known spot
};

// Corn kernels: score and currency at once.
export const ECONOMY = {
  cornScore: 10,
  berryScore: 25,
  heartPickupScore: 50,
  levelClearBonus: 150,
  timeBonusPerSec: 5, // under par time
  throwCost: 1, // kernels per thrown distraction kernel
  throwRadius: 150, // enemies inside come to investigate the landing spot
};

// Farm Stand shop (between zones): what a kernel buys.
export const SHOP = [
  { id: 'wings', name: 'Swift Wings', cost: 12, desc: '+18% move speed, forever', max: 2 },
  { id: 'feet', name: 'Quiet Feet', cost: 10, desc: 'Noise radius halved', max: 2 },
  { id: 'heart', name: 'Extra Heart', cost: 18, desc: '+1 heart (max 5)', max: 2 },
  { id: 'magnet', name: 'Corn Magnet', cost: 8, desc: 'Corn flies to you from farther', max: 1 },
  { id: 'jammer', name: 'Alarm Jammer', cost: 14, desc: 'Alarm rises 40% slower', max: 1 },
];

// The six zones. `seed` drives the deterministic layout generator;
// `enemies` lists patrols (type + waypoints as fractions of the playfield);
// `traps` are oven / knife hazard rects (kitchen only).
export const LEVELS = [
  {
    id: 'barnyard', name: '1 · The Barnyard', seed: 101,
    subtitle: 'Thanksgiving morning. Farmer Jed is sharpening the knife.',
    ground: 'barnyard', parSec: 45,
    corn: 14, berries: 0, hearts: 0,
    bushes: 3, obstacles: 4,
    enemies: [
      { type: 'farmer', way: [[0.2, 0.25], [0.7, 0.2], [0.75, 0.7], [0.25, 0.75]] },
    ],
    exit: { x: 0.88, y: 0.08, w: 70, h: 46, label: 'GATE TO THE CORNFIELD' },
    start: { x: 0.1, y: 0.85 },
    tip: 'Stay out of the yellow cone. Corn hides you — crouch (C) inside it.',
  },
  {
    id: 'cornfield', name: '2 · The Cornfield', seed: 202,
    subtitle: 'Tall gold stalks. Biscuit the dog can smell you, though.',
    ground: 'cornfield', parSec: 55,
    corn: 18, berries: 2, hearts: 0,
    bushes: 8, obstacles: 3,
    enemies: [
      { type: 'farmer', way: [[0.15, 0.3], [0.5, 0.15], [0.85, 0.35], [0.5, 0.5]] },
      { type: 'dog', way: [[0.8, 0.8], [0.4, 0.85], [0.2, 0.55], [0.6, 0.6]] },
    ],
    exit: { x: 0.08, y: 0.08, w: 70, h: 46, label: 'GATE TO THE FOREST' },
    start: { x: 0.9, y: 0.9 },
    tip: 'Sprinting is loud — Biscuit hears it from far away. Walk near dogs.',
  },
  {
    id: 'forest', name: '3 · The Forest', seed: 303,
    subtitle: 'Two dogs, one hunter, and a lot of shadows to vanish into.',
    ground: 'forest', parSec: 65,
    corn: 16, berries: 5, hearts: 1,
    bushes: 9, obstacles: 6,
    enemies: [
      { type: 'dog', way: [[0.2, 0.2], [0.6, 0.3], [0.8, 0.15], [0.45, 0.45]] },
      { type: 'dog', way: [[0.75, 0.85], [0.35, 0.7], [0.15, 0.9], [0.55, 0.55]] },
      { type: 'hunter', way: [[0.5, 0.2], [0.5, 0.8], [0.85, 0.5], [0.15, 0.5]] },
    ],
    exit: { x: 0.9, y: 0.5, w: 46, h: 70, label: 'TO THE RIVER' },
    start: { x: 0.08, y: 0.5 },
    tip: 'Gobble (Space) to lure a dog away — then slip past behind it.',
  },
  {
    id: 'riverbank', name: '4 · The Riverbank', seed: 404,
    subtitle: 'One narrow bridge. Hunter Silas watches it with his lantern.',
    ground: 'river', parSec: 60,
    corn: 15, berries: 3, hearts: 0,
    bushes: 5, obstacles: 4,
    enemies: [
      { type: 'hunter', way: [[0.42, 0.3], [0.58, 0.3], [0.58, 0.7], [0.42, 0.7]] },
      { type: 'dog', way: [[0.2, 0.8], [0.8, 0.8], [0.8, 0.2], [0.2, 0.2]] },
      { type: 'farmer', way: [[0.1, 0.5], [0.35, 0.5], [0.35, 0.85], [0.1, 0.85]] },
    ],
    exit: { x: 0.9, y: 0.08, w: 70, h: 46, label: 'TO THE FARMHOUSE' },
    start: { x: 0.08, y: 0.9 },
    tip: 'Toss a kernel (click) across the bridge to pull the hunter away.',
  },
  {
    id: 'kitchen', name: '5 · The Farmhouse Kitchen', seed: 505,
    subtitle: 'The oven is hot. The carving knife is out. Cook Marge is watching.',
    ground: 'kitchen', parSec: 75,
    corn: 18, berries: 2, hearts: 1,
    bushes: 0, obstacles: 7,
    enemies: [
      { type: 'cook', way: [[0.25, 0.3], [0.7, 0.3], [0.7, 0.7], [0.25, 0.7]] },
      { type: 'farmer', way: [[0.5, 0.12], [0.85, 0.5], [0.5, 0.88], [0.15, 0.5]] },
      { type: 'dog', way: [[0.85, 0.15], [0.85, 0.85], [0.15, 0.85], [0.15, 0.15]] },
    ],
    traps: [
      { kind: 'oven', x: 0.42, y: 0.02, w: 150, h: 60, label: 'OVEN' },
      { kind: 'knife', x: 0.62, y: 0.55, w: 90, h: 26, label: 'CARVING KNIFE' },
      { kind: 'knife', x: 0.18, y: 0.62, w: 90, h: 26, label: 'CARVING KNIFE' },
    ],
    exit: { x: 0.88, y: 0.88, w: 70, h: 46, label: 'OUT THE BACK DOOR' },
    start: { x: 0.08, y: 0.08 },
    tip: 'Ovens burn and knives cut: both cost a heart. The back door is freedom.',
  },
  {
    id: 'road', name: '6 · The Road to Freedom', seed: 606,
    subtitle: 'The last sprint. Everyone is coming. Do not stop running.',
    ground: 'road', parSec: 50,
    corn: 20, berries: 4, hearts: 1,
    bushes: 4, obstacles: 3,
    enemies: [
      { type: 'farmer', way: [[0.3, 0.2], [0.7, 0.2], [0.7, 0.8], [0.3, 0.8]] },
      { type: 'dog', way: [[0.2, 0.5], [0.8, 0.5]] },
      { type: 'dog', way: [[0.5, 0.15], [0.5, 0.85]] },
      { type: 'hunter', way: [[0.85, 0.3], [0.85, 0.7], [0.6, 0.5]] },
    ],
    exit: { x: 0.9, y: 0.5, w: 46, h: 70, label: 'FREEDOM' },
    start: { x: 0.06, y: 0.5 },
    tip: 'Run. Sprint when the cone turns red — stamina is worth more than corn now.',
  },
];

export const GAME_TITLE = "GOBBLER'S GREAT ESCAPE";
export const GAME_SUBTITLE = 'A turkey, a farm, and one Thanksgiving to survive.';
