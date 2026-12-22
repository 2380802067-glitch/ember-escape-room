// The Clockmaker's Vault — all painting. One function, paint(ctx, state),
// draws the whole 1280x720 frame from plain state: the moonlit room, HUD,
// inventory, zoom views, title and win screens. It touches no DOM and no
// browser API beyond the canvas 2D context it is handed, so the same code
// renders in the browser and in the headless screenshot tool.
import { HOTSPOTS, ITEMS, MAX_HINTS, formatTime, gradeOf, scoreOf } from './state.js';

export const W = 1280;
export const H = 720;
export const INV_Y = 648;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function text(ctx, s, x, y, size, color, align = 'left', font = 'Georgia, serif', weight = '') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, lh, size, color, align = 'left') {
  ctx.font = `${size}px Georgia, serif`;
  const words = s.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      text(ctx, line, x, yy, size, color, align);
      line = w; yy += lh;
    } else line = t;
  }
  if (line) text(ctx, line, x, yy, size, color, align);
  return yy;
}

// ---------- item icons (drawn, never emoji) ----------
export function drawItemIcon(ctx, id, cx, cy, s = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (id === 'screwdriver') {
    ctx.strokeStyle = '#c8ccd4'; ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(10, -12); ctx.stroke();
    ctx.fillStyle = '#a63d2a'; rr(ctx, -14, 10, 13, 22, 5); ctx.fill();
    ctx.fillStyle = '#d97b5a'; rr(ctx, -14, 10, 5, 22, 3); ctx.fill();
  } else if (id === 'brassKey' || id === 'ironKey') {
    const c = id === 'brassKey' ? '#d9a441' : '#9aa3ad';
    ctx.strokeStyle = c; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-10, -8, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(16, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(17, 5); ctx.moveTo(15, 15); ctx.lineTo(21, 10); ctx.stroke();
  } else if (id === 'note') {
    ctx.fillStyle = '#efe3c2'; rr(ctx, -16, -20, 32, 40, 3); ctx.fill();
    ctx.strokeStyle = '#b8a678'; ctx.lineWidth = 1.5; rr(ctx, -16, -20, 32, 40, 3); ctx.stroke();
    ctx.strokeStyle = '#6b5a3e';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-11, -11 + i * 7); ctx.lineTo(11 - (i % 2) * 5, -11 + i * 7); ctx.stroke(); }
  } else if (id === 'uvTorch') {
    ctx.fillStyle = '#3a3f4a'; rr(ctx, -7, -4, 14, 26, 4); ctx.fill();
    ctx.fillStyle = '#565d6e'; rr(ctx, -10, -16, 20, 13, 3); ctx.fill();
    ctx.fillStyle = '#b78cff'; ctx.beginPath(); ctx.arc(0, -9, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(183,140,255,.55)'; ctx.lineWidth = 2;
    for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(Math.sin(a) * 8, -18); ctx.lineTo(Math.sin(a) * 20, -30); ctx.stroke(); }
  } else if (id === 'crank') {
    ctx.strokeStyle = '#8a8f98'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(-14, -6); ctx.lineTo(8, -6); ctx.stroke();
    ctx.fillStyle = '#7a4a2b'; rr(ctx, 6, -12, 12, 12, 4); ctx.fill();
    ctx.fillStyle = '#5d6068'; ctx.beginPath(); ctx.arc(-14, 14, 6, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'cutters') {
    ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-14, -18); ctx.moveTo(4, 2); ctx.lineTo(14, -18); ctx.stroke();
    ctx.strokeStyle = '#a63d2a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-12, 20); ctx.moveTo(4, 2); ctx.lineTo(12, 20); ctx.stroke();
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- the room ----------
function paintRoom(ctx, state) {
  const f = state.flags;
  // wall
  ctx.fillStyle = grad(ctx, 0, 56, 0, 560, [[0, '#2e3448'], [0.55, '#3d4159'], [1, '#4a4258']]);
  ctx.fillRect(0, 56, W, 500);
  // damask diamonds
  ctx.fillStyle = 'rgba(255,235,190,.045)';
  for (let y = 84; y < 540; y += 46) for (let x = 24 + ((y / 46) % 2) * 23; x < W; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.fill();
  }
  // wainscot + skirting
  ctx.fillStyle = '#33241d'; ctx.fillRect(0, 500, W, 56);
  ctx.fillStyle = '#4a3428'; ctx.fillRect(0, 494, W, 8);
  for (let x = 30; x < W; x += 128) { ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x, 510, 96, 36); }
  // floor boards in perspective
  ctx.fillStyle = grad(ctx, 0, 556, 0, 648, [[0, '#5a4030'], [1, '#3c2a20']]);
  ctx.fillRect(0, 556, W, 92);
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(i * 128, 556); ctx.lineTo(i * 128 - 60 + i * 12, 648); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, 592); ctx.lineTo(W, 592); ctx.moveTo(0, 622); ctx.lineTo(W, 622); ctx.stroke();
  // moonlight shaft from window
  const shaft = grad(ctx, 120, 120, 560, 620, [[0, 'rgba(170,200,255,.20)'], [1, 'rgba(170,200,255,0)']]);
  ctx.fillStyle = shaft;
  ctx.beginPath(); ctx.moveTo(96, 110); ctx.lineTo(248, 110); ctx.lineTo(620, 640); ctx.lineTo(300, 640); ctx.closePath(); ctx.fill();

  paintWindow(ctx);
  paintBookshelf(ctx);
  paintPainting(ctx, 500, 104, 252, 178, f.codeSeen && state.selected === 'uvTorch');
  paintVent(ctx, f.ventOpen);
  paintClock(ctx, state);
  paintDoor(ctx, state, 1112, 96, 140, 448);
  paintDesk(ctx, state);
  paintSafe(ctx, state, 806, 428, 118, 118);
  paintPlant(ctx);
  paintRug(ctx, f.rugLifted);
  paintLamp(ctx, state);
  // vignette
  const v = ctx.createRadialGradient(640, 350, 380, 640, 350, 820);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,4,12,.5)');
  ctx.fillStyle = v; ctx.fillRect(0, 56, W, 592);
  if (state.flash > 0) { ctx.fillStyle = `rgba(255,220,150,${state.flash * 0.14})`; ctx.fillRect(0, 56, W, 592); }
}

