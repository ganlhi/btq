// Wind strength and direction (rules/core/wind.md, section C). Directions are compass point indexes.

import { WINDS } from '../../../shared/tables.js';
import { COMPASS_POINTS } from './compass.js';

export const CALM = 'Calm';
/** Calm → … → Gale. Calm and Gale are only reached through a wind change (C.1.2). */
export const WIND_LADDER = [CALM, ...WINDS];
export const WIND_CHECK_INTERVAL = 10;

const STARTING_STRENGTHS = WINDS.slice(0, 5);
const D100_PER_STARTING_STRENGTH = 20;
const DROPS_UP_TO = 25;
const RISES_FROM = 76;
const BACKS_UP_TO = 40;
const VEERS_FROM = 61;
// C.2.1, corrected table (DISC-03): three numbers per point, four for N, E, S and W.
const CARDINAL_EVERY = 8;

/** Starting strength from a d100 (C.1). */
export const startingStrength = (roll) => STARTING_STRENGTHS[Math.ceil(roll / D100_PER_STARTING_STRENGTH) - 1];

/** Starting direction from a d100 (C.2.1). */
export function startingDirection(roll) {
  let highest = 0;
  return COMPASS_POINTS.findIndex((_, point) => {
    highest += point % CARDINAL_EVERY === 0 ? 4 : 3;
    return roll <= highest;
  });
}

/** The wind is checked at the start of turns 11, 21, … (A.4 step A). */
export const isWindCheckTurn = (turn) => turn > 1 && turn % WIND_CHECK_INTERVAL === 1;

/** `rolls` is { strength, direction }, two d100. Returns { wind, working }. */
export function windAfterCheck(wind, rolls) {
  const level = WIND_LADDER.indexOf(wind.strength);
  const levelChange = rolls.strength <= DROPS_UP_TO ? -1 : rolls.strength >= RISES_FROM ? 1 : 0;
  const newLevel = Math.min(WIND_LADDER.length - 1, Math.max(0, level + levelChange));
  const shift = rolls.direction <= BACKS_UP_TO ? -1 : rolls.direction >= VEERS_FROM ? 1 : 0;
  const from = (wind.from + shift + COMPASS_POINTS.length) % COMPASS_POINTS.length;
  const strength = WIND_LADDER[newLevel];
  return {
    wind: { strength, from },
    working: [
      { rule: 'C.1.2', text: `strength d100 ${rolls.strength}: ${describeStrength(wind.strength, strength, levelChange)}` },
      { rule: 'C.2.2', text: `direction d100 ${rolls.direction}: ${describeShift(shift, from)}` },
    ],
  };
}

function describeStrength(before, after, levelChange) {
  if (levelChange === 0) return `no change, ${after}`;
  if (before === after) return `would ${levelChange < 0 ? 'drop' : 'rise'}, already ${after}`;
  return `${levelChange < 0 ? 'drops' : 'rises'} one level, ${before} → ${after}`;
}

function describeShift(shift, from) {
  if (shift === 0) return `no change, from ${COMPASS_POINTS[from]}`;
  return `one point to the ${shift < 0 ? 'left' : 'right'}, now from ${COMPASS_POINTS[from]}`;
}
