// Mirror Harbor — all drawing: backdrop, HUD chips and buttons, the two
// picture panels with their markers, effects, footer and overlays.
// Scene paintings themselves live in scenes.js; this file frames them.

import {
  W, H, HUD_H, MSG_Y, PANEL_W, PANEL_H, PANEL_Y, PANEL_LX, PANEL_RX,
  PANEL_R, FOOTER_Y, PALETTE as P, clamp,
} from './config.js';
import { PHASE, formatTime } from './state.js';
import { SCENES } from './scenes.js';

// Clickable HUD buttons (input.js hit-tests these same rects).
export const BUTTONS = [
  { id: 'hint',    label: 'Hint',    x: 966,  y: 16, w: 92, h: 60 },
  { id: 'pause',   label: 'Pause',   x: 1064, y: 16, w: 92, h: 60 },
  { id: 'restart', label: 'Restart', x: 1162, y: 16, w: 92, h: 60 },
];

// The one big button on whichever overlay is showing, or null.
export function overlayButton(game) {
  const base = { x: W / 2 - 130, y: 548, w: 260, h: 58 };
  if (game.phase === PHASE.CLEARED) return { ...base, id: 'next', label: 'Next Scene  →' };
  if (game.phase === PHASE.TIMEOUT) return { ...base, id: 'retry', label: 'Retry Scene' };
  if (game.phase === PHASE.FINISHED) return { ...base, id: 'again', label: 'Play Again' };
  if (game.phase === PHASE.PAUSED) return { ...base, id: 'resume', label: 'Resume' };
  return null;
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function text(c, str, x, y, font, col, align = 'left') {
  c.font = font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

export function render(c, game, now) {
  drawBackdrop(c);
  drawHud(c, game, now);
  drawMessage(c, game);
  drawPanel(c, game, 0, PANEL_LX, 'ORIGINAL', now);
  drawPanel(c, game, 1, PANEL_RX, 'MIRROR', now);
  drawFooter(c, game);
  if (game.phase !== PHASE.PLAYING) drawOverlay(c, game, now);
}

function drawBackdrop(c) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, P.backdropTop); g.addColorStop(1, P.backdropBottom);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
}

function chip(c, x, w, label, value, valueCol, accent) {
  rr(c, x, 14, w, 64, 12);
  c.fillStyle = P.chipBg; c.fill();
  c.strokeStyle = accent || P.chipEdge; c.lineWidth = accent ? 2.4 : 1.6; c.stroke();
  text(c, label, x + w / 2, 30, 'bold 13px system-ui, sans-serif', P.dim, 'center');
  text(c, value, x + w / 2, 57, 'bold 30px system-ui, sans-serif', valueCol, 'center');
}

function drawHud(c, game, now) {
  c.fillStyle = P.hudBg; c.fillRect(0, 0, W, HUD_H);
  line(c, 0, HUD_H, W, HUD_H, P.chipEdge, 1.6);
  // title block
  text(c, 'MIRROR HARBOR', 24, 32, 'bold 24px Georgia, serif', P.gold);
  text(c, `${game.scene.name} · ${game.sceneIndex + 1} of 3`, 25, 64,
       '600 15.5px system-ui, sans-serif', P.dim);
  // stat chips — REMAINING is the biggest, brightest number on screen
  chip(c, 258, 108, 'FOUND', `${game.foundCount}/${game.total}`, P.mint);
  chip(c, 372, 136, 'REMAINING', String(game.remaining), P.gold, P.gold);
  chip(c, 514, 112, 'SCORE', String(game.score), P.ink);
  // time chip with its own draining bar
  const low = game.timeLeft <= 30 && game.phase === PHASE.PLAYING;
  const blink = low && Math.sin(now * 6) > 0;
  chip(c, 632, 126, 'TIME', formatTime(game.timeLeft), low ? P.coral : P.sky, low ? P.coral : null);
  const frac = clamp(game.timeLeft / game.sceneTime, 0, 1);
  rr(c, 644, 70, 102, 6, 3); c.fillStyle = 'rgba(255,255,255,0.14)'; c.fill();
  if (frac > 0) {
    rr(c, 644, 70, Math.max(6, 102 * frac), 6, 3);
    c.fillStyle = low ? (blink ? '#ff2e2e' : P.coral) : P.sky; c.fill();
  }
  chip(c, 764, 96, 'STREAK', game.streak > 1 ? `x${game.streak}` : '—', P.violet);
  chip(c, 866, 88, 'HINTS', String(game.hintsLeft), game.hintsLeft > 0 ? P.gold : P.coral);
  // buttons
  for (const b of BUTTONS) {
    const label = b.id === 'pause' && game.phase === PHASE.PAUSED ? 'Resume' : b.label;
    const disabled = b.id === 'hint' && (game.hintsLeft <= 0 || game.phase !== PHASE.PLAYING);
    rr(c, b.x, b.y, b.w, b.h, 12);
    c.fillStyle = disabled ? '#141b33' : '#26335e'; c.fill();
    c.strokeStyle = disabled ? '#2a3557' : '#54679e'; c.lineWidth = 1.8; c.stroke();
    text(c, label, b.x + b.w / 2, b.y + b.h / 2 + 1,
         'bold 19px system-ui, sans-serif', disabled ? '#5a6a92' : P.ink, 'center');
  }
}