function paintWindow(ctx) {
  ctx.fillStyle = '#241a14'; rr(ctx, 62, 84, 212, 284, 6); ctx.fill();
  const sky = grad(ctx, 0, 96, 0, 356, [[0, '#101c3a'], [0.7, '#27406e'], [1, '#3d5a8a']]);
  ctx.fillStyle = sky; ctx.fillRect(76, 98, 184, 256);
  // stars + moon
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  const stars = [[96, 120], [150, 108], [210, 140], [120, 180], [238, 112], [180, 210], [104, 250], [230, 260]];
  for (const [x, y] of stars) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
  const mg = ctx.createRadialGradient(214, 146, 8, 214, 146, 58);
  mg.addColorStop(0, 'rgba(240,244,255,.95)'); mg.addColorStop(0.35, 'rgba(210,222,255,.55)'); mg.addColorStop(1, 'rgba(210,222,255,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(214, 146, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eef2ff'; ctx.beginPath(); ctx.arc(214, 146, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180,190,220,.5)';
  ctx.beginPath(); ctx.arc(206, 138, 5, 0, Math.PI * 2); ctx.arc(222, 156, 4, 0, Math.PI * 2); ctx.fill();
  // rooftops
  ctx.fillStyle = '#0c1226';
  ctx.beginPath(); ctx.moveTo(76, 354); ctx.lineTo(76, 316); ctx.lineTo(120, 292); ctx.lineTo(164, 316); ctx.lineTo(196, 300); ctx.lineTo(232, 322); ctx.lineTo(260, 308); ctx.lineTo(260, 354); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffca7a';
  for (const [x, y] of [[104, 330], [140, 338], [214, 332], [240, 340]]) ctx.fillRect(x, y, 6, 8);
  // bars + frame cross
  ctx.fillStyle = '#17110d';
  for (const x of [118, 164, 210]) ctx.fillRect(x, 98, 7, 256);
  ctx.fillRect(76, 218, 184, 7);
  ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 5; ctx.strokeRect(76, 98, 184, 256);
  ctx.fillStyle = '#33241d'; ctx.fillRect(54, 364, 228, 12);
}

const BOOK_COLORS = ['#7a3b2e', '#2e5a4c', '#31456e', '#8a6a2f', '#5e2e4a', '#74522e', '#3d6e6a', '#93392e'];
function paintBookshelf(ctx) {
  ctx.fillStyle = grad(ctx, 296, 0, 464, 0, [[0, '#3a281c'], [0.5, '#54392a'], [1, '#33241a']]);
  rr(ctx, 292, 90, 176, 342, 4); ctx.fill();
  ctx.fillStyle = '#241811'; ctx.fillRect(306, 104, 148, 314);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let shelf = 0; shelf < 4; shelf++) {
    const yBase = 178 + shelf * 78;
    let x = 312;
    while (x < 438) {
      const bw = 12 + rnd() * 12;
      const bh = 46 + rnd() * 22;
      ctx.fillStyle = BOOK_COLORS[Math.floor(rnd() * BOOK_COLORS.length)];
      ctx.fillRect(x, yBase - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,225,160,.75)';
      ctx.fillRect(x + 2, yBase - bh + 6, bw - 4, 2);
      ctx.fillRect(x + 2, yBase - 10, bw - 4, 2);
      x += bw + 2;
    }
    ctx.fillStyle = '#54392a'; ctx.fillRect(304, yBase, 152, 8);
  }
  // little brass globe on top shelf gap
  ctx.fillStyle = '#c9a24d'; ctx.beginPath(); ctx.arc(428, 138, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5c22'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(428, 138, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(413, 138); ctx.lineTo(443, 138); ctx.stroke();
}

function paintPainting(ctx, x, y, w, h, uv) {
  ctx.fillStyle = '#6e5322'; rr(ctx, x - 10, y - 10, w + 20, h + 20, 4); ctx.fill();
  ctx.fillStyle = '#a8823c'; rr(ctx, x - 5, y - 5, w + 10, h + 10, 3); ctx.fill();
  const sea = grad(ctx, 0, y, 0, y + h, uv ? [[0, '#1c1440'], [0.45, '#2c1e5e'], [1, '#160f38']] : [[0, '#8fa3b8'], [0.42, '#5d7a96'], [1, '#2e4a66']]);
  ctx.fillStyle = sea; ctx.fillRect(x, y, w, h);
  // moon in painting + lighthouse
  ctx.fillStyle = uv ? '#d9ccff' : '#e8ecdf';
  ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.24, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = uv ? '#241a4a' : '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.14, y + h); ctx.lineTo(x + w * 0.2, y + h * 0.34); ctx.lineTo(x + w * 0.27, y + h * 0.34); ctx.lineTo(x + w * 0.32, y + h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = uv ? '#b78cff' : '#f4e3ae';
  ctx.beginPath(); ctx.arc(x + w * 0.235, y + h * 0.3, 7, 0, Math.PI * 2); ctx.fill();
  const beam = grad(ctx, x + w * 0.24, y, x + w, y, [[0, uv ? 'rgba(183,140,255,.4)' : 'rgba(244,227,174,.4)'], [1, 'rgba(244,227,174,0)']]);
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(x + w * 0.24, y + h * 0.3); ctx.lineTo(x + w, y + h * 0.12); ctx.lineTo(x + w, y + h * 0.52); ctx.closePath(); ctx.fill();
  // waves
  ctx.strokeStyle = uv ? 'rgba(150,130,255,.5)' : 'rgba(230,240,248,.55)';
  ctx.lineWidth = 2.5;
  for (let r = 0; r < 5; r++) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const px = x + (i / 24) * w;
      const py = y + h * (0.58 + r * 0.09) + Math.sin(i * 1.4 + r * 2) * 4;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  if (uv) {
    ctx.save();
    ctx.shadowColor = '#b78cff'; ctx.shadowBlur = 18;
    text(ctx, '7 3 1 4', x + w / 2, y + h * 0.72, 44, '#e6dbff', 'center', 'Georgia, serif', 'bold');
    ctx.restore();
  }
}

function paintVent(ctx, open) {
  ctx.fillStyle = '#22252e'; rr(ctx, 796, 92, 126, 82, 5); ctx.fill();
  ctx.strokeStyle = '#4c5262'; ctx.lineWidth = 3; rr(ctx, 796, 92, 126, 82, 5); ctx.stroke();
  if (open) {
    ctx.fillStyle = '#0b0c10'; ctx.fillRect(806, 102, 106, 62);
    ctx.save(); ctx.translate(802, 168); ctx.rotate(0.16);
    ctx.fillStyle = 'rgba(70,76,92,.95)'; ctx.fillRect(0, 0, 112, 34);
    ctx.fillStyle = '#22252e';
    for (let i = 0; i < 3; i++) ctx.fillRect(6, 6 + i * 10, 100, 4);
    ctx.restore();
  } else {
    ctx.fillStyle = '#39404f';
    for (let i = 0; i < 5; i++) ctx.fillRect(808, 104 + i * 13, 102, 6);
    ctx.fillStyle = '#c8ccd4';
    for (const [x, y] of [[806, 102], [912, 102], [806, 164], [912, 164]]) {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.stroke();
    }
  }
}

function clockFace(ctx, cx, cy, r, hour, minute) {
  ctx.fillStyle = '#efe3c2'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    text(ctx, roman[i], cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78, Math.max(10, r * 0.2), '#4a3820', 'center', 'Georgia, serif', 'bold');
  }
  const ha = ((hour % 12) + minute / 60) / 12 * Math.PI * 2 - Math.PI / 2;
  const ma = minute / 60 * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = '#2b2118'; ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(4, r * 0.09);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * r * 0.52, cy + Math.sin(ha) * r * 0.52); ctx.stroke();
  ctx.lineWidth = Math.max(3, r * 0.06);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * r * 0.78, cy + Math.sin(ma) * r * 0.78); ctx.stroke();
  ctx.fillStyle = '#8a6a2f'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2); ctx.fill();
}

