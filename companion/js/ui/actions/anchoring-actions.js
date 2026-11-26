// Action sheets for shallow water, grounding, anchors and springs (J). See ../action-screen.js for the
// shape of an action.

import {
  MAX_PIVOT_POINTS, SHALLOW_WATER, anchorDropBlockedReason, anchorWeighingBlockedReason, anchorWorkCrew,
  anchorWorkText, cableCuttingBlockedReason, isKedgingRollDue, kedgingOffBlockedReason, kedgingOffRollsNeeded,
  leadCastBlockedReason, minimumDepth, resolveAnchorDrop, resolveAnchorWeighing, resolveCableCutting,
  resolveKedgingOff, resolveKedgingOffStart, resolveLeadCast, resolveRefloating, resolveShallowWater,
  resolveSpringPivot, resolveSpringRigging, springPivotBlockedReason, springRiggingBlockedReason,
} from '../../rules/shallow-water.js';

const GROUP = 'Shallow water and anchoring';
const DEEPEST_CHARTED_FATHOMS = 10;
const HALF_FATHOMS = Array.from({ length: DEEPEST_CHARTED_FATHOMS * 2 }, (_, index) => (index + 1) / 2);
const DEPTH_OPTIONS = HALF_FATHOMS.map((depth) => [depth, `${depth} ${depth === 1 ? 'fathom' : 'fathoms'}`]);
const TO_PORT = -1;
const TO_STARBOARD = 1;
const PIVOT_DIRECTIONS = [[TO_PORT, 'To port'], [TO_STARBOARD, 'To starboard']];

const usesShallowWater = ({ rules }) => rules.has(SHALLOW_WATER);
const hasNoListedDepth = ({ ship }) => minimumDepth(ship.className) === null;

const depthFields = [
  { name: 'depth', kind: 'select', label: 'Depth here', options: () => DEPTH_OPTIONS },
  {
    name: 'minimumDepth', kind: 'select', label: 'Least depth that floats her', options: () => DEPTH_OPTIONS,
    isShown: hasNoListedDepth,
  },
];
const depthNote = ({ ship }) => (hasNoListedDepth({ ship })
  ? `The rules list no minimum depth for a ${ship.className}: agree on one.`
  : `A ${ship.className} needs ${minimumDepth(ship.className)} fathoms (J.1.2).`);
const depthInput = ({ ship, state, time }, form) => (
  { ship, state, time, depth: form.depth, minimumDepth: form.minimumDepth });

/** What the ship's anchor party is busy with, for the note of every sheet that orders more work. */
const workNote = ({ ship, state }) => (state.anchorWork
  ? `In hand: ${anchorWorkText(state)}, ${anchorWorkCrew(ship, state)} men.`
  : '');

/** An order without dice, resolved by a rules function that has its own blocked reason. */
function order(blockedReason, resolve, extraInput = () => ({})) {
  const input = ({ ship, state, time, rules }, form) => ({ ship, state, time, rules, ...extraInput(form) });
  return {
    blockedReason: (context, form) => blockedReason(input(context, form)),
    prepare: (context, form) => ({ rollsNeeded: () => [], resolve: () => resolve(input(context, form)) }),
  };
}

export const ANCHORING_ACTIONS = [
  {
    id: 'shallow-water', group: GROUP, title: 'Enters shallow water', rule: 'J.2',
    isOffered: (context) => usesShallowWater(context) && !context.state.isAground,
    note: depthNote,
    fields: depthFields,
    prepare: (context, form) => (
      { rollsNeeded: () => [], resolve: () => resolveShallowWater(depthInput(context, form)) }),
  },
  {
    id: 'cast-lead', group: GROUP, title: 'Cast the lead', rule: 'J.4',
    isOffered: usesShallowWater,
    note: depthNote,
    fields: depthFields,
    problemBeforeMeasuring: (context) => leadCastBlockedReason(context),
    prepare: (context, form) => ({ rollsNeeded: () => [], resolve: () => resolveLeadCast(depthInput(context, form)) }),
  },
  {
    id: 'kedge-off', group: GROUP, title: 'Kedge off', rule: 'J.3',
    isOffered: (context) => usesShallowWater(context) && context.state.isAground && !isKedgingRollDue(context.state),
    note: workNote,
    fields: [],
    ...order(kedgingOffBlockedReason, resolveKedgingOffStart),
  },
  {
    id: 'kedging-result', group: GROUP, title: 'Kedging off: result', rule: 'J.3.4',
    isOffered: (context) => usesShallowWater(context) && isKedgingRollDue(context.state),
    fields: [],
    prepare: ({ ship, state }) => {
      const input = { ship, state };
      return {
        rollsNeeded: (rolls) => kedgingOffRollsNeeded(input, rolls),
        resolve: (rolls) => resolveKedgingOff(input, rolls),
      };
    },
  },
  {
    id: 'refloat', group: GROUP, title: 'Towed off or floated by the tide', rule: 'J.2.2',
    isOffered: (context) => usesShallowWater(context) && context.state.isAground,
    fields: [],
    prepare: ({ ship, state }) => ({ rollsNeeded: () => [], resolve: () => resolveRefloating({ ship, state }) }),
  },
  {
    id: 'drop-anchor', group: GROUP, title: 'Drop anchor', rule: 'J.6',
    isOffered: (context) => usesShallowWater(context) && !context.state.isAnchored && !context.state.isAground,
    note: () => 'At any point of her movement: she stops where the anchor is dropped.',
    fields: [],
    ...order(anchorDropBlockedReason, resolveAnchorDrop),
  },
  {
    id: 'weigh-anchor', group: GROUP, title: 'Weigh anchor', rule: 'J.7',
    isOffered: (context) => usesShallowWater(context) && context.state.isAnchored,
    note: workNote,
    fields: [],
    ...order(anchorWeighingBlockedReason, resolveAnchorWeighing),
  },
  {
    id: 'cut-cable', group: GROUP, title: 'Cut the cable', rule: 'J.8',
    isOffered: (context) => usesShallowWater(context) && context.state.isAnchored,
    note: (context) => `The anchor is lost. ${workNote(context)}`,
    fields: [],
    ...order(cableCuttingBlockedReason, resolveCableCutting),
  },
  {
    id: 'rig-springs', group: GROUP, title: 'Rig springs on the cable', rule: 'J.9',
    isOffered: (context) => usesShallowWater(context) && context.state.isAnchored && !context.state.springsRigged,
    note: workNote,
    fields: [],
    ...order(springRiggingBlockedReason, resolveSpringRigging),
  },
  {
    id: 'spring-pivot', group: GROUP, title: 'Pivot on the springs', rule: 'J.9.3',
    isOffered: (context) => usesShallowWater(context) && context.state.isAnchored && context.state.springsRigged,
    note: (context) => `Up to ${MAX_PIVOT_POINTS} points over 3 turns. ${workNote(context)}`,
    fields: [
      { name: 'direction', kind: 'choice', label: 'Pivots', options: PIVOT_DIRECTIONS },
      { name: 'points', kind: 'number', label: 'Points', initial: 0, isRequired: true },
    ],
    ...order(springPivotBlockedReason, resolveSpringPivot, (form) => ({ points: form.direction * form.points })),
  },
];
