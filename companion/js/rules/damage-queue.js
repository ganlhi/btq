// Hull damage dealt outside gunnery (collisions, ramming, fires) goes through the damage check like
// any other, so that it costs its Surrender Points and guns (G.1).

import { damagePacket } from './gunnery-state.js';

/**
 * `changes` as a rules module returned them, with any rise in hull damage moved to the ship's
 * pending damage. `states` holds the Battle Logs before the changes, keyed by ship id.
 */
export function withHullDamageQueued(changes, states) {
  return Object.fromEntries(Object.entries(changes).map(([shipId, fields]) => {
    const state = states[shipId];
    if (fields.hullDamage === undefined || fields.hullDamage <= state.hullDamage) return [shipId, fields];
    const { hullDamage, ...others } = fields;
    const packet = damagePacket({ hull: hullDamage - state.hullDamage });
    return [shipId, { ...others, pendingDamage: [...(fields.pendingDamage ?? state.pendingDamage), packet] }];
  }));
}
