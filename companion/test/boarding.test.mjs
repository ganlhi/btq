import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { defaultPools, resolvePoolAllocation } from '../js/rules/boarding-pools.js';
import { currentQuality, initialBoardingState } from '../js/rules/boarding-state.js';
import {
  BOARDING_AREAS, CLASS_BOARDING_VALUES, boardingFactor, grappleRank, volleyDice,
} from '../js/rules/boarding-tables.js';
import { resolveVolley, volleyBlockedReason, volleyRollsNeeded } from '../js/rules/boarding-volley.js';
import {
  boardingRoundBlockedReason, boardingRoundRollsNeeded, resolveBoardingRound,
} from '../js/rules/boarding.js';
import {
  counterBoardingBlockedReason, counterBoardingRollsNeeded, resolveCounterBoarding,
} from '../js/rules/counter-boarding.js';
import {
  castOffBlockedReason, cutGrapplesBlockedReason, cutGrapplesRollsNeeded, grappleBlockedReason, grappleRollsNeeded,
  resolveCastOff, resolveCutGrapples, resolveGrapple,
} from '../js/rules/grappling.js';
import {
  corePrizeCrew, isPrizeOperational, prizeCrewBlockedReason, resolvePrizeCrew,
} from '../js/rules/prize-crew.js';
import { SHIP_CLASSES } from '../js/rules/ship-classes.js';

const wiki = (path) => readFileSync(new URL(`../../rules/${path}`, import.meta.url), 'utf8');

const tableRows = (markdown) => markdown.split('\n')
  .filter((line) => line.startsWith('|') && !line.startsWith('|---'))
  .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));

const CORE = new Set();
const EXPANDED = new Set(['Z.7']);
const TIERS = new Set(['Z.1']);
const SIZE_PENALTY = new Set(['Z.2.3']);

const frigateGuns = [{ count: 36, pounds: 18, carronade: false, position: 'broadside' }];

const phoebe = {
  id: 'phoebe', name: 'Phoebe', nation: 'gb', service: 'Royal Navy, Bombay Marine', className: '5th rate',
  tonnage: 926, crew: 200, quality: 'experienced', sails: 10, guns: frigateGuns, side: 0,
};
const gloire = {
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Imperial Navy 1803–15', className: '5th rate',
  tonnage: 951, crew: 300, quality: 'inexperienced', sails: 10, guns: frigateGuns, side: 1,
};

const freshState = () => ({ surrenderPoints: 10, status: 'Active', ...initialBoardingState() });
const sideOf = (ship, state = freshState()) => ({ ship, state, damageCasualties: 0 });
const turn = (number) => ({ turn: number, phase: 1 });

/** The sides after a resolver's changes, as the app applies them. */
const after = (sides, { changes }) => sides.map((side) => (
  { ...side, state: { ...side.state, ...changes[side.ship.id] } }));

function grappled(rules, grappler = sideOf(phoebe), target = sideOf(gloire)) {
  const input = { grappler, target, relativeHeading: 'same', time: turn(1), rules };
  return after([grappler, target], resolveGrapple(input, {}));
}

const meleeRolls = (attackerRoll, defenderRoll) => ({ 'melee:phoebe': attackerRoll, 'melee:gloire': defenderRoll });
const noOfficerKilled = { 'officer:phoebe': 50, 'officer:gloire': 50 };

function boardingRound(attacker, defender, number, rules, rolls) {
  const result = resolveBoardingRound({ attacker, defender, time: turn(number), rules }, rolls);
  return { result, sides: after([attacker, defender], result) };
}

test('grapple ranks and volley dice match the wiki class lookup', () => {
  const section = wiki('data/ship-types.md').split('## Class lookup\n')[1].split('\nNotes:')[0];
  const stated = tableRows(section).slice(1)
    .map(([name, , , , , rank, volley]) => [name, rank, volley])
    .filter(([, rank, volley]) => rank !== '—' || volley !== '—');
  const actual = CLASS_BOARDING_VALUES
    .map(({ name, grappleRank: rank, volleyDice: dice }) => [name, String(rank ?? '—'), dice ?? '—']);
  const byName = (rows) => [...rows].sort(([a], [b]) => a.localeCompare(b));
  assert.deepEqual(byName(actual), byName(stated));
  assert.ok(CLASS_BOARDING_VALUES.every(({ name }) => SHIP_CLASSES.some((entry) => entry.name === name)));
});

test('classes the wiki gives no value for count as small craft', () => {
  assert.equal(grappleRank('Gunboat'), 8);
  assert.deepEqual(volleyDice('Sloop / corvette'), { count: 1, die: 3 });
  assert.deepEqual(volleyDice('3rd rate'), { count: 3, die: 6 });
});

