import assert from 'node:assert/strict';
import test from 'node:test';
import { AUXILIARY_ACTIONS } from '../js/ui/actions/auxiliary-actions.js';
import {
  MODES, auxiliaryAtEndOfTurn, auxiliaryCrew, auxiliaryMovement, auxiliaryOrderProblems, initialAuxiliaryState,
  sailingProblem,
} from '../js/rules/auxiliary-movement.js';
import {
  BOAT_TOW, KEDGE, boatTowProblem, boatsBusyProblem, capstanCrew, kedgingProblem, resolveHaulageEnd,
  resolveHaulageRigging,
} from '../js/rules/boat-haulage.js';
import {
  ABOARD, BOAT, IN_THE_WATER, boatLaunchProblem, boatRecoveryProblem, boatsCarried, listedBoats, resolveBoatLaunch,
  resolveBoatLoss, resolveBoatRecovery, withBoatsLostToMasts,
} from '../js/rules/boats.js';
import { initialGunneryState } from '../js/rules/gunnery-state.js';
import { initialMovementState, movementOrder } from '../js/rules/movement.js';
import { NO_OARS, oaredTypes, oaredVessel } from '../js/rules/oared-vessels-table.js';
import { resolveOarsOut, resolveOarsStowed, resolveRowersChange, rowingSpeed } from '../js/rules/oars.js';
import {
  LINE_PASSED, resolveTowCastOff, resolveTowRigging, towRiggingProblem, towSpeed, towWindProblem,
} from '../js/rules/towing.js';

const APPLIED = new Set(['N']);
const NOT_APPLIED = new Set();
const SOUTH = 16;
const calm = { strength: 'Calm', from: 0 };
const moderateFromNorth = { strength: 'Moderate breeze', from: 0 };

const royalNavy = { nation: 'gb', service: 'Royal Navy, Bombay Marine', quality: 'experienced', heading: SOUTH };
const guns = (count) => [{ count, pounds: 6, carronade: false, position: 'broadside' }];
// The ships of the O.1.4 example: HMS Lightning (HVN 862) tows HMS Ceylon (HVN 1276).
const lightning = {
  ...royalNavy, id: 'lightning', name: 'Lightning', className: 'Sloop / corvette', tonnage: 431, crew: 120,
  sails: 10, guns: guns(16),
};
const ceylon = {
  ...royalNavy, id: 'ceylon', name: 'Ceylon', className: '5th rate', tonnage: 638, crew: 250, sails: 10,
  guns: guns(32),
};
// The cutter of the D.8.2 example: 16 oars, 171 mm.
const cutter = {
  ...royalNavy, id: 'cutter', name: 'Sprightly', className: 'Cutter', tonnage: 100, crew: 40, sails: 4, guns: guns(10),
};
const victory = { ...royalNavy, id: 'victory', name: 'Victory', className: '1st rate', tonnage: 2142, crew: 850 };

const stateOf = (ship, fields = {}) => ({
  hullDamage: 0, crewDamage: 0, sailsLost: [], rudderLost: false, wheelLost: false,
  ...initialMovementState(ship), ...initialGunneryState(), ...initialAuxiliaryState(ship), ...fields,
});
const contextOf = (ship, state, { wind = calm, rules = APPLIED, others = [], states = {} } = {}) => ({
  game: { ships: [ship, ...others] }, table: { wind, ships: { [ship.id]: state, ...states } }, ship, state, rules,
});
const atTurn = (turn) => ({ turn, phase: 5 });
const afterTurns = (state, turns) => turns.reduce(
  (current, turn) => ({ ...current, ...auxiliaryAtEndOfTurn(current, atTurn(turn)) }), state);
const applied = (state, result, shipId) => ({ ...state, ...result.changes[shipId] });

// ---- R.17 ----

