// Movement orders: the five-phase split and the core turning limits (D.2, D.6.8, D.6.9), with the
// turn penalty at the scale in play (A.2) and the turning limit of the 1½-minute turn (P.5).
// An order is { distance, turns: [{ phase, points }], phaseMoves }: points are positive to starboard
// (clockwise) and negative to port; turns are made at the end of their phase.

import { PHASES_PER_TURN } from './clock.js';
import { COMPASS_POINTS } from './compass.js';
import { shipClass } from './ship-classes.js';
import { scaledDistance } from './scale.js';
import { roundHalfUp } from './ship-stats.js';
import { turningPointsPerPhase } from './time-scale.js';

export const MAX_TURNS_PER_GAME_TURN = 2;
const TURN_PENALTY_MM = 15;
const TURN_PENALTY_SHARE_OF_SPEED = 0.05;
const RUDDER_LOST_FACTOR = 0.5;
const WHEEL_LOST_FACTOR = 0.75;
const FOULED_BY_WRECKAGE_FACTOR = 0.5;
const PERCENT_PENALTY_RULE = 'D.2.1';
const TURNING_ARCS_RULE = 'D.2.5';

/** Total ÷ 5, the largest values in the first phases: 153 → 31, 31, 31, 30, 30 (D.6.9). */
export function splitInPhases(total) {
  const base = Math.floor(total / PHASES_PER_TURN);
  const extra = total - base * PHASES_PER_TURN;
  return Array.from({ length: PHASES_PER_TURN }, (_, index) => base + (index < extra ? 1 : 0));
}

/** Turning points a ship has this game turn, after rudder, wheel and wreckage (D.2.1, H.1.9, E.2.5). */
export function turningPoints(ship, state) {
  const steering = (state.rudderLost ? RUDDER_LOST_FACTOR : 1) * (state.wheelLost ? WHEEL_LOST_FACTOR : 1);
  const steered = Math.floor(shipClass(ship.className).agility * steering);
  return state.wreckage.length > 0 ? roundHalfUp(steered * FOULED_BY_WRECKAGE_FACTOR) : steered;
}

export const pointsTurned = (turns) => turns.reduce((total, turn) => total + Math.abs(turn.points), 0);

/** Speed lost to the ordered turns (D.2.1); nothing under turning arcs (D.2.5). */
export function turnPenalty(turns, maxBeforeTurns, rules) {
  if (rules.has(TURNING_ARCS_RULE)) return 0;
  const points = pointsTurned(turns);
  return rules.has(PERCENT_PENALTY_RULE)
    ? roundHalfUp(maxBeforeTurns * TURN_PENALTY_SHARE_OF_SPEED * points)
    : points * scaledDistance(TURN_PENALTY_MM, rules);
}

/**
 * What is wrong with an order, as sentences; an empty list means it is legal. `limits` is
 * { min, max, turningPoints }, max being the speed range's maximum before turn penalties.
 */
export function orderProblems(order, limits, rules) {
  const penalty = turnPenalty(order.turns, limits.max, rules);
  const max = Math.max(0, limits.max - penalty);
  const turned = pointsTurned(order.turns);
  return [
    order.distance > max && `Faster than the maximum of ${max} mm.`,
    order.distance < limits.min && max >= limits.min && `Slower than the minimum of ${limits.min} mm.`,
    order.turns.length > MAX_TURNS_PER_GAME_TURN && `More than ${MAX_TURNS_PER_GAME_TURN} turns (D.2.3).`,
    turned > limits.turningPoints && `Turns ${turned} points; the ship has ${limits.turningPoints}.`,
    ...phasesTurningTooMuch(order.turns, limits.turningPoints, rules),
  ].filter(Boolean);
}

/** P.5: in a 1½-minute turn no phase takes more than half of the ship's turning points. */
function phasesTurningTooMuch(turns, turningPoints, rules) {
  const most = turningPointsPerPhase(turningPoints, rules);
  if (most === null) return [];
  const phases = [...new Set(turns.map((turn) => turn.phase))];
  return phases
    .map((phase) => ({ phase, points: pointsTurned(turns.filter((turn) => turn.phase === phase)) }))
    .filter(({ points }) => points > most)
    .map(({ phase, points }) => `Turns ${points} points in phase ${phase}; at most ${most} in one phase (P.5).`);
}

/** Heading after the ordered turns. */
export function headingAfter(heading, turns) {
  const turned = turns.reduce((total, turn) => total + turn.points, 0);
  return (((heading + turned) % COMPASS_POINTS.length) + COMPASS_POINTS.length) % COMPASS_POINTS.length;
}

/** Phase moves after spilling the wind in `phase`: the shorter distance holds to the end of the turn (D.6.8). */
export function afterSpillingWind(phaseMoves, phase, distance) {
  return phaseMoves.map((move, index) => (index >= phase - 1 ? Math.min(move, distance) : move));
}

/** Phase moves of a ship that stops in `phase`: nothing from that phase on. */
export const afterStopping = (phaseMoves, phase) => afterSpillingWind(phaseMoves, phase, 0);

export const totalMove = (phaseMoves) => phaseMoves.reduce((total, move) => total + move, 0);
