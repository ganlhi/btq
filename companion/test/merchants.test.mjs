import assert from 'node:assert/strict';
import test from 'node:test';
import { initialBoardingState } from '../js/rules/boarding-state.js';
import { boardingFactor } from '../js/rules/boarding-tables.js';
import { resolveVolley, volleyRollsNeeded } from '../js/rules/boarding-volley.js';
import { boardingRoundBlockedReason, boardingRoundRollsNeeded, resolveBoardingRound } from '../js/rules/boarding.js';
import { resolveCounterBoarding } from '../js/rules/counter-boarding.js';
import { resolveGrapple } from '../js/rules/grappling.js';
import {
  MERCHANT_ATTACKS, merchantStrikesTo, neverStrikes, neverSurrendersTo, pointValue, resolveMerchantSurrender,
} from '../js/rules/merchants.js';
import { shipStats } from '../js/rules/ship-stats.js';

const CORE = new Set();
const MERCHANTMEN = new Set(['P.6']);

const BRITISH = { nation: 'gb', service: 'Royal Navy, Bombay Marine', quality: 'experienced', side: 0 };
const FRENCH = { nation: 'fr', service: 'Imperial Navy 1803–15', quality: 'inexperienced', side: 1 };
const frigateGuns = [{ count: 36, pounds: 18, carronade: false, position: 'broadside' }];

const alder = {
  ...BRITISH, id: 'alder', name: 'Alder', className: 'Schooner (single topsail)', tonnage: 105, crew: 21, sails: 4,
  merchant: true, guns: [{ count: 6, pounds: 9, carronade: false, position: 'broadside' }],
};
const collier = { ...alder, id: 'collier', name: 'Collier', guns: [] };
const phoebe = {
  ...BRITISH, id: 'phoebe', name: 'Phoebe', className: '5th rate', tonnage: 926, crew: 200, sails: 10, guns: frigateGuns,
};
const gloire = {
  ...FRENCH, id: 'gloire', name: 'Gloire', className: '5th rate', tonnage: 951, crew: 300, sails: 10, guns: frigateGuns,
};
const indiaman = { ...phoebe, id: 'indiaman', name: 'Indiaman', merchant: true };

const freshState = () => ({ surrenderPoints: 10, status: 'Active', ...initialBoardingState() });
const sideOf = (ship, state = freshState()) => ({ ship, state, damageCasualties: 0 });
const turn = (number) => ({ turn: number, phase: 1 });
const after = (sides, { changes }) => sides.map((side) => (
  { ...side, state: { ...side.state, ...changes[side.ship.id] } }));
const rules = (...ids) => new Set(ids);

function grappled(ruleSet, grappler, target) {
  const input = { grappler, target, relativeHeading: 'same', time: turn(1), rules: ruleSet };
  const result = resolveGrapple(input, {});
  return { result, sides: after([grappler, target], result) };
}

const textsOf = (result) => result.working.map((line) => line.text).join('\n');

test('merchant PVN counts only the guns fully manned after working the ship (B.5.2, DISC-27)', () => {
  const { pvn, working } = pointValue(alder, MERCHANTMEN);
  assert.equal(pvn, 0);
  assert.match(working[0].text, /210 ÷ 12 → 18; 21 − 18 = 3 men for the guns/);
  assert.match(working[1].text, /none/);
  assert.ok(working.every((line) => line.rule === 'B.5.2'));
});