function paintClock(ctx, state) {
  const f = state.flags;
  const x = 948; const y = 84; const w = 132;
  ctx.fillStyle = grad(ctx, x, 0, x + w, 0, [[0, '#3a281c'], [0.5, '#5d4030'], [1, '#2e1f16']]);
  rr(ctx, x, y, w, 452, 10); ctx.fill();
  ctx.strokeStyle = '#1e140e'; ctx.lineWidth = 3; rr(ctx, x, y, w, 452, 10); ctx.stroke();
  ctx.fillStyle = '#6e4c34'; rr(ctx, x - 6, y - 4, w + 12, 26, 8); ctx.fill();
  clockFace(ctx, x + w / 2, y + 86, 52, f.crankFitted || f.clockSolved ? state.dialHour : 12, f.crankFitted || f.clockSolved ? state.dialMinute : 0);
  // glass trunk + pendulum
  ctx.fillStyle = 'rgba(16,14,24,.85)'; rr(ctx, x + 22, y + 162, w - 44, 210, 6); ctx.fill();
  ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 2; rr(ctx, x + 22, y + 162, w - 44, 210, 6); ctx.stroke();
  const swing = f.clockSolved ? Math.sin(state.elapsed * 2.4) * 16 : 0;
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + w / 2, y + 176); ctx.lineTo(x + w / 2 + swing, y + 320); ctx.stroke();
  ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(x + w / 2 + swing, y + 334, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,.5)'; ctx.beginPath(); ctx.arc(x + w / 2 + swing - 6, y + 326, 6, 0, Math.PI * 2); ctx.fill();
  // weights
  ctx.fillStyle = '#7a6238';
  rr(ctx, x + 34, y + 210, 13, 74, 6); ctx.fill();
  rr(ctx, x + w - 47, y + 240, 13, 74, 6); ctx.fill();
  // hidden compartment
  if (f.clockSolved) {
    ctx.fillStyle = '#120d08'; rr(ctx, x + 30, y + 388, w - 60, 40, 4); ctx.fill();
    text(ctx, 'empty', x + w / 2, y + 408, 13, '#8a7a5a', 'center');
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; rr(ctx, x + 30, y + 388, w - 60, 40, 4); ctx.stroke();
  }
  if (f.crankFitted) drawItemIcon(ctx, 'crank', x + w + 4, y + 210, 0.9);
  ctx.fillStyle = '#2e1f16'; ctx.fillRect(x - 4, y + 440, w + 8, 14);
}

