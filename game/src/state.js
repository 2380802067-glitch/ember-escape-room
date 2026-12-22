// The Clockmaker's Vault — pure game state and puzzle logic.
// No DOM, no canvas, no audio here: every rule is a function over plain data,
// so the whole escape can be driven (and tested) headlessly, and the
// screenshot scenes in shots.js play the real rules forward instead of
// faking a frame.
//
// The chain (eight links, three locks on the door):
//   rug -> screwdriver -> vent -> brass key -> desk drawer -> note + UV torch
//   -> seascape painting under violet light -> keypad code -> safe
//   -> crank handle + bolt cutters -> grandfather clock dial set to the
//   hour in the note -> iron key -> cut the chain, turn the key,
//   slide the bolt -> out.

export const SAFE_CODE = '7314';
export const CLOCK_HOUR = 7;
export const CLOCK_MINUTE = 25;
export const MAX_HINTS = 5;

export const ITEMS = {
  screwdriver: { name: 'Screwdriver', blurb: 'Flat-head, paint-flecked. Good for screws.' },
  brassKey: { name: 'Brass key', blurb: 'Small, warm from the vent. A drawer key, surely.' },
  note: { name: 'Folded note', blurb: 'The clockmaker\u2019s hand. Click again to read.' },
  uvTorch: { name: 'Violet torch', blurb: 'Shines ultraviolet. Daylight hides things; this finds them.' },
  crank: { name: 'Crank handle', blurb: 'Square socket. It winds something old.' },
  cutters: { name: 'Bolt cutters', blurb: 'Short, heavy, honest. Chains fear them.' },
  ironKey: { name: 'Iron key', blurb: 'Cold and heavy. This is the door.' },
};

export const HOTSPOTS = [
  { id: 'window', label: 'Window — moonlit, barred', x: 70, y: 92, w: 196, h: 268 },
  { id: 'bookshelf', label: 'Bookshelf', x: 296, y: 96, w: 168, h: 330 },
  { id: 'painting', label: 'Seascape painting', x: 500, y: 104, w: 252, h: 178 },
  { id: 'vent', label: 'Vent grille', x: 800, y: 96, w: 118, h: 74 },
  { id: 'clock', label: 'Grandfather clock', x: 948, y: 84, w: 132, h: 452 },
  { id: 'door', label: 'Vault door — three locks', x: 1112, y: 96, w: 140, h: 448 },
  { id: 'desk', label: 'Desk & drawer', x: 452, y: 400, w: 330, h: 150 },
  { id: 'safe', label: 'Floor safe — keypad', x: 806, y: 428, w: 118, h: 118 },
  { id: 'plant', label: 'Fern in a brass pot', x: 96, y: 430, w: 110, h: 140 },
  { id: 'rug', label: 'Worn rug', x: 300, y: 566, w: 470, h: 74 },
  { id: 'lamp', label: 'Oil lamp', x: 700, y: 330, w: 62, h: 76 },
];

const HINTS = [
  'Something flat is hiding where feet have worn the rug thin. Lift a corner.',
  'Four screws hold the vent grille. You already own the tool for them — select it, then click the vent.',
  'The brass key fits the desk drawer. The clockmaker left more than paper inside.',
  'Shine the violet torch on the seascape. Paint remembers what daylight was told to forget.',
  'The safe wants four digits. The clock wants its crank, and the hour the note names: seven, twenty-five past.',
];

export function createState() {
  return {
    screen: 'title', // title | play | win
    zoom: null, // null | note | painting | keypad | clock | door
    inventory: [],
    selected: null,
    flags: {
      rugLifted: false, ventOpen: false, drawerOpen: false, codeSeen: false,
      safeOpen: false, crankFitted: false, clockSolved: false,
      chainCut: false, doorUnlocked: false, boltSlid: false,
    },
    keypad: '',
    keypadError: 0, // timestamp-ish counter the renderer shakes on
    wrongCodes: 0,
    dialHour: 12,
    dialMinute: 0,
    hintsUsed: 0,
    hintText: '',
    message: 'The vault door clicks shut behind you. Three locks. One room. Find a way out.',
    objective: 'Search the room. Click anything that catches your eye.',
    elapsed: 0,
    moves: 0,
    hover: null,
    shake: 0,
    flash: 0,
  };
}

