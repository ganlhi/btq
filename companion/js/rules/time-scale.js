// The 1½-minute game turn (rules/variants/short-time-scale.md P.5). The turn keeps its five phases (D.6.9).

import { NATIONS } from '../../../shared/nations.js';
import { shipStats } from './ship-stats.js';

export const SHORT_TURN_RULE = 'P.5';
const HULL_VALUE_FACTOR = 1.5;
const SPEED_DIVISOR = 3;
const CREW_TASK_FACTOR = 3;
const TURNS_PER_FIRE_WITHOUT_OWN_MODIFIER = 2;
const SHARE_OF_TURNING_POINTS_PER_PHASE = 0.5;

const isShortTurn = (rules) => rules.has(SHORT_TURN_RULE);
const nationOf = (ship) => NATIONS.find((nation) => nation.id === ship.nation);

/** What every listed speed is divided by. */
export const speedDivisor = (rules) => (isShortTurn(rules) ? SPEED_DIVISOR : 1);

/** Turns a crew task takes, from the turns the rules list for it. */
export const crewTaskTurns = (listedTurns, rules) => listedTurns * (isShortTurn(rules) ? CREW_TASK_FACTOR : 1);

/** The gunnery modifier a nation gets for firing every 1½-minute turn, as { nation, value }, or null. */
export function shortTurnModifier(ship, rules) {
  const nation = nationOf(ship);
  return isShortTurn(rules) && nation?.shortTurn ? { nation: nation.name, value: Number(nation.shortTurn) } : null;
}

/** Game turns from one fire of a battery to the next: a nation that keeps its modifier fires every other turn. */
export function turnsPerFire(ship, rules) {
  return isShortTurn(rules) && !shortTurnModifier(ship, rules) ? TURNS_PER_FIRE_WITHOUT_OWN_MODIFIER : 1;
}

/** The most points a ship may turn in one phase, or null when only the turning points limit her. */
export function turningPointsPerPhase(turningPoints, rules) {
  return isShortTurn(rules) ? Math.floor(turningPoints * SHARE_OF_TURNING_POINTS_PER_PHASE) : null;
}

/** shipStats with the HVN of the time scale in play, and the GDN and SVN that follow from it. */
export function statsForTimeScale(ship, rules) {
  const stats = shipStats(ship);
  if (!isShortTurn(rules)) return stats;
  // The HVN is tonnage × 2, so a heavier ship gives every value derived from it; the PVN is not one of them.
  return { ...shipStats({ ...ship, tonnage: ship.tonnage * HULL_VALUE_FACTOR }), pvn: stats.pvn };
}
