// Screenshot scenes behind ?shot=cover|keypad|clock|win. Each one plays the
// real rules forward from a fresh state along the intended solution, so a
// screenshot is a frame the game genuinely reaches — never a mock-up.
import { SOLUTION, applyStep, createState, startGame } from './state.js';

function play(state, steps) {
  for (const step of steps) applyStep(state, step);
  return state;
}

/** Return a state staged for the named screenshot. */
export function stageShot(name) {
  const state = createState();
  startGame(state);
  if (name === 'keypad') {
    // Up to the painting reveal, then open the safe keypad mid-entry.
    play(state, SOLUTION.slice(0, 10));
    applyStep(state, ['hotspot', 'safe']);
    applyStep(state, ['zoom', '7']);
    applyStep(state, ['zoom', '3']);
    state.elapsed = 214;
    return state;
  }
  if (name === 'clock') {
    // Safe open, crank fitted, dial turned part-way to 7:25.
    play(state, SOLUTION.slice(0, 17));
    applyStep(state, ['zoom', 'hour-']);
    applyStep(state, ['zoom', 'hour-']);
    applyStep(state, ['zoom', 'hour-']);
    applyStep(state, ['zoom', 'hour-']);
    applyStep(state, ['zoom', 'hour-']);
    applyStep(state, ['zoom', 'min+']);
    applyStep(state, ['zoom', 'min+']);
    applyStep(state, ['zoom', 'min+']);
    state.elapsed = 342;
    return state;
  }
  if (name === 'win') {
    play(state, SOLUTION);
    state.elapsed = 391;
    return state;
  }
  // cover: mid-game room — drawer open, note + torch in hand, hovering the
  // painting so its label shows; the whole room and inventory in one frame.
  play(state, SOLUTION.slice(0, 7));
  applyStep(state, ['select', 'uvTorch']);
  state.hover = 'painting';
  state.elapsed = 128;
  state.objective = 'Shine the violet torch on the seascape painting.';
  state.message = 'The drawer held a note and a violet torch. The seascape is hiding something.';
  return state;
}
