import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initialBoardingState } from '../js/rules/boarding-state.js';
import {
  assessCrewAllocation, assignableCrew, batteryManning, crewAllocationProblems, crewOnDuty, defaultCrewAllocation,
  initialCrewState, resolveCrewAssignment, sailingCrewRequired, speedWithCrew, turningPointsWithCrew,
} from '../js/rules/crew-assignment.js';
import { CREW_TASKS, gunCrew } from '../js/rules/crew-tables.js';
import { SIDES } from '../js/rules/ship-stats.js';

const wiki = (path) => readFileSync(new URL(`../../rules/${path}`, import.meta.url), 'utf8');

const tableRows = (markdown) => markdown.split('\n')
  .filter((line) => line.startsWith('|') && !line.startsWith('|---'))
  .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));

const rules = (...ids) => new Set(['M', ...ids]);
const ASSIGNMENT = rules();
const SLIDING = rules('Z.9');
const turn = (number) => ({ turn: number, phase: 1 });

// HVN 1344: 112 hands to sail (45 under P.4.1); 14 eighteen-pounders a side need 112 men.
const frigate = {
  id: 'phoebe', name: 'Phoebe', nation: 'gb', service: 'Royal Navy, Bombay Marine', className: '5th rate',
  tonnage: 672, crew: 300, quality: 'experienced', sails: 10, side: 0,
  guns: [
    { count: 28, pounds: 18, carronade: false, position: 'broadside' },
    { count: 2, pounds: 9, carronade: false, position: 'bow' },
  ],
};

const freshState = (changes = {}) => ({
  ...initialBoardingState(), ...initialCrewState(), fires: [], fireParty: false, tasks: [],
  gunsLost: Object.fromEntries(SIDES.map((side) => [side, frigate.guns.map(() => 0)])),
  ...changes,
});

const inputOf = (ruleSet, changes = {}, number = 1) => (
  { ship: frigate, state: freshState(changes), damageCasualties: 0, time: turn(number), rules: ruleSet });

const stationed = (stations, ruleSet = ASSIGNMENT, changes = {}) => inputOf(ruleSet, { crewStations: stations, ...changes });

const stationOf = (assessment, id) => assessment.stations.find((station) => station.id === id);

test('gun crews match the wiki tables (M.3.1, Z.13.2)', () => {
  const core = wiki('core/crew.md').split('**M.3.1**')[1].split('- **M.3.2**')[0];
  for (const [longGuns, longCrew, carronades, carronadeCrew] of tableRows(core).slice(1)) {
    for (const pounds of longGuns.match(/\d+/g)) {
      assert.equal(gunCrew({ pounds: Number(pounds), carronade: false }), Number(longCrew), `${pounds}#`);
    }
    for (const pounds of carronades.match(/\d+/g) ?? []) {
      assert.equal(gunCrew({ pounds: Number(pounds), carronade: true }), Number(carronadeCrew), `${pounds}#c`);
    }
  }
  const house = wiki('house-rules/crew-casualties-and-assignment.md').split('(Z.13.2)')[1].split('### Other duties')[0];
  for (const [longGun, longCrew, carronade, carronadeCrew] of tableRows(house).slice(1)) {
    const pounds = longGun.startsWith('½') ? 0.5 : Number.parseInt(longGun, 10);
    assert.equal(gunCrew({ pounds, carronade: false }), Number(longCrew), longGun);
    if (carronade) assert.equal(gunCrew({ pounds: Number.parseInt(carronade, 10), carronade: true }), Number(carronadeCrew));
  }
});

test('calibres between the rows of the table take the crew of their bracket (M.3.1)', () => {
  assert.equal(gunCrew({ pounds: 32, carronade: false }), 12);
  assert.equal(gunCrew({ pounds: 2, carronade: false }), 3);
  assert.equal(gunCrew({ pounds: 36, carronade: true }), 4);
});

test('crew required for the tasks of M.2', () => {
  const men = (id, ship = frigate) => CREW_TASKS.find((task) => task.id === id).men(ship);
  const seventyFour = { ...frigate, guns: [{ count: 74, pounds: 32, carronade: false, position: 'broadside' }] };
  const brig = { ...frigate, guns: [{ count: 18, pounds: 6, carronade: false, position: 'broadside' }] };
  assert.equal(men('changeSail'), 114);
  assert.equal(men('changeSail', seventyFour), 90);
  assert.equal(men('anchorWork'), 60);
  assert.equal(men('kedging'), 75);
  assert.equal(men('kedging', brig), 120);
  assert.equal(men('kedging', seventyFour), null);
  assert.equal(men('cutCable'), 15);
  assert.equal(men('scuttlingParty'), 20);
});