test('boarding factors follow the Z.10 bands of each nation (DISC-18)', () => {
  const section = wiki('core/boarding.md').split('## N.B.C.F. table')[1].split('### Dice modifiers')[0];
  const nations = ['us', 'gb', 'fr', 'es', 'se', 'at'];
  for (const [, ...cells] of tableRows(section).slice(1)) {
    cells.forEach((cell, column) => {
      const [, low, high, factor] = cell.match(/(\d+)–(\d+) → (\d+)/).map(Number);
      assert.equal(boardingFactor(nations[column], low, CORE).factor, factor);
      assert.equal(boardingFactor(nations[column], high, CORE).factor, factor);
    });
  }
  assert.equal(boardingFactor('nl', 80, CORE).factor, 15);
  assert.equal(boardingFactor('islamic', 100, CORE).column, 'Default');
});

test('a roll adjusted out of the table reads the nearest band', () => {
  assert.equal(boardingFactor('gb', -9, CORE).factor, 12);
  assert.equal(boardingFactor('gb', 110, CORE).factor, 3);
});

test('same heading: the grapple is automatic and needs no roll (I.1)', () => {
  const input = { grappler: sideOf(phoebe), target: sideOf(gloire), relativeHeading: 'same', time: turn(3), rules: CORE };
  assert.deepEqual(grappleRollsNeeded(input, {}), []);
  const result = resolveGrapple(input, {});
  assert.equal(result.success, true);
  assert.equal(result.contactSinceTurn, 3);
  assert.deepEqual(result.changes.phoebe, { grappledTo: [{ shipId: 'gloire', sinceTurn: 3, lastVolleyTurn: 0 }] });
  assert.deepEqual(result.changes.gloire, {
    grappledTo: [{ shipId: 'phoebe', sinceTurn: 3, lastVolleyTurn: 0 }], surrenderPoints: 8, boardingPenaltyPaid: true,
  });
  assert.ok(result.working.every((line) => line.rule !== 'Z.2.3' && line.rule !== 'Z.7.1'));
  assert.deepEqual(input.target.state.grappledTo, []);
});

test('opposite headings: d100 1–50 grapples (I.1)', () => {
  const input = { grappler: sideOf(phoebe), target: sideOf(gloire), relativeHeading: 'opposite', time: turn(1), rules: CORE };
  assert.deepEqual(grappleRollsNeeded(input, {}), [{ key: 'grapple', label: "Phoebe's grapple roll", die: 100 }]);
  assert.deepEqual(grappleRollsNeeded(input, { grapple: 50 }), []);
  assert.equal(resolveGrapple(input, { grapple: 50 }).success, true);
  const miss = resolveGrapple(input, { grapple: 51 });
  assert.equal(miss.success, false);
  assert.deepEqual(miss.changes, {});
});

test('grapple size penalty: a 6th rate against a 3rd rate is at −30 (Z.2.3, Q18)', () => {
  const sixthRate = sideOf({ ...phoebe, className: '6th rate' });
  const thirdRate = sideOf({ ...gloire, className: '3rd rate' });
  const attempt = (relativeHeading) => (
    { grappler: sixthRate, target: thirdRate, relativeHeading, time: turn(1), rules: SIZE_PENALTY });
  assert.equal(grappleRollsNeeded(attempt('same'), {}).length, 1);
  assert.equal(resolveGrapple(attempt('same'), { grapple: 70 }).success, true);
  assert.equal(resolveGrapple(attempt('same'), { grapple: 71 }).success, false);
  assert.equal(resolveGrapple(attempt('opposite'), { grapple: 20 }).threshold, 20);
  assert.equal(resolveGrapple(attempt('opposite'), { grapple: 21 }).success, false);
  assert.deepEqual(grappleRollsNeeded({ ...attempt('same'), rules: CORE }, {}), []);
});

test('grapple size penalty: one rank apart is free, a hopeless attempt is refused (Z.2.3)', () => {
  const sloop = sideOf({ ...phoebe, className: 'Sloop / corvette' });
  const fifthRate = { grappler: sloop, target: sideOf(gloire), relativeHeading: 'same', time: turn(1), rules: SIZE_PENALTY };
  assert.deepEqual(grappleRollsNeeded(fifthRate, {}), []);
  const cutter = sideOf({ ...phoebe, className: 'Cutter' });
  const firstRate = sideOf({ ...gloire, className: '1st rate' });
  const hopeless = { grappler: cutter, target: firstRate, relativeHeading: 'opposite', time: turn(1), rules: SIZE_PENALTY };
  assert.match(grappleBlockedReason(hopeless), /Z\.2\.3/);
  assert.throws(() => resolveGrapple(hopeless, { grapple: 1 }));
  assert.equal(resolveGrapple({ ...hopeless, relativeHeading: 'same' }, { grapple: 10 }).success, true);
});