function say(state, message, objective) {
  state.message = message;
  if (objective) state.objective = objective;
  return state;
}

function give(state, item) {
  if (!state.inventory.includes(item)) state.inventory.push(item);
}

function consumeSelected(state, item) {
  if (state.selected === item) state.selected = null;
}

export function startGame(state) {
  state.screen = 'play';
  state.elapsed = 0;
  return say(state, 'Locked in the clockmaker\u2019s vault. The moon is up; the shop bell is silent. Search the room.');
}

export function tick(state, dt) {
  if (state.screen === 'play') state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);
  return state;
}

export function selectItem(state, item) {
  if (!state.inventory.includes(item)) return state;
  if (item === 'note') {
    state.zoom = 'note';
    return say(state, 'You unfold the note. The handwriting leans like it was written in a hurry.');
  }
  state.selected = state.selected === item ? null : item;
  const it = ITEMS[item];
  return say(state, state.selected ? `${it.name} in hand. ${it.blurb}` : `${it.name} put away.`);
}

export function useHint(state) {
  if (state.screen !== 'play') return state;
  if (state.hintsUsed >= MAX_HINTS) {
    state.hintText = 'No hints left — the room has told you everything it will.';
    return say(state, state.hintText);
  }
  // Point at the earliest unsolved link, so a hint is never wasted on
  // something already done.
  const f = state.flags;
  let idx = 0;
  if (f.rugLifted) idx = 1;
  if (f.ventOpen) idx = 2;
  if (f.drawerOpen) idx = 3;
  if (f.codeSeen) idx = 4;
  state.hintsUsed += 1;
  state.hintText = HINTS[idx];
  return say(state, `Hint ${state.hintsUsed}/${MAX_HINTS}: ${state.hintText}`);
}

/** Click a room hotspot. `selected` item is used implicitly where it fits. */
export function clickHotspot(state, id) {
  if (state.screen !== 'play' || state.zoom) return state;
  state.moves += 1;
  const f = state.flags;
  const sel = state.selected;
  switch (id) {
    case 'rug':
      if (!f.rugLifted) {
        f.rugLifted = true;
        give(state, 'screwdriver');
        return say(state, 'Under the rug\u2019s worn corner: a flat-head screwdriver, hidden in plain sight.', 'Find what the screwdriver opens.');
      }
      return say(state, 'Just dust and floorboards now.');
    case 'vent':
      if (f.ventOpen) return say(state, 'The vent is empty but for warm air and one bent screw.');
      if (sel === 'screwdriver') {
        f.ventOpen = true;
        give(state, 'brassKey');
        consumeSelected(state, 'screwdriver');
        return say(state, 'Four screws out. Taped inside the duct: a small brass key.', 'A brass key — try the desk drawer.');
      }
      return say(state, 'A vent grille, held by four flat-head screws. You need a tool, selected in hand.');
    case 'desk':
      if (f.drawerOpen) return say(state, 'The drawer holds pencils, string, and the smell of cedar.');
      if (sel === 'brassKey') {
        f.drawerOpen = true;
        give(state, 'note');
        give(state, 'uvTorch');
        consumeSelected(state, 'brassKey');
        return say(state, 'The drawer sighs open: a folded note and a violet torch.', 'Read the note (click it in your inventory).');
      }
      return say(state, 'The desk drawer is locked. A small keyhole, brass-rimmed.');
    case 'painting':
      state.zoom = 'painting';
      if (sel === 'uvTorch') {
        f.codeSeen = true;
        return say(state, 'Violet light rakes the canvas — and numbers bloom in the waves.', 'Four digits. The floor safe has a keypad.');
      }
      return say(state, 'A seascape: grey waves, a lighthouse, no signature. Something feels painted over.');
    case 'safe':
      if (f.safeOpen) return say(state, 'The safe stands open and empty. It did its job.');
      state.zoom = 'keypad';
      state.keypad = '';
      return say(state, 'A floor safe with a four-digit keypad. The buttons are worn unevenly.');
    case 'clock':
      state.zoom = 'clock';
      if (f.clockSolved) return say(state, 'The clock ticks contentedly at 7:25. Its little door hangs open.');
      if (sel === 'crank' && !f.crankFitted) {
        f.crankFitted = true;
        consumeSelected(state, 'crank');
        return say(state, 'The crank seats into the clock\u2019s side with a clunk. Now set the hands — the note named the hour.', 'Set the dial to 7:25, then ring the chime.');
      }
      return say(state, f.crankFitted
        ? 'The crank is fitted. Set the hands to the hour in the note, then ring.'
        : 'A grandfather clock, stopped at twelve. A square socket waits on its side — something winds it.');
    case 'door':
      state.zoom = 'door';
      return say(state, doorStatus(state));
    case 'bookshelf':
      return say(state, 'Horology, tide tables, a cookbook with a broken spine. One spine is blank — but it is only blank.');
    case 'window':
      return say(state, 'Iron bars, moonlight, rooftops. The glass is thick and the drop is unkind.');
    case 'plant':
      return say(state, 'A fern, thriving on neglect. Nothing in the soil but soil.');
    case 'lamp':
      state.flash = 1;
      return say(state, 'The oil lamp flares, steadies. Shadows lean the other way for a moment.');
    default:
      return state;
  }
}