test('a vessel reads her speed and oars off her nation\'s table (R.17)', () => {
  assert.deepEqual(oaredVessel(cutter), { type: 'cutter', name: 'Cutter', speed: 171, oars: 16 });
  assert.deepEqual(oaredVessel({ ...cutter, nation: 'fr', service: 'Imperial Navy 1803–15' }),
    { type: 'cutter', name: 'Cutter', speed: 171, oars: 12 });
  assert.equal(oaredVessel({ className: 'Sloop / corvette', nation: 'es' }).name, 'Corvette');
  assert.deepEqual(oaredVessel({ className: 'Galley', nation: 'ru' }), { type: 'galley', name: 'Galley', speed: 333, oars: 44 });
  assert.equal(oaredVessel({ className: 'Snow', nation: 'gb' }).speed, 90);
});

test('rated ships and types the nation does not list have no oars', () => {
  assert.equal(oaredVessel(ceylon), null);
  assert.equal(oaredVessel({ className: 'Cutter', nation: 'es' }), null);
  assert.equal(oaredVessel({ className: 'Brig', nation: 'pt' }), null);
});

test('Turkey and Venice row as France, Naples as Spain (R.17 headings)', () => {
  const ottoman = { className: 'Xebec', nation: 'islamic', service: 'Ottoman Empire 1792–1815' };
  assert.equal(oaredVessel(ottoman).speed, 180);
  assert.equal(oaredVessel({ className: 'Galley', nation: 'it', service: 'Naples 1806–15' }).speed, 279);
  assert.equal(oaredVessel({ className: 'Galley', nation: 'it', service: 'Liguria' }), null);
});

test('a ship may name her type, or say she has no oars', () => {
  assert.equal(oaredVessel({ className: 'Gunboat', nation: 'dk', oaredType: 'kaik' }).speed, 255);
  assert.equal(oaredVessel({ ...cutter, oaredType: NO_OARS }), null);
  assert.deepEqual(oaredTypes({ nation: 'nl' }), [['brig', 'Brig'], ['gunboat', 'Gunboat']]);
});

// ---- Oars (D.8) ----

test('a cutter with 20 rowers mans 10 of her 16 oars and rows 107 mm (D.8.2 example)', () => {
  const { oarsManned, speed } = rowingSpeed(cutter, stateOf(cutter, { rowers: 20 }), APPLIED);
  assert.equal(oarsManned, 10);
  assert.equal(speed, 107);
});

test('an odd rower mans nothing and rowers beyond two an oar add nothing', () => {
  assert.equal(rowingSpeed(cutter, stateOf(cutter, { rowers: 21 }), APPLIED).oarsManned, 10);
  assert.equal(rowingSpeed(cutter, stateOf(cutter, { rowers: 40 }), APPLIED).speed, 171);
});

test('crew losses leave fewer men to row', () => {
  // 40 men × 100 hull damage ÷ HVN 200 = 20 casualties: 20 men left for 32 told off.
  const state = stateOf(cutter, { rowers: 32, hullDamage: 100 });
  const { oarsManned, speed, working } = rowingSpeed(cutter, state, APPLIED);
  assert.equal(oarsManned, 10);
  assert.equal(speed, 107);
  assert.match(working[0].text, /20 men left/);
});

test('an experienced crew rows on the 3rd turn, an inexperienced one on the 5th (D.8.1)', () => {
  const ordered = resolveOarsOut({ ship: cutter, state: stateOf(cutter), time: atTurn(1) });
  assert.deepEqual(ordered.changes.cutter, { oarsChange: { toOut: true, effectiveTurn: 3 }, rowers: 32 });
  const preparing = applied(stateOf(cutter), ordered, 'cutter');
  assert.equal(afterTurns(preparing, [1]).oarsOut, false);
  assert.equal(afterTurns(preparing, [1, 2]).oarsOut, true);
  assert.equal(afterTurns(preparing, [1, 2]).oarsChange, null);

  const green = { ...cutter, quality: 'inexperienced' };
  const slow = resolveOarsOut({ ship: green, state: stateOf(green), time: atTurn(1) });
  assert.equal(slow.changes.cutter.oarsChange.effectiveTurn, 5);
});

