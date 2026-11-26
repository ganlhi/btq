import assert from 'node:assert/strict';
import test from 'node:test';
import { damageCheckRollsNeeded, resolveDamageCheck } from '../js/rules/damage-check.js';
import { broadsideWeights, gunneryEffectiveness } from '../js/rules/fleet-gunnery.js';
import { damagePacket, initialGunneryState } from '../js/rules/gunnery-state.js';
import { rangeBand, rangeChart } from '../js/rules/gunnery-tables.js';
import {
  batterySides, fireRollsNeeded, firingBatteries, resolveFire, sideProblem,
} from '../js/rules/gunnery.js';
import { nationalityModifier } from '../js/rules/nationality-modifier.js';
import { orderProblems, turnPenalty } from '../js/rules/orders.js';
import { chartSpeed, speedRange } from '../js/rules/sailing.js';
import { scaleFactor, scaledDistance } from '../js/rules/scale.js';
import { SIDES } from '../js/rules/ship-stats.js';
import { crewTaskTurns, statsForTimeScale, turnsPerFire } from '../js/rules/time-scale.js';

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
  sailsLost: [], heading: 0, lastMove: 0, fires: [], firesStarted: 0, officerRecoveryTurns: [], isUnderFullSail: false,
  ...initialGunneryState(),
  ...fields,
});

// The frigate of the B.2 worked example: 26-12#, 8-8#, 4-36#c, HVN 1900.
const gloire = shipOf({
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Republican Navy 1792–1801', side: 1, tonnage: 950, crew: 300,
  guns: [longGuns(26, 12), longGuns(8, 8), carronades(4, 36)],
});

const rules = (...ids) => new Set(ids);

const fireOf = (fields = {}) => {
  const firer = fields.firer ?? shipOf({});
  const target = fields.target ?? gloire;
  return {
    rules: rules(), time: { turn: 3, phase: 2 }, wind: { strength: 'Moderate breeze', from: 0 },
    firer, firerState: stateOf(firer), target, targetState: stateOf(target),
    side: 'starboard', aim: 'low', shot: 'ball', rangeCm: 10, targetSide: 'port', rake: null, gauge: null,
    isPartial: false,
    ...fields,
  };
};

const phoebeFiresAtGloire = (fields) => fireOf(fields);
const gloireFiresAtPhoebe = (fields) => fireOf({ firer: gloire, target: shipOf({}), ...fields });
const rulesOf = (working) => working.map((line) => line.rule);
const band = (group, cm, ...ids) => rangeBand(rangeChart(group, rules(...ids)), cm);

// ---- Fleet engagement (P.9–P.11) ----

test('LGBWN and CBWN are the weight of one broadside; GEN is 1 − hull loss (P.9, P.11)', () => {
  assert.deepEqual(broadsideWeights(gloire), { lgbwn: 13 * 12 + 4 * 8, cbwn: 2 * 36 });
  assert.equal(gunneryEffectiveness(350, 3110).toFixed(4), '0.8875');
  assert.equal(gunneryEffectiveness(4000, 3110), 0);
});

test('fleet range bands: one chart for long guns, one for carronades, Long from 20.1 cm (P.10, DISC-10)', () => {
  const long = longGuns(2, 32);
  const carronade = carronades(2, 68);
  assert.deepEqual([2, 2.1, 19, 19.1, 37, 37.1, 57, 57.1, 135, 135.1].map((cm) => band(long, cm, 'P.9')),
    ['pointBlank', 'close', 'close', 'medium', 'medium', 'long', 'long', 'extreme', 'extreme', null]);
  assert.deepEqual([2, 13, 13.1, 20, 20.1, 30, 30.1, 81, 81.1].map((cm) => band(carronade, cm, 'P.9')),
    ['pointBlank', 'close', 'medium', 'medium', 'long', 'long', 'extreme', 'extreme', null]);
  assert.equal(rangeChart(longGuns(2, 2), rules('P.9')).rule, 'P.10.1');
});