export function doorStatus(state) {
  const f = state.flags;
  const locks = [
    f.chainCut ? 'chain cut' : 'a padlocked chain',
    f.doorUnlocked ? 'key turned' : 'a heavy key lock',
    f.boltSlid ? 'bolt slid' : 'a sliding bolt, rusted stiff',
  ];
  return `Three locks: ${locks.join(', ')}. ${f.chainCut && f.doorUnlocked && !f.boltSlid ? 'Only the bolt remains — slide it.' : 'Work them in order: chain, key, bolt.'}`;
}

/** Actions inside zoom views: keypad digits, dial turns, door locks. */
export function zoomAction(state, action) {
  const f = state.flags;
  state.moves += 1;
  if (state.zoom === 'keypad') {
    if (action === 'clear') { state.keypad = ''; return say(state, 'Keypad cleared.'); }
    if (/^[0-9]$/.test(action) && state.keypad.length < 4) {
      state.keypad += action;
      if (state.keypad.length === 4) {
        if (state.keypad === SAFE_CODE) {
          f.safeOpen = true;
          give(state, 'crank');
          give(state, 'cutters');
          state.zoom = null;
          state.flash = 1;
          return say(state, 'Clunk. The safe opens: a crank handle and bolt cutters, laid out like a promise.', 'Wind the grandfather clock — crank in hand, click the clock.');
        }
        state.wrongCodes += 1;
        state.keypadError += 1;
        state.shake = 1;
        state.keypad = '';
        return say(state, 'A flat buzz. Wrong code. The painting knows the right one.');
      }
      return state;
    }
    return state;
  }
  if (state.zoom === 'clock') {
    if (!f.crankFitted) return say(state, 'The hands will not move. The clock needs winding first — a crank, in its side socket.');
    if (action === 'hour+') state.dialHour = state.dialHour % 12 + 1;
    else if (action === 'hour-') state.dialHour = state.dialHour === 1 ? 12 : state.dialHour - 1;
    else if (action === 'min+') state.dialMinute = (state.dialMinute + 5) % 60;
    else if (action === 'min-') state.dialMinute = (state.dialMinute + 55) % 60;
    else if (action === 'chime') {
      if (state.dialHour === CLOCK_HOUR && state.dialMinute === CLOCK_MINUTE) {
        f.clockSolved = true;
        give(state, 'ironKey');
        state.zoom = null;
        state.flash = 1;
        return say(state, 'Seven chimes roll through the room — and a hidden door in the clock clicks open. An iron key!', 'The door: cut the chain, turn the key, slide the bolt.');
      }
      state.shake = 1;
      return say(state, `The clock wheezes at ${state.dialHour}:${String(state.dialMinute).padStart(2, '0')} and refuses. The note said seven, twenty-five past.`);
    }
    return say(state, `Hands at ${state.dialHour}:${String(state.dialMinute).padStart(2, '0')}.`);
  }
  if (state.zoom === 'door') {
    if (action === 'chain') {
      if (f.chainCut) return say(state, 'The chain hangs in two pieces.');
      if (state.selected === 'cutters') {
        f.chainCut = true;
        consumeSelected(state, 'cutters');
        state.flash = 1;
        return say(state, 'The cutters bite; the chain snaps with a crack like ice. One lock down.', 'Now the key lock — iron key in hand.');
      }
      return say(state, 'A padlocked chain. Select the bolt cutters, then click the chain.');
    }
    if (action === 'keylock') {
      if (f.doorUnlocked) return say(state, 'The key lock is open.');
      if (!f.chainCut) return say(state, 'The chain holds the door fast; the key lock can wait its turn.');
      if (state.selected === 'ironKey') {
        f.doorUnlocked = true;
        consumeSelected(state, 'ironKey');
        state.flash = 1;
        return say(state, 'The iron key turns like it remembers you. Two locks down.', 'Slide the bolt.');
      }
      return say(state, 'A heavy key lock. Select the iron key, then click it.');
    }
    if (action === 'bolt') {
      if (!f.chainCut || !f.doorUnlocked) return say(state, 'The bolt is rusted stiff and the door is still held. Chain first, then key.');
      f.boltSlid = true;
      state.screen = 'win';
      state.zoom = null;
      return say(state, 'The bolt screeches back. Cold night air, rooftops, freedom.');
    }
  }
  return state;
}

