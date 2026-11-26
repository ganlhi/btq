import assert from 'node:assert/strict';
import test from 'node:test';
import { initialBoardingState } from '../js/rules/boarding-state.js';
import { initialFireState } from '../js/rules/fire.js';
import {
  explosionRollBlockedReason, explosionRollsNeeded, fireshipAbandonBlockedReason, fireshipContactBlockedReason,
  fireshipContactRollsNeeded, fireshipDesignationBlockedReason, fireshipWindShiftBlockedReason, initialFireshipState,
  resolveExplosionRoll, resolveFireshipAbandon, resolveFireshipContact, resolveFireshipDesignation,
  resolveFireshipWindShift, resolveShipBurning, selfDestructionAtEndOfTurn, shipBurningBlockedReason,
} from '../js/rules/fireships.js';

const CORE = new Set(['L.3']);
const NORTH = 0;
const EAST = 8;

const shipOf = (fields) => ({
  nation: 'gb', service: 'Royal Navy, Bombay Marine', className: '5th rate', tonnage: 951, crew: 300,
  quality: 'experienced', sails: 10, side: 0, guns: [{ count: 26, pounds: 12, carronade: false, position: 'broadside' }],
  ...fields,
});
const brulot = shipOf({ id: 'brulot', name: 'Brulot', side: 1 });
const victory = shipOf({ id: 'victory', name: 'Victory', className: '1st rate' });

const stateWith = (fields = {}) => ({
  hullDamage: 0, crewDamage: 0, crewCasualties: 0, surrenderPoints: 10, status: 'Active', heading: NORTH,
  rudderLost: false, wheelLost: false, wreckage: [],
  ...initialFireState(), ...initialBoardingState(), ...initialFireshipState(),
  ...fields,
});
const turn = (number) => ({ turn: number, phase: 1 });
const abandonedIn = (number, fields = {}) => stateWith({
  isFireship: true, shipAbandoned: true,
  selfDestruction: { abandonedOnTurn: number, explosionRollsFromTurn: number + 4, lastRollTurn: 0 },
  ...fields,
});

test('a fireship is prepared before the game begins (L.3.1)', () => {
  const input = { ship: brulot, state: stateWith(), time: turn(1) };
  assert.deepEqual(resolveFireshipDesignation(input).changes, { brulot: { isFireship: true } });
  assert.match(fireshipDesignationBlockedReason({ ...input, time: turn(2) }), /before the game/);
  assert.match(fireshipDesignationBlockedReason({ ...input, state: stateWith({ isFireship: true }) }), /already/);
});

test('the crew abandons the fireship within 50 cm of her target (L.3.1)', () => {
  const input = { ship: brulot, state: stateWith({ isFireship: true }), time: turn(3), distanceCm: 50 };
  assert.match(fireshipAbandonBlockedReason({ ...input, distanceCm: 51 }), /within 50 cm/);
  assert.match(fireshipAbandonBlockedReason({ ...input, state: stateWith() }), /not a fireship/);

  const result = resolveFireshipAbandon(input);
  assert.deepEqual(result.changes.brulot, {
    shipAbandoned: true,
    selfDestruction: { abandonedOnTurn: 3, explosionRollsFromTurn: 7, lastRollTurn: 0 },
  });
  assert.match(fireshipAbandonBlockedReason({ ...input, state: abandonedIn(3) }), /already abandoned/);
});

test('a wind shift makes the abandoned fireship bear away by half her turning points (L.3.1)', () => {
  // A 5th rate has 8 turning points. Heading North, wind from the East: 8 points off, she turns 4 to port.
  const beam = resolveFireshipWindShift({ ship: brulot, state: abandonedIn(3), wind: { strength: 'Gentle breeze', from: EAST } });
  assert.deepEqual(beam.changes, { brulot: { heading: 28 } });

  // Wind 14 points off the bow: 2 points take her dead before it, and no further.
  const quarter = resolveFireshipWindShift({ ship: brulot, state: abandonedIn(3), wind: { strength: 'Gentle breeze', from: 14 } });
  assert.equal(quarter.heading, 30);

  const astern = resolveFireshipWindShift({ ship: brulot, state: abandonedIn(3), wind: { strength: 'Gentle breeze', from: 16 } });
  assert.deepEqual(astern.changes, {});

  const helmDamaged = abandonedIn(3, { rudderLost: true });
  assert.equal(resolveFireshipWindShift({ ship: brulot, state: helmDamaged, wind: { strength: 'Gale', from: EAST } }).heading, 30);
});

test('a shift that heads the fireship into the wind stops her: she drifts to leeward (L.3.1)', () => {
  const input = { ship: brulot, state: abandonedIn(3), wind: { strength: 'Gentle breeze', from: 5 } };
  const result = resolveFireshipWindShift(input);
  assert.deepEqual(result.changes, { brulot: { driftsToLeeward: true } });
  assert.match(fireshipWindShiftBlockedReason({ ...input, state: abandonedIn(3, { driftsToLeeward: true }) }), /already drifts/);
  assert.match(fireshipWindShiftBlockedReason({ ...input, state: stateWith({ isFireship: true }) }), /not an abandoned/);
});

test('a fireship touching her target grapples her without a roll and starts d6 fires (L.3.2)', () => {
  const input = {
    fireship: { ship: brulot, state: abandonedIn(3) }, target: { ship: victory, state: stateWith() },
    time: turn(4), rules: CORE,
  };
  assert.deepEqual(fireshipContactRollsNeeded(input, {}), [{ key: 'fires', label: 'Victory: fires started', die: 6 }]);
  assert.throws(() => resolveFireshipContact(input, {}), /Rolls missing/);

  const result = resolveFireshipContact(input, { fires: 4 });
  assert.equal(result.fireCount, 4);
  assert.deepEqual(result.changes.brulot.grappledTo, [{ shipId: 'victory', sinceTurn: 4, lastVolleyTurn: 0 }]);
  assert.deepEqual(result.changes.victory.grappledTo, [{ shipId: 'brulot', sinceTurn: 4, lastVolleyTurn: 0 }]);
  assert.equal(result.changes.victory.fires.length, 4);
  // 2 Surrender Points for being grappled (H.1.8), 1 for catching fire.
  assert.equal(result.changes.victory.surrenderPoints, 7);
  assert.equal(result.working[0].rule, 'L.3.2');
});

