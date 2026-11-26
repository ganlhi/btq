// Gunnery tables that are not range charts: rules/core/gunnery.md (F.4, F.6), rules/house-rules/gunnery.md,
// raking.md and wind-gauge.md, rules/variants/fleet-engagement.md (P.10). The range charts themselves are in
// shared/tables.js.

import { ALTERNATE_RANGES, CARRONADE_RANGES, FLEET_RANGES, LONG_GUN_RANGES } from '../../../shared/tables.js';
import { scaledDistance } from './scale.js';
import { gunLabel } from './ship-stats.js';

export const FLEET_RULE = 'P.9';

export const AIM_HIGH = 'high';
export const AIM_LOW = 'low';
export const AIMS = [AIM_HIGH, AIM_LOW];

export const WINDWARD = 'windward';
export const LEEWARD = 'leeward';
export const GAUGES = [WINDWARD, LEEWARD];

export const BOW_RAKE = 'bow';
export const STERN_RAKE = 'stern';
export const RAKES = [BOW_RAKE, STERN_RAKE];

// Range bands, nearest first (F.5).
export const POINT_BLANK = 'pointBlank';
export const CLOSE = 'close';
export const MEDIUM = 'medium';
export const LONG = 'long';
export const EXTREME = 'extreme';
export const BANDS = [POINT_BLANK, CLOSE, MEDIUM, LONG, EXTREME];
export const BAND_NAMES = {
  [POINT_BLANK]: 'Point blank', [CLOSE]: 'Close', [MEDIUM]: 'Medium', [LONG]: 'Long', [EXTREME]: 'Extreme',
};

const POINT_BLANK_LIMIT_CM = 2;
const RANGE_MODIFIERS = { [CLOSE]: 1.0, [MEDIUM]: 0.54, [LONG]: 0.40, [EXTREME]: 0.07 };
// P.10.3: fleet engagement keeps its own Long-range modifier (DISC-09).
const FLEET_RANGE_MODIFIERS = { ...RANGE_MODIFIERS, [LONG]: 0.46 };

/** The range modifier R of each band beyond point blank. */
export const rangeModifiers = (rules) => (rules.has(FLEET_RULE) ? FLEET_RANGE_MODIFIERS : RANGE_MODIFIERS);

export const isWithin = (band, furthestBand) => BANDS.indexOf(band) <= BANDS.indexOf(furthestBand);

// Shot types (F.4): `modifier` is the standard S, `rebalanced` the Z.3 value, `limit` the F.4 supply.
export const BALL = 'ball';
export const DOUBLE = 'double';
export const SHOT_TYPES = [
  { id: BALL, name: 'Round shot', maxBand: EXTREME, modifier: 1.0, rebalanced: 1.0, aims: AIMS },
  { id: DOUBLE, name: 'Double shot', maxBand: CLOSE, modifier: 1.25, rebalanced: 1.25, aims: AIMS },
  {
    id: 'dismantling', name: 'Dismantling shot', maxBand: MEDIUM, modifier: 2.5, rebalanced: 1.5,
    aims: [AIM_HIGH], limit: 8,
  },
  {
    id: 'grape', name: 'Grape shot', maxBand: CLOSE, modifier: 1.5, rebalanced: 1.2,
    aims: [AIM_LOW], hitsCrewOnly: true, limit: 4,
  },
  {
    id: 'canister', name: 'Canister shot', maxBand: POINT_BLANK, modifier: 2.5, rebalanced: 1.6,
    aims: [AIM_LOW], hitsCrewOnly: true, limit: 4,
  },
];
export const MAX_DOUBLE_SHOT_TURNS_IN_A_ROW = 3;

export function shotType(id) {
  const found = SHOT_TYPES.find((shot) => shot.id === id);
  if (!found) throw new Error(`Unknown shot type: ${id}`);
  return found;
}

// Additive modifiers to the d100 firing roll.
export const CLOSE_RANGE_BONUS = 13;
export const FIRST_BROADSIDE_BONUS = 50;
export const AT_ANCHOR_BONUS = 25;
export const AGROUND_PENALTY = -10;
export const BOAT_TARGET_PENALTY = -25;
export const DISMASTED_ROLL_FACTOR = 0.5;
export const MAX_FIRING_ROLL = 100;

export const PARTIAL_BROADSIDE_FACTOR = 0.5;
export const FULL_SAIL_SAIL_DAMAGE_FACTOR = 2;

export const RAKE_MULTIPLIERS = { [BOW_RAKE]: 1.10, [STERN_RAKE]: 1.25 };
export const ENHANCED_RAKE_MULTIPLIERS = { [BOW_RAKE]: 1.25, [STERN_RAKE]: 1.5 };
// Z.6.2: share of the raking damage taken as extra crew casualties.
export const RAKE_CREW_TOLL = { [BOW_RAKE]: 0.05, [STERN_RAKE]: 0.15 };

