import assert from 'node:assert/strict';
import test from 'node:test';
import { damageCasualties } from '../js/rules/crew-losses.js';
import { damageCheckRollsNeeded, resolveDamageCheck } from '../js/rules/damage-check.js';
import { gunCrewCasualties, gunCrewRoll, mastToll } from '../js/rules/damage-tables.js';
import { damagePacket, initialGunneryState } from '../js/rules/gunnery-state.js';
import {
  progressTasks, resolveJuryRigStart, resolveWheelRepairStart, resolveWreckageClearing, wreckageClearingRollsNeeded,
} from '../js/rules/repairs.js';
import { isDismasted } from '../js/rules/sail-plan.js';
import { sailNames } from '../js/rules/ship-classes.js';
import { shipStats, SIDES } from '../js/rules/ship-stats.js';
import { resolveEndOfTurn, resolveWaterlineSinking, waterlineSinkingRollsNeeded } from '../js/rules/ship-upkeep.js';

const guns = (count, pounds, fields = {}) => (
  { count, pounds, carronade: false, position: 'broadside', lowerDeck: false, ...fields });

// The frigate of the B.2 worked example: 26-12#, 8-8#, 4-36#c, HVN 1900, GDN 50.
const frigate = {
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Republican Navy 1792–1801', className: '5th rate',
  tonnage: 950, crew: 300, quality: 'inexperienced', sails: 10, side: 1,
  guns: [guns(26, 12), guns(8, 8), guns(4, 36, { carronade: true })],
};
const SAILS = sailNames(10);
const sail = (name) => SAILS.indexOf(name);

const stateOf = (ship, fields = {}) => ({
  hullDamage: 0, sailDamage: 0, crewDamage: 0, surrenderPoints: 10, status: 'Active', rudderLost: false, wheelLost: false,
  gunsLost: Object.fromEntries(SIDES.map((side) => [side, ship.guns.map(() => 0)])),
  sailsLost: [], heading: 0, lastMove: 0, fires: [], firesStarted: 0, officerRecoveryTurns: [], isUnderFullSail: false,
  ...initialGunneryState(),
  ...fields,
});

const rules = (...ids) => new Set(ids);

const checkOf = (packets, fields = {}) => {
  const ship = fields.ship ?? frigate;
  return {
    rules: rules(), time: { turn: 4, phase: 2 }, wind: { strength: 'Moderate breeze', from: 8 }, ship,
    ...fields,
    state: stateOf(ship, { pendingDamage: packets.map(damagePacket), ...fields.state }),
  };
};

const keys = (needed) => needed.map(({ key }) => key);
const stateAfter = (input, result) => ({ ...input.state, ...result.changes[input.ship.id] });

test('the frigate of the worked examples has GDN 50 and SVN 146', () => {
  const stats = shipStats(frigate);
  assert.deepEqual([stats.hvn, stats.gdn, stats.svn], [1900, 50, 146]);
});

test('one Surrender Point for every complete 5% of hull damage (G.1.1), counted from the log', () => {
  const input = checkOf([{ side: 'port', hull: 40 }], { state: { hullDamage: 54 } });
  const result = resolveDamageCheck(input, { 'gunType:1': 1 });
  assert.equal(result.changes.gloire.hullDamage, 94);
  assert.equal(result.surrenderPointsLost, 0);
  assert.equal(result.changes.gloire.surrenderPoints, undefined);

  const second = checkOf([{ side: 'port', hull: 96 }], { state: { hullDamage: 94 } });
  assert.deepEqual(keys(damageCheckRollsNeeded(second)).filter((key) => key.startsWith('special')), ['special:1', 'special:2']);
  const rolls = { 'gunType:1': 1, 'gunType:2': 1, 'special:1': 50, 'special:2': 50 };
  const lost = resolveDamageCheck(second, rolls);
  assert.equal(lost.complete, true);
  assert.equal(lost.changes.gloire.surrenderPoints, 8);
  assert.ok(lost.working.some((line) => line.rule === 'G.1.1' && line.text.includes('10 − 2 = 8')));
});

