// How fast a ship may sail (rules/core/movement.md D.1, wind.md C.3, tables/sailing-speeds.md), at the
// scale and the time scale in play (rules/core/setup.md A.2, rules/variants/short-time-scale.md P.5).

import { SPEED_CHARTS, WINDS } from '../../../shared/tables.js';
import { COMPASS_POINTS } from './compass.js';
import { shipClass } from './ship-classes.js';
import { SCALE_RULE, scaleFactor } from './scale.js';
import { roundHalfUp } from './ship-stats.js';
import { SHORT_TURN_RULE, speedDivisor } from './time-scale.js';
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
const STANDARD_GAME = new Set();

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

/**
 * Chart speed in mm per turn under fighting sail, converted to the scale and the game turn of `rules`
 * (the standard game when left out); 0 in a calm (gap Q13).
 */
export function chartSpeed(ship, windStrength, pointOfSailId, rules = STANDARD_GAME) {
  return speedInPlay(printedSpeed(ship, windStrength, pointOfSailId), rules);
}

/** A listed speed × 1.714 at 1/700 (A.2) and ÷ 3 in a 1½-minute turn (P.5). */
const speedInPlay = (printed, rules) => roundHalfUp((printed * scaleFactor(rules)) / speedDivisor(rules));

function printedSpeed(ship, windStrength, pointOfSailId) {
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
 * sailsStanding counts jury masts and is 0 for a dismasted ship that has none. `rules` are the applied
 * rules, the standard game when left out.
 * Returns { pointOfSail, pointsOffWind, isDrifting, min, max, working }.
 */
export function speedRange(ship, wind, sailing, rules = STANDARD_GAME) {
  const points = pointsOffWind(sailing.heading, wind.from);
  const isDismasted = sailing.sailsStanding === 0;
  const sail = isDismasted ? DRIFTING : pointOfSail(ship, points);
  const printed = printedSpeed(ship, wind.strength, sail);
  const chart = speedInPlay(printed, rules);
  const working = [{
    rule: 'C.3',
    text: `${isDismasted ? 'dismasted' : `${points} points off the wind`}: ${nameOf(sail)}; chart ${printed} mm`,
  }];
  if (chart !== printed) working.push(conversionLine(printed, chart, rules));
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

function conversionLine(printed, chart, rules) {
  const steps = [
    rules.has(SCALE_RULE) && { rule: SCALE_RULE, text: ` × ${scaleFactor(rules).toFixed(3)} at 1/700` },
    rules.has(SHORT_TURN_RULE) && { rule: SHORT_TURN_RULE, text: ` ÷ ${speedDivisor(rules)} for the 1½-minute turn` },
  ].filter(Boolean);
  return {
    rule: steps.map((step) => step.rule).join(', '),
    text: `${printed}${steps.map((step) => step.text).join('')} = ${chart} mm`,
  };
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