// NGM adjustments.
export const CREW_TIER_NGM = { crack: 0.20, untrained: -0.20 };
export const MERCHANT_NGM = -0.30;
export const SMOKE_NGM = -0.05;
// Z.5.1, by what the fire is aimed at.
export const WIND_GAUGE_NGM = {
  hull: { [WINDWARD]: 0.10, [LEEWARD]: -0.10 },
  rigging: { [WINDWARD]: -0.10, [LEEWARD]: 0.10 },
  crew: { [WINDWARD]: 0.05, [LEEWARD]: 0 },
};
// Z.8: [consecutive turns of fire from, NGM penalty], highest first.
const FOULING_PENALTIES = [[15, -0.30], [10, -0.20], [5, -0.10]];

export const foulingPenalty = (turnsInARow) => FOULING_PENALTIES.find(([from]) => turnsInARow >= from)?.[1] ?? 0;

// Low fire going high. H.2: percentage by d6 face; H.2.1: cap on the d100 by band.
const GOING_HIGH_BY_D6 = {
  [POINT_BLANK]: [0, 0, 0, 0, 0, 0],
  [CLOSE]: [5, 5, 5, 5, 10, 10],
  [MEDIUM]: [5, 10, 10, 15, 15, 20],
  [LONG]: [5, 10, 10, 15, 15, 20],
  [EXTREME]: [5, 10, 10, 15, 15, 20],
};
const GOING_HIGH_CAPS = { [POINT_BLANK]: 0, [CLOSE]: 5, [MEDIUM]: 15, [LONG]: 30, [EXTREME]: 50 };
// Z.5.2, in percentage points.
export const GOING_HIGH_BY_GAUGE = { [WINDWARD]: -10, [LEEWARD]: 15 };

export const goingHighPctByD6 = (band, roll) => GOING_HIGH_BY_D6[band][roll - 1];
export const goingHighPctByD100 = (band, roll) => Math.min(roll, GOING_HIGH_CAPS[band]);

// Z.5.4
export const WATERLINE_HIT_UP_TO = 10;
export const WATERLINE_BONUS = 0.25;

// Z.4 lists the French 36-livre gun, a 38-pounder by English weight, on its own row.
const FRENCH_36_LIVRE_POUNDS = 38;
const FRENCH_36_LIVRE_ROW = '36-livre long (= 38#)';

const [FLEET_LONG_GUN_ROW, FLEET_CARRONADE_ROW] = FLEET_RANGES;

/**
 * The range chart of a gun group at the scale in play (A.2), in cm: { pointBlank, limits: [close, medium,
 * long, extreme], rule }, or null. Fleet engagement has one chart for long guns and one for carronades (P.10).
 */
export function rangeChart(group, rules) {
  const printed = printedChart(group, rules);
  if (!printed) return null;
  return {
    pointBlank: scaledDistance(POINT_BLANK_LIMIT_CM, rules),
    limits: printed.limits.map((limit) => scaledDistance(limit, rules)),
    rule: printed.rule,
  };
}

function printedChart(group, rules) {
  if (rules.has(FLEET_RULE)) {
    return group.carronade
      ? { limits: FLEET_CARRONADE_ROW.slice(1), rule: 'P.10.2' }
      : { limits: FLEET_LONG_GUN_ROW.slice(1), rule: 'P.10.1' };
  }
  const alternate = rules.has('Z.4') ? alternateRow(group) : undefined;
  if (alternate) return { limits: alternate.slice(1), rule: 'Z.4' };
  const standard = (group.carronade ? CARRONADE_RANGES : LONG_GUN_RANGES)
    .find(([labels]) => labels.split(', ').includes(gunLabel(group)));
  return standard ? { limits: standard.slice(1), rule: 'F.5' } : null;
}

function alternateRow(group) {
  const label = !group.carronade && group.pounds === FRENCH_36_LIVRE_POUNDS
    ? FRENCH_36_LIVRE_ROW
    : `${group.pounds}# ${group.carronade ? 'carronade' : 'long'}`;
  return ALTERNATE_RANGES.find(([rowLabel]) => rowLabel === label);
}

/** The band a range falls in on a rangeChart(), or null beyond Extreme. */
export function rangeBand(chart, rangeCm) {
  if (rangeCm <= chart.pointBlank) return POINT_BLANK;
  const index = chart.limits.findIndex((limit) => rangeCm <= limit);
  return index < 0 ? null : BANDS[index + 1];
}
