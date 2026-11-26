// Oars, kedging, towing and ships' boats together (rules/core/auxiliary-movement.md D.8, D.9, N, O):
// the ways a ship may move other than by her own order under sail, the crew they take and their countdowns.
// An order moved by one of these ways carries its id as `mode`; an order under sail has MODES.sail or none.

import { BOAT, boatsAtEndOfTurn, initialBoatState } from './boats.js';
import {
  BOAT_TOW, KEDGE, capstanCrew, haulageAtEndOfTurn, haulageWay, initialHaulageState,
} from './boat-haulage.js';
import { OARS, initialOarsState, oarsAtEndOfTurn, oarsSailingProblem, oarsWay } from './oars.js';
import { MAX_TURNS_PER_GAME_TURN, orderProblems, pointsTurned, turningPoints } from './orders.js';
import {
  TOW, TOWED, TUG, initialTowingState, limitedByTow, towSailingProblem, towedWay, towingAtEndOfTurn, tugUnderSail,
} from './towing.js';

/** The optional rule of shared/options.js that all of this belongs to. */
export const AUXILIARY_RULE = 'N';

export const MODES = { sail: 'sail', oars: OARS, kedge: KEDGE, boats: BOAT_TOW, tow: TOW, towed: TOWED };

/** Ways that leave the ship at a standstill for her next turn under sail (D.1, gap Q1 and Q13). */
export const MODES_WITHOUT_WAY_UNDER_SAIL = [MODES.oars, MODES.kedge, MODES.boats, MODES.towed];

export function initialAuxiliaryState(ship) {
  return { ...initialOarsState(), ...initialBoatState(ship), ...initialHaulageState(), ...initialTowingState() };
}

/**
 * The ways the ship may move this turn besides her own order under sail. `context` is that of an action:
 * { game, table, ship, state, rules }. Returns [{ id, name, min, max, working, problem?, turningPoints,
 * turnPenaltyPerPointMm?, followsShipId? }]: id is a MODES value; a way with a problem is rigged but may
 * not be used this turn; a ship under tow has the single way MODES.towed and no order of her own.
 * Empty when the rule is not applied.
 */
export function auxiliaryMovement({ game, table, ship, state, rules }) {
  if (!rules.has(AUXILIARY_RULE)) return [];
  const otherShip = () => game.ships.find((entry) => entry.id === state.towLine.shipId);
  if (state.towLine?.role === TOWED) return [towedWay(otherShip())];
  const ways = [oarsWay(ship, state, table.wind, rules), haulageWay(ship, state, table.wind)]
    .filter(Boolean)
    .map((way) => ({ ...way, turningPoints: turningPoints(ship, state) }));
  if (state.towLine?.role !== TUG) return ways;
  return [tugUnderSail(ship, state, table.wind, otherShip(), rules), ...ways]
    .map((way) => limitedByTow(way, ship, otherShip()));
}

/** Why the ship may not move on her own order under sail this turn, or null. */
export function sailingProblem(state, rules) {
  if (!rules.has(AUXILIARY_RULE)) return null;
  return towSailingProblem(state) ?? oarsSailingProblem(state);
}

/**
 * What is wrong with an order moved by `way`, as sentences. A tug under sail turns as any ship under
 * sail; the other ways keep her turning points and the two turns a game turn (D.8.1), at their own
 * cost per point (D.8.3).
 */
export function auxiliaryOrderProblems(order, way, rules) {
  const wayProblems = way.problem ? [way.problem] : [];
  if (way.id === TOW) return [...wayProblems, ...orderProblems(order, way, rules)];
  const turned = pointsTurned(order.turns);
  const max = Math.max(0, way.max - turned * way.turnPenaltyPerPointMm);
  return [
    ...wayProblems,
    order.distance > max && `Faster than the maximum of ${max} mm.`,
    order.turns.length > MAX_TURNS_PER_GAME_TURN && `More than ${MAX_TURNS_PER_GAME_TURN} turns (D.2.3).`,
    turned > way.turningPoints && `Turns ${turned} points; the ship has ${way.turningPoints}.`,
  ].filter(Boolean);
}

/** Men these tasks take from the crew now: { rowers, boatCrews, capstan, total } (D.8.2, N.1.3, D.9.5). */
export function auxiliaryCrew(ship, state) {
  const rowers = state.oarsOut || state.oarsChange?.toOut ? state.rowers : 0;
  const boatsManned = Math.max(state.boatsLaunched, state.boatsChange?.boatsLaunched ?? 0);
  const boatCrews = boatsManned * BOAT.crew;
  const isKedging = (state.hauledBy ?? state.haulRigging?.by) === KEDGE;
  const capstan = isKedging ? capstanCrew(ship).men : 0;
  return { rowers, boatCrews, capstan, total: rowers + boatCrews + capstan };
}

/** The fields of the log changed by the countdowns once the turn is over. `time` is { turn, phase }. */
export function auxiliaryAtEndOfTurn(state, { turn }) {
  return {
    ...oarsAtEndOfTurn(state, turn),
    ...boatsAtEndOfTurn(state, turn),
    ...haulageAtEndOfTurn(state, turn),
    ...towingAtEndOfTurn(state, turn),
  };
}
