// Action sheets about the game as a whole (P.7).

import { performanceRating } from '../../rules/performance-rating.js';

const PERFORMANCE_RATING_RULE = 'P.7';
const hasGivenUp = (state) => state.status !== 'Active';

function rating({ game, table, ship }) {
  const result = performanceRating({
    ships: game.ships.map((entry) => ({ ship: entry, state: table.ships[entry.id] })),
    firstToSurrenderId: ship.id,
  });
  const percent = (shipId) => (result.ratings[shipId] === null ? 'no rating' : `${result.ratings[shipId]}%`);
  return {
    working: result.working,
    changes: {},
    summary: `Performance rating: ${game.ships.map((entry) => `${entry.name} ${percent(entry.id)}`).join(', ')}.`,
  };
}

export const GAME_ACTIONS = [
  {
    id: 'performance-rating', group: 'Game', title: 'Performance rating', rule: 'P.7',
    isOffered: ({ game, rules, state }) => rules.has(PERFORMANCE_RATING_RULE) && game.ships.length === 2 && hasGivenUp(state),
    note: () => 'For a duel, once this ship has struck: how each crew did against a paper duel of the same ships.',
    fields: [],
    prepare: (context) => ({ rollsNeeded: () => [], resolve: () => rating(context) }),
  },
];
