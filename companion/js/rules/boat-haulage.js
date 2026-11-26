// A ship moved by her own boats: kedging (rules/core/auxiliary-movement.md D.9) and boats towing the
// mother ship (O.2). Kedging a grounded ship off (J.3) is another rule.
// Log fields: hauledBy, KEDGE or BOAT_TOW once rigged; haulRigging { by, effectiveTurn } while it is prepared.

import { BOAT, boatCount, boatsAboard } from './boats.js';
import { effectiveTurnAfter, takesEffectAfter } from './countdown.js';
import { SHIPS_OF_THE_LINE } from './ship-rates.js';
import { roundHalfUp, shipStats } from './ship-stats.js';
import { CALM } from './wind.js';

export const KEDGE = 'kedge';
export const BOAT_TOW = 'boats';

export const KEDGING_BOATS = 2;
export const KEDGING_MAX_DEPTH_FATHOMS = 30;
const HAULAGE_RIGGING_TURNS = 2;
const CAPSTAN_CREW_PCT = { largerShips: 25, smallerShips: 40 };
const LARGER_SHIP_FROM_GUNS = 28;

const HAULAGE = {
  [KEDGE]: { name: 'Kedging', deed: 'kedging', speedMm: 114, speedRule: 'D.9.6', riggingRule: 'D.9.2' },
  [BOAT_TOW]: {
    name: 'Towed by her boats', deed: 'a tow by her boats', speedMm: 90, speedRule: 'O.2.1', riggingRule: 'O.2.1',
  },
};

export function initialHaulageState() {
  return { hauledBy: null, haulRigging: null };
}

/** Share of the original crew at the capstan while kedging (D.9.5, DISC-23): { pct, men }. */
export function capstanCrew(ship) {
  const pct = shipStats(ship).guns >= LARGER_SHIP_FROM_GUNS
    ? CAPSTAN_CREW_PCT.largerShips : CAPSTAN_CREW_PCT.smallerShips;
  return { pct, men: roundHalfUp(ship.crew * pct / 100) };
}

/** Why the ship may not kedge, or null (D.9.2, D.9.4). The depth is for the players to check (D.9.3). */
export function kedgingProblem(ship, state) {
  if (SHIPS_OF_THE_LINE.includes(ship.className)) return 'only 4th rates and under may kedge (D.9.4)';
  if (state.boatsLaunched < KEDGING_BOATS) {
    return `kedging takes ${KEDGING_BOATS} boats in the water, ${state.boatsLaunched} are (D.9.2)`;
  }
  return null;
}

/** Why the ship's boats may not tow her, or null (O.2.1). */
export function boatTowProblem(state, wind) {
  if (wind.strength !== CALM) return 'boats tow their ship only in a calm (O.2.1)';
  if (state.boatsLeft === 0) return 'no boat left (O.2.1)';
  if (boatsAboard(state) > 0) {
    return `the tow takes all the ship's boats, ${boatCount(boatsAboard(state))} still aboard (O.2.1)`;
  }
  return null;
}

/** Why the boats may not be hoisted aboard on account of their work, or null. */
export function boatsBusyProblem(state) {
  const by = state.hauledBy ?? state.haulRigging?.by;
  return by ? `the boats are needed for ${HAULAGE[by].deed}: end it first` : null;
}

/** `input` is { ship, state, time, by }: by is KEDGE or BOAT_TOW. No dice. */
export function resolveHaulageRigging({ ship, time, by }) {
  const { deed, speedMm, speedRule, riggingRule } = HAULAGE[by];
  const effectiveTurn = effectiveTurnAfter(time, HAULAGE_RIGGING_TURNS);
  const working = [
    { text: `${HAULAGE_RIGGING_TURNS} game turns to prepare, moving from turn ${effectiveTurn}`, rule: riggingRule },
    { text: `${speedMm} mm per game turn`, rule: speedRule },
  ];
  if (by === KEDGE) working.push(capstanLine(ship));
  return {
    working,
    changes: { [ship.id]: { haulRigging: { by, effectiveTurn } } },
    summary: `${ship.name} prepares ${deed}: moving from turn ${effectiveTurn}.`,
  };
}

function capstanLine(ship) {
  const { pct, men } = capstanCrew(ship);
  return {
    text: `${men} men (${pct}% of crew) at the capstan, ${KEDGING_BOATS * BOAT.crew} in the ${KEDGING_BOATS} boats`,
    rule: 'D.9.5',
  };
}

/** `input` is { ship, state }. No dice. The boats stay in the water. */
export function resolveHaulageEnd({ ship, state }) {
  const { deed } = HAULAGE[state.hauledBy ?? state.haulRigging.by];
  return {
    working: [{ text: `${deed} ends; the boats stay in the water`, rule: 'D.9' }],
    changes: { [ship.id]: initialHaulageState() },
    summary: `${ship.name} ends ${deed}.`,
  };
}

/** Kedging or the boats' tow as a way to move this turn, or null when neither is rigged. */
export function haulageWay(ship, state, wind) {
  if (!state.hauledBy) return null;
  const { name, speedMm, speedRule } = HAULAGE[state.hauledBy];
  const problem = state.hauledBy === KEDGE ? kedgingProblem(ship, state) : boatTowProblem(state, wind);
  return {
    id: state.hauledBy,
    name,
    min: 0,
    max: speedMm,
    turnPenaltyPerPointMm: 0,
    working: [{ text: `${name.toLowerCase()}: up to ${speedMm} mm`, rule: speedRule }],
    ...(problem && { problem: `${problem[0].toUpperCase()}${problem.slice(1)}.` }),
  };
}

/** The haulage fields of the log once `turn` is over. */
export function haulageAtEndOfTurn(state, turn) {
  if (!takesEffectAfter(state.haulRigging, turn)) return {};
  return { hauledBy: state.haulRigging.by, haulRigging: null };
}
