// Action sheets for fire aboard (L.2, Z.11, L.3.3). See ../action-screen.js for the shape of an action.

import {
  BLAST_RADIUS_MM, ENHANCED_FIRE, blastRollsNeeded, enhancedFireRollsNeeded, fireCrew, fireFightingRollsNeeded,
  resolveBlast, resolveEnhancedFire, resolveFireFighting, resolveFireStart, resolveFirePartyAssignment,
  resolveMagazineFlooding,
} from '../../rules/fire.js';

const GROUP = 'Fire aboard';
const isBurning = ({ state }) => state.fires.length > 0;
const usesEnhancedFire = ({ rules }) => rules.has(ENHANCED_FIRE);
const unfoughtFires = { name: 'unfoughtFireIds', kind: 'fires', label: 'Fires left to burn (not fought)' };
const withoutRolls = (resolve) => ({ rollsNeeded: () => [], resolve });

export const FIRE_ACTIONS = [
  {
    id: 'fire-start', group: GROUP, title: 'A fire starts', rule: 'L.2',
    isOffered: () => true,
    fields: [],
    prepare: ({ ship, state, rules }) => withoutRolls(() => resolveFireStart({ ship, state, rules })),
  },
  {
    id: 'fire-fighting', group: GROUP, title: 'Fight the fires (end of turn)', rule: 'L.2.2',
    isOffered: (context) => isBurning(context) && !usesEnhancedFire(context),
    note: ({ ship }) => `Each fire needs ${fireCrew(ship).perFire} men (10% of the crew).`,
    fields: [unfoughtFires],
    prepare: ({ ship, state }, form) => {
      const input = { ship, state, unfoughtFireIds: form.unfoughtFireIds };
      return { rollsNeeded: (rolls) => fireFightingRollsNeeded(input, rolls), resolve: (rolls) => resolveFireFighting(input, rolls) };
    },
  },
  {
    id: 'enhanced-fire', group: GROUP, title: 'Fire step (start of turn)', rule: 'Z.11',
    isOffered: (context) => isBurning(context) && usesEnhancedFire(context),
    note: ({ ship }) => `Each fire needs ${fireCrew(ship).perFire} men (10% of the crew).`,
    fields: [unfoughtFires],
    prepare: ({ ship, state, table }, form) => {
      const input = { ship, state, wind: table.wind, unfoughtFireIds: form.unfoughtFireIds };
      return { rollsNeeded: (rolls) => enhancedFireRollsNeeded(input, rolls), resolve: (rolls) => resolveEnhancedFire(input, rolls) };
    },
  },
  {
    id: 'fire-party', group: GROUP, title: 'Assign a fire party', rule: 'Z.11.5',
    isOffered: (context) => usesEnhancedFire(context) && !context.state.fireParty,
    note: ({ ship }) => `${fireCrew(ship).fireParty} men (15% of the crew), for the rest of the game.`,
    fields: [],
    prepare: ({ ship, state }) => withoutRolls(() => resolveFirePartyAssignment({ ship, state })),
  },
  {
    id: 'flood-magazine', group: GROUP, title: 'Flood the magazine', rule: 'Z.11.4',
    isOffered: (context) => usesEnhancedFire(context) && isBurning(context) && !context.state.magazineFlooded,
    note: ({ ship }) => `${fireCrew(ship).magazineFlooding} men for one turn. The ship can no longer fire.`,
    fields: [],
    prepare: ({ ship, state }) => withoutRolls(() => resolveMagazineFlooding({ ship, state })),
  },
  {
    id: 'blast', group: GROUP, title: 'Caught in an explosion', rule: 'L.3.3',
    isOffered: () => true,
    fields: [{ name: 'distanceMm', kind: 'number', label: 'Distance to the explosion, mm', initial: BLAST_RADIUS_MM }],
    prepare: ({ ship, state, rules }, form) => {
      const input = { ship, state, rules, distanceMm: form.distanceMm };
      return { rollsNeeded: (rolls) => blastRollsNeeded(input, rolls), resolve: (rolls) => resolveBlast(input, rolls) };
    },
  },
];