test('sailing crew: one man per 12 HVN, per 30 with the reduced crew (M.5.1, P.4.1)', () => {
  assert.equal(sailingCrewRequired(frigate, ASSIGNMENT), 112);
  assert.equal(sailingCrewRequired(frigate, rules('P.4.1')), 45);
});

test('men to assign leave out casualties, prizes, fires and repairs (I.2.2, M.2, Z.11.5)', () => {
  assert.equal(assignableCrew(inputOf(ASSIGNMENT)).men, 300);
  const busy = {
    ...inputOf(ASSIGNMENT, {
      crewLost: 10, prizeCrewSent: 20, fires: [{ id: 1, age: 1 }, { id: 2, age: 1 }], fireParty: true,
      tasks: [
        { type: 'clearWreckage', mast: 'Main', turnsLeft: 2 }, { type: 'juryRig', mast: 'Fore', turnsLeft: 4 },
        { type: 'repairWheel', mast: null, turnsLeft: 3 },
      ],
    }),
    damageCasualties: 30,
  };
  // 300 − 30 − 10 − 20 = 240 fit; 2 fires × 30, fire party 45, wreckage 60, jury rig 60.
  const { men, working } = assignableCrew(busy);
  assert.equal(men, 240 - 60 - 45 - 60 - 60);
  assert.match(working.at(-1).text, /240 − 225 = 15/);
});

test('default stations: the sailing crew first, then each battery in turn (P.4)', () => {
  assert.deepEqual(defaultCrewAllocation(inputOf(ASSIGNMENT), ASSIGNMENT),
    { sailing: 112, port: 112, starboard: 76, bow: 0 });
});

test('an allocation must fit the men and the stations of the ship', () => {
  const problems = (allocation, ruleSet = ASSIGNMENT) => crewAllocationProblems({ ...inputOf(ruleSet), allocation });
  assert.deepEqual(problems({ sailing: 112, port: 112, starboard: 76 }), []);
  assert.match(problems({ sailing: 200, port: 112 })[0], /312 men assigned; Phoebe has 300/);
  assert.match(problems({ stern: 10 })[0], /no station stern/);
  assert.match(problems({ sailing: 1.5 })[0], /whole number/);
  assert.match(problems({ sailing: 112 }, new Set())[0], /crew assignment \(M\)/);
  assert.throws(() => resolveCrewAssignment({ ...inputOf(ASSIGNMENT), allocation: { sailing: 301 } }));
});

test('what a shortage costs under the core bands (M.3.3, M.5.2)', () => {
  const allocation = { sailing: 84, port: 112, starboard: 56, bow: 5 };
  const assessment = assessCrewAllocation({ ...inputOf(ASSIGNMENT), allocation });
  assert.equal(assessment.assignable, 300);
  assert.equal(assessment.idle, 43);
  assert.equal(stationOf(assessment, 'sailing').cost, 'speed 75%, turning points × 84 ÷ 112');
  assert.equal(stationOf(assessment, 'port').cost, null);
  assert.equal(stationOf(assessment, 'starboard').cost, '−50% to hit');
  assert.equal(stationOf(assessment, 'bow').cost, 'under half the gun crews: cannot fire');
  assert.equal(stationOf(assessment, 'bow').required, 12);
  assert.equal(stationOf(assessment, 'changeSail').cost, null);
});

test('core bands: 75% of a gun crew fires at −25%, half at −50%, fewer not at all (M.3.3)', () => {
  const manning = (men) => batteryManning({ ...stationed({ sailing: 112, port: men }), side: 'port' });
  assert.deepEqual(manning(112), { men: 112, required: 112, guns: [14, 0], hitPercent: 100, problem: null, line: null });
  assert.equal(manning(111).hitPercent, 75);
  assert.equal(manning(84).hitPercent, 75);
  assert.equal(manning(83).hitPercent, 50);
  assert.equal(manning(56).hitPercent, 50);
  assert.deepEqual(manning(56).guns, [14, 0]);
  assert.equal(manning(56).line.rule, 'M.3.3');
  assert.equal(manning(55).hitPercent, 0);
  assert.deepEqual(manning(55).guns, [0, 0]);
  assert.match(manning(55).problem, /Port guns: under half the gun crews: cannot fire/);
});

test('sliding scale: the wiki example, 78 men for 14 eighteen-pounders (Z.9)', () => {
  const manning = batteryManning({ ...stationed({ sailing: 112, port: 78 }, SLIDING), side: 'port' });
  assert.equal(manning.hitPercent, 70);
  assert.deepEqual(manning.guns, [9, 0]);
  assert.equal(manning.problem, null);
  assert.match(manning.line.text, /78 of 112 men, 30% short: 9 of 14 guns fully crewed/);
  assert.equal(manning.line.rule, 'Z.9');
});

