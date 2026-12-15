// Mirror Harbor — boot and main loop.
// Wires the canvas, the game state, input and the renderer together, keeps
// the canvas crisp at any window size, and runs the shared animation clock
// that both picture panels read (so their motion can never disagree).

import { W, H } from './config.js';
import { Game, PHASE } from './state.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { applyShot, SHOT_TIME } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = new Game();

// Screenshot poses freeze the clock; normal play starts at t=0.
let clock = 0;
const isShot = applyShot(game, window.location.search, SHOT_TIME);
if (isShot) clock = SHOT_TIME;

attachInput(canvas, game, () => clock);

// Fit the 1280x800 stage into the window, keeping the 8:5 ratio, and render
// at devicePixelRatio so lines stay crisp on retina displays.
function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let lastWholeSecond = Math.ceil(game.timeLeft);
function frame(nowMs) {
  const dt = Math.min((nowMs - last) / 1000, 0.1);
  last = nowMs;
  if (!game.frozen) {
    clock += dt;
    game.tick(dt, clock);
    // soft ticking in the last ten seconds
    const whole = Math.ceil(game.timeLeft);
    if (game.phase === PHASE.PLAYING && whole !== lastWholeSecond && whole <= 10 && whole > 0) sfx.tick();
    lastWholeSecond = whole;
  }
  render(ctx, game, clock);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
