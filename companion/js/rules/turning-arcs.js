// Turning arcs (rules/house-rules/movement.md D.2.5): the helm a ship has for the game turn, the arc
// letter of each point she turns, what the turns cost in speed and in distance, and how they fit the
// five phases. A turn is { phase, points }, points positive to starboard; under this rule it is made
// at the start of its phase.

import { ARCS, ARC_SHIFTS, ARC_TURN_COST, arcLength, baseArc } from '../../../shared/tables.js';
import { COMPASS_POINTS } from './compass.js';
import { phasesTurningTooMuch, pointsTurned, splitInPhases } from './orders.js';
import { mastPlan } from './sail-plan.js';
import { DRIFTING, chartSpeed, pointOfSail, pointsOffWind } from './sailing.js';
import { scaleFactor } from './scale.js';
import { shipClass } from './ship-classes.js';
import { roundHalfUp } from './ship-stats.js';

export const TURNING_ARCS_RULE = 'D.2.5';

/** How a ship answers her helm this game turn, judged before she turns. */
export const HELM = {
  steers: 'steers',
  barelyMakingWay: 'barelyMakingWay',
  // Without way but with a sail standing: she can only fall off under her sails.
  sailsOnly: 'sailsOnly',
  // Without way and without a sail.
  none: 'none',
  // Stopped head to wind: she is tacking or in irons.
  headToWind: 'headToWind',
};

/** What the turns of an order are: round an arc, or one of the turns made on the spot. */
export const TURNING = {
  arcs: 'arcs', tack: 'tack', irons: 'irons', fallOff: 'fallOff', boxHaul: 'boxHaul', none: 'none',
};

const LETTERS = ARCS.map(([letter]) => letter);
const WIDEST_ARC = LETTERS.at(-1);
const BARELY_MAKING_WAY_FACTOR = 2;
const POINTS_ON_THE_SPOT_WITHOUT_WAY = 2;
const BEAM_ON = COMPASS_POINTS.length / 4;
const JIB = 0;
const HEAD_SPARS = ['bowsprit', 'foremast'];
const HELMS_THAT_MAY_BOX_HAUL = [HELM.barelyMakingWay, HELM.sailsOnly];
const HELMS_WITHOUT_WAY = [HELM.sailsOnly, HELM.none];

/**
 * A ship's steering for the game turn. `limits` is her speed range with crew effects, before the
 * turn cost; `sailsDrawing` counts her standing sails and jury masts.
 * Returns { helm, heading, windFrom, driftSpeed, arcs: { towards, away }, isTacking, pointsToBeating, boxHaulProblem }.
 */
export function steeringOf(ship, state, wind, rules, limits, sailsDrawing) {
  const driftSpeed = chartSpeed(ship, wind.strength, DRIFTING, rules);
  const helm = helmOf(limits, sailsDrawing, driftSpeed);
  const condition = { ...canvasLost(ship, state), isBarelyMakingWay: helm === HELM.barelyMakingWay, state };
  return {
    helm,
    heading: state.heading,
    windFrom: wind.from,
    driftSpeed,
    arcs: { towards: arcLetter(ship, true, condition), away: arcLetter(ship, false, condition) },
    isTacking: state.isTacking,
    pointsToBeating: pointsToBeating(ship, pointsOffWind(state.heading, wind.from)),
    boxHaulProblem: boxHaulProblem(helm, state),
  };
}

function helmOf({ max, isDrifting }, sailsDrawing, driftSpeed) {
  if (sailsDrawing === 0) return HELM.none;
  if (isDrifting) return HELM.headToWind;
  if (max < driftSpeed) return HELM.sailsOnly;
  return max < BARELY_MAKING_WAY_FACTOR * driftSpeed ? HELM.barelyMakingWay : HELM.steers;
}

/** The most a ship may move the game turn after she box-hauled. */
export const maxAfterBoxHauling = (ship, wind, rules) =>
  BARELY_MAKING_WAY_FACTOR * chartSpeed(ship, wind.strength, DRIFTING, rules);

