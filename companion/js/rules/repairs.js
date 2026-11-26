// Tasks the crew is set to after damage: cutting mast wreckage free (E.2.8), repairing the wheel at sea
// (H.1.9) and jury rigging a lost mast (E.3.1, gap Q10). A task is { type, mast, turnsLeft }; it counts
// the turn it is started in and is done when progressTasks brings turnsLeft to 0 at the end of a turn.

import { currentQuality } from './boarding-state.js';
import { CENTRE_LINE } from './damage-tables.js';
import { diceFrom } from './dice.js';
import { isMastLost, mastPlan } from './sail-plan.js';

export const CLEAR_WRECKAGE = 'clearWreckage';
export const REPAIR_WHEEL = 'repairWheel';
export const JURY_RIG = 'juryRig';

const SEASONED_QUALITIES = ['crack', 'experienced'];
const LONG_TASK_TURNS = 5;
const LONG_TASK_TURNS_INEXPERIENCED = 10;
const WRECKAGE_DIE = 6;
const WRECKAGE_TURNS_INEXPERIENCED = 2;
const WRECKAGE_TURNS_CENTRE_LINE = 1;

const isSeasoned = ({ ship, state, time, rules }) => (
  SEASONED_QUALITIES.includes(currentQuality(ship, state, time.turn, rules)));

const hasTask = (state, type, mast) => state.tasks.some((task) => task.type === type && task.mast === mast);

const withTask = (state, task) => ({ tasks: [...state.tasks, task] });

// ---- Clearing wreckage: input { rules, time, ship, state, mast }, roll 'wreckage' (d6) ----

export const wreckageClearingRollsNeeded = (input, rolls = {}) => clearWreckage(input, rolls).needed;

export function resolveWreckageClearing(input, rolls = {}) {
  const { needed, ...result } = clearWreckage(input, rolls);
  return { ...result, complete: needed.length === 0 };
}

function clearWreckage(input, rolls) {
  const { ship, state, mast } = input;
  const wreckage = state.wreckage.find((entry) => entry.mast === mast);
  if (!wreckage) throw new Error(`No wreckage of the ${mast} to clear`);
  if (hasTask(state, CLEAR_WRECKAGE, mast)) throw new Error(`The ${mast} wreckage is already being cleared`);

  const dice = diceFrom(rolls);
  const roll = dice.roll({ key: 'wreckage', label: `Turns to cut the ${mast} free`, die: WRECKAGE_DIE });
  if (roll === undefined) return { needed: dice.needed, working: [], changes: {}, summary: '' };

  const extras = [
    !isSeasoned(input) && { turns: WRECKAGE_TURNS_INEXPERIENCED, text: 'inexperienced crew' },
    wreckage.fell === CENTRE_LINE && { turns: WRECKAGE_TURNS_CENTRE_LINE, text: 'fouled along the centre line' },
  ].filter(Boolean);
  const turnsLeft = roll + extras.reduce((sum, { turns }) => sum + turns, 0);
  const sum = [`d6 ${roll}`, ...extras.map(({ turns, text }) => `${turns} (${text})`)].join(' + ');
  return {
    needed: dice.needed,
    working: [{ text: `turns to cut the ${mast} free = ${sum} = ${turnsLeft}`, rule: 'E.2.8' }],
    changes: { [ship.id]: withTask(state, { type: CLEAR_WRECKAGE, mast, turnsLeft }) },
    summary: `${ship.name} starts cutting her ${mast} free: ${turnsLeft} turns`,
    turnsLeft,
  };
}

// ---- Wheel repair and jury rig: no dice ----

/** `input` is { rules, time, ship, state }. */
export function resolveWheelRepairStart(input) {
  const { ship, state } = input;
  if (!state.wheelLost) throw new Error('The wheel is not shot away');
  if (hasTask(state, REPAIR_WHEEL, null)) throw new Error('The wheel is already being repaired');
  const turnsLeft = longTaskTurns(input);
  return {
    working: [{ text: `wheel repaired at sea in ${turnsLeft} turns`, rule: 'H.1.9' }],
    changes: { [ship.id]: withTask(state, { type: REPAIR_WHEEL, mast: null, turnsLeft }) },
    summary: `${ship.name} starts repairing her wheel: ${turnsLeft} turns`,
    turnsLeft,
  };
}

/** `input` is { rules, time, ship, state, mast }: `mast` names a mast that has lost all its sections. */
export function resolveJuryRigStart(input) {
  const { ship, state, mast } = input;
  const lostMast = mastPlan(ship.sails)?.find((entry) => entry.isMast && entry.name === mast);
  if (!lostMast || !isMastLost(lostMast, state.mastSectionsLost)) throw new Error(`The ${mast} is not lost`);
  if (state.juryRiggedMasts.includes(mast)) throw new Error(`The ${mast} is already jury rigged`);
  if (hasTask(state, JURY_RIG, mast)) throw new Error(`The ${mast} is already being jury rigged`);
  const turnsLeft = longTaskTurns(input);
  return {
    working: [{ text: `jury mast stepped on the ${mast} stub in ${turnsLeft} turns`, rule: 'E.3.1' }],
    changes: { [ship.id]: withTask(state, { type: JURY_RIG, mast, turnsLeft }) },
    summary: `${ship.name} starts jury rigging her ${mast}: ${turnsLeft} turns`,
    turnsLeft,
  };
}

const longTaskTurns = (input) => (isSeasoned(input) ? LONG_TASK_TURNS : LONG_TASK_TURNS_INEXPERIENCED);

// ---- End of turn ----

const COMPLETIONS = {
  [CLEAR_WRECKAGE]: (state, { mast }) => ({
    fields: { wreckage: state.wreckage.filter((entry) => entry.mast !== mast) },
    text: `the ${mast} wreckage is cut free`,
    rule: 'E.2.8',
  }),
  [REPAIR_WHEEL]: () => ({ fields: { wheelLost: false }, text: 'the wheel is repaired', rule: 'H.1.9' }),
  [JURY_RIG]: (state, { mast }) => ({
    fields: { juryRiggedMasts: [...state.juryRiggedMasts, mast] },
    text: `the ${mast} is jury rigged and counts as one sail`,
    rule: 'E.3.1',
  }),
};

/** One turn of work on every task of a ship. Returns { fields, working }: the state fields to change. */
export function progressTasks(state) {
  if (state.tasks.length === 0) return { fields: {}, working: [] };
  const worked = state.tasks.map((task) => ({ ...task, turnsLeft: task.turnsLeft - 1 }));
  let fields = { tasks: worked.filter((task) => task.turnsLeft > 0) };
  const working = [];
  for (const task of worked.filter((entry) => entry.turnsLeft === 0)) {
    const done = COMPLETIONS[task.type]({ ...state, ...fields }, task);
    fields = { ...fields, ...done.fields };
    working.push({ text: done.text, rule: done.rule });
  }
  return { fields, working };
}
