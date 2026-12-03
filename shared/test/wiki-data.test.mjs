import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { NATIONS, NBCF_TABLES } from '../nations.js';
import { SELECTABLE_OPTIONS } from '../options.js';
import {
  ALTERNATE_RANGES, ARCS, ARC_SHIFTS, BASE_ARCS, CARRONADE_RANGES, FLEET_RANGES, LONG_GUN_RANGES, MAX_ARC_POINTS, SHIP_CLASSES,
  SPEED_CHARTS, WINDS, arcLength, baseArc,
} from '../tables.js';

const wiki = (path) => readFileSync(new URL(`../../rules/${path}`, import.meta.url), 'utf8');

function sectionOf(markdown, heading) {
  const body = markdown.split(`${heading}\n`)[1];
  assert.ok(body, `heading not found: ${heading}`);
  return body.split(/\n#{1,4} /)[0];
}

const tableRows = (markdown) => markdown.split('\n')
  .filter((line) => line.startsWith('|') && !line.startsWith('|---'))
  .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));

const upperLimits = (cells) => cells.map((cell) => Number(cell.match(/–(\d+)/)[1]));

test('speed charts match the wiki', () => {
  const page = wiki('tables/sailing-speeds.md');
  for (const chart of SPEED_CHARTS) {
    const expected = tableRows(sectionOf(page, `## ${chart.title}`)).slice(1);
    assert.deepEqual(chart.rows.map((row, i) => [WINDS[i], ...row.map(String)]), expected, chart.title);
  }
  assert.equal(SPEED_CHARTS.length, 8);
});

test('gun ranges match the wiki', () => {
  const page = wiki('tables/gun-ranges.md');
  const expected = (heading, firstBand) => tableRows(sectionOf(page, heading)).slice(1)
    .map((row) => [row[0], ...upperLimits(row.slice(firstBand))]);
  assert.deepEqual(LONG_GUN_RANGES, expected('### Long guns', 2));
  assert.deepEqual(CARRONADE_RANGES, expected('### Carronades', 2));
  assert.deepEqual(ALTERNATE_RANGES, expected('## Alternate ranges (house rule Z.4)', 1));
  const fleet = tableRows(sectionOf(page, '## Fleet engagement ranges (P.10)')).slice(2);
  assert.deepEqual(FLEET_RANGES.map((row) => row.slice(1)), [1, 2].map((column) => upperLimits(fleet.map((row) => row[column]))));
});

test('boarding factors match the wiki', () => {
  const page = sectionOf(wiki('core/boarding.md'), '## N.B.C.F. table (I.3, as corrected by Z.10)');
  const rows = tableRows(page).slice(1);
  ['us', 'gb', 'fr', 'es', 'baltic', 'other'].forEach((key, i) => {
    const expected = rows.map((row) => row[i + 1].replace('–100', '+').split(' → '));
    assert.deepEqual(NBCF_TABLES[key].map(([band, factor]) => [band, String(factor)]), expected, key);
  });
});

test('every standard gunnery modifier of the wiki is on the sheet', () => {
  const rows = tableRows(sectionOf(wiki('tables/nationality-modifiers.md'), '### Standard game (F.9.1 / Z.14)'));
  const wikiValues = rows.filter((row) => /^\d/.test(row[2]) && row[1] !== '—').map((row) => Number(row[2]));
  const oldIslamicValue = '0.10';
  const sheetValues = NATIONS.flatMap((nation) => nation.napoleonic.map(([, value]) => value))
    .filter((value) => value !== oldIslamicValue).map(Number);
  assert.deepEqual(sheetValues.sort(), wikiValues.sort());
});

test('ship classes match the wiki class lookup', () => {
  const rows = new Map(tableRows(sectionOf(wiki('data/ship-types.md'), '## Class lookup')).map((row) => [row[0], row]));
  for (const name of ['1st rate', '2nd rate', '3rd rate', '4th rate', '5th rate', '6th rate', 'Xebec', 'Cutter']) {
    const { turn, sails, depth, rank, volley } = SHIP_CLASSES.find((shipClass) => shipClass.name === name);
    const [, wikiTurn, wikiSails, , wikiDepth, wikiRank, wikiVolley] = rows.get(name);
    assert.deepEqual([turn, sails, depth, rank, volley].map(String),
      [wikiTurn, wikiSails, wikiDepth.replace('—', '–'), wikiRank, wikiVolley], name);
  }
});

test('turning arcs match the wiki', () => {
  const page = wiki('house-rules/movement.md');
  const points = Array.from({ length: MAX_ARC_POINTS }, (_, index) => index + 1);
  assert.deepEqual(ARCS.map(([letter, radius]) => [letter, radius, ...points.map((count) => arcLength(count, radius))].map(String)),
    tableRows(sectionOf(page, '### Arcs')).slice(1));
  assert.deepEqual(BASE_ARCS, tableRows(sectionOf(page, '### Base letter')).slice(1));
  const shifts = tableRows(sectionOf(page, '### Shifts')).slice(1).map((row) => row[1].replace('−', '-').replace('+', ''));
  assert.deepEqual([...Object.values(ARC_SHIFTS).map(String), 'always K'], shifts);
});

test('every class of the wiki takes the base arc of its turning-points row', () => {
  const lookup = tableRows(sectionOf(wiki('data/ship-types.md'), '## Class lookup')).slice(1);
  const arcOf = (name) => { const row = lookup.find((entry) => entry[0] === name); return baseArc(name, Number(row[1])); };
  assert.deepEqual(['1st rate', '4th rate', '5th rate', '6th rate', 'Xebec', 'Cutter'].map(arcOf), ['H', 'G', 'F', 'F', 'E', 'B']);
});

test('every house rule of the wiki catalogue is selectable or deliberately left out', () => {
  const leftOut = ['D.1.4', 'E.2.3', 'L.4', 'Z.2.1', 'Z.10', 'Z.13', 'Z.15'];
  const printedAs = { 'F.4 💀': 'F.4', 'H.1.9 (01)': 'H.1.9' };
  const catalogue = tableRows(sectionOf(wiki('house-rules/index.md'), '## Catalogue')).slice(1)
    .map(([id]) => printedAs[id] ?? id).filter((id) => !leftOut.includes(id));
  const selectable = SELECTABLE_OPTIONS.map((option) => option.id);
  assert.deepEqual(catalogue.filter((id) => !selectable.includes(id)), []);
});
