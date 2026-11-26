import assert from 'node:assert/strict';
import test from 'node:test';
import { initialBoardingState } from '../js/rules/boarding-state.js';
import { initialFireState } from '../js/rules/fire.js';
import { initialGunneryState } from '../js/rules/gunnery-state.js';
import {
  MORTAR_CALIBRES, ON_ANCHORED_SHIP, ON_LAND, howitzerFireProblem, howitzerFireRollsNeeded, landGunCalibres,
  landGunFireProblem, landGunFireRollsNeeded, mortarHitRollsNeeded, mortarShotProblem, mortarShotRollsNeeded,
  resolveHowitzerFire, resolveLandGunFire, resolveMortarHit, resolveMortarShot,
} from '../js/rules/special-ordnance.js';
import { SIDES } from '../js/rules/ship-stats.js';

const CORE = new Set(['Q']);

const phoebe = {
  id: 'phoebe', name: 'Phoebe', nation: 'gb', service: 'Royal Navy, Bombay Marine', className: '5th rate',
  tonnage: 926, crew: 260, quality: 'experienced', sails: 10, side: 0,
  guns: [{ count: 20, pounds: 12, carronade: false, position: 'broadside' }],
};
const stateOf = (fields = {}) => ({
  hullDamage: 0, sailDamage: 0, crewDamage: 0, surrenderPoints: 10, status: 'Active', rudderLost: false, wheelLost: false,
  gunsLost: Object.fromEntries(SIDES.map((side) => [side, [0]])), sailsLost: [], isUnderFullSail: false,
  ...initialGunneryState(), ...initialFireState(), ...initialBoardingState(),
  ...fields,
});
const keys = (needed) => needed.map(({ key }) => key);
const lastPacket = (result) => result.changes.phoebe.pendingDamage.at(-1);

const frenchBattery = (fields = {}) => (
  { guns: 10, pounds: 24, nation: 'fr', service: 'Republican Navy 1792–1801', quality: 'experienced', ...fields });
const britishHowitzers = { guns: 6, pounds: 24, nation: 'gb', service: 'Royal Navy, Bombay Marine' };

const landFire = (fields = {}) => ({
  rules: CORE, time: { turn: 3, phase: 2 }, wind: { strength: 'Moderate breeze', from: 0 },
  target: phoebe, targetState: stateOf(), battery: frenchBattery(),
  aim: 'low', shot: 'ball', rangeCm: 30, targetSide: 'port', rake: null,
  ...fields,
});
const howitzerFire = (fields = {}) => ({
  rules: CORE, target: phoebe, targetState: stateOf(), battery: britishHowitzers, platform: ON_LAND,
  aim: 'low', rangeCm: 30, targetSide: 'port',
  ...fields,
});
const mortarShot = (fields = {}) => ({
  ship: phoebe, state: stateOf(), rules: CORE, time: { turn: 6, phase: 1 }, calibre: '13"', rangeCm: 100,
  roundsFired: 0, lastFiredTurn: 0,
  ...fields,
});

// ---- Land guns ----

test('land guns add 30 to the firing roll and damage the target like a ship\'s guns (F.7.2, F.9)', () => {
  const input = landFire();
  assert.deepEqual(keys(landGunFireRollsNeeded(input, {})), ['hit:0']);
  assert.deepEqual(landGunFireRollsNeeded(input, { 'hit:0': 40 }), []);

  // 24# at 30 cm is Medium: (40 + 30) % × 0.54 × 10 = 3.78 → 4 hits; 4 × 24 × 0.38 = 36.48 → 36.
  const result = resolveLandGunFire(input, { 'hit:0': 40 });
  assert.equal(result.damage.hull, 36);
  assert.deepEqual(Object.keys(result.changes), ['phoebe']);
  assert.equal(lastPacket(result).hull, 36);
  assert.equal(lastPacket(result).side, 'port');
  assert.equal(lastPacket(result).from, null);
  assert.deepEqual(result.working[0], { text: 'land guns: firing roll 40 + 30 = 70', rule: 'F.7.2' });
  assert.match(result.summary, /^A land battery fires on Phoebe: 36 hull damage/);
});

