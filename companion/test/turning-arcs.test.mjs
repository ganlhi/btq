import assert from 'node:assert/strict';
import test from 'node:test';
import { endTurn, gameState, lockOrders } from '../js/rules/game.js';
import { movementLimits, movementOrder } from '../js/rules/movement.js';
import {
  HELM, TURNING, arcOrderProblems, arcTurnCost, arcTurnsOf, canvasLost, headingAfterSwing, helmPlanOf, turningOf,
} from '../js/rules/turning-arcs.js';

const NORTH = 0;
const arcs = new Set(['D.2.5']);
const gentle = { strength: 'Gentle breeze', from: NORTH };
const frigate = { id: 'a', name: 'Santa', className: '5th rate', nation: 'es', quality: 'experienced', sails: 10, guns: [], heading: 12, startingSurrenderPoints: 10 };
const firstRate = { ...frigate, id: 'v', className: '1st rate' };
const brig = { ...frigate, id: 'b', className: 'Brig', sails: 7 };
const cutter = { ...frigate, id: 'c', className: 'Cutter', sails: 4 };
const underWay = {
  heading: 12, lastMove: 200, isTacking: false, isUnderFullSail: false, hasBoxHauled: false,
  rudderLost: false, wheelLost: false, sailsLost: [], mastSectionsLost: [], juryRiggedMasts: [], wreckage: [],
  fouledWith: [], grappledTo: [],
};
const limitsOf = (ship, state, wind = gentle, rules = arcs) => movementLimits(ship, state, wind, rules);
const lettersOf = (ship, state) => limitsOf(ship, state).steering.arcs;
const orderOf = (distance, turns, extras = {}) => ({ ...movementOrder(distance, turns), ...extras });

test('the arc is the base letter of the class, one tighter towards the wind and one wider away', () => {
  assert.deepEqual(lettersOf(frigate, underWay), { towards: 'E', away: 'G' });
  assert.deepEqual(lettersOf(firstRate, underWay), { towards: 'G', away: 'I' });
  assert.deepEqual(lettersOf(brig, underWay), { towards: 'D', away: 'F' });
  assert.deepEqual(lettersOf(cutter, underWay), { towards: 'A', away: 'C' });
});

test('damage widens the arc: wheel +2, rudder always K, never past K', () => {
  assert.deepEqual(lettersOf(frigate, { ...underWay, wheelLost: true }), { towards: 'G', away: 'I' });
  assert.deepEqual(lettersOf(frigate, { ...underWay, rudderLost: true }), { towards: 'K', away: 'K' });
  assert.equal(lettersOf(firstRate, { ...underWay, wheelLost: true, sailsLost: [0] }).away, 'K');
});

test('head canvas is the jib or a foremast section, after canvas the driver or the aftermost mast', () => {
  assert.deepEqual(canvasLost(frigate, { sailsLost: [0], mastSectionsLost: [] }), { headCanvasLost: true, afterCanvasLost: false });
  assert.deepEqual(canvasLost(frigate, { sailsLost: [2], mastSectionsLost: [2] }), { headCanvasLost: true, afterCanvasLost: false });
  assert.deepEqual(canvasLost(frigate, { sailsLost: [5], mastSectionsLost: [5] }), { headCanvasLost: false, afterCanvasLost: false });
  assert.deepEqual(canvasLost(frigate, { sailsLost: [8], mastSectionsLost: [8] }), { headCanvasLost: false, afterCanvasLost: true });
  assert.deepEqual(canvasLost(brig, { sailsLost: [5], mastSectionsLost: [5] }), { headCanvasLost: false, afterCanvasLost: true });
  assert.deepEqual(canvasLost(cutter, { sailsLost: [3], mastSectionsLost: [] }), { headCanvasLost: false, afterCanvasLost: true });
  assert.deepEqual(canvasLost({ ...cutter, sails: 1 }, { sailsLost: [0], mastSectionsLost: [] }), { headCanvasLost: false, afterCanvasLost: false });
});

test('lost canvas widens the arc on its own side: head +3 turning away, after +2 turning towards', () => {
  assert.deepEqual(lettersOf(frigate, { ...underWay, sailsLost: [0] }), { towards: 'E', away: 'J' });
  assert.deepEqual(lettersOf(frigate, { ...underWay, sailsLost: [9] }), { towards: 'G', away: 'G' });
});

test('the official example: frigate, 200 mm, 4 points away from the wind', () => {
  const limits = { ...limitsOf(frigate, underWay), max: 200 };
  const [turn] = arcTurnsOf([{ phase: 2, points: 4 }], limits.steering, arcs);
  assert.deepEqual(turn.runs, [{ letter: 'G', points: 4, mm: 70 }]);
  assert.equal(arcTurnCost([turn], limits.max), 20);
});