test('under oars in a calm: 0 to the rowing speed, 15 mm less per point turned (D.8.3)', () => {
  const state = stateOf(cutter, { oarsOut: true, rowers: 32 });
  const [way] = auxiliaryMovement(contextOf(cutter, state));
  assert.equal(way.id, MODES.oars);
  assert.deepEqual([way.min, way.max, way.turningPoints, way.problem], [0, 171, 10, undefined]);
  const turns = [{ phase: 1, points: 2 }];
  assert.deepEqual(auxiliaryOrderProblems(movementOrder(141, turns), way, APPLIED), []);
  assert.deepEqual(auxiliaryOrderProblems(movementOrder(142, turns), way, APPLIED), ['Faster than the maximum of 141 mm.']);
});

test('oars are no use once the wind is back, and bar sailing until they are stowed (D.8.1, D.8.2)', () => {
  const rowing = stateOf(cutter, { oarsOut: true, rowers: 32 });
  const [way] = auxiliaryMovement(contextOf(cutter, rowing, { wind: moderateFromNorth }));
  assert.match(way.problem, /only in a calm/);
  assert.match(sailingProblem(rowing, APPLIED), /oars are out/);

  const stowing = applied(rowing, resolveOarsStowed({ ship: cutter, state: rowing, time: atTurn(4) }), 'cutter');
  assert.deepEqual(auxiliaryMovement(contextOf(cutter, stowing)), []);
  assert.match(sailingProblem(stowing, APPLIED), /stowed until turn 6/);
  assert.equal(sailingProblem(afterTurns(stowing, [4, 5]), APPLIED), null);
});

test('changing the rowers gives the new speed', () => {
  const state = stateOf(cutter, { oarsOut: true, rowers: 32 });
  const result = resolveRowersChange({ ship: cutter, state, rules: APPLIED, rowers: 20 });
  assert.deepEqual(result.changes.cutter, { rowers: 20 });
  assert.match(result.summary, /107 mm/);
});

// ---- Boats (N) ----

test('boats carried by rate and nation (N.2)', () => {
  assert.equal(listedBoats(victory), 15);
  assert.equal(listedBoats({ className: '2nd rate', nation: 'gb' }), 13);
  assert.equal(listedBoats({ className: '3rd rate', nation: 'nl' }), 8);
  assert.equal(listedBoats({ className: '4th rate', nation: 'ru' }), 7);
  assert.equal(listedBoats({ className: '6th rate', nation: 'es' }), 4);
  assert.equal(listedBoats({ className: 'Brig', nation: 'us' }), 3);
  assert.equal(listedBoats({ className: 'Brig', nation: 'nl' }), 2);
  assert.equal(listedBoats({ className: 'Large frigate / razee', nation: 'us' }), 8);
});

test('where N.2 lists nothing the ship has the boats she is given, none otherwise', () => {
  assert.equal(listedBoats(lightning), null);
  assert.equal(listedBoats({ className: '6th rate', nation: 'gb' }), null);
  assert.equal(listedBoats({ className: '5th rate', nation: 'at' }), null);
  assert.equal(boatsCarried(lightning), 0);
  assert.equal(boatsCarried({ ...lightning, boats: 2 }), 2);
  assert.equal(boatsCarried({ ...ceylon, boats: 3 }), 3);
  assert.equal(initialAuxiliaryState(ceylon).boatsLeft, 5);
});

test('launching or hoisting boats takes 2 game turns (N.1.6)', () => {
  const start = stateOf(ceylon);
  const launching = applied(start, resolveBoatLaunch({ ship: ceylon, state: start, time: atTurn(3), count: 2 }), 'ceylon');
  assert.deepEqual(launching.boatsChange, { boatsLaunched: 2, effectiveTurn: 5 });
  assert.equal(afterTurns(launching, [3]).boatsLaunched, 0);
  const launched = afterTurns(launching, [3, 4]);
  assert.deepEqual([launched.boatsLaunched, launched.boatsChange], [2, null]);

  const hoisting = applied(launched, resolveBoatRecovery({ ship: ceylon, state: launched, time: atTurn(7), count: 1 }), 'ceylon');
  assert.equal(afterTurns(hoisting, [7, 8]).boatsLaunched, 1);
});

