import assert from 'node:assert/strict';
import test from 'node:test';
import { initialGunneryState } from '../js/rules/gunnery-state.js';
import { BANDS, rangeBand, rangeChart, SHOT_TYPES } from '../js/rules/gunnery-tables.js';
import {
  fireProblem, fireRollsNeeded, firingBatteries, lowFireGoingHighPct, resolveFire, resolveShotChange, sideProblem,
} from '../js/rules/gunnery.js';
import { roundHalfUp, SIDES } from '../js/rules/ship-stats.js';

const longGuns = (count, pounds, extra = {}) => (
  { count, pounds, carronade: false, position: 'broadside', lowerDeck: false, ...extra });
const carronades = (count, pounds) => ({ count, pounds, carronade: true, position: 'broadside', lowerDeck: false });

const shipOf = (fields) => ({
  id: 'phoebe', name: 'Phoebe', nation: 'gb', service: 'Royal Navy, Bombay Marine', className: '5th rate',
  tonnage: 926, crew: 260, quality: 'inexperienced', sails: 10, side: 0, guns: [longGuns(20, 12)], ...fields,
});

const stateOf = (ship, fields = {}) => ({
  hullDamage: 0, sailDamage: 0, crewDamage: 0, surrenderPoints: 10, status: 'Active', rudderLost: false, wheelLost: false,
  gunsLost: Object.fromEntries(SIDES.map((side) => [side, ship.guns.map(() => 0)])),
  sailsLost: [], heading: 0, lastMove: 0, fires: [], officerRecoveryTurns: [], isUnderFullSail: false,
  ...initialGunneryState(),
  ...fields,
});

const gloire = shipOf({
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Republican Navy 1792–1801', side: 1,
  guns: [longGuns(26, 12), longGuns(8, 8), carronades(4, 36)],
});

const fireOf = (fields = {}) => {
  const firer = fields.firer ?? shipOf({});
  return {
    rules: new Set(), time: { turn: 3, phase: 2 }, wind: { strength: 'Moderate breeze', from: 0 },
    firer, firerState: stateOf(firer), target: gloire, targetState: stateOf(gloire),
    side: 'starboard', aim: 'low', shot: 'ball', rangeCm: 10, targetSide: 'port', rake: null, gauge: null,
    isPartial: false,
    ...fields,
  };
};

const rules = (...ids) => new Set(ids);
const packetOf = (result) => result.changes.gloire.pendingDamage.at(-1);

test('F.9 corrected example: 10 guns at Close range, roll 67 + 13 = 80 → 8 hits', () => {
  const input = fireOf();
  assert.deepEqual(fireRollsNeeded(input).map(({ key, die }) => [key, die]), [['hit:0', 100]]);
  const result = resolveFire(input, { 'hit:0': 67 });
  assert.equal(result.complete, true);
  assert.equal(result.batteries[0].hits, 8);
  assert.deepEqual(result.damage, { hull: 96, sail: 0, crew: 0, casualties: 0 });
  assert.ok(result.working.some((line) => line.rule === 'F.6' && line.text.includes('+13')));
  assert.ok(result.working.some((line) => line.rule === 'F.9' && line.text.includes('0.8 × 1 × 10 = 8 → 8')));
  assert.equal(result.summary, 'Phoebe fires her starboard broadside at Gloire: 96 hull damage');
});

test('F.9 step 2 example: 20 hits from British 12-pounders with round shot = 240, no roll at point blank', () => {
  const input = fireOf({ firer: shipOf({ guns: [longGuns(40, 12)] }), rangeCm: 2 });
  assert.deepEqual(fireRollsNeeded(input), []);
  const result = resolveFire(input);
  assert.equal(result.batteries[0].hits, 20);
  assert.equal(result.damage.hull, 240);
});

test('an unfinished fire changes nothing and says so', () => {
  const result = resolveFire(fireOf());
  assert.equal(result.complete, false);
  assert.deepEqual(result.changes, {});
});