test('fleet fire: one d100 for the ship, D × R × S × N × GEN × weight for each gun class (P.11)', () => {
  // At 15 cm the long guns are at Close range (+13 to the roll), the carronades at Medium.
  const input = gloireFiresAtPhoebe({
    rules: rules('P.9'), rangeCm: 15, firerState: stateOf(gloire, { hullDamage: 190 }),
  });
  assert.deepEqual(fireRollsNeeded(input).map(({ key, die }) => [key, die]), [['hit', 100]]);
  const result = resolveFire(input, { hit: 26 });
  assert.equal(result.complete, true);
  // Long guns: 0.39 × 1 × 1 × 0.75 × 0.9 × 188 = 49.49; carronades: 0.26 × 0.54 × 1 × 0.75 × 0.9 × 72 = 6.82.
  assert.deepEqual(result.batteries.map(({ label, damage }) => [label, damage]), [['long guns', 49], ['carronades', 7]]);
  assert.deepEqual(result.damage, { hull: 56, sail: 0, crew: 0, casualties: 0 });
  const hasLine = (rule, text) => result.working.some((line) => line.rule === rule && line.text.includes(text));
  assert.ok(hasLine('P.9', 'GEN = 1 − hull damage 190 ÷ HVN 1900 = 0.9'));
  assert.ok(hasLine('P.11', 'D × R × S × N × GEN × LGBWN'));
  assert.ok(result.working.some((line) => line.rule === 'P.10.5' && line.text.includes('N = 0.75')));
});

test('fleet fire: Long range is 0.46 and strikes the sails; point blank needs no roll (P.10.3, DISC-09)', () => {
  const phoebe = shipOf({});
  const long = resolveFire(phoebeFiresAtGloire({ firer: phoebe, rules: rules('P.9'), rangeCm: 40 }), { hit: 50 });
  // 0.5 × 0.46 × 1 × 1.0 × 1 × 120 = 27.6
  assert.deepEqual(long.damage, { hull: 0, sail: 28, crew: 0, casualties: 0 });

  const pointBlank = phoebeFiresAtGloire({ firer: phoebe, rules: rules('P.9'), rangeCm: 2 });
  assert.deepEqual(fireRollsNeeded(pointBlank), []);
  assert.equal(resolveFire(pointBlank).damage.hull, 120);
});

test('fleet fire: the Close-range +13 goes on the roll, capped at 100; a rake still multiplies (DISC-08, F.6.2)', () => {
  const input = phoebeFiresAtGloire({ rules: rules('P.9'), rake: 'stern' });
  const result = resolveFire(input, { hit: 95 });
  assert.equal(result.batteries[0].damage, 150);
  assert.equal(result.rake, 'stern');
});

test('fleet engagement: no chasers (P.9)', () => {
  const firer = shipOf({ guns: [longGuns(20, 12), longGuns(2, 9, { position: 'bow' })] });
  assert.deepEqual(batterySides(firer, rules()), ['port', 'starboard', 'bow']);
  assert.deepEqual(batterySides(firer, rules('P.9')), ['port', 'starboard']);
  assert.match(sideProblem(fireOf({ firer, side: 'bow', rules: rules('P.9') })), /Chasers are not used/);
  assert.equal(sideProblem(fireOf({ firer, side: 'bow' })), null);
});

test('standard gunnery is untouched while P.9 is off: per-calibre rolls, 0.40 at Long range', () => {
  const input = phoebeFiresAtGloire({ rangeCm: 50 });
  assert.deepEqual(fireRollsNeeded(input).map(({ key }) => key), ['hit:0']);
  // 0.5 × 0.40 × 10 guns = 2 hits × 12#
  assert.equal(resolveFire(input, { 'hit:0': 50 }).damage.sail, 24);
});

const checkOf = (packets, fields = {}) => ({
  rules: rules(), time: { turn: 4, phase: 2 }, wind: { strength: 'Moderate breeze', from: 8 }, ship: gloire,
  ...fields,
  state: stateOf(gloire, { pendingDamage: packets.map(damagePacket), ...fields.state }),
});

test('fleet damage check: guns are not lost one by one (P.9)', () => {
  const packets = [{ side: 'port', hull: 99 }];
  assert.deepEqual(damageCheckRollsNeeded(checkOf(packets)).map(({ key }) => key), ['gunType:1', 'special:1']);

  const fleet = checkOf(packets, { rules: rules('P.9') });
  assert.deepEqual(damageCheckRollsNeeded(fleet).map(({ key }) => key), ['special:1']);
  const result = resolveDamageCheck(fleet, { 'special:1': 50 });
  assert.equal(result.complete, true);
  assert.deepEqual(result.gunsLost, []);
  assert.equal(result.surrenderPointsLost, 1);
  assert.equal(rulesOf(result.working).includes('G.1.3'), false);
});