/** Head canvas: the jib or a foremast section. After canvas: the driver or a section of the aftermost mast. */
export function canvasLost(ship, state) {
  if (ship.sails < 2) return { headCanvasLost: false, afterCanvasLost: false };
  const plan = mastPlan(ship.sails);
  const lastSail = ship.sails - 1;
  const sectionsOf = (spars) => spars.flatMap((spar) => spar.sections);
  const headSections = plan ? sectionsOf(plan.filter((spar) => HEAD_SPARS.includes(spar.name))) : [JIB];
  const afterSections = plan ? plan.at(-1).sections : [lastSail];
  const isGone = (sections, sail) => state.sailsLost.includes(sail)
    || sections.some((section) => state.mastSectionsLost.includes(section));
  return { headCanvasLost: isGone(headSections, JIB), afterCanvasLost: isGone(afterSections, lastSail) };
}

function arcLetter(ship, isTowardsWind, { state, isBarelyMakingWay, headCanvasLost, afterCanvasLost }) {
  if (state.rudderLost) return WIDEST_ARC;
  const shifts = [
    isTowardsWind ? ARC_SHIFTS.towardsWind : ARC_SHIFTS.awayFromWind,
    isBarelyMakingWay && ARC_SHIFTS.barelyMakingWay,
    state.wheelLost && ARC_SHIFTS.wheelLost,
    !isTowardsWind && headCanvasLost && ARC_SHIFTS.headCanvasLostTurningAway,
    isTowardsWind && afterCanvasLost && ARC_SHIFTS.afterCanvasLostTurningTowards,
  ];
  const base = LETTERS.indexOf(baseArc(ship.className, shipClass(ship.className).agility));
  const shifted = base + shifts.reduce((total, shift) => total + (shift || 0), 0);
  return LETTERS[Math.max(0, Math.min(LETTERS.length - 1, shifted))];
}

/** Points she must fall off before she can sail again. */
function pointsToBeating(ship, offWind) {
  let points = 0;
  while (pointOfSail(ship, offWind + points) === DRIFTING) points += 1;
  return points;
}

function boxHaulProblem(helm, state) {
  if (helm === HELM.none) return 'she has no sail to back';
  if (helm === HELM.headToWind) return 'not while tacking or in irons';
  if (!HELMS_THAT_MAY_BOX_HAUL.includes(helm)) return 'only when she is barely making way';
  if (state.fouledWith.length > 0 || state.grappledTo.length > 0) return 'not while fouled or grappled';
  return state.isUnderFullSail ? 'not under full sail' : null;
}

export function turningOf(order, steering) {
  if (order.boxHaul) return TURNING.boxHaul;
  if (order.isTack || steering.isTacking) return TURNING.tack;
  if (steering.helm === HELM.headToWind) return TURNING.irons;
  if (steering.helm === HELM.sailsOnly) return TURNING.fallOff;
  return steering.helm === HELM.none ? TURNING.none : TURNING.arcs;
}

/** Each point of the turns, in the order they are made, as { phase, isTowardsWind }. */
function pointsOf(turns, { heading, windFrom }) {
  let bow = heading;
  return inPhaseOrder(turns).flatMap((turn) => Array.from({ length: Math.abs(turn.points) }, () => {
    const next = (bow + Math.sign(turn.points) + COMPASS_POINTS.length) % COMPASS_POINTS.length;
    const isTowardsWind = pointsOffWind(next, windFrom) < pointsOffWind(bow, windFrom);
    bow = next;
    return { phase: turn.phase, isTowardsWind };
  }));
}

const inPhaseOrder = (turns) => [...turns].sort((a, b) => a.phase - b.phase);

/**
 * The turns of an order ridden round arcs, in phase order: { phase, points, towards, away, runs, mm }.
 * A run is { letter, points, mm }: the letter changes where the turn passes dead before the wind,
 * and the distance of each run is the one printed on the strip (rounded per run).
 */