test('first broadside: +50 for an experienced crew, capped at 100 (F.3.1, DISC-08), once per game', () => {
  const firer = shipOf({ quality: 'experienced' });
  const first = resolveFire(fireOf({ firer }), { 'hit:0': 67 });
  assert.equal(first.batteries[0].modifiedRoll, 100);
  assert.equal(first.batteries[0].hits, 10);
  assert.equal(first.changes.phoebe.hasFiredBroadside, true);

  const firerState = { ...stateOf(firer), hasFiredBroadside: true };
  assert.equal(resolveFire(fireOf({ firer, firerState }), { 'hit:0': 67 }).batteries[0].hits, 8);
});

test('range bands per calibre follow the charts (F.5) and the alternate ranges (Z.4)', () => {
  const band = (group, cm, ids = []) => rangeBand(rangeChart(group, rules(...ids)), cm);
  assert.equal(band(longGuns(2, 18), 2), 'pointBlank');
  assert.equal(band(longGuns(2, 18), 25), 'close');
  assert.equal(band(longGuns(2, 18), 25.1), 'medium');
  assert.equal(band(longGuns(2, 18), 82), 'long');
  assert.equal(band(longGuns(2, 18), 195), 'extreme');
  assert.equal(band(longGuns(2, 18), 195.1), null);
  assert.equal(band(longGuns(2, 26), 44), 'long');
  assert.equal(band(carronades(2, 32), 31), 'extreme');
  assert.equal(band(longGuns(2, 18), 25, ['Z.4']), 'medium');
  assert.equal(band(carronades(2, 18), 9, ['Z.4']), 'medium');
  assert.equal(rangeChart(longGuns(2, 38), rules('Z.4')).limits[0], 24);
  assert.equal(rangeChart(longGuns(2, 26), rules('Z.4')).rule, 'F.5');
  assert.equal(rangeChart(longGuns(2, 2), rules()), null);
  assert.equal(BANDS.length, 5);
});

test('each calibre is resolved in its own band; a calibre out of range stays silent', () => {
  const firer = shipOf({ guns: [longGuns(20, 12), carronades(4, 12)] });
  const input = fireOf({ firer, rangeCm: 30 });
  const [guns, short] = firingBatteries(input);
  assert.equal(guns.band, 'medium');
  assert.equal(short.band, 'extreme');
  const result = resolveFire(input, { 'hit:0': 50, 'hit:1': 100 });
  assert.equal(result.batteries[0].hits, roundHalfUp(0.5 * 0.54 * 10));
  assert.equal(result.batteries[1].column, 'sail');
  assert.deepEqual(result.damage, { hull: 36, sail: 0, crew: 0, casualties: 0 });

  const far = fireOf({ firer, rangeCm: 100 });
  assert.match(firingBatteries(far)[1].problem.text, /out of range/);
  assert.deepEqual(fireRollsNeeded(far).map(({ key }) => key), ['hit:0']);
});

test('damage columns: high and Long range to sails, grape and canister to crew (F.4)', () => {
  const high = resolveFire(fireOf({ aim: 'high' }), { 'hit:0': 67 });
  assert.deepEqual(high.damage, { hull: 0, sail: 96, crew: 0, casualties: 0 });
  assert.deepEqual(packetOf(high).sail, [{ shot: 'ball', damage: 96 }]);

  const long = resolveFire(fireOf({ rangeCm: 50 }), { 'hit:0': 100 });
  assert.deepEqual(long.damage, { hull: 0, sail: 48, crew: 0, casualties: 0 });

  const grape = resolveFire(fireOf({ shot: 'grape' }), { 'hit:0': 67 });
  assert.deepEqual(grape.damage, { hull: 0, sail: 0, crew: 144, casualties: 0 });
});

