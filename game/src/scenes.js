// Mirror Harbor — the three painted scenes and their planted differences.
//
// Each painter draws one 600x560 picture. It receives `variant` (0 = ORIGINAL
// panel, 1 = MIRROR panel) and branches on it at exactly the spots listed in
// that scene's `diffs` array — nowhere else. Decorative scatter comes from a
// fixed seed and animation from a shared clock `t`, so the two panels are
// identical at every instant except for the differences themselves. That is
// the whole fairness contract of the game, and it lives in this file.

import { rng } from './config.js';

/* ---------- small drawing helpers (panel-local coordinates) ---------- */

function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, col] of stops) g.addColorStop(at, col);
  return g;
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
function circ(c, x, y, r, fill) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function ell(c, x, y, rx, ry, fill, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function poly(c, pts, fill) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function line(c, x0, y0, x1, y1, col, w = 2) {
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke();
}
function glow(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
function sparkle(c, x, y, r, col) { // four-point star
  poly(c, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28],
           [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], col);
}
function bird(c, x, y, s, col) { // simple gull: two arcs
  c.beginPath();
  c.moveTo(x - s, y); c.quadraticCurveTo(x - s * 0.45, y - s * 0.75, x, y);
  c.quadraticCurveTo(x + s * 0.45, y - s * 0.75, x + s, y);
  c.strokeStyle = col; c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke();
}
function cloud(c, x, y, s, col) {
  ell(c, x, y, 46 * s, 15 * s, col);
  ell(c, x - 30 * s, y + 5 * s, 30 * s, 11 * s, col);
  ell(c, x + 32 * s, y + 5 * s, 32 * s, 12 * s, col);
  ell(c, x + 2 * s, y - 9 * s, 28 * s, 13 * s, col);
}
function pine(c, x, yBase, h, col, snowCol) {
  c.fillStyle = '#4a3423'; c.fillRect(x - 4, yBase - h * 0.12, 8, h * 0.12);
  for (let i = 0; i < 3; i++) {
    const wdt = h * (0.42 - i * 0.1), yb = yBase - h * 0.08 - i * h * 0.26, yt = yb - h * 0.42;
    poly(c, [[x - wdt / 2, yb], [x + wdt / 2, yb], [x, yt]], col);
    if (snowCol) poly(c, [[x - wdt * 0.2, yt + h * 0.13], [x + wdt * 0.2, yt + h * 0.13], [x, yt]], snowCol);
  }
}
function cat(c, x, y, body, scarf) { // sitting cat, y = ground line
  ell(c, x, y - 16, 17, 18, body);                    // body
  circ(c, x, y - 42, 13, body);                       // head
  poly(c, [[x - 12, y - 50], [x - 4, y - 50], [x - 10, y - 62]], body); // ears
  poly(c, [[x + 4, y - 50], [x + 12, y - 50], [x + 10, y - 62]], body);
  ell(c, x - 8, y - 2, 9, 4, body); ell(c, x + 9, y - 2, 9, 4, body);   // paws
  circ(c, x - 5, y - 44, 1.8, '#10131f'); circ(c, x + 5, y - 44, 1.8, '#10131f');
  if (scarf) { rr(c, x - 12, y - 33, 24, 7, 3); c.fillStyle = scarf; c.fill();
               rr(c, x + 5, y - 27, 7, 14, 3); c.fill(); }
}
function lantern(c, x, y, col, r = 13) {
  glow(c, x, y, r * 2.6, 'rgba(255,190,90,0.35)');
  ell(c, x, y, r * 0.82, r, col);
  c.strokeStyle = 'rgba(60,30,10,0.55)'; c.lineWidth = 1.4;
  for (const f of [-0.55, 0, 0.55]) {
    c.beginPath(); c.ellipse(x, y, Math.abs(f) * r * 0.82 + 1, r, 0, 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = '#5a3a1a';
  c.fillRect(x - r * 0.45, y - r - 4, r * 0.9, 5);
  c.fillRect(x - r * 0.45, y + r - 1, r * 0.9, 5);
  line(c, x, y + r + 4, x, y + r + 13, '#d94f4f', 2.5);
}

/* ================= Scene 1 — Harbor at Dawn (7 differences) ================= */

function paintHarbor(c, v, t) {
  // sky + sun
  c.fillStyle = grad(c, 0, 0, 0, 380, [[0, '#2c4470'], [0.45, '#7a6a9e'], [0.78, '#e08a63'], [1, '#f7b267']]);
  c.fillRect(0, 0, 600, 380);
  glow(c, 492, 196, 120, 'rgba(255,190,110,0.55)');
  circ(c, 492, 196, 34, '#ffd98a'); circ(c, 492, 196, 28, '#ffe9b0');
  cloud(c, 130, 70, 1.0, 'rgba(255,214,190,0.75)');
  cloud(c, 420, 52, 0.8, 'rgba(255,205,185,0.65)');
  cloud(c, 300, 128, 0.62, 'rgba(240,190,190,0.5)');
  cloud(c, 545, 140, 0.55, 'rgba(240,190,190,0.45)');
  // gulls — one of them exists only in the ORIGINAL (difference)
  const gulls = [[118, 96, 13], [160, 74, 11], [202, 100, 12], [252, 70, 10], [392, 96, 11], [428, 70, 9]];
  for (const [x, y, s] of gulls) bird(c, x, y, s, 'rgba(30,35,60,0.85)');
  if (v === 0) bird(c, 330, 84, 13, 'rgba(30,35,60,0.9)'); // DIFF gull
  // distant headland + mountains
  poly(c, [[300, 380], [420, 268], [505, 330], [600, 282], [600, 380]], 'rgba(74,72,116,0.85)');
  poly(c, [[395, 380], [505, 300], [600, 348], [600, 380]], 'rgba(58,58,98,0.9)');
  // water
  c.fillStyle = grad(c, 0, 372, 0, 560, [[0, '#e8975f'], [0.25, '#8a6a8e'], [1, '#2e3d66']]);
  c.fillRect(0, 372, 600, 188);
  const r1 = rng(1101);
  for (let i = 0; i < 90; i++) { // sun glitter + wavelets, seeded = identical
    const x = r1() * 600, y = 380 + r1() * 150, len = 8 + r1() * 26;
    const nearSun = Math.max(0, 1 - Math.abs(x - 486) / 130);
    const shimmer = 0.35 + 0.3 * Math.sin(t * 2.2 + i * 1.7);
    c.fillStyle = nearSun > 0.25
      ? `rgba(255,205,130,${(0.25 + nearSun * 0.5) * shimmer + 0.15})`
      : `rgba(190,205,240,${0.10 + 0.12 * shimmer})`;
    rr(c, x, y, len, 2.4, 1.2); c.fill();
  }
  // town row (behind dock, in front of sky)
  const houses = [
    [128, 268, 52, 104, '#8a5a6e', '#5e3a4e'], [216, 252, 58, 120, '#a06a52', '#6e4636'],
    [274, 282, 46, 90, '#7a6a8e', '#4e4462'], [320, 262, 54, 110, '#96604e', '#66402f'],
    [374, 288, 44, 84, '#6e7a96', '#46506e'], [418, 240, 68, 132, '#a8705a', '#74452f'],
    [486, 276, 50, 96, '#7e5e7a', '#543e52'], [536, 258, 64, 114, '#8e6a4a', '#5f4630'],
  ];
  const rWin = rng(2202);
  for (const [x, y, w, h, wall, roof] of houses) {
    c.fillStyle = wall; c.fillRect(x, y, w, h);
    poly(c, [[x - 5, y], [x + w + 5, y], [x + w / 2, y - 26]], roof);
    for (let wy = y + 16; wy < y + h - 18; wy += 30) {
      for (let wx = x + 9; wx < x + w - 14; wx += 24) {
        const lit = rWin() > 0.45;
        c.fillStyle = lit ? '#ffd98a' : 'rgba(28,32,54,0.9)';
        c.fillRect(wx, wy, 13, 17);
        c.strokeStyle = 'rgba(20,16,30,0.6)'; c.lineWidth = 1.4; c.strokeRect(wx, wy, 13, 17);
      }
    }
  }
  // DIFF window: one window of the tall house is lit only in the ORIGINAL.
  // (Drawn after the seeded grid so it always wins its own spot.)
  c.fillStyle = v === 0 ? '#ffe9a8' : 'rgba(28,32,54,0.95)';
  c.fillRect(441, 272, 22, 28);
  c.strokeStyle = 'rgba(20,16,30,0.7)'; c.lineWidth = 2; c.strokeRect(441, 272, 22, 28);
  line(c, 452, 272, 452, 300, 'rgba(20,16,30,0.7)', 1.6);
  if (v === 0) glow(c, 452, 286, 30, 'rgba(255,215,140,0.5)');
  // clock tower
  c.fillStyle = '#9a7057'; c.fillRect(156, 196, 52, 176);
  poly(c, [[150, 196], [214, 196], [182, 152]], '#4e5a7a');
  circ(c, 182, 150, 5, '#ffc94d');
  c.fillStyle = '#7a563f'; c.fillRect(174, 322, 16, 50); // door
  circ(c, 182, 238, 23, '#f4ead2');
  c.strokeStyle = '#3a2c20'; c.lineWidth = 3; c.beginPath(); c.arc(182, 238, 23, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    line(c, 182 + Math.sin(a) * 18, 238 - Math.cos(a) * 18, 182 + Math.sin(a) * 21, 238 - Math.cos(a) * 21, '#3a2c20', 2);
  }
  // DIFF clock hands: 7:05 in the ORIGINAL, 10:10 in the MIRROR
  const [hh, mm] = v === 0 ? [7.08, 1] : [10.17, 2];
  const ha = hh / 12 * Math.PI * 2, ma = mm / 60 * Math.PI * 2;
  line(c, 182, 238, 182 + Math.sin(ha) * 12, 238 - Math.cos(ha) * 12, '#2a2018', 4);
  line(c, 182, 238, 182 + Math.sin(ma) * 18, 238 - Math.cos(ma) * 18, '#2a2018', 2.6);
  circ(c, 182, 238, 3, '#2a2018');
  // lighthouse on its rock (left)
  poly(c, [[0, 440], [18, 368], [60, 338], [112, 366], [140, 440]], '#3d3a55');
  poly(c, [[0, 440], [40, 392], [98, 380], [140, 440]], '#2e2b44');
  ell(c, 72, 344, 40, 14, '#3d3a55'); // plinth the tower stands on
  for (let i = 0; i < 5; i++) { // striped tower, tapering
    const y0 = 344 - i * 38, w0 = 46 - i * 4, w1 = 46 - (i + 1) * 4;
    poly(c, [[72 - w0 / 2, y0], [72 + w0 / 2, y0], [72 + w1 / 2, y0 - 38], [72 - w1 / 2, y0 - 38]],
         i % 2 ? '#e8e2d4' : '#c94f4f');
  }
  c.fillStyle = '#2e2b44'; c.fillRect(54, 138, 36, 16);       // gallery
  glow(c, 72, 128, 44, 'rgba(255,225,150,0.65)');
  c.fillStyle = '#ffe9a8'; c.fillRect(60, 114, 24, 24);      // lamp room
  c.strokeStyle = '#2e2b44'; c.lineWidth = 2.4; c.strokeRect(60, 114, 24, 24);
  poly(c, [[56, 114], [88, 114], [72, 96]], '#2e2b44');      // cap
  // DIFF flag: coral pennant (ORIGINAL) vs teal swallow-tail (MIRROR)
  line(c, 72, 96, 72, 78, '#2e2b44', 2.6);
  if (v === 0) poly(c, [[72, 78], [104, 86], [72, 95]], '#ff6b6b');
  else poly(c, [[72, 78], [104, 78], [95, 86], [104, 95], [72, 95]], '#2ec4b6');
  // big sailboat, centre
  const bob = Math.sin(t * 1.4) * 2.5;
  c.save(); c.translate(0, bob);
  line(c, 330, 252, 330, 438, '#4a3423', 5);                  // mast
  poly(c, [[338, 264], [338, 424], [404, 424]], '#f2e7cf');   // main sail
  poly(c, [[322, 282], [322, 424], [268, 424]], '#e6d7ba');   // jib
  // DIFF sail stripe: coral band on the main sail only in the ORIGINAL
  if (v === 0) {
    c.save();
    c.beginPath(); c.moveTo(338, 264); c.lineTo(338, 424); c.lineTo(404, 424); c.closePath(); c.clip();
    c.fillStyle = '#e4572e'; c.fillRect(330, 330, 84, 22);
    c.restore();
  }
  poly(c, [[252, 430], [412, 430], [388, 470], [278, 470]], '#6e4636'); // hull
  c.fillStyle = '#54342a'; c.fillRect(252, 430, 160, 9);
  circ(c, 300, 452, 6, '#ffd98a'); circ(c, 332, 452, 6, '#ffd98a'); circ(c, 364, 452, 6, '#ffd98a');
  // bunting from masthead to stern
  const bunt = ['#ff6b6b', '#ffc94d', '#3fe0b0', '#6ec6ff', '#b78bff'];
  for (let i = 0; i < 7; i++) {
    const f = i / 6, x = 330 + (258 - 330) * f, y = 256 + (428 - 256) * f + Math.sin(f * Math.PI) * 16;
    poly(c, [[x, y], [x + 13, y + 3], [x + 5, y + 15]], bunt[i % bunt.length]);
  }
  c.restore();
  ell(c, 332, 482 + bob * 0.4, 86, 7, 'rgba(20,26,48,0.35)'); // hull shadow on water
  // small rowboat, left
  const bob2 = Math.sin(t * 1.4 + 2) * 2;
  c.save(); c.translate(0, bob2);
  poly(c, [[96, 474], [212, 474], [192, 500], [118, 500]], '#4e6e8e');
  c.fillStyle = '#3a5570'; c.fillRect(96, 474, 116, 8);
  line(c, 150, 474, 196, 448, '#8a6a4a', 4);                  // oar
  circ(c, 132, 462, 11, '#c94f4f');                           // buoy ball in boat
  c.restore();
  // buoy, right water
  circ(c, 452, 478 + Math.sin(t * 1.8) * 2, 10, '#e4572e');
  c.fillStyle = '#f2e7cf'; c.fillRect(443, 474 + Math.sin(t * 1.8) * 2, 18, 6);
  // dock foreground
  c.fillStyle = grad(c, 0, 502, 0, 560, [[0, '#6b4a33'], [1, '#4a3020']]);
  c.fillRect(0, 502, 600, 58);
  for (let x = 0; x < 600; x += 46) line(c, x, 502, x - 8, 560, 'rgba(30,18,10,0.55)', 2.4);
  line(c, 0, 504, 600, 504, 'rgba(255,215,170,0.35)', 2);
  for (const px of [36, 232, 428]) { c.fillStyle = '#3d2817'; c.fillRect(px, 486, 13, 40); }
  // crates + barrels right, fish crate left
  const crate = (x, y, s, col) => {
    c.fillStyle = col; c.fillRect(x, y, s, s);
    c.strokeStyle = 'rgba(30,18,10,0.7)'; c.lineWidth = 2.4; c.strokeRect(x, y, s, s);
    line(c, x, y, x + s, y + s, 'rgba(30,18,10,0.45)', 2);
    line(c, x + s, y, x, y + s, 'rgba(30,18,10,0.45)', 2);
  };
  crate(438, 464, 40, '#8a6a42'); crate(482, 472, 32, '#7a5c38'); crate(452, 430, 34, '#96754a');
  ell(c, 420, 486, 17, 21, '#7a4a2e'); ell(c, 420, 486, 17, 6, '#96603c');
  line(c, 403, 478, 437, 478, '#3d2817', 3); line(c, 403, 494, 437, 494, '#3d2817', 3);
  crate(238, 474, 34, '#8a6a42');
  ell(c, 255, 470, 15, 6, '#b8c8d8', -0.4); ell(c, 244, 476, 12, 5, '#9fb4c8', 0.3); // fish
  // coiled rope
  c.strokeStyle = '#c8a878'; c.lineWidth = 4;
  c.beginPath(); c.ellipse(352, 530, 26, 9, 0, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.ellipse(352, 528, 17, 6, 0, 0, Math.PI * 2); c.stroke();
  // cat on the dock — DIFF tail: raised curl (ORIGINAL) vs wrapped flat (MIRROR)
  if (v === 0) {
    c.beginPath(); c.moveTo(172, 524);
    c.quadraticCurveTo(196, 512, 190, 482);
    c.strokeStyle = '#2b2f45'; c.lineWidth = 8; c.lineCap = 'round'; c.stroke();
    circ(c, 190, 480, 5, '#2b2f45');
  } else {
    c.beginPath(); c.moveTo(172, 530);
    c.quadraticCurveTo(198, 538, 206, 526);
    c.strokeStyle = '#2b2f45'; c.lineWidth = 8; c.lineCap = 'round'; c.stroke();
  }
  cat(c, 156, 538, '#2b2f45', null);
  // dock lantern post, right — DIFF lantern colour amber vs teal
  c.fillStyle = '#26304a'; c.fillRect(524, 392, 8, 118);
  line(c, 528, 396, 556, 396, '#26304a', 6);
  line(c, 556, 396, 556, 410, '#26304a', 2.6);
  lantern(c, 556, 428, v === 0 ? '#ffb84d' : '#2ec4b6', 15);
  // gull standing on a post (same in both)
  ell(c, 42, 478, 13, 8, '#eef2f8'); circ(c, 54, 470, 6.5, '#eef2f8');
  poly(c, [[60, 470], [70, 473], [60, 476]], '#f2a541');
  line(c, 40, 486, 40, 492, '#f2a541', 2); line(c, 47, 486, 47, 492, '#f2a541', 2);
}

/* ================= Scene 2 — Night Market (8 differences) ================= */

function paintMarket(c, v, t) {
  c.fillStyle = grad(c, 0, 0, 0, 330, [[0, '#10102e'], [0.6, '#2c2150'], [1, '#4a2c5e']]);
  c.fillRect(0, 0, 600, 340);
  const rStars = rng(3303);
  for (let i = 0; i < 110; i++) {
    const x = rStars() * 600, y = rStars() * 240, s = 0.8 + rStars() * 1.7;
    const tw = 0.55 + 0.45 * Math.sin(t * 2 + i * 2.3);
    circ(c, x, y, s, `rgba(235,240,255,${0.75 * tw})`);
  }
  // DIFF star: one bright sparkle beside the moon, ORIGINAL only
  if (v === 0) sparkle(c, 448, 60, 13, '#ffe9a8');
  sparkle(c, 120, 52, 9, 'rgba(255,233,168,0.9)');
  sparkle(c, 300, 38, 7, 'rgba(255,233,168,0.8)');
  // moon
  glow(c, 522, 82, 80, 'rgba(240,240,210,0.35)');
  circ(c, 522, 82, 30, '#f4eed4');
  circ(c, 512, 72, 6, 'rgba(200,195,170,0.8)'); circ(c, 532, 94, 4.5, 'rgba(200,195,170,0.8)');
  circ(c, 526, 66, 3.5, 'rgba(200,195,170,0.7)');
  // rooftops + lit windows behind the stalls
  const roofs = [[0, 196, 120, 150, '#241c40'], [112, 168, 130, 178, '#2c2248'],
                 [356, 178, 124, 168, '#261e44'], [472, 202, 128, 144, '#201a3a']];
  const rWin = rng(4404);
  for (const [x, y, w, h, col] of roofs) {
    c.fillStyle = col; c.fillRect(x, y, w, h);
    poly(c, [[x - 6, y], [x + w + 6, y], [x + w / 2, y - 34]], '#191230');
    for (let wy = y + 22; wy < y + h - 40; wy += 36) {
      for (let wx = x + 14; wx < x + w - 20; wx += 34) {
        c.fillStyle = rWin() > 0.5 ? 'rgba(255,205,120,0.95)' : 'rgba(16,14,34,0.95)';
        c.fillRect(wx, wy, 16, 21);
      }
    }
  }
  // DIFF window: upper-left window lit in ORIGINAL, dark in MIRROR
  c.fillStyle = v === 0 ? '#ffd98a' : 'rgba(16,14,34,0.97)';
  c.fillRect(72, 224, 24, 30);
  c.strokeStyle = 'rgba(10,8,24,0.8)'; c.lineWidth = 2; c.strokeRect(72, 224, 24, 30);
  line(c, 84, 224, 84, 254, 'rgba(10,8,24,0.8)', 1.6);
  if (v === 0) glow(c, 84, 239, 34, 'rgba(255,205,120,0.45)');
  // string lights: two sagging rows of coloured bulbs (seeded colours)
  const bulbCols = ['#ff6b6b', '#ffc94d', '#3fe0b0', '#6ec6ff', '#ff9ed2'];
  const rBulb = rng(5505);
  const rows = [[-10, 108, 610, 96, 58], [-10, 168, 610, 158, 46]];
  for (const [x0, y0, x1, y1, sag] of rows) {
    c.beginPath(); c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag * 2, x1, y1);
    c.strokeStyle = 'rgba(12,10,26,0.9)'; c.lineWidth = 2.2; c.stroke();
    for (let i = 1; i < 15; i++) {
      const f = i / 15;
      const x = (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * ((x0 + x1) / 2) + f * f * x1;
      const y = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * (Math.max(y0, y1) + sag * 2) + f * f * y1;
      const col = bulbCols[Math.floor(rBulb() * bulbCols.length)];
      glow(c, x, y + 9, 17, 'rgba(255,210,130,0.30)');
      line(c, x, y, x, y + 5, 'rgba(12,10,26,0.9)', 2);
      circ(c, x, y + 10, 5.5, col);
    }
  }
  // DIFF big lantern: hangs centre-top in ORIGINAL, only its cord in MIRROR
  line(c, 300, 118, 300, 142, 'rgba(12,10,26,0.9)', 2.6);
  if (v === 0) lantern(c, 300, 166, '#ff7a59', 21);
  // ground: cobbles
  c.fillStyle = grad(c, 0, 470, 0, 560, [[0, '#33284e'], [1, '#1c1632']]);
  c.fillRect(0, 470, 600, 90);
  const rCob = rng(6606);
  for (let i = 0; i < 130; i++) {
    const x = rCob() * 600, y = 478 + rCob() * 76;
    ell(c, x, y, 13 + rCob() * 12, 4.5 + rCob() * 3, `rgba(150,140,200,${0.10 + rCob() * 0.12})`);
  }
  ell(c, 300, 520, 290, 34, 'rgba(255,180,100,0.10)'); // warm pool of light

  // --- three stalls ---
  const stall = (x, awnA, awnB, sign, signCol) => {
    const w = 172;
    c.fillStyle = '#3a2a20'; c.fillRect(x + 6, 318, 9, 168); c.fillRect(x + w - 15, 318, 9, 168);
    c.fillStyle = '#5a4030'; c.fillRect(x, 404, w, 14);            // counter top
    c.fillStyle = '#463226'; c.fillRect(x + 4, 418, w - 8, 68);    // counter body
    for (let px = x + 22; px < x + w - 10; px += 34) line(c, px, 422, px, 482, 'rgba(20,12,8,0.5)', 2.4);
    // striped awning with scalloped edge
    for (let i = 0; i < 8; i++) {
      const sx = x - 8 + i * ((w + 16) / 8);
      c.fillStyle = i % 2 ? awnB : awnA;
      poly(c, [[sx, 322], [sx + (w + 16) / 8, 322], [sx + (w + 16) / 8 - 4, 272], [sx + 4, 272]], c.fillStyle);
      ell(c, sx + (w + 16) / 16, 322, (w + 16) / 16, 5.5, c.fillStyle);
    }
    line(c, x - 8, 322, x + w + 8, 322, 'rgba(15,10,20,0.55)', 2.4);
    // hanging sign
    line(c, x + w / 2 - 30, 272, x + w / 2 - 30, 252, 'rgba(12,10,26,0.9)', 2);
    line(c, x + w / 2 + 30, 272, x + w / 2 + 30, 252, 'rgba(12,10,26,0.9)', 2);
    rr(c, x + w / 2 - 62, 218, 124, 36, 7); c.fillStyle = '#2a1f3d'; c.fill();
    c.strokeStyle = signCol; c.lineWidth = 2.6; c.stroke();
    c.fillStyle = signCol; c.font = 'bold 21px Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(sign, x + w / 2, 237);
    return { x, w };
  };
  // DIFF sign letter: NOODLES (ORIGINAL) vs NOODLFS (MIRROR)
  stall(24, '#c94f4f', '#f2e7cf', v === 0 ? 'NOODLES' : 'NOODLFS', '#ffc94d');
  const mid = stall(214, '#2e7d74', '#f2e7cf', 'FRUIT', '#3fe0b0');
  stall(404, '#6a4a9e', '#f2e7cf', 'TEA · SPICE', '#ff9ed2');
  // DIFF awning stripe: centre stall, one stripe coral in ORIGINAL, teal in MIRROR
  {
    const i = 3, sx = mid.x - 8 + i * ((mid.w + 16) / 8);
    c.fillStyle = v === 0 ? '#ff6b6b' : '#2e7d74';
    poly(c, [[sx, 322], [sx + (mid.w + 16) / 8, 322], [sx + (mid.w + 16) / 8 - 4, 272], [sx + 4, 272]], c.fillStyle);
    ell(c, sx + (mid.w + 16) / 16, 322, (mid.w + 16) / 16, 5.5, c.fillStyle);
  }
  // noodle stall goods: steaming pot + bowls
  ell(c, 84, 398, 34, 10, '#8e99ad'); rr(c, 52, 372, 64, 28, 6); c.fillStyle = '#6e7a8e'; c.fill();
  ell(c, 84, 372, 32, 8, '#aeb9cc'); ell(c, 84, 371, 26, 6, '#e8b06a');
  for (let i = 0; i < 3; i++) { // steam curls, same clock both panels
    const sx = 66 + i * 18, sway = Math.sin(t * 1.6 + i * 2.1) * 5;
    c.beginPath(); c.moveTo(sx, 360);
    c.quadraticCurveTo(sx + sway, 342, sx - sway, 326);
    c.strokeStyle = 'rgba(235,240,255,0.5)'; c.lineWidth = 3.4; c.lineCap = 'round'; c.stroke();
  }
  for (const bx of [140, 168]) {
    poly(c, [[bx - 15, 392], [bx + 15, 392], [bx + 9, 404], [bx - 9, 404]], '#d94f4f');
    ell(c, bx, 392, 15, 4, '#f2e7cf');
  }
  lantern(c, 44, 356, '#ffc94d', 11); lantern(c, 176, 356, '#ff9ed2', 11);
  // fruit stall goods: three piles; DIFF top orange present only in ORIGINAL
  const pile = (cx, col, hi) => {
    const pos = [[-26, 0], [0, 0], [26, 0], [-13, -17], [13, -17]];
    for (const [dx, dy] of pos) { circ(c, cx + dx, 392 + dy, 13, col); circ(c, cx + dx - 4, 388 + dy, 4, hi); }
  };
  pile(258, '#e4572e', '#ff9a5c'); pile(342, '#c94f6e', '#ff8fab');
  // centre pile drawn by hand so its crown fruit can vanish
  for (const [dx, dy] of [[-26, 0], [0, 0], [26, 0], [-13, -17], [13, -17]]) {
    circ(c, 300 + dx, 392 + dy, 13, '#f29b38'); circ(c, 296 + dx, 388 + dy, 4, '#ffc46b');
  }
  if (v === 0) { circ(c, 300, 356, 13, '#f29b38'); circ(c, 296, 352, 4, '#ffc46b');
                 ell(c, 306, 343, 7, 3.5, '#3f9e4d', -0.6); }
  // tea stall goods: jars + hanging fish (DIFF: fish only in ORIGINAL)
  const jarCols = ['#b78bff', '#3fe0b0', '#ffc94d', '#ff6b6b'];
  jarCols.forEach((col, i) => {
    const jx = 428 + i * 34;
    rr(c, jx, 368, 26, 36, 6); c.fillStyle = 'rgba(220,228,245,0.28)'; c.fill();
    rr(c, jx + 3, 380, 20, 21, 4); c.fillStyle = col; c.fill();
    c.fillStyle = '#5a4030'; c.fillRect(jx + 2, 362, 22, 8);
  });
  line(c, 500, 322, 500, 338, 'rgba(12,10,26,0.9)', 2);
  if (v === 0) { // dried fish on a string
    ell(c, 500, 360, 10, 22, '#c8a878');
    poly(c, [[492, 380], [508, 380], [500, 396]], '#a8885a');
    circ(c, 496, 346, 2.6, '#2a2018');
    line(c, 490, 356, 510, 356, 'rgba(90,64,32,0.7)', 2);
    line(c, 490, 366, 510, 366, 'rgba(90,64,32,0.7)', 2);
  }
  lantern(c, 424, 356, '#6ec6ff', 11); lantern(c, 556, 356, '#ffc94d', 11);
  // shoppers (silhouettes, backs to us)
  const shopper = (x, col, hat) => {
    ell(c, x, 512, 24, 40, col);
    circ(c, x, 462, 15, '#d9a37e');
    ell(c, x, 452, 22, 6, hat); rr(c, x - 12, 436, 24, 16, 5); c.fillStyle = hat; c.fill();
    rr(c, x + 18, 492, 20, 26, 4); c.fillStyle = '#c8a878'; c.fill(); // bag
  };
  shopper(196, '#37507a', '#c94f4f');
  shopper(404, '#5e3a6e', '#2e7d74');
  // crates + cat with scarf (DIFF scarf colour coral vs teal)
  c.fillStyle = '#6b4a33'; c.fillRect(66, 502, 64, 44);
  c.strokeStyle = 'rgba(30,18,10,0.7)'; c.lineWidth = 2.6; c.strokeRect(66, 502, 64, 44);
  line(c, 66, 502, 130, 546, 'rgba(30,18,10,0.45)', 2.2);
  line(c, 130, 502, 66, 546, 'rgba(30,18,10,0.45)', 2.2);
  c.beginPath(); c.moveTo(112, 500); c.quadraticCurveTo(134, 492, 130, 468);
  c.strokeStyle = '#e8e2d4'; c.lineWidth = 7; c.lineCap = 'round'; c.stroke();
  cat(c, 98, 504, '#e8e2d4', v === 0 ? '#ff6b6b' : '#2ec4b6');
  // stools + basket right foreground
  for (const sx of [478, 524]) {
    c.fillStyle = '#8a6a42'; c.fillRect(sx, 508, 34, 8);
    c.fillRect(sx + 4, 516, 6, 26); c.fillRect(sx + 24, 516, 6, 26);
  }
  poly(c, [[548, 516], [592, 516], [584, 548], [556, 548]], '#a87c4a');
  circ(c, 562, 512, 10, '#c94f6e'); circ(c, 580, 510, 10, '#f29b38');
}

/* ============ Scene 3 — Alpine Observatory (9 differences) ============ */

function paintObservatory(c, v, t) {
  c.fillStyle = grad(c, 0, 0, 0, 430, [[0, '#070d24'], [0.55, '#12244a'], [1, '#2a4468']]);
  c.fillRect(0, 0, 600, 440);
  // aurora ribbons (same clock both panels)
  for (let band = 0; band < 3; band++) {
    c.beginPath();
    for (let x = -10; x <= 610; x += 20) {
      const y = 66 + band * 34 + Math.sin(x / 130 + t * 0.35 + band * 1.4) * 22;
      x === -10 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    for (let x = 610; x >= -10; x -= 20) {
      const y = 118 + band * 34 + Math.sin(x / 130 + t * 0.35 + band * 1.4) * 22;
      c.lineTo(x, y);
    }
    c.closePath();
    c.fillStyle = ['rgba(63,224,176,0.20)', 'rgba(110,198,255,0.14)', 'rgba(183,139,255,0.12)'][band];
    c.fill();
  }
  const rStars = rng(7707);
  for (let i = 0; i < 150; i++) {
    const x = rStars() * 600, y = rStars() * 300, s = 0.7 + rStars() * 1.6;
    circ(c, x, y, s, `rgba(235,242,255,${0.5 + 0.4 * Math.sin(t * 1.8 + i * 1.9)})`);
  }
  // DIFF star: bright sparkle over the ridge, ORIGINAL only
  if (v === 0) sparkle(c, 252, 72, 13, '#ffe9a8');
  sparkle(c, 420, 48, 8, 'rgba(255,233,168,0.85)');
  // moon — DIFF craters present in ORIGINAL, smooth in MIRROR
  glow(c, 92, 84, 78, 'rgba(235,240,220,0.32)');
  circ(c, 92, 84, 31, '#eef0dc');
  if (v === 0) {
    circ(c, 80, 74, 7, 'rgba(190,196,175,0.9)'); circ(c, 104, 96, 5.5, 'rgba(190,196,175,0.9)');
    circ(c, 100, 66, 4, 'rgba(190,196,175,0.8)'); circ(c, 78, 98, 4, 'rgba(190,196,175,0.8)');
  }
  // mountain ranges with snow caps
  const ridge = (pts, col, snow) => {
    poly(c, pts, col);
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      if (pts[i - 1][1] > y && pts[i + 1][1] > y) // a peak
        poly(c, [[x - 26, y + 34], [x + 26, y + 34], [x + 8, y + 20], [x, y + 30], [x - 10, y + 18], [x, y]], snow);
    }
  };
  ridge([[-10, 400], [90, 268], [180, 352], [268, 238], [356, 344], [448, 262], [540, 350], [610, 292], [610, 440], [-10, 440]],
        '#33456e', 'rgba(232,240,252,0.92)');
  ridge([[-10, 440], [70, 348], [160, 414], [300, 330], [420, 420], [520, 356], [610, 414], [610, 470], [-10, 470]],
        '#22334f', 'rgba(214,228,248,0.85)');
  // snow field
  c.fillStyle = grad(c, 0, 428, 0, 560, [[0, '#dbe7f7'], [1, '#a9c0de']]);
  c.beginPath(); c.moveTo(0, 452);
  c.quadraticCurveTo(150, 428, 320, 446);
  c.quadraticCurveTo(470, 460, 600, 440);
  c.lineTo(600, 560); c.lineTo(0, 560); c.closePath(); c.fill();
  const rSnow = rng(8808);
  for (let i = 0; i < 70; i++) // sparkles in the snow
    circ(c, rSnow() * 600, 452 + rSnow() * 100, 1.3, `rgba(255,255,255,${0.35 + rSnow() * 0.4})`);
  // pine forest edges
  pine(c, 26, 470, 150, '#1d3a34', 'rgba(232,240,252,0.8)');
  pine(c, 64, 486, 110, '#24463e', 'rgba(232,240,252,0.8)');
  pine(c, 574, 478, 140, '#1d3a34', 'rgba(232,240,252,0.8)');
  pine(c, 540, 494, 96, '#24463e', 'rgba(232,240,252,0.8)');
  pine(c, 300, 470, 84, '#1d3a34', 'rgba(232,240,252,0.7)');
  // decorated pine, centre-left — DIFF bauble colour gold vs violet
  pine(c, 256, 492, 170, '#1f4438', 'rgba(232,240,252,0.85)');
  const baubles = [[240, 430, '#ff6b6b'], [272, 442, '#6ec6ff'], [248, 398, '#3fe0b0'],
                   [266, 378, '#ff9ed2'], [256, 356, null]];
  for (const [x, y, col] of baubles) {
    const fill = col || (v === 0 ? '#ffc94d' : '#b78bff');
    glow(c, x, y, 16, 'rgba(255,220,150,0.35)');
    circ(c, x, y, 7, fill); circ(c, x - 2.4, y - 2.4, 2.2, 'rgba(255,255,255,0.85)');
  }
  sparkle(c, 256, 318, 11, '#ffe9a8'); // tree-top star, both panels
  // cabin, left — DIFF smoke puffs: three in ORIGINAL, one in MIRROR
  const puff = (x, y, r, a) => circ(c, x, y, r, `rgba(226,234,248,${a})`);
  const sway = Math.sin(t * 0.9) * 3;
  if (v === 0) { puff(158 + sway, 268, 13, 0.75); puff(170 + sway, 240, 17, 0.6); puff(186 + sway, 208, 22, 0.45); }
  else puff(158 + sway, 268, 13, 0.75);
  c.fillStyle = '#5a4030'; c.fillRect(96, 368, 118, 88);
  for (let y = 382; y < 452; y += 14) line(c, 96, y, 214, y, 'rgba(30,18,10,0.45)', 2);
  poly(c, [[86, 372], [224, 372], [155, 318]], '#3d2a1e');                    // roof
  poly(c, [[86, 372], [224, 372], [155, 318]], 'rgba(0,0,0,0)');
  poly(c, [[104, 356], [206, 356], [155, 318]], 'rgba(238,244,252,0.95)');   // snow on roof
  c.fillStyle = '#4a3423'; c.fillRect(146, 288, 18, 36);                     // chimney
  c.fillStyle = '#eef4fc'; c.fillRect(143, 284, 24, 8);
  glow(c, 124, 402, 40, 'rgba(255,205,120,0.5)');
  c.fillStyle = '#ffd98a'; c.fillRect(110, 386, 28, 32);                      // cabin window
  c.strokeStyle = '#3d2a1e'; c.lineWidth = 3; c.strokeRect(110, 386, 28, 32);
  line(c, 124, 386, 124, 418, '#3d2a1e', 2.4); line(c, 110, 402, 138, 402, '#3d2a1e', 2.4);
  c.fillStyle = '#6e4636'; c.fillRect(168, 392, 30, 64);                     // door
  circ(c, 191, 426, 3.4, '#ffc94d');
  // wreath on door
  c.strokeStyle = '#2e7d4f'; c.lineWidth = 6;
  c.beginPath(); c.arc(183, 408, 10, 0, Math.PI * 2); c.stroke();
  circ(c, 183, 398, 3.4, '#ff6b6b'); circ(c, 174, 414, 3.4, '#ff6b6b'); circ(c, 192, 414, 3.4, '#ff6b6b');
  // observatory: drum + dome + telescope, right
  c.fillStyle = '#8e9bb5'; c.fillRect(392, 356, 148, 104);
  c.fillStyle = '#7787a3'; c.fillRect(392, 356, 148, 14);
  for (let x = 404; x < 536; x += 26) line(c, x, 374, x, 456, 'rgba(40,52,78,0.35)', 2.4);
  c.fillStyle = '#4a5a78'; c.fillRect(448, 402, 34, 58);                     // door
  circ(c, 474, 432, 3.2, '#ffc94d');
  // DIFF dome-building window: lit in ORIGINAL, dark in MIRROR
  c.fillStyle = v === 0 ? '#ffd98a' : 'rgba(20,28,48,0.95)';
  c.fillRect(500, 390, 26, 32);
  c.strokeStyle = '#3a4a68'; c.lineWidth = 2.6; c.strokeRect(500, 390, 26, 32);
  line(c, 513, 390, 513, 422, '#3a4a68', 2);
  if (v === 0) glow(c, 513, 406, 36, 'rgba(255,205,120,0.45)');
  c.fillStyle = '#ffd98a'; c.fillRect(408, 390, 24, 30);                     // other window, always lit
  c.strokeStyle = '#3a4a68'; c.strokeRect(408, 390, 24, 30);
  // dome
  c.beginPath(); c.arc(466, 356, 82, Math.PI, 0); c.closePath();
  c.fillStyle = grad(c, 384, 274, 548, 356, [[0, '#c3cede'], [1, '#8494b0']]); c.fill();
  c.strokeStyle = 'rgba(58,74,104,0.6)'; c.lineWidth = 2.4;
  for (const f of [0.25, 0.5, 0.75]) {
    c.beginPath(); c.arc(466, 356, 82 * f + 14, Math.PI, 0); c.stroke();
  }
  ell(c, 466, 356, 84, 10, '#6b7c99');
  // slit + telescope tube angled to the sky
  poly(c, [[452, 356], [480, 356], [474, 282], [458, 282]], '#141e33');
  c.save(); c.translate(466, 330); c.rotate(-0.62);
  rr(c, -13, -118, 26, 118, 9); c.fillStyle = '#d8dee9'; c.fill();
  c.strokeStyle = '#5a6a86'; c.lineWidth = 2.4; c.stroke();
  // DIFF telescope band colour: coral in ORIGINAL, teal in MIRROR
  c.fillStyle = v === 0 ? '#e4572e' : '#2ec4b6';
  c.fillRect(-13, -96, 26, 20);
  c.fillStyle = '#2a3a55'; c.fillRect(-15, -126, 30, 12);                    // eyepiece hood
  circ(c, 0, -120, 7, '#9fd8ff');
  c.restore();
  // flag on dome — same both panels (a decoy near the telescope)
  line(c, 466, 274, 466, 248, '#3a4a68', 2.6);
  poly(c, [[466, 248], [490, 255], [466, 263]], '#ffc94d');
  // path lanterns cabin -> observatory
  for (const [x, y] of [[252, 486], [330, 496], [398, 488]]) {
    line(c, x, y, x, y - 34, '#3d2a1e', 4);
    lantern(c, x, y - 44, '#ffb84d', 10);
  }
  // footprints in snow
  const rFoot = rng(9909);
  for (let i = 0; i < 12; i++) {
    const x = 226 + i * 15 + rFoot() * 6, y = 512 + Math.sin(i * 1.2) * 7 + (i % 2) * 8;
    ell(c, x, y, 6, 3.4, 'rgba(120,150,195,0.55)', 0.4);
  }
  // snowman, foreground left — DIFF scarf colour coral vs teal
  ell(c, 118, 556, 40, 12, 'rgba(120,150,195,0.4)');
  circ(c, 118, 516, 30, '#f4f8fd'); circ(c, 118, 470, 21, '#f7fbff'); circ(c, 118, 436, 15, '#ffffff');
  circ(c, 112, 432, 2.4, '#1c2438'); circ(c, 124, 432, 2.4, '#1c2438');
  poly(c, [[118, 438], [140, 442], [118, 446]], '#f27b38');                  // carrot nose
  circ(c, 118, 464, 3.2, '#1c2438'); circ(c, 118, 478, 3.2, '#1c2438');
  const scarf = v === 0 ? '#ff6b6b' : '#2ec4b6';
  rr(c, 100, 448, 36, 10, 5); c.fillStyle = scarf; c.fill();
  rr(c, 126, 456, 11, 26, 4); c.fill();
  line(c, 94, 472, 62, 446, '#5a4030', 4.4);                                 // stick arms
  line(c, 70, 454, 58, 440, '#5a4030', 3.2);
  line(c, 142, 472, 172, 450, '#5a4030', 4.4);
  line(c, 164, 458, 176, 444, '#5a4030', 3.2);
  ell(c, 118, 424, 19, 5, '#2a3a55'); rr(c, 105, 398, 26, 26, 4); c.fillStyle = '#2a3a55'; c.fill();
  c.fillStyle = '#ffc94d'; c.fillRect(105, 416, 26, 7);                      // hat band
  // owl on a branch, right — DIFF eyes open (ORIGINAL) vs closed (MIRROR)
  line(c, 516, 322, 592, 306, '#4a3423', 6);
  line(c, 548, 315, 566, 292, '#4a3423', 3.6);
  ell(c, 554, 288, 17, 21, '#7a5c42');
  ell(c, 554, 294, 11, 14, '#c8a878');
  poly(c, [[540, 272], [548, 272], [541, 260]], '#7a5c42');
  poly(c, [[560, 272], [568, 272], [567, 260]], '#7a5c42');
  if (v === 0) {
    circ(c, 547, 284, 6, '#f4ead2'); circ(c, 561, 284, 6, '#f4ead2');
    circ(c, 547, 284, 3, '#1c2438'); circ(c, 561, 284, 3, '#1c2438');
  } else {
    line(c, 541, 284, 553, 284, '#2a2018', 2.6);
    line(c, 555, 284, 567, 284, '#2a2018', 2.6);
  }
  poly(c, [[550, 291], [558, 291], [554, 297]], '#f2a541');
  // sled, foreground right — DIFF sled colour red vs blue
  const sled = v === 0 ? '#c94f4f' : '#3a6ec9';
  c.strokeStyle = '#8e99ad'; c.lineWidth = 4.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(428, 540); c.lineTo(522, 540);
  c.quadraticCurveTo(544, 540, 542, 520); c.stroke();
  line(c, 446, 540, 446, 522, '#8e99ad', 4); line(c, 506, 540, 506, 522, '#8e99ad', 4);
  rr(c, 434, 508, 96, 15, 6); c.fillStyle = sled; c.fill();
  for (let x = 448; x < 526; x += 16) line(c, x, 509, x, 522, 'rgba(20,16,30,0.4)', 2.2);
  line(c, 540, 522, 566, 506, '#c8a878', 3);                                 // tow rope
  // gift box on the sled
  rr(c, 462, 478, 34, 30, 3); c.fillStyle = '#2e7d74'; c.fill();
  c.fillStyle = '#ffc94d'; c.fillRect(475, 478, 8, 30); c.fillRect(462, 490, 34, 7);
}

/* ================= scene registry ================= */

export const SCENES = [
  {
    id: 'harbor', name: 'Harbor at Dawn', sub: 'Scene 1 · warm-up', time: 150, paint: paintHarbor,
    diffs: [
      { id: 'gull',    x: 330, y: 84,  r: 30, label: 'the missing gull' },
      { id: 'flag',    x: 90,  y: 86,  r: 30, label: 'the lighthouse flag' },
      { id: 'clock',   x: 182, y: 238, r: 30, label: 'the clock hands' },
      { id: 'window',  x: 452, y: 286, r: 28, label: 'the lit window' },
      { id: 'stripe',  x: 356, y: 341, r: 32, label: 'the sail stripe' },
      { id: 'lantern', x: 556, y: 428, r: 30, label: 'the dock lantern' },
      { id: 'cattail', x: 188, y: 500, r: 32, label: 'the cat\u2019s tail' },
    ],
  },
  {
    id: 'market', name: 'Night Market', sub: 'Scene 2 · busier', time: 150, paint: paintMarket,
    diffs: [
      { id: 'star',    x: 448, y: 60,  r: 28, label: 'the bright star' },
      { id: 'lantern', x: 300, y: 166, r: 34, label: 'the big lantern' },
      { id: 'sign',    x: 142, y: 236, r: 30, label: 'the noodle sign' },
      { id: 'window',  x: 84,  y: 239, r: 28, label: 'the upstairs window' },
      { id: 'awning',  x: 282, y: 297, r: 30, label: 'the awning stripe' },
      { id: 'orange',  x: 300, y: 356, r: 28, label: 'the top orange' },
      { id: 'fish',    x: 500, y: 362, r: 30, label: 'the hanging fish' },
      { id: 'scarf',   x: 98,  y: 478, r: 30, label: 'the cat\u2019s scarf' },
    ],
  },
  {
    id: 'observatory', name: 'Alpine Observatory', sub: 'Scene 3 · the long look', time: 180, paint: paintObservatory,
    diffs: [
      { id: 'star',      x: 252, y: 72,  r: 28, label: 'the bright star' },
      { id: 'moon',      x: 92,  y: 84,  r: 34, label: 'the moon\u2019s craters' },
      { id: 'smoke',     x: 172, y: 232, r: 36, label: 'the chimney smoke' },
      { id: 'telescope', x: 416, y: 260, r: 34, label: 'the telescope band' },
      { id: 'owl',       x: 554, y: 286, r: 30, label: 'the owl\u2019s eyes' },
      { id: 'bauble',    x: 256, y: 356, r: 28, label: 'the pine bauble' },
      { id: 'window',    x: 513, y: 406, r: 28, label: 'the observatory window' },
      { id: 'scarf',     x: 120, y: 462, r: 32, label: 'the snowman\u2019s scarf' },
      { id: 'sled',      x: 482, y: 516, r: 34, label: 'the sled colour' },
    ],
  },
];