export function closeZoom(state) {
  state.zoom = null;
  if (state.screen === 'play') state.message = 'Back to the room.';
  return state;
}

export function scoreOf(state) {
  const base = 1000;
  const timePenalty = Math.max(0, Math.floor(state.elapsed) - 120); // two grace minutes, then 1 pt/s
  const hintPenalty = state.hintsUsed * 80;
  const wrongPenalty = state.wrongCodes * 40;
  return Math.max(50, base - timePenalty - hintPenalty - wrongPenalty);
}

export function gradeOf(state) {
  const s = scoreOf(state);
  if (s >= 850) return 'S — Master of the Vault';
  if (s >= 700) return 'A — Clockwork Escape';
  if (s >= 520) return 'B — Out by Moonlight';
  if (s >= 340) return 'C — Scraped Through';
  return 'D — The Room Let You Go';
}

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The intended solution, as data — used by shots.js and the headless test. */
export const SOLUTION = [
  ['hotspot', 'rug'],
  ['select', 'screwdriver'],
  ['hotspot', 'vent'],
  ['select', 'brassKey'],
  ['hotspot', 'desk'],
  ['select', 'note'],
  ['close'],
  ['select', 'uvTorch'],
  ['hotspot', 'painting'],
  ['close'],
  ['hotspot', 'safe'],
  ['zoom', '7'], ['zoom', '3'], ['zoom', '1'], ['zoom', '4'],
  ['select', 'crank'],
  ['hotspot', 'clock'],
  ['zoom', 'hour-'], ['zoom', 'hour-'], ['zoom', 'hour-'], ['zoom', 'hour-'], ['zoom', 'hour-'],
  ['zoom', 'min+'], ['zoom', 'min+'], ['zoom', 'min+'], ['zoom', 'min+'], ['zoom', 'min+'],
  ['zoom', 'chime'],
  ['select', 'cutters'],
  ['hotspot', 'door'],
  ['zoom', 'chain'],
  ['select', 'ironKey'],
  ['zoom', 'keylock'],
  ['zoom', 'bolt'],
];

export function applyStep(state, step) {
  const [kind, arg] = step;
  if (kind === 'hotspot') return clickHotspot(state, arg);
  if (kind === 'select') return selectItem(state, arg);
  if (kind === 'zoom') return zoomAction(state, arg);
  if (kind === 'close') return closeZoom(state);
  if (kind === 'hint') return useHint(state);
  return state;
}