function line(c, x0, y0, x1, y1, col, w) {
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
  c.strokeStyle = col; c.lineWidth = w; c.stroke();
}

function drawMessage(c, game) {
  const col = game.messageKind === 'good' ? P.mint
            : game.messageKind === 'bad' ? P.coral : P.dim;
  text(c, game.message, W / 2, MSG_Y + 16, '600 19px system-ui, sans-serif', col, 'center');
}

function drawPanel(c, game, variant, px, label, now) {
  // frame + shadow
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 26; c.shadowOffsetY = 10;
  rr(c, px - 3, PANEL_Y - 3, PANEL_W + 6, PANEL_H + 6, PANEL_R + 3);
  c.fillStyle = '#0b1020'; c.fill();
  c.restore();
  // painting, clipped to the rounded panel
  c.save();
  rr(c, px, PANEL_Y, PANEL_W, PANEL_H, PANEL_R); c.clip();
  c.translate(px, PANEL_Y);
  game.scene.paint(c, variant, now);
  drawHintRing(c, game, now);
  drawMarkers(c, game, now);
  drawEffects(c, game, variant, now);
  if (game.crosshair.visible && game.crosshair.panel === variant) drawCrosshair(c, game);
  c.restore();
  // frame stroke + label pill
  rr(c, px, PANEL_Y, PANEL_W, PANEL_H, PANEL_R);
  c.strokeStyle = 'rgba(190,205,245,0.55)'; c.lineWidth = 2.2; c.stroke();
  const labelW = label === 'ORIGINAL' ? 118 : 92;
  rr(c, px + 14, PANEL_Y + 12, labelW, 32, 16);
  c.fillStyle = 'rgba(8,12,26,0.72)'; c.fill();
  c.strokeStyle = variant === 0 ? P.mint : P.gold; c.lineWidth = 1.8; c.stroke();
  text(c, label, px + 14 + labelW / 2, PANEL_Y + 29,
       'bold 16px system-ui, sans-serif', variant === 0 ? P.mint : P.gold, 'center');
}

