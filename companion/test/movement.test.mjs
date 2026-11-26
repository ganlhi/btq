import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STAGES, checkWind, endTurn, gameState, lockOrders, nextPhase, saveOrder, undo,
} from '../js/rules/game.js';
import { withHullDamageQueued } from '../js/rules/damage-queue.js';
import { fireProblem } from '../js/rules/gunnery.js';
import {
  endsInIrons, inIronsRollsNeeded, movementLimits, movementOrder, resolveInIrons, tackProblems,
} from '../js/rules/movement.js';
import {
  afterSpillingWind, headingAfter, orderProblems, splitInPhases, turnPenalty, turningPoints,
} from '../js/rules/orders.js';
import { chartSpeed, pointOfSail, pointsOffWind, speedRange } from '../js/rules/sailing.js';
import { isWindCheckTurn, startingDirection, startingStrength, windAfterCheck } from '../js/rules/wind.js';

const NORTH = 0;
const fifthRate = { id: 'a', name: 'Santa', className: '5th rate', nation: 'es', quality: 'experienced', sails: 10, guns: [], heading: 12, startingSurrenderPoints: 10 };
const cutter = { ...fifthRate, id: 'c', className: 'Cutter', sails: 4 };
const intact = {
  rudderLost: false, wheelLost: false, sailsLost: [], wreckage: [], mastSectionsLost: [], juryRiggedMasts: [],
};
const noRules = new Set();

test('starting wind follows the C.1 and corrected C.2.1 tables', () => {
  assert.equal(startingStrength(20), 'Slight breeze');
  assert.equal(startingStrength(21), 'Light breeze');
  assert.equal(startingStrength(100), 'Fresh breeze');
  assert.deepEqual([1, 4, 5, 26, 29, 30, 51, 76, 98, 100].map(startingDirection), [0, 0, 1, 8, 8, 9, 16, 24, 31, 31]);
});

test('the wind is checked every ten turns and moves one level or one point', () => {
  assert.deepEqual([1, 10, 11, 12, 21].map(isWindCheckTurn), [false, false, true, false, true]);
  assert.deepEqual(windAfterCheck({ strength: 'Slight breeze', from: 0 }, { strength: 25, direction: 40 }).wind,
    { strength: 'Calm', from: 31 });
  assert.deepEqual(windAfterCheck({ strength: 'Fresh breeze', from: 31 }, { strength: 76, direction: 61 }).wind,
    { strength: 'Gale', from: 0 });
  assert.deepEqual(windAfterCheck({ strength: 'Gale', from: 5 }, { strength: 100, direction: 50 }).wind,
    { strength: 'Gale', from: 5 });
});

test('points off the wind give the point of sail, one point closer for fore-and-aft rigs', () => {
  assert.equal(pointsOffWind(30, 2), 4);
  assert.equal(pointsOffWind(16, 0), 16);
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 13, 14, 16].map((points) => pointOfSail(fifthRate, points)),
    ['D', 'D', 'B', 'B', 'RN', 'RN', 'QR', 'QR', 'Ru', 'Ru']);
  assert.equal(pointOfSail(cutter, 5), 'B');
});

test('speed range of the D.2.3 example: Spanish 5th rate, quarter reaching, gentle breeze', () => {
  assert.equal(chartSpeed(fifthRate, 'Gentle breeze', 'QR'), 389);
  const range = speedRange(fifthRate, { strength: 'Gentle breeze', from: NORTH },
    { heading: 12, lastMove: 200, sailsStanding: 10, isUnderFullSail: false });
  assert.deepEqual([range.min, range.max], [100, 389]);
  const sixPoints = [{ phase: 1, points: 4 }, { phase: 3, points: 2 }];
  assert.equal(turnPenalty(sixPoints, range.max, noRules), 90);
  assert.deepEqual(orderProblems({ distance: 250, turns: sixPoints }, { ...range, turningPoints: 8 }, noRules), []);
  assert.equal(orderProblems({ distance: 300, turns: sixPoints }, { ...range, turningPoints: 8 }, noRules).length, 1);
});

test('speed range of the D.6 example: Shannon running, 5 points of turn', () => {
  const range = speedRange(fifthRate, { strength: 'Gentle breeze', from: NORTH },
    { heading: 16, lastMove: 208, sailsStanding: 10, isUnderFullSail: false });
  assert.deepEqual([range.min, range.max], [104, 308]);
  assert.equal(range.max - turnPenalty([{ phase: 2, points: -2 }, { phase: 3, points: -3 }], range.max, noRules), 233);
});