function paintDoor(ctx, state, x, y, w, h) {
  const f = state.flags;
  ctx.fillStyle = '#241a14'; rr(ctx, x - 8, y - 8, w + 16, h + 8, 6); ctx.fill();
  ctx.fillStyle = grad(ctx, x, 0, x + w, 0, [[0, '#4a3428'], [0.5, '#5f4634'], [1, '#3c2a20']]);
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + (w / 4) * i, y); ctx.lineTo(x + (w / 4) * i, y + h); ctx.stroke(); }
  for (const py of [y + 44, y + 196, y + 348]) { ctx.strokeRect(x + 16, py, w - 32, 104); }
  // iron bands
  ctx.fillStyle = '#2c2f36';
  for (const by of [y + 30, y + h - 52]) {
    ctx.fillRect(x, by, w, 20);
    ctx.fillStyle = '#565d6e';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + 16 + i * (w - 32) / 4, by + 10, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#2c2f36';
  }
  // chain
  if (!f.chainCut) {
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x + 6, y + 168); ctx.quadraticCurveTo(x + w / 2, y + 208, x + w - 6, y + 168); ctx.stroke();
    ctx.fillStyle = '#c9a24d'; rr(ctx, x + w / 2 - 15, y + 182, 30, 34, 5); ctx.fill();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 182, 11, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#4a3820'; ctx.beginPath(); ctx.arc(x + w / 2, y + 196, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x + 6, y + 168); ctx.quadraticCurveTo(x + 34, y + 216, x + 44, y + 252); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w - 6, y + 168); ctx.quadraticCurveTo(x + w - 30, y + 210, x + w - 40, y + 244); ctx.stroke();
  }
  // key lock plate
  ctx.fillStyle = f.doorUnlocked ? '#3d6e4c' : '#2c2f36';
  rr(ctx, x + w - 52, y + 246, 40, 56, 6); ctx.fill();
  ctx.fillStyle = '#d9d9d9'; ctx.beginPath(); ctx.arc(x + w - 32, y + 266, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x + w - 35, y + 266, 6, 14);
  // bolt
  ctx.fillStyle = '#39404f'; rr(ctx, x + 10, y + 330, w - 20, 18, 4); ctx.fill();
  ctx.fillStyle = f.boltSlid ? '#3d6e4c' : '#9aa3ad';
  rr(ctx, f.boltSlid ? x + 16 : x + w - 66, y + 333, 52, 12, 4); ctx.fill();
}

function paintDesk(ctx, state) {
  const f = state.flags;
  ctx.fillStyle = grad(ctx, 0, 400, 0, 560, [[0, '#5d4030'], [1, '#3a281c']]);
  rr(ctx, 446, 416, 344, 20, 4); ctx.fill();
  ctx.fillRect(462, 436, 312, 104);
  ctx.fillStyle = '#2e1f16'; ctx.fillRect(462, 536, 20, 20); ctx.fillRect(754, 536, 20, 20);
  // drawer front
  ctx.fillStyle = f.drawerOpen ? '#1c130c' : '#4a3428';
  rr(ctx, 540, 452, 170, 62, 4); ctx.fill();
  ctx.strokeStyle = '#241811'; ctx.lineWidth = 3; rr(ctx, 540, 452, 170, 62, 4); ctx.stroke();
  if (f.drawerOpen) {
    ctx.fillStyle = '#6e4c34'; rr(ctx, 532, 500, 186, 26, 3); ctx.fill();
    text(ctx, 'cedar & pencils', 625, 483, 14, '#cbb98a', 'center');
  } else {
    ctx.fillStyle = '#c9a24d'; ctx.beginPath(); ctx.arc(625, 483, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(625, 480, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(623, 480, 4, 8);
  }
  // papers, ink, gears on desk
  ctx.save(); ctx.translate(520, 404); ctx.rotate(-0.08);
  ctx.fillStyle = '#efe3c2'; ctx.fillRect(-34, -12, 68, 26);
  ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-28, -5 + i * 7); ctx.lineTo(24, -5 + i * 7); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#1c2030'; rr(ctx, 596, 392, 20, 24, 3); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3;
  for (const [gx, gy, gr] of [[664, 404, 13], [692, 410, 9]]) {
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * gr, gy + Math.sin(a) * gr);
      ctx.lineTo(gx + Math.cos(a) * (gr + 5), gy + Math.sin(a) * (gr + 5)); ctx.stroke();
    }
  }
  // chair
  ctx.fillStyle = '#33241d';
  rr(ctx, 486, 470, 14, 86, 4); ctx.fill();
  rr(ctx, 470, 462, 52, 14, 4); ctx.fill();
}