test('the bonuses of land guns stop at a roll of 100 (DISC-08)', () => {
  // Close range: 90 + 30 + 13 → 100: every gun hits; 10 × 24 × 0.38 = 91.2 → 91.
  const result = resolveLandGunFire(landFire({ rangeCm: 10 }), { 'hit:0': 90 });
  assert.equal(result.damage.hull, 91);
});

test('a land battery gets no first-broadside bonus and is not silenced by a gale', () => {
  const calm = resolveLandGunFire(landFire(), { 'hit:0': 40 });
  assert.equal(calm.working.some((line) => line.rule === 'F.3.1'), false);
  assert.equal(landGunFireProblem(landFire({ wind: { strength: 'Gale', from: 0 } })), null);
});

test('land guns out of range cannot fire; fire aimed high strikes the sails', () => {
  assert.match(landGunFireProblem(landFire({ rangeCm: 189 })), /out of range/);
  const high = resolveLandGunFire(landFire({ aim: 'high' }), { 'hit:0': 40 });
  assert.equal(high.damage.hull, 0);
  assert.equal(high.damage.sail, 36);
});

test('the earlier damage waiting on the target is kept', () => {
  const waiting = { from: 'other', side: 'port', hull: 5, sail: [], crew: 0, casualties: 0, rake: null, isWaterlineHit: false };
  const result = resolveLandGunFire(landFire({ targetState: stateOf({ pendingDamage: [waiting] }) }), { 'hit:0': 40 });
  assert.equal(result.changes.phoebe.pendingDamage.length, 2);
  assert.deepEqual(result.changes.phoebe.pendingDamage[0], waiting);
});

test('land gun calibres are those of the long gun chart', () => {
  assert.deepEqual(landGunCalibres(CORE), [48, 42, 36, 32, 30, 29, 26, 24, 18, 12, 9, 8, 6, 4, 3]);
});

// ---- Howitzers ----

test('howitzers have their own range bands and reach 162 cm (F.8)', () => {
  const bandAt = (rangeCm) => resolveHowitzerFire(
    howitzerFire({ rangeCm }), { hit: 100, 'fire:1': 100, 'fire:2': 100, 'fire:3': 100, 'fire:4': 100, 'fire:5': 100, 'fire:6': 100 },
  ).working[0].text;
  assert.match(bandAt(2), /Point blank/);
  assert.match(bandAt(22), /Close/);
  assert.match(bandAt(45), /Medium/);
  assert.match(bandAt(68), /Long/);
  assert.match(bandAt(162), /Extreme/);
  assert.match(howitzerFireProblem(howitzerFire({ rangeCm: 163 })), /out of range/);
  assert.throws(() => resolveHowitzerFire(howitzerFire({ rangeCm: 163 }), {}), /out of range/);
});

test('howitzer shells do the damage of a gun of the calibre, and every hit rolls for a fire (F.8, L.1.2)', () => {
  const input = howitzerFire();
  assert.deepEqual(keys(howitzerFireRollsNeeded(input, {})), ['hit']);
  // Medium: 50% × 0.54 × 6 = 1.62 → 2 hits; 2 × 24 × 1.0 = 48.
  assert.deepEqual(keys(howitzerFireRollsNeeded(input, { hit: 50 })), ['fire:1', 'fire:2']);
  assert.throws(() => resolveHowitzerFire(input, { hit: 50 }), /Rolls missing: fire:1, fire:2/);

  const result = resolveHowitzerFire(input, { hit: 50, 'fire:1': 35, 'fire:2': 36 });
  assert.equal(result.hits, 2);
  assert.deepEqual(result.damage, { hull: 48, sail: 0 });
  assert.equal(result.fireCount, 1);
  assert.equal(lastPacket(result).hull, 48);
  assert.equal(lastPacket(result).side, 'port');
  assert.deepEqual(result.changes.phoebe.fires, [{ id: 1, age: 1 }]);
  assert.equal(result.changes.phoebe.surrenderPoints, 9);
});

