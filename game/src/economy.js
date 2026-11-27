// Economy: the kernel bank, the score, and the Farm Stand shop between
// zones. Kernels are currency; score is glory. The shop sells permanent
// upgrades; the receipt shows net payout (gross minus what you spent).

import { ECONOMY, SHOP } from './config.js';

export function newBank() {
  return {
    kernels: 0, // spendable currency
    score: 0, // total points
    spent: 0, // kernels spent in the shop
    earned: 0, // kernels ever picked up
    upgrades: { wings: 0, feet: 0, heart: 0, magnet: 0, jammer: 0 },
    levelsCleared: 0,
    caughtCount: 0,
    bestCombo: 0,
  };
}

export function bankLevelClear(bank, world) {
  const timeBonus = Math.max(0, Math.round((world.def.parSec - world.time) * ECONOMY.timeBonusPerSec));
  const bonus = ECONOMY.levelClearBonus + timeBonus;
  bank.score += world.score + bonus;
  bank.kernels += world.kernels;
  bank.earned += world.kernels;
  bank.levelsCleared += 1;
  return { timeBonus, bonus };
}

export function shopItems(bank) {
  return SHOP.map((item) => ({
    ...item,
    owned: bank.upgrades[item.id] || 0,
    affordable: bank.kernels >= item.cost && (bank.upgrades[item.id] || 0) < item.max,
    soldOut: (bank.upgrades[item.id] || 0) >= item.max,
  }));
}

export function buyItem(bank, id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item) return { ok: false, why: 'no such item' };
  const owned = bank.upgrades[id] || 0;
  if (owned >= item.max) return { ok: false, why: 'sold out' };
  if (bank.kernels < item.cost) return { ok: false, why: 'not enough kernels' };
  bank.kernels -= item.cost;
  bank.spent += item.cost;
  bank.upgrades[id] = owned + 1;
  return { ok: true, item };
}

// Net payout line for the end screen: what the run actually banked.
export function netLine(bank) {
  return `Corn banked ${bank.earned} kernels · spent ${bank.spent} · net ${bank.earned - bank.spent}`;
}
