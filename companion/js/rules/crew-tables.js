// Men needed per gun (rules/core/crew.md M.3.1, Z.13.2) and per task (M.2). Shares of the crew are taken
// from the ship's original complement, as fire.js does for the fire duties.

import { gunCount, roundHalfUp } from './ship-stats.js';

const PERCENT = 100;

// Each row: [minimum poundage, men per gun], heaviest first.
const LONG_GUN_CREWS = [[42, 14], [29, 12], [24, 10], [12, 8], [8, 6], [4, 4], [1, 3], [0, 2]];
const CARRONADE_CREWS = [[32, 4], [18, 3], [0, 2]];

/** One man works the ship per 12 HVN: the Crew Assignment Number (M.5.1, P.4, B.5.2). */
export const HVN_PER_SAILING_HAND = 12;

const GUNS_OF_A_74 = 74;
const SAIL_CHANGE_CREW_PCT = { from74Guns: 30, smaller: 38 };
const KEDGING_GUNS = { largest: 50, smallestOfLargerShips: 28 };
const KEDGING_CREW_PCT = { largerShips: 25, smaller: 40 };
const SCUTTLING_PARTY_MEN = 20;

export const WRECKAGE_CREW_PCT = 20;
export const JURY_RIG_CREW_PCT = 20;

/** Men who serve one gun of a group (M.3.1). */
export function gunCrew(group) {
  const table = group.carronade ? CARRONADE_CREWS : LONG_GUN_CREWS;
  return table.find(([minimumPounds]) => group.pounds >= minimumPounds)[1];
}

export const crewShare = (ship, percent) => roundHalfUp((ship.crew * percent) / PERCENT);

const share = (percent) => (ship) => crewShare(ship, percent);

/** Tasks the player may order men to (M.2). `men(ship)` is null when the rules give the ship no figure. */
export const CREW_TASKS = [
  {
    id: 'changeSail', label: 'Changing sail', rule: 'M.2',
    men: (ship) => crewShare(ship, gunCount(ship) >= GUNS_OF_A_74
      ? SAIL_CHANGE_CREW_PCT.from74Guns : SAIL_CHANGE_CREW_PCT.smaller),
  },
  { id: 'anchorWork', label: 'Weighing anchor, kedging off or springs', rule: 'M.2', men: share(20) },
  { id: 'kedging', label: 'Kedging to move the ship', rule: 'D.9.5', men: kedgingCrew },
  { id: 'cutCable', label: 'Cutting the cable', rule: 'J.8.2', men: share(5) },
  { id: 'scuttlingParty', label: 'Fire party to burn the ship', rule: 'L.1.1', men: () => SCUTTLING_PARTY_MEN },
];

function kedgingCrew(ship) {
  const guns = gunCount(ship);
  if (guns > KEDGING_GUNS.largest) return null;
  return crewShare(ship, guns >= KEDGING_GUNS.smallestOfLargerShips
    ? KEDGING_CREW_PCT.largerShips : KEDGING_CREW_PCT.smaller);
}