test('shot types: multipliers, rebalanced multipliers (Z.3), aims and furthest band', () => {
  const dismantling = (ids) => resolveFire(fireOf({ rules: rules(...ids), aim: 'high', shot: 'dismantling' }), { 'hit:0': 67 });
  assert.equal(dismantling([]).damage.sail, 240);
  assert.equal(dismantling(['Z.3']).damage.sail, 144);
  assert.match(fireProblem(fireOf({ shot: 'dismantling' })), /only be aimed high/);
  assert.match(fireProblem(fireOf({ shot: 'grape', aim: 'high' })), /only be aimed low/);
  assert.match(fireProblem(fireOf({ shot: 'double', rangeCm: 30 })), /beyond Close range/);
  assert.match(fireProblem(fireOf({ shot: 'canister', rangeCm: 3 })), /beyond Point blank range/);
  assert.equal(resolveFire(fireOf({ shot: 'canister', rangeCm: 1 })).damage.crew, 300);
  assert.deepEqual(SHOT_TYPES.map((shot) => shot.id), ['ball', 'double', 'dismantling', 'grape', 'canister']);
});

test('raking: 1.10 bow and 1.25 stern, ball only, at Close range or nearer (F.6.2, DISC-06)', () => {
  assert.equal(resolveFire(fireOf({ rake: 'bow' }), { 'hit:0': 67 }).damage.hull, roundHalfUp(96 * 1.1));
  const stern = resolveFire(fireOf({ rake: 'stern' }), { 'hit:0': 67 });
  assert.equal(stern.damage.hull, 120);
  assert.equal(stern.rake, 'stern');
  assert.equal(packetOf(stern).rake, null);

  const double = resolveFire(fireOf({ rake: 'stern', shot: 'double' }), { 'hit:0': 67 });
  assert.equal(double.damage.hull, 120);
  assert.equal(double.rake, null);
  assert.equal(resolveFire(fireOf({ rake: 'stern', rangeCm: 30 }), { 'hit:0': 100 }).rake, null);
});

test('enhanced raking: 1.25 / 1.50 and the crew toll rounded up (Z.6.1, Z.6.2)', () => {
  const stern = resolveFire(fireOf({ rules: rules('Z.6'), rake: 'stern' }), { 'hit:0': 67 });
  assert.equal(stern.damage.hull, 144);
  assert.equal(stern.damage.casualties, Math.ceil(144 * 0.15));
  assert.equal(packetOf(stern).rake, 'stern');
  assert.equal(packetOf(stern).casualties, 22);
  const bow = resolveFire(fireOf({ rules: rules('Z.6'), rake: 'bow', aim: 'high' }), { 'hit:0': 67 });
  assert.deepEqual(bow.damage, { hull: 0, sail: 120, crew: 0, casualties: 6 });
});

test('H.2.1 source examples: the d100 is the share going high, capped by range', () => {
  const rigging = (damage, band, roll) => roundHalfUp(damage * lowFireGoingHighPct('H.2.1', band, roll) / 100);
  assert.equal(rigging(150, 'close', 4), 6);
  assert.equal(rigging(80, 'medium', 12), 10);
  assert.equal(rigging(200, 'long', 67), 60);
  assert.equal(rigging(40, 'extreme', 43), 17);
  assert.equal(rigging(40, 'pointBlank', 43), 0);
});

test('low fire going high is one more roll once hull damage is known (H.2.1, H.2)', () => {
  const input = fireOf({ rules: rules('H.2.1') });
  assert.deepEqual(fireRollsNeeded(input, { 'hit:0': 67 }).map(({ key, die }) => [key, die]), [['goingHigh', 100]]);
  const result = resolveFire(input, { 'hit:0': 67, goingHigh: 4 });
  assert.deepEqual(result.damage, { hull: 92, sail: 4, crew: 0, casualties: 0 });
  assert.deepEqual(packetOf(result).sail, [{ shot: 'ball', damage: 4 }]);
  assert.ok(result.working.some((line) => line.rule === 'H.2.1'));

  const d6 = fireOf({ rules: rules('H.2') });
  assert.equal(fireRollsNeeded(d6, { 'hit:0': 67 })[0].die, 6);
  assert.equal(resolveFire(d6, { 'hit:0': 67, goingHigh: 5 }).damage.sail, 10);
  assert.equal(lowFireGoingHighPct('H.2', 'medium', 6), 20);
  assert.equal(lowFireGoingHighPct('H.2', 'close', 4), 5);
});