test('cutting grapples: d100 1–30, once per turn (I.5)', () => {
  const [cutter, other] = grappled(CORE, sideOf(gloire), sideOf(phoebe));
  const input = { cutter, other, time: turn(2), rules: CORE };
  assert.deepEqual(cutGrapplesRollsNeeded(input, {}).map((roll) => roll.key), ['cutGrapples']);
  const failure = resolveCutGrapples(input, { cutGrapples: 31 });
  assert.equal(failure.success, false);
  assert.deepEqual(failure.changes, { gloire: { lastCutAttemptTurn: 2 } });
  const [triedAlready] = after([cutter, other], failure);
  assert.match(cutGrapplesBlockedReason({ ...input, cutter: triedAlready }), /I\.5\.3/);

  const success = resolveCutGrapples(input, { cutGrapples: 30 });
  assert.equal(success.success, true);
  assert.deepEqual(success.changes.gloire.grappledTo, []);
  assert.deepEqual(success.changes.phoebe, { grappledTo: [], boardingPenaltyPaid: false });
});

test('the grapple penalty is paid once per grapple, and again after breaking free (H.1.8, Q14)', () => {
  const [grappler, target] = grappled(CORE);
  assert.equal(target.state.surrenderPoints, 8);
  const second = sideOf({ ...phoebe, id: 'amelia', name: 'Amelia' });
  const [, twiceGrappled] = grappled(CORE, second, target);
  assert.equal(twiceGrappled.state.surrenderPoints, 8);

  const cut = resolveCutGrapples({ cutter: target, other: grappler, time: turn(2), rules: CORE }, { cutGrapples: 1 });
  const [freed, freeGrappler] = after([target, grappler], cut);
  const [, grappledAgain] = grappled(CORE, freeGrappler, freed);
  assert.equal(grappledAgain.state.surrenderPoints, 6);
});

test('boarding needs one full game turn of contact (I.2.1)', () => {
  const [attacker, defender] = grappled(CORE);
  assert.match(boardingRoundBlockedReason({ attacker, defender, time: turn(1), rules: CORE }), /I\.2\.1/);
  assert.equal(boardingRoundBlockedReason({ attacker, defender, time: turn(2), rules: CORE }), null);
  const loose = { attacker: sideOf(phoebe), defender: sideOf(gloire), time: turn(2), rules: CORE };
  assert.match(boardingRoundBlockedReason(loose), /not in contact/);
  assert.equal(boardingRoundBlockedReason({ ...loose, contactSinceTurn: 1 }), null);
});

test('a melee round follows the wiki example: 200 British at factor 6 inflict 34 (DISC-18)', () => {
  const [attacker, defender] = grappled(CORE);
  const input = { attacker, defender, time: turn(2), rules: CORE };
  assert.deepEqual(boardingRoundRollsNeeded(input, {}), [
    { key: 'melee:phoebe', label: "Phoebe's melee roll", die: 100 },
    { key: 'melee:gloire', label: "Gloire's melee roll", die: 100 },
  ]);
  assert.deepEqual(boardingRoundRollsNeeded(input, meleeRolls(50, 50)), []);

  const result = resolveBoardingRound(input, meleeRolls(50, 50));
  assert.ok(result.working.some((line) => line.text === 'Phoebe inflicts ceil(200 ÷ 6) = 34 casualties'));
  assert.ok(result.working.some((line) => line.text === 'Gloire inflicts ceil(300 ÷ 18) = 17 casualties'));
  assert.deepEqual(result.casualties, { phoebe: 17, gloire: 34 });
  assert.equal(result.area, 'Bulwark');
  assert.equal(result.areaResult, 'attacker');
  assert.deepEqual(result.changes, {
    phoebe: { crewLost: 17, lastBoardingActionTurn: 2 },
    gloire: { crewLost: 34, boardingAreas: { phoebe: ['attacker', 'uncontested', 'uncontested', 'uncontested'] } },
  });
  assert.equal(defender.state.crewLost, 0);
});

test('the standard game shows nothing of the expanded combat or of crew quality', () => {
  const [attacker, defender] = grappled(CORE);
  const { working } = resolveBoardingRound({ attacker, defender, time: turn(2), rules: CORE }, meleeRolls(50, 50));
  assert.ok(working.every((line) => !line.rule.startsWith('Z.')));
  assert.ok(working.every((line) => !line.text.includes('inexperienced')));
});

test('available crew leaves out damage casualties and earlier boarding losses (I.2.2)', () => {
  const [attacker, defender] = grappled(CORE);
  const wounded = { ...attacker, damageCasualties: 20, state: { ...attacker.state, crewLost: 30 } };
  const result = resolveBoardingRound({ attacker: wounded, defender, time: turn(2), rules: CORE }, meleeRolls(50, 50));
  assert.ok(result.working.some((line) => line.text === 'Phoebe inflicts ceil(150 ÷ 6) = 25 casualties'));
});