function paintSafe(ctx, state, x, y, w, h) {
  const f = state.flags;
  ctx.fillStyle = grad(ctx, x, y, x + w, y + h, [[0, '#39404f'], [1, '#22252e']]);
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = '#12141a'; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 8); ctx.stroke();
  if (f.safeOpen) {
    ctx.fillStyle = '#0b0c10'; rr(ctx, x + 12, y + 12, w - 24, h - 24, 5); ctx.fill();
    ctx.fillStyle = '#4c5262'; rr(ctx, x + w - 16, y + 8, 26, h - 16, 5); ctx.fill();
    text(ctx, 'OPEN', x + w / 2 - 8, y + h / 2, 16, '#7ee2a0', 'center', 'Georgia, serif', 'bold');
  } else {
    ctx.strokeStyle = '#565d6e'; ctx.lineWidth = 2; rr(ctx, x + 10, y + 10, w - 20, h - 20, 6); ctx.stroke();
    // mini keypad
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      ctx.fillStyle = '#171a21'; rr(ctx, x + 22 + c * 26, y + 34 + r * 24, 20, 18, 3); ctx.fill();
      text(ctx, String(r * 3 + c + 1), x + 32 + c * 26, y + 43 + r * 24, 11, '#aeb6c4', 'center');
    }
    ctx.fillStyle = '#0e2a1a'; rr(ctx, x + 22, y + 14, 74, 15, 3); ctx.fill();
    text(ctx, '····', x + 59, y + 22, 12, '#7ee2a0', 'center');
    ctx.fillStyle = '#c9a24d'; ctx.beginPath(); ctx.arc(x + w - 18, y + h / 2, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function paintPlant(ctx) {
  ctx.fillStyle = grad(ctx, 110, 500, 190, 570, [[0, '#a8823c'], [1, '#6e5322']]);
  ctx.beginPath(); ctx.moveTo(112, 504); ctx.lineTo(192, 504); ctx.lineTo(180, 566); ctx.lineTo(124, 566); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6a2f'; ctx.fillRect(106, 492, 92, 16);
  ctx.strokeStyle = '#2e6e4c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const fronds = [[-52, -86], [-30, -108], [0, -118], [32, -104], [56, -80], [-66, -52], [68, -48]];
  for (const [dx, dy] of fronds) {
    ctx.beginPath(); ctx.moveTo(152, 496);
    ctx.quadraticCurveTo(152 + dx * 0.5, 496 + dy * 0.75, 152 + dx, 496 + dy);
    ctx.stroke();
    ctx.strokeStyle = '#3d8a5e'; ctx.lineWidth = 2.5;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const px = 152 + dx * t; const py = 496 + dy * t - 8 * t;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 12, py - 6); ctx.moveTo(px, py); ctx.lineTo(px + 12, py - 6); ctx.stroke();
    }
    ctx.strokeStyle = '#2e6e4c'; ctx.lineWidth = 4;
  }
}

function paintRug(ctx, lifted) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(316, 574); ctx.lineTo(756, 574); ctx.lineTo(796, 640); ctx.lineTo(272, 640); ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#6e2f35'; ctx.fillRect(260, 566, 550, 80);
  ctx.fillStyle = '#7f3a40'; ctx.fillRect(292, 582, 486, 50);
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.5;
  ctx.strokeRect(306, 588, 458, 38);
  ctx.fillStyle = 'rgba(201,162,77,.5)';
  for (let x = 340; x < 750; x += 52) {
    ctx.beginPath(); ctx.moveTo(x, 598); ctx.lineTo(x + 14, 607); ctx.lineTo(x, 616); ctx.lineTo(x - 14, 607); ctx.fill();
  }
  ctx.restore();
  if (lifted) {
    ctx.fillStyle = '#8a4a50';
    ctx.beginPath(); ctx.moveTo(272, 640); ctx.lineTo(356, 640); ctx.lineTo(316, 574); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.moveTo(272, 640); ctx.lineTo(356, 640); ctx.lineTo(330, 606); ctx.closePath(); ctx.fill();
  }
}

