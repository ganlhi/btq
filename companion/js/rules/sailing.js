// How fast a ship may sail (rules/core/movement.md D.1, wind.md C.3, tables/sailing-speeds.md).

import { SPEED_CHARTS, WINDS } from '../../../shared/tables.js';
import { COMPASS_POINTS } from './compass.js';
import { shipClass } from './ship-classes.js';
import { roundHalfUp } from './ship-stats.js';
import { CALM } from './wind.js';

/** Points of sail, in the column order of the speed charts. */
export const POINTS_OF_SAIL = [
  { id: 'QR', name: 'Quarter reaching' },
  { id: 'Ru', name: 'Running' },
  { id: 'RN', name: 'Reaching' },
  { id: 'B', name: 'Beating' },
  { id: 'D', name: 'Drifting' },
];
export const DRIFTING = 'D';
export const BEATING = 'B';

const FULL_SAIL_FACTOR = 2.5;
const ACCELERATION_FACTOR = 2;
const DECELERATION_FACTOR = 0.5;
const FROM_REST_FACTOR = 0.5;
const FOULED_BY_WRECKAGE_FACTOR = 0.75;
const HALF_CIRCLE = COMPASS_POINTS.length / 2;
// Fore-and-aft and lateen rigs beat one point closer to the wind (C.3, DISC-30).
const CLOSE_WINDED_RIGS = ['fore-and-aft', 'lateen'];
const AMERICAN_LARGE_FRIGATE_CHART = 3;

// Speed chart of each class, by the wiki's chart titles and its "by analogy" notes.
const CHART_BY_CLASS = {
  '1st rate': 0, '2nd rate': 0,
  '3rd rate': 1,
  '4th rate': 2, 'Large frigate / razee': 2,
  '5th rate': 4, '6th rate': 4, Hemena: 4,
  'Sloop / corvette': 5, Xebec: 5, Turuma: 5,
  Brig: 6, Snow: 6, Udema: 6, 'Bomb ketch': 6, Pojama: 6, Polacca: 6, Galley: 6, Gondola: 6,
};
const SMALL_CRAFT_CHART = 7;

/** Compass points between the bow and where the wind comes from: 0 head to wind, 16 wind astern. */
export function pointsOffWind(heading, windFrom) {
  const apart = Math.abs(heading - windFrom);
  return Math.min(apart, COMPASS_POINTS.length - apart);
}

/** The speed column for a ship at `points` off the wind (C.3). */
export function pointOfSail(ship, points) {
  const beatsFrom = CLOSE_WINDED_RIGS.includes(shipClass(ship.className).rigging) ? 5 : 6;
  if (points < beatsFrom) return DRIFTING;
  if (points <= 7) return BEATING;
  if (points <= 9) return 'RN';
  if (points <= 13) return 'QR';
  return 'Ru';
}

/** Chart speed in mm per turn under fighting sail; 0 in a calm (gap Q13). */
export function chartSpeed(ship, windStrength, pointOfSailId) {
  if (windStrength === CALM) return 0;
  const column = POINTS_OF_SAIL.findIndex((entry) => entry.id === pointOfSailId);
  return SPEED_CHARTS[chartIndex(ship)].rows[WINDS.indexOf(windStrength)][column];
}

function chartIndex(ship) {
  if (ship.className === 'Large frigate / razee' && ship.nation === 'us') return AMERICAN_LARGE_FRIGATE_CHART;
  return CHART_BY_CLASS[ship.className] ?? SMALL_CRAFT_CHART;
}

/**
 * The speed range of a ship for the coming turn, before turn penalties (D.1.2, E.1.3, D.5).
 * `sailing` is { heading, lastMove, sailsStanding, isUnderFullSail, isFouledByWreckage }: lastMove is
 * null on the first turn of the game (already under way) and 0 for a ship starting from rest (gap Q1);
 * sailsStanding counts jury masts and is 0 for a dismasted ship that has none.
 * Returns { pointOfSail, pointsOffWind, isDrifting, min, max, working }.
 */
export function speedRange(ship, wind, sailing) {
  const points = pointsOffWind(sailing.heading, wind.from);
  const isDismasted = sailing.sailsStanding === 0;
  const sail = isDismasted ? DRIFTING : pointOfSail(ship, points);
  const chart = chartSpeed(ship, wind.strength, sail);
  const working = [{
    rule: 'C.3',
    text: `${isDismasted ? 'dismasted' : `${points} points off the wind`}: ${nameOf(sail)}; chart ${chart} mm`,
  }];
  if (sail === DRIFTING) return { pointOfSail: sail, pointsOffWind: points, isDrifting: true, min: chart, max: chart, working };

  const sailFactor = sailing.sailsStanding / ship.sails;
  const fullSailFactor = sailing.isUnderFullSail ? FULL_SAIL_FACTOR : 1;
  const wreckageFactor = sailing.isFouledByWreckage ? FOULED_BY_WRECKAGE_FACTOR : 1;
  const capacity = roundHalfUp(chart * sailFactor * fullSailFactor * wreckageFactor);
  if (capacity !== chart) {
    working.push({
      rule: 'E.1.3, D.5.1, E.2.5',
      text: `${chart} × ${sailing.sailsStanding} of ${ship.sails} sails${sailing.isUnderFullSail ? ' × 2.5 full sail' : ''}${
        sailing.isFouledByWreckage ? ' × 0.75 wreckage' : ''} = ${capacity} mm`,
    });
  }
  const { min, max, line } = accelerationLimits(capacity, sailing.lastMove);
  working.push(line);
  return { pointOfSail: sail, pointsOffWind: points, isDrifting: false, min, max, working };
}

function accelerationLimits(capacity, lastMove) {
  if (lastMove === null) {
    return { min: 0, max: capacity, line: { rule: 'D.1 (Q1)', text: `first turn: 0 to ${capacity} mm` } };
  }
  if (lastMove === 0) {
    const max = roundHalfUp(capacity * FROM_REST_FACTOR);
    return { min: 0, max, line: { rule: 'D.1 (Q1)', text: `from rest: up to half of ${capacity} = ${max} mm` } };
  }
  const min = roundHalfUp(lastMove * DECELERATION_FACTOR);
  const max = Math.min(capacity, lastMove * ACCELERATION_FACTOR);
  return {
    min,
    max,
    line: { rule: 'D.1.2', text: `last move ${lastMove}: at least ${min}, at most min(${capacity}, ${lastMove * ACCELERATION_FACTOR}) = ${max} mm` },
  };
}

const nameOf = (pointOfSailId) => POINTS_OF_SAIL.find((entry) => entry.id === pointOfSailId).name;