test('fewer losses wins the area, equal losses leave it contested, one round per turn', () => {
  const equalCrew = sideOf({ ...gloire, nation: 'gb', service: 'Royal Navy, Bombay Marine', crew: 200 });
  const [attacker, defender] = grappled(CORE, sideOf(phoebe), equalCrew);
  const draw = boardingRound(attacker, defender, 2, CORE, meleeRolls(50, 50));
  assert.equal(draw.result.areaResult, 'contested');
  assert.match(boardingRoundBlockedReason({ attacker: draw.sides[0], defender: draw.sides[1], time: turn(2), rules: CORE }),
    /already fought/);

  const repulsed = boardingRound(...draw.sides, 3, CORE, meleeRolls(1, 90));
  assert.equal(repulsed.result.area, 'Bulwark');
  assert.equal(repulsed.result.areaResult, 'defender');
  assert.equal(cutGrapplesBlockedReason({ cutter: repulsed.sides[1], other: repulsed.sides[0], time: turn(4) }), null);

  const carried = boardingRound(...repulsed.sides, 4, CORE, meleeRolls(90, 1));
  assert.deepEqual(carried.result.areas, ['attacker', 'uncontested', 'uncontested', 'uncontested']);
  assert.match(cutGrapplesBlockedReason({ cutter: carried.sides[1], other: carried.sides[0], time: turn(5) }), /I\.5\.1/);
});

test('taking the four areas in turn captures the ship (I.4)', () => {
  let sides = grappled(CORE);
  let last;
  BOARDING_AREAS.forEach((area, index) => {
    last = boardingRound(...sides, index + 2, CORE, meleeRolls(90, 1));
    assert.equal(last.result.area, area);
    sides = last.sides;
  });
  assert.equal(last.result.captured, true);
  assert.equal(sides[1].state.status, 'Captured');
  assert.equal(sides[1].state.capturedBy, 'phoebe');
  assert.match(boardingRoundBlockedReason({ attacker: sides[0], defender: sides[1], time: turn(9), rules: CORE }),
    /already captured/);
});

test('a ship boarded without having been grappled pays the 2 Surrender Points then (H.1.8)', () => {
  const [grappler, target] = grappled(CORE);
  assert.equal(grappler.state.surrenderPoints, 10);
  const { result } = boardingRound(target, grappler, 2, CORE, meleeRolls(50, 50));
  assert.equal(result.changes.phoebe.surrenderPoints, 8);
  assert.equal(result.changes.gloire.surrenderPoints, undefined);
});

test('dice modifiers of the standard game: no marines under 12 guns, soldiers (I.3.1)', () => {
  const smallGuns = [{ count: 10, pounds: 6, carronade: false, position: 'broadside' }];
  const cutter = sideOf({ ...phoebe, className: 'Cutter', guns: smallGuns });
  const garrisoned = sideOf({ ...gloire, soldiers: 60 });
  const [attacker, defender] = grappled(CORE, cutter, garrisoned);
  const { working } = resolveBoardingRound({ attacker, defender, time: turn(2), rules: CORE }, meleeRolls(34, 72));
  assert.ok(working.some((line) => line.text.startsWith('Phoebe rolls 34 − 10 (') && line.text.includes('= 24 → factor 12')));
  assert.ok(working.some((line) => line.text.startsWith('Gloire rolls 72 + 10 (') && line.text.includes('= 82 → factor 9')));

  const fewSoldiers = sideOf({ ...gloire, soldiers: 30 });
  const lessHelp = resolveBoardingRound(
    { attacker, defender: { ...defender, ship: fewSoldiers.ship }, time: turn(2), rules: CORE }, meleeRolls(34, 72));
  assert.ok(lessHelp.working.some((line) => line.text.includes('= 77 → factor 15')));
});

test('crew quality modifies the boarding roll when the tiers are in use (Z.1.1)', () => {
  const crack = sideOf({ ...phoebe, quality: 'crack' });
  const untrained = sideOf({ ...gloire, quality: 'untrained' });
  const [attacker, defender] = grappled(TIERS, crack, untrained);
  const { working } = resolveBoardingRound({ attacker, defender, time: turn(2), rules: TIERS }, meleeRolls(72, 51));
  assert.ok(working.some((line) => line.text === 'Phoebe rolls 72 + 10 (crack, Z.1.1) = 82 → factor 3 (Great Britain)'));
  assert.ok(working.some((line) => line.text.includes('51 − 15 (untrained, Z.1.1) = 36 → factor 39')));
});

test('default crew pools: attacker 70 / 20 / 10, defender 0 / 70 / 30 (Z.7.1)', () => {
  assert.deepEqual(defaultPools('attacker', 241), { boardingParty: 169, defenders: 48, reserve: 24 });
  const [attacker, defender] = grappled(EXPANDED);
  assert.deepEqual(attacker.state.boardingPools, { gloire: { boardingParty: 140, defenders: 40, reserve: 20 } });
  assert.deepEqual(defender.state.boardingPools, { phoebe: { boardingParty: 0, defenders: 210, reserve: 90 } });
});

