// Game time. A turn has five phases (D.6.9); a tick numbers the phases from the start of the game,
// so that "ready again after five phases" is one subtraction.

export const PHASES_PER_TURN = 5;

/** `time` is { turn, phase }, both counted from 1. */
export const tickOf = ({ turn, phase }) => (turn - 1) * PHASES_PER_TURN + phase;

export const timeOf = (tick) => ({
  turn: Math.floor((tick - 1) / PHASES_PER_TURN) + 1,
  phase: ((tick - 1) % PHASES_PER_TURN) + 1,
});