test('merchant PVN: 12 spare men fully man two 9-pounders of the broadside (B.5.2)', () => {
  const { pvn, working } = pointValue({ ...alder, crew: 30 }, MERCHANTMEN);
  assert.equal(pvn, 18 * 105);
  assert.match(working[1].text, /2 × 9#/);
});

test('merchant PVN mans the most valuable guns first, carronades at half poundage (B.5.2)', () => {
  const guns = [
    { count: 4, pounds: 6, carronade: false, position: 'broadside' },
    { count: 4, pounds: 18, carronade: true, position: 'broadside' },
  ];
  // 18 hands work the ship; 10 men are left: two 18#c (3 men each, 9 points each) then one 6# (4 men).
  assert.equal(pointValue({ ...alder, crew: 28, guns }, MERCHANTMEN).pvn, (2 * 9 + 6) * 105);
});

test('letters of marque are valued like merchantmen, privateers like warships (B.5)', () => {
  const letterOfMarque = { ...alder, merchant: false, letterOfMarque: true };
  assert.equal(pointValue(letterOfMarque, MERCHANTMEN).pvn, 0);
  const privateer = { ...alder, merchant: false };
  assert.equal(pointValue(privateer, MERCHANTMEN).pvn, shipStats(privateer).pvn);
});

test('an unarmed merchantman is worth HVN ÷ 5 (P.6.1c)', () => {
  const { pvn, working } = pointValue(collier, MERCHANTMEN);
  assert.equal(pvn, 42);
  assert.equal(working[0].rule, 'P.6.1c');
});

test('without P.6 every ship is valued as a warship (B.5.1)', () => {
  const { pvn, working } = pointValue(alder, CORE);
  assert.equal(pvn, 27 * 105);
  assert.deepEqual(working.map((line) => line.rule), ['B.5.1']);
  assert.equal(pointValue(collier, CORE).pvn, 0);
});

test('an unarmed merchantman strikes when an armed enemy fires on her (P.6.1b)', () => {
  const merchantman = { ship: collier, state: freshState() };
  assert.equal(merchantStrikesTo(merchantman, gloire, MERCHANTMEN), true);
  const result = resolveMerchantSurrender({ merchantman, enemy: gloire, attack: MERCHANT_ATTACKS.fire, rules: MERCHANTMEN });
  assert.deepEqual(result.changes, { collier: { status: 'Struck' } });
  assert.equal(result.working[0].rule, 'P.6.1b');
  assert.match(result.working[0].text, /fired upon by Gloire/);
});

test('she does not strike to a friend, to an unarmed enemy, when armed, or without P.6', () => {
  const merchantman = { ship: collier, state: freshState() };
  assert.equal(merchantStrikesTo(merchantman, phoebe, MERCHANTMEN), false);
  assert.equal(merchantStrikesTo(merchantman, { ...collier, side: 1 }, MERCHANTMEN), false);
  assert.equal(merchantStrikesTo({ ship: alder, state: freshState() }, gloire, MERCHANTMEN), false);
  assert.equal(merchantStrikesTo(merchantman, gloire, CORE), false);
  assert.equal(merchantStrikesTo({ ship: collier, state: { ...freshState(), status: 'Struck' } }, gloire, MERCHANTMEN), false);
  assert.throws(() => resolveMerchantSurrender(
    { merchantman, enemy: phoebe, attack: MERCHANT_ATTACKS.fire, rules: MERCHANTMEN }));
});

test('an unarmed merchantman grappled by an armed enemy surrenders and is captured (P.6.1b)', () => {
  const { result, sides: [, merchantman] } = grappled(MERCHANTMEN, sideOf(gloire), sideOf(collier));
  assert.equal(result.surrendered, true);
  assert.equal(merchantman.state.status, 'Captured');
  assert.equal(merchantman.state.capturedBy, 'gloire');
  assert.equal(result.working.at(-1).rule, 'P.6.1b');
  assert.match(result.summary, /Collier surrenders/);
});

test('the same grapple leaves no trace of P.6 when the rule is off', () => {
  const { result, sides: [, merchantman] } = grappled(CORE, sideOf(gloire), sideOf(collier));
  assert.equal(result.surrendered, false);
  assert.equal(merchantman.state.status, 'Active');
  assert.ok(result.working.every((line) => line.rule !== 'P.6.1b'));
});

test('merchantmen cannot initiate boarding and may only defend (P.6.1a)', () => {
  const { sides: [frigate, merchantman] } = grappled(MERCHANTMEN, sideOf(gloire), sideOf(indiaman));
  const attack = { attacker: merchantman, defender: frigate, time: turn(2), rules: MERCHANTMEN };
  assert.match(boardingRoundBlockedReason(attack), /P\.6\.1a/);
  assert.deepEqual(boardingRoundRollsNeeded(attack, {}), []);
  const defence = { attacker: frigate, defender: merchantman, time: turn(2), rules: MERCHANTMEN };
  assert.equal(boardingRoundBlockedReason(defence), null);
  assert.equal(boardingRoundBlockedReason({ ...attack, rules: CORE }), null);
});

test('a merchantman attacking rolls at −20 under Z.14, not when she defends (Z.10)', () => {
  const { sides: [merchantman, frigate] } = grappled(CORE, sideOf(indiaman), sideOf(gloire));
  const rolls = { 'melee:indiaman': 50, 'melee:gloire': 50 };
  const attacking = (ruleSet) => resolveBoardingRound(
    { attacker: merchantman, defender: frigate, time: turn(2), rules: ruleSet }, rolls);
  assert.match(textsOf(attacking(rules('Z.14'))), /Indiaman rolls 50 − 20 \(merchantman attacking, Z\.10\) = 30 → factor 9/);
  assert.match(textsOf(attacking(CORE)), /Indiaman rolls 50 → factor 6/);
  const defending = resolveBoardingRound(
    { attacker: frigate, defender: merchantman, time: turn(2), rules: rules('Z.14') }, rolls);
  assert.match(textsOf(defending), /Indiaman rolls 50 → factor 6/);
});

test('a merchantman sortie in counter-boarding is an attack at −20 (Z.7.6, Z.10)', () => {
  const ruleSet = rules('Z.7', 'Z.14');
  const { sides: [frigate, merchantman] } = grappled(ruleSet, sideOf(gloire), sideOf(indiaman));
  const round = resolveBoardingRound({ attacker: frigate, defender: merchantman, time: turn(2), rules: ruleSet }, {
    'melee:gloire': 90, 'melee:indiaman': 1, 'officer:gloire': 50, 'officer:indiaman': 50,
  });
  const [boarder, boarded] = after([frigate, merchantman], round);
  const sortie = resolveCounterBoarding({ defender: boarded, attacker: boarder, time: turn(3), rules: ruleSet }, {
    'counterBoard:indiaman': 50, 'counterBoard:gloire': 50,
  });
  assert.match(textsOf(sortie), /Indiaman rolls 50 − 20 \(merchantman attacking, Z\.10\) = 30/);
  assert.doesNotMatch(textsOf(sortie), /Gloire rolls 50 − 20/);
});

test('merchantmen fire no volley but receive them in full (Z.7.3)', () => {
  const ruleSet = rules('Z.7');
  const { sides } = grappled(ruleSet, sideOf(gloire), sideOf(indiaman));
  const input = { sides, time: turn(2), rules: ruleSet };
  assert.deepEqual(volleyRollsNeeded(input, {}).map((roll) => roll.key), ['volley:gloire']);
  const result = resolveVolley(input, { 'volley:gloire': 10, 'volleyCasualties:gloire:1': 4 });
  assert.deepEqual(result.hits, { gloire: true, indiaman: false });
  assert.deepEqual(result.casualties, { indiaman: 4, gloire: 0 });
  assert.match(textsOf(result), /Indiaman is a merchantman: she fires no volley/);
});

const russian = { ...gloire, id: 'azov', name: 'Azov', nation: 'ru', service: '1803–15', crew: 40 };
const turk = { ...phoebe, id: 'selim', name: 'Selim', nation: 'islamic', service: 'Ottoman Empire 1792–1815', side: 0 };

test('Russians never surrender to Turks or Barbary States, but do to Europeans (P.2)', () => {
  assert.equal(neverSurrendersTo(russian, turk), true);
  assert.equal(neverSurrendersTo(russian, phoebe), false);
  assert.equal(neverSurrendersTo(turk, russian), false);
  assert.equal(neverStrikes(russian, [phoebe, turk]), true);
  assert.equal(neverStrikes(russian, [phoebe]), false);
});

/** The attacker already holds the first three areas; one more round is fought for the Stern Castle. */
function lastAreaRound(attackerShip, defenderShip, rolls) {
  const { sides: [attacker, defender] } = grappled(CORE, sideOf(attackerShip), sideOf(defenderShip));
  const held = ['attacker', 'attacker', 'attacker', 'uncontested'];
  const cornered = { ...defender, state: { ...defender.state, boardingAreas: { [attackerShip.id]: held } } };
  const result = resolveBoardingRound({ attacker, defender: cornered, time: turn(2), rules: CORE }, rolls);
  return { result, sides: after([attacker, cornered], result) };
}

test('Russians boarded by Turks fight for the Stern Castle until wiped out (P.2)', () => {
  // Selim: 200 men at factor 15 inflict 14; Azov: 40 men at factor 18 inflict 3.
  const rolls = { 'melee:selim': 100, 'melee:azov': 1 };
  const { result, sides: [, azov] } = lastAreaRound(turk, russian, rolls);
  assert.equal(result.captured, false);
  assert.equal(result.areaResult, 'contested');
  assert.equal(azov.state.status, 'Active');
  assert.ok(result.working.some((line) => line.rule === 'P.2'));

  const lastStand = { ...azov, state: { ...azov.state, crewLost: 39 } };
  const [selim] = lastAreaRound(turk, russian, rolls).sides;
  const final = resolveBoardingRound({ attacker: selim, defender: lastStand, time: turn(3), rules: CORE }, rolls);
  assert.equal(final.captured, true);
});

test('Russians boarded by Europeans lose their ship with the Stern Castle (I.4.2)', () => {
  const { result } = lastAreaRound(phoebe, russian, { 'melee:phoebe': 100, 'melee:azov': 1 });
  assert.equal(result.captured, true);
  assert.ok(result.working.every((line) => line.rule !== 'P.2'));
});

test('Russians facing Turks take no morale test as defenders (P.2, Z.7.7)', () => {
  const ruleSet = rules('Z.7');
  const weakened = { ...sideOf(russian), damageCasualties: 25 };
  const { sides: [attacker, defender] } = grappled(ruleSet, sideOf(turk), weakened);
  const input = { attacker, defender, time: turn(2), rules: ruleSet };
  const rolls = { 'melee:selim': 100, 'melee:azov': 1, 'officer:selim': 50, 'officer:azov': 50 };
  assert.deepEqual(boardingRoundRollsNeeded(input, rolls), []);
  assert.equal(resolveBoardingRound(input, rolls).morale, null);
});

test('American Revolution: French, Dutch and Americans read the British column (U.2)', () => {
  const revolution = rules('U');
  for (const nation of ['fr', 'nl', 'us', 'gb']) {
    assert.equal(boardingFactor(nation, 50, revolution).factor, 6);
    assert.equal(boardingFactor(nation, 50, revolution).column, 'Great Britain');
  }
  assert.equal(boardingFactor('es', 50, revolution).factor, 30);
  assert.equal(boardingFactor('fr', 50, CORE).factor, 18);
  assert.equal(boardingFactor('fr', 50, revolution).text, 'factor 6 (Great Britain, U.2)');
  assert.equal(boardingFactor('gb', 50, revolution).text, 'factor 6 (Great Britain)');
});

test('1½-minute turns: every boarding factor is tripled (P.5)', () => {
  const shortTurns = rules('P.5');
  assert.equal(boardingFactor('gb', 50, shortTurns).factor, 18);
  assert.equal(boardingFactor('fr', 50, rules('P.5', 'U')).text, 'factor 6 × 3 = 18 (Great Britain, U.2, P.5)');
  const { sides: [attacker, defender] } = grappled(shortTurns, sideOf(phoebe), sideOf(gloire));
  const result = resolveBoardingRound(
    { attacker, defender, time: turn(2), rules: shortTurns }, { 'melee:phoebe': 50, 'melee:gloire': 50 });
  // Phoebe: ceil(200 ÷ 18) = 12; Gloire: ceil(300 ÷ 54) = 6.
  assert.deepEqual(result.casualties, { phoebe: 6, gloire: 12 });
  assert.match(textsOf(result), /Phoebe rolls 50 → factor 6 × 3 = 18 \(Great Britain, P\.5\)/);
});
