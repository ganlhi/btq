import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collisionRollsNeeded, fouledSpeed, initialCollisionState, releaseRollsNeeded, resolveCollision,
  resolveManualRelease, resolveRam, resolveRelease, resolveSpacing, spacingRollsNeeded,
} from '../js/rules/collisions.js';

const frigate = (id, name, side) => ({
  id, name, nation: 'fr', service: 'Republican Navy 1792–1801', className: '5th rate',
  tonnage: 951, crew: 300, quality: 'experienced', sails: 10, side,
  guns: [{ count: 26, pounds: 12, carronade: false, position: 'broadside' }],
});
const gloire = frigate('gloire', 'Gloire', 0);
const sirene = { ...frigate('sirene', 'Sirène', 0), tonnage: 1000 };
const phoebe = frigate('phoebe', 'Phoebe', 1);

const freshState = () => ({ hullDamage: 10, sailsLost: [], ...initialCollisionState() });
const freshStates = () => ({ gloire: freshState(), sirene: freshState(), phoebe: freshState() });
const turn = (number) => ({ turn: number, phase: 3 });
const friends = { ships: [gloire, sirene], states: freshStates(), speeds: { gloire: 80, sirene: 41 }, time: turn(4) };
const enemies = { ...friends, ships: [gloire, phoebe], speeds: { gloire: 80, phoebe: 40 } };

const fouledStates = (input, rolls) => {
  const { changes } = resolveCollision(input, rolls);
  return Object.fromEntries(Object.entries(input.states).map(([id, state]) => [id, { ...state, ...changes[id] }]));
};
const friendsFouled = () => fouledStates(friends, { 'collision:gloire': 26, 'collision:sirene': 26 });

test('friendly ships each roll d100 on colliding; belligerents do not (K.1.1, K.2.1)', () => {
  assert.deepEqual(collisionRollsNeeded(friends, {}), [
    { key: 'collision:gloire', label: 'Gloire: collision', die: 100 },
    { key: 'collision:sirene', label: 'Sirène: collision', die: 100 },
  ]);
  assert.deepEqual(collisionRollsNeeded(friends, { 'collision:gloire': 3 }).map(({ key }) => key), ['collision:sirene']);
  assert.deepEqual(collisionRollsNeeded(enemies, {}), []);
});

test('friendly collision 1–25: 5% of the ship\'s own HVN, nothing else (K.1.1)', () => {
  const result = resolveCollision(friends, { 'collision:gloire': 25, 'collision:sirene': 1 });
  assert.deepEqual(result.changes, { gloire: { hullDamage: 10 + 95 }, sirene: { hullDamage: 10 + 100 } });
  assert.equal(result.fouled, false);
  assert.equal(result.needsDamageCheck, true);
  assert.deepEqual(result.damagedShipIds, ['gloire', 'sirene']);
});

test('friendly collision 26–100: the ships are fouled, recorded on both (K.1.1, K.3.1)', () => {
  const result = resolveCollision(friends, { 'collision:gloire': 26, 'collision:sirene': 100 });
  assert.deepEqual(result.changes, {
    gloire: { fouledWith: [{ shipId: 'sirene', sinceTurn: 4, speed: 61 }] },
    sirene: { fouledWith: [{ shipId: 'gloire', sinceTurn: 4, speed: 61 }] },
  });
  assert.equal(result.fouled, true);
  assert.equal(result.needsDamageCheck, false);
  assert.deepEqual(friends.states.gloire.fouledWith, []);
});

test('friendly collision, mixed rolls: one ship damaged and the pair fouled', () => {
  const result = resolveCollision(friends, { 'collision:gloire': 10, 'collision:sirene': 60 });
  assert.equal(result.changes.gloire.hullDamage, 105);
  assert.equal(result.changes.gloire.fouledWith.length, 1);
  assert.equal(result.changes.sirene.hullDamage, undefined);
  assert.deepEqual(result.damagedShipIds, ['gloire']);
});

test('belligerents run afoul without a roll (K.2.1)', () => {
  const result = resolveCollision(enemies, {});
  assert.equal(result.fouled, true);
  assert.deepEqual(result.changes.phoebe, { fouledWith: [{ shipId: 'gloire', sinceTurn: 4, speed: 60 }] });
  assert.equal(result.working[0].rule, 'K.2.1');
});