test('acceleration, first turn, from rest, sail loss, full sail and drifting', () => {
  const wind = { strength: 'Gentle breeze', from: NORTH };
  const sailing = { heading: 12, lastMove: 40, sailsStanding: 10, isUnderFullSail: false };
  assert.deepEqual(pick(speedRange(fifthRate, wind, sailing)), [20, 80]);
  assert.deepEqual(pick(speedRange(fifthRate, wind, { ...sailing, lastMove: null })), [0, 389]);
  assert.deepEqual(pick(speedRange(fifthRate, wind, { ...sailing, lastMove: 0 })), [0, 195]);
  assert.deepEqual(pick(speedRange(fifthRate, wind, { ...sailing, lastMove: 300, sailsStanding: 5 })), [150, 195]);
  assert.deepEqual(pick(speedRange(fifthRate, wind, { ...sailing, lastMove: 600, isUnderFullSail: true })), [300, 973]);
  const drifting = speedRange(fifthRate, wind, { ...sailing, heading: 2 });
  assert.equal(drifting.isDrifting, true);
  assert.deepEqual(pick(drifting), [chartSpeed(fifthRate, 'Gentle breeze', 'D'), chartSpeed(fifthRate, 'Gentle breeze', 'D')]);
  assert.equal(speedRange(fifthRate, { strength: 'Calm', from: NORTH }, sailing).max, 0);
});

test('a move is split in five phases, largest first (D.6.9)', () => {
  assert.deepEqual(splitInPhases(153), [31, 31, 31, 30, 30]);
  assert.deepEqual(splitInPhases(213), [43, 43, 43, 42, 42]);
  assert.deepEqual(splitInPhases(3), [1, 1, 1, 0, 0]);
});

test('spilling the wind shortens this phase and the following ones (D.6.8)', () => {
  assert.deepEqual(afterSpillingWind([31, 31, 31, 30, 30], 3, 10), [31, 31, 10, 10, 10]);
});

test('turning: points by class and damage, penalties, limits, heading', () => {
  assert.equal(turningPoints(fifthRate, intact), 8);
  assert.equal(turningPoints(fifthRate, { ...intact, rudderLost: true }), 4);
  assert.equal(turningPoints(fifthRate, { ...intact, wheelLost: true }), 6);
  assert.equal(turnPenalty([{ phase: 1, points: 3 }], 200, new Set(['D.2.1'])), 30);
  assert.equal(turnPenalty([{ phase: 1, points: 3 }], 200, new Set(['D.2.5'])), 0);
  const threeTurns = [{ phase: 1, points: 1 }, { phase: 2, points: 1 }, { phase: 3, points: 7 }];
  assert.equal(orderProblems({ distance: 50, turns: threeTurns }, { min: 0, max: 300, turningPoints: 8 }, noRules).length, 2);
  assert.equal(headingAfter(30, [{ phase: 1, points: 4 }]), 2);
  assert.equal(headingAfter(1, [{ phase: 1, points: -3 }]), 30);
});

test('tacking needs wind, steering and a turn spent beating (D.3)', () => {
  const beating = { ...intact, pointOfSailLastTurn: 'B' };
  assert.deepEqual(tackProblems(beating, { strength: 'Gentle breeze', from: NORTH }), []);
  assert.equal(tackProblems(beating, { strength: 'Light breeze', from: NORTH }).length, 1);
  assert.equal(tackProblems({ ...beating, rudderLost: true, pointOfSailLastTurn: 'RN' }, { strength: 'Gale', from: NORTH }).length, 2);
});

test('a turn runs from orders through five phases to the record', () => {
  const wind = { strength: 'Gentle breeze', from: NORTH };
  let game = { rules: [], wind, ships: [fifthRate], events: [] };
  assert.equal(gameState(game).stage.name, STAGES.orders);
  const order = movementOrder(153, [{ phase: 1, points: 2 }, { phase: 4, points: 1 }]);
  game = saveOrder(game, 'a', order);
  game = lockOrders(game, gameState(game).orders);
  assert.deepEqual(gameState(game).stage, { name: STAGES.phase, phase: 1 });
  for (let phase = 1; phase <= 5; phase += 1) game = nextPhase(game);
  assert.equal(gameState(game).stage.name, STAGES.record);
  game = endTurn(game);
  const state = gameState(game);
  assert.equal(state.turn, 2);
  assert.deepEqual(state.orders, {});
  assert.deepEqual(pickMovement(state.ships.a), { heading: 15, lastMove: 153, pointOfSailLastTurn: 'QR' });
  assert.equal(gameState(undo(game)).turn, 2);
});

test('under turning arcs the heading is set by hand at the end of the turn', () => {
  let game = { rules: ['D.2.5'], wind: { strength: 'Gentle breeze', from: NORTH }, ships: [fifthRate], events: [] };
  game = lockOrders(game, { a: movementOrder(200) });
  game = endTurn(game, { a: 9 });
  assert.equal(gameState(game).ships.a.heading, 9);
});

test('the wind check opens turn 11 and leads to the orders', () => {
  const turnEnds = Array.from({ length: 10 }, (_, index) => ({ type: 'endTurn', turn: index + 1, summary: '' }));
  let game = { rules: [], wind: { strength: 'Gentle breeze', from: NORTH }, ships: [fifthRate], events: turnEnds };
  assert.equal(gameState(game).stage.name, STAGES.wind);
  game = checkWind(game, { strength: 10, direction: 90 });
  assert.deepEqual(gameState(game).wind, { strength: 'Light breeze', from: 1 });
  assert.equal(gameState(game).stage.name, STAGES.orders);
});

