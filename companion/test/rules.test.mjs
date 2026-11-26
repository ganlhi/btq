import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { PRESETS } from '../../shared/options.js';
import '../vendor/markdown-it.min.js';
import { adjust, canUndo, currentTurn, endTurn, shipStates, undo } from '../js/rules/game.js';
import { gameNameFromShips, sideNamesFromNations } from '../js/rules/naming.js';
import {
  ALWAYS_ON, appliedLookup, appliedRuleIds, chosenOption, emptySelection, withChoice, withPreset, withToggle,
} from '../js/rules/rule-selection.js';
import { SHIP_CLASSES, sailNames } from '../js/rules/ship-classes.js';
import { damageReadout, gunsBySide, shipStats } from '../js/rules/ship-stats.js';
import { preBattleDeductions } from '../js/rules/surrender.js';
import { INDEX_PAGE, parseLocation, parsePage, resolveLink, tableOfContents, wikiRenderer } from '../js/wiki/pages.js';
import { CHOICES } from '../../shared/options.js';

const wiki = (path) => readFileSync(new URL(`../../rules/${path}`, import.meta.url), 'utf8');

const tableRows = (markdown) => markdown.split('\n')
  .filter((line) => line.startsWith('|') && !line.startsWith('|---'))
  .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));

const gloire = {
  id: 'gloire', name: 'Gloire', nation: 'fr', service: 'Republican Navy 1792–1801', className: '5th rate',
  tonnage: 951, crew: 300, sails: 10, startingSurrenderPoints: 10,
  guns: [
    { count: 26, pounds: 12, carronade: false, position: 'broadside' },
    { count: 10, pounds: 6, carronade: false, position: 'broadside' },
    { count: 4, pounds: 36, carronade: true, position: 'broadside' },
  ],
};

test('ship classes match the wiki class lookup', () => {
  const section = wiki('data/ship-types.md').split('## Class lookup\n')[1].split('\nNotes:')[0];
  const expected = tableRows(section).slice(1)
    .map(([name, agility, sails, , , , , rigging]) => [name, agility, sails, rigging]);
  const actual = SHIP_CLASSES
    .map(({ name, agility, sails, rigging }) => [name, String(agility), String(sails), rigging ?? '—']);
  assert.deepEqual(actual, expected);
});

test('sail plans: the wiki names the ship rig and the brig, others are numbered', () => {
  assert.equal(sailNames(10).length, 10);
  assert.equal(sailNames(7).at(-1), 'Driver');
  assert.deepEqual(sailNames(2), ['Sail 1', 'Sail 2']);
});

test('PVN of the Gloire with the Republican modifier (B.5.1, DISC-17)', () => {
  const stats = shipStats(gloire);
  assert.equal(stats.hvn, 1902);
  assert.equal(stats.broadside, 222);
  assert.equal(stats.pvn, 79884);
});

test('GDN and SVN follow the worked examples (B.2.1, B.4.1)', () => {
  const frigate = { ...gloire, tonnage: 950, guns: [
    { count: 26, pounds: 12, carronade: false, position: 'broadside' },
    { count: 8, pounds: 8, carronade: false, position: 'broadside' },
    { count: 4, pounds: 36, carronade: true, position: 'broadside' },
  ] };
  assert.equal(shipStats(frigate).gdn, 50);
  const brig = { ...gloire, className: 'Brig', tonnage: 318.5, sails: 7 };
  assert.equal(shipStats(brig).svn, 70);
});

test('an unarmed ship has no GDN', () => {
  assert.equal(shipStats({ ...gloire, guns: [] }).gdn, null);
});

test('guns by side: broadside groups split in two, chasers stay at their end', () => {
  const ship = { ...gloire, guns: [
    { count: 28, pounds: 18, carronade: false, position: 'broadside' },
    { count: 2, pounds: 9, carronade: false, position: 'bow' },
  ] };
  assert.deepEqual(gunsBySide(ship), { port: [14, 0], starboard: [14, 0], bow: [0, 2], stern: [0, 0] });
});

