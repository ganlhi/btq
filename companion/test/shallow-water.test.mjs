import assert from 'node:assert/strict';
import test from 'node:test';
import { initialBoardingState } from '../js/rules/boarding-state.js';
import { SHIP_CLASSES } from '../js/rules/ship-classes.js';
import {
  CUT_CABLE, KEDGE_OFF, PIVOT_ON_SPRINGS, WEIGH_ANCHOR, anchorDropBlockedReason, anchorWeighingBlockedReason,
  anchorWorkCrew, anchorWorkText, anchoringAtEndOfTurn, cableCuttingBlockedReason, initialAnchoringState,
  isHeldFast, isKedgingRollDue, kedgingOffBlockedReason, kedgingOffRollsNeeded, leadCastBlockedReason,
  minimumDepth, resolveAnchorDrop, resolveAnchorWeighing, resolveCableCutting, resolveKedgingOff,
  resolveKedgingOffStart, resolveLeadCast, resolveRefloating, resolveShallowWater, resolveSpringPivot,
  resolveSpringRigging, springPivotBlockedReason, springRiggingBlockedReason,
} from '../js/rules/shallow-water.js';

const RULES = new Set(['J']);

const gloire = {
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Republican Navy 1792–1801', className: '5th rate',
  tonnage: 951, crew: 300, quality: 'experienced', sails: 10, side: 0,
  guns: [{ count: 26, pounds: 12, carronade: false, position: 'broadside' }],
};
const inexperienced = { ...gloire, quality: 'inexperienced' };

const stateWith = (fields = {}) => ({ heading: 0, ...initialBoardingState(), ...initialAnchoringState(), ...fields });
const orderOf = (fields = {}, ship = gloire) => (
  { ship, state: stateWith(fields), time: { turn: 4, phase: 1 }, rules: RULES });
const anchored = (fields = {}, ship = gloire) => orderOf({ isAnchored: true, ...fields }, ship);

/** The state after `turns` ends of turn, with the working lines of the last one. */
function afterTurns(state, turns) {
  let current = state;
  let working = [];
  for (let turn = 0; turn < turns; turn += 1) {
    const end = anchoringAtEndOfTurn(current);
    current = { ...current, ...end.fields };
    working = end.working;
  }
  return { state: current, working };
}
const started = (order, result) => ({ ...order.state, ...result.changes[order.ship.id] });

test('minimum depths are those of J.1.2', () => {
  const depths = {
    '1st rate': 5, '2nd rate': 4.5, '3rd rate': 4, '4th rate': 3.5, '5th rate': 3, '6th rate': 2.5,
    'Sloop / corvette': 2, Brig: 2, 'Schooner (double topsail)': 1.5, 'Schooner (single topsail)': 1.5,
    Cutter: 1.5, Gunboat: 1,
  };
  for (const [className, depth] of Object.entries(depths)) assert.equal(minimumDepth(className), depth, className);
});

test('a class the wiki gives no depth for has none, and every class is answered', () => {
  assert.equal(minimumDepth('Snow'), null);
  assert.equal(minimumDepth('Large frigate / razee'), null);
  for (const { name } of SHIP_CLASSES) assert.doesNotThrow(() => minimumDepth(name));
});

test('a ship grounds in less water than her minimum depth, and floats in exactly that depth (J.2.1)', () => {
  const state = stateWith();
  const floats = resolveShallowWater({ ship: gloire, state, depth: 3 });
  assert.equal(floats.aground, false);
  assert.deepEqual(floats.changes, {});

  const grounds = resolveShallowWater({ ship: gloire, state, depth: 2.5 });
  assert.equal(grounds.aground, true);
  assert.deepEqual(grounds.changes, { gloire: { isAground: true } });
  assert.equal(grounds.working[0].rule, 'J.2.1');
  assert.throws(() => resolveShallowWater({ ship: gloire, state: stateWith({ isAground: true }), depth: 1 }), /already/);
});

test('a class without a listed depth uses the depth the players give', () => {
  const snow = { ...gloire, className: 'Snow' };
  assert.throws(() => resolveShallowWater({ ship: snow, state: stateWith(), depth: 2 }), /no minimum depth/);
  assert.equal(resolveShallowWater({ ship: snow, state: stateWith(), depth: 1.5, minimumDepth: 2 }).aground, true);
});

test('a ship at anchor or aground is held fast', () => {
  assert.equal(isHeldFast(stateWith()), false);
  assert.equal(isHeldFast(stateWith({ isAnchored: true })), true);
  assert.equal(isHeldFast(stateWith({ isAground: true })), true);
});

