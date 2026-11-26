// Action sheets for grappling and boarding (I, Z.2.3, Z.7).

import { boardingRoundBlockedReason, boardingRoundRollsNeeded, resolveBoardingRound } from '../../rules/boarding.js';
import {
  EXPANDED_BOARDING, POOLS, POOL_LABELS, poolAllocationBlockedReason, resolvePoolAllocation,
} from '../../rules/boarding-pools.js';
import { volleyBlockedReason, volleyRollsNeeded, resolveVolley } from '../../rules/boarding-volley.js';
import {
  counterBoardingBlockedReason, counterBoardingRollsNeeded, resolveCounterBoarding,
} from '../../rules/counter-boarding.js';
import { damageCasualties } from '../../rules/crew-losses.js';
import {
  HEADING_OPPOSITE, HEADING_SAME, castOffBlockedReason, cutGrapplesBlockedReason, cutGrapplesRollsNeeded,
  grappleBlockedReason, grappleRollsNeeded, resolveCastOff, resolveCutGrapples, resolveGrapple,
} from '../../rules/grappling.js';
import { prizeCrewBlockedReason, prizeCrewRange, resolvePrizeCrew } from '../../rules/prize-crew.js';

const GROUP = 'Boarding';
const HEADINGS = [[HEADING_SAME, 'Same heading'], [HEADING_OPPOSITE, 'Opposite headings']];
const usesExpandedBoarding = ({ rules }) => rules.has(EXPANDED_BOARDING);
const isGrappled = ({ state }) => state.grappledTo.length > 0;
const isInContact = ({ state }) => isGrappled({ state }) || state.fouledWith.length > 0;

const shipsIn = (links) => ({ game }) => game.ships.filter((ship) => links.some((link) => link.shipId === ship.id));
const grappledShip = (label) => (
  { name: 'otherShipId', kind: 'otherShip', label, among: (context) => shipsIn(context.state.grappledTo)(context) });
const shipInContact = (label) => ({
  name: 'otherShipId',
  kind: 'otherShip',
  label,
  among: (context) => shipsIn([...context.state.grappledTo, ...context.state.fouledWith])(context),
});

/** A ship as the boarding rules take it: { ship, state, damageCasualties }. */
function sideOf({ game, table, rules }, shipId) {
  const ship = game.ships.find((entry) => entry.id === shipId);
  const state = table.ships[shipId];
  return { ship, state, damageCasualties: damageCasualties(ship, state, rules).casualties };
}
const thisSide = (context) => sideOf(context, context.ship.id);
const otherSide = (context, form) => sideOf(context, form.otherShipId);

/** An action on two sides whose rules module exports a blocked reason, the rolls needed and a resolver. */
function twoSided({ input, blockedReason, rollsNeeded, resolve }) {
  return {
    blockedReason: (context, form) => blockedReason(input(context, form)),
    prepare: (context, form) => {
      const built = input(context, form);
      return { rollsNeeded: (rolls) => rollsNeeded(built, rolls), resolve: (rolls) => resolve(built, rolls) };
    },
  };
}

