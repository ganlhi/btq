// Action sheets for gunnery, the damage check and the repairs that follow (F, G, E.2.8, E.3, H.1.9).

import { damageCheckRollsNeeded, resolveDamageCheck } from '../../rules/damage-check.js';
import { withBoatsLost, withMerchantSurrender } from '../../rules/damage-followups.js';
import { MERCHANT_ATTACKS } from '../../rules/merchants.js';
import {
  batteryProblem, batterySides, fireProblem, fireRollsNeeded, firingBatteries, resolveFire,
} from '../../rules/gunnery.js';
import {
  AIM_HIGH, AIM_LOW, BALL, BOW_RAKE, FLEET_RULE, LEEWARD, STERN_RAKE, WINDWARD,
} from '../../rules/gunnery-tables.js';
import {
  resolveJuryRigStart, resolveWheelRepairStart, resolveWreckageClearing, wreckageClearingRollsNeeded,
} from '../../rules/repairs.js';
import { isMastLost, mastPlan } from '../../rules/sail-plan.js';
import { resolveWaterlineSinking, waterlineSinkingRollsNeeded } from '../../rules/ship-upkeep.js';
import { BATTERY_LABELS, shotName, shotOptions } from '../batteries.js';

const GUNNERY = 'Gunnery';
const DAMAGE = 'Damage';
const SHOT_CHANGE_RULE = 'F.1.3';
const WIND_GAUGE_RULE = 'Z.5';
const BOATS_RULE = 'N';
const WATERLINE_HITS_TO_CHECK = 3;
const TARGET_SIDES = [['port', 'Port'], ['starboard', 'Starboard'], ['bow', 'Bow'], ['stern', 'Stern']];
const AIM_OPTIONS = [[AIM_LOW, 'Low'], [AIM_HIGH, 'High']];
const RAKE_OPTIONS = [[null, 'No rake'], [BOW_RAKE, 'Bow rake'], [STERN_RAKE, 'Stern rake']];
const GAUGE_OPTIONS = [[null, 'Neither'], [WINDWARD, 'Windward'], [LEEWARD, 'Leeward']];

const usesShotChanges = ({ rules }) => rules.has(SHOT_CHANGE_RULE);
const usesFleetGunnery = ({ rules }) => rules.has(FLEET_RULE);
/** The ship's batteries, those that cannot fire now marked with the reason. */
function batteriesToFire({ rules, time, table, ship, state }) {
  const problemOf = (side) => batteryProblem({ rules, time, wind: table.wind, firer: ship, firerState: state, side });
  return batterySides(ship, rules).map((side) => [side, BATTERY_LABELS[side], problemOf(side)]);
}
const firingSide = {
  name: 'side',
  kind: 'select',
  label: 'Battery',
  options: batteriesToFire,
  initial: (context) => (batteriesToFire(context).find(([, , problem]) => !problem) ?? batteriesToFire(context)[0])?.[0] ?? null,
};

/** With shot changes (F.1.3) a battery fires what it has loaded; otherwise the shot is chosen when firing. */
const shotFired = (context, form) => (usesShotChanges(context) ? context.state.loadedShot[form.side] : form.shot);

/** The reason a resolver refuses, read from the error it throws; null when it accepts. */
function refusal(attempt) {
  try {
    attempt();
    return null;
  } catch (error) {
    return error.message;
  }
}

function fireInput(context, form) {
  const { game, table, ship, state, rules, time } = context;
  return {
    rules, time, wind: table.wind,
    firer: ship, firerState: state,
    target: game.ships.find((other) => other.id === form.otherShipId), targetState: table.ships[form.otherShipId],
    side: form.side, aim: form.aim, shot: shotFired(context, form), rangeCm: form.rangeCm, targetSide: form.targetSide,
    rake: form.rake, gauge: form.gauge, isPartial: form.isPartial, targetIsBoat: form.targetIsBoat,
  };
}

function fireNote(context) {
  const declaration = usesShotChanges(context)
    ? 'The battery fires the shot it has loaded; changing shot is an order (F.1.3). Declare the aim, then measure the range.'
    : 'Declare the aim and the shot, then measure the range to the nearest part of the target.';
  return usesFleetGunnery(context)
    ? `${declaration} One roll serves the long guns and the carronades of the broadside (P.11).`
    : declaration;
}

const shipInput = ({ rules, time, table, ship, state }) => ({ rules, time, wind: table.wind, ship, state });
const lostMasts = ({ ship, state }) => (mastPlan(ship.sails) ?? [])
  .filter((mast) => mast.isMast && isMastLost(mast, state.mastSectionsLost)).map((mast) => [mast.name, mast.name]);

