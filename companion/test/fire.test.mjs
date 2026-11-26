import assert from 'node:assert/strict';
import test from 'node:test';
import { WINDS } from '../../shared/tables.js';
import {
  blastRollsNeeded, enhancedFireRollsNeeded, fireCrew, fireFightingRollsNeeded, initialFireState, resolveBlast,
  resolveEnhancedFire, resolveFireFighting, resolveFirePartyAssignment, resolveFireStart, resolveMagazineFlooding,
  withNewFire,
} from '../js/rules/fire.js';

const STANDARD = new Set();
const ENHANCED = new Set(['Z.11']);

const gloire = {
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Republican Navy 1792–1801', className: '5th rate',
  tonnage: 951, crew: 300, quality: 'experienced', sails: 10, side: 0,
  guns: [{ count: 26, pounds: 12, carronade: false, position: 'broadside' }],
};
const inexperienced = { ...gloire, quality: 'inexperienced' };

const stateWith = (fields) => ({ hullDamage: 0, surrenderPoints: 10, status: 'Active', ...initialFireState(), ...fields });
const burning = (...ages) => stateWith({
  fires: ages.map((age, index) => ({ id: index + 1, age })), firesStarted: ages.length, surrenderPoints: 9,
});
const keys = (needed) => needed.map(({ key }) => key);
const gentle = { strength: 'Gentle breeze', from: 0 };
const NO_SPREAD = 100;

test('a first fire costs 1 Surrender Point, further fires nothing (H.1.8, DISC-15)', () => {
  const first = withNewFire(stateWith({}), STANDARD);
  assert.deepEqual(first, { fires: [{ id: 1, age: 1 }], firesStarted: 1, surrenderPoints: 9 });
  const second = withNewFire(stateWith(first), STANDARD);
  assert.deepEqual(second, { fires: [{ id: 1, age: 1 }, { id: 2, age: 1 }], firesStarted: 2, surrenderPoints: 9 });
});

test('catching fire again after all fires were out costs 1 SP again; fire numbers are not reused', () => {
  const state = stateWith({ fires: [], firesStarted: 2, surrenderPoints: 9 });
  const result = resolveFireStart({ ship: gloire, state, rules: STANDARD });
  assert.deepEqual(result.changes.gloire, { fires: [{ id: 3, age: 1 }], firesStarted: 3, surrenderPoints: 8 });
  assert.equal(result.working[0].rule, 'H.1.8');
  assert.deepEqual(state.fires, []);
});

test('under Z.11 every new fire is a Minor fire and costs 1 SP (Z.11.1)', () => {
  const result = resolveFireStart({ ship: gloire, state: burning(2), rules: ENHANCED, count: 2 });
  assert.equal(result.changes.gloire.surrenderPoints, 7);
  assert.deepEqual(result.fireIds, [2, 3]);
  assert.equal(result.working[0].rule, 'Z.11.1');
});

test('fire duties take 10%, 15% and 20% of the crew', () => {
  assert.deepEqual(fireCrew(gloire), { perFire: 30, fireParty: 45, magazineFlooding: 60 });
});

test('standard game: one extinguish roll per fought fire (L.2.2)', () => {
  const input = { ship: gloire, state: burning(1, 2), unfoughtFireIds: [2] };
  assert.deepEqual(fireFightingRollsNeeded(input, {}), [{ key: 'extinguish:1', label: 'Fire 1: extinguish', die: 100 }]);
  assert.deepEqual(fireFightingRollsNeeded(input, { 'extinguish:1': 50 }), []);
  assert.throws(() => resolveFireFighting(input, {}), /Rolls missing/);
});

test('standard game: experienced crews put a fire out on 1–50, inexperienced on 1–40 (L.2.2)', () => {
  const rolls = { 'extinguish:1': 50, 'extinguish:2': 51 };
  const experienced = resolveFireFighting({ ship: gloire, state: burning(1, 1) }, rolls);
  assert.deepEqual(experienced.changes.gloire, { fires: [{ id: 2, age: 2 }] });
  assert.deepEqual(experienced.extinguishedFireIds, [1]);

  const lowRolls = { 'extinguish:1': 40, 'extinguish:2': 41 };
  assert.deepEqual(resolveFireFighting({ ship: inexperienced, state: burning(1, 1) }, lowRolls).extinguishedFireIds, [1]);
  assert.deepEqual(resolveFireFighting({ ship: inexperienced, state: burning(1, 1) }, rolls).extinguishedFireIds, []);
});

test('standard game: Crack counts as experienced, Untrained as inexperienced (Z.1.1)', () => {
  const rolls = { 'extinguish:1': 45 };
  const out = (quality) => resolveFireFighting({ ship: { ...gloire, quality }, state: burning(1) }, rolls)
    .extinguishedFireIds.length === 1;
  assert.equal(out('crack'), true);
  assert.equal(out('untrained'), false);
});