test('boats cannot be handled twice at once, nor more than there are', () => {
  const state = stateOf(ceylon, { boatsLaunched: 2 });
  assert.match(boatLaunchProblem(state, 4), /only 3 boats aboard/);
  assert.equal(boatLaunchProblem(state, 3), null);
  assert.match(boatRecoveryProblem(state, 3), /only 2 boats in the water/);
  const busy = { ...state, boatsChange: { boatsLaunched: 3, effectiveTurn: 4 } };
  assert.match(boatLaunchProblem(busy, 1), /until turn 4/);
});

test('one boat is destroyed for every mast section lost, those aboard first (N.1.4)', () => {
  const state = stateOf(ceylon, { boatsLaunched: 2 });
  assert.deepEqual(withBoatsLostToMasts(state, 2), { boatsLeft: 3, boatsLaunched: 2 });
  assert.deepEqual(withBoatsLostToMasts(state, 4), { boatsLeft: 1, boatsLaunched: 1 });
  assert.deepEqual(withBoatsLostToMasts(state, 9), { boatsLeft: 0, boatsLaunched: 0 });
});

test('a boat destroyed in the water or aboard', () => {
  const state = stateOf(ceylon, { boatsLaunched: 2 });
  assert.deepEqual(resolveBoatLoss({ ship: ceylon, state, where: IN_THE_WATER }).changes.ceylon,
    { boatsLeft: 4, boatsLaunched: 1 });
  assert.deepEqual(resolveBoatLoss({ ship: ceylon, state, where: ABOARD }).changes.ceylon,
    { boatsLeft: 4, boatsLaunched: 2 });
});

test('a boat destroyed while she is being launched does not reach the water', () => {
  const launching = stateOf(ceylon, { boatsLeft: 4, boatsChange: { boatsLaunched: 5, effectiveTurn: 3 } });
  assert.equal(afterTurns(launching, [2]).boatsLaunched, 4);
});

test('a ship\'s boat: HVN 10, 8 oars, 153 mm, 10 men (N.1)', () => {
  assert.deepEqual(BOAT, { hvn: 10, oars: 8, speedMm: 153, crew: 10 });
});

// ---- Kedging (D.9) and boats towing their ship (O.2) ----

test('kedging: 4th rates and under, two boats in the water (D.9.2, D.9.4)', () => {
  assert.match(kedgingProblem(victory, stateOf(victory, { boatsLaunched: 2 })), /4th rates and under/);
  assert.match(kedgingProblem(ceylon, stateOf(ceylon, { boatsLaunched: 1 })), /2 boats in the water, 1 are/);
  assert.equal(kedgingProblem(ceylon, stateOf(ceylon, { boatsLaunched: 2 })), null);
});

test('the capstan takes 25% of the crew on 28–50 gun ships, 40% on smaller ones (D.9.5)', () => {
  assert.deepEqual(capstanCrew(ceylon), { pct: 25, men: 63 });
  assert.deepEqual(capstanCrew(lightning), { pct: 40, men: 48 });
});

test('kedging moves the ship 114 mm a turn, two turns after it is prepared (D.9.2, D.9.6)', () => {
  const boatsOut = stateOf(ceylon, { boatsLaunched: 2 });
  const rigging = applied(boatsOut, resolveHaulageRigging({ ship: ceylon, state: boatsOut, time: atTurn(5), by: KEDGE }), 'ceylon');
  assert.deepEqual(rigging.haulRigging, { by: KEDGE, effectiveTurn: 7 });
  assert.deepEqual(auxiliaryMovement(contextOf(ceylon, rigging)), []);

  const kedging = afterTurns(rigging, [5, 6]);
  const [way] = auxiliaryMovement(contextOf(ceylon, kedging, { wind: moderateFromNorth }));
  assert.deepEqual([way.id, way.min, way.max, way.problem], [MODES.kedge, 0, 114, undefined]);
  assert.deepEqual(auxiliaryOrderProblems(movementOrder(115), way, APPLIED), ['Faster than the maximum of 114 mm.']);
});