export function arcTurnsOf(turns, steering, rules) {
  const points = pointsOf(turns, steering);
  return inPhaseOrder(turns).map((turn) => {
    const own = points.filter((point) => point.phase === turn.phase);
    const runs = [];
    for (const { isTowardsWind } of own) {
      const letter = isTowardsWind ? steering.arcs.towards : steering.arcs.away;
      if (runs.at(-1)?.letter === letter) runs.at(-1).points += 1;
      else runs.push({ letter, points: 1 });
    }
    const measured = runs.map((run) => ({ ...run, mm: arcLength(run.points, radiusInPlay(run.letter, rules)) }));
    const towards = own.filter((point) => point.isTowardsWind).length;
    return {
      phase: turn.phase, points: turn.points, towards, away: own.length - towards,
      runs: measured, mm: measured.reduce((total, run) => total + run.mm, 0),
    };
  });
}

// The 1/700 strips work each distance from the converted radius.
const radiusInPlay = (letter, rules) => ARCS.find(([arc]) => arc === letter)[1] * scaleFactor(rules);

/** Speed lost to turns round arcs: a share of the maximum before turns, per point and by side of the wind. */
export function arcTurnCost(arcTurns, maxBeforeTurns) {
  const share = arcTurns.reduce((total, turn) =>
    total + turn.towards * ARC_TURN_COST.towardsWind + turn.away * ARC_TURN_COST.awayFromWind, 0);
  return roundHalfUp(maxBeforeTurns * share);
}

/**
 * What each phase asks of the helm: [{ pivot, arc }]. `pivot` is the points turned on the spot at the
 * start of the phase (0 for none); `arc` is null or { points, runs, mm, ridden, isStart, isEnd }: the
 * turn she rides, the mm of it ridden in this phase, and whether it starts and ends here.
 */
export function helmPlanOf(order, steering, rules) {
  const phases = order.phaseMoves.map(() => ({ pivot: 0, arc: null }));
  if (turningOf(order, steering) !== TURNING.arcs) {
    for (const turn of order.turns) phases[turn.phase - 1].pivot += turn.points;
    return phases;
  }
  const arcTurns = arcTurnsOf(order.turns, steering, rules);
  let riding = null;
  order.phaseMoves.forEach((allowance, index) => {
    const isStart = riding === null;
    riding ??= startOf(arcTurns.find((turn) => turn.phase === index + 1));
    if (!riding) return;
    const ridden = Math.min(allowance, riding.left);
    const isEnd = ridden === riding.left;
    const { points, runs, mm } = riding.turn;
    phases[index].arc = { points, runs, mm, ridden, isStart, isEnd };
    riding = isEnd ? null : { ...riding, left: riding.left - ridden };
  });
  return phases;
}

const startOf = (turn) => (turn ? { turn, left: turn.mm } : null);

/**
 * What is wrong with an order under turning arcs, as sentences. `limits` is the movement limits of a
 * ship under sail, with their `steering`.
 */
export function arcOrderProblems(order, limits, rules) {
  const { steering } = limits;
  const turning = turningOf(order, steering);
  const arcTurns = turning === TURNING.arcs ? arcTurnsOf(order.turns, steering, rules) : [];
  const max = Math.max(0, limits.max - arcTurnCost(arcTurns, limits.max));
  const phasesTurnedIn = order.turns.map((turn) => turn.phase);
  return [
    order.boxHaul && steering.boxHaulProblem && `Cannot box-haul: ${steering.boxHaulProblem}.`,
    ...(turning === TURNING.boxHaul
      ? [order.distance > 0 && 'Box-hauling: she makes no move this turn.']
      : [
        order.distance > max && `Faster than the maximum of ${max} mm.`,
        order.distance < limits.min && max >= limits.min && `Slower than the minimum of ${limits.min} mm.`,
      ]),
    new Set(phasesTurnedIn).size < phasesTurnedIn.length && 'One turn per phase.',
    ...TURN_PROBLEMS[turning]({ order, limits, steering, arcTurns }),
    ...phasesTurningTooMuch(order.turns, limits.turningPoints, rules),
  ].filter(Boolean);
}

const tooManyPoints = ({ order, limits }) => {
  const turned = pointsTurned(order.turns);
  return turned > limits.turningPoints && `Turns ${turned} points; the ship has ${limits.turningPoints}.`;
};

const turnsTowardsWind = ({ order, steering }) => pointsOf(order.turns, steering).some((point) => point.isTowardsWind);

