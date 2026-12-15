// Mirror Harbor — game state and rules: scoring, timer, streaks, hints,
// level flow and the final ledger. Pure logic, no drawing and no DOM, so it
// can be imported and playtested headlessly under Node.

import { SCENES } from './scenes.js';
import { TUNING } from './config.js';

export const PHASE = {
  PLAYING: 'playing',
  PAUSED: 'paused',
  CLEARED: 'cleared',   // scene complete overlay
  TIMEOUT: 'timeout',
  FINISHED: 'finished', // final ledger after scene 3
};

export class Game {
  constructor() { this.resetAll(); }

  resetAll() {
    this.score = 0;
    this.totalClicks = 0;
    this.totalFinds = 0;
    this.totalTimeUsed = 0;
    this.sceneIndex = 0;
    this.frozen = false;      // screenshot mode: clock and timer held still
    this.startScene(0);
  }

  get scene() { return SCENES[this.sceneIndex]; }
  get total() { return this.scene.diffs.length; }
  get foundCount() { return this.found.size; }
  get remaining() { return this.total - this.foundCount; }
  get accuracy() {
    return this.totalClicks === 0 ? 100 : Math.round((this.totalFinds / this.totalClicks) * 100);
  }

  startScene(index) {
    this.sceneIndex = index;
    this.phase = PHASE.PLAYING;
    this.found = new Map();       // diff id -> { order, at } for numbered rings
    this.timeLeft = this.scene.time;
    this.sceneTime = this.scene.time;
    this.hintsLeft = TUNING.hintsPerScene;
    this.hintId = null;
    this.hintUntil = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.sceneClicks = 0;
    this.sceneFinds = 0;
    this.lastBonus = 0;
    this.message = 'Find every difference between ORIGINAL and MIRROR.';
    this.messageKind = 'info';
    this.effects = [];            // transient ripples / particles for render
    this.crosshair = { x: 300, y: 280, panel: 0, visible: false };
  }

