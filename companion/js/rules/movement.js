// A ship's movement through a turn: what it may be ordered, its automatic order when it has no
// choice, and what the turn leaves behind (D.1, D.2.4, D.2.5, D.3, D.5, D.6.9).

import { CREW_ASSIGNMENT, speedWithCrew, turningPointsWithCrew } from './crew-assignment.js';
import { damageCasualties } from './crew-losses.js';
import { headingAfter, splitInPhases, totalMove, turningPoints } from './orders.js';
import { isDismasted, isMastLost, mastPlan, standingSails } from './sail-plan.js';
import { sailNames } from './ship-classes.js';
import { BEATING, DRIFTING, pointOfSail, pointsOffWind, speedRange } from './sailing.js';
import { crewTaskTurns } from './time-scale.js';
import { HELM, TURNING_ARCS_RULE, headingAfterSwing, maxAfterBoxHauling, steeringOf } from './turning-arcs.js';
import { CALM } from './wind.js';

// Ways of moving that leave the ship without way under her own sails (rule N): oars, kedge, boats, under tow.
const MODES_WITHOUT_WAY_UNDER_SAIL = ['oars', 'kedge', 'boats', 'towed'];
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
    // True for the game turn after she box-hauled (D.2.5).
    hasBoxHauled: false,
  };
}

/**
 * What the ship may do in the coming turn: its speed range and its turning points, with its steering
 * under turning arcs (D.2.5). `rules` is the Set of applied rules; `turn` matters only to crew assignment
 * (M), whose men change station with the orders.
 */
export function movementLimits(ship, state, wind, rules = new Set(), turn = 1) {
  const limits = limitsUnderSail(ship, state, wind, rules, turn);
  return rules.has(TURNING_ARCS_RULE) ? withSteering(limits, ship, state, wind, rules) : limits;
}

function limitsUnderSail(ship, state, wind, rules, turn) {
  const range = speedRange(ship, wind, {
    heading: state.heading,
    lastMove: state.lastMove,
    sailsStanding: sailsDrawing(ship, state),
    isUnderFullSail: state.isUnderFullSail,
    isFouledByWreckage: state.wreckage.length > 0,
  }, rules);
  if (!rules.has(CREW_ASSIGNMENT)) return { ...range, turningPoints: turningPoints(ship, state) };
  const crew = { ship, state, rules, time: { turn, phase: 1 }, damageCasualties: damageCasualties(ship, state, rules).casualties };
  const speed = speedWithCrew(range.max, crew);
  const turning = turningPointsWithCrew(turningPoints(ship, state), crew);
  return {
    ...range,
    max: range.isDrifting ? range.max : speed.value,
    turningPoints: turning.value,
    working: [...range.working, !range.isDrifting && speed.line, turning.line].filter(Boolean),
  };
}

const HELM_LINES = {
  [HELM.steers]: null,
  [HELM.barelyMakingWay]: ({ max, driftSpeed }) => `maximum ${max} mm, under twice her drifting speed of ${
    driftSpeed} mm: barely making way, arcs two letters wider; she may box-haul`,
  [HELM.sailsOnly]: ({ max, driftSpeed }) => `maximum ${max} mm, under her drifting speed of ${
    driftSpeed} mm: no way on, she can only fall off under her sails, and lies a-hull`,
  [HELM.none]: () => 'no sail standing: no way on, she cannot turn, and lies a-hull',
  [HELM.headToWind]: () => 'head to wind: she turns on the spot',
};

function withSteering(limits, ship, state, wind, rules) {
  const cap = maxAfterBoxHauling(ship, wind, rules);
  const isCapped = state.hasBoxHauled && !limits.isDrifting && limits.max > cap;
  const capped = isCapped ? { ...limits, max: cap } : limits;
  const steering = steeringOf(ship, state, wind, rules, capped, sailsDrawing(ship, state));
  const line = (text) => ({ rule: TURNING_ARCS_RULE, text });
  return {
    ...capped,
    steering,
    working: [
      ...limits.working,
      isCapped && line(`she box-hauled last turn: at most twice her drifting speed, ${cap} mm`),
      HELM_LINES[steering.helm] && line(HELM_LINES[steering.helm]({ max: capped.max, driftSpeed: steering.driftSpeed })),
    ].filter(Boolean),
  };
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

/** Turns of a change to or from full sail (D.5.1), three times as many on the 1½-minute time scale (P.5). */
export const sailChangeTurns = (ship, rules) => crewTaskTurns(
  INEXPERIENCED_QUALITIES.includes(ship.quality) ? SAIL_CHANGE_TURNS_INEXPERIENCED : SAIL_CHANGE_TURNS, rules);

/**
 * The movement fields of a ship's log once the turn is over. `context` is { order, wind, turn, rules,
 * swingSide }: swingSide is the side, −1 for port or 1 for starboard, to which a ship lying a-hull head
 * to wind or dead before it swings (D.2.5).
 */
export function movementAtEndOfTurn(ship, state, { order, wind, turn, rules, swingSide }) {
  const makesNoWayUnderSail = MODES_WITHOUT_WAY_UNDER_SAIL.includes(order?.mode);
  const startedDrifting = pointOfSailNow(ship, state.heading, wind) === DRIFTING;
  const steered = order ? headingAfter(state.heading, order.turns) : state.heading;
  const heading = order?.liesAHull ? headingAfterSwing(steered, wind.from, swingSide) : steered;
  const endsDrifting = pointOfSailNow(ship, heading, wind) === DRIFTING;
  return {
    heading,
    // A ship that drifted starts again from rest (gap Q1, D.3 C).
    lastMove: startedDrifting || !order || makesNoWayUnderSail ? 0 : totalMove(order.phaseMoves),
    pointOfSailLastTurn: pointOfSailNow(ship, state.heading, wind),
    isTacking: endsDrifting && !makesNoWayUnderSail && (state.isTacking || Boolean(order?.isTack)),
    hasBoxHauled: Boolean(order?.boxHaul),
    ...sailStateAfter(ship, state, makesNoWayUnderSail ? null : order, turn, rules),
  };
}

const pointOfSailNow = (ship, heading, wind) => pointOfSail(ship, pointsOffWind(heading, wind.from));

function sailStateAfter(ship, state, order, turn, rules) {
  if (hasLostMast(ship, state)) return { isUnderFullSail: false, sailChange: null };
  const sailChange = order?.changesSail
    ? { toFullSail: !state.isUnderFullSail, effectiveTurn: turn + sailChangeTurns(ship, rules) }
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