test('fleet damage check: a stern-rake critical cannot dismount guns and is re-rolled (P.9, Z.6.3)', () => {
  const input = checkOf([{ side: 'stern', hull: 10, rake: 'stern' }], { rules: rules('P.9', 'Z.6') });
  const needed = damageCheckRollsNeeded(input, { 'sternCritical:1': 14 });
  assert.deepEqual(needed.map(({ key }) => key), ['sternCritical:1:reroll1']);
});

// ---- Nationality gunnery modifiers by variant (F.9.1, P.5, P.10.5, U.1) ----

test('the nationality modifier follows the variant in play', () => {
  const american = shipOf({ nation: 'us', service: 'Navy 1812–15' });
  const danish = shipOf({ nation: 'dk', service: '1807' });
  const modifier = (ship, ...ids) => nationalityModifier(ship, rules(...ids)).value;
  assert.deepEqual([modifier(american), modifier(gloire), modifier(danish)], [1.0, 0.38, 0.76]);
  assert.deepEqual([modifier(american, 'U'), modifier(gloire, 'U'), modifier(danish, 'U')], [0.5, 0.91, 0.90]);
  assert.deepEqual([modifier(american, 'P.9'), modifier(gloire, 'P.9'), modifier(danish, 'P.9')], [1.15, 0.75, 0.55]);
  assert.deepEqual([modifier(american, 'P.5'), modifier(shipOf({}), 'P.5'), modifier(gloire, 'P.5')], [0.575, 0.5, 0.38]);
  assert.equal(nationalityModifier(gloire, rules('U')).rule, 'U.1');
  assert.equal(nationalityModifier(gloire, rules()).text, 'Republican Navy 1792–1801');
});

test('a fire uses the 1775–1783 modifier under U, and no special captain of 1813', () => {
  const shannon = shipOf({ nation: 'us', service: 'Navy 1812–15', specialCaptain: true });
  const damage = (...ids) => resolveFire(fireOf({ firer: shannon, rules: rules(...ids), rangeCm: 2 })).damage.hull;
  assert.equal(damage(), 120);
  assert.equal(damage('Z.14'), 108);
  assert.equal(damage('Z.14', 'U'), 60);
});

// ---- 1½-minute time scale (P.5) ----

test('P.5: speeds are a third of those listed', () => {
  assert.equal(chartSpeed(gloire, 'Gentle breeze', 'QR'), 389);
  assert.equal(chartSpeed(gloire, 'Gentle breeze', 'QR', rules('P.5')), 130);
  const sailing = { heading: 12, lastMove: null, sailsStanding: 10, isUnderFullSail: false, isFouledByWreckage: false };
  const range = speedRange(gloire, { strength: 'Gentle breeze', from: 0 }, sailing, rules('P.5'));
  assert.equal(range.max, 130);
  assert.ok(range.working.some((line) => line.rule === 'P.5' && line.text === '389 ÷ 3 for the 1½-minute turn = 130 mm'));
  assert.equal(speedRange(gloire, { strength: 'Gentle breeze', from: 0 }, sailing).working.length, 2);
});

test('P.5: Americans and British fire every turn, the others every other turn', () => {
  const turnsOf = (ship) => turnsPerFire(ship, rules('P.5'));
  assert.deepEqual([shipOf({}), shipOf({ nation: 'us' }), gloire].map(turnsOf), [1, 1, 2]);
  assert.equal(turnsPerFire(gloire, rules()), 1);

  const british = resolveFire(phoebeFiresAtGloire({ rules: rules('P.5') }), { 'hit:0': 50 });
  assert.equal(british.changes.phoebe.readyToFireTick.starboard, 12 + 5);
  const french = resolveFire(gloireFiresAtPhoebe({ rules: rules('P.5') }), { 'hit:0': 50, 'hit:1': 50, 'hit:2': 50 });
  assert.equal(french.changes.gloire.readyToFireTick.starboard, 12 + 10);

  const firedLastTurn = stateOf(gloire, { lastFiredTurn: { port: 0, starboard: 2, bow: 0, stern: 0 } });
  const portNow = { firer: gloire, firerState: firedLastTurn, side: 'port' };
  assert.match(sideProblem(fireOf({ ...portNow, rules: rules('P.5') })), /other broadside/);
  assert.equal(sideProblem(fireOf(portNow)), null);
  const firstTurn = { ...portNow, rules: rules('P.5'), time: { turn: 1, phase: 1 }, firerState: stateOf(gloire) };
  assert.equal(sideProblem(fireOf(firstTurn)), null);
});