test('howitzers on land get no bonus; on an anchored ship they fire with her +25 (F.7.1, F.7.2)', () => {
  const rolls = { hit: 50, 'fire:1': 100, 'fire:2': 100, 'fire:3': 100, 'fire:4': 100, 'fire:5': 100 };
  // Close range: 50 + 13 = 63% × 6 = 3.78 → 4; at anchor 50 + 13 + 25 = 88% × 6 = 5.28 → 5.
  assert.equal(resolveHowitzerFire(howitzerFire({ rangeCm: 10 }), rolls).hits, 4);
  assert.equal(resolveHowitzerFire(howitzerFire({ rangeCm: 10, platform: ON_ANCHORED_SHIP }), rolls).hits, 5);
});

test('every howitzer hits at point blank, without a firing roll (F.6.1)', () => {
  const needed = howitzerFireRollsNeeded(howitzerFire({ rangeCm: 2 }), {});
  assert.deepEqual(keys(needed), ['fire:1', 'fire:2', 'fire:3', 'fire:4', 'fire:5', 'fire:6']);
});

test('howitzer fire aimed high or beyond Medium range strikes the sails, doubled under full sail', () => {
  const rolls = { hit: 50, 'fire:1': 100, 'fire:2': 100 };
  assert.deepEqual(resolveHowitzerFire(howitzerFire({ aim: 'high' }), rolls).damage, { hull: 0, sail: 48 });
  // Long: 50% × 0.40 × 6 = 1.2 → 1 hit, 24 points.
  assert.deepEqual(resolveHowitzerFire(howitzerFire({ rangeCm: 50 }), rolls).damage, { hull: 0, sail: 24 });

  const fullSail = howitzerFire({ aim: 'high', targetState: stateOf({ isUnderFullSail: true }) });
  const doubled = resolveHowitzerFire(fullSail, rolls);
  assert.deepEqual(doubled.damage, { hull: 0, sail: 96 });
  assert.deepEqual(lastPacket(doubled).sail, [{ shot: null, damage: 96 }]);
});

test('howitzers that miss change nothing', () => {
  const result = resolveHowitzerFire(howitzerFire({ rangeCm: 100 }), { hit: 1 });
  assert.equal(result.hits, 0);
  assert.deepEqual(result.changes, {});
});

// ---- Mortars ----

test('mortars fire between 40 and 180 cm, 20 rounds, once in 3 turns (F.7.5, Q.1.3, Q.5.2)', () => {
  assert.match(mortarShotProblem(mortarShot({ rangeCm: 39 })), /between 40 and 180/);
  assert.match(mortarShotProblem(mortarShot({ rangeCm: 181 })), /between 40 and 180/);
  assert.equal(mortarShotProblem(mortarShot({ rangeCm: 40 })), null);
  assert.equal(mortarShotProblem(mortarShot({ rangeCm: 180 })), null);
  assert.equal(mortarShotProblem(mortarShot({ roundsFired: 19 })), null);
  assert.match(mortarShotProblem(mortarShot({ roundsFired: 20 })), /Q\.5\.2/);
  assert.match(mortarShotProblem(mortarShot({ lastFiredTurn: 4 })), /Reloading until turn 7/);
  assert.equal(mortarShotProblem(mortarShot({ lastFiredTurn: 3 })), null);
});

test('the accuracy table gives where the shell lands (Q.2)', () => {
  const landing = (accuracy) => {
    const { distanceCm, direction } = resolveMortarShot(mortarShot(), { accuracy, explodes: 100 }).landing;
    return [distanceCm, direction];
  };
  const table = [
    [100, 0, null], [91, 0, null], [90, 15, 'North'], [86, 15, 'North'], [85, 15, 'South'], [81, 15, 'South'],
    [80, 20, 'N.E.'], [71, 20, 'N.E.'], [70, 20, 'N.W.'], [61, 20, 'N.W.'], [60, 20, 'S.E.'], [51, 20, 'S.E.'],
    [50, 20, 'S.W.'], [41, 20, 'S.W.'], [40, 30, 'North'], [31, 30, 'North'], [30, 30, 'East'], [21, 30, 'East'],
    [20, 30, 'West'], [11, 30, 'West'], [10, 30, 'South'], [1, 30, 'South'],
  ];
  for (const [roll, distanceCm, direction] of table) assert.deepEqual(landing(roll), [distanceCm, direction], `roll ${roll}`);
});

