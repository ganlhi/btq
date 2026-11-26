// Ships' boats (rules/core/auxiliary-movement.md N.1, N.2).
// Log fields: boatsLeft, the boats not destroyed; boatsLaunched, those in the water; boatsChange
// { boatsLaunched, effectiveTurn } while boats are being launched or hoisted aboard.

import { NATIONS } from '../../../shared/nations.js';
import { effectiveTurnAfter, takesEffectAfter } from './countdown.js';

/** One ship's boat (N.1.1–N.1.3). */
export const BOAT = { hvn: 10, oars: 8, speedMm: 153, crew: 10 };
/** What a boat carries besides her crew: one of these (N.1.3). */
export const BOAT_LOADS = [
  '10 passengers', '5 passengers and a kedge anchor', 'one 3# long gun', 'one 12# carronade',
];
export const BOAT_LOADING_TURNS = 1;
export const BOAT_HANDLING_TURNS = 2;

export const ABOARD = 'aboard';
export const IN_THE_WATER = 'launched';

// Columns of N.2, as the boat counts of shared/nations.js run.
const RATE_COLUMNS = ['1st rate', '2nd rate', '3rd rate', '4th rate', '5th rate', '6th rate'];
const UNRATED_COLUMN = RATE_COLUMNS.length;
const COLUMN_BY_CLASS = { 'Large frigate / razee': RATE_COLUMNS.indexOf('4th rate') };

export function initialBoatState(ship) {
  return { boatsLeft: boatsCarried(ship), boatsLaunched: 0, boatsChange: null };
}

/** Boats at the start of the game: `ship.boats` when it is set, the N.2 figure otherwise, none when N.2 has none. */
export const boatsCarried = (ship) => ship.boats ?? listedBoats(ship) ?? 0;

/** The N.2 figure for the ship's nation and rate; null where the source lists none. */
export function listedBoats(ship) {
  const rated = RATE_COLUMNS.indexOf(ship.className);
  const column = COLUMN_BY_CLASS[ship.className] ?? (rated >= 0 ? rated : UNRATED_COLUMN);
  const listed = Number(NATIONS.find((nation) => nation.id === ship.nation)?.boats?.[column]);
  return Number.isNaN(listed) ? null : listed;
}

export const boatsAboard = (state) => state.boatsLeft - state.boatsLaunched;

/** `input` is { ship, state, time, count }. No dice. */
export function resolveBoatLaunch({ ship, state, time, count }) {
  return boatHandling(ship, time, state.boatsLaunched + count, `launches ${boatCount(count)}`);
}

/** `input` is { ship, state, time, count }. No dice. */
export function resolveBoatRecovery({ ship, state, time, count }) {
  return boatHandling(ship, time, state.boatsLaunched - count, `hoists ${boatCount(count)} aboard`);
}

function boatHandling(ship, time, boatsLaunched, deed) {
  const effectiveTurn = effectiveTurnAfter(time, BOAT_HANDLING_TURNS);
  return {
    working: [{
      text: `${BOAT_HANDLING_TURNS} game turns: ${boatCount(boatsLaunched)} in the water from turn ${effectiveTurn}`,
      rule: 'N.1.6',
    }],
    changes: { [ship.id]: { boatsChange: { boatsLaunched, effectiveTurn } } },
    summary: `${ship.name} ${deed}: done for turn ${effectiveTurn}.`,
  };
}

/** Why `count` boats may not be launched, or null. */
export function boatLaunchProblem(state, count) {
  if (state.boatsChange) return handlingInHand(state);
  return count > boatsAboard(state) ? `only ${boatCount(boatsAboard(state))} aboard` : null;
}

/** Why `count` boats may not be hoisted aboard, or null. */
export function boatRecoveryProblem(state, count) {
  if (state.boatsChange) return handlingInHand(state);
  return count > state.boatsLaunched ? `only ${boatCount(state.boatsLaunched)} in the water` : null;
}

const handlingInHand = (state) => `boats are being handled until turn ${state.boatsChange.effectiveTurn}`;

/**
 * The boat fields after the ship loses `sections` mast sections: one boat destroyed for each (N.1.4),
 * those aboard first. For the mast-loss resolver to merge into its changes.
 */
export function withBoatsLostToMasts(state, sections) {
  const lostAboard = Math.min(sections, boatsAboard(state));
  const lostInTheWater = Math.min(sections - lostAboard, state.boatsLaunched);
  return {
    boatsLeft: state.boatsLeft - lostAboard - lostInTheWater,
    boatsLaunched: state.boatsLaunched - lostInTheWater,
  };
}

/** `input` is { ship, state, where }: one boat destroyed, ABOARD or IN_THE_WATER (gunfire, N.1.7). No dice. */
export function resolveBoatLoss({ ship, state, where }) {
  const boatsLeft = state.boatsLeft - 1;
  const boatsLaunched = where === IN_THE_WATER ? state.boatsLaunched - 1 : state.boatsLaunched;
  return {
    working: [{
      text: `a boat ${where === IN_THE_WATER ? 'in the water' : 'aboard'} is destroyed: `
        + `${boatCount(boatsLeft)} left, ${boatsLaunched} in the water`,
      rule: 'N.1',
    }],
    changes: { [ship.id]: { boatsLeft, boatsLaunched } },
    summary: `${ship.name} loses a boat: ${boatCount(boatsLeft)} left.`,
  };
}

/** The boat fields of the log once `turn` is over. A boat destroyed meanwhile cannot be launched. */
export function boatsAtEndOfTurn(state, turn) {
  if (!takesEffectAfter(state.boatsChange, turn)) return {};
  return { boatsLaunched: Math.min(state.boatsChange.boatsLaunched, state.boatsLeft), boatsChange: null };
}

export const boatCount = (count) => `${count} ${count === 1 ? 'boat' : 'boats'}`;