test('kedging stops while fewer than two boats are in the water', () => {
  const state = stateOf(ceylon, { boatsLaunched: 1, hauledBy: KEDGE });
  assert.match(auxiliaryMovement(contextOf(ceylon, state))[0].problem, /takes 2 boats/);
});

test('the boats tow their ship at 90 mm a turn: all of them, in a calm only (O.2.1)', () => {
  assert.match(boatTowProblem(stateOf(ceylon, { boatsLaunched: 4 }), calm), /1 boat still aboard/);
  assert.match(boatTowProblem(stateOf(ceylon, { boatsLaunched: 5 }), moderateFromNorth), /only in a calm/);
  assert.match(boatTowProblem(stateOf(lightning), calm), /no boat left/);
  const allOut = stateOf(ceylon, { boatsLaunched: 5 });
  assert.equal(boatTowProblem(allOut, calm), null);

  const rigging = applied(allOut, resolveHaulageRigging({ ship: ceylon, state: allOut, time: atTurn(3), by: BOAT_TOW }), 'ceylon');
  const towing = afterTurns(rigging, [3, 4]);
  const [way] = auxiliaryMovement(contextOf(ceylon, towing));
  assert.deepEqual([way.id, way.min, way.max, way.problem], [MODES.boats, 0, 90, undefined]);
  assert.match(auxiliaryMovement(contextOf(ceylon, towing, { wind: moderateFromNorth }))[0].problem, /only in a calm/);
});

test('boats at work are not hoisted aboard until the work ends', () => {
  const kedging = stateOf(ceylon, { boatsLaunched: 2, hauledBy: KEDGE });
  assert.match(boatsBusyProblem(kedging), /kedging/);
  const ended = applied(kedging, resolveHaulageEnd({ ship: ceylon, state: kedging }), 'ceylon');
  assert.deepEqual([ended.hauledBy, ended.haulRigging, ended.boatsLaunched], [null, null, 2]);
  assert.equal(boatsBusyProblem(ended), null);
});

// ---- Ship towing ship (O.1) ----

test('Lightning tows Ceylon at 862 ÷ (862 + 1276) × 462 = 186 mm (O.1.4 example)', () => {
  assert.equal(towSpeed(lightning, ceylon, 462), 186);
});

test('the tug running in a moderate breeze under battle sail may move up to 186 mm (O.1.4 example)', () => {
  const tugState = stateOf(lightning, { towLine: { role: 'tug', shipId: 'ceylon' } });
  const towedState = stateOf(ceylon, { towLine: { role: 'towed', shipId: 'lightning' } });
  const table = { wind: moderateFromNorth, others: [ceylon], states: { ceylon: towedState } };
  const [way] = auxiliaryMovement(contextOf(lightning, tugState, table));
  assert.deepEqual([way.id, way.name, way.min, way.max], [MODES.tow, 'Towing Ceylon', 0, 186]);
  assert.match(way.working.at(-1).text, /862 ÷ \(862 \+ 1276\) × 462 = 186 mm/);
  assert.deepEqual(auxiliaryOrderProblems(movementOrder(187), way, APPLIED), ['Faster than the maximum of 186 mm.']);
  assert.match(sailingProblem(tugState, APPLIED), /towing/);
});

test('a ship under tow has no order of her own: she moves with her tug', () => {
  const towedState = stateOf(ceylon, { towLine: { role: 'towed', shipId: 'lightning' }, boatsLaunched: 5, hauledBy: BOAT_TOW });
  const ways = auxiliaryMovement(contextOf(ceylon, towedState, { others: [lightning] }));
  assert.equal(ways.length, 1);
  assert.deepEqual([ways[0].id, ways[0].followsShipId], [MODES.towed, 'lightning']);
  assert.match(sailingProblem(towedState, APPLIED), /under tow/);
});