test('P.5: the HVN is multiplied by 1.5, in the damage check and in the GEN', () => {
  assert.equal(statsForTimeScale(gloire, rules()).hvn, 1900);
  const stats = statsForTimeScale(gloire, rules('P.5'));
  assert.deepEqual([stats.hvn, stats.gdn, stats.svn], [2850, 75, 219]);
  assert.equal(stats.pvn, statsForTimeScale(gloire, rules()).pvn);

  // 5% of 2850 is 142.5: 142 points cost nothing, where 95 are enough in the standard game.
  const packets = [{ side: 'port', hull: 74 }, { side: 'port', hull: 68 }];
  const result = resolveDamageCheck(checkOf(packets, { rules: rules('P.5') }), { 'gunSide:1': 1, 'gunType:1': 1 });
  assert.equal(result.surrenderPointsLost, 0);
  assert.equal(result.gunsLost.length, 1);

  const fleet = gloireFiresAtPhoebe({ rules: rules('P.9', 'P.5'), firerState: stateOf(gloire, { hullDamage: 285 }) });
  assert.ok(resolveFire(fleet, { hit: 50 }).working.some((line) => line.text.endsWith('÷ HVN 2850 = 0.9')));
});

test('P.5: no more than half of the turning points in one phase; crew tasks take three times as long', () => {
  const limits = { min: 0, max: 130, turningPoints: 8 };
  const problems = (turns, ...ids) => orderProblems({ distance: 0, turns }, limits, rules(...ids));
  assert.deepEqual(problems([{ phase: 2, points: -5 }]), []);
  assert.deepEqual(problems([{ phase: 2, points: -5 }], 'P.5'), ['Turns 5 points in phase 2; at most 4 in one phase (P.5).']);
  assert.deepEqual(problems([{ phase: 2, points: 4 }, { phase: 4, points: 4 }], 'P.5'), []);
  assert.equal(problems([{ phase: 2, points: 3 }, { phase: 2, points: 2 }], 'P.5').length, 1);
  assert.deepEqual([crewTaskTurns(2, rules()), crewTaskTurns(2, rules('P.5'))], [2, 6]);
});

// ---- 1/700 scale (A.2) ----

test('A.2: distances × 1200 ÷ 700, to the nearest whole unit', () => {
  assert.equal(scaleFactor(rules()), 1);
  assert.equal(scaleFactor(rules('A.2')).toFixed(3), '1.714');
  assert.deepEqual([2, 10, 15, 25].map((printed) => scaledDistance(printed, rules('A.2'))), [3, 17, 26, 43]);
  assert.equal(scaledDistance(15, rules()), 15);
});

test('A.2: the range charts, the speed charts and the turn penalty are converted', () => {
  assert.deepEqual(rangeChart(longGuns(2, 18), rules('A.2')), { pointBlank: 3, limits: [43, 93, 141, 334], rule: 'F.5' });
  assert.deepEqual(rangeChart(carronades(2, 32), rules('A.2', 'P.9')).limits, [22, 34, 51, 139]);
  assert.deepEqual([3, 3.1, 43, 43.1].map((cm) => band(longGuns(2, 18), cm, 'A.2')), ['pointBlank', 'close', 'close', 'medium']);

  assert.equal(chartSpeed(gloire, 'Gentle breeze', 'QR', rules('A.2')), 667);
  assert.equal(chartSpeed(gloire, 'Gentle breeze', 'QR', rules('A.2', 'P.5')), 222);
  assert.equal(turnPenalty([{ phase: 1, points: 3 }], 300, rules('A.2')), 78);
  assert.equal(turnPenalty([{ phase: 1, points: 3 }], 300, rules('A.2', 'D.2.1')), 45);
});

