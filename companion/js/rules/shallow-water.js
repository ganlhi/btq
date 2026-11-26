// Shallow water, grounding, anchors and springs (rules/core/shallow-water-and-anchoring.md, J).
//
// One piece of anchor work is in hand at a time, in `anchorWork`: { type, turnsLeft, crewPct, heading? }.
// Like the repairs it counts the turn it is ordered in, and it is done when anchoringAtEndOfTurn brings
// turnsLeft to 0. Kedging off is the exception: at 0 it waits for its result roll (J.3.4).
// Depths are in fathoms.

import { SHIP_CLASSES as CLASS_TABLE } from '../../../shared/tables.js';
import { currentQuality } from './boarding-state.js';
import { COMPASS_POINTS } from './compass.js';
import { headingAfter } from './orders.js';
import { roundHalfUp } from './ship-stats.js';

export const SHALLOW_WATER = 'J';

export const DROP_ANCHOR = 'dropAnchor';
export const WEIGH_ANCHOR = 'weighAnchor';
export const CUT_CABLE = 'cutCable';
export const RIG_SPRINGS = 'rigSprings';
export const PIVOT_ON_SPRINGS = 'pivotOnSprings';
export const KEDGE_OFF = 'kedgeOff';

export const MAX_PIVOT_POINTS = COMPASS_POINTS.length / 2;

const ANCHOR_WORK_CREW_PCT = 20;
const CABLE_CUTTING_CREW_PCT = 5;
const SEASONED_QUALITIES = ['crack', 'experienced'];

const WEIGH_TURNS = { seasoned: 3, unseasoned: 5 };
const SPRING_RIGGING_TURNS = { seasoned: 2, unseasoned: 4 };
const WARP_TURNS = { seasoned: 5, unseasoned: 10 };
const FULL_PIVOT_TURNS = 3;
// Kedging off, before the warping (J.3.2).
const BOAT_LAUNCH_TURNS = 1;
const ROWING_OUT_TURNS = 3;
const ANCHOR_LAYING_TURNS = 1;
const BOAT_WORK_TURNS = BOAT_LAUNCH_TURNS + ROWING_OUT_TURNS + ANCHOR_LAYING_TURNS;
const FREED_UP_TO = 60;
const PERCENT_DIE = 100;
const KEDGING_ROLL = 'kedgeOff';

const LEAD_INTERVAL_TURNS = 3;

// The companion's class names against the rows of the shared class table (J.1.2). A class that is not
// listed has no minimum depth in the wiki: the players give it.
const DEPTH_ROW_BY_CLASS = {
  '1st rate': '1st rate',
  '2nd rate': '2nd rate',
  '3rd rate': '3rd rate',
  '4th rate': '4th rate',
  '5th rate': '5th rate',
  '6th rate': '6th rate',
  'Sloop / corvette': 'Sloop, corvette',
  Brig: 'Brig / snow',
  'Schooner (double topsail)': 'Schooner',
  'Schooner (single topsail)': 'Schooner',
  Cutter: 'Cutter',
  Gunboat: 'Gunboat',
};

export function initialAnchoringState() {
  return {
    isAnchored: false,
    isAground: false,
    anchorWork: null,
    springsRigged: false,
    // J.8.3: an anchor left on the bottom is replaced in port only.
    anchorsLost: 0,
    lastLeadTurn: 0,
  };
}

/** A ship at anchor or aground does not move under sail (J.2.2, J.6.2). */
export const isHeldFast = (state) => state.isAnchored || state.isAground;

/** Men the anchor work in hand keeps from other duties, from the original complement (J.3.1, J.6.3, J.7.3). */
export function anchorWorkCrew(ship, state) {
  return state.anchorWork ? crewShare(ship, state.anchorWork.crewPct) : 0;
}

/** The anchor work in hand in words, or null: "weighing anchor, 2 turns left". */
export function anchorWorkText(state) {
  const work = state.anchorWork;
  if (!work) return null;
  if (isAwaitingKedgingRoll(work)) return `${WORKS[work.type].doing}: result roll due`;
  return `${WORKS[work.type].doing}, ${turnsText(work.turnsLeft)} left`;
}

// ---- Depths and grounding (J.1, J.2) ----

