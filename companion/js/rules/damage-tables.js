// Tables of the damage check: rules/core/damage.md (H.1.9, P.8), sails-and-masts.md (E.2), surrender.md
// (H.1.8); house rules sails-and-masts.md (Z.2.2, Z.3.2), crew-casualties-and-assignment.md (B.2.2.1, Z.2.4)
// and raking.md (Z.6.3, Z.6.4).

import { LESSER_RATES, SHIPS_OF_THE_LINE } from './ship-rates.js';

export const SURRENDER_POINTS_FOR_MAST = 1;
export const SURRENDER_POINTS_FOR_WHEEL = 1;
export const SURRENDER_POINTS_FOR_RUDDER = 2;

// Special damage (H.1.9) and the stern-rake critical (Z.6.3): each row is [highest d100, effect].
export const FIRE = 'fire';
export const RUDDER = 'rudder';
export const WHEEL = 'wheel';
export const OFFICER = 'officer';
export const GUNS = 'guns';
const SPECIAL_DAMAGE = [[1, FIRE], [3, RUDDER], [5, WHEEL]];
const STERN_RAKE_CRITICALS = [[5, RUDDER], [8, WHEEL], [12, OFFICER], [15, GUNS]];
export const STERN_RAKE_EFFECTS = STERN_RAKE_CRITICALS.map(([, effect]) => effect);
export const STERN_RAKE_REROLLS = 3;
export const STERN_RAKE_GUNS_DISMOUNTED = 2;
export const BOW_RAKE_CRITICAL_UP_TO = 3;

const effectIn = (table, roll) => table.find(([upTo]) => roll <= upTo)?.[1] ?? null;
export const specialDamage = (roll) => effectIn(SPECIAL_DAMAGE, roll);
export const sternRakeCritical = (roll) => effectIn(STERN_RAKE_CRITICALS, roll);

// Chance in 100 that a lost sail takes its mast section with it: E.2.1, or by shot under Z.3.2.
export const MAST_SECTION_CHANCE = 35;
const MAST_SECTION_CHANCE_BY_SHOT = { dismantling: 40, ball: 20, double: 0, grape: 0, canister: 0 };
export const ADJACENT_CASCADE_UP_TO = 10;

/** Sail damage that was not gunfire (`shot` null) keeps the flat chance. */
export const mastSectionChanceFor = (shot) => MAST_SECTION_CHANCE_BY_SHOT[shot] ?? MAST_SECTION_CHANCE;

// Where a mast falls when the ship has no leeward side (E.2.4), by d6 face.
export const CENTRE_LINE = 'centre line';
export const MAST_FALLS = ['port', 'port', 'starboard', 'starboard', CENTRE_LINE, CENTRE_LINE];

// Z.2.4: men killed per mast section = d100 ÷ divisor, rounded up, at most `cap`.
const SMALL_VESSEL_MAST_TOLL = { divisor: 20, cap: 5 };

export function mastToll(className) {
  if (SHIPS_OF_THE_LINE.includes(className)) return { divisor: 7, cap: 15 };
  if (LESSER_RATES.includes(className)) return { divisor: 10, cap: 10 };
  return SMALL_VESSEL_MAST_TOLL;
}

// B.2.2.1: casualties among the crew of a gun knocked out. `dice` are rolled and added, then `offset`
// taken off. A die the table re-rolls on its highest face is asked for as a die one face smaller.
// Rows are [lightest calibre in pounds, roll], heaviest first.
const LONG_GUN_CREW_ROLLS = [
  [42, { dice: [8, 8], offset: 2 }],
  [25, { dice: [7, 7], offset: 2 }],
  [24, { dice: [6, 6], offset: 2 }],
  [12, { dice: [9], offset: 1 }],
  [8, { dice: [7], offset: 1 }],
  [4, { dice: [5], offset: 1 }],
  [0, { dice: [4], offset: 1 }],
];
const CARRONADE_CREW_ROLLS = [
  [32, { dice: [5], offset: 1 }],
  [18, { dice: [4], offset: 1 }],
  [0, { dice: [4], offset: 2 }],
];

export function gunCrewRoll(group) {
  const table = group.carronade ? CARRONADE_CREW_ROLLS : LONG_GUN_CREW_ROLLS;
  return table.find(([fromPounds]) => group.pounds >= fromPounds)[1];
}

export const gunCrewCasualties = ({ offset }, rolls) => (
  Math.max(0, rolls.reduce((sum, roll) => sum + roll, 0) - offset));

// P.8
export const SINKING_HULL_PCT = 80;
export const SINKING_DICE = [10, 10];