// ---- Remaining dice modifiers and restrictions (F.7.1, J.2.3, N.1.7, F.2.3, C.3.2) ----

test('firing at anchor +25, aground −10, at a ship\'s boat −25 while boats are in play', () => {
  // 30 cm is Medium range for 12-pounders: no other bonus.
  const modifiedRoll = (fields) => (
    resolveFire(phoebeFiresAtGloire({ rangeCm: 30, ...fields }), { 'hit:0': 40 }).batteries[0].modifiedRoll);
  const state = (fields) => stateOf(shipOf({}), { hasFiredBroadside: true, ...fields });
  assert.equal(modifiedRoll({ firerState: state({}) }), 40);
  assert.equal(modifiedRoll({ firerState: state({ isAnchored: true }) }), 65);
  assert.equal(modifiedRoll({ firerState: state({ isAground: true }) }), 30);
  assert.equal(modifiedRoll({ firerState: state({ isAnchored: true, isAground: true }) }), 55);
  assert.equal(modifiedRoll({ firerState: state({}), targetIsBoat: true, rules: rules('N') }), 15);
  assert.equal(modifiedRoll({ firerState: state({}), targetIsBoat: true }), 40);

  const anchored = resolveFire(phoebeFiresAtGloire({ rangeCm: 30, firerState: state({ isAnchored: true }) }), { 'hit:0': 40 });
  assert.ok(anchored.working.some((line) => line.rule === 'F.7.1' && line.text.includes('+25 to the roll')));
  const boat = resolveFire(phoebeFiresAtGloire({ rangeCm: 30, targetIsBoat: true, rules: rules('N') }), { 'hit:0': 10 });
  assert.equal(boat.batteries[0].modifiedRoll, 0);
  assert.ok(boat.working.some((line) => line.rule === 'N.1.7' && line.text.includes('−25 to the roll')));
});

test('a ship at anchor may fire both broadsides in a turn (F.2.3, F.7.1)', () => {
  const firer = shipOf({});
  const fired = { lastFiredTurn: { port: 0, starboard: 3, bow: 0, stern: 0 } };
  assert.match(sideProblem(fireOf({ firer, firerState: stateOf(firer, fired), side: 'port' })), /other broadside/);
  assert.equal(sideProblem(fireOf({ firer, firerState: stateOf(firer, { ...fired, isAnchored: true }), side: 'port' })), null);
});

test('in a gale a two-decker of fourth rate or above may not use her largest calibre (C.3.2)', () => {
  const twoDecker = [longGuns(28, 24), longGuns(28, 18, { lowerDeck: true }), carronades(8, 24)];
  const guns = (className, strength) => firingBatteries(fireOf({
    firer: shipOf({ className, guns: twoDecker }), wind: { strength, from: 0 },
  })).map((battery) => battery.guns);
  assert.deepEqual(guns('3rd rate', 'Fresh breeze'), [14, 14, 4]);
  assert.deepEqual(guns('3rd rate', 'Gale'), [0, 0, 0]);
  assert.deepEqual(guns('4th rate', 'Gale'), [0, 0, 0]);
  assert.deepEqual(guns('5th rate', 'Gale'), [14, 0, 4]);

  const singleDecker = shipOf({ className: '4th rate', guns: [longGuns(30, 24), carronades(20, 32)] });
  const inAGale = firingBatteries(fireOf({ firer: singleDecker, wind: { strength: 'Gale', from: 0 } }));
  assert.deepEqual(inAGale.map((battery) => battery.guns), [15, 10]);
});

test('a damage check that fells mast sections destroys as many boats, when boats are in play (N.1)', async () => {
  const { withBoatsLost } = await import('../js/rules/damage-followups.js');
  const result = { working: [], changes: { a: { sailsLost: [1, 2] } }, mastSectionsLost: [1, 2] };
  const state = { boatsLeft: 3, boatsLaunched: 0 };
  const withBoats = withBoatsLost(result, { ship: { id: 'a' }, state, rules: new Set(['N']) });
  assert.deepEqual(withBoats.changes.a, { sailsLost: [1, 2], boatsLeft: 1, boatsLaunched: 0 });
  assert.equal(withBoats.working.length, 1);
  assert.equal(withBoatsLost(result, { ship: { id: 'a' }, state, rules: new Set() }), result);
});