test('a change of sail takes two turns, four for an inexperienced crew (D.5.1)', () => {
  let game = { rules: [], wind: { strength: 'Gentle breeze', from: NORTH }, ships: [fifthRate], events: [] };
  game = endTurn(lockOrders(game, { a: { ...movementOrder(100), changesSail: true } }));
  assert.equal(gameState(game).ships.a.isUnderFullSail, false);
  game = endTurn(lockOrders(game, { a: movementOrder(100) }));
  assert.equal(gameState(game).ships.a.isUnderFullSail, true);
  assert.equal(gameState(game).ships.a.sailChange, null);
});

test('a ship turned head to wind without tacking is in irons, and starts again from rest', () => {
  const wind = { strength: 'Gentle breeze', from: NORTH };
  const state = { ...intact, heading: 7, isTacking: false, lastMove: 100, isUnderFullSail: false };
  const intoTheWind = movementOrder(60, [{ phase: 5, points: -4 }]);
  assert.equal(endsInIrons(fifthRate, state, intoTheWind, wind), true);
  assert.equal(endsInIrons(fifthRate, state, { ...intoTheWind, isTack: true }, wind), false);
  let game = { rules: [], wind, ships: [{ ...fifthRate, heading: 7 }], events: [] };
  game = endTurn(lockOrders(game, { a: intoTheWind }));
  game = endTurn(lockOrders(game, { a: movementOrder(51, [{ phase: 1, points: 4 }]) }));
  assert.equal(gameState(game).ships.a.lastMove, 0);
  const halfBeatingSpeed = Math.round(chartSpeed(fifthRate, 'Gentle breeze', 'B') / 2);
  assert.equal(movementLimits({ ...fifthRate, heading: 7 }, gameState(game).ships.a, wind).max, halfBeatingSpeed);
});

const pick = (range) => [range.min, range.max];
const pickMovement = ({ heading, lastMove, pointOfSailLastTurn }) => ({ heading, lastMove, pointOfSailLastTurn });

test('in irons, the D.2.4 option loses a standing sail on 1–30', () => {
  const state = { sailsLost: [0, 2] };
  assert.deepEqual(inIronsRollsNeeded({ ship: fifthRate, state }, {}).map((roll) => roll.die), [100]);
  assert.deepEqual(inIronsRollsNeeded({ ship: fifthRate, state }, { inIrons: 31 }), []);
  assert.deepEqual(inIronsRollsNeeded({ ship: fifthRate, state }, { inIrons: 30 }).map((roll) => roll.die), [8]);
  assert.deepEqual(resolveInIrons({ ship: fifthRate, state }, { inIrons: 30, sail: 2 }).changes, { a: { sailsLost: [0, 2, 3] } });
  assert.deepEqual(resolveInIrons({ ship: fifthRate, state }, { inIrons: 31 }).changes, {});
});

test('hull damage from outside gunnery is queued for the damage check', () => {
  const states = { a: { hullDamage: 100, pendingDamage: [] } };
  const queued = withHullDamageQueued({ a: { hullDamage: 160, surrenderPoints: 9 } }, states);
  assert.equal(queued.a.hullDamage, undefined);
  assert.equal(queued.a.surrenderPoints, 9);
  assert.equal(queued.a.pendingDamage[0].hull, 60);
  assert.deepEqual(withHullDamageQueued({ a: { surrenderPoints: 9 } }, states), { a: { surrenderPoints: 9 } });
});

test('a change of shot is ordered, takes effect at the lock and silences the battery that turn (F.1.3)', () => {
  const frigate = {
    ...fifthRate, tonnage: 1000, crew: 280, nation: 'gb', service: 'Royal Navy, Bombay Marine',
    guns: [{ count: 28, pounds: 18, carronade: false, position: 'broadside', lowerDeck: false }],
    loadedShot: { starboard: 'grape' },
  };
  const target = { ...frigate, id: 'b', side: 1 };
  let game = { rules: ['F.1.3'], wind: { strength: 'Gentle breeze', from: NORTH }, ships: [frigate, target], events: [] };
  assert.deepEqual(pickShot(gameState(game).ships.a), { port: 'ball', starboard: 'grape' });

  game = lockOrders(game, { a: { ...movementOrder(100), loads: { port: 'double', starboard: 'grape' } }, b: movementOrder(100) });
  const state = gameState(game);
  assert.deepEqual(pickShot(state.ships.a), { port: 'double', starboard: 'grape' });
  assert.deepEqual(state.ships.a.shotChangedTurn, { port: 1, starboard: 0, bow: 0, stern: 0 });
  assert.equal(game.events.at(-1).working.length, 1);

  const fire = (side, shot) => fireProblem({
    rules: new Set(game.rules), time: { turn: 1, phase: 1 }, wind: state.wind, firer: frigate, firerState: state.ships.a,
    target, targetState: state.ships.b, side, aim: 'low', shot, rangeCm: 1, targetSide: 'port', rake: null, gauge: null, isPartial: false,
  });
  assert.match(fire('port', 'double'), /Changing shot this turn/);
  assert.match(fire('starboard', 'ball'), /Loaded with grape/);
});

const pickShot = ({ loadedShot }) => ({ port: loadedShot.port, starboard: loadedShot.starboard });
