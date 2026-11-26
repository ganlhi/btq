// What an action sets off in other chapters of the rules.

import { withBoatsLostToMasts } from './boats.js';
import { merchantStrikesTo, resolveMerchantSurrender } from './merchants.js';

const AUXILIARY_RULE = 'N';

/**
 * A damage check result with one ship's boat destroyed per mast section lost (N.1). `state` is the
 * ship's log before the check. Unchanged when rule N is off or no section fell.
 */
export function withBoatsLost(result, { ship, state, rules }) {
  const sections = result.mastSectionsLost?.length ?? 0;
  if (!rules.has(AUXILIARY_RULE) || sections === 0 || state.boatsLeft === 0) return result;
  const boats = withBoatsLostToMasts(state, sections);
  const line = {
    text: `${sections} mast ${sections === 1 ? 'section' : 'sections'} lost: boats ${state.boatsLeft} → ${boats.boatsLeft}`,
    rule: 'N.1',
  };
  return {
    ...result,
    working: [...result.working, line],
    changes: { ...result.changes, [ship.id]: { ...result.changes[ship.id], ...boats } },
  };
}

/**
 * An action's result with the surrender of an unarmed merchantman it attacked (P.6.1b).
 * `attacked` is { ship, state } of the ship fired on or run afoul of, `attack` one of MERCHANT_ATTACKS.
 */
export function withMerchantSurrender(result, { attacked, enemy, attack, rules }) {
  if (!merchantStrikesTo(attacked, enemy, rules)) return result;
  const surrender = resolveMerchantSurrender({ merchantman: attacked, enemy, attack, rules });
  const { id } = attacked.ship;
  return {
    ...result,
    working: [...result.working, ...surrender.working],
    changes: { ...result.changes, [id]: { ...result.changes[id], ...surrender.changes[id] } },
    summary: `${result.summary} ${surrender.summary}`,
  };
}