test('release: a roll at the end of the 1st turn of contact, free on 26–100 (K.1.2)', () => {
  const input = { ships: [gloire, sirene], states: friendsFouled(), time: turn(4) };
  assert.deepEqual(releaseRollsNeeded(input, {}).map(({ key, die }) => [key, die]), [['release', 100]]);

  const held = resolveRelease(input, { release: 25 });
  assert.equal(held.released, false);
  assert.deepEqual(held.changes, {});

  const freed = resolveRelease(input, { release: 26 });
  assert.equal(freed.released, true);
  assert.deepEqual(freed.changes, { gloire: { fouledWith: [] }, sirene: { fouledWith: [] } });
});

test('release: automatic at the end of the 2nd turn of contact (K.1.2)', () => {
  const input = { ships: [gloire, sirene], states: friendsFouled(), time: turn(5) };
  assert.deepEqual(releaseRollsNeeded(input, {}), []);
  assert.equal(resolveRelease(input, {}).released, true);
});

test('belligerents stay fouled until released by hand after a boarding action (K.2.1)', () => {
  const input = { ships: [gloire, phoebe], states: fouledStates(enemies, {}), time: turn(9) };
  assert.deepEqual(releaseRollsNeeded(input, {}), []);
  assert.equal(resolveRelease(input, {}).released, false);
  assert.deepEqual(resolveManualRelease(input).changes, { gloire: { fouledWith: [] }, phoebe: { fouledWith: [] } });
});

test('fouled speed: the average, halved each turn, down to the drifting speed (K.3.1)', () => {
  const state = fouledStates(enemies, {}).gloire;
  const DRIFT = 10;
  assert.equal(fouledSpeed(state, turn(4), DRIFT), 60);
  assert.equal(fouledSpeed(state, turn(5), DRIFT), 30);
  assert.equal(fouledSpeed(state, turn(6), DRIFT), 15);
  assert.equal(fouledSpeed(state, turn(7), DRIFT), 10);
  assert.equal(fouledSpeed(state, turn(12), DRIFT), 10);
  assert.equal(fouledSpeed(freshState(), turn(4), DRIFT), null);
});

test('ramming: 3% of the rammer\'s HVN, 8% of the target\'s, both fouled (K.4, Q23)', () => {
  const input = {
    rammer: gloire, target: { ...phoebe, tonnage: 1000 }, states: freshStates(),
    speeds: { gloire: 80, phoebe: 40 }, time: turn(2), rules: new Set(['K.4']),
  };
  const result = resolveRam(input);
  assert.equal(result.changes.gloire.hullDamage, 10 + 57);
  assert.equal(result.changes.phoebe.hullDamage, 10 + 160);
  assert.deepEqual(result.changes.gloire.fouledWith, [{ shipId: 'phoebe', sinceTurn: 2, speed: 60 }]);
  assert.deepEqual(result.damagedShipIds, ['gloire', 'phoebe']);
  assert.deepEqual(result.working.map(({ rule }) => rule), ['K.4.2', 'K.4.3', 'K.4.4', 'K.3.1']);
  assert.throws(() => resolveRam({ ...input, rules: new Set() }), /K\.4/);
});

test('spacing challenge: a roll only under 10 cm (P.3)', () => {
  const input = { follower: gloire, leader: sirene, states: freshStates(), distanceMm: 100 };
  assert.deepEqual(spacingRollsNeeded(input, {}), []);
  assert.deepEqual(resolveSpacing(input, {}).changes, {});
  assert.deepEqual(spacingRollsNeeded({ ...input, distanceMm: 99 }, {}).map(({ key }) => key), ['spacing']);
});

test('spacing challenge 1–35: the follower loses her jib, the leader takes ½ SVN (P.3)', () => {
  const input = { follower: gloire, leader: sirene, states: freshStates(), distanceMm: 60 };
  const result = resolveSpacing(input, { spacing: 35 });
  // Sirène: HVN 2000, SVN = 2000 ÷ 13 → 154, half = 77.
  assert.deepEqual(result.changes, { gloire: { sailsLost: [0] }, sirene: { hullDamage: 10 + 77 } });
  assert.equal(result.bowspritLost, true);
  assert.deepEqual(result.damagedShipIds, ['sirene']);
  assert.match(result.working[0].text, /Jib/);

  const safe = resolveSpacing(input, { spacing: 36 });
  assert.deepEqual(safe.changes, {});
  assert.equal(safe.needsDamageCheck, false);
});
