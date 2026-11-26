// Names of a ship's batteries and of the shot they fire, for the screens that list them.

import { SHOT_TYPES } from '../rules/gunnery-tables.js';
import { armedSides } from '../rules/ship-stats.js';

export const BATTERY_LABELS = { port: 'Port broadside', starboard: 'Starboard broadside', bow: 'Bow chasers', stern: 'Stern chasers' };
export const shotOptions = SHOT_TYPES.map((shot) => [shot.id, shot.name]);
export const shotName = (id) => SHOT_TYPES.find((shot) => shot.id === id).name;

/** The batteries of a ship as [side, label]. */
export const batteryOptions = (ship) => armedSides(ship).map((side) => [side, BATTERY_LABELS[side]]);