function paintLamp(ctx, state) {
  const glow = ctx.createRadialGradient(731, 356, 6, 731, 356, 150);
  glow.addColorStop(0, 'rgba(255,196,110,.5)'); glow.addColorStop(1, 'rgba(255,196,110,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(731, 356, 150, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e5322'; rr(ctx, 712, 386, 38, 12, 4); ctx.fill();
  ctx.fillRect(727, 366, 8, 22);
  ctx.fillStyle = 'rgba(255,220,160,.85)';
  ctx.beginPath(); ctx.moveTo(714, 386); ctx.quadraticCurveTo(710, 340, 731, 330); ctx.quadraticCurveTo(752, 340, 748, 386); ctx.closePath(); ctx.fill();
  const flick = Math.sin(state.elapsed * 9) * 2;
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath(); ctx.moveTo(731, 336 + flick); ctx.quadraticCurveTo(740, 356, 731, 368); ctx.quadraticCurveTo(722, 356, 731, 336 + flick); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.moveTo(731, 346 + flick); ctx.quadraticCurveTo(736, 358, 731, 366); ctx.quadraticCurveTo(726, 358, 731, 346 + flick); ctx.fill();
}

// ---------- HUD + inventory ----------
function paintHud(ctx, state) {
  ctx.fillStyle = grad(ctx, 0, 0, 0, 56, [[0, '#171a26'], [1, '#10121c']]);
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#c9a24d'; ctx.fillRect(0, 54, W, 2);
  text(ctx, 'THE CLOCKMAKER\u2019S VAULT', 22, 28, 19, '#e8d9ae', 'left', 'Georgia, serif', 'bold');
  text(ctx, state.objective, 330, 28, 15.5, '#b9c2d4', 'left');
  // locks pips
  const f = state.flags;
  const locks = [f.chainCut, f.doorUnlocked, f.boltSlid];
  text(ctx, 'LOCKS', 958, 28, 12, '#8a93a8', 'right');
  locks.forEach((open, i) => {
    ctx.fillStyle = open ? '#3d8a5e' : '#4c5262';
    ctx.beginPath(); ctx.arc(978 + i * 26, 28, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, open ? '✓' : String(i + 1), 978 + i * 26, 28, 11, '#fff', 'center', 'Georgia, serif', 'bold');
  });
  text(ctx, `Time ${formatTime(state.elapsed)}`, 1072, 28, 17, '#e8d9ae', 'left', 'Georgia, serif', 'bold');
  text(ctx, `Hints ${state.hintsUsed}/${MAX_HINTS}  [H]`, 1176, 28, 14, '#b9c2d4', 'left');
}

export function inventorySlots(state) {
  return state.inventory.map((item, i) => ({ item, x: 196 + i * 92, y: INV_Y + 8, w: 84, h: 56 }));
}

function paintInventory(ctx, state) {
  ctx.fillStyle = grad(ctx, 0, INV_Y, 0, H, [[0, '#14161f'], [1, '#0c0e14']]);
  ctx.fillRect(0, INV_Y, W, H - INV_Y);
  ctx.fillStyle = '#c9a24d'; ctx.fillRect(0, INV_Y, W, 2);
  text(ctx, 'INVENTORY', 22, INV_Y + 24, 13, '#8a93a8', 'left', 'Georgia, serif', 'bold');
  text(ctx, 'click item, then its target', 22, INV_Y + 48, 12, '#5d6579', 'left');
  if (state.inventory.length === 0) text(ctx, '— empty pockets —', 210, INV_Y + 36, 15, '#5d6579', 'left');
  for (const slot of inventorySlots(state)) {
    const sel = state.selected === slot.item;
    ctx.fillStyle = sel ? '#3d3420' : '#1d2029';
    rr(ctx, slot.x, slot.y, slot.w, slot.h, 8); ctx.fill();
    ctx.strokeStyle = sel ? '#e8c96a' : '#39404f'; ctx.lineWidth = sel ? 3 : 2;
    rr(ctx, slot.x, slot.y, slot.w, slot.h, 8); ctx.stroke();
    drawItemIcon(ctx, slot.item, slot.x + slot.w / 2, slot.y + 24, 0.82);
    text(ctx, ITEMS[slot.item].name, slot.x + slot.w / 2, slot.y + 47, 11.5, sel ? '#ffe9b0' : '#b9c2d4', 'center');
  }
  // message line, right side
  wrap(ctx, state.message, 884, INV_Y + 20, 378, 19, 14.5, '#e8dcc0');
}

function paintHover(ctx, state) {
  if (!state.hover || state.zoom || state.screen !== 'play') return;
  const hs = HOTSPOTS.find((h) => h.id === state.hover);
  if (!hs) return;
  ctx.strokeStyle = 'rgba(232,201,106,.85)'; ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  rr(ctx, hs.x - 4, hs.y - 4, hs.w + 8, hs.h + 8, 8); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 15px Georgia, serif';
  const tw = ctx.measureText(hs.label).width + 24;
  const lx = Math.min(W - tw - 8, Math.max(8, hs.x + hs.w / 2 - tw / 2));
  const ly = Math.max(64, hs.y - 38);
  ctx.fillStyle = 'rgba(14,13,20,.92)'; rr(ctx, lx, ly, tw, 30, 7); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 1.5; rr(ctx, lx, ly, tw, 30, 7); ctx.stroke();
  text(ctx, hs.label, lx + tw / 2, ly + 15, 15, '#ffe9b0', 'center', 'Georgia, serif', 'bold');
}

// ---------- zoom views ----------
function zoomPanel(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(6,5,12,.72)'; ctx.fillRect(0, 56, W, 592);
  ctx.fillStyle = grad(ctx, 0, 110, 0, 610, [[0, '#262a3a'], [1, '#171a26']]);
  rr(ctx, 300, 104, 680, 500, 14); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.5; rr(ctx, 300, 104, 680, 500, 14); ctx.stroke();
  text(ctx, title, 640, 142, 27, '#e8d9ae', 'center', 'Georgia, serif', 'bold');
  if (subtitle) text(ctx, subtitle, 640, 174, 15, '#aeb6c4', 'center');
  text(ctx, 'Esc / click outside to step back', 640, 590, 13, '#7a8296', 'center');
}

export function keypadButtons() {
  const btns = [];
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
  labels.forEach((label, i) => {
    btns.push({ action: label === 'C' || label === '⌫' ? 'clear' : label, label, x: 512 + (i % 3) * 92, y: 288 + Math.floor(i / 3) * 72, w: 80, h: 60 });
  });
  return btns;
}
export function clockButtons() {
  return [
    { action: 'hour-', label: 'Hour −', x: 420, y: 470, w: 96, h: 48 },
    { action: 'hour+', label: 'Hour +', x: 528, y: 470, w: 96, h: 48 },
    { action: 'min-', label: 'Min −5', x: 656, y: 470, w: 96, h: 48 },
    { action: 'min+', label: 'Min +5', x: 764, y: 470, w: 96, h: 48 },
    { action: 'chime', label: 'Ring the chime', x: 520, y: 524, w: 240, h: 40 },
  ];
}
export function doorButtons() {
  return [
    { action: 'chain', label: 'Padlocked chain', x: 392, y: 252, w: 496, h: 74 },
    { action: 'keylock', label: 'Heavy key lock', x: 392, y: 342, w: 496, h: 74 },
    { action: 'bolt', label: 'Sliding bolt', x: 392, y: 432, w: 496, h: 74 },
  ];
}

function paintButton(ctx, b, accent = false) {
  ctx.fillStyle = accent ? '#5d4a1e' : '#2c3040';
  rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
  ctx.strokeStyle = accent ? '#e8c96a' : '#565d6e'; ctx.lineWidth = 2;
  rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h > 50 ? 24 : 17, '#eef0f6', 'center', 'Georgia, serif', 'bold');
}