test('a second grapple splits only the crew not yet allocated (Z.7.1)', () => {
  const [attacker] = grappled(EXPANDED);
  const short = { ...attacker, state: { ...attacker.state, boardingPools: { gloire: { boardingParty: 100, defenders: 40, reserve: 20 } } } };
  const third = sideOf({ ...gloire, id: 'bellone', name: 'Bellone' });
  const [twice] = grappled(EXPANDED, short, third);
  assert.deepEqual(twice.state.boardingPools.bellone, { boardingParty: 28, defenders: 8, reserve: 4 });
});

test('the player may set the pools, within the men available (Z.7.1)', () => {
  const [, defender] = grappled(EXPANDED);
  const pools = { boardingParty: 100, defenders: 150, reserve: 50 };
  const result = resolvePoolAllocation({ side: defender, opponentId: 'phoebe', pools, rules: EXPANDED });
  assert.deepEqual(result.changes.gloire.boardingPools, { phoebe: pools });
  assert.throws(() => resolvePoolAllocation(
    { side: defender, opponentId: 'phoebe', pools: { ...pools, reserve: 51 }, rules: EXPANDED }));
  assert.throws(() => resolvePoolAllocation({ side: defender, opponentId: 'phoebe', pools, rules: CORE }));
});

test('expanded melee: committed pools fight, with quality modifiers and officer rolls (Z.7.5)', () => {
  const [attacker, defender] = grappled(EXPANDED);
  const input = { attacker, defender, time: turn(2), rules: EXPANDED };
  assert.deepEqual(boardingRoundRollsNeeded(input, {}).map((roll) => roll.key),
    ['melee:phoebe', 'melee:gloire', 'officer:phoebe', 'officer:gloire']);
  const rolls = { ...meleeRolls(50, 82), ...noOfficerKilled };
  assert.deepEqual(boardingRoundRollsNeeded(input, rolls), []);

  const result = resolveBoardingRound(input, rolls);
  assert.ok(result.working.some((line) => line.text === 'Phoebe inflicts ceil(140 ÷ 6) = 24 casualties' && line.rule === 'Z.7.5'));
  assert.ok(result.working.some((line) => line.text.includes('82 − 10 (inexperienced, Z.7.5) = 72 → factor 18')));
  assert.ok(result.working.some((line) => line.text === 'Gloire inflicts ceil(210 ÷ 18) = 12 casualties'));
  assert.deepEqual(result.changes.phoebe.boardingPools, { gloire: { boardingParty: 128, defenders: 40, reserve: 20 } });
  assert.deepEqual(result.changes.gloire.boardingPools, { phoebe: { boardingParty: 0, defenders: 186, reserve: 90 } });
  assert.equal(result.changes.gloire.crewLost, 24);
  assert.equal(result.morale, null);
});

test('casualties beyond the engaged pool fall on the Reserve (Z.7.1)', () => {
  const [attacker, defender] = grappled(EXPANDED);
  const thin = { ...defender, state: { ...defender.state, boardingPools: { phoebe: { boardingParty: 0, defenders: 10, reserve: 90 } } } };
  const { result } = boardingRound(attacker, thin, 2, EXPANDED, { ...meleeRolls(50, 82), ...noOfficerKilled });
  assert.deepEqual(result.changes.gloire.boardingPools, { phoebe: { boardingParty: 0, defenders: 0, reserve: 76 } });
});

test('pools shrink in proportion when gunnery leaves fewer men than allocated (Z.7.1)', () => {
  const [attacker, defender] = grappled(EXPANDED);
  const battered = { ...attacker, damageCasualties: 100 };
  const { result } = boardingRound(battered, defender, 2, EXPANDED, { ...meleeRolls(50, 1), ...noOfficerKilled });
  assert.ok(result.working.some((line) => line.text.includes('pools scaled by 100 ÷ 200')));
  assert.ok(result.working.some((line) => line.text === 'Phoebe inflicts ceil(70 ÷ 6) = 12 casualties'));
});

test('an officer killed in melee costs a quality tier for five full turns (Z.7.5, Z.1.3)', () => {
  const rules = new Set(['Z.7', 'Z.1']);
  const [attacker, defender] = grappled(rules);
  const rolls = { ...meleeRolls(50, 50), 'officer:phoebe': 3, 'officer:gloire': 4 };
  const { result, sides } = boardingRound(attacker, defender, 2, rules, rolls);
  assert.deepEqual(result.officersKilled, ['gloire']);
  assert.deepEqual(result.changes.gloire.officerRecoveryTurns, [8]);
  assert.equal(currentQuality(gloire, sides[1].state, 7, rules), 'untrained');
  assert.equal(currentQuality(gloire, sides[1].state, 8, rules), 'inexperienced');

  const again = boardingRound(...sides, 3, rules, rolls);
  assert.deepEqual(again.result.officersKilled, ['gloire']);
  assert.equal(again.result.changes.gloire.officerRecoveryTurns, undefined);
});