const TURN_PROBLEMS = {
  [TURNING.arcs]: (input) => [tooManyPoints(input), ...fitProblems(input.arcTurns, input.order.phaseMoves)],
  [TURNING.tack]: (input) => [tooManyPoints(input), ...tackPhaseProblems(input.order.turns, input.limits.turningPoints)],
  [TURNING.irons]: (input) => [
    turnsTowardsWind(input) && 'In irons: she can only fall off, away from the wind.',
    pointsTurned(input.order.turns) > input.steering.pointsToBeating
      && `In irons: she falls off ${input.steering.pointsToBeating} points, to her beating heading.`,
  ],
  [TURNING.fallOff]: (input) => [
    turnsTowardsWind(input) && 'No way on: she can only fall off, away from the wind.',
    tooManyOnTheSpot(input.order.turns, 'No way on'),
  ],
  [TURNING.boxHaul]: (input) => [tooManyOnTheSpot(input.order.turns, 'Box-hauling')],
  [TURNING.none]: (input) => [input.order.turns.length > 0 && 'No way on and no sail standing: she cannot turn.'],
};

const tooManyOnTheSpot = (turns, reason) => pointsTurned(turns) > POINTS_ON_THE_SPOT_WITHOUT_WAY
  && `${reason}: at most ${POINTS_ON_THE_SPOT_WITHOUT_WAY} points this game turn.`;

/** A tack's turning points are split over the five phases, the largest shares first. */
function tackPhaseProblems(turns, turningPoints) {
  const shares = splitInPhases(turningPoints);
  return turns.filter((turn) => Math.abs(turn.points) > shares[turn.phase - 1])
    .map((turn) => `Tacking: at most ${shares[turn.phase - 1]} points in phase ${turn.phase}.`);
}

/** An arc stays within its phase; only a single point that does not fit carries over to the next phases. */
function fitProblems(arcTurns, phaseMoves) {
  const problems = [];
  let ridingUntil = 0;
  for (const turn of arcTurns) {
    const allowance = phaseMoves[turn.phase - 1];
    if (turn.phase <= ridingUntil) {
      problems.push(`Phase ${turn.phase}: she is still riding the arc begun earlier.`);
    } else if (turn.mm > allowance && Math.abs(turn.points) > 1) {
      problems.push(`Phase ${turn.phase}: the arc of ${turn.mm} mm is longer than the phase's ${allowance} mm; turn fewer points here.`);
    } else if (turn.mm > allowance) {
      ridingUntil = phaseCompleting(turn, phaseMoves);
      if (ridingUntil === null) {
        problems.push(`Phase ${turn.phase}: the point takes ${turn.mm} mm of arc, more than she moves in the rest of the turn.`);
        ridingUntil = phaseMoves.length;
      }
    }
  }
  return problems;
}

function phaseCompleting(turn, phaseMoves) {
  let left = turn.mm;
  for (let phase = turn.phase; phase <= phaseMoves.length; phase += 1) {
    left -= phaseMoves[phase - 1];
    if (left <= 0) return phase;
  }
  return null;
}

/** True for a ship that lies a-hull at the end of the game turn: without way, and left to herself. */
export const liesAHull = (order, steering) => HELMS_WITHOUT_WAY.includes(steering.helm) && !order.boxHaul;

/** True when a ship lying a-hull may swing to either side: head to wind, or dead before it. */
export const swingsEitherWay = (heading, windFrom) => pointsOffWind(heading, windFrom) % (2 * BEAM_ON) === 0;

/**
 * The heading of a ship lying a-hull after her swing of one point towards beam-on to the wind.
 * `eitherWaySide` is −1 for port or 1 for starboard, used only when she may swing to either side.
 */
export function headingAfterSwing(heading, windFrom, eitherWaySide) {
  const offWind = pointsOffWind(heading, windFrom);
  if (offWind === BEAM_ON) return heading;
  const turned = (side) => (heading + side + COMPASS_POINTS.length) % COMPASS_POINTS.length;
  const isNearerBeamOn = (side) => Math.abs(pointsOffWind(turned(side), windFrom) - BEAM_ON) < Math.abs(offWind - BEAM_ON);
  if (swingsEitherWay(heading, windFrom)) return turned(eitherWaySide);
  return turned(isNearerBeamOn(1) ? 1 : -1);
}