test('the lead tells the depth and may be cast once every three turns while moving (J.4)', () => {
  const cast = resolveLeadCast({ ...orderOf(), depth: 2 });
  assert.deepEqual(cast.changes, { gloire: { lastLeadTurn: 4 } });
  assert.equal(cast.wouldGround, true);
  assert.equal(resolveLeadCast({ ...orderOf(), depth: 4 }).wouldGround, false);

  const turn = (number) => ({ turn: number, phase: 1 });
  const moving = stateWith({ lastLeadTurn: 4 });
  assert.match(leadCastBlockedReason({ ship: gloire, state: moving, time: turn(6) }), /J\.4\.3/);
  assert.equal(leadCastBlockedReason({ ship: gloire, state: moving, time: turn(7) }), null);
  const atAnchor = stateWith({ lastLeadTurn: 4, isAnchored: true });
  assert.equal(leadCastBlockedReason({ ship: gloire, state: atAnchor, time: turn(5) }), null);
});

test('dropping anchor stops the ship at once and takes 20% of the crew for the turn (J.6)', () => {
  const order = orderOf();
  const drop = resolveAnchorDrop(order);
  const state = started(order, drop);
  assert.equal(state.isAnchored, true);
  assert.equal(anchorWorkCrew(gloire, state), 60);
  const end = afterTurns(state, 1);
  assert.equal(end.state.anchorWork, null);
  assert.equal(end.state.isAnchored, true);
  assert.equal(anchorWorkCrew(gloire, end.state), 0);

  assert.match(anchorDropBlockedReason(anchored()), /already at anchor/);
  assert.match(anchorDropBlockedReason(orderOf({ isAground: true })), /aground/);
});

test('weighing anchor takes 3 turns, 5 for an inexperienced crew, with 20% of the crew (J.7)', () => {
  const order = anchored({ springsRigged: true });
  const weigh = resolveAnchorWeighing(order);
  assert.equal(weigh.turnsLeft, 3);
  assert.deepEqual(weigh.changes.gloire.anchorWork, { type: WEIGH_ANCHOR, turnsLeft: 3, crewPct: 20 });
  const state = started(order, weigh);
  assert.equal(anchorWorkText(state), 'weighing anchor, 3 turns left');
  assert.equal(afterTurns(state, 2).state.isAnchored, true);
  const done = afterTurns(state, 3);
  assert.equal(done.state.isAnchored, false);
  assert.equal(done.state.springsRigged, false);
  assert.equal(done.state.anchorWork, null);
  assert.equal(done.working[0].rule, 'J.7');

  assert.equal(resolveAnchorWeighing(anchored({}, inexperienced)).turnsLeft, 5);
  assert.match(anchorWeighingBlockedReason(orderOf()), /not at anchor/);
  assert.match(anchorWeighingBlockedReason({ ...order, state }), /already weighing/);
});

test('an officer lost lowers the crew a tier for the work (Z.1.3)', () => {
  const order = anchored({ officerRecoveryTurns: [9] });
  assert.equal(resolveAnchorWeighing(order).turnsLeft, 5);
});

test('cutting the cable takes one turn and 5% of the crew, loses the anchor and drops other work (J.8)', () => {
  const weighing = anchored({ anchorWork: { type: WEIGH_ANCHOR, turnsLeft: 2, crewPct: 20 } });
  assert.equal(cableCuttingBlockedReason(weighing), null);
  const cut = resolveCableCutting(weighing);
  assert.deepEqual(cut.changes.gloire.anchorWork, { type: CUT_CABLE, turnsLeft: 1, crewPct: 5 });
  const state = started(weighing, cut);
  assert.equal(anchorWorkCrew(gloire, state), 15);
  const done = afterTurns(state, 1).state;
  assert.equal(done.isAnchored, false);
  assert.equal(done.anchorsLost, 1);
  assert.equal(done.anchorWork, null);
  assert.match(cableCuttingBlockedReason(orderOf()), /not at anchor/);
});

test('rigging springs takes 2 turns, 4 for an inexperienced crew (J.9.2)', () => {
  const order = anchored();
  const rig = resolveSpringRigging(order);
  assert.equal(rig.turnsLeft, 2);
  assert.equal(afterTurns(started(order, rig), 2).state.springsRigged, true);
  assert.equal(resolveSpringRigging(anchored({}, inexperienced)).turnsLeft, 4);
  assert.match(springRiggingBlockedReason(anchored({ springsRigged: true })), /already has springs/);
  assert.match(springRiggingBlockedReason(orderOf()), /not at anchor/);
});

