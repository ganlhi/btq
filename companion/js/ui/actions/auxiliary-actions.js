// Action sheets for oars, kedging, towing and ships' boats (D.8, D.9, N, O).
// See ../action-screen.js for the shape of an action.

import { AUXILIARY_RULE } from '../../rules/auxiliary-movement.js';
import {
  BOAT_TOW, KEDGE, KEDGING_BOATS, KEDGING_MAX_DEPTH_FATHOMS, boatTowProblem, boatsBusyProblem, capstanCrew,
  kedgingProblem, resolveHaulageEnd, resolveHaulageRigging,
} from '../../rules/boat-haulage.js';
import {
  ABOARD, BOAT, BOAT_HANDLING_TURNS, BOAT_LOADING_TURNS, BOAT_LOADS, IN_THE_WATER, boatLaunchProblem,
  boatRecoveryProblem, boatsAboard, resolveBoatLaunch, resolveBoatLoss, resolveBoatRecovery,
} from '../../rules/boats.js';
import { oaredVessel } from '../../rules/oared-vessels-table.js';
import {
  fullRowingCrew, oarsChangeTurns, resolveOarsOut, resolveOarsStowed, resolveRowersChange,
} from '../../rules/oars.js';
import { SHIPS_OF_THE_LINE } from '../../rules/ship-rates.js';
import {
  LINE_PASSED, TOW_RIGGING_TURNS, TOW_ROPE_MAX_MM, resolveTowCastOff, resolveTowRigging, towRiggingProblem,
  towWindProblem,
} from '../../rules/towing.js';

const OARS_GROUP = 'Oars';
const BOATS_GROUP = 'Boats and kedging';
const TOWING_GROUP = 'Towing';

const withoutRolls = (resolve) => ({ rollsNeeded: () => [], resolve });
const whenApplied = (isOffered) => (context) => context.rules.has(AUXILIARY_RULE) && isOffered(context);
const boatCountField = (label) => ({ name: 'count', kind: 'number', label, initial: 1, isRequired: true });

const isHauledOrRigging = ({ state }) => Boolean(state.hauledBy ?? state.haulRigging);
const hasTowLine = ({ state }) => Boolean(state.towLine ?? state.towRigging);
const towInput = ({ game, ship, table }, form) => ({
  tug: ship,
  towed: game.ships.find((other) => other.id === form.otherShipId),
  states: table.ships,
  wind: table.wind,
  linePassed: form.linePassed,
});

const boatNote = `Each boat: ${BOAT.crew} men, ${BOAT.oars} oars, ${BOAT.speedMm} mm; she carries `
  + `${BOAT_LOADS.join(', or ')} (a kedge anchor or gun takes ${BOAT_LOADING_TURNS} turn to load or unload).`;

