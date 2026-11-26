// Tables for grappling and boarding: areas (I.4, Z.7.2), casualty factors (Z.10, with the variants U.2
// and P.5), crew quality (Z.1.1), grapple ranks (Z.2.3) and volley dice (Z.7.4) per class
// (rules/data/ship-types.md, class lookup).

import { NATIONS, NBCF_TABLES } from '../../../shared/nations.js';

export const BOARDING_AREAS = ['Bulwark', '1st Half Deck', '2nd Half Deck', 'Stern Castle'];

export const AREA_STATES = {
  uncontested: 'uncontested',
  attacker: 'attacker',
  defender: 'defender',
  contested: 'contested',
};

export const QUALITY_LADDER = ['crack', 'experienced', 'inexperienced', 'untrained'];
export const QUALITY_BOARDING_MODIFIERS = { crack: 10, experienced: 0, inexperienced: -10, untrained: -15 };
export const MORALE_BASES = { crack: 60, experienced: 50, inexperienced: 40, untrained: 20 };

const NBCF_COLUMN_NAMES = {
  us: 'United States',
  gb: 'Great Britain',
  fr: 'France / Holland',
  es: 'Spain / Portugal',
  baltic: 'Sweden / Denmark / Russia',
  other: 'Default',
};

const AMERICAN_REVOLUTION = 'U';
const SHORT_TIME_SCALE = 'P.5';
const SHORT_TIME_SCALE_FACTOR = 3;

// The wiki's "small craft" values, also used for the classes it gives no value for.
const SMALL_CRAFT_GRAPPLE_RANK = 8;
const SMALL_CRAFT_VOLLEY_DICE = '1d3';

// Columns: class, grapple rank, volley dice; null where the wiki has "—".
const CLASS_ROWS = [
  ['1st rate', 1, '3d6'],
  ['2nd rate', 1, '3d6'],
  ['3rd rate', 2, '3d6'],
  ['4th rate', 3, '2d6'],
  ['Large frigate / razee', 4, '2d6'],
  ['5th rate', 5, '1d6'],
  ['6th rate', 5, '1d6'],
  ['Sloop / corvette', 6, null],
  ['Xebec', 8, '1d3'],
  ['Brig', 7, '1d3'],
  ['Snow', 7, '1d3'],
  ['Galley', null, '1d3'],
  ['Gondola', 8, null],
  ['Schooner (double topsail)', 8, '1d3'],
  ['Schooner (single topsail)', 8, '1d3'],
  ['Cutter', 8, '1d3'],
];

/** The wiki's stated values per class: { name, grappleRank, volleyDice }, null where it states none. */
export const CLASS_BOARDING_VALUES = CLASS_ROWS
  .map(([name, grappleRank, volleyDice]) => ({ name, grappleRank, volleyDice }));

const classValues = (className) => CLASS_BOARDING_VALUES.find((entry) => entry.name === className);

/** Size rank of a class for the grapple penalty (Z.2.3): 1 is the tallest. */
export const grappleRank = (className) => classValues(className)?.grappleRank ?? SMALL_CRAFT_GRAPPLE_RANK;

/** Dice of a successful musketry volley (Z.7.4) as { count, die }. */
export function volleyDice(className) {
  const [count, die] = (classValues(className)?.volleyDice ?? SMALL_CRAFT_VOLLEY_DICE).split('d').map(Number);
  return { count, die };
}

/**
 * Boarding casualty factor of a nation for an adjusted d100 (Z.10, in force for all boarding by DISC-18):
 * { factor, column, text }, text being the reading as it is worded in the working.
 * A roll adjusted below the lowest band reads the worst factor. In the American Revolution some nations
 * read the British column (U.2); the 1½-minute turn triples every factor (P.5).
 */
export function boardingFactor(nationId, adjustedRoll, rules) {
  const nation = NATIONS.find((entry) => entry.id === nationId);
  if (!nation) throw new Error(`Unknown nation: ${nationId}`);
  const usesRevolutionColumn = rules.has(AMERICAN_REVOLUTION) && nation.revolutionBoarding !== undefined;
  const columnId = usesRevolutionColumn ? nation.revolutionBoarding : nation.boarding;
  const bands = NBCF_TABLES[columnId];
  const [, tableFactor] = bands.find(([band]) => adjustedRoll >= Number.parseInt(band, 10)) ?? bands.at(-1);
  const column = NBCF_COLUMN_NAMES[columnId];
  const columnNote = usesRevolutionColumn ? `${column}, U.2` : column;
  if (!rules.has(SHORT_TIME_SCALE)) {
    return { factor: tableFactor, column, text: `factor ${tableFactor} (${columnNote})` };
  }
  const factor = tableFactor * SHORT_TIME_SCALE_FACTOR;
  return {
    factor,
    column,
    text: `factor ${tableFactor} × ${SHORT_TIME_SCALE_FACTOR} = ${factor} (${columnNote}, P.5)`,
  };
}