test('on her springs a ship pivots up to 16 points in 3 turns, less in fewer (J.9.3)', () => {
  const sprung = (points) => ({ ...anchored({ springsRigged: true, heading: 30 }), points });
  const turns = (points) => resolveSpringPivot(sprung(points)).turnsLeft;
  assert.deepEqual([1, 5, 6, 10, 11, 16].map(turns), [1, 1, 2, 2, 3, 3]);
  assert.equal(turns(-16), 3);

  const order = sprung(6);
  const pivot = resolveSpringPivot(order);
  assert.deepEqual(pivot.changes.gloire.anchorWork, { type: PIVOT_ON_SPRINGS, turnsLeft: 2, crewPct: 20, heading: 4 });
  const state = started(order, pivot);
  assert.equal(afterTurns(state, 1).state.heading, 30);
  assert.equal(afterTurns(state, 2).state.heading, 4);
  assert.equal(resolveSpringPivot(sprung(-6)).changes.gloire.anchorWork.heading, 24);

  assert.match(springPivotBlockedReason(sprung(17)), /more than 16 points/);
  assert.match(springPivotBlockedReason(sprung(0)), /no pivot/);
  assert.match(springPivotBlockedReason({ ...anchored(), points: 4 }), /no springs/);
});

test('kedging off takes 5 turns of boat work, then 5 turns of warping, 10 for an inexperienced crew (J.3)', () => {
  const order = orderOf({ isAground: true });
  const kedging = resolveKedgingOffStart(order);
  assert.equal(kedging.turnsLeft, 10);
  assert.deepEqual(kedging.changes.gloire.anchorWork, { type: KEDGE_OFF, turnsLeft: 10, crewPct: 20 });
  assert.match(kedging.working[1].text, /turn 4, rows out the cable in turns 5–7, drops the anchor in turn 8/);
  assert.match(kedging.working[1].text, /warps off in turns 9–13/);
  assert.equal(resolveKedgingOffStart(orderOf({ isAground: true }, inexperienced)).turnsLeft, 15);
  assert.equal(anchorWorkCrew(gloire, started(order, kedging)), 60);
  assert.match(kedgingOffBlockedReason(orderOf()), /not aground/);
});

test('after the warping the ship is freed on 1–60, or must start again (J.3.4)', () => {
  const order = orderOf({ isAground: true });
  const warping = started(order, resolveKedgingOffStart(order));
  assert.equal(isKedgingRollDue(afterTurns(warping, 9).state), false);
  assert.throws(() => resolveKedgingOff({ ship: gloire, state: afterTurns(warping, 9).state }, { kedgeOff: 1 }), /warping/);

  const warped = afterTurns(warping, 10);
  assert.equal(isKedgingRollDue(warped.state), true);
  assert.equal(warped.working[0].rule, 'J.3');
  assert.equal(afterTurns(warped.state, 3).state.anchorWork.turnsLeft, 0);
  const input = { ship: gloire, state: warped.state };
  assert.deepEqual(kedgingOffRollsNeeded(input, {}), [{ key: 'kedgeOff', label: 'Freed on 1–60', die: 100 }]);
  assert.deepEqual(kedgingOffRollsNeeded(input, { kedgeOff: 60 }), []);
  assert.throws(() => resolveKedgingOff(input, {}), /Rolls missing/);

  const freed = resolveKedgingOff(input, { kedgeOff: 60 });
  assert.equal(freed.freed, true);
  assert.deepEqual(freed.changes.gloire, { isAground: false, anchorWork: null });
  const stuck = resolveKedgingOff(input, { kedgeOff: 61 });
  assert.equal(stuck.freed, false);
  assert.deepEqual(stuck.changes.gloire, { anchorWork: null });
});

test('a tow or the tide floats a grounded ship without a roll (J.2.2)', () => {
  const state = stateWith({ isAground: true, anchorWork: { type: KEDGE_OFF, turnsLeft: 4, crewPct: 20 } });
  assert.deepEqual(resolveRefloating({ ship: gloire, state }).changes.gloire, { isAground: false, anchorWork: null });
  assert.throws(() => resolveRefloating({ ship: gloire, state: stateWith() }), /not aground/);
});

test('only one piece of anchor work is in hand at a time', () => {
  const rigging = anchored({ anchorWork: { type: 'rigSprings', turnsLeft: 1, crewPct: 20 } });
  assert.match(anchorWeighingBlockedReason(rigging), /already rigging springs/);
  assert.throws(() => resolveAnchorWeighing(rigging), /already rigging springs/);
  assert.deepEqual(anchoringAtEndOfTurn(stateWith()), { fields: {}, working: [] });
});
