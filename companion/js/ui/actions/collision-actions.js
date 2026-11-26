// Action sheets for collisions, fouling and ramming (K, P.3, K.4).

import {
  MINIMUM_SPACING_MM, RAMMING, collisionRollsNeeded, releaseRollsNeeded, resolveCollision, resolveManualRelease,
  resolveRam, resolveRelease, resolveSpacing, spacingRollsNeeded,
} from '../../rules/collisions.js';
import { withMerchantSurrender } from '../../rules/damage-followups.js';
import { MERCHANT_ATTACKS } from '../../rules/merchants.js';
import { totalMove } from '../../rules/orders.js';

const GROUP = 'Collisions';
const otherShip = (label) => ({ name: 'otherShipId', kind: 'otherShip', label });
const fouledShip = {
  name: 'otherShipId',
  kind: 'otherShip',
  label: 'Fouled with',
  among: ({ game, state }) => game.ships.filter((ship) => state.fouledWith.some((entry) => entry.shipId === ship.id)),
};
const isFouled = ({ state }) => state.fouledWith.length > 0;

/** Distance each of the two ships was ordered this turn, keyed by ship id. */
const speedsOf = (table, ships) => Object.fromEntries(
  ships.map((ship) => [ship.id, table.orders[ship.id] ? totalMove(table.orders[ship.id].phaseMoves) : 0]));

function pair(context, form) {
  const other = context.game.ships.find((ship) => ship.id === form.otherShipId);
  return { ships: [context.ship, other], states: context.table.ships, time: context.time };
}

/** Either ship may be an unarmed merchantman that strikes when an armed enemy runs afoul of her (P.6.1b). */
function runAfoul(result, { ships: [first, second], states }, rules) {
  const surrenderOf = (merchantman, enemy, outcome) => withMerchantSurrender(outcome, {
    attacked: { ship: merchantman, state: states[merchantman.id] }, enemy, attack: MERCHANT_ATTACKS.collision, rules,
  });
  return surrenderOf(second, first, surrenderOf(first, second, result));
}

export const COLLISION_ACTIONS = [
  {
    id: 'collision', group: GROUP, title: 'Collision', rule: 'K.1, K.2',
    isOffered: () => true,
    fields: [otherShip('Collides with')],
    prepare: (context, form) => {
      const input = { ...pair(context, form), speeds: speedsOf(context.table, pair(context, form).ships) };
      return {
        rollsNeeded: (rolls) => collisionRollsNeeded(input, rolls),
        resolve: (rolls) => runAfoul(resolveCollision(input, rolls), input, context.rules),
      };
    },
  },
  {
    id: 'ram', group: GROUP, title: 'Ram an enemy', rule: 'K.4',
    isOffered: ({ rules }) => rules.has(RAMMING),
    fields: [otherShip('Rams')],
    prepare: (context, form) => {
      const { ships: [rammer, target], states, time } = pair(context, form);
      const input = { rammer, target, states, time, rules: context.rules, speeds: speedsOf(context.table, [rammer, target]) };
      return { rollsNeeded: () => [], resolve: () => resolveRam(input) };
    },
  },
  {
    id: 'release', group: GROUP, title: 'Try to get free (end of turn)', rule: 'K.1.2',
    isOffered: isFouled,
    fields: [fouledShip],
    prepare: (context, form) => {
      const input = pair(context, form);
      return { rollsNeeded: (rolls) => releaseRollsNeeded(input, rolls), resolve: (rolls) => resolveRelease(input, rolls) };
    },
  },
  {
    id: 'manual-release', group: GROUP, title: 'Ships come apart', rule: 'K.2',
    isOffered: isFouled,
    fields: [fouledShip],
    prepare: (context, form) => ({ rollsNeeded: () => [], resolve: () => resolveManualRelease(pair(context, form)) }),
  },
  {
    id: 'spacing', group: GROUP, title: 'Line-ahead spacing challenged', rule: 'P.3',
    isOffered: () => true,
    note: () => 'This ship is the follower.',
    fields: [
      otherShip('Ship ahead'),
      { name: 'distanceMm', kind: 'number', label: 'Distance between them, mm', initial: MINIMUM_SPACING_MM },
    ],
    prepare: (context, form) => {
      const { ships: [follower, leader], states } = pair(context, form);
      const input = { follower, leader, states, distanceMm: form.distanceMm };
      return { rollsNeeded: (rolls) => spacingRollsNeeded(input, rolls), resolve: (rolls) => resolveSpacing(input, rolls) };
    },
  },
];
