// Mirror Harbor — pointer and keyboard input.
// Clicks land on either picture panel (both mark the same difference), on
// the HUD buttons, or on an overlay button. Keyboard players move a gold
// crosshair with the arrow keys and mark with Enter/Space; H/P/R mirror the
// HUD buttons. Coordinates are converted from CSS pixels to the canvas's
// fixed 1280x800 space here, so the rest of the game never thinks about
// window size.

import { W, H, PANEL_W, PANEL_H, PANEL_Y, PANEL_LX, PANEL_RX, clamp } from './config.js';
import { BUTTONS, overlayButton } from './render.js';
import { PHASE } from './state.js';
import { sfx, unlockAudio } from './audio.js';

export function attachInput(canvas, game, nowFn) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * W,
      y: ((ev.clientY - rect.top) / rect.height) * H,
    };
  }
  const hit = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  function pressButton(id) {
    unlockAudio();
    if (id === 'hint') { if (game.useHint(nowFn())) sfx.hint(); }
    else if (id === 'pause' || id === 'resume') { game.togglePause(); sfx.click(); }
    else if (id === 'restart') { game.retryScene(); sfx.click(); }
    else if (id === 'next') { game.nextScene(); sfx.click(); }
    else if (id === 'retry') { game.retryScene(); sfx.click(); }
    else if (id === 'again') { game.resetAll(); sfx.click(); }
  }

  canvas.addEventListener('pointerdown', (ev) => {
    unlockAudio();
    const p = toGame(ev);
    const overlay = overlayButton(game);
    if (overlay && hit(p, overlay)) { pressButton(overlay.id); return; }
    if (game.phase === PHASE.PLAYING || game.phase === PHASE.PAUSED) {
      for (const b of BUTTONS) if (hit(p, b)) { pressButton(b.id); return; }
    }
    if (game.phase !== PHASE.PLAYING) return;
    // Which panel, if any?
    const panels = [
      { variant: 0, x: PANEL_LX },
      { variant: 1, x: PANEL_RX },
    ];
    for (const panel of panels) {
      if (p.x >= panel.x && p.x <= panel.x + PANEL_W &&
          p.y >= PANEL_Y && p.y <= PANEL_Y + PANEL_H) {
        const result = game.markAt(p.x - panel.x, p.y - PANEL_Y, panel.variant, nowFn());
        if (result === 'found') {
          sfx.find(game.streak);
          if (game.phase === PHASE.CLEARED || game.phase === PHASE.FINISHED) sfx.win();
        } else if (result === 'wrong') {
          sfx.wrong();
          if (game.phase === PHASE.TIMEOUT) sfx.lose();
        }
        return;
      }
    }
  });

  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    const ch = game.crosshair;
    const step = ev.shiftKey ? 42 : 14;
    if (key.startsWith('arrow')) {
      ev.preventDefault();
      unlockAudio();
      ch.visible = true;
      if (key === 'arrowleft') {
        if (ch.panel === 1 && ch.x - step < 0) { ch.panel = 0; ch.x = PANEL_W - 8; }
        else ch.x = clamp(ch.x - step, 4, PANEL_W - 4);
      } else if (key === 'arrowright') {
        if (ch.panel === 0 && ch.x + step > PANEL_W) { ch.panel = 1; ch.x = 8; }
        else ch.x = clamp(ch.x + step, 4, PANEL_W - 4);
      } else if (key === 'arrowup') ch.y = clamp(ch.y - step, 4, PANEL_H - 4);
      else if (key === 'arrowdown') ch.y = clamp(ch.y + step, 4, PANEL_H - 4);
    } else if (key === 'enter' || key === ' ') {
      ev.preventDefault();
      unlockAudio();
      const overlay = overlayButton(game);
      if (overlay) { pressButton(overlay.id); return; }
      if (game.phase === PHASE.PLAYING) {
        ch.visible = true;
        const result = game.markAt(ch.x, ch.y, ch.panel, nowFn());
        if (result === 'found') sfx.find(game.streak);
        else if (result === 'wrong') sfx.wrong();
      }
    } else if (key === 'h') pressButton('hint');
    else if (key === 'p' || key === 'escape') pressButton('pause');
    else if (key === 'r') pressButton('restart');
  });
}
