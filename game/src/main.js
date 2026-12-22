// The Clockmaker's Vault — browser shell: canvas scaling, mouse + keyboard
// input, the frame loop, and sound cues keyed to what the rules just did.
// All rules live in state.js and all painting in render.js; this file only
// translates between the player and those two.
import {
  HOTSPOTS, applyStep, clickHotspot, closeZoom, createState, selectItem,
  startGame, tick, useHint, zoomAction,
} from './state.js';
import {
  H, TITLE_BUTTON, W, WIN_BUTTON, clockButtons, doorButtons, inventorySlots,
  keypadButtons, paint,
} from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = shot ? stageShot(shot) : createState();
let lastMessage = '';

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
}
addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function announce() {
  if (state.message !== lastMessage) {
    lastMessage = state.message;
    status.textContent = state.message;
  }
}

function soundFor(before, after) {
  if (after.screen === 'win' && before.screen !== 'win') return sfx.win();
  if (after.wrongCodes > before.wrongCodes) return sfx.error();
  if (after.inventory.length > before.inventory.length) return sfx.pickup();
  const opened = ['ventOpen', 'drawerOpen', 'safeOpen', 'clockSolved', 'doorUnlocked']
    .some((k) => after.flags[k] && !before.flags[k]);
  if (opened) return after.flags.clockSolved && !before.flags.clockSolved ? sfx.chime() : sfx.unlock();
  if (after.flags.chainCut && !before.flags.chainCut) return sfx.snap();
  if (after.zoom === 'keypad' && before.zoom === 'keypad') return sfx.key();
  return sfx.click();
}

function act(fn) {
  const before = JSON.parse(JSON.stringify(state));
  fn();
  soundFor(before, state);
  announce();
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  const hs = state.screen === 'play' && !state.zoom
    ? HOTSPOTS.find((h) => inside(p, h)) : null;
  state.hover = hs ? hs.id : null;
  canvas.style.cursor = hs || state.zoom || state.screen !== 'play' ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGame(event);
  if (state.screen === 'title') {
    if (inside(p, TITLE_BUTTON)) act(() => startGame(state));
    return;
  }
  if (state.screen === 'win') {
    if (inside(p, WIN_BUTTON)) { state = createState(); startGame(state); announce(); }
    return;
  }
  // inventory first — it works even inside a zoom (door locks need it)
  const slot = inventorySlots(state).find((s) => inside(p, s));
  if (slot) { act(() => selectItem(state, slot.item)); return; }
  if (state.zoom) {
    const buttons = state.zoom === 'keypad' ? keypadButtons()
      : state.zoom === 'clock' ? clockButtons()
        : state.zoom === 'door' ? doorButtons() : [];
    const b = buttons.find((btn) => inside(p, btn));
    if (b) { act(() => zoomAction(state, b.action)); return; }
    if (p.x < 300 || p.x > 980 || p.y < 104 || p.y > 604) act(() => closeZoom(state));
    return;
  }
  const hs = HOTSPOTS.find((h) => inside(p, h));
  if (hs) act(() => clickHotspot(state, hs.id));
});

addEventListener('keydown', (event) => {
  const k = event.key;
  if (state.screen === 'title' && (k === 'Enter' || k === ' ')) { act(() => startGame(state)); return; }
  if (k === 'r' || k === 'R') { state = createState(); startGame(state); announce(); return; }
  if (state.screen !== 'play') return;
  if (k === 'Escape') { act(() => closeZoom(state)); return; }
  if (k === 'h' || k === 'H') { act(() => { useHint(state); sfx.hint(); }); return; }
  if (k === 'i' || k === 'I') {
    const first = state.inventory[0];
    act(() => { state.message = first ? `Inventory: ${state.inventory.length} item(s). Number keys 1–7 select; selected items glow gold.` : 'Your pockets are empty. Search the room.'; });
    return;
  }
  if (/^[1-7]$/.test(k)) {
    const item = state.inventory[Number(k) - 1];
    if (item) act(() => selectItem(state, item));
    return;
  }
  if (state.zoom === 'keypad' && /^[0-9]$/.test(k)) { act(() => zoomAction(state, k)); return; }
  if (state.zoom === 'keypad' && k === 'Backspace') { act(() => zoomAction(state, 'clear')); }
});

// Exposed for curious players (and honest testing) in the console.
window.vault = { get state() { return state; }, applyStep, SOLUTION_HINT: 'rug → vent → drawer → painting → safe → clock → door' };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) tick(state, dt);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  paint(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();
