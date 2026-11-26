// Guns knocked out in a damage check: which side, which type, and the gun's crew
// (rules/core/ship-statistics.md B.2, gaps Q4 and Q5; house rule B.2.2.1).

import { gunCrewCasualties, gunCrewRoll } from './damage-tables.js';
import { killCrew, note, pickByWeight } from './damage-run.js';
import { SIDES, gunLabel, gunsBySide } from './ship-stats.js';

const total = (counts) => counts.reduce((sum, count) => sum + count, 0);

/** Guns still mounted, per side and gun group. */
export function standingGuns(run) {
  const mounted = gunsBySide(run.ship);
  return Object.fromEntries(SIDES.map((side) => [
    side, mounted[side].map((count, group) => count - run.draft.gunsLost[side][group]),
  ]));
}

export const sidesWithGuns = (run) => SIDES.filter((side) => total(standingGuns(run)[side]) > 0);

/** `hullBySide` is the hull damage each side took in this check. */
export function loseGunsToHullDamage(run, hullBySide) {
  const { gdn } = run.stats;
  if (gdn === null) return;
  const lostSoFar = Math.floor(run.draft.hullDamage / gdn);
  const owed = lostSoFar - Math.floor(run.state.hullDamage / gdn);
  if (owed === 0) return;
  const { hullDamage } = run.draft;
  note(run, `guns lost = hull damage ${hullDamage} ÷ GDN ${gdn} = ${lostSoFar}, ${owed} of them new`, 'G.1.3');
  for (let gun = 1; gun <= owed; gun += 1) loseGunOnASideHit(run, gun, hullBySide);
}

function loseGunOnASideHit(run, gun, hullBySide) {
  const armed = sidesWithGuns(run);
  if (armed.length === 0) {
    note(run, `gun ${gun}: no gun left to lose`, 'G.1.3');
    return;
  }
  // Q4: among the sides hit, by the hull damage each took; a side without guns is left out.
  const hit = armed.filter((side) => hullBySide[side] > 0);
  const candidates = hit.length > 0
    ? hit.map((side) => ({ value: side, name: side, weight: hullBySide[side] }))
    : armed.map((side) => ({ value: side, name: side, weight: 1 }));
  const side = pickByWeight(run, candidates, { key: `gunSide:${gun}`, label: `Side losing gun ${gun}` });
  if (side === undefined) return;
  const group = knockOutGun(run, side, { key: `gunType:${gun}`, rule: 'G.1.3' });
  if (group !== undefined && run.rules.has('B.2.2.1')) rollGunCrewCasualties(run, gun, group);
}

/**
 * Knocks out one gun of `side`, its type rolled in proportion to the guns still mounted there (Q5).
 * Returns the gun group index, or undefined while the roll is missing.
 */
export function knockOutGun(run, side, { key, rule }) {
  const types = standingGuns(run)[side]
    .map((count, group) => ({ value: group, name: gunLabel(run.ship.guns[group]), weight: count }))
    .filter((type) => type.weight > 0);
  const group = pickByWeight(run, types, { key, label: `Gun type lost, ${side} side` });
  if (group === undefined) return undefined;
  run.draft.gunsLost[side][group] += 1;
  const label = gunLabel(run.ship.guns[group]);
  run.report.gunsLost.push({ side, group, label });
  note(run, `one ${label} knocked out, ${side}`, rule);
  return group;
}

function rollGunCrewCasualties(run, gun, group) {
  const label = gunLabel(run.ship.guns[group]);
  const crewRoll = gunCrewRoll(run.ship.guns[group]);
  const rolls = crewRoll.dice.map((die, index) => run.dice.roll({
    key: `gunCrew:${gun}:${index + 1}`, label: `Casualties among the crew of the ${label}, gun ${gun}`, die,
  }));
  if (rolls.includes(undefined)) return;
  const casualties = gunCrewCasualties(crewRoll, rolls);
  killCrew(run, casualties, `crew of the ${label}, roll ${rolls.join(' + ')} − ${crewRoll.offset}`, 'B.2.2.1');
}