/** The least depth that floats a ship of the class (J.1.2), or null when the wiki gives none. */
export function minimumDepth(className) {
  const row = CLASS_TABLE.find((entry) => entry.name === DEPTH_ROW_BY_CLASS[className]);
  if (!row) return null;
  // The brig and snow share a row, "2 / –": the first value is the brig's.
  return Number(row.depth.split(' / ')[0].replace('½', '.5'));
}

/**
 * The ship enters water of a known depth. `input` is { ship, state, depth, minimumDepth? }: minimumDepth
 * is only read for a class the wiki gives no depth for. No dice.
 */
export function resolveShallowWater(input) {
  const { ship, state, depth } = input;
  if (state.isAground) throw new Error(`${ship.name} is already aground`);
  const needed = depthNeeded(input);
  const aground = depth < needed;
  return {
    working: [{ text: depthText(ship, depth, needed), rule: aground ? 'J.2.1' : 'J.1.2' }],
    changes: aground ? { [ship.id]: { isAground: true } } : {},
    summary: aground
      ? `${ship.name} runs aground in ${fathoms(depth)}.`
      : `${ship.name} floats in ${fathoms(depth)}.`,
    aground,
  };
}

/** A grounded ship comes off without kedging: towed off or lifted by the tide (J.2.2). No dice. */
export function resolveRefloating({ ship, state }) {
  if (!state.isAground) throw new Error(`${ship.name} is not aground`);
  return {
    working: [{ text: 'towed off or floated by the tide: no longer aground', rule: 'J.2.2' }],
    changes: { [ship.id]: { isAground: false, anchorWork: null } },
    summary: `${ship.name} is afloat again.`,
  };
}

function depthNeeded({ ship, minimumDepth: givenDepth }) {
  const needed = minimumDepth(ship.className) ?? givenDepth;
  if (!needed) throw new Error(`The rules give no minimum depth for a ${ship.className}: enter it`);
  return needed;
}

function depthText(ship, depth, needed) {
  const verdict = depth < needed ? 'too shallow, she grounds' : 'she floats';
  return `${fathoms(depth)} of water, a ${ship.className} needs ${fathoms(needed)}: ${verdict}`;
}

// ---- Casting the lead (J.4) ----

/** Why the lead cannot be cast this turn, or null. `input` is { ship, state, time }. */
export function leadCastBlockedReason({ ship, state, time }) {
  const nextCastTurn = state.lastLeadTurn + LEAD_INTERVAL_TURNS;
  const isTooSoon = !isHeldFast(state) && state.lastLeadTurn > 0 && time.turn < nextCastTurn;
  return isTooSoon
    ? `${ship.name} cast the lead in turn ${state.lastLeadTurn}: not again before turn ${nextCastTurn} (J.4.3)`
    : null;
}

/** `input` is { ship, state, time, depth, minimumDepth? }: the depth the umpire gives. No dice. */
export function resolveLeadCast(input) {
  const reason = leadCastBlockedReason(input);
  if (reason) throw new Error(reason);
  const { ship, time, depth } = input;
  const needed = depthNeeded(input);
  return {
    working: [{ text: `the lead takes the turn: ${depthText(ship, depth, needed)}`, rule: 'J.4' }],
    changes: { [ship.id]: { lastLeadTurn: time.turn } },
    summary: `${ship.name} casts the lead: ${fathoms(depth)}.`,
    wouldGround: depth < needed,
  };
}

// ---- Anchor work: each order is { ship, state, time, rules }, no dice ----

export const anchorDropBlockedReason = (input) => workProblem(DROP_ANCHOR, input);
export const resolveAnchorDrop = (input) => startWork(DROP_ANCHOR, input);

export const anchorWeighingBlockedReason = (input) => workProblem(WEIGH_ANCHOR, input);
export const resolveAnchorWeighing = (input) => startWork(WEIGH_ANCHOR, input);

export const cableCuttingBlockedReason = (input) => workProblem(CUT_CABLE, input);
export const resolveCableCutting = (input) => startWork(CUT_CABLE, input);

export const springRiggingBlockedReason = (input) => workProblem(RIG_SPRINGS, input);
export const resolveSpringRigging = (input) => startWork(RIG_SPRINGS, input);

/** `input` also holds `points`, positive to starboard and negative to port, as in a movement order. */
export const springPivotBlockedReason = (input) => workProblem(PIVOT_ON_SPRINGS, input);
export const resolveSpringPivot = (input) => startWork(PIVOT_ON_SPRINGS, input);

export const kedgingOffBlockedReason = (input) => workProblem(KEDGE_OFF, input);