test('a rule that is off leaves no roll and no working line', () => {
  const input = fireOf({ gauge: 'windward', rake: 'stern' });
  assert.deepEqual(fireRollsNeeded(input, { 'hit:0': 67 }), []);
  const ids = resolveFire(input, { 'hit:0': 67 }).working.map((line) => line.rule);
  assert.deepEqual(ids.filter((id) => /^(Z|H)\./.test(id)), []);
  assert.deepEqual(fireRollsNeeded(fireOf({ rules: rules('H.2.1'), aim: 'high' }), { 'hit:0': 67 }), []);
});

test('wind gauge: NGM by position and aim, shots going high, smoke (Z.5.1, Z.5.2, Z.5.5)', () => {
  const z5 = rules('Z.5');
  const hull = (gauge) => resolveFire(fireOf({ rules: z5, gauge }), { 'hit:0': 67, waterline: 50 }).damage.hull;
  assert.equal(hull('windward'), roundHalfUp(96 * 1.1));
  assert.equal(hull('leeward'), roundHalfUp(96 * 0.9));
  assert.equal(resolveFire(fireOf({ rules: z5, gauge: 'leeward', aim: 'high' }), { 'hit:0': 67 }).damage.sail, 106);
  const grape = fireOf({ rules: z5, gauge: 'windward', shot: 'grape' });
  assert.equal(resolveFire(grape, { 'hit:0': 67 }).batteries[0].ngm, 1.05);

  const smoke = resolveFire(fireOf({ rules: z5, gauge: 'leeward', rangeCm: 50 }), { 'hit:0': 100 });
  assert.equal(smoke.batteries[0].ngm, 0.85);
  assert.ok(smoke.working.some((line) => line.rule === 'Z.5.5'));

  const leeward = fireOf({ rules: rules('Z.5', 'H.2.1'), gauge: 'leeward' });
  assert.equal(resolveFire(leeward, { 'hit:0': 67, goingHigh: 4 }).damage.sail, roundHalfUp(86 * 0.19));
  assert.equal(lowFireGoingHighPct('H.2.1', 'close', 4, -10), 0);
});

test('hulled between wind and water: windward hull fire at Close range, 1–10 adds 25% (Z.5.4)', () => {
  const input = fireOf({ rules: rules('Z.5'), gauge: 'windward' });
  assert.deepEqual(fireRollsNeeded(input, { 'hit:0': 67 }).map(({ key }) => key), ['waterline']);
  const hit = resolveFire(input, { 'hit:0': 67, waterline: 10 });
  assert.equal(hit.damage.hull, 106 + roundHalfUp(106 * 0.25));
  assert.equal(packetOf(hit).isWaterlineHit, true);
  assert.equal(packetOf(resolveFire(input, { 'hit:0': 67, waterline: 11 })).isWaterlineHit, false);
  assert.deepEqual(fireRollsNeeded({ ...input, rangeCm: 30 }, { 'hit:0': 67 }), []);
  assert.deepEqual(fireRollsNeeded({ ...input, gauge: 'leeward' }, { 'hit:0': 67 }), []);
});

