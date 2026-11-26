// Action sheets for movement mishaps (D.2.4).

import { inIronsRollsNeeded, resolveInIrons } from '../../rules/movement.js';

const IN_IRONS_SAIL_LOSS_RULE = 'D.2.4';

export const MOVEMENT_ACTIONS = [
  {
    id: 'in-irons', group: 'Movement', title: 'Caught in irons', rule: 'D.2.4',
    isOffered: ({ rules }) => rules.has(IN_IRONS_SAIL_LOSS_RULE),
    note: () => 'When the ship ends up stopped head to wind without tacking.',
    fields: [],
    prepare: ({ ship, state }) => {
      const input = { ship, state };
      return { rollsNeeded: (rolls) => inIronsRollsNeeded(input, rolls), resolve: (rolls) => resolveInIrons(input, rolls) };
    },
  },
];