test('a tug under oars is slowed by her tow as well', () => {
  const tugState = stateOf(cutter, { towLine: { role: 'tug', shipId: 'lightning' }, oarsOut: true, rowers: 32 });
  const ways = auxiliaryMovement(contextOf(cutter, tugState, { others: [lightning] }));
  assert.deepEqual(ways.map((way) => way.id), [MODES.tow, MODES.oars]);
  // 200 ÷ (200 + 862) × 171 = 32.2
  assert.equal(ways[1].max, 32);
});

test('a tow is rigged only below a Fresh breeze (O.1.2)', () => {
  assert.equal(towWindProblem(calm), null);
  assert.equal(towWindProblem(moderateFromNorth), null);
  assert.match(towWindProblem({ strength: 'Fresh breeze', from: 0 }), /below a Fresh breeze/);
  assert.match(towWindProblem({ strength: 'Gale', from: 0 }), /below a Fresh breeze/);
});

test('the line is passed between touching ships or by a boat in the water (O.1.1)', () => {
  const pair = { tug: lightning, towed: ceylon, wind: calm };
  const noBoats = { lightning: stateOf(lightning), ceylon: stateOf(ceylon) };
  assert.equal(towRiggingProblem({ ...pair, states: noBoats, linePassed: LINE_PASSED.touching }), null);
  assert.match(towRiggingProblem({ ...pair, states: noBoats, linePassed: LINE_PASSED.byBoat }), /neither ship has a boat/);
  const withBoat = { ...noBoats, ceylon: stateOf(ceylon, { boatsLaunched: 1 }) };
  assert.equal(towRiggingProblem({ ...pair, states: withBoat, linePassed: LINE_PASSED.byBoat }), null);
  const tied = { ...noBoats, ceylon: stateOf(ceylon, { towLine: { role: 'towed', shipId: 'victory' } }) };
  assert.match(towRiggingProblem({ ...pair, states: tied, linePassed: LINE_PASSED.touching }), /Ceylon already has a tow line/);
});

test('rigging a tow takes 2 game turns and marks both ships (O.1.2)', () => {
  const result = resolveTowRigging({ tug: lightning, towed: ceylon, time: atTurn(2) });
  assert.deepEqual(result.changes, {
    lightning: { towRigging: { role: 'tug', shipId: 'ceylon', effectiveTurn: 4 } },
    ceylon: { towRigging: { role: 'towed', shipId: 'lightning', effectiveTurn: 4 } },
  });
  const tug = applied(stateOf(lightning), result, 'lightning');
  assert.equal(sailingProblem(tug, APPLIED), null);
  assert.equal(afterTurns(tug, [2]).towLine, null);
  assert.deepEqual(afterTurns(tug, [2, 3]).towLine, { role: 'tug', shipId: 'ceylon' });
  assert.equal(afterTurns(tug, [2, 3]).towRigging, null);
});

test('casting off frees both ships; the ship that was towed starts from a standstill (D.1, Q1)', () => {
  const towedState = stateOf(ceylon, { towLine: { role: 'towed', shipId: 'lightning' }, lastMove: 186 });
  const result = resolveTowCastOff({ ship: ceylon, state: towedState, ships: [lightning, ceylon] });
  assert.deepEqual(result.changes, {
    lightning: { towLine: null, towRigging: null },
    ceylon: { towLine: null, towRigging: null, lastMove: 0 },
  });
  const sameFromTheTug = resolveTowCastOff({
    ship: lightning, state: stateOf(lightning, { towLine: { role: 'tug', shipId: 'ceylon' } }), ships: [lightning, ceylon],
  });
  assert.deepEqual(sameFromTheTug.changes, result.changes);
});

