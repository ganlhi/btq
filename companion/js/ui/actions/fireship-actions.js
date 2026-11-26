// Action sheets for fireships and burning your own ship (L.1.1, L.3.1, L.3.2). See ../action-screen.js.

import {
  ABANDON_FIRESHIP_WITHIN_CM, FIRESHIPS, explosionRollBlockedReason, explosionRollsNeeded,
  fireshipAbandonBlockedReason, fireshipContactBlockedReason, fireshipContactRollsNeeded,
  fireshipDesignationBlockedReason, fireshipWindShiftBlockedReason, resolveExplosionRoll, resolveFireshipAbandon,
  resolveFireshipContact, resolveFireshipDesignation, resolveFireshipWindShift, resolveShipBurning,
  shipBurningBlockedReason,
} from '../../rules/fireships.js';

const GROUP = 'Fireships';
const FIRST_TURN = 1;

const usesFireships = ({ rules }) => rules.has(FIRESHIPS);
const isFireship = (context) => usesFireships(context) && context.state.isFireship;
const isAbandonedFireship = (context) => isFireship(context) && Boolean(context.state.selfDestruction);

/** An action whose rules module exports a blocked reason, the rolls needed and a resolver for one input. */
function resolvedBy({ input, blockedReason, rollsNeeded = () => [], resolve }) {
  return {
    blockedReason: (context, form) => blockedReason(input(context, form)),
    prepare: (context, form) => {
      const built = input(context, form);
      return { rollsNeeded: (rolls) => rollsNeeded(built, rolls), resolve: (rolls) => resolve(built, rolls) };
    },
  };
}

const shipInput = ({ ship, state, time, rules }) => ({ ship, state, time, rules });

export const FIRESHIP_ACTIONS = [
  {
    id: 'fireship-designate', group: GROUP, title: 'Prepare as a fireship', rule: 'L.3.1',
    isOffered: (context) => usesFireships(context) && context.time.turn === FIRST_TURN && !context.state.isFireship,
    note: () => 'Before the game begins. Generally a small frigate or a lesser vessel.',
    fields: [],
    ...resolvedBy({
      input: shipInput, blockedReason: fireshipDesignationBlockedReason, resolve: resolveFireshipDesignation,
    }),
  },
  {
    id: 'fireship-abandon', group: GROUP, title: 'Crew abandons the fireship', rule: 'L.3.1',
    isOffered: (context) => isFireship(context) && !context.state.selfDestruction,
    note: () => `Within ${ABANDON_FIRESHIP_WITHIN_CM} cm of the target. The helm is tied: she keeps her course.`,
    fields: [{
      name: 'distanceCm', kind: 'number', label: 'Distance to the target, cm', initial: ABANDON_FIRESHIP_WITHIN_CM,
      isRequired: true,
    }],
    ...resolvedBy({
      input: (context, form) => ({ ...shipInput(context), distanceCm: form.distanceCm }),
      blockedReason: fireshipAbandonBlockedReason, resolve: resolveFireshipAbandon,
    }),
  },
  {
    id: 'fireship-wind-shift', group: GROUP, title: 'The wind shifts on the fireship', rule: 'L.3.1',
    isOffered: (context) => isAbandonedFireship(context) && !context.state.driftsToLeeward,
    note: () => 'After a wind check that changed the direction of the wind.',
    fields: [],
    ...resolvedBy({
      input: ({ ship, state, table }) => ({ ship, state, wind: table.wind }),
      blockedReason: fireshipWindShiftBlockedReason, resolve: resolveFireshipWindShift,
    }),
  },
  {
    id: 'fireship-contact', group: GROUP, title: 'Touches her target', rule: 'L.3.2',
    isOffered: isAbandonedFireship,
    note: () => 'Her base touches the target: grappled automatically. Do not record a collision as well.',
    fields: [{ name: 'otherShipId', kind: 'otherShip', label: 'Target' }],
    ...resolvedBy({
      input: ({ game, table, ship, state, time, rules }, form) => ({
        fireship: { ship, state },
        target: { ship: game.ships.find((other) => other.id === form.otherShipId), state: table.ships[form.otherShipId] },
        time, rules,
      }),
      blockedReason: fireshipContactBlockedReason, rollsNeeded: fireshipContactRollsNeeded,
      resolve: resolveFireshipContact,
    }),
  },
  {
    id: 'burn-ship', group: GROUP, title: 'Burn the ship', rule: 'L.1.1',
    isOffered: (context) => usesFireships(context) && !context.state.isFireship && !context.state.selfDestruction
      && !context.state.shipAbandoned,
    note: () => 'The crew takes to the boats and a fire party of 20 men sets her alight.',
    fields: [],
    ...resolvedBy({ input: shipInput, blockedReason: shipBurningBlockedReason, resolve: resolveShipBurning }),
  },
  {
    id: 'explosion-roll', group: GROUP, title: 'Explosion roll', rule: 'L.3.2',
    isOffered: (context) => usesFireships(context) && Boolean(context.state.selfDestruction),
    note: ({ state }) => `One roll a turn from turn ${state.selfDestruction?.explosionRollsFromTurn}.`,
    fields: [],
    ...resolvedBy({
      input: shipInput, blockedReason: explosionRollBlockedReason, rollsNeeded: explosionRollsNeeded,
      resolve: resolveExplosionRoll,
    }),
  },
];