test('damage readout counts complete multiples only (G.1)', () => {
  const stats = shipStats(gloire);
  const readout = damageReadout(stats, { hullDamage: 446, sailDamage: 150 });
  assert.equal(readout.surrenderPointsLostToHull, 4);
  assert.equal(readout.gunsLost, 9);
  assert.equal(readout.sailsLost, 1);
  assert.equal(readout.isSinking, false);
  assert.equal(damageReadout(stats, { hullDamage: 1522, sailDamage: 0 }).isSinking, true);
});

test('single ship action: the smaller ship loses by the H.1.5 table', () => {
  const duel = (larger, smaller) => preBattleDeductions([[{ id: 'a', pvn: larger }], [{ id: 'b', pvn: smaller }]], false);
  assert.deepEqual(duel(2600, 800), [{ id: 'b', lost: 6, rule: 'H.1.5', ratio: 3.25 }]);
  assert.deepEqual(duel(1000, 1000), []);
  assert.equal(duel(1100, 1000)[0].lost, 3);
  assert.equal(duel(7000, 1000)[0].lost, 10);
});

test('several ships: core penalises only an unsupported ship (H.1.6)', () => {
  const lone = [{ id: 'lone', pvn: 100 }];
  const pair = [{ id: 'x', pvn: 200 }, { id: 'y', pvn: 150 }];
  assert.deepEqual(preBattleDeductions([lone, pair], false), [{ id: 'lone', lost: 5, rule: 'H.1.6', ratio: 3.5 }]);
  const weakPair = [{ id: 'p', pvn: 50 }, { id: 'q', pvn: 50 }];
  assert.deepEqual(preBattleDeductions([weakPair, pair], false), []);
});

test('several ships with Z.12: every ship of the weaker side loses by side totals', () => {
  const weak = [{ id: 'p', pvn: 50 }, { id: 'q', pvn: 50 }];
  const strong = [{ id: 'x', pvn: 200 }, { id: 'y', pvn: 150 }];
  const deductions = preBattleDeductions([weak, strong], true);
  assert.deepEqual(deductions.map(({ id, lost, rule }) => [id, lost, rule]), [['p', 3, 'Z.12.2'], ['q', 3, 'Z.12.2']]);
});

test('a side worth nothing is not penalised', () => {
  assert.deepEqual(preBattleDeductions([[{ id: 'm', pvn: 0 }], [{ id: 'x', pvn: 500 }]], false), []);
});

test('D.6.9 is always selected and cannot be switched off', () => {
  assert.deepEqual(emptySelection(), [ALWAYS_ON]);
  assert.deepEqual(withToggle(emptySelection(), ALWAYS_ON, false), [ALWAYS_ON]);
  assert.ok(withPreset([], PRESETS[0]).includes(ALWAYS_ON));
});

test('a choice holds one option; a preset leaves choices alone', () => {
  const lowFire = CHOICES.find((choice) => choice.title === 'Low fire going high');
  const d6 = withChoice(emptySelection(), lowFire, 'H.2');
  const d100 = withChoice(d6, lowFire, 'H.2.1');
  assert.equal(chosenOption(d100, lowFire), 'H.2.1');
  assert.ok(!d100.includes('H.2'));
  assert.equal(chosenOption(withChoice(d100, lowFire, null), lowFire), null);
  assert.ok(withPreset(d100, PRESETS[1]).includes('H.2.1'));
});

test('applied rules drop options that cannot apply', () => {
  const selection = withToggle(emptySelection(), 'Z.9', true);
  assert.ok(!appliedRuleIds(selection).includes('Z.9'));
  assert.ok(appliedRuleIds(withToggle(selection, 'M', true)).includes('Z.9'));
});

test('a game replays its events into each ship log', () => {
  const start = { rules: [], wind: { strength: 'Gentle breeze', from: 0 }, ships: [{ ...gloire, heading: 0 }], events: [] };
  const hit = adjust(start, 'gloire', { hullDamage: 120, surrenderPoints: 9 }, 'first broadside');
  const state = shipStates(hit).gloire;
  assert.equal(state.hullDamage, 120);
  assert.equal(state.surrenderPoints, 9);
  assert.equal(state.sailDamage, 0);
  assert.equal(hit.events[0].summary, 'Gloire: Hull damage 0 → 120, Surrender Points 10 → 9 (first broadside)');
});