function drawMarkers(c, game, now) {
  for (const d of game.scene.diffs) {
    const info = game.found.get(d.id);
    if (!info) continue;
    const age = now - info.at;
    const pop = age < 0.35 ? 1 + Math.sin((age / 0.35) * Math.PI) * 0.45 : 1;
    const r = Math.max(27, d.r) * pop;
    c.beginPath(); c.arc(d.x, d.y, r, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(8,20,16,0.85)'; c.lineWidth = 7; c.stroke();
    c.beginPath(); c.arc(d.x, d.y, r, 0, Math.PI * 2);
    c.strokeStyle = P.mint; c.lineWidth = 4; c.stroke();
    // number badge at the ring's top-right
    const bx = d.x + r * 0.72, by = d.y - r * 0.72;
    c.beginPath(); c.arc(bx, by, 14, 0, Math.PI * 2);
    c.fillStyle = P.mint; c.fill();
    c.strokeStyle = 'rgba(8,20,16,0.9)'; c.lineWidth = 2.4; c.stroke();
    text(c, String(info.order), bx, by + 1, 'bold 17px system-ui, sans-serif', '#06231a', 'center');
  }
}

function drawHintRing(c, game, now) {
  if (!game.hintId || now > game.hintUntil) return;
  const d = game.scene.diffs.find((x) => x.id === game.hintId);
  if (!d || game.found.has(d.id)) return;
  const r = 54 + Math.sin(now * 5) * 6;
  c.save();
  c.setLineDash([12, 9]);
  c.lineDashOffset = -now * 34;
  c.beginPath(); c.arc(d.x, d.y, r, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(8,16,30,0.8)'; c.lineWidth = 7; c.stroke();
  c.beginPath(); c.arc(d.x, d.y, r, 0, Math.PI * 2);
  c.strokeStyle = P.gold; c.lineWidth = 4; c.stroke();
  c.restore();
  for (let i = 0; i < 4; i++) { // quadrant ticks
    const a = i * Math.PI / 2 + Math.PI / 4;
    line(c, d.x + Math.cos(a) * (r - 4), d.y + Math.sin(a) * (r - 4),
            d.x + Math.cos(a) * (r + 12), d.y + Math.sin(a) * (r + 12), P.gold, 4);
  }
}

function drawEffects(c, game, variant, now) {
  for (const e of game.effects) {
    if (e.panel !== variant && e.kind !== 'burst') continue;
    const age = now - e.at, f = clamp(age / e.life, 0, 1);
    if (e.kind === 'wrong') {
      const s = 13 + f * 9;
      c.globalAlpha = 1 - f;
      line(c, e.x - s, e.y - s, e.x + s, e.y + s, P.coral, 5);
      line(c, e.x + s, e.y - s, e.x - s, e.y + s, P.coral, 5);
      c.beginPath(); c.arc(e.x, e.y, 10 + f * 34, 0, Math.PI * 2);
      c.strokeStyle = P.coral; c.lineWidth = 3; c.stroke();
      c.globalAlpha = 1;
    } else if (e.kind === 'pulse') {
      c.globalAlpha = 1 - f;
      c.beginPath(); c.arc(e.x, e.y, 30 + f * 22, 0, Math.PI * 2);
      c.strokeStyle = P.sky; c.lineWidth = 3.4; c.stroke();
      c.globalAlpha = 1;
    } else if (e.kind === 'burst' && e.panel === variant) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + (e.x % 7);
        const dist = 16 + f * 52;
        c.globalAlpha = 1 - f;
        c.beginPath();
        c.arc(e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist - f * 12, 3.4 - f * 1.6, 0, Math.PI * 2);
        c.fillStyle = i % 2 ? P.gold : P.mint; c.fill();
      }
      c.globalAlpha = 1;
    }
  }
}

function drawCrosshair(c, game) {
  const { x, y } = game.crosshair;
  c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2);
  c.strokeStyle = P.gold; c.lineWidth = 2.6; c.stroke();
  line(c, x - 26, y, x - 10, y, P.gold, 2.6); line(c, x + 10, y, x + 26, y, P.gold, 2.6);
  line(c, x, y - 26, x, y - 10, P.gold, 2.6); line(c, x, y + 10, x, y + 26, P.gold, 2.6);
  c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fillStyle = P.gold; c.fill();
}

function drawFooter(c, game) {
  line(c, 24, FOOTER_Y + 4, W - 24, FOOTER_Y + 4, 'rgba(90,110,170,0.4)', 1.4);
  text(c, 'Click either picture to mark a difference  ·  H hint  ·  P pause  ·  R restart  ·  arrows + Enter also mark',
       24, FOOTER_Y + 26, '600 16.5px system-ui, sans-serif', P.dim);
  // scene progress pips, right-aligned
  SCENES.forEach((s, i) => {
    const x = W - 24 - (SCENES.length - i) * 118 + 59;
    const state = i < game.sceneIndex ? 'done' : i === game.sceneIndex ? 'now' : 'todo';
    c.beginPath(); c.arc(x - 44, FOOTER_Y + 26, 8, 0, Math.PI * 2);
    c.fillStyle = state === 'done' ? P.mint : state === 'now' ? P.gold : '#33406b'; c.fill();
    text(c, s.name.split(' ')[0] === 'Harbor' ? 'Harbor' : s.name.split(' ').slice(-1)[0],
         x - 30, FOOTER_Y + 27, '600 15px system-ui, sans-serif',
         state === 'todo' ? '#5a6a92' : P.ink);
  });
  // found labels, numbered to match the rings
  const labels = game.foundLabels();
  const line1 = labels.length
    ? 'Found:  ' + labels.map((l) => `${l.order}. ${l.label}`).join('    ')
    : 'Nothing found yet — study both pictures, then click where they disagree.';
  let labelSize = 17;
  c.font = `600 ${labelSize}px system-ui, sans-serif`;
  while (c.measureText(line1).width > W - 48 && labelSize > 12) {
    labelSize -= 0.5;
    c.font = `600 ${labelSize}px system-ui, sans-serif`;
  }
  text(c, line1, 24, FOOTER_Y + 58, `600 ${labelSize}px system-ui, sans-serif`,
       labels.length ? P.mint : P.dim);
  text(c, 'Wrong clicks cost 25 pts and 5 seconds. Hints cost 50 pts. Finish fast for a time bonus.',
       24, FOOTER_Y + 84, '15px system-ui, sans-serif', '#7787b0');
}