test('a second officer is replaced five turns after the first recovery (Z.1.3)', () => {
  const rules = new Set(['Z.7', 'Z.1']);
  const crack = sideOf({ ...gloire, quality: 'crack' });
  const [attacker, defender] = grappled(rules, sideOf(phoebe), crack);
  const rolls = { ...meleeRolls(50, 50), 'officer:phoebe': 1, 'officer:gloire': 50 };
  const first = boardingRound(attacker, defender, 2, rules, rolls);
  const second = boardingRound(...first.sides, 3, rules, rolls);
  assert.deepEqual(second.sides[1].state.officerRecoveryTurns, [8, 13]);
  assert.equal(currentQuality(crack.ship, second.sides[1].state, 3, rules), 'inexperienced');
  assert.equal(currentQuality(crack.ship, second.sides[1].state, 8, rules), 'experienced');
  assert.equal(currentQuality(crack.ship, second.sides[1].state, 13, rules), 'crack');
});

test('without the quality tiers an officer kill stops at inexperienced', () => {
  const [attacker, defender] = grappled(EXPANDED);
  const rolls = { ...meleeRolls(50, 50), 'officer:phoebe': 1, 'officer:gloire': 50 };
  const { result } = boardingRound(attacker, defender, 2, EXPANDED, rolls);
  assert.deepEqual(result.officersKilled, ['gloire']);
  assert.equal(result.changes.gloire.officerRecoveryTurns, undefined);
});

test('reaching the 2nd Half Deck commits the Reserve and closes counter-boarding (Z.7.6)', () => {
  let sides = grappled(EXPANDED);
  const rolls = { ...meleeRolls(90, 1), ...noOfficerKilled };
  sides = boardingRound(...sides, 2, EXPANDED, rolls).sides;
  assert.deepEqual(sides[1].state.counterBoardingClosedTo, []);
  sides = boardingRound(...sides, 3, EXPANDED, rolls).sides;
  assert.deepEqual(sides[1].state.counterBoardingClosedTo, ['phoebe']);
  assert.equal(sides[1].state.boardingPools.phoebe.reserve, 0);
  assert.match(counterBoardingBlockedReason({ defender: sides[1], attacker: sides[0], time: turn(4), rules: EXPANDED }),
    /Z\.7\.6/);
});

/** Gloire at the given losses, boarded by Phoebe, with her pools set. */
function mauled(crewLost, pools) {
  const [attacker, defender] = grappled(EXPANDED);
  return [attacker, { ...defender, state: { ...defender.state, crewLost, boardingPools: { phoebe: pools } } }];
}

test('morale: the loser tests once half her crew is lost (Z.7.7)', () => {
  const [attacker, defender] = mauled(130, { boardingParty: 0, defenders: 120, reserve: 50 });
  const input = { attacker, defender, time: turn(2), rules: EXPANDED };
  const rolls = { ...meleeRolls(90, 1), ...noOfficerKilled };
  assert.deepEqual(boardingRoundRollsNeeded(input, rolls), [
    { key: 'morale:gloire', label: "Gloire's morale roll", die: 100 },
  ]);

  const steady = resolveBoardingRound(input, { ...rolls, 'morale:gloire': 35 });
  assert.deepEqual(steady.morale, { shipId: 'gloire', target: 35, roll: 35, broken: false });
  assert.ok(steady.working.some((line) => line.text.includes('40 (inexperienced) − 5 × 1 areas lost = 35')));

  const broken = resolveBoardingRound(input, { ...rolls, 'morale:gloire': 36 });
  assert.equal(broken.morale.broken, true);
  assert.equal(broken.captured, false);
  assert.deepEqual(broken.changes.gloire.boardingPools, { phoebe: { boardingParty: 0, defenders: 123, reserve: 0 } });
  assert.deepEqual(broken.changes.gloire.counterBoardingClosedTo, ['phoebe']);
});

test('morale: no test below half the crew, nor for the winner', () => {
  const [attacker, defender] = mauled(100, { boardingParty: 0, defenders: 150, reserve: 50 });
  const rolls = { ...meleeRolls(90, 1), ...noOfficerKilled };
  assert.deepEqual(boardingRoundRollsNeeded({ attacker, defender, time: turn(2), rules: EXPANDED }, rolls), []);
});

test('morale: a broken defender without Reserve strikes at once (Z.7.7)', () => {
  const [attacker, defender] = mauled(130, { boardingParty: 0, defenders: 170, reserve: 0 });
  const rolls = { ...meleeRolls(90, 1), ...noOfficerKilled, 'morale:gloire': 99 };
  const result = resolveBoardingRound({ attacker, defender, time: turn(2), rules: EXPANDED }, rolls);
  assert.equal(result.captured, true);
  assert.equal(result.changes.gloire.surrenderPoints, 0);
  assert.equal(result.changes.gloire.status, 'Captured');
  assert.equal(result.changes.gloire.capturedBy, 'phoebe');
});