test('undo stops at the start of the current turn', () => {
  const start = { rules: [], wind: { strength: 'Gentle breeze', from: 0 }, ships: [{ ...gloire, heading: 0 }], events: [] };
  assert.equal(canUndo(start), false);
  const turnTwo = endTurn(adjust(start, 'gloire', { hullDamage: 120 }));
  assert.equal(currentTurn(turnTwo), 2);
  assert.equal(canUndo(turnTwo), false);
  assert.equal(undo(turnTwo), turnTwo);
  const later = adjust(turnTwo, 'gloire', { hullDamage: 200 });
  assert.equal(shipStates(undo(later)).gloire.hullDamage, 120);
});

// Rules browser

const renderWiki = wikiRenderer(globalThis.markdownit);
const wikiPage = (page) => parsePage(wiki(`${page}.md`));
const wikiPages = tableOfContents(wikiPage(INDEX_PAGE).body).flatMap((part) => part.pages).map((entry) => entry.page);
const pagesOnDisk = readdirSync(new URL('../../rules', import.meta.url), { recursive: true })
  .filter((file) => file.endsWith('.md')).map((file) => file.replace(/\.md$/, ''));

test('the table of contents lists every wiki page once', () => {
  assert.deepEqual([...wikiPages, INDEX_PAGE].sort(), pagesOnDisk.sort());
});

test('a link resolves against the page it is written in', () => {
  assert.equal(resolveLink('house-rules/movement', '../core/crew.md'), 'core/crew');
  assert.equal(resolveLink('house-rules/movement', 'index.md#catalogue'), 'house-rules/index#catalogue');
  assert.equal(resolveLink('house-rules/movement', '#turning-arcs-d25'), 'house-rules/movement#turning-arcs-d25');
  assert.deepEqual(parseLocation(''), { page: INDEX_PAGE, anchor: '' });
  assert.deepEqual(parseLocation('core/crew#m2'), { page: 'core/crew', anchor: 'm2' });
});

test('every link of the wiki leads to an existing page and heading', () => {
  const rendered = new Map(pagesOnDisk.map((page) => [page, renderWiki(page, wikiPage(page))]));
  const broken = [];
  for (const [page, pageHtml] of rendered) {
    for (const [, location] of pageHtml.matchAll(/data-wiki="([^"]+)"/g)) {
      const target = parseLocation(location);
      const targetHtml = rendered.get(target.page);
      const isFound = targetHtml && (!target.anchor || targetHtml.includes(`id="${target.anchor}"`));
      if (!isFound) broken.push(`${page} → ${location}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('house-rule headings show whether their rule is applied, only in a game', () => {
  const page = 'house-rules/movement';
  const inGame = renderWiki(page, wikiPage(page), appliedLookup(['D.6.9']));
  assert.match(inGame, /Always phased movement \(D\.6\.9\) <span class="pill ok">D\.6\.9 applied<\/span>/);
  assert.match(inGame, /Ramming \(K\.4\) <span class="pill">K\.4 not applied<\/span>/);
  assert.doesNotMatch(renderWiki(page, wikiPage(page)), /class="pill/);
  assert.doesNotMatch(renderWiki('core/movement', wikiPage('core/movement'), appliedLookup(['D.2.1'])), /class="pill/);
});

test('a game is named from the ships of each side', () => {
  assert.equal(gameNameFromShips([['Phoebe'], ['Gloire', 'Bellone']]), 'Phoebe vs Gloire and Bellone');
  assert.equal(gameNameFromShips([['Victory', 'Temeraire', 'Neptune'], ['Bucentaure']]), 'Victory and 2 others vs Bucentaure');
});

test('sides are named after the nations of their ships', () => {
  assert.deepEqual(sideNamesFromNations([['Great Britain'], ['France', 'France', 'Spain']]), ['Great Britain', 'France and Spain']);
  assert.deepEqual(sideNamesFromNations([['France'], []]), ['France', 'Side 2']);
  assert.deepEqual(sideNamesFromNations([['France'], ['France']]), ['France 1', 'France 2']);
});