test('sliding scale: half the crew short silences the battery; the heaviest guns are crewed first (Z.9)', () => {
  const silent = batteryManning({ ...stationed({ port: 56 }, SLIDING), side: 'port' });
  assert.equal(silent.hitPercent, 0);
  assert.match(silent.problem, /50% short: cannot fire/);

  const mixed = {
    ...frigate,
    guns: [
      { count: 4, pounds: 9, carronade: false, position: 'broadside' },
      { count: 4, pounds: 32, carronade: true, position: 'broadside' },
    ],
  };
  const state = freshState({ crewStations: { port: 12 } });
  const manning = batteryManning({ ship: mixed, state, damageCasualties: 0, side: 'port', time: turn(1), rules: SLIDING });
  // 2 × 6 + 2 × 4 = 20 men needed; 12 crew the two 32#c (8 men), 4 are too few for a 9#.
  assert.deepEqual(manning.guns, [0, 2]);
  assert.equal(manning.hitPercent, 60);
});

test('guns knocked out need no crew', () => {
  const gunsLost = { port: [4, 0], starboard: [0, 0], bow: [0, 0], stern: [0, 0] };
  const manning = batteryManning({ ...stationed({ port: 80 }, ASSIGNMENT, { gunsLost }), side: 'port' });
  assert.equal(manning.required, 80);
  assert.deepEqual(manning.guns, [10, 0]);
  assert.equal(manning.hitPercent, 100);
});

test('core sailing bands: 75% of the hands give 75% of the speed, fewer than half none (M.5.2)', () => {
  const speed = (men) => speedWithCrew(153, stationed({ sailing: men })).value;
  assert.deepEqual(speedWithCrew(153, stationed({ sailing: 112 })), { value: 153, line: null });
  assert.equal(speed(84), 115);
  assert.equal(speed(83), 77);
  assert.equal(speed(56), 77);
  assert.equal(speed(55), 0);
  assert.equal(speedWithCrew(153, stationed({ sailing: 84 })).line.rule, 'M.5.2');
});

test('core turning: the points shrink with the share of the sailing crew present (P.4 example)', () => {
  // The printed example: 3 men of 18 turn 10 points into 1.7, here rounded to the nearest point.
  const schooner = { ...frigate, tonnage: 105, crew: 21 };
  const state = freshState({ crewStations: { sailing: 3 } });
  const result = turningPointsWithCrew(10, { ship: schooner, state, damageCasualties: 0, time: turn(1), rules: ASSIGNMENT });
  assert.equal(result.value, 2);
  assert.equal(result.line.rule, 'P.4');
  assert.deepEqual(turningPointsWithCrew(8, stationed({ sailing: 112 })), { value: 8, line: null });
});

test('sliding scale: −10% of speed and turning per full 10% short (Z.9)', () => {
  const speed = (men) => speedWithCrew(153, stationed({ sailing: men }, SLIDING)).value;
  const turning = (men) => turningPointsWithCrew(8, stationed({ sailing: men }, SLIDING)).value;
  // 102 of 112: 8% short, nothing lost. 78: 30% short. 12: 89% short. 11: 90% short, she drifts.
  assert.deepEqual(speedWithCrew(153, stationed({ sailing: 102 }, SLIDING)), { value: 153, line: null });
  assert.equal(speed(78), 108);
  assert.equal(turning(78), 5);
  assert.equal(speed(12), 31);
  assert.equal(turning(12), 1);
  assert.equal(speed(11), 0);
  assert.equal(turning(11), 0);
  assert.equal(speedWithCrew(153, stationed({ sailing: 78 }, SLIDING)).line.rule, 'Z.9');
});

test('the first stations are manned at once; men who move later do no duty that turn (M.3.2, M.4)', () => {
  const first = resolveCrewAssignment({ ...inputOf(ASSIGNMENT), allocation: { sailing: 112, port: 112 } });
  const stations = first.changes.phoebe.crewStations;
  assert.deepEqual(stations, {
    sailing: 112, port: 112, starboard: 0, bow: 0, changeSail: 0, anchorWork: 0, kedging: 0, cutCable: 0, scuttlingParty: 0,
  });
  assert.equal(crewOnDuty(inputOf(ASSIGNMENT, first.changes.phoebe)).port, 112);

  const order = { ...inputOf(ASSIGNMENT, first.changes.phoebe, 2), allocation: { sailing: 112, port: 56, starboard: 112 } };
  const assessment = assessCrewAllocation(order);
  assert.equal(stationOf(assessment, 'starboard').onDuty, 0);
  assert.equal(stationOf(assessment, 'starboard').cost, 'under half the gun crews: cannot fire');
  assert.equal(stationOf(assessment, 'port').onDuty, 56);

  const second = resolveCrewAssignment(order);
  assert.ok(second.working.some((line) => line.rule === 'M.4.3' && /112 to Starboard guns/.test(line.text)));
  const moved = { ...first.changes.phoebe, ...second.changes.phoebe };
  assert.equal(crewOnDuty(inputOf(ASSIGNMENT, moved, 2)).starboard, 0);
  assert.equal(crewOnDuty(inputOf(ASSIGNMENT, moved, 2)).port, 56);
  assert.equal(crewOnDuty(inputOf(ASSIGNMENT, moved, 3)).starboard, 112);
});