export const AUXILIARY_ACTIONS = [
  {
    id: 'oars-out', group: OARS_GROUP, title: 'Prepare the oars', rule: 'D.8.1',
    isOffered: whenApplied(({ ship, state }) => Boolean(oaredVessel(ship)) && !state.oarsOut && !state.oarsChange),
    note: ({ ship }) => {
      const vessel = oaredVessel(ship);
      return `${oarsChangeTurns(ship)} turns. ${vessel.oars} oars: ${vessel.speed} mm per turn in a calm `
        + `with ${fullRowingCrew(vessel)} rowers.`;
    },
    fields: [],
    prepare: ({ ship, state, time }) => withoutRolls(() => resolveOarsOut({ ship, state, time })),
  },
  {
    id: 'oars-stow', group: OARS_GROUP, title: 'Stow the oars', rule: 'D.8.2',
    isOffered: whenApplied(({ state }) => state.oarsOut && !state.oarsChange),
    note: ({ ship }) => `${oarsChangeTurns(ship)} turns before the ship proceeds under sail.`,
    fields: [],
    prepare: ({ ship, state, time }) => withoutRolls(() => resolveOarsStowed({ ship, state, time })),
  },
  {
    id: 'rowers', group: OARS_GROUP, title: 'Change the rowers', rule: 'D.8.2',
    isOffered: whenApplied(({ state }) => state.oarsOut || Boolean(state.oarsChange?.toOut)),
    note: ({ state }) => `Two men to an oar; ${state.rowers} rowers now.`,
    fields: [{ name: 'rowers', kind: 'number', label: 'Rowers', isRequired: true }],
    prepare: ({ ship, state, rules }, form) => withoutRolls(
      () => resolveRowersChange({ ship, state, rules, rowers: form.rowers })),
  },
  {
    id: 'boats-launch', group: BOATS_GROUP, title: 'Launch boats', rule: 'N.1.6',
    isOffered: whenApplied(({ state }) => boatsAboard(state) > 0 && !state.boatsChange),
    note: ({ state }) => `${BOAT_HANDLING_TURNS} turns. ${boatsAboard(state)} aboard. ${boatNote}`,
    fields: [boatCountField('Boats to launch')],
    blockedReason: ({ state }, form) => boatLaunchProblem(state, form.count),
    prepare: ({ ship, state, time }, form) => withoutRolls(
      () => resolveBoatLaunch({ ship, state, time, count: form.count })),
  },
  {
    id: 'boats-hoist', group: BOATS_GROUP, title: 'Hoist boats aboard', rule: 'N.1.6',
    isOffered: whenApplied(({ state }) => state.boatsLaunched > 0 && !state.boatsChange),
    note: ({ state }) => `${BOAT_HANDLING_TURNS} turns. ${state.boatsLaunched} in the water.`,
    fields: [boatCountField('Boats to hoist aboard')],
    problemBeforeMeasuring: ({ state }) => boatsBusyProblem(state),
    blockedReason: ({ state }, form) => boatRecoveryProblem(state, form.count),
    prepare: ({ ship, state, time }, form) => withoutRolls(
      () => resolveBoatRecovery({ ship, state, time, count: form.count })),
  },
  {
    id: 'boat-lost', group: BOATS_GROUP, title: 'A boat is destroyed', rule: 'N.1.4, N.1.7',
    isOffered: whenApplied(({ state }) => state.boatsLeft > 0),
    note: () => `A boat has an HVN of ${BOAT.hvn}; guns firing at her deduct 25 from their dice.`,
    fields: [{
      name: 'where', kind: 'choice', label: 'The boat was',
      options: [[IN_THE_WATER, 'In the water'], [ABOARD, 'Aboard']],
    }],
    blockedReason: ({ state }, form) => {
      const boatsThere = form.where === IN_THE_WATER ? state.boatsLaunched : boatsAboard(state);
      return boatsThere > 0 ? null : 'no boat there';
    },
    prepare: ({ ship, state }, form) => withoutRolls(() => resolveBoatLoss({ ship, state, where: form.where })),
  },
  {
    id: 'kedge', group: BOATS_GROUP, title: 'Prepare to kedge', rule: 'D.9',
    isOffered: whenApplied((context) => !SHIPS_OF_THE_LINE.includes(context.ship.className)
      && context.state.boatsLeft >= KEDGING_BOATS && !isHauledOrRigging(context)),
    note: ({ ship }) => `2 turns once ${KEDGING_BOATS} boats are in the water; in less than `
      + `${KEDGING_MAX_DEPTH_FATHOMS} fathoms. ${capstanCrew(ship).men} men at the capstan.`,
    fields: [],
    problemBeforeMeasuring: ({ ship, state }) => kedgingProblem(ship, state),
    prepare: ({ ship, state, time }) => withoutRolls(() => resolveHaulageRigging({ ship, state, time, by: KEDGE })),
  },
  {
    id: 'boat-tow', group: BOATS_GROUP, title: 'Rig a tow by the boats', rule: 'O.2.1',
    isOffered: whenApplied((context) => context.state.boatsLeft > 0 && !isHauledOrRigging(context)),
    note: () => '2 turns once all the boats are in the water, fully manned; in a calm only.',
    fields: [],
    problemBeforeMeasuring: ({ state, table }) => boatTowProblem(state, table.wind),
    prepare: ({ ship, state, time }) => withoutRolls(
      () => resolveHaulageRigging({ ship, state, time, by: BOAT_TOW })),
  },
  {
    id: 'haulage-end', group: BOATS_GROUP, title: 'Stop kedging or the boats\' tow', rule: 'D.9, O.2',
    isOffered: whenApplied(isHauledOrRigging),
    fields: [],
    prepare: ({ ship, state }) => withoutRolls(() => resolveHaulageEnd({ ship, state })),
  },
  {
    id: 'tow-rig', group: TOWING_GROUP, title: 'Rig a tow to another ship', rule: 'O.1',
    isOffered: whenApplied((context) => !hasTowLine(context)),
    note: () => `This ship tows. ${TOW_RIGGING_TURNS} turns; the rope is at most ${TOW_ROPE_MAX_MM} mm long.`,
    fields: [
      { name: 'otherShipId', kind: 'otherShip', label: 'Ship to tow' },
      {
        name: 'linePassed', kind: 'choice', label: 'The line is passed',
        options: [[LINE_PASSED.touching, 'Ships touching'], [LINE_PASSED.byBoat, 'By a boat']],
      },
    ],
    problemBeforeMeasuring: ({ table }) => towWindProblem(table.wind),
    blockedReason: (context, form) => towRiggingProblem(towInput(context, form)),
    prepare: (context, form) => withoutRolls(
      () => resolveTowRigging({ ...towInput(context, form), time: context.time })),
  },
  {
    id: 'tow-cast-off', group: TOWING_GROUP, title: 'Cast off the tow', rule: 'O.1',
    isOffered: whenApplied(hasTowLine),
    fields: [],
    prepare: ({ game, ship, state }) => withoutRolls(() => resolveTowCastOff({ ship, state, ships: game.ships })),
  },
];