test('a turn that passes dead before the wind changes letter there, each part charged as on its strip', () => {
  const steering = { ...limitsOf(frigate, { ...underWay, heading: 14 }).steering };
  const [turn] = arcTurnsOf([{ phase: 1, points: 4 }], steering, arcs);
  assert.deepEqual(turn.runs, [{ letter: 'G', points: 2, mm: 35 }, { letter: 'E', points: 2, mm: 22 }]);
  assert.deepEqual([turn.towards, turn.away, turn.mm], [2, 2, 57]);
  assert.equal(arcTurnCost([turn], 200), 30);
});

test('at 1/700 the distances are those of the official 1/700 strips', () => {
  const steering = limitsOf(frigate, underWay).steering;
  const mm = (points) => arcTurnsOf([{ phase: 1, points: -points }], steering, new Set(['D.2.5', 'A.2']))[0].mm;
  assert.deepEqual([1, 4, 5].map(mm), [19, 75, 94]);
});

test('the wiki example: 3 points away in phase 2 of a 277 mm move', () => {
  const limits = { ...limitsOf(frigate, underWay), min: 100, max: 300 };
  const order = orderOf(277, [{ phase: 2, points: 3 }]);
  assert.deepEqual(arcOrderProblems(order, limits, arcs), []);
  assert.equal(arcOrderProblems(orderOf(278, order.turns), limits, arcs).length, 1);
  const plan = helmPlanOf(order, limits.steering, arcs);
  assert.deepEqual(plan[0], { pivot: 0, arc: null });
  assert.deepEqual({ ...plan[1].arc, runs: null }, { points: 3, runs: null, mm: 52, ridden: 52, isStart: true, isEnd: true });
});