test('the fireship grapple ignores the size penalty and sets no crew pools (Z.2.3, Z.7)', () => {
  const input = {
    fireship: { ship: shipOf({ id: 'brulot', name: 'Brulot', className: 'Cutter', side: 1 }), state: abandonedIn(3) },
    target: { ship: victory, state: stateWith() },
    time: turn(4), rules: new Set(['L.3', 'Z.2.3', 'Z.7']),
  };
  assert.equal(fireshipContactBlockedReason(input), null);
  const result = resolveFireshipContact(input, { fires: 1 });
  assert.equal(result.changes.victory.grappledTo.length, 1);
  assert.equal(result.changes.victory.boardingPools, undefined);
});

test('contact needs an abandoned fireship that is not already grappled to the target', () => {
  const target = { ship: victory, state: stateWith() };
  const crewed = { fireship: { ship: brulot, state: stateWith({ isFireship: true }) }, target, time: turn(4), rules: CORE };
  assert.match(fireshipContactBlockedReason(crewed), /not abandoned her yet/);
  const plain = { ...crewed, fireship: { ship: brulot, state: stateWith() } };
  assert.match(fireshipContactBlockedReason(plain), /not a fireship/);
  const grappled = abandonedIn(3, { grappledTo: [{ shipId: 'victory', sinceTurn: 4, lastVolleyTurn: 0 }] });
  assert.match(fireshipContactBlockedReason({ ...crewed, fireship: { ship: brulot, state: grappled } }), /already grappled/);
});

test('the owner rolls from the 4th turn after the crew left: the fireship explodes on 1–60 (L.3.2)', () => {
  const input = (number, state = abandonedIn(3)) => ({ ship: brulot, state, time: turn(number) });
  assert.match(explosionRollBlockedReason(input(6)), /first explosion roll is in turn 7/);
  assert.deepEqual(explosionRollsNeeded(input(6), {}), []);
  assert.deepEqual(explosionRollsNeeded(input(7), {}), [{ key: 'explosion', label: 'Brulot explodes on 1–60', die: 100 }]);

  const holds = resolveExplosionRoll(input(7), { explosion: 61 });
  assert.equal(holds.exploded, false);
  assert.equal(holds.changes.brulot.selfDestruction.lastRollTurn, 7);
  const rolled = { ...abandonedIn(3), ...holds.changes.brulot };
  assert.match(explosionRollBlockedReason(input(7, rolled)), /has been made/);
  assert.equal(explosionRollBlockedReason(input(8, rolled)), null);

  const blast = resolveExplosionRoll(input(8, rolled), { explosion: 60 });
  assert.equal(blast.exploded, true);
  assert.deepEqual(blast.changes.brulot, { fires: [], surrenderPoints: 0, status: 'Sunk', selfDestruction: null });
  assert.equal(blast.working.at(-1).rule, 'L.3.3');
  assert.match(explosionRollBlockedReason(input(8, stateWith())), /not set to explode/);
});

test('burning your own ship: boats 2 turns, the wounded, the fire party 2 turns, then 4 turns of waiting (L.1.1)', () => {
  const unhurt = resolveShipBurning({ ship: victory, state: stateWith(), time: turn(4), rules: CORE });
  assert.equal(unhurt.abandonedOnTurn, 7);
  assert.equal(unhurt.explosionRollsFromTurn, 11);
  assert.deepEqual(unhurt.changes.victory, {
    selfDestruction: { abandonedOnTurn: 7, explosionRollsFromTurn: 11, lastRollTurn: 0 },
  });

  // 95 men lost of 300 are 31%: two complete 15% steps, two more turns.
  const hurt = resolveShipBurning({ ship: victory, state: stateWith({ crewLost: 95 }), time: turn(4), rules: CORE });
  assert.equal(hurt.abandonedOnTurn, 9);
  assert.equal(hurt.explosionRollsFromTurn, 13);
  const exactly = resolveShipBurning({ ship: victory, state: stateWith({ crewLost: 45 }), time: turn(4), rules: CORE });
  assert.equal(exactly.abandonedOnTurn, 8);
});

test('the fire party leaves at the end of its last turn; a ship is burnt only once', () => {
  const burning = stateWith({ selfDestruction: { abandonedOnTurn: 7, explosionRollsFromTurn: 11, lastRollTurn: 0 } });
  assert.deepEqual(selfDestructionAtEndOfTurn(burning, 6), { fields: {}, working: [] });
  assert.deepEqual(selfDestructionAtEndOfTurn(burning, 7).fields, { shipAbandoned: true });
  assert.deepEqual(selfDestructionAtEndOfTurn(stateWith(), 7), { fields: {}, working: [] });
  assert.deepEqual(selfDestructionAtEndOfTurn(abandonedIn(7), 7), { fields: {}, working: [] });

  assert.match(shipBurningBlockedReason({ ship: victory, state: burning }), /already being burnt/);
  assert.match(shipBurningBlockedReason({ ship: brulot, state: stateWith({ isFireship: true }) }), /is a fireship/);
  assert.match(shipBurningBlockedReason({ ship: victory, state: stateWith({ shipAbandoned: true }) }), /abandoned/);
});