test('standard game: the crew abandons ship when a fire begins its turn 7 (L.2.3)', () => {
  const sixth = resolveFireFighting({ ship: gloire, state: burning(5) }, { 'extinguish:1': 99 });
  assert.equal(sixth.mustAbandonShip, false);
  assert.deepEqual(sixth.changes.gloire, { fires: [{ id: 1, age: 6 }] });

  const seventh = resolveFireFighting({ ship: gloire, state: burning(6) }, { 'extinguish:1': 99 });
  assert.equal(seventh.mustAbandonShip, true);
  assert.deepEqual(seventh.changes.gloire, { fires: [{ id: 1, age: 7 }], shipAbandoned: true });
  assert.equal(seventh.working.at(-1).rule, 'L.2.3');
});

test('standard game: an abandoned ship rolls no more', () => {
  const state = { ...burning(7), shipAbandoned: true };
  assert.deepEqual(fireFightingRollsNeeded({ ship: gloire, state }, {}), []);
  assert.deepEqual(resolveFireFighting({ ship: gloire, state }, {}).changes.gloire, { fires: [{ id: 1, age: 8 }] });
});

test('explosion: fires = (d10 + 2 per 25 mm under 15 cm) ÷ 2, rounded down (L.3.3)', () => {
  const fires = (distanceMm, blast) => resolveBlast(
    { ship: gloire, state: stateWith({}), rules: STANDARD, distanceMm }, { blast }).fireCount;
  assert.equal(fires(150, 1), 0);
  assert.equal(fires(150, 7), 3);
  assert.equal(fires(126, 7), 3);
  assert.equal(fires(125, 7), 4);
  assert.equal(fires(0, 10), 11);
});

test('explosion: the fires start on the nearby ship, none beyond 15 cm (L.3.3)', () => {
  const input = { ship: gloire, state: stateWith({}), rules: STANDARD, distanceMm: 100 };
  assert.deepEqual(keys(blastRollsNeeded(input, {})), ['blast']);
  assert.equal(blastRollsNeeded(input, {})[0].die, 10);
  const result = resolveBlast(input, { blast: 2 });
  assert.equal(result.changes.gloire.fires.length, 3);
  assert.equal(result.changes.gloire.surrenderPoints, 9);

  const far = { ...input, distanceMm: 151 };
  assert.deepEqual(blastRollsNeeded(far, {}), []);
  assert.deepEqual(resolveBlast(far, {}).changes, {});
});

test('Z.11 rolls: spread and magazine first, then extinguishing for old and new fires', () => {
  const input = { ship: gloire, state: burning(4, 1), wind: gentle };
  assert.deepEqual(keys(enhancedFireRollsNeeded(input, {})), ['spread:1', 'spread:2', 'magazine']);
  const opening = { 'spread:1': 35, 'spread:2': 36, magazine: 6 };
  assert.deepEqual(keys(enhancedFireRollsNeeded(input, opening)), ['extinguish:1', 'extinguish:2', 'extinguish:3']);
  assert.deepEqual(enhancedFireRollsNeeded(input, { ...opening, magazine: 5 }), []);
});

test('Z.11 rolls: no spread roll in a calm, no magazine roll under age 4 or once flooded', () => {
  const calm = { strength: 'Calm', from: 0 };
  assert.deepEqual(keys(enhancedFireRollsNeeded({ ship: gloire, state: burning(3), wind: calm }, {})), ['extinguish:1']);
  const flooded = { ...burning(8), magazineFlooded: true };
  assert.deepEqual(keys(enhancedFireRollsNeeded({ ship: gloire, state: flooded, wind: calm }, {})), ['extinguish:1']);
});

test('Z.11 spread thresholds follow the wind table (Z.11.2)', () => {
  const limits = [15, 25, 35, 45, 60, 60];
  WINDS.forEach((strength, index) => {
    const spreadCount = (roll) => resolveEnhancedFire(
      { ship: gloire, state: burning(1), wind: { strength, from: 0 }, unfoughtFireIds: [1, 2] },
      { 'spread:1': roll }).changes.gloire.fires.length - 1;
    assert.equal(spreadCount(limits[index]), 1, strength);
    assert.equal(spreadCount(limits[index] + 1), 0, strength);
  });
});

test('Z.11: a spread adds a numbered fire at age 1 and costs 1 SP (Z.11.2, Z.11.1)', () => {
  const result = resolveEnhancedFire(
    { ship: gloire, state: burning(2), wind: gentle, unfoughtFireIds: [1, 2] }, { 'spread:1': 10 });
  assert.deepEqual(result.changes.gloire, {
    fires: [{ id: 1, age: 3 }, { id: 2, age: 2 }], firesStarted: 2, surrenderPoints: 8,
  });
  assert.equal(result.needsDamageCheck, false);
});