function drawOverlay(c, game, now) {
  c.fillStyle = 'rgba(5,8,18,0.58)'; c.fillRect(0, 0, W, H);
  const card = { x: W / 2 - 300, y: 196, w: 600, h: 428 };
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 34; c.shadowOffsetY = 12;
  rr(c, card.x, card.y, card.w, card.h, 22);
  c.fillStyle = 'rgba(17,24,48,0.97)'; c.fill();
  c.restore();
  rr(c, card.x, card.y, card.w, card.h, 22);
  c.strokeStyle = P.gold; c.lineWidth = 2.4; c.stroke();

  const cx = W / 2;
  let title, sub;
  if (game.phase === PHASE.CLEARED) {
    title = `${game.scene.name} Cleared!`;
    sub = `All ${game.total} differences found with ${formatTime(game.timeLeft)} to spare`;
  } else if (game.phase === PHASE.TIMEOUT) {
    title = 'Time Up';
    sub = `${game.remaining} difference${game.remaining === 1 ? '' : 's'} stayed hidden in ${game.scene.name}`;
  } else if (game.phase === PHASE.FINISHED) {
    title = 'Every Mirror Solved!';
    sub = 'Harbor, market and observatory — nothing left hiding';
  } else {
    title = 'Paused';
    sub = 'The mirror waits. No time is passing.';
  }
  text(c, title, cx, card.y + 58, 'bold 40px Georgia, serif', P.gold, 'center');
  text(c, sub, cx, card.y + 98, '600 18px system-ui, sans-serif', P.dim, 'center');

  if (game.phase === PHASE.CLEARED || game.phase === PHASE.FINISHED) {
    const stars = game.stars();
    for (let i = 0; i < 3; i++) {
      const sx = cx - 64 + i * 64, sy = card.y + 152;
      drawStar(c, sx, sy, 27, i < stars ? P.gold : '#33406b');
    }
  }

  const rows = [];
  if (game.phase === PHASE.FINISHED) {
    rows.push(['Final score', String(game.score)]);
    rows.push(['Grade', game.grade()]);
    rows.push(['Accuracy', `${game.accuracy}%  (${game.totalFinds}/${game.totalClicks} marks)`]);
    rows.push(['Total time', formatTime(game.totalTimeUsed)]);
    rows.push(['Best streak', `x${Math.max(game.bestStreak, game.streak)}`]);
  } else if (game.phase !== PHASE.PAUSED) {
    rows.push(['Differences', `${game.foundCount} / ${game.total}`]);
    rows.push(['Time bonus', `+${game.lastBonus}`]);
    rows.push(['Accuracy', `${game.accuracy}%`]);
    rows.push(['Score so far', String(game.score)]);
  }
  rows.forEach(([k, v], i) => {
    const y = card.y + 208 + i * 40;
    text(c, k, cx - 190, y, '600 19px system-ui, sans-serif', P.dim);
    text(c, v, cx + 190, y, 'bold 21px system-ui, sans-serif', P.ink, 'right');
  });

  const btn = overlayButton(game);
  if (btn) {
    rr(c, btn.x, btn.y, btn.w, btn.h, 14);
    c.fillStyle = P.gold; c.fill();
    text(c, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1,
         'bold 23px system-ui, sans-serif', '#2a1e04', 'center');
  }
}

function drawStar(c, x, y, r, col) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
  }
  c.closePath(); c.fillStyle = col; c.fill();
}
