// Mirror Harbor — deterministic screenshot poses (?shot=...).
// Each pose freezes the animation clock and pre-finds some differences so a
// headless render shows real mid-game state: both panels, numbered rings on
// the finds, several differences still hiding, and the REMAINING counter.

import { PHASE } from './state.js';

export const SHOT_TIME = 4.25; // frozen animation clock for every pose

const POSES = {
  // Scene 1 mid-hunt: 3 found, 4 still hiding.
  harbor(game, now) {
    game.startScene(0);
    poseFinds(game, ['gull', 'stripe', 'window'], now);
    game.score = 345; game.streak = 3; game.bestStreak = 3;
    game.timeLeft = 104; game.hintsLeft = 3;
    game.message = 'Found: the lit window!  +130  (streak x3)  ·  4 to go';
    game.messageKind = 'good';
  },
  // Scene 2 with a hint ring pulsing around an unfound difference.
  market(game, now) {
    game.startScene(1);
    poseFinds(game, ['sign', 'awning', 'orange', 'scarf'], now);
    game.score = 1180; game.streak = 2; game.bestStreak = 4;
    game.timeLeft = 72; game.hintsLeft = 2;
    game.hintId = 'lantern'; game.hintUntil = now + 99; // held open for the shot
    game.message = 'Hint (−50 pts): look inside the dashed ring.';
    game.messageKind = 'info';
  },
  // Scene 3 under time pressure: red time bar, 5 found, 4 to go.
  observatory(game, now) {
    game.startScene(2);
    poseFinds(game, ['moon', 'bauble', 'scarf', 'sled', 'window'], now);
    game.score = 2215; game.streak = 5; game.bestStreak = 5;
    game.timeLeft = 24; game.hintsLeft = 1;
    game.message = 'Found: the observatory window!  +160  (streak x5)  ·  4 to go';
    game.messageKind = 'good';
  },
  // Scene 2 cleared: every ring on show behind the results card.
  complete(game, now) {
    game.startScene(1);
    poseFinds(game, game.scene.diffs.map((d) => d.id), now);
    game.score = 1965; game.streak = 8; game.bestStreak = 8;
    game.timeLeft = 63; game.hintsLeft = 2;
    game.sceneClicks = 9; game.sceneFinds = 8;
    game.lastBonus = 315;
    game.phase = PHASE.CLEARED;
    game.message = 'Night Market cleared!';
    game.messageKind = 'good';
  },
};

function poseFinds(game, ids, now) {
  ids.forEach((id, i) => game.found.set(id, { order: i + 1, at: now - 2 }));
  game.totalFinds += ids.length;
  game.totalClicks += ids.length;
  game.sceneFinds += ids.length;
  game.sceneClicks += ids.length;
}

// Returns true when a ?shot= pose was applied (caller then freezes the clock).
export function applyShot(game, search, now) {
  const name = new URLSearchParams(search).get('shot');
  if (!name || !POSES[name]) return false;
  POSES[name](game, now);
  game.frozen = true;
  return true;
}