export function resolveKedgingOffStart(input) {
  const start = startWork(KEDGE_OFF, input);
  return { ...start, working: [...start.working, kedgingSchedule(input)] };
}

/**
 * Every kind of anchor work: what it is called, its rule, the crew it takes, how long it lasts, what
 * forbids it, what changes when it is ordered (`begun`) and when it is done.
 */
const WORKS = {
  [DROP_ANCHOR]: {
    doing: 'dropping anchor', order: 'drops anchor and stops where she is', rule: 'J.6',
    crewPct: ANCHOR_WORK_CREW_PCT,
    turns: () => 1,
    problem: ({ state }) => (state.isAnchored && 'is already at anchor') || (state.isAground && 'is aground'),
    begun: () => ({ isAnchored: true }),
    done: () => ({ fields: {}, text: 'the anchor holds, the anchor party stands down' }),
  },
  [WEIGH_ANCHOR]: {
    doing: 'weighing anchor', order: 'starts weighing anchor', rule: 'J.7',
    crewPct: ANCHOR_WORK_CREW_PCT,
    turns: (input) => WEIGH_TURNS[seasoning(input)],
    problem: notAtAnchor,
    done: () => ({
      fields: { isAnchored: false, springsRigged: false }, text: 'the anchor is weighed: she may sail next turn',
    }),
  },
  [CUT_CABLE]: {
    doing: 'cutting her cable', order: 'cuts her cable', rule: 'J.8',
    crewPct: CABLE_CUTTING_CREW_PCT,
    replacesWorkInHand: true,
    turns: () => 1,
    problem: notAtAnchor,
    done: (state) => ({
      fields: { isAnchored: false, springsRigged: false, anchorsLost: state.anchorsLost + 1 },
      text: 'the cable is cut and the anchor lost: she may sail next turn',
    }),
  },
  [RIG_SPRINGS]: {
    doing: 'rigging springs', order: 'starts rigging springs on her cable', rule: 'J.9',
    crewPct: ANCHOR_WORK_CREW_PCT,
    turns: (input) => SPRING_RIGGING_TURNS[seasoning(input)],
    problem: (input) => notAtAnchor(input) || (input.state.springsRigged && 'already has springs on her cable'),
    done: () => ({ fields: { springsRigged: true }, text: 'the springs are rigged' }),
  },
  [PIVOT_ON_SPRINGS]: {
    doing: 'pivoting on her springs', order: 'starts pivoting on her springs', rule: 'J.9.3',
    crewPct: ANCHOR_WORK_CREW_PCT,
    // 180° take three turns; a smaller pivot takes its share of them, in whole turns.
    turns: ({ points }) => Math.ceil(Math.abs(points) * FULL_PIVOT_TURNS / MAX_PIVOT_POINTS),
    problem: pivotProblem,
    details: ({ state, points }) => ({ heading: headingAfter(state.heading, [{ points }]) }),
    done: (state, work) => ({
      fields: { heading: work.heading }, text: `the pivot is done: she heads ${COMPASS_POINTS[work.heading]}`,
    }),
  },
  [KEDGE_OFF]: {
    doing: 'kedging off', order: 'starts kedging off', rule: 'J.3',
    crewPct: ANCHOR_WORK_CREW_PCT,
    turns: (input) => BOAT_WORK_TURNS + WARP_TURNS[seasoning(input)],
    problem: ({ state }) => !state.isAground && 'is not aground',
    done: (state, work) => ({
      fields: { anchorWork: { ...work, turnsLeft: 0 } }, text: 'the warping is done: roll for the result',
    }),
  },
};

function notAtAnchor({ state }) {
  return !state.isAnchored && 'is not at anchor';
}

function pivotProblem(input) {
  const { state, points } = input;
  if (notAtAnchor(input)) return notAtAnchor(input);
  if (!state.springsRigged) return 'has no springs on her cable (J.9.1)';
  if (!points) return 'is given no pivot';
  return Math.abs(points) > MAX_PIVOT_POINTS && `cannot pivot more than ${MAX_PIVOT_POINTS} points (J.9.3)`;
}

/** Why the work cannot be ordered, or null. Cutting the cable gives up whatever anchor work is in hand. */
function workProblem(type, input) {
  const { ship, state } = input;
  const spec = WORKS[type];
  if (state.anchorWork && !spec.replacesWorkInHand) {
    return `${ship.name} is already ${WORKS[state.anchorWork.type].doing}`;
  }
  const problem = spec.problem(input);
  return problem ? `${ship.name} ${problem}` : null;
}