test('Z.11 intensity: major 5% of HVN and −1 SP, conflagration 10% and −2 SP, per fire (Z.11.1)', () => {
  const state = { ...burning(2, 3, 5, 6), magazineFlooded: true, hullDamage: 100 };
  const rolls = { 'spread:1': NO_SPREAD, 'spread:2': NO_SPREAD, 'spread:3': NO_SPREAD, 'spread:4': NO_SPREAD };
  const result = resolveEnhancedFire(
    { ship: gloire, state, wind: gentle, unfoughtFireIds: [1, 2, 3, 4] }, rolls);
  assert.equal(result.changes.gloire.hullDamage, 100 + 95 + 95 + 190);
  assert.equal(result.changes.gloire.surrenderPoints, 9 - 1 - 1 - 2);
  assert.equal(result.needsDamageCheck, true);
  assert.deepEqual(result.working.find(({ text }) => text.startsWith('fire 3, age 5')), {
    text: 'fire 3, age 5: major, 5% of HVN 1902 = 95 hull damage, −1 SP', rule: 'Z.11.1',
  });
});

test('Z.11: Surrender Points never go below zero', () => {
  const state = { ...burning(6), surrenderPoints: 1, magazineFlooded: true };
  const result = resolveEnhancedFire(
    { ship: gloire, state, wind: gentle, unfoughtFireIds: [1] }, { 'spread:1': NO_SPREAD });
  assert.equal(result.changes.gloire.surrenderPoints, 0);
});

test('Z.11 magazine: chance by the age of the oldest fire (Z.11.3)', () => {
  const chances = [[3, null], [4, 5], [5, 10], [6, 20], [7, 35], [8, 50], [12, 50]];
  for (const [age, chance] of chances) {
    const input = { ship: gloire, state: burning(1, age), wind: { strength: 'Calm', from: 0 } };
    const needsRoll = keys(enhancedFireRollsNeeded(input, {})).includes('magazine');
    assert.equal(needsRoll, chance !== null, `age ${age}`);
    if (chance === null) continue;
    assert.equal(resolveEnhancedFire(input, { magazine: chance }).exploded, true, `age ${age}`);
    const safe = { magazine: chance + 1, 'extinguish:1': 100, 'extinguish:2': 100 };
    assert.equal(resolveEnhancedFire(input, safe).exploded, false, `age ${age}`);
  }
});

test('Z.11 magazine explosion: ship destroyed, SP 0, fires cleared, blast announced (Z.11.3, L.3.3)', () => {
  const result = resolveEnhancedFire(
    { ship: gloire, state: burning(4), wind: gentle }, { 'spread:1': NO_SPREAD, magazine: 5 });
  assert.equal(result.exploded, true);
  assert.equal(result.needsDamageCheck, false);
  assert.deepEqual(result.changes.gloire.fires, []);
  assert.equal(result.changes.gloire.surrenderPoints, 0);
  assert.equal(result.changes.gloire.status, 'Sunk');
  assert.deepEqual(result.working.slice(-2).map(({ rule }) => rule), ['Z.11.3', 'L.3.3']);
});

test('Z.11 extinguishing: 1–30, +10 with a fire party, +5 for Crack and Experienced (Z.11.5)', () => {
  const calm = { strength: 'Calm', from: 0 };
  const ageAfter = (ship, fireParty, roll) => resolveEnhancedFire(
    { ship, state: { ...burning(2), fireParty }, wind: calm }, { 'extinguish:1': roll }).changes.gloire.fires[0].age;
  assert.equal(ageAfter(inexperienced, false, 30), 1);
  assert.equal(ageAfter(inexperienced, false, 31), 3);
  assert.equal(ageAfter(inexperienced, true, 40), 1);
  assert.equal(ageAfter(inexperienced, true, 41), 3);
  assert.equal(ageAfter(gloire, false, 35), 1);
  assert.equal(ageAfter(gloire, true, 45), 1);
  assert.equal(ageAfter(gloire, true, 46), 3);
});

test('Z.11 extinguishing: age 0 or a natural 1 puts the fire out; an unfought fire ages (Z.11.5)', () => {
  const calm = { strength: 'Calm', from: 0 };
  const state = { ...burning(1, 3, 2), magazineFlooded: true };
  const result = resolveEnhancedFire(
    { ship: gloire, state, wind: calm, unfoughtFireIds: [3] }, { 'extinguish:1': 20, 'extinguish:2': 1 });
  assert.deepEqual(result.changes.gloire.fires, [{ id: 3, age: 3 }]);
  assert.deepEqual(state.fires.map(({ age }) => age), [1, 3, 2]);
});

test('Z.11: fire party and magazine flooding are permanent switches (Z.11.4, Z.11.5)', () => {
  const party = resolveFirePartyAssignment({ ship: gloire, state: burning(1) });
  assert.deepEqual(party.changes, { gloire: { fireParty: true } });
  assert.match(party.working[0].text, /^45 men/);
  const flooding = resolveMagazineFlooding({ ship: gloire, state: burning(5) });
  assert.deepEqual(flooding.changes, { gloire: { magazineFlooded: true } });
  assert.match(flooding.working[0].text, /^60 men/);
});
