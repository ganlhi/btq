// The d100 a side rolls on its nation's boarding casualty factor table (I.2.3), with its modifiers
// (I.3.1; crew quality under Z.1 or Z.7.5; merchantmen attacking, Z.10).

import { QUALITY_BOARDING_MODIFIERS, boardingFactor } from './boarding-tables.js';
import { EXPANDED_BOARDING } from './boarding-pools.js';
import { currentQuality } from './boarding-state.js';
import { isMerchantman } from './merchants.js';
import { gunCount } from './ship-stats.js';

const CREW_QUALITY_TIERS = 'Z.1';
const MERCHANT_MODIFIERS = 'Z.14';
const MERCHANT_ATTACKING_MODIFIER = -20;

const BRITISH_NATION = 'gb';
const BRITISH_NAVAL_SERVICE = 'Royal Navy, Bombay Marine';
const GUNS_FOR_MARINES = 12;
const NO_MARINES_MODIFIER = -10;

const PERCENT = 100;
// Each row: [minimum soldiers as percent of total crew, modifier], highest first.
const SOLDIER_MODIFIERS = [[20, 10], [10, 5]];

/** Soldiers and marines as a percent of the total crew. `ship.soldiers` is their number, 0 when absent. */
export const soldierPercent = (ship) => ((ship.soldiers ?? 0) / ship.crew) * PERCENT;

/** The factor a side reads for its roll: { factor, line } where line is the working. */
export function factorRoll(side, roll, time, rules) {
  return readFactor(side, roll, rollModifiers(side, time, rules), rules);
}

/** The same for the side that attacks: a merchantman attacking rolls at −20 (Z.10). */
export function attackingFactorRoll(side, roll, time, rules) {
  const modifiers = [...rollModifiers(side, time, rules), merchantAttackingModifier(side.ship, rules)];
  return readFactor(side, roll, modifiers.filter((modifier) => modifier !== null), rules);
}

function readFactor(side, roll, modifiers, rules) {
  const adjusted = modifiers.reduce((total, modifier) => total + modifier.value, roll);
  const { factor, text } = boardingFactor(side.ship.nation, adjusted, rules);
  const sum = modifiers.map(({ value, reason }) => ` ${value < 0 ? '−' : '+'} ${Math.abs(value)} (${reason})`).join('');
  const total = modifiers.length > 0 ? ` = ${adjusted}` : '';
  return { factor, line: { text: `${side.ship.name} rolls ${roll}${sum}${total} → ${text}`, rule: 'I.2.3' } };
}

function rollModifiers(side, time, rules) {
  return [marinesModifier(side.ship), soldiersModifier(side.ship), qualityModifier(side, time, rules)]
    .filter((modifier) => modifier !== null);
}

function merchantAttackingModifier(ship, rules) {
  return rules.has(MERCHANT_MODIFIERS) && isMerchantman(ship)
    ? { value: MERCHANT_ATTACKING_MODIFIER, reason: 'merchantman attacking, Z.10' }
    : null;
}

function marinesModifier(ship) {
  const isNaval = ship.nation === BRITISH_NATION && ship.service === BRITISH_NAVAL_SERVICE;
  return isNaval && gunCount(ship) < GUNS_FOR_MARINES
    ? { value: NO_MARINES_MODIFIER, reason: `under ${GUNS_FOR_MARINES} guns, no marines, I.3.1` }
    : null;
}

function soldiersModifier(ship) {
  const percent = soldierPercent(ship);
  const row = SOLDIER_MODIFIERS.find(([minimum]) => percent >= minimum);
  return row ? { value: row[1], reason: `soldiers at least ${row[0]}% of crew, I.3.1` } : null;
}

function qualityModifier({ ship, state }, time, rules) {
  if (!rules.has(CREW_QUALITY_TIERS) && !rules.has(EXPANDED_BOARDING)) return null;
  const quality = currentQuality(ship, state, time.turn, rules);
  const value = QUALITY_BOARDING_MODIFIERS[quality];
  const rule = rules.has(CREW_QUALITY_TIERS) ? 'Z.1.1' : 'Z.7.5';
  return value === 0 ? null : { value, reason: `${quality}, ${rule}` };
}
