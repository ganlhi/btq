import assert from 'node:assert/strict';
import test from 'node:test';
import { NATIONS } from '../../shared/nations.js';
import { CHOICES, TOGGLE_GROUPS, appliedRules, effectiveRules } from '../../shared/options.js';
import { buildSheet } from '../js/sheet/index.js';

const TOGGLE_IDS = TOGGLE_GROUPS.flatMap((group) => group.options.map((option) => option.id));
const CHOICE_IDS = CHOICES.flatMap((choice) => choice.options.map((option) => option.id)).filter(Boolean);
const PREREQUISITES = { 'P.4.1': ['M'], 'Z.9': ['M'] };

const sheetText = (ids, nations = NATIONS) => JSON.stringify(buildSheet(effectiveRules(new Set(ids)), nations));

for (const id of [...TOGGLE_IDS, ...CHOICE_IDS]) {
  test(`${id} changes the sheet`, () => {
    const prerequisites = PREREQUISITES[id] ?? [];
    assert.notEqual(sheetText([...prerequisites, id]), sheetText(prerequisites));
  });
}

test('every combination of two rules builds without holes', () => {
  const ids = [...TOGGLE_IDS, ...CHOICE_IDS];
  for (const first of ids) {
    for (const second of ids) {
      assert.doesNotMatch(sheetText([first, second, 'M']), /undefined|NaN|null,"rows":\[\]/, `${first} + ${second}`);
    }
  }
});

test('core sheet carries no optional-rule tag', () => {
  assert.doesNotMatch(sheetText([]), /\{[A-Z]\.?\d*[.\d]*\}/);
});

test('rules whose prerequisite is off are not applied', () => {
  assert.deepEqual(appliedRules(effectiveRules(new Set(['Z.9']))), []);
});

test('fleet engagement switches off alternate ranges', () => {
  assert.equal(effectiveRules(new Set(['P.9', 'Z.4'])).has('Z.4'), false);
});

test('enhanced raking replaces the standard multipliers', () => {
  assert.match(sheetText([]), /1\.10 bow, 1\.25 stern/);
  assert.match(sheetText(['Z.6']), /1\.25 bow, 1\.50 stern/);
  assert.doesNotMatch(sheetText(['Z.6']), /1\.10 bow/);
});

test('only the nations in play are listed', () => {
  const british = sheetText([], NATIONS.filter((nation) => nation.id === 'gb'));
  assert.match(british, /Royal Navy/);
  assert.doesNotMatch(british, /Spain|France:|Ottoman/);
});

test('distances convert to 1/700', () => {
  assert.match(sheetText(['A.2']), /Within 34 mm/);
});

test('turning arcs replace the core turning rules', () => {
  const arcs = sheetText(['D.2.5']);
  assert.doesNotMatch(arcs, /mm per point\. At most|Pivot at the stern|÷ 4|bow to wind/);
  assert.match(arcs, /5% of max towards the wind, 2\.5% away/);
  assert.match(arcs, /turning 50%, arc K/);
});

test('arc distances at 1/700 are worked from the converted radius, as on the official strips', () => {
  assert.match(sheetText(['D.2.5']), /\["F",71,14,28,42,56,70,84,98,112,125,139\]/);
  assert.match(sheetText(['D.2.5', 'A.2']), /\["F",122,24,48,72,96,119,143,167,191,/);
});

test('the 5% turn penalty yields to turning arcs only when they are applied', () => {
  assert.deepEqual([...effectiveRules(new Set(['D.2.1', 'D.2.5']))], ['D.2.5']);
  assert.deepEqual([...effectiveRules(new Set(['D.2.1', 'P.5']))], ['D.2.1', 'P.5']);
});