test('an arc stays within its phase; only a single point that does not fit carries over', () => {
  const limits = { ...limitsOf(firstRate, underWay), min: 0, max: 400 };
  const twoPoints = orderOf(100, [{ phase: 1, points: 2 }]);
  assert.match(arcOrderProblems(twoPoints, limits, arcs).join(), /longer than the phase's 20 mm/);
  const onePoint = orderOf(100, [{ phase: 1, points: 1 }]);
  assert.deepEqual(arcOrderProblems(onePoint, limits, arcs), []);
  const rides = helmPlanOf(onePoint, limits.steering, arcs).map((phase) => phase.arc && [phase.arc.ridden, phase.arc.isStart, phase.arc.isEnd]);
  assert.deepEqual(rides, [[20, true, false], [8, false, true], null, null, null]);
  assert.match(arcOrderProblems(orderOf(100, [{ phase: 1, points: 1 }, { phase: 2, points: 1 }]), limits, arcs).join(), /still riding/);
  assert.match(arcOrderProblems(orderOf(100, [{ phase: 5, points: 1 }]), limits, arcs).join(), /more than she moves in the rest of the turn/);
});

test('turns are limited by the turning points, not by a number of turns; one turn per phase', () => {
  const limits = { ...limitsOf(cutter, underWay), min: 0, max: 400 };
  const everyPhase = [1, 2, 3, 4, 5].map((phase) => ({ phase, points: 2 }));
  assert.deepEqual(arcOrderProblems(orderOf(200, everyPhase), limits, arcs), []);
  assert.match(arcOrderProblems(orderOf(200, [...everyPhase.slice(0, 4), { phase: 5, points: 3 }]), limits, arcs).join(), /Turns 11 points/);
  assert.match(arcOrderProblems(orderOf(200, [{ phase: 1, points: 1 }, { phase: 1, points: 1 }]), limits, arcs).join(), /One turn per phase/);
});

test('helm: barely making way under twice the drifting speed, without way under it', () => {
  const helmAt = (lastMove, extras = {}) => limitsOf(frigate, { ...underWay, lastMove, ...extras }).steering;
  assert.equal(helmAt(200).driftSpeed, 81);
  assert.equal(helmAt(81).helm, HELM.steers);
  assert.equal(helmAt(80).helm, HELM.barelyMakingWay);
  assert.deepEqual(helmAt(80).arcs, { towards: 'G', away: 'I' });
  assert.equal(helmAt(41).helm, HELM.barelyMakingWay);
  assert.equal(helmAt(40).helm, HELM.sailsOnly);
  assert.equal(helmAt(0).helm, HELM.steers);
  assert.equal(helmAt(200, { heading: 2 }).helm, HELM.headToWind);
  assert.equal(helmAt(200, { mastSectionsLost: [1, 2, 3, 4, 5, 6, 7, 8, 9] }).helm, HELM.none);
});

test('without way she only falls off: 2 points on the spot, away from the wind, at no cost', () => {
  const limits = limitsOf(frigate, { ...underWay, lastMove: 30 });
  const order = orderOf(40, [{ phase: 1, points: 2 }]);
  assert.equal(turningOf(order, limits.steering), TURNING.fallOff);
  assert.deepEqual(arcOrderProblems(order, limits, arcs), []);
  assert.equal(helmPlanOf(order, limits.steering, arcs)[0].pivot, 2);
  assert.match(arcOrderProblems(orderOf(40, [{ phase: 1, points: -1 }]), limits, arcs).join(), /only fall off/);
  assert.match(arcOrderProblems(orderOf(40, [{ phase: 1, points: 3 }]), limits, arcs).join(), /at most 2 points/);
  const dismasted = limitsOf(frigate, { ...underWay, mastSectionsLost: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  assert.match(arcOrderProblems(orderOf(dismasted.max, [{ phase: 1, points: 1 }]), dismasted, arcs).join(), /cannot turn/);
});

test('box-hauling: 2 points either way and no move, only when barely making way', () => {
  const slow = limitsOf(frigate, { ...underWay, lastMove: 60 });
  assert.deepEqual(arcOrderProblems(orderOf(0, [{ phase: 1, points: -2 }], { boxHaul: true }), slow, arcs), []);
  assert.match(arcOrderProblems(orderOf(50, [], { boxHaul: true }), slow, arcs).join(), /no move/);
  assert.match(arcOrderProblems(orderOf(0, [], { boxHaul: true }), limitsOf(frigate, underWay), arcs).join(), /only when she is barely making way/);
  assert.match(arcOrderProblems(orderOf(0, [], { boxHaul: true }), limitsOf(frigate, { ...underWay, lastMove: 60, grappledTo: [{}] }), arcs).join(), /fouled or grappled/);
});

test('a tack is turned on the spot, its points split over the phases; out of irons she falls off to beating', () => {
  const beating = limitsOf(frigate, { ...underWay, heading: 6 });
  const tack = orderOf(100, [{ phase: 1, points: -2 }, { phase: 4, points: -1 }], { isTack: true });
  assert.equal(turningOf(tack, beating.steering), TURNING.tack);
  assert.deepEqual(arcOrderProblems(tack, beating, arcs), []);
  assert.match(arcOrderProblems(orderOf(100, [{ phase: 4, points: -2 }], { isTack: true }), beating, arcs).join(), /at most 1 points in phase 4/);
  const inIrons = limitsOf(frigate, { ...underWay, heading: 3 });
  assert.equal(inIrons.steering.pointsToBeating, 3);
  assert.deepEqual(arcOrderProblems(orderOf(inIrons.max, [{ phase: 1, points: 3 }]), inIrons, arcs), []);
  assert.match(arcOrderProblems(orderOf(inIrons.max, [{ phase: 1, points: -1 }]), inIrons, arcs).join(), /only fall off/);
  assert.match(arcOrderProblems(orderOf(inIrons.max, [{ phase: 1, points: 4 }]), inIrons, arcs).join(), /falls off 3 points/);
});

test('lying a-hull she swings one point towards beam-on, to the chosen side when either is as near', () => {
  assert.equal(headingAfterSwing(12, NORTH), 11);
  assert.equal(headingAfterSwing(5, NORTH), 6);
  assert.equal(headingAfterSwing(27, NORTH), 26);
  assert.equal(headingAfterSwing(8, NORTH), 8);
  assert.equal(headingAfterSwing(16, NORTH, -1), 15);
  assert.equal(headingAfterSwing(0, NORTH, 1), 1);
});

test('the heading follows the ordered turns, then the swing of a ship without way', () => {
  const game = { rules: ['D.2.5'], wind: gentle, ships: [frigate], events: [] };
  const turned = endTurn(lockOrders(game, { a: orderOf(200, [{ phase: 1, points: 2 }]) }));
  assert.equal(gameState(turned).ships.a.heading, 14);
  const slow = endTurn(lockOrders(turned, { a: orderOf(100, []) }));
  const adrift = lockOrders(slow, { a: orderOf(30, []) });
  assert.equal(gameState(adrift).orders.a.liesAHull, false);
  const stopped = endTurn(lockOrders(endTurn(adrift), { a: orderOf(15, [{ phase: 1, points: 1 }]) }));
  assert.equal(gameState(stopped).ships.a.heading, 14);
});

test('after box-hauling she starts from rest, at no more than twice her drifting speed', () => {
  let game = { rules: ['D.2.5'], wind: gentle, ships: [frigate], events: [] };
  game = endTurn(lockOrders(game, { a: orderOf(60, []) }));
  game = endTurn(lockOrders(game, { a: orderOf(0, [{ phase: 1, points: -2 }], { boxHaul: true }) }));
  const state = gameState(game).ships.a;
  assert.deepEqual([state.heading, state.lastMove, state.hasBoxHauled], [10, 0, true]);
  assert.equal(movementLimits(frigate, state, gentle, arcs).max, 162);
  game = endTurn(lockOrders(game, { a: orderOf(100, []) }));
  assert.equal(gameState(game).ships.a.hasBoxHauled, false);
});