test('a shell that scatters leaves the ship aimed at untouched and counts the round', () => {
  const input = mortarShot({ roundsFired: 4 });
  assert.deepEqual(keys(mortarShotRollsNeeded(input, {})), ['accuracy']);
  assert.deepEqual(mortarShotRollsNeeded(input, { accuracy: 90 }), []);
  const result = resolveMortarShot(input, { accuracy: 90 });
  assert.equal(result.isDirectHit, false);
  assert.deepEqual(result.changes, {});
  assert.equal(result.roundsFired, 5);
  assert.equal(result.nextShotTurn, 9);
  assert.match(result.working[0].text, /round 5 of 20/);
});

test('a direct hit explodes on 1–70 and then starts a fire on 1–35 (Q.4, L.1.2)', () => {
  const input = mortarShot();
  assert.deepEqual(keys(mortarShotRollsNeeded(input, { accuracy: 91 })), ['explodes']);
  assert.deepEqual(keys(mortarShotRollsNeeded(input, { accuracy: 91, explodes: 70 })), ['fire']);
  assert.deepEqual(mortarShotRollsNeeded(input, { accuracy: 91, explodes: 71 }), []);

  const result = resolveMortarShot(input, { accuracy: 91, explodes: 70, fire: 35 });
  assert.equal(result.isDirectHit, true);
  assert.equal(lastPacket(result).hull, 300);
  assert.deepEqual(lastPacket(result).sail, [{ shot: null, damage: 150 }]);
  assert.equal(lastPacket(result).side, null);
  assert.deepEqual(result.changes.phoebe.fires, [{ id: 1, age: 1 }]);

  const noFire = resolveMortarShot(input, { accuracy: 91, explodes: 70, fire: 36 });
  assert.equal(noFire.changes.phoebe.fires, undefined);
});

test('mortar damage by calibre, exploding and not (Q.3)', () => {
  const damage = (calibre, explodes) => (
    resolveMortarHit({ ship: phoebe, state: stateOf(), rules: CORE, calibre }, { explodes, fire: 100 }).damage);
  const table = {
    '13"': [[300, 150], [33, 16]], '10"': [[180, 90], [16, 8]], '8"': [[108, 54], [9, 4]],
    '5.8"': [[60, 30], [5, 2]], '4.6"': [[30, 15], [3, 1]],
  };
  assert.deepEqual(MORTAR_CALIBRES, Object.keys(table));
  for (const [calibre, [exploding, unexploded]] of Object.entries(table)) {
    assert.deepEqual(damage(calibre, 70), { hull: exploding[0], sail: exploding[1] }, calibre);
    assert.deepEqual(damage(calibre, 71), { hull: unexploded[0], sail: unexploded[1] }, calibre);
  }
});

test('a scattered shell hits the ship whose base it lands on: no fire roll unless it explodes (Q12)', () => {
  const input = { ship: phoebe, state: stateOf({ isUnderFullSail: true }), rules: CORE, calibre: '8"' };
  assert.deepEqual(keys(mortarHitRollsNeeded(input, {})), ['explodes']);
  assert.deepEqual(mortarHitRollsNeeded(input, { explodes: 71 }), []);
  assert.throws(() => resolveMortarHit(input, { explodes: 70 }), /Rolls missing: fire/);
  const dud = resolveMortarHit(input, { explodes: 71 });
  assert.equal(dud.exploded, false);
  assert.equal(dud.fireCount, 0);
  assert.deepEqual(dud.damage, { hull: 9, sail: 8 });
});