function startWork(type, input) {
  const reason = workProblem(type, input);
  if (reason) throw new Error(reason);
  const { ship, state } = input;
  const spec = WORKS[type];
  const turnsLeft = spec.turns(input);
  const work = { type, turnsLeft, crewPct: spec.crewPct, ...spec.details?.(input) };
  return {
    working: [{
      text: `${spec.doing}: ${turnsText(turnsLeft)}, ${crewShare(ship, spec.crewPct)} men `
        + `(${spec.crewPct}% of the crew)`,
      rule: spec.rule,
    }],
    changes: { [ship.id]: { ...spec.begun?.(state), anchorWork: work } },
    summary: `${ship.name} ${spec.order}: ${turnsText(turnsLeft)}.`,
    turnsLeft,
  };
}

function kedgingSchedule(input) {
  const first = input.time.turn;
  const anchorLaid = first + BOAT_WORK_TURNS - 1;
  const lastWarp = anchorLaid + WARP_TURNS[seasoning(input)];
  return {
    text: `boat launched in turn ${first}, rows out the cable in turns ${first + BOAT_LAUNCH_TURNS}–${anchorLaid - 1}, `
      + `drops the anchor in turn ${anchorLaid}; the crew warps off in turns ${anchorLaid + 1}–${lastWarp}, `
      + 'then rolls',
    rule: 'J.3.2',
  };
}

// ---- Kedging off: the result roll (J.3.4) ----

/** `input` is { ship, state }. Roll: `kedgeOff` (d100), once the warping is done. */
export function kedgingOffRollsNeeded({ state }, rolls) {
  const isRolled = isKedgingRollDue(state) && rolls[KEDGING_ROLL] === undefined;
  return isRolled ? [{ key: KEDGING_ROLL, label: `Freed on 1–${FREED_UP_TO}`, die: PERCENT_DIE }] : [];
}

export function resolveKedgingOff(input, rolls) {
  const { ship, state } = input;
  if (!isKedgingRollDue(state)) throw new Error(`${ship.name} has not finished warping off`);
  if (kedgingOffRollsNeeded(input, rolls).length > 0) throw new Error(`Rolls missing: ${KEDGING_ROLL}`);
  const freed = rolls[KEDGING_ROLL] <= FREED_UP_TO;
  const outcome = freed ? 'she comes off' : 'still aground, the kedging off must be tried again';
  return {
    working: [{ text: `freed on 1–${FREED_UP_TO}, rolled ${rolls[KEDGING_ROLL]}: ${outcome}`, rule: 'J.3.4' }],
    changes: { [ship.id]: freed ? { isAground: false, anchorWork: null } : { anchorWork: null } },
    summary: freed ? `${ship.name} is kedged off and afloat.` : `${ship.name} is still aground.`,
    freed,
  };
}

/** The warping is done and the result roll has not been made. */
export const isKedgingRollDue = (state) => isAwaitingKedgingRoll(state.anchorWork);

const isAwaitingKedgingRoll = (work) => work?.type === KEDGE_OFF && work.turnsLeft === 0;

// ---- End of turn ----

/** One turn of the anchor work in hand. Returns { fields, working }: the state fields to change. */
export function anchoringAtEndOfTurn(state) {
  const work = state.anchorWork;
  if (!work || isAwaitingKedgingRoll(work)) return { fields: {}, working: [] };
  const turnsLeft = work.turnsLeft - 1;
  if (turnsLeft > 0) return { fields: { anchorWork: { ...work, turnsLeft } }, working: [] };
  const spec = WORKS[work.type];
  const done = spec.done(state, work);
  return { fields: { anchorWork: null, ...done.fields }, working: [{ text: done.text, rule: spec.rule }] };
}

// ---- Shared ----

const seasoning = ({ ship, state, time, rules }) => (
  SEASONED_QUALITIES.includes(currentQuality(ship, state, time.turn, rules)) ? 'seasoned' : 'unseasoned');

const crewShare = (ship, pct) => roundHalfUp(ship.crew * pct / 100);
const turnsText = (turns) => `${turns} ${turns === 1 ? 'turn' : 'turns'}`;
const fathoms = (depth) => `${depth} ${depth === 1 ? 'fathom' : 'fathoms'}`;