export const BOARDING_ACTIONS = [
  {
    id: 'grapple', group: GROUP, title: 'Grapple', rule: 'I.1',
    isOffered: () => true,
    note: () => 'Ships touching or 20 mm or less apart.',
    fields: [
      { name: 'otherShipId', kind: 'otherShip', label: 'Grapples' },
      { name: 'relativeHeading', kind: 'choice', label: 'The two ships are on', options: HEADINGS },
    ],
    ...twoSided({
      input: (context, form) => ({
        grappler: thisSide(context), target: otherSide(context, form), relativeHeading: form.relativeHeading,
        time: context.time, rules: context.rules,
      }),
      blockedReason: grappleBlockedReason, rollsNeeded: grappleRollsNeeded, resolve: resolveGrapple,
    }),
  },
  {
    id: 'cut-grapples', group: GROUP, title: 'Cut the grapples', rule: 'I.5',
    isOffered: isGrappled,
    fields: [grappledShip('Grappled to')],
    ...twoSided({
      input: (context, form) => (
        { cutter: thisSide(context), other: otherSide(context, form), time: context.time, rules: context.rules }),
      blockedReason: cutGrapplesBlockedReason, rollsNeeded: cutGrapplesRollsNeeded, resolve: resolveCutGrapples,
    }),
  },
  {
    id: 'cast-off', group: GROUP, title: 'Cast off from a captured ship', rule: 'I.1.1',
    isOffered: isGrappled,
    fields: [grappledShip('Grappled to')],
    ...twoSided({
      input: (context, form) => ({ sides: [thisSide(context), otherSide(context, form)] }),
      blockedReason: castOffBlockedReason, rollsNeeded: () => [], resolve: resolveCastOff,
    }),
  },
  {
    id: 'boarding-round', group: GROUP, title: 'Board (one round, end of turn)', rule: 'I.2–I.4',
    isOffered: isInContact,
    note: () => 'This ship attacks. One round per turn, after a full turn of contact.',
    fields: [shipInContact('Boards')],
    ...twoSided({
      input: (context, form) => ({
        attacker: thisSide(context), defender: otherSide(context, form), time: context.time, rules: context.rules,
        contactSinceTurn: context.state.fouledWith.find((link) => link.shipId === form.otherShipId)?.sinceTurn,
      }),
      blockedReason: boardingRoundBlockedReason, rollsNeeded: boardingRoundRollsNeeded, resolve: resolveBoardingRound,
    }),
  },
  {
    id: 'volley', group: GROUP, title: 'Exchange volleys', rule: 'Z.7.3',
    isOffered: (context) => usesExpandedBoarding(context) && isGrappled(context),
    fields: [grappledShip('With')],
    ...twoSided({
      input: (context, form) => (
        { sides: [thisSide(context), otherSide(context, form)], time: context.time, rules: context.rules }),
      blockedReason: volleyBlockedReason, rollsNeeded: volleyRollsNeeded, resolve: resolveVolley,
    }),
  },
  {
    id: 'counter-boarding', group: GROUP, title: 'Counter-board', rule: 'Z.7.6',
    isOffered: (context) => usesExpandedBoarding(context) && isGrappled(context),
    note: () => 'This ship is the defender and sorties with her Reserve.',
    fields: [grappledShip('Against')],
    ...twoSided({
      input: (context, form) => (
        { defender: thisSide(context), attacker: otherSide(context, form), time: context.time, rules: context.rules }),
      blockedReason: counterBoardingBlockedReason, rollsNeeded: counterBoardingRollsNeeded, resolve: resolveCounterBoarding,
    }),
  },
  {
    id: 'crew-pools', group: GROUP, title: 'Split the crew into pools', rule: 'Z.7.1',
    isOffered: (context) => usesExpandedBoarding(context) && isGrappled(context),
    fields: [
      grappledShip('Against'),
      ...POOLS.map((pool) => ({ name: pool, kind: 'number', label: POOL_LABELS[pool], initial: 0 })),
    ],
    ...twoSided({
      input: (context, form) => ({
        side: thisSide(context), opponentId: form.otherShipId, rules: context.rules,
        pools: Object.fromEntries(POOLS.map((pool) => [pool, form[pool]])),
      }),
      blockedReason: poolAllocationBlockedReason, rollsNeeded: () => [], resolve: resolvePoolAllocation,
    }),
  },
  {
    id: 'prize-crew', group: GROUP, title: 'Put a prize crew aboard', rule: 'M.2, Z.7.8',
    isOffered: ({ game, table, ship }) => game.ships.some((other) => table.ships[other.id].capturedBy === ship.id),
    note: (context) => {
      if (!usesExpandedBoarding(context)) return 'The prize crew is HVN ÷ 12 of the prize.';
      const { minimum, maximum } = prizeCrewRange(thisSide(context));
      return `Between ${minimum} and ${maximum} men (10–25% of the available crew).`;
    },
    fields: [
      {
        name: 'otherShipId', kind: 'otherShip', label: 'Prize',
        among: ({ game, table, ship }) => game.ships.filter((other) => table.ships[other.id].capturedBy === ship.id),
      },
      { name: 'men', kind: 'number', label: 'Men sent (Z.7 only)', initial: 0 },
    ],
    ...twoSided({
      input: (context, form) => ({
        captor: thisSide(context), prize: otherSide(context, form), time: context.time, rules: context.rules, men: form.men,
      }),
      blockedReason: prizeCrewBlockedReason, rollsNeeded: () => [], resolve: resolvePrizeCrew,
    }),
  },
];