test('lower-deck guns: shut in a gale, and from a fresh breeze to windward under Z.5.3', () => {
  const firer = shipOf({ className: '3rd rate', guns: [longGuns(20, 32, { lowerDeck: true }), longGuns(20, 18)] });
  const guns = (fields) => firingBatteries(fireOf({ firer, ...fields })).map((battery) => battery.guns);
  const wind = (strength) => ({ strength, from: 0 });
  assert.deepEqual(guns({}), [10, 10]);
  assert.deepEqual(guns({ wind: wind('Gale') }), [0, 10]);
  assert.deepEqual(guns({ wind: wind('Fresh breeze') }), [10, 10]);
  assert.deepEqual(guns({ wind: wind('Fresh breeze'), rules: rules('Z.5'), gauge: 'windward' }), [0, 10]);
  // A two-decked fifth rate: in a gale a fourth rate or above also loses her largest calibre (C.3.2).
  const old44 = { ...firer, className: '5th rate' };
  assert.deepEqual(guns({ firer: old44, wind: wind('Gale'), rules: rules('Z.5'), gauge: 'leeward' }), [10, 10]);
  assert.match(sideProblem(fireOf({ firer: shipOf({ className: 'Brig' }), wind: wind('Gale') })), /Unrated/);
});

test('guns knocked out and guns at a fire do not fire (F.2.6, L.2.4)', () => {
  const firer = shipOf({ guns: [longGuns(20, 12), longGuns(4, 6)] });
  const firerState = stateOf(firer, { fires: [{ id: 1, age: 1 }, { id: 2, age: 1 }, { id: 3, age: 2 }] });
  firerState.gunsLost.starboard = [4, 0];
  const batteries = firingBatteries(fireOf({ firer, firerState }));
  assert.deepEqual(batteries.map((battery) => battery.guns), [5, 0]);
  assert.match(batteries[1].problem.text, /no gun able to fire/);
});

test('a battery fires again after five phases; one broadside side per turn (F.2.2, F.2.3)', () => {
  const input = fireOf();
  const fired = resolveFire(input, { 'hit:0': 67 }).changes.phoebe;
  const firerState = { ...input.firerState, ...fired };
  const at = (turn, phase, side = 'starboard', ids = []) => (
    sideProblem({ ...input, rules: rules(...ids), firerState, time: { turn, phase }, side }));
  assert.match(at(3, 5), /Reloading until turn 4, phase 2/);
  assert.match(at(4, 1), /Reloading/);
  assert.equal(at(4, 2), null);
  assert.match(at(3, 4, 'port'), /other broadside/);
  assert.equal(at(3, 4, 'port', ['M']), null);
  assert.equal(at(3, 4, 'bow'), null);
  assert.equal(at(4, 1, 'port'), null);
  assert.match(sideProblem({ ...input, firerState: { ...firerState, status: 'Struck' } }), /struck/);
});

test('changing shot takes the turn, and a partial broadside halves the damage (F.1.3)', () => {
  const f13 = rules('F.1.3');
  const input = fireOf({ rules: f13, shot: 'double' });
  assert.match(fireProblem(input), /Loaded with round shot/);
  const { time, firer: ship, firerState: state } = input;
  const change = resolveShotChange({ time, ship, state, side: 'starboard', shot: 'double' });
  const firerState = { ...input.firerState, ...change.changes.phoebe };
  assert.equal(firerState.loadedShot.starboard, 'double');
  assert.match(fireProblem({ ...input, firerState }), /Changing shot this turn/);
  assert.equal(fireProblem({ ...input, firerState, time: { turn: 4, phase: 1 } }), null);
  assert.equal(fireProblem(fireOf({ shot: 'double' })), null);

  const partial = resolveFire(fireOf({ rules: f13, isPartial: true }), { 'hit:0': 67 });
  assert.equal(partial.damage.hull, 48);
  assert.equal(resolveFire(fireOf({ isPartial: true }), { 'hit:0': 67 }).damage.hull, 96);
});

