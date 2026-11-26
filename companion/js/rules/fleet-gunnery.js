// The numbers of fleet engagement gunnery (rules/variants/fleet-engagement.md P.9, P.11): the Broadside
// Weight Numbers of the long guns and the carronades, and the Gunnery Effectiveness Number that stands
// for gun losses. The fire itself is resolved in gunnery.js.

import { gunsBySide } from './ship-stats.js';

/** The two gun classes a fleet broadside is resolved by, with the name of their Broadside Weight Number. */
export const GUN_CLASSES = [
  { id: 'long', label: 'long guns', weightName: 'LGBWN', carronade: false },
  { id: 'carronade', label: 'carronades', weightName: 'CBWN', carronade: true },
];
const [LONG_GUNS, CARRONADES] = GUN_CLASSES;

/** Guns of one class among `gunsPerGroup` (one count per gun group of the ship). */
export const gunsOfClass = (ship, gunClass, gunsPerGroup) => (
  gunsPerGroup.filter((_, index) => ship.guns[index].carronade === gunClass.carronade));

/** Weight of metal of one class among `gunsPerGroup`; carronades count at their full poundage. */
export function weightOfClass(ship, gunClass, gunsPerGroup) {
  return ship.guns.reduce((weight, group, index) => (
    group.carronade === gunClass.carronade ? weight + gunsPerGroup[index] * group.pounds : weight), 0);
}

/** LGBWN and CBWN: the weight of one full broadside of each class. Chasers are not used (P.9). */
export function broadsideWeights(ship) {
  const oneBroadside = gunsBySide(ship).port;
  return {
    lgbwn: weightOfClass(ship, LONG_GUNS, oneBroadside),
    cbwn: weightOfClass(ship, CARRONADES, oneBroadside),
  };
}

/** GEN = 1 − hull damage ÷ HVN, as a decimal (P.9). */
export const gunneryEffectiveness = (hullDamage, hvn) => Math.max(0, 1 - hullDamage / hvn);
