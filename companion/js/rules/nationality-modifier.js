// The nationality gunnery modifier of a ship under the applied rules: F.9.1, or the table of the variant
// in play (P.5, P.10.5, U.1), as in rules/tables/nationality-modifiers.md.

import { NATIONS } from '../../../shared/nations.js';
import { gunneryModifier } from './ship-stats.js';
import { shortTurnModifier } from './time-scale.js';

const FLEET_RULE = 'P.9';
const REVOLUTION_RULE = 'U';

/** Returns { value, text, rule }: the modifier, where it comes from, and the rule that gives it. */
export function nationalityModifier(ship, rules) {
  const shortTurn = shortTurnModifier(ship, rules);
  if (shortTurn) return { value: shortTurn.value, text: `${shortTurn.nation}, 1½-minute turn`, rule: 'P.5' };
  const nation = NATIONS.find((entry) => entry.id === ship.nation);
  if (nation && rules.has(FLEET_RULE)) {
    return { value: Number(nation.fleet), text: `${nation.name}, fleet engagement`, rule: 'P.10.5' };
  }
  if (nation && rules.has(REVOLUTION_RULE)) {
    return { value: Number(nation.revolution), text: `${nation.name}, 1775–1783`, rule: 'U.1' };
  }
  return { value: gunneryModifier(ship), text: ship.service, rule: 'F.9.1' };
}

/** Special captains (Z.14) are entries of the Napoleonic ship-to-ship table only. */
export const usesNapoleonicTable = (rules) => !rules.has(FLEET_RULE) && !rules.has(REVOLUTION_RULE);
