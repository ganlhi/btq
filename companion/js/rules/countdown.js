// Work that is ordered in one turn and takes effect some turns later (D.8.1, D.9.2, N.1.6, O.1.2).
// A change in hand is { …, effectiveTurn }: the first turn in which it counts.

/** `time` is { turn, phase }. Work that takes two turns, ordered in turn 4, is effective in turn 6. */
export const effectiveTurnAfter = (time, turns) => time.turn + turns;

/** True at the end of `turn` when the change in hand counts from the next turn. */
export const takesEffectAfter = (change, turn) => Boolean(change) && change.effectiveTurn <= turn + 1;