test('gun type is rolled on the B.2 table: 1–68 12#, 69–89 8#, 90–100 36#c', () => {
  const input = checkOf([{ side: 'port', hull: 50 }]);
  const [roll] = damageCheckRollsNeeded(input);
  assert.equal(roll.key, 'gunType:1');
  assert.equal(roll.die, 100);
  assert.match(roll.label, /port side: 1–68 12#, 69–89 8#, 90–100 36#c/);
  const lostOn = (value) => resolveDamageCheck(input, { 'gunType:1': value }).gunsLost[0].label;
  assert.deepEqual([68, 69, 89, 90].map(lostOn), ['12#', '8#', '8#', '36#c']);
  assert.deepEqual(resolveDamageCheck(input, { 'gunType:1': 90 }).changes.gloire.gunsLost.port, [0, 0, 1]);
});

test('side losing a gun: weighted by the hull damage each side took, 15 and 30 → 1–33, 34–100 (Q4)', () => {
  const ship = { ...frigate, guns: [...frigate.guns, guns(2, 9, { position: 'stern' })] };
  const input = checkOf([{ side: 'starboard', hull: 15 }, { side: 'stern', hull: 30 }, { side: 'bow', hull: 10 }], { ship });
  const side = damageCheckRollsNeeded(input).find((roll) => roll.key === 'gunSide:1');
  assert.match(side.label, /1–33 starboard, 34–100 stern/);
  const result = resolveDamageCheck(input, { 'gunSide:1': 34 });
  assert.deepEqual(result.gunsLost, [{ side: 'stern', group: 3, label: '9#' }]);
  assert.equal(result.complete, true);
});

test('a side hit that has no gun passes the loss to the sides that have some', () => {
  const input = checkOf([{ side: 'stern', hull: 50 }]);
  assert.match(damageCheckRollsNeeded(input)[0].label, /1–50 port, 51–100 starboard/);
  const unarmed = checkOf([{ side: 'port', hull: 500 }], { ship: { ...frigate, guns: [] } });
  const noSpecialDamage = Object.fromEntries([1, 2, 3, 4, 5].map((point) => [`special:${point}`, 50]));
  assert.deepEqual(resolveDamageCheck(unarmed, noSpecialDamage).gunsLost, []);
});

test('gun crew casualties follow the B.2.2.1 table and its examples', () => {
  const casualties = (group, ...rolled) => gunCrewCasualties(gunCrewRoll(group), rolled);
  assert.equal(casualties(guns(1, 24), 3, 4), 5);
  assert.equal(casualties(guns(1, 18, { carronade: true }), 1), 0);
  assert.equal(casualties(guns(1, 42), 8, 8), 14);
  assert.equal(casualties(guns(1, 12, { carronade: true }), 2), 0);
  assert.equal(casualties(guns(1, 12, { carronade: true }), 4), 2);
  assert.deepEqual(gunCrewRoll(guns(1, 12)).dice, [9]);
  assert.deepEqual(gunCrewRoll(guns(1, 32)).dice, [7, 7]);

  const input = checkOf([{ side: 'port', hull: 50 }], { rules: rules('B.2.2.1') });
  assert.deepEqual(keys(damageCheckRollsNeeded(input, { 'gunType:1': 1 })), ['gunCrew:1:1']);
  const result = resolveDamageCheck(input, { 'gunType:1': 1, 'gunCrew:1:1': 6 });
  assert.equal(result.crewKilled, 5);
  assert.equal(result.changes.gloire.crewCasualties, 5);
  assert.deepEqual(keys(damageCheckRollsNeeded({ ...input, rules: rules() }, { 'gunType:1': 1 })), []);
});

test('crew casualties: share of the HVN (G.1.2), or 3 points a man for crew damage (B.3)', () => {
  const state = stateOf(frigate, { hullDamage: 190, crewDamage: 45 });
  assert.equal(damageCasualties(frigate, state, rules()).casualties, 37);
  assert.equal(damageCasualties(frigate, state, rules('B.3')).casualties, 30 + 15);
  const killed = { ...state, crewCasualties: 7 };
  assert.equal(damageCasualties(frigate, killed, rules('B.3')).casualties, 52);

  const result = resolveDamageCheck(checkOf([{ crew: 45 }], { rules: rules('B.3') }));
  assert.equal(result.casualties, 15);
  assert.equal(result.changes.gloire.crewDamage, 45);
  assert.ok(result.working.some((line) => line.rule === 'B.3'));
});

test('a sail is lost per SVN, picked evenly among those standing; then the opponent rolls the mast (E.1.2, E.2.1)', () => {
  const input = checkOf([{ sail: [{ shot: 'ball', damage: 150 }] }], { state: { sailsLost: [sail('Jib')] } });
  const [which] = damageCheckRollsNeeded(input);
  assert.deepEqual([which.key, which.die], ['sail:1', 9]);
  assert.match(which.label, /^Sail lost \(1\): 1 Fore topgallant, 2 Fore topsail/);

  const [mast] = damageCheckRollsNeeded(input, { 'sail:1': 2 });
  assert.deepEqual([mast.key, mast.die, mast.byOpponent], ['mast:1', 100, true]);
  assert.match(mast.label, /Fore topsail lost on 1–35/);

  const stands = resolveDamageCheck(input, { 'sail:1': 2, 'mast:1': 36 });
  assert.deepEqual(stands.sailsLost, [sail('Fore topsail')]);
  assert.deepEqual(stands.mastSectionsLost, []);
  assert.deepEqual(stands.changes.gloire.sailsLost, [sail('Jib'), sail('Fore topsail')]);

  const falls = resolveDamageCheck(input, { 'sail:1': 2, 'mast:1': 35 });
  assert.deepEqual(falls.sailsLost, [sail('Fore topsail'), sail('Fore topgallant')]);
  assert.deepEqual(falls.mastSectionsLost, [sail('Fore topsail'), sail('Fore topgallant')]);
  assert.deepEqual(falls.mastsLost, []);
  assert.equal(falls.surrenderPointsLost, 0);
});

test('a whole mast lost costs a Surrender Point and falls to leeward as wreckage (H.1.8, E.2.4)', () => {
  const input = checkOf([{ sail: [{ shot: 'ball', damage: 146 }] }], {
    state: { sailsLost: SAILS.map((_, index) => index).filter((index) => index !== sail('Main course')) },
  });
  assert.deepEqual(keys(damageCheckRollsNeeded(input)), ['mast:1']);
  const result = resolveDamageCheck(input, { 'mast:1': 1 });
  assert.deepEqual(result.mastsLost, ['mainmast']);
  assert.equal(result.changes.gloire.surrenderPoints, 9);
  assert.deepEqual(result.changes.gloire.wreckage, [{ mast: 'mainmast', fell: 'port' }]);
  const sectionsLost = result.changes.gloire.mastSectionsLost.map((index) => SAILS[index]);
  assert.deepEqual(sectionsLost, ['Main course', 'Main topsail', 'Main topgallant']);

  const windAstern = { ...input, wind: { strength: 'Moderate breeze', from: 16 } };
  const [fall] = damageCheckRollsNeeded(windAstern, { 'mast:1': 1 });
  assert.deepEqual([fall.key, fall.die], ['mastFall:mainmast', 6]);
  const centred = resolveDamageCheck(windAstern, { 'mast:1': 1, 'mastFall:mainmast': 5 });
  assert.deepEqual(centred.changes.gloire.wreckage, [{ mast: 'mainmast', fell: 'centre line' }]);
  const fromPort = { ...input, wind: { strength: 'Moderate breeze', from: 24 } };
  assert.equal(resolveDamageCheck(fromPort, { 'mast:1': 1 }).changes.gloire.wreckage[0].fell, 'starboard');
});

test('weighted sail hits: topgallants ×3, topsails ×2, the rest ×1, the d100 wrapping round the list (Z.3.3)', () => {
  const standing = ['Jib', 'Fore topgallant', 'Fore topsail'].map(sail);
  const input = checkOf([{ sail: [{ shot: 'ball', damage: 146 }] }], {
    rules: rules('Z.3.3'),
    state: { sailsLost: SAILS.map((_, index) => index).filter((index) => !standing.includes(index)) },
  });
  const [which] = damageCheckRollsNeeded(input);
  assert.deepEqual([which.key, which.die], ['sail:1', 100]);
  const lostOn = (roll) => SAILS[resolveDamageCheck(input, { 'sail:1': roll, 'mast:1': 100 }).sailsLost[0]];
  assert.deepEqual([1, 2, 4, 5, 6, 7, 100].map(lostOn), [
    'Jib', 'Fore topgallant', 'Fore topgallant', 'Fore topsail', 'Fore topsail', 'Jib', 'Fore topgallant',
  ]);
});

test('mast loss by shot type: 40% dismantling, 20% ball, none for the others (Z.3.2)', () => {
  const onlyJib = { sailsLost: SAILS.map((_, index) => index).filter((index) => index !== sail('Jib')) };
  const after = (shot) => checkOf([{ sail: [{ shot: 'ball', damage: 100 }, { shot, damage: 100 }] }], {
    rules: rules('Z.3.2'), state: onlyJib,
  });
  assert.match(damageCheckRollsNeeded(after('dismantling'))[0].label, /1–40/);
  assert.match(damageCheckRollsNeeded(after('ball'))[0].label, /1–20/);
  assert.deepEqual(damageCheckRollsNeeded(after('double')), []);
  assert.ok(resolveDamageCheck(after('double')).working.some((line) => line.rule === 'Z.3.2'));
  const firstShot = checkOf([{ sail: [{ shot: 'dismantling', damage: 146 }, { shot: 'double', damage: 100 }] }], {
    rules: rules('Z.3.2'), state: onlyJib,
  });
  assert.match(damageCheckRollsNeeded(firstShot)[0].label, /1–40/);
});

test('dismasting cascade: on 1–10 a section of an adjacent mast comes down, once (Z.2.2)', () => {
  const input = checkOf([{ sail: [{ shot: 'ball', damage: 146 }] }], { rules: rules('Z.2.2') });
  const mainTopsail = { 'sail:1': 1 + sail('Main topsail'), 'mast:1': 1 };
  assert.deepEqual(keys(damageCheckRollsNeeded(input, mainTopsail)), ['cascade:1']);
  assert.deepEqual(resolveDamageCheck(input, { ...mainTopsail, 'cascade:1': 11 }).mastSectionsLost.length, 2);

  const snagged = { ...mainTopsail, 'cascade:1': 10 };
  const [whichMast] = damageCheckRollsNeeded(input, snagged);
  assert.deepEqual([whichMast.key, whichMast.die], ['cascadeMast:1', 2]);
  assert.match(whichMast.label, /1 foremast, 2 mizzenmast/);
  const [whichSection] = damageCheckRollsNeeded(input, { ...snagged, 'cascadeMast:1': 2 });
  assert.deepEqual([whichSection.key, whichSection.die], ['cascadeSection:1', 3]);

  const result = resolveDamageCheck(input, { ...snagged, 'cascadeMast:1': 2, 'cascadeSection:1': 1 });
  assert.equal(result.complete, true);
  assert.deepEqual(result.mastsLost, ['mizzenmast']);
  assert.equal(result.mastSectionsLost.length, 5);
  assert.equal(result.surrenderPointsLost, 1);

  const jib = { 'sail:1': 1, 'mast:1': 1 };
  assert.deepEqual(damageCheckRollsNeeded(input, jib), []);
});

test('falling-mast casualties: one d100 per section, by class (Z.2.4)', () => {
  assert.deepEqual(mastToll('3rd rate'), { divisor: 7, cap: 15 });
  assert.deepEqual(mastToll('Large frigate / razee'), { divisor: 10, cap: 10 });
  assert.deepEqual(mastToll('Brig'), { divisor: 20, cap: 5 });

  const input = checkOf([{ sail: [{ shot: 'ball', damage: 146 }] }], { rules: rules('Z.2.4') });
  const foreTopsail = { 'sail:1': 1 + sail('Fore topsail'), 'mast:1': 1 };
  assert.deepEqual(keys(damageCheckRollsNeeded(input, foreTopsail)), ['mastCrew:2', 'mastCrew:1']);
  const result = resolveDamageCheck(input, { ...foreTopsail, 'mastCrew:2': 41, 'mastCrew:1': 100 });
  assert.equal(result.crewKilled, 5 + 10);
  assert.equal(result.changes.gloire.crewCasualties, 15);
});

test('special damage: the opponent rolls once per Surrender Point lost to the hull (H.1.9)', () => {
  const input = checkOf([{ hull: 95 }], { ship: { ...frigate, guns: [] } });
  const [roll] = damageCheckRollsNeeded(input);
  assert.deepEqual([roll.key, roll.die, roll.byOpponent], ['special:1', 100, true]);
  const after = (value, ids = []) => resolveDamageCheck({ ...input, rules: rules(...ids) }, { 'special:1': value });

  assert.deepEqual(after(3).effects, ['rudder']);
  assert.equal(after(3).changes.gloire.rudderLost, true);
  assert.equal(after(3).changes.gloire.surrenderPoints, 7);
  assert.equal(after(5).changes.gloire.wheelLost, true);
  assert.equal(after(5).changes.gloire.surrenderPoints, 8);
  assert.deepEqual(after(6).effects, []);
  assert.equal(after(1).startsFire, false);
  assert.equal(after(1).changes.gloire.fires, undefined);

  const fire = after(1, ['H.1.9']);
  assert.equal(fire.startsFire, true);
  assert.equal(fire.changes.gloire.fires.length, 1);
  assert.equal(fire.changes.gloire.surrenderPoints, 8);

  const rudderless = { ...input, state: { ...input.state, rudderLost: true } };
  assert.equal(resolveDamageCheck(rudderless, { 'special:1': 2 }).changes.gloire.surrenderPoints, 9);
});

test('at 0 Surrender Points the ship must strike (G.1.6)', () => {
  const input = checkOf([{ hull: 100 }], { ship: { ...frigate, guns: [] }, state: { surrenderPoints: 1 } });
  const result = resolveDamageCheck(input, { 'special:1': 3 });
  assert.equal(result.changes.gloire.surrenderPoints, 0);
  assert.equal(result.mustStrike, true);
  assert.match(result.summary, /must strike/);
  assert.equal(resolveDamageCheck(checkOf([])).mustStrike, false);
});

test('sinking from 80% of the HVN: two d10 added give the turns afloat (P.8)', () => {
  const ship = { ...frigate, guns: [] };
  const below = checkOf([{ hull: 19 }], { ship, state: { hullDamage: 1500 } });
  assert.deepEqual(damageCheckRollsNeeded(below), []);
  assert.equal(resolveDamageCheck(below).isSinking, false);

  const input = checkOf([{ hull: 20 }], { ship, state: { hullDamage: 1500 } });
  assert.deepEqual(keys(damageCheckRollsNeeded(input)), ['special:1', 'sinking:1', 'sinking:2']);
  assert.equal(damageCheckRollsNeeded(input).at(-1).die, 10);
  const result = resolveDamageCheck(input, { 'special:1': 50, 'sinking:1': 10, 'sinking:2': 3 });
  assert.equal(result.isSinking, true);
  assert.equal(result.changes.gloire.sinksOnTurn, 4 + 13);

  const state = stateAfter(input, result);
  assert.deepEqual(resolveEndOfTurn({ ship, state, time: { turn: 16, phase: 5 } }).changes, {});
  assert.deepEqual(resolveEndOfTurn({ ship, state, time: { turn: 17, phase: 5 } }).changes, { gloire: { status: 'Sunk' } });
  assert.deepEqual(damageCheckRollsNeeded({ ...input, state: { ...state, pendingDamage: [damagePacket({ hull: 1 })] } }), []);
});

test('stern-rake critical: rudder, wheel, officer or two guns of the rear arc (Z.6.3, Q22)', () => {
  const ship = { ...frigate, guns: [...frigate.guns, guns(1, 9, { position: 'stern' })] };
  const rake = { side: 'stern', rake: 'stern' };
  const input = checkOf([rake, rake], { ship, rules: rules('Z.6', 'Z.1') });
  assert.deepEqual(keys(damageCheckRollsNeeded(input)), ['sternCritical:1', 'sternCritical:2']);
  assert.deepEqual(damageCheckRollsNeeded({ ...input, rules: rules() }), []);

  const result = resolveDamageCheck(input, { 'sternCritical:1': 5, 'sternCritical:2': 12 });
  assert.deepEqual(result.effects, ['rudder', 'officer']);
  assert.equal(result.changes.gloire.surrenderPoints, 8);
  assert.equal(result.changes.gloire.officerRecoveryTurns.length, 1);

  const dismount = { 'sternCritical:1': 100, 'sternCritical:2': 15 };
  const [side] = damageCheckRollsNeeded(input, dismount);
  assert.equal(side.key, 'rakeGunSide:2:2');
  assert.match(side.label, /1–50 port, 51–100 starboard/);
  const guns2 = resolveDamageCheck(input, { ...dismount, 'rakeGunSide:2:2': 51, 'rakeGunType:2:2': 100 });
  assert.deepEqual(guns2.gunsLost, [{ side: 'stern', group: 3, label: '9#' }, { side: 'starboard', group: 2, label: '36#c' }]);
});

test('stern-rake critical: an impossible effect is re-rolled three times, then picked at random (Z.6.3)', () => {
  const input = checkOf([{ side: 'stern', rake: 'stern' }], { rules: rules('Z.6'), state: { rudderLost: true } });
  assert.deepEqual(keys(damageCheckRollsNeeded(input, { 'sternCritical:1': 1 })), ['sternCritical:1:reroll1']);
  const rerolled = resolveDamageCheck(input, { 'sternCritical:1': 1, 'sternCritical:1:reroll1': 7 });
  assert.deepEqual(rerolled.effects, ['wheel']);
  assert.equal(rerolled.complete, true);

  const stubborn = {
    'sternCritical:1': 1, 'sternCritical:1:reroll1': 2, 'sternCritical:1:reroll2': 3, 'sternCritical:1:reroll3': 4,
  };
  const [pick] = damageCheckRollsNeeded(input, stubborn);
  assert.deepEqual([pick.key, pick.die], ['sternCritical:1:pick', 2]);
  assert.match(pick.label, /1 wheel shot away, 2 2 guns dismounted/);
  assert.deepEqual(resolveDamageCheck(input, { ...stubborn, 'sternCritical:1:pick': 1 }).effects, ['wheel']);
});

test('bow-rake critical: on 1–3 the jib and its section go (Z.6.4)', () => {
  const input = checkOf([{ side: 'bow', rake: 'bow' }], { rules: rules('Z.6') });
  assert.deepEqual(keys(damageCheckRollsNeeded(input)), ['bowCritical:1']);
  const result = resolveDamageCheck(input, { 'bowCritical:1': 3 });
  assert.deepEqual(result.sailsLost, [sail('Jib')]);
  assert.deepEqual(result.mastsLost, []);
  assert.equal(result.surrenderPointsLost, 0);
  assert.deepEqual(resolveDamageCheck(input, { 'bowCritical:1': 4 }).sailsLost, []);
});

test('the check consumes the pending damage, reports only changed fields and never changes its input', () => {
  const input = checkOf([
    { side: 'port', hull: 30, crew: 9, casualties: 4, sail: [{ shot: 'ball', damage: 20 }], isWaterlineHit: true },
  ]);
  const before = JSON.stringify(input.state);
  const result = resolveDamageCheck(input);
  assert.equal(JSON.stringify(input.state), before);
  assert.deepEqual(result.changes.gloire, {
    hullDamage: 30, sailDamage: 20, crewDamage: 9, pendingDamage: [], crewCasualties: 4, waterlineHits: 1,
  });
  assert.equal(result.summary, 'Gloire damage check: no loss');
  assert.ok(result.working.every((line) => line.text && line.rule));
});

test('a plan without a mast diagram loses sections but leaves whole masts to the players', () => {
  const cutter = { ...frigate, className: 'Cutter', sails: 4, guns: [] };
  const input = checkOf([{ sail: [{ shot: 'ball', damage: 2000 }] }], { ship: cutter });
  const rolls = { 'sail:1': 1, 'mast:1': 1, 'sail:2': 1, 'mast:2': 1, 'sail:3': 1, 'mast:3': 1, 'mast:4': 1 };
  const result = resolveDamageCheck(input, rolls);
  assert.equal(result.complete, true);
  assert.deepEqual(result.mastsLost, []);
  assert.equal(result.surrenderPointsLost, 0);
  assert.ok(result.working.some((line) => line.text.includes('by hand')));
  assert.equal(isDismasted(cutter, stateAfter(input, result)), true);
});

test('cutting wreckage free: d6, +2 inexperienced, +1 along the centre line (E.2.8)', () => {
  const state = stateOf(frigate, { wreckage: [{ mast: 'mainmast', fell: 'centre line' }, { mast: 'foremast', fell: 'port' }] });
  const input = { rules: rules(), time: { turn: 4, phase: 1 }, ship: frigate, state, mast: 'mainmast' };
  assert.deepEqual(wreckageClearingRollsNeeded(input).map(({ key, die }) => [key, die]), [['wreckage', 6]]);
  const result = resolveWreckageClearing(input, { wreckage: 4 });
  assert.equal(result.turnsLeft, 7);
  assert.deepEqual(result.changes.gloire.tasks, [{ type: 'clearWreckage', mast: 'mainmast', turnsLeft: 7 }]);
  const seasoned = { ...input, ship: { ...frigate, quality: 'experienced' }, mast: 'foremast' };
  assert.equal(resolveWreckageClearing(seasoned, { wreckage: 4 }).turnsLeft, 4);
  assert.throws(() => resolveWreckageClearing({ ...input, mast: 'mizzenmast' }, { wreckage: 1 }), /No wreckage/);
});

test('wheel repair and jury rig take 5 turns, 10 for an inexperienced crew (H.1.9, E.3.1)', () => {
  const lostMain = [4, 5, 6];
  const state = stateOf(frigate, { wheelLost: true, mastSectionsLost: lostMain });
  const input = { rules: rules(), time: { turn: 4, phase: 1 }, ship: frigate, state };
  assert.equal(resolveWheelRepairStart(input).turnsLeft, 10);
  assert.equal(resolveWheelRepairStart({ ...input, ship: { ...frigate, quality: 'experienced' } }).turnsLeft, 5);
  assert.throws(() => resolveWheelRepairStart({ ...input, state: stateOf(frigate) }), /not shot away/);

  const jury = resolveJuryRigStart({ ...input, mast: 'mainmast' });
  assert.deepEqual(jury.changes.gloire.tasks, [{ type: 'juryRig', mast: 'mainmast', turnsLeft: 10 }]);
  assert.throws(() => resolveJuryRigStart({ ...input, mast: 'foremast' }), /not lost/);
});

test('tasks advance at the end of each turn and take effect when done', () => {
  const state = stateOf(frigate, {
    wheelLost: true,
    wreckage: [{ mast: 'mainmast', fell: 'port' }],
    tasks: [
      { type: 'repairWheel', mast: null, turnsLeft: 2 },
      { type: 'clearWreckage', mast: 'mainmast', turnsLeft: 1 },
      { type: 'juryRig', mast: 'mainmast', turnsLeft: 1 },
    ],
  });
  const first = resolveEndOfTurn({ ship: frigate, state, time: { turn: 4, phase: 5 } });
  assert.deepEqual(first.changes.gloire, {
    tasks: [{ type: 'repairWheel', mast: null, turnsLeft: 1 }], wreckage: [], juryRiggedMasts: ['mainmast'],
  });
  const second = progressTasks({ ...state, ...first.changes.gloire });
  assert.deepEqual(second.fields, { tasks: [], wheelLost: false });
  assert.deepEqual(resolveEndOfTurn({ ship: frigate, state: stateOf(frigate), time: { turn: 4, phase: 5 } }).changes, {});
});

test('from three waterline hits the ship checks for sinking each turn: d100 ≤ hits × 5 (Z.5.4)', () => {
  const afloat = { ship: frigate, state: stateOf(frigate, { waterlineHits: 2 }) };
  assert.deepEqual(waterlineSinkingRollsNeeded(afloat), []);
  const holed = { ship: frigate, state: stateOf(frigate, { waterlineHits: 3 }) };
  assert.deepEqual(waterlineSinkingRollsNeeded(holed).map(({ key, die }) => [key, die]), [['waterlineSinking', 100]]);
  assert.deepEqual(resolveWaterlineSinking(holed, { waterlineSinking: 15 }).changes, { gloire: { status: 'Sunk' } });
  assert.deepEqual(resolveWaterlineSinking(holed, { waterlineSinking: 16 }).changes, {});
});
