import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { shipStats } from '../js/rules/ship-stats.js';
import { parsePage } from '../js/wiki/pages.js';
import { parseScenarios } from '../js/wiki/scenarios.js';

const page = parsePage(readFileSync(new URL('../../rules/data/scenarios.md', import.meta.url), 'utf8'));
const scenarios = parseScenarios(page.body);
const titled = (start) => scenarios.find((scenario) => scenario.title.startsWith(start));

test('every scenario of the wiki has ships on both sides', () => {
  assert.equal(scenarios.length, 14);
  for (const scenario of scenarios) {
    assert.deepEqual([...new Set(scenario.ships.map((ship) => ship.side))].sort(), [0, 1], scenario.title);
  }
});

test('a duel is read with its ships, classes, nations and guns', () => {
  const [milan, cleopatra] = titled('T.2').ships;
  assert.deepEqual([milan.name, milan.className, milan.nation, milan.tonnage, milan.crew, milan.side],
    ['Dame de Milan', '5th rate', 'fr', 1100, 350, 0]);
  assert.deepEqual(milan.guns.map((group) => [group.count, group.pounds, group.carronade]), [[26, 18, false], [20, 8, false]]);
  assert.deepEqual([cleopatra.name, cleopatra.nation, cleopatra.side], ['H.M.S. Cleopatra', 'gb', 1]);
  assert.deepEqual(cleopatra.guns.at(-1), { count: 10, pounds: 24, carronade: true, position: 'broadside', lowerDeck: false });
  assert.equal(shipStats(cleopatra).hvn, 1562);
});

test('a squadron action takes each table as a side, and odd guns as chasers', () => {
  const champlain = titled('T.6');
  assert.deepEqual(champlain.ships.map((ship) => ship.side), [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.deepEqual(champlain.ships.map((ship) => ship.nation), ['us', 'us', 'us', 'us', 'gb', 'gb', 'gb', 'gb']);
  const preble = champlain.ships[3];
  assert.equal(preble.className, 'Colonial trading sloop');
  assert.deepEqual(preble.guns.map((group) => [group.count, group.position]), [[6, 'broadside'], [1, 'bow']]);
});

test('American Revolution scenarios are marked and rated by their guns', () => {
  const first = titled('U.6.1');
  assert.equal(first.isAmericanRevolution, true);
  assert.equal(titled('T.1').isAmericanRevolution, false);
  assert.deepEqual(first.ships.map((ship) => ship.className), ['5th rate', '5th rate']);
  assert.equal(titled('U.6.2').ships[0].className, 'Sloop / corvette');
  assert.equal(titled('U.6.6').ships[1].guns.length, 2);
});