test('morale: a broken attacker gives back every area and stays grappled (Z.7.7)', () => {
  let sides = grappled(EXPANDED);
  sides = boardingRound(...sides, 2, EXPANDED, { ...meleeRolls(90, 1), ...noOfficerKilled }).sides;
  const bled = { ...sides[0], state: { ...sides[0].state, crewLost: 100 } };
  const rolls = { ...meleeRolls(1, 100), ...noOfficerKilled, 'morale:phoebe': 46 };
  const result = resolveBoardingRound({ attacker: bled, defender: sides[1], time: turn(3), rules: EXPANDED }, rolls);
  assert.deepEqual(result.morale, { shipId: 'phoebe', target: 45, roll: 46, broken: true });
  assert.deepEqual(result.areas, ['uncontested', 'uncontested', 'uncontested', 'uncontested']);
  assert.equal(result.changes.phoebe.grappledTo, undefined);
});

test('musketry volleys: two turns after the grapple, hit on 1–25 (Z.7.3, Z.7.4)', () => {
  const sides = grappled(EXPANDED);
  const input = { sides, time: turn(2), rules: EXPANDED };
  assert.match(volleyBlockedReason({ ...input, time: turn(1) }), /Z\.7\.3/);
  assert.match(volleyBlockedReason({ ...input, time: turn(4) }), /Z\.7\.3/);
  assert.match(volleyBlockedReason({ ...input, rules: CORE }), /Z\.7/);
  assert.deepEqual(volleyRollsNeeded(input, {}).map((roll) => roll.key), ['volley:phoebe', 'volley:gloire']);
  assert.deepEqual(volleyRollsNeeded(input, { 'volley:phoebe': 25, 'volley:gloire': 26 }), [
    { key: 'volleyCasualties:phoebe:1', label: "Phoebe's volley casualties, die 1 of 1", die: 6 },
  ]);

  const rolls = { 'volley:phoebe': 25, 'volley:gloire': 26, 'volleyCasualties:phoebe:1': 4 };
  const result = resolveVolley(input, rolls);
  assert.deepEqual(result.hits, { phoebe: true, gloire: false });
  assert.deepEqual(result.casualties, { gloire: 4, phoebe: 0 });
  assert.deepEqual(result.changes.gloire.boardingPools, { phoebe: { boardingParty: 0, defenders: 206, reserve: 90 } });
  assert.equal(result.changes.gloire.crewLost, 4);
  assert.equal(result.changes.phoebe.grappledTo[0].lastVolleyTurn, 2);
  const fired = after(sides, result);
  assert.match(volleyBlockedReason({ ...input, sides: fired }), /have been fired/);
  assert.equal(volleyBlockedReason({ ...input, sides: fired, time: turn(3) }), null);
});

test('musketry volleys: soldiers hit on 1–35, a 3rd rate rolls 3d6, 1–5 kills an officer (Z.7.3)', () => {
  const thirdRate = sideOf({ ...gloire, className: '3rd rate', soldiers: 60 });
  const sides = grappled(new Set(['Z.7']), sideOf(phoebe), thirdRate);
  const input = { sides, time: turn(3), rules: EXPANDED };
  const hits = { 'volley:phoebe': 5, 'volley:gloire': 35 };
  assert.deepEqual(volleyRollsNeeded(input, hits).map((roll) => [roll.key, roll.die]), [
    ['volleyCasualties:phoebe:1', 6],
    ['volleyCasualties:gloire:1', 6], ['volleyCasualties:gloire:2', 6], ['volleyCasualties:gloire:3', 6],
  ]);
  const rolls = {
    ...hits, 'volleyCasualties:phoebe:1': 1,
    'volleyCasualties:gloire:1': 6, 'volleyCasualties:gloire:2': 5, 'volleyCasualties:gloire:3': 4,
  };
  const result = resolveVolley(input, rolls);
  assert.deepEqual(result.casualties, { gloire: 1, phoebe: 15 });
  assert.deepEqual(result.changes.phoebe.boardingPools, { gloire: { boardingParty: 125, defenders: 40, reserve: 20 } });
  assert.deepEqual(result.officersKilled, ['gloire']);
});

/** Phoebe holding the given number of Gloire's areas, with Z.7 on. */
function boardedTo(areasHeld) {
  const [attacker, defender] = grappled(EXPANDED);
  const areas = BOARDING_AREAS.map((_, index) => (index < areasHeld ? 'attacker' : 'uncontested'));
  return [attacker, { ...defender, state: { ...defender.state, boardingAreas: { phoebe: areas } } }];
}