function paintZoom(ctx, state) {
  const f = state.flags;
  if (state.zoom === 'note') {
    zoomPanel(ctx, 'The clockmaker\u2019s note', 'pencil, hurried, underlined twice');
    ctx.save(); ctx.translate(640, 382); ctx.rotate(-0.015);
    ctx.fillStyle = '#efe3c2'; rr(ctx, -240, -150, 480, 300, 5); ctx.fill();
    ctx.strokeStyle = '#b8a678'; ctx.lineWidth = 2; rr(ctx, -240, -150, 480, 300, 5); ctx.stroke();
    const lines = [
      'If you are reading this, the door',
      'has done what doors do.',
      '',
      'Daylight hides what the waves remember —',
      'shine violet on the seascape.',
      '',
      'Wind my clock to the hour the bell',
      'last rang: seven, and twenty-five past.',
      '',
      'Then chain, key, bolt. In that order.',
      '— E. Vane, clockmaker',
    ];
    lines.forEach((l, i) => text(ctx, l, 0, -118 + i * 24, 19, '#4a3820', 'center', '"Segoe Print", "Bradley Hand", Georgia, serif'));
    ctx.restore();
  } else if (state.zoom === 'painting') {
    const uv = state.selected === 'uvTorch';
    zoomPanel(ctx, uv ? 'The seascape, under violet light' : 'The seascape painting',
      uv ? 'numbers bloom in the waves — hidden in plain sight' : 'grey waves, a lighthouse… select the violet torch and look again');
    paintPainting(ctx, 410, 212, 460, 324, uv);
  } else if (state.zoom === 'keypad') {
    zoomPanel(ctx, 'Floor safe — keypad', 'four digits. The painting knows them.');
    const shakeX = state.shake > 0 ? Math.sin(state.shake * 28) * 7 * state.shake : 0;
    ctx.save(); ctx.translate(shakeX, 0);
    ctx.fillStyle = '#0e2a1a'; rr(ctx, 512, 206, 256, 62, 9); ctx.fill();
    ctx.strokeStyle = state.shake > 0.4 ? '#e25a4a' : '#2e6e4c'; ctx.lineWidth = 2.5; rr(ctx, 512, 206, 256, 62, 9); ctx.stroke();
    const shown = (state.keypad + '····').slice(0, 4).split('').join(' ');
    text(ctx, shown, 640, 238, 36, state.shake > 0.4 ? '#ff9d8a' : '#7ee2a0', 'center', '"Courier New", monospace', 'bold');
    for (const b of keypadButtons()) paintButton(ctx, b);
    ctx.restore();
    if (state.wrongCodes > 0) text(ctx, `${state.wrongCodes} wrong ${state.wrongCodes === 1 ? 'try' : 'tries'} — each buzz costs score`, 640, 560, 13.5, '#c98a7a', 'center');
  } else if (state.zoom === 'clock') {
    zoomPanel(ctx, 'Grandfather clock — the dial',
      f.crankFitted ? 'set the hands to the hour in the note, then ring' : 'stopped at twelve. It needs winding — a crank handle.');
    clockFace(ctx, 640, 326, 108, f.crankFitted ? state.dialHour : 12, f.crankFitted ? state.dialMinute : 0);
    text(ctx, f.crankFitted ? `${state.dialHour}:${String(state.dialMinute).padStart(2, '0')}` : '12:00 — unwound',
      640, 452, 20, '#ffe9b0', 'center', 'Georgia, serif', 'bold');
    for (const b of clockButtons()) paintButton(ctx, b, b.action === 'chime');
  } else if (state.zoom === 'door') {
    zoomPanel(ctx, 'The vault door — three locks', 'chain, then key, then bolt. Select the tool, click the lock.');
    const rows = [
      { done: f.chainCut, label: f.chainCut ? 'Chain — cut ✓' : 'Padlocked chain — bolt cutters', icon: 'cutters' },
      { done: f.doorUnlocked, label: f.doorUnlocked ? 'Key lock — open ✓' : 'Heavy key lock — iron key', icon: 'ironKey' },
      { done: f.boltSlid, label: f.boltSlid ? 'Bolt — slid ✓' : 'Sliding bolt — bare hands, last', icon: null },
    ];
    doorButtons().forEach((b, i) => {
      ctx.fillStyle = rows[i].done ? '#1e3a2a' : '#2c3040';
      rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
      ctx.strokeStyle = rows[i].done ? '#3d8a5e' : '#8a6a2f'; ctx.lineWidth = 2.5;
      rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
      if (rows[i].icon) drawItemIcon(ctx, rows[i].icon, b.x + 52, b.y + b.h / 2, 1.05);
      text(ctx, `${i + 1}.  ${rows[i].label}`, b.x + b.w / 2 + 24, b.y + b.h / 2, 21, rows[i].done ? '#a8e6c0' : '#eef0f6', 'center', 'Georgia, serif', 'bold');
    });
    if (state.selected) text(ctx, `In hand: ${ITEMS[state.selected].name}`, 640, 226, 16, '#ffe9b0', 'center');
  }
}

