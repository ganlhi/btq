// A ship's movement through a turn: what it may be ordered, its automatic order when it has no
// choice, and what the turn leaves behind (D.1, D.2.4, D.3, D.5, D.6.9).

import { headingAfter, splitInPhases, totalMove, turningPoints } from './orders.js';
import { isDismasted, isMastLost, mastPlan, standingSails } from './sail-plan.js';
import { sailNames } from './ship-classes.js';
import { BEATING, DRIFTING, pointOfSail, pointsOffWind, speedRange } from './sailing.js';
import { CALM } from './wind.js';

const TURNING_ARCS_RULE = 'D.2.5';
const SAIL_CHANGE_TURNS = 2;
const SAIL_CHANGE_TURNS_INEXPERIENCED = 4;
const INEXPERIENCED_QUALITIES = ['inexperienced', 'untrained'];
const TOO_LIGHT_TO_TACK = [CALM, 'Slight breeze', 'Light breeze'];

export function initialMovementState(ship) {
  return {
    heading: ship.heading,
    // Null until the first turn is played: ships start the game under way (gap Q1).
    lastMove: null,
    pointOfSailLastTurn: null,
    isUnderFullSail: false,
    // { toFullSail, effectiveTurn } while a change of sail is in hand (D.5.1).
    sailChange: null,
    isTacking: false,
  };
}

/** What the ship may do in the coming turn: its speed range and its turning points. */
export function movementLimits(ship, state, wind) {
  const range = speedRange(ship, wind, {
    heading: state.heading,
    lastMove: state.lastMove,
    sailsStanding: sailsDrawing(ship, state),
    isUnderFullSail: state.isUnderFullSail,
    isFouledByWreckage: state.wreckage.length > 0,
  });
  return { ...range, turningPoints: turningPoints(ship, state) };
}

/** Sails that give speed: those standing plus one per jury mast; none on a dismasted ship without one (E.2.6, E.3). */
function sailsDrawing(ship, state) {
  const juryMasts = state.juryRiggedMasts.length;
  if (isDismasted(ship, state) && juryMasts === 0) return 0;
  return ship.sails - state.sailsLost.length + juryMasts;
}

/** A ship that has lost a whole mast may not carry full sail (D.5.2). */
export function hasLostMast(ship, state) {
  const plan = mastPlan(ship.sails);
  return Boolean(plan) && plan.some((mast) => mast.isMast && isMastLost(mast, state.mastSectionsLost));
}

/** An order of `distance` mm with its five-phase split; `turns` are [{ phase, points }]. */
export const movementOrder = (distance, turns = []) => ({ distance, turns, phaseMoves: splitInPhases(distance) });

/** The order of a ship that has no choice of speed: it drifts, or lies becalmed. */
export const driftOrder = (limits) => movementOrder(limits.max);

/** Why the ship may not tack, as sentences; empty when it may (D.3). */
export function tackProblems(state, wind) {
  return [
    TOO_LIGHT_TO_TACK.includes(wind.strength) && `No tacking in a ${wind.strength.toLowerCase()} (D.3 A).`,
    state.mastSectionsLost.length > 0 && 'No tacking after losing a mast section (D.3 A).',
    state.rudderLost && 'No tacking with the rudder shot away.',
    state.wheelLost && 'No tacking with the wheel shot away.',
    state.pointOfSailLastTurn !== BEATING && 'The ship must have spent the previous turn beating (D.3 B).',
  ].filter(Boolean);
}

/** Turns of a change to or from full sail (D.5.1). */
export const sailChangeTurns = (ship) => (
  INEXPERIENCED_QUALITIES.includes(ship.quality) ? SAIL_CHANGE_TURNS_INEXPERIENCED : SAIL_CHANGE_TURNS);

/**
 * The movement fields of a ship's log once the turn is over. `context` is
 * { order, wind, turn, rules, newHeading }: newHeading is the heading set by hand under turning arcs.
 */
export function movementAtEndOfTurn(ship, state, { order, wind, turn, rules, newHeading }) {
  const startedDrifting = pointOfSailNow(ship, state.heading, wind) === DRIFTING;
  const heading = rules.has(TURNING_ARCS_RULE) || !order
    ? newHeading ?? state.heading
    : headingAfter(state.heading, order.turns);
  const endsDrifting = pointOfSailNow(ship, heading, wind) === DRIFTING;
  return {
    heading,
    // A ship that drifted starts again from rest (gap Q1, D.3 C).
    lastMove: startedDrifting || !order ? 0 : totalMove(order.phaseMoves),
    pointOfSailLastTurn: pointOfSailNow(ship, state.heading, wind),
    isTacking: endsDrifting && (state.isTacking || Boolean(order?.isTack)),
    ...sailStateAfter(ship, state, order, turn),
  };
}

const pointOfSailNow = (ship, heading, wind) => pointOfSail(ship, pointsOffWind(heading, wind.from));

function sailStateAfter(ship, state, order, turn) {
  if (hasLostMast(ship, state)) return { isUnderFullSail: false, sailChange: null };
  const sailChange = order?.changesSail
    ? { toFullSail: !state.isUnderFullSail, effectiveTurn: turn + sailChangeTurns(ship) }
    : state.sailChange;
  if (sailChange && sailChange.effectiveTurn === turn + 1) {
    return { isUnderFullSail: sailChange.toFullSail, sailChange: null };
  }
  return { isUnderFullSail: state.isUnderFullSail, sailChange };
}

/** True when the ordered turns leave the ship head to wind without a tack: in irons (D.2.4). */
export function endsInIrons(ship, state, order, wind) {
  if (order.isTack || state.isTacking) return false;
  const startsDrifting = pointOfSailNow(ship, state.heading, wind) === DRIFTING;
  return !startsDrifting && pointOfSailNow(ship, headingAfter(state.heading, order.turns), wind) === DRIFTING;
}

const IN_IRONS_SAIL_LOSS_UP_TO = 30;

/** Dice of the in-irons option (D.2.4): d100, then which sail if one is lost. `input` is { ship, state }. */
export function inIronsRollsNeeded({ state, ship }, rolls) {
  if (rolls.inIrons === undefined) return [{ key: 'inIrons', label: 'In irons: 1–30 loses a sail', die: 100 }];
  const standing = ship.sails - state.sailsLost.length;
  const needsSail = rolls.inIrons <= IN_IRONS_SAIL_LOSS_UP_TO && standing > 0 && rolls.sail === undefined;
  return needsSail ? [{ key: 'sail', label: 'Which sail, counting those standing', die: standing }] : [];
}

export function resolveInIrons({ ship, state }, rolls) {
  const losesSail = rolls.inIrons <= IN_IRONS_SAIL_LOSS_UP_TO && rolls.sail !== undefined;
  const working = [{ rule: 'D.2.4', text: `d100 ${rolls.inIrons}: ${losesSail ? 'a sail is lost' : 'no sail lost'}` }];
  if (!losesSail) return { working, changes: {}, summary: `${ship.name} is in irons: no sail lost.` };
  const sail = standingSails(ship, state)[rolls.sail - 1];
  const name = sailNames(ship.sails)[sail];
  working.push({ rule: 'D.2.4', text: `sail ${rolls.sail} of those standing: ${name}` });
  return {
    working,
    changes: { [ship.id]: { sailsLost: [...state.sailsLost, sail] } },
    summary: `${ship.name} is in irons and loses her ${name.toLowerCase()}.`,
  };
}
