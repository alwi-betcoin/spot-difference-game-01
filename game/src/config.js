// Mirror Harbor — shared constants: canvas geometry, panel layout, palette and tuning.
// Every other module reads layout numbers from here so the HUD, the two picture
// panels and the click mapping can never drift apart.

export const W = 1280;
export const H = 800;

// Top band: title + stat chips + buttons. Message line sits just under it.
export const HUD_H = 92;
export const MSG_Y = 92;
export const MSG_H = 30;

// The two picture panels. Panel-local coordinates run 0..600 by 0..560 and are
// what scenes.js paints in and what difference definitions use.
export const PANEL_W = 600;
export const PANEL_H = 560;
export const PANEL_Y = 130;
export const PANEL_LX = 24;
export const PANEL_RX = 656; // 24 + 600 + 32 gap
export const PANEL_R = 14; // corner radius

// Footer strip under the panels: controls, scene pips, found labels.
export const FOOTER_Y = 700;

export const PALETTE = {
  backdropTop: '#131a2e',
  backdropBottom: '#070a16',
  hudBg: 'rgba(16,22,42,0.92)',
  chipBg: '#1d2748',
  chipEdge: '#3a4a7d',
  ink: '#f2f5ff',
  dim: '#a9b6d8',
  gold: '#ffc94d',
  mint: '#3fe0b0',
  coral: '#ff6b6b',
  sky: '#6ec6ff',
  violet: '#b78bff',
};

// Scoring / penalty tuning, kept in one place for the README to mirror.
export const TUNING = {
  pointsPerFind: 100,
  streakBonusPerStep: 15, // extra points per consecutive find in a streak
  wrongPoints: 25,
  wrongSeconds: 5,
  hintCost: 50,
  hintsPerScene: 3,
  hintSeconds: 2.5,
  clickSlack: 12, // extra px of forgiveness around a difference radius
  timeBonusPerSecond: 5,
};

// Deterministic seeded RNG (mulberry32). Decorative scatter (stars, cobbles,
// sparkles) uses a fixed seed per scene so the ORIGINAL and MIRROR panels are
// pixel-identical everywhere except at the planted differences.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