test('counter-boarding: a successful sortie pushes the attacker back one area (Z.7.6)', () => {
  const [attacker, defender] = boardedTo(1);
  const input = { defender, attacker, time: turn(3), rules: EXPANDED };
  assert.deepEqual(counterBoardingRollsNeeded(input, {}).map((roll) => roll.key), ['counterBoard:gloire', 'counterBoard:phoebe']);
  const result = resolveCounterBoarding(input, { 'counterBoard:gloire': 100, 'counterBoard:phoebe': 34 });
  assert.ok(result.working.some((line) => line.text === "Gloire's Reserve inflicts 90 ÷ 9 → 10 casualties"));
  assert.ok(result.working.some((line) => line.text === "Phoebe's Boarding Party inflicts 140 ÷ 6 → 23 casualties"));
  assert.equal(result.outcome, 'failure');
  assert.deepEqual(result.changes.gloire.boardingPools, { phoebe: { boardingParty: 0, defenders: 277, reserve: 0 } });
  assert.deepEqual(result.changes.gloire.counterBoardingClosedTo, ['phoebe']);

  const pools = { phoebe: { boardingParty: 0, defenders: 120, reserve: 180 } };
  const inForce = { ...defender, state: { ...defender.state, boardingPools: pools } };
  const won = resolveCounterBoarding({ ...input, defender: inForce }, { 'counterBoard:gloire': 100, 'counterBoard:phoebe': 1 });
  assert.equal(won.outcome, 'success');
  assert.deepEqual(won.areas, ['uncontested', 'uncontested', 'uncontested', 'uncontested']);
  assert.deepEqual(won.changes.phoebe.boardingPools, { gloire: { boardingParty: 120, defenders: 40, reserve: 20 } });
  assert.deepEqual(won.changes.gloire.boardingPools, { phoebe: { boardingParty: 0, defenders: 120, reserve: 168 } });
  assert.equal(won.changes.gloire.lastBoardingActionTurn, 3);
});

test('counter-boarding: only with Z.7, a Reserve, and before the 2nd Half Deck (Z.7.6)', () => {
  const [attacker, defender] = boardedTo(1);
  const input = { defender, attacker, time: turn(3), rules: EXPANDED };
  assert.equal(counterBoardingBlockedReason(input), null);
  assert.match(counterBoardingBlockedReason({ ...input, rules: CORE }), /Z\.7/);
  const [, deep] = boardedTo(2);
  assert.match(counterBoardingBlockedReason({ ...input, defender: deep }), /1st Half Deck/);
  const [, unboarded] = grappled(EXPANDED);
  assert.match(counterBoardingBlockedReason({ ...input, defender: unboarded }), /has not boarded/);
  const acted = { ...defender, state: { ...defender.state, lastBoardingActionTurn: 3 } };
  assert.match(counterBoardingBlockedReason({ ...input, defender: acted }), /Z\.7\.2/);
});

function captured(rules) {
  let sides = grappled(rules);
  const rolls = { ...meleeRolls(100, 1), ...noOfficerKilled };
  BOARDING_AREAS.forEach((_, index) => { sides = boardingRound(...sides, index + 2, rules, rolls).sides; });
  return sides;
}

test('core prize crew: HVN of the prize ÷ 12 men, at work at once (M.2)', () => {
  const [captor, prize] = captured(CORE);
  assert.equal(corePrizeCrew(gloire), 159);
  const result = resolvePrizeCrew({ captor, prize, time: turn(6), rules: CORE });
  assert.equal(result.men, 159);
  assert.deepEqual(result.changes, { phoebe: { prizeCrewSent: 159 }, gloire: { prizeCrew: 159, prizeCrewReadyTurn: 6 } });
  const [, manned] = after([captor, prize], result);
  assert.equal(isPrizeOperational(manned.state, 6), true);
  assert.match(prizeCrewBlockedReason({ captor, prize: manned, time: turn(6), rules: CORE }), /already has/);
  assert.match(prizeCrewBlockedReason({ captor: prize, prize: captor, time: turn(6), rules: CORE }), /not a prize/);
});

test('prize-crew transfer: 10–25% of the crew, at least 10 men, at work on the 3rd turn (Z.7.8)', () => {
  const [captor, prize] = captured(EXPANDED);
  const input = { captor, prize, time: turn(6), rules: EXPANDED };
  const crew = 200 - captor.state.crewLost;
  assert.match(prizeCrewBlockedReason({ ...input, men: Math.floor(crew / 4) + 1 }), /Z\.7\.8/);
  assert.match(prizeCrewBlockedReason({ ...input, men: Math.ceil(crew / 10) - 1 }), /Z\.7\.8/);
  const result = resolvePrizeCrew({ ...input, men: 30 });
  assert.equal(result.readyTurn, 9);
  const [, manned] = after([captor, prize], result);
  assert.equal(isPrizeOperational(manned.state, 8), false);
  assert.equal(isPrizeOperational(manned.state, 9), true);
});

test('casting off needs a captured ship and clears what tied the two (I.1.1)', () => {
  assert.match(castOffBlockedReason({ sides: grappled(EXPANDED) }), /I\.5/);
  const sides = captured(EXPANDED);
  const result = resolveCastOff({ sides });
  assert.deepEqual(result.changes.phoebe, { grappledTo: [], boardingPools: {} });
  assert.deepEqual(result.changes.gloire.boardingAreas, {});
  assert.deepEqual(result.changes.gloire.counterBoardingClosedTo, []);
  assert.equal(result.changes.gloire.boardingPenaltyPaid, false);
});