test('ammunition limits: 8 dismantling, 4 grape, 4 canister, double 3 turns in a row (F.4)', () => {
  const f4 = rules('F.4');
  const grape = fireOf({ rules: f4, shot: 'grape' });
  assert.deepEqual(resolveFire(grape, { 'hit:0': 67 }).changes.phoebe.shotsFired, { dismantling: 0, grape: 1, canister: 0 });
  const spent = { ...grape.firerState, shotsFired: { dismantling: 8, grape: 4, canister: 0 } };
  assert.match(fireProblem({ ...grape, firerState: spent }), /No grape shot left/);
  assert.match(fireProblem({ ...grape, firerState: spent, shot: 'dismantling', aim: 'high' }), /No dismantling shot left/);
  assert.equal(fireProblem({ ...grape, firerState: spent, rules: rules() }), null);

  const double = fireOf({ rules: f4, shot: 'double' });
  const third = { ...double.firerState, doubleShotStreak: 2, lastDoubleShotTurn: 2 };
  const changes = resolveFire({ ...double, firerState: third }, { 'hit:0': 67 }).changes.phoebe;
  assert.equal(changes.doubleShotStreak, 3);
  assert.equal(changes.lastDoubleShotTurn, 3);
  const fourth = { ...double.firerState, doubleShotStreak: 3, lastDoubleShotTurn: 2 };
  assert.match(fireProblem({ ...double, firerState: fourth }), /3 turns in a row/);
  assert.equal(fireProblem({ ...double, firerState: { ...fourth, lastDoubleShotTurn: 1 } }), null);
});

test('no carronade double shot: carronades fire ball in a mixed arc (Z.3.1)', () => {
  const z31 = rules('Z.3.1');
  const mixed = shipOf({ guns: [longGuns(20, 12), carronades(4, 32)] });
  const result = resolveFire(fireOf({ rules: z31, firer: mixed, shot: 'double', rangeCm: 9 }), { 'hit:0': 67, 'hit:1': 87 });
  assert.deepEqual(result.batteries.map((battery) => battery.shot.id), ['double', 'ball']);
  assert.equal(result.damage.hull, 120 + 64);
  const pure = shipOf({ guns: [carronades(20, 32)] });
  assert.match(fireProblem(fireOf({ rules: z31, firer: pure, shot: 'double', rangeCm: 9 })), /Z\.3\.1/);
  assert.equal(fireProblem(fireOf({ firer: pure, shot: 'double', rangeCm: 9 })), null);
});

test('gun fouling: −0.10 from the fifth turn in a row, reset by a turn without fire (Z.8)', () => {
  const z8 = rules('Z.8');
  const input = fireOf({ rules: z8 });
  const fouled = { ...input.firerState, foulingStreak: { ...input.firerState.foulingStreak, starboard: 4 } };
  const lastTurn = { ...fouled, lastFiredTurn: { ...fouled.lastFiredTurn, starboard: 2 } };
  const fifth = resolveFire({ ...input, firerState: lastTurn }, { 'hit:0': 67 });
  assert.equal(fifth.batteries[0].ngm, 0.9);
  assert.equal(fifth.changes.phoebe.foulingStreak.starboard, 5);

  const swabbed = { ...fouled, lastFiredTurn: { ...fouled.lastFiredTurn, starboard: 1 } };
  const fresh = resolveFire({ ...input, firerState: swabbed }, { 'hit:0': 67 });
  assert.equal(fresh.batteries[0].ngm, 1);
  assert.equal(fresh.changes.phoebe.foulingStreak.starboard, 1);
  assert.equal(resolveFire(fireOf(), { 'hit:0': 67 }).changes.phoebe.foulingStreak, undefined);
});

