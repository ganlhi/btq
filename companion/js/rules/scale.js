// Playing at 1/700: every printed 1/1200 distance is multiplied by 1200 ÷ 700 (rules/core/setup.md A.2).

import { roundHalfUp } from './ship-stats.js';

export const SCALE_RULE = 'A.2';
const SCALE_1_700 = 1200 / 700;

/** What a printed distance is multiplied by under the applied rules. */
export const scaleFactor = (rules) => (rules.has(SCALE_RULE) ? SCALE_1_700 : 1);

/** A printed distance, in mm or cm, at the scale in play and to the nearest whole unit. */
export const scaledDistance = (printed, rules) => roundHalfUp(printed * scaleFactor(rules));