export const GUNNERY_ACTIONS = [
  {
    id: 'fire', group: GUNNERY, title: 'Fire', rule: 'F.9',
    isOffered: ({ ship, rules }) => batterySides(ship, rules).length > 0,
    problemBeforeMeasuring: (context, form) => batteriesToFire(context).find(([side]) => side === form.side)?.[2] ?? null,
    note: fireNote,
    fields: [
      firingSide,
      { name: 'otherShipId', kind: 'otherShip', label: 'Target' },
      { name: 'aim', kind: 'choice', label: 'Aim', options: AIM_OPTIONS },
      { name: 'shot', kind: 'select', label: 'Shot', options: () => shotOptions, initial: BALL, isShown: (context) => !usesShotChanges(context) },
      {
        name: 'loadedShot', kind: 'readout', label: 'Shot loaded', isShown: usesShotChanges,
        text: (context, form) => shotName(shotFired(context, form)),
      },
      { name: 'rangeCm', kind: 'number', label: 'Range, cm', initial: 0, isRequired: true },
      {
        // The side hit only decides which guns are lost, and a fleet engagement tracks none (P.9).
        name: 'targetSide', kind: 'select', label: 'Side of the target hit', options: () => TARGET_SIDES,
        isShown: (context) => !usesFleetGunnery(context),
      },
      { name: 'rake', kind: 'select', label: 'Rake', options: () => RAKE_OPTIONS },
      { name: 'gauge', kind: 'select', label: 'Firer is to', options: () => GAUGE_OPTIONS, isShown: ({ rules }) => rules.has(WIND_GAUGE_RULE) },
      { name: 'isPartial', kind: 'flag', label: 'Under half the target in arc', isShown: usesShotChanges },
      { name: 'targetIsBoat', kind: 'flag', label: "The target is a ship's boat", isShown: ({ rules }) => rules.has(BOATS_RULE) },
    ],
    blockedReason: (context, form) => fireProblem(fireInput(context, form)),
    notices: (context, form) => firingBatteries(fireInput(context, form))
      .filter((battery) => battery.problem)
      .map((battery) => `The ${battery.label} do not fire: ${battery.problem.text} (${battery.problem.rule}).`),
    prepare: (context, form) => {
      const input = fireInput(context, form);
      const fired = { attacked: { ship: input.target, state: input.targetState }, enemy: context.ship, attack: MERCHANT_ATTACKS.fire, rules: context.rules };
      return {
        rollsNeeded: (rolls) => fireRollsNeeded(input, rolls),
        resolve: (rolls) => withMerchantSurrender(resolveFire(input, rolls), fired),
      };
    },
  },
  {
    id: 'damage-check', group: DAMAGE, title: 'Damage check', rule: 'G.1',
    isOffered: ({ state }) => state.pendingDamage.length > 0,
    fields: [],
    prepare: (context) => {
      const input = shipInput(context);
      return { rollsNeeded: (rolls) => damageCheckRollsNeeded(input, rolls), resolve: (rolls) => withBoatsLost(resolveDamageCheck(input, rolls), context) };
    },
  },
  {
    id: 'clear-wreckage', group: DAMAGE, title: 'Cut the wreckage free', rule: 'E.2.8',
    isOffered: ({ state }) => state.wreckage.length > 0,
    fields: [{ name: 'mast', kind: 'select', label: 'Mast', options: ({ state }) => state.wreckage.map((entry) => [entry.mast, entry.mast]) }],
    blockedReason: (context, form) => refusal(() => wreckageClearingRollsNeeded({ ...shipInput(context), mast: form.mast }, {})),
    prepare: (context, form) => {
      const input = { ...shipInput(context), mast: form.mast };
      return { rollsNeeded: (rolls) => wreckageClearingRollsNeeded(input, rolls), resolve: (rolls) => resolveWreckageClearing(input, rolls) };
    },
  },
  {
    id: 'repair-wheel', group: DAMAGE, title: 'Repair the wheel', rule: 'H.1.9',
    isOffered: ({ state }) => state.wheelLost,
    fields: [],
    blockedReason: (context) => refusal(() => resolveWheelRepairStart(shipInput(context))),
    prepare: (context) => ({ rollsNeeded: () => [], resolve: () => resolveWheelRepairStart(shipInput(context)) }),
  },
  {
    id: 'jury-rig', group: DAMAGE, title: 'Jury rig a mast', rule: 'E.3',
    isOffered: (context) => lostMasts(context).length > 0,
    fields: [{ name: 'mast', kind: 'select', label: 'Mast', options: lostMasts }],
    blockedReason: (context, form) => refusal(() => resolveJuryRigStart({ ...shipInput(context), mast: form.mast })),
    prepare: (context, form) => (
      { rollsNeeded: () => [], resolve: () => resolveJuryRigStart({ ...shipInput(context), mast: form.mast }) }),
  },
  {
    id: 'waterline-check', group: DAMAGE, title: 'Waterline check (start of turn)', rule: 'Z.5.4',
    isOffered: ({ rules, state }) => rules.has(WIND_GAUGE_RULE) && state.waterlineHits >= WATERLINE_HITS_TO_CHECK,
    fields: [],
    prepare: ({ ship, state }) => {
      const input = { ship, state };
      return { rollsNeeded: (rolls) => waterlineSinkingRollsNeeded(input, rolls), resolve: (rolls) => resolveWaterlineSinking(input, rolls) };
    },
  },
];