  // Advance timers. `now` is seconds on the shared animation clock.
  tick(dt, now) {
    this.effects = this.effects.filter((e) => now - e.at < e.life);
    if (this.phase !== PHASE.PLAYING || this.frozen) return;
    this.timeLeft -= dt;
    this.totalTimeUsed += dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.phase = PHASE.TIMEOUT;
      this.message = 'Time up — the mirror keeps its secrets.';
      this.messageKind = 'bad';
    }
  }

  // A mark attempt at panel-local (x, y) on panel 0 (ORIGINAL) or 1 (MIRROR).
  // Returns 'found' | 'again' | 'wrong' | 'ignored'.
  markAt(x, y, panel, now) {
    if (this.phase !== PHASE.PLAYING) return 'ignored';
    let nearest = null, nearestDist = Infinity;
    for (const d of this.scene.diffs) {
      const dist = Math.hypot(x - d.x, y - d.y);
      if (dist < nearestDist) { nearestDist = dist; nearest = d; }
    }
    if (nearest && nearestDist <= nearest.r + TUNING.clickSlack) {
      if (this.found.has(nearest.id)) {
        this.effects.push({ kind: 'pulse', x: nearest.x, y: nearest.y, panel, at: now, life: 0.6 });
        this.message = `Already found: ${nearest.label}.`;
        this.messageKind = 'info';
        return 'again';
      }
      const order = this.found.size + 1;
      this.found.set(nearest.id, { order, at: now });
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const gained = TUNING.pointsPerFind + (this.streak - 1) * TUNING.streakBonusPerStep;
      this.score += gained;
      this.totalClicks += 1; this.totalFinds += 1;
      this.sceneClicks += 1; this.sceneFinds += 1;
      if (this.hintId === nearest.id) this.hintId = null;
      this.effects.push({ kind: 'burst', x: nearest.x, y: nearest.y, panel: 0, at: now, life: 0.9 });
      this.effects.push({ kind: 'burst', x: nearest.x, y: nearest.y, panel: 1, at: now, life: 0.9 });
      this.message = `Found: ${nearest.label}!  +${gained}` +
        (this.streak > 1 ? `  (streak x${this.streak})` : '') +
        (this.remaining > 0 ? `  ·  ${this.remaining} to go` : '');
      this.messageKind = 'good';
      if (this.remaining === 0) this.clearScene();
      return 'found';
    }
    // wrong mark
    this.streak = 0;
    this.score = Math.max(0, this.score - TUNING.wrongPoints);
    this.timeLeft = Math.max(0, this.timeLeft - TUNING.wrongSeconds);
    this.totalClicks += 1; this.sceneClicks += 1;
    this.effects.push({ kind: 'wrong', x, y, panel, at: now, life: 0.8 });
    this.message = `Not there — −${TUNING.wrongPoints} pts, −${TUNING.wrongSeconds}s.`;
    this.messageKind = 'bad';
    if (this.timeLeft <= 0) { this.phase = PHASE.TIMEOUT; }
    return 'wrong';
  }

  clearScene() {
    this.lastBonus = Math.round(this.timeLeft) * TUNING.timeBonusPerSecond;
    this.score += this.lastBonus;
    this.phase = this.sceneIndex >= SCENES.length - 1 ? PHASE.FINISHED : PHASE.CLEARED;
    this.message = this.phase === PHASE.FINISHED
      ? 'Every mirror solved. The harbor is yours.'
      : `${this.scene.name} cleared!`;
    this.messageKind = 'good';
  }

  // Stars for the just-cleared scene: speed + accuracy.
  stars() {
    const acc = this.sceneClicks === 0 ? 1 : this.sceneFinds / this.sceneClicks;
    const timeFrac = this.sceneTime === 0 ? 0 : this.timeLeft / this.sceneTime;
    if (acc >= 0.85 && timeFrac >= 0.3) return 3;
    if (acc >= 0.6) return 2;
    return 1;
  }

  grade() {
    if (this.score >= 3200) return 'S';
    if (this.score >= 2600) return 'A';
    if (this.score >= 2000) return 'B';
    return 'C';
  }

  useHint(now) {
    if (this.phase !== PHASE.PLAYING) return null;
    if (this.hintsLeft <= 0) {
      this.message = 'No hints left in this scene.';
      this.messageKind = 'bad';
      return null;
    }
    const unfound = this.scene.diffs.filter((d) => !this.found.has(d.id));
    if (unfound.length === 0) return null;
    // Hint the unfound difference nearest the centre of the picture first —
    // deterministic, and it teaches the player where to look next.
    unfound.sort((a, b) =>
      Math.hypot(a.x - 300, a.y - 280) - Math.hypot(b.x - 300, b.y - 280));
    const target = unfound[0];
    this.hintsLeft -= 1;
    this.score = Math.max(0, this.score - TUNING.hintCost);
    this.hintId = target.id;
    this.hintUntil = now + TUNING.hintSeconds;
    this.message = `Hint (−${TUNING.hintCost} pts): look inside the dashed ring.`;
    this.messageKind = 'info';
    return target;
  }

  togglePause() {
    if (this.phase === PHASE.PLAYING) this.phase = PHASE.PAUSED;
    else if (this.phase === PHASE.PAUSED) this.phase = PHASE.PLAYING;
    return this.phase;
  }

  nextScene() {
    if (this.sceneIndex < SCENES.length - 1) this.startScene(this.sceneIndex + 1);
  }

  retryScene() { this.startScene(this.sceneIndex); }

  // Found labels in the order they were found, for the footer list.
  foundLabels() {
    return [...this.found.entries()]
      .sort((a, b) => a[1].order - b[1].order)
      .map(([id, info]) => ({
        order: info.order,
        label: this.scene.diffs.find((d) => d.id === id).label,
      }));
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