test('an order that changes nothing changes nothing; a second order in the turn counts from the same start', () => {
  const stations = { sailing: 112, port: 112 };
  const first = resolveCrewAssignment({ ...inputOf(ASSIGNMENT), allocation: stations }).changes.phoebe;
  assert.deepEqual(resolveCrewAssignment({ ...inputOf(ASSIGNMENT, first, 2), allocation: stations }).changes, {});

  const toStarboard = resolveCrewAssignment(
    { ...inputOf(ASSIGNMENT, first, 2), allocation: { sailing: 112, starboard: 112 } }).changes.phoebe;
  const backToPort = resolveCrewAssignment(
    { ...inputOf(ASSIGNMENT, { ...first, ...toStarboard }, 2), allocation: stations }).changes.phoebe;
  assert.equal(crewOnDuty(inputOf(ASSIGNMENT, { ...first, ...toStarboard, ...backToPort }, 2)).port, 112);
});

test('a task takes the men of M.2; too few leave it undone', () => {
  const assessment = assessCrewAllocation({ ...inputOf(ASSIGNMENT), allocation: { sailing: 112, changeSail: 100 } });
  const changeSail = stationOf(assessment, 'changeSail');
  assert.equal(changeSail.required, 114);
  assert.equal(changeSail.isTask, true);
  assert.equal(changeSail.cost, 'too few men: not done this turn');
});

test('losses after the order shrink every station in proportion (as Z.7.1 does for the pools)', () => {
  const input = { ...stationed({ sailing: 100, port: 100, starboard: 100 }), damageCasualties: 150 };
  assert.deepEqual(crewOnDuty(input), { sailing: 50, port: 50, starboard: 50 });
});

test('a ship never given stations has the default ones', () => {
  assert.equal(batteryManning({ ...inputOf(ASSIGNMENT), side: 'starboard' }).men, 76);
});

test('without crew assignment nothing is read, changed or shown', () => {
  const core = new Set();
  const input = inputOf(core, { crewStations: { sailing: 1, port: 1 } });
  assert.equal(batteryManning({ ...input, side: 'port' }), null);
  assert.deepEqual(speedWithCrew(153, input), { value: 153, line: null });
  assert.deepEqual(turningPointsWithCrew(8, input), { value: 8, line: null });
});

test('balancing a short crew keeps her under way, then her batteries firing, then the least penalty', async () => {
  const { balancedCrewAllocation } = await import('../js/rules/crew-balance.js');
  const { assessCrewAllocation, assignableCrew } = await import('../js/rules/crew-assignment.js');
  const { gameState } = await import('../js/rules/game.js');
  // A brig needs 50 hands to sail and 28 at each broadside: 106 men.
  const brig = (crew) => ({
    id: 'a', name: 'Espoir', nation: 'gb', service: 'Royal Navy, Bombay Marine', className: 'Brig', tonnage: 300,
    crew, quality: 'experienced', sails: 7, side: 0, heading: 0, startingSurrenderPoints: 10,
    guns: [{ count: 14, pounds: 6, carronade: false, position: 'broadside', lowerDeck: false }],
  });
  const inputFor = (crew) => {
    const ship = brig(crew);
    const state = gameState({ rules: ['M'], wind: { strength: 'Gentle breeze', from: 0 }, ships: [ship], events: [] }).ships.a;
    return { ship, state, damageCasualties: 0, time: { turn: 2, phase: 1 }, rules: new Set(['M']) };
  };
  const stationsOf = (crew, allocation = {}) => {
    const input = inputFor(crew);
    const balanced = balancedCrewAllocation(input, allocation);
    const assessment = assessCrewAllocation({ ...input, allocation: balanced });
    assert.deepEqual(assessment.problems, []);
    assert.ok(assessment.assigned <= assignableCrew(input).men);
    return Object.fromEntries(assessment.stations.map((station) => [station.id, station]));
  };

  const fullyManned = stationsOf(110);
  assert.deepEqual(['sailing', 'port', 'starboard'].map((id) => fullyManned[id].cost), [null, null, null]);

  // 50 men cannot do everything: she keeps way on and one battery firing rather than both batteries and no way.
  const short = stationsOf(50);
  assert.ok(short.sailing.men >= 25);
  assert.ok(short.port.men >= 14 || short.starboard.men >= 14);

  const withTask = stationsOf(110, { changeSail: 30 });
  assert.equal(withTask.changeSail.men, 30);
});