test('giving up a tow that is still being rigged leaves the ships\' way as it was', () => {
  const state = stateOf(lightning, { towRigging: { role: 'tug', shipId: 'ceylon', effectiveTurn: 4 } });
  const result = resolveTowCastOff({ ship: lightning, state, ships: [lightning, ceylon] });
  assert.deepEqual(result.changes.ceylon, { towLine: null, towRigging: null });
});

// ---- Together ----

test('the crew these tasks take: rowers, 10 men a boat, the capstan (D.8.2, N.1.3, D.9.5)', () => {
  assert.deepEqual(auxiliaryCrew(ceylon, stateOf(ceylon)), { rowers: 0, boatCrews: 0, capstan: 0, total: 0 });
  const kedging = stateOf(ceylon, { boatsLaunched: 2, hauledBy: KEDGE });
  assert.deepEqual(auxiliaryCrew(ceylon, kedging), { rowers: 0, boatCrews: 20, capstan: 63, total: 83 });
  const launching = stateOf(ceylon, { boatsChange: { boatsLaunched: 3, effectiveTurn: 4 } });
  assert.equal(auxiliaryCrew(ceylon, launching).boatCrews, 30);
  const rowing = stateOf(cutter, { oarsOut: true, rowers: 32 });
  assert.equal(auxiliaryCrew(cutter, rowing).rowers, 32);
});

test('nothing is offered and nothing bars sailing when rule N is not applied', () => {
  const state = stateOf(cutter, { oarsOut: true, rowers: 32, boatsLeft: 2, boatsLaunched: 2, hauledBy: KEDGE });
  const context = { ...contextOf(cutter, state, { rules: NOT_APPLIED }), time: atTurn(1) };
  assert.deepEqual(auxiliaryMovement(context), []);
  assert.equal(sailingProblem(state, NOT_APPLIED), null);
  assert.deepEqual(AUXILIARY_ACTIONS.filter((action) => action.isOffered(context)), []);
});

test('a turn with nothing in hand changes nothing', () => {
  assert.deepEqual(auxiliaryAtEndOfTurn(stateOf(ceylon), atTurn(3)), {});
});

const offeredIds = (context) => AUXILIARY_ACTIONS.filter((action) => action.isOffered(context)).map((action) => action.id);

test('the sheets offered follow the ship and what she has in hand', () => {
  const time = atTurn(1);
  assert.deepEqual(offeredIds({ ...contextOf(cutter, stateOf(cutter)), time }), ['oars-out', 'tow-rig']);
  assert.deepEqual(offeredIds({ ...contextOf(ceylon, stateOf(ceylon)), time }),
    ['boats-launch', 'boat-lost', 'kedge', 'boat-tow', 'tow-rig']);
  const busy = stateOf(ceylon, { boatsLaunched: 5, hauledBy: BOAT_TOW, towLine: { role: 'towed', shipId: 'lightning' } });
  assert.deepEqual(offeredIds({ ...contextOf(ceylon, busy), time }),
    ['boats-hoist', 'boat-lost', 'haulage-end', 'tow-cast-off']);
});

test('every sheet resolves without dice into a result with working, changes and a summary', () => {
  const state = stateOf(ceylon, { boatsLaunched: 2 });
  const context = { ...contextOf(ceylon, state, { others: [lightning], states: { lightning: stateOf(lightning) } }), time: atTurn(1) };
  const form = { count: 1, where: IN_THE_WATER, otherShipId: 'lightning', linePassed: LINE_PASSED.touching };
  for (const id of ['boats-launch', 'boats-hoist', 'boat-lost', 'kedge', 'tow-rig']) {
    const action = AUXILIARY_ACTIONS.find((entry) => entry.id === id);
    assert.equal(action.problemBeforeMeasuring?.(context, form) ?? action.blockedReason?.(context, form) ?? null, null, id);
    const prepared = action.prepare(context, form);
    assert.deepEqual(prepared.rollsNeeded({}), []);
    const result = prepared.resolve({});
    assert.ok(result.working.every((line) => line.text && line.rule), id);
    assert.ok(result.summary && result.changes.ceylon, id);
  }
});
