// Derived ship statistics (rules/core/ship-statistics.md, section B) and the thresholds read off them.

import { NATIONS } from '../../../shared/nations.js';
import { shipClass } from './ship-classes.js';

const SAIL_VALUE_FACTOR = 1.3;
const HULL_PCT_PER_SURRENDER_POINT = 5;
const SINKING_HULL_FRACTION = 0.8;

export const SIDES = ['port', 'starboard', 'bow', 'stern'];

/** Nearest whole number, an exact half rounds up (decision on gap Q2). */
export const roundHalfUp = (value) => Math.floor(value + 0.5);

export function gunLabel(group) {
  return `${group.pounds}#${group.carronade ? 'c' : ''}`;
}

/** Nationality gunnery modifier of the ship's nation and service (F.9.1). */
export function gunneryModifier(ship) {
  const nation = NATIONS.find((entry) => entry.id === ship.nation);
  const service = nation?.napoleonic.find(([label]) => label === ship.service);
  if (!service) throw new Error(`Unknown nation or service: ${ship.nation} / ${ship.service}`);
  return Number(service[1]);
}

/** Guns mounted on each side, one entry per gun group (index = group index). */
export function gunsBySide(ship) {
  const mountedOn = (side) => ship.guns.map((group) => {
    if (group.position === 'broadside') return side === 'port' || side === 'starboard' ? group.count / 2 : 0;
    return group.position === side ? group.count : 0;
  });
  return Object.fromEntries(SIDES.map((side) => [side, mountedOn(side)]));
}

/** The sides on which the ship mounts guns. */
export function armedSides(ship) {
  const mounted = gunsBySide(ship);
  return SIDES.filter((side) => mounted[side].some((guns) => guns > 0));
}

export const gunCount = (ship) => ship.guns.reduce((total, group) => total + group.count, 0);

/** What one gun adds to the broadside value: carronades count half their poundage (B.5.1). */
export const pointValuePounds = (group) => (group.carronade ? group.pounds / 2 : group.pounds);

/** One broadside: half of every gun group, carronades at half poundage (B.5.1). */
function broadsideValue(ship) {
  return ship.guns.reduce((total, group) => total + (group.count / 2) * pointValuePounds(group), 0);
}

export function shipStats(ship) {
  const { agility } = shipClass(ship.className);
  const hvn = ship.tonnage * 2;
  const guns = gunCount(ship);
  const ngm = gunneryModifier(ship);
  const broadside = broadsideValue(ship);
  return {
    hvn,
    guns,
    gdn: guns > 0 ? roundHalfUp(hvn / guns) : null,
    svn: roundHalfUp(hvn / (ship.sails * SAIL_VALUE_FACTOR)),
    ngm,
    broadside,
    pvn: roundHalfUp(broadside * ngm) * ship.tonnage,
    agility,
  };
}

/** The formulas behind shipStats, with the ship's own numbers, for display. */
export function statsWorking(ship) {
  const stats = shipStats(ship);
  const lines = [
    { rule: 'B.1', text: `HVN = tonnage × 2 = ${ship.tonnage} × 2 = ${stats.hvn}` },
    { rule: 'B.4.1', text: `SVN = HVN ÷ (sails × 1.3) = ${stats.hvn} ÷ (${ship.sails} × 1.3) → ${stats.svn}` },
    {
      rule: 'B.5.1',
      text: `PVN = round(broadside × NGM) × tonnage = round(${stats.broadside} × ${stats.ngm}) × ${ship.tonnage} = ${stats.pvn}`,
    },
  ];
  if (stats.gdn !== null) {
    lines.splice(1, 0, { rule: 'B.2.1', text: `GDN = HVN ÷ guns = ${stats.hvn} ÷ ${stats.guns} → ${stats.gdn}` });
  }
  return lines;
}

/** What the accumulated damage amounts to (G.1, P.8); counts are complete multiples only. */
export function damageReadout(stats, { hullDamage, sailDamage }) {
  const hullPct = (hullDamage / stats.hvn) * 100;
  return {
    hullPct,
    surrenderPointsLostToHull: Math.floor(hullPct / HULL_PCT_PER_SURRENDER_POINT),
    gunsLost: stats.gdn === null ? 0 : Math.floor(hullDamage / stats.gdn),
    sailsLost: Math.floor(sailDamage / stats.svn),
    sinkingAt: Math.ceil(stats.hvn * SINKING_HULL_FRACTION),
    isSinking: hullDamage >= stats.hvn * SINKING_HULL_FRACTION,
  };
}
