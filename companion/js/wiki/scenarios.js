// The wiki's scenarios (rules/data/scenarios.md) as ready-made games: ships with their side.
// A scenario is { id, title, isAmericanRevolution, ships: [ship template + side] }.

import { NATIONS } from '../../../shared/nations.js';
import { shipClass } from '../rules/ship-classes.js';

const NATION_IDS = { British: 'gb', French: 'fr', Spanish: 'es', American: 'us', Dutch: 'nl' };
const NAME_PREFIX_NATIONS = [['H.M.S.', 'gb'], ['U.S.S.', 'us'], ['U.S.', 'us']];
const CLASS_BY_TYPE = {
  Brig: 'Brig', Sloop: 'Sloop / corvette', 'Sloop*': 'Colonial trading sloop', Schooner: 'Schooner (single topsail)',
};
// Rate by the number of guns in a ship's name, e.g. "Concorde (32)", for tables without a Type column.
const CLASS_BY_GUNS = [[100, '1st rate'], [90, '2nd rate'], [60, '3rd rate'], [48, '4th rate'], [28, '5th rate'], [20, '6th rate']];
const SMALLEST_CLASS = 'Sloop / corvette';
const AMERICAN_REVOLUTION_HEADING = 'American Revolution';
const NOTE_IN_PARENTHESES = /\s*\([^()]*\)/g;
const GUN_GROUP = /(\d+)-(\d+)#(c?)/;

export function parseScenarios(body) {
  let isAmericanRevolution = false;
  return body.split(/^(?=##+ )/m).flatMap((section) => {
    const heading = section.match(/^##+ (.+)$/m)?.[1] ?? '';
    if (/^## /.test(section)) isAmericanRevolution = heading.includes(AMERICAN_REVOLUTION_HEADING);
    return scenariosIn(heading, tablesIn(section), isAmericanRevolution);
  });
}

/** Tables with a Nation column are one scenario each; tables without one are the two sides of a scenario. */
function scenariosIn(heading, tables, isAmericanRevolution) {
  if (tables.length === 0) return [];
  const scenario = (title, ships) => ({ id: title, title, isAmericanRevolution, ships: ships.map(withId(title)) });
  if (tables[0].header.includes('Nation')) {
    return tables.map((table, index) => scenario(
      tables.length > 1 ? `${heading} (${index + 1})` : heading, sidesByNation(table.rows.map(shipFrom))));
  }
  return [scenario(heading, tables.flatMap((table, side) => table.rows.map(shipFrom).map((ship) => ({ ...ship, side }))))];
}

const withId = (title) => (ship, index) => ({ ...ship, id: `scenario/${title}/${index}` });

/** The nation of the first ship is side 0; every other nation is side 1. */
function sidesByNation(ships) {
  return ships.map((ship) => ({ ...ship, side: ship.nation === ships[0].nation ? 0 : 1 }));
}

function tablesIn(section) {
  const tables = [];
  let current = null;
  for (const line of section.split('\n')) {
    if (!line.startsWith('|')) { current = null; continue; }
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells[0] === 'Ship') { current = { header: cells, rows: [] }; tables.push(current); }
    else if (current && !/^-+$/.test(cells[0])) current.rows.push(Object.fromEntries(current.header.map((name, i) => [name, cells[i]])));
  }
  return tables;
}

function shipFrom(row) {
  const nation = nationOf(row);
  const className = classOf(row);
  return {
    name: row.Ship.replace(NOTE_IN_PARENTHESES, ''),
    nation: nation.id,
    service: nation.napoleonic[0][0],
    className,
    tonnage: Number(row.HVN) / 2,
    crew: Number(row.Crew),
    quality: nation.experienced ? 'experienced' : 'inexperienced',
    sails: shipClass(className).sails,
    guns: gunsFrom(row.Guns),
  };
}

function nationOf(row) {
  const named = Object.keys(NATION_IDS).find((name) => row.Nation?.startsWith(name));
  const id = named ? NATION_IDS[named] : NAME_PREFIX_NATIONS.find(([prefix]) => row.Ship.startsWith(prefix))[1];
  return NATIONS.find((nation) => nation.id === id);
}

function classOf(row) {
  if (row.Type) {
    const [type] = row.Type.split(' (');
    return CLASS_BY_TYPE[type] ?? type;
  }
  const inName = row.Ship.match(/\((\d+|Sloop)\)/)?.[1];
  if (inName === 'Sloop') return SMALLEST_CLASS;
  const guns = Number(inName);
  return CLASS_BY_GUNS.find(([atLeast]) => guns >= atLeast)?.[1] ?? SMALLEST_CLASS;
}

/** "26-12#, 10-24#c" as gun groups. An odd gun cannot be split between the broadsides: it is a bow chaser. */
function gunsFrom(text) {
  return text.replace(NOTE_IN_PARENTHESES, '').split(',').flatMap((part) => {
    const [, count, pounds, carronade] = part.match(GUN_GROUP);
    const group = (guns, position) => (
      { count: guns, pounds: Number(pounds), carronade: carronade === 'c', position, lowerDeck: false });
    const paired = Number(count) - (Number(count) % 2);
    return [paired > 0 && group(paired, 'broadside'), Number(count) % 2 === 1 && group(1, 'bow')].filter(Boolean);
  });
}
