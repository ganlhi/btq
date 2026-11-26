// Which mast section carries which sail (rules/core/sails-and-masts.md). A sail and its mast section share
// the sail's index in sailNames(count). Only the two plans the wiki names have masts; for any other plan
// mastPlan is null and whole-mast effects (cascade, Surrender Point, wreckage) are left to the players.

import { sailNames } from './ship-classes.js';

// Sections are listed from the deck up: losing one brings down those after it (E.2.1). The driver is set
// on the lower mast. The bowsprit carries the jib but is a spar, not a mast.
const FULL_RIG = [
  { name: 'bowsprit', isMast: false, sections: [0] },
  { name: 'foremast', isMast: true, sections: [3, 2, 1] },
  { name: 'mainmast', isMast: true, sections: [6, 5, 4] },
  { name: 'mizzenmast', isMast: true, sections: [9, 8, 7] },
];
const BRIG_RIG = [
  { name: 'bowsprit', isMast: false, sections: [0] },
  { name: 'foremast', isMast: true, sections: [3, 2, 1] },
  { name: 'mainmast', isMast: true, sections: [6, 5, 4] },
];
const PLANS = { 10: FULL_RIG, 7: BRIG_RIG };

const TOPGALLANT_WEIGHT = 3;
const TOPSAIL_WEIGHT = 2;
const OTHER_SAIL_WEIGHT = 1;

export const mastPlan = (sailCount) => PLANS[sailCount] ?? null;

export const mastCarrying = (plan, sail) => plan.find((mast) => mast.sections.includes(sail));

/** The section of a sail and every section above it on the same mast. */
export const sectionsFrom = (mast, sail) => mast.sections.slice(mast.sections.indexOf(sail));

export const standingSections = (mast, sectionsLost) => mast.sections.filter((sail) => !sectionsLost.includes(sail));

export const isMastLost = (mast, sectionsLost) => standingSections(mast, sectionsLost).length === 0;

/** Masts whose rigging a falling section of `mast` may snag (Z.2.2): fore ↔ main ↔ mizzen. */
export function adjacentMasts(plan, mast) {
  const masts = plan.filter((entry) => entry.isMast);
  const index = masts.indexOf(mast);
  return index < 0 ? [] : [masts[index - 1], masts[index + 1]].filter(Boolean);
}

/** No mast left standing (E.2.6, E.2.7). A jury mast does not undo it. */
export function isDismasted(ship, state) {
  const plan = mastPlan(ship.sails);
  if (!plan) return state.mastSectionsLost.length === ship.sails;
  return plan.filter((mast) => mast.isMast).every((mast) => isMastLost(mast, state.mastSectionsLost));
}

export const standingSails = (ship, state) => sailNames(ship.sails)
  .map((_, sail) => sail)
  .filter((sail) => !state.sailsLost.includes(sail));

/** Weight of a sail in the Z.3.3 roll; anything but a topgallant or topsail weighs 1 (gap Q17). */
export function sailWeight(name) {
  if (/topgallant/i.test(name)) return TOPGALLANT_WEIGHT;
  if (/topsail/i.test(name)) return TOPSAIL_WEIGHT;
  return OTHER_SAIL_WEIGHT;
}