test('crew tiers, merchants and special captains change the NGM (Z.1, Z.14)', () => {
  const ngm = (firer, ...ids) => resolveFire(fireOf({ firer, rules: rules(...ids) }), { 'hit:0': 13 }).batteries[0].ngm;
  assert.equal(ngm(shipOf({ quality: 'crack' }), 'Z.1'), 1.2);
  assert.equal(ngm(shipOf({ quality: 'untrained' }), 'Z.1'), 0.8);
  assert.equal(ngm(shipOf({ quality: 'crack' })), 1);
  assert.equal(ngm(shipOf({ merchant: true }), 'Z.14'), 0.7);
  assert.equal(ngm(shipOf({ merchant: true })), 1);
  assert.equal(ngm(shipOf({ specialCaptain: true }), 'Z.14'), 1.14);
  const ottoman = shipOf({ nation: 'fr', service: 'Republican Navy 1792–1801', merchant: true, quality: 'untrained' });
  assert.equal(ngm(ottoman, 'Z.1', 'Z.14'), 0);
});

test('hits against the sails are doubled while the target is under full sail (D.5)', () => {
  const targetState = stateOf(gloire, { isUnderFullSail: true });
  const result = resolveFire(fireOf({ aim: 'high', targetState }), { 'hit:0': 67 });
  assert.equal(result.damage.sail, 192);
  assert.deepEqual(packetOf(result).sail, [{ shot: 'ball', damage: 192 }]);
});

test('a totally dismasted ship halves her gunnery rolls (E.2.7)', () => {
  const firerState = stateOf(shipOf({}), { mastSectionsLost: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  const result = resolveFire(fireOf({ firerState }), { 'hit:0': 67 });
  assert.equal(result.batteries[0].modifiedRoll, 46.5);
  assert.equal(result.batteries[0].hits, 5);
});

test('a fire queues its damage on the target and never changes its inputs', () => {
  const input = fireOf();
  input.targetState.pendingDamage = [{ from: 'other', side: 'bow', hull: 5, sail: [], crew: 0, casualties: 0, rake: null }];
  const before = JSON.stringify([input.firerState, input.targetState]);
  const result = resolveFire(input, { 'hit:0': 67 });
  assert.equal(JSON.stringify([input.firerState, input.targetState]), before);
  assert.equal(result.changes.gloire.pendingDamage.length, 2);
  assert.deepEqual(packetOf(result), {
    from: 'phoebe', side: 'port', hull: 96, sail: [], crew: 0, casualties: 0, rake: null, isWaterlineHit: false,
  });
  assert.deepEqual(result.changes.phoebe, {
    readyToFireTick: { port: 0, starboard: 17, bow: 0, stern: 0 },
    lastFiredTurn: { port: 0, starboard: 3, bow: 0, stern: 0 },
    hasFiredBroadside: true,
  });
});

test('chasers fire from their own side, rake under P.1 and do not use up the first broadside', () => {
  const firer = shipOf({ quality: 'experienced', guns: [longGuns(20, 12), longGuns(2, 9, { position: 'bow' })] });
  const result = resolveFire(fireOf({ firer, side: 'bow', rake: 'stern' }), { 'hit:1': 87 });
  assert.equal(result.batteries.length, 1);
  assert.equal(result.batteries[0].guns, 2);
  assert.equal(result.damage.hull, roundHalfUp(2 * 9 * 1.25));
  assert.ok(result.working.some((line) => line.rule === 'P.1'));
  assert.equal(result.changes.phoebe.hasFiredBroadside, undefined);
  assert.match(result.summary, /bow chasers/);
});

test('the working says when a first broadside earns no bonus (F.3.2)', () => {
  const textsOf = (firer) => resolveFire(fireOf({ firer }), { 'hit:0': 40 }).working.map((line) => line.text);
  const inexperienced = textsOf(shipOf({ quality: 'inexperienced' }));
  assert.ok(inexperienced.some((text) => /first broadside, but no bonus for an inexperienced crew/.test(text)));
  assert.ok(!inexperienced.some((text) => /\+50/.test(text)));
  const experienced = textsOf(shipOf({ quality: 'experienced' }));
  assert.ok(experienced.some((text) => /\+50 to the roll, first broadside/.test(text)));
  assert.ok(!experienced.some((text) => /no bonus/.test(text)));
});