// ---------- title / win ----------
function paintTitle(ctx, state) {
  paintRoom(ctx, { ...state, screen: 'play', hover: null, zoom: null });
  paintHud(ctx, state); paintInventory(ctx, state);
  ctx.fillStyle = 'rgba(8,7,16,.62)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(16,15,26,.88)'; rr(ctx, 290, 128, 700, 452, 18); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3; rr(ctx, 290, 128, 700, 452, 18); ctx.stroke();
  text(ctx, 'THE CLOCKMAKER\u2019S', 640, 196, 46, '#e8d9ae', 'center', 'Georgia, serif', 'bold');
  text(ctx, 'V A U L T', 640, 252, 58, '#ffe9b0', 'center', 'Georgia, serif', 'bold');
  text(ctx, 'one room · three locks · a clue in plain sight', 640, 300, 18, '#aeb6c4', 'center');
  const lines = [
    'The vault door has clicked shut behind you.',
    'Search the room, gather what the clockmaker hid,',
    'and work the chain, the key and the bolt — in that order.',
    '',
    'Mouse: click to search & use   ·   H: hint   ·   Esc: step back',
    '1–7: select inventory item   ·   I: inventory   ·   R: restart',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 348 + i * 27, 16.5, '#d8dce8', 'center'));
  ctx.fillStyle = '#5d4a1e'; rr(ctx, 520, 506, 240, 52, 10); ctx.fill();
  ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 2.5; rr(ctx, 520, 506, 240, 52, 10); ctx.stroke();
  text(ctx, 'Begin the escape', 640, 532, 20, '#ffe9b0', 'center', 'Georgia, serif', 'bold');
}
export const TITLE_BUTTON = { x: 520, y: 506, w: 240, h: 52 };
export const WIN_BUTTON = { x: 520, y: 520, w: 240, h: 52 };

function paintWin(ctx, state) {
  paintRoom(ctx, { ...state, screen: 'play', hover: null, zoom: null });
  paintHud(ctx, state); paintInventory(ctx, state);
  // open door light
  const g = grad(ctx, 1112, 0, 880, 0, [[0, 'rgba(255,230,170,.75)'], [1, 'rgba(255,230,170,0)']]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(1112, 110); ctx.lineTo(1252, 96); ctx.lineTo(1252, 544); ctx.lineTo(860, 648); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(8,7,16,.45)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(16,15,26,.9)'; rr(ctx, 320, 120, 640, 470, 18); ctx.fill();
  ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 3; rr(ctx, 320, 120, 640, 470, 18); ctx.stroke();
  text(ctx, 'YOU ESCAPED', 640, 182, 48, '#ffe9b0', 'center', 'Georgia, serif', 'bold');
  text(ctx, 'cold night air, rooftops, freedom — the clock ticks on without you', 640, 228, 16, '#aeb6c4', 'center');
  const rows = [
    ['Time', formatTime(state.elapsed)],
    ['Hints used', `${state.hintsUsed} / ${MAX_HINTS}`],
    ['Wrong codes', String(state.wrongCodes)],
    ['Moves', String(state.moves)],
    ['Score', String(scoreOf(state))],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 470, 282 + i * 38, 19, '#aeb6c4', 'left');
    text(ctx, v, 810, 282 + i * 38, 19, '#eef0f6', 'right', 'Georgia, serif', 'bold');
  });
  text(ctx, gradeOf(state), 640, 486, 24, '#7ee2a0', 'center', 'Georgia, serif', 'bold');
  ctx.fillStyle = '#5d4a1e'; rr(ctx, WIN_BUTTON.x, WIN_BUTTON.y, WIN_BUTTON.w, WIN_BUTTON.h, 10); ctx.fill();
  ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 2.5; rr(ctx, WIN_BUTTON.x, WIN_BUTTON.y, WIN_BUTTON.w, WIN_BUTTON.h, 10); ctx.stroke();
  text(ctx, 'Play again  [R]', 640, WIN_BUTTON.y + 26, 19, '#ffe9b0', 'center', 'Georgia, serif', 'bold');
}

export function paint(ctx, state) {
  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, W, H);
  if (state.screen === 'title') { paintTitle(ctx, state); return; }
  if (state.screen === 'win') { paintWin(ctx, state); return; }
  paintRoom(ctx, state);
  paintHud(ctx, state);
  paintInventory(ctx, state);
  paintHover(ctx, state);
  if (state.zoom) paintZoom(ctx, state);
}
