// Sharing a short crew between the sailing crew and the batteries (M.3.3, M.5.2, Z.9). The rules do not
// say what a good share is; this one keeps the ship able to make way first, then as many batteries able
// to fire as it can, then the smallest sum of penalties. Men ordered to tasks are left where they are.

import { assessCrewAllocation, batteryManning, speedWithCrew } from './crew-assignment.js';
import { armedSides, gunsBySide } from './ship-stats.js';

// Shares of a station's full crew worth trying: the steps at which the penalty bands change.
const MANNING_LEVELS = [0, 0.25, 0.5, 0.75, 1];
// Men moved at a time when refining a share, largest first.
const PARTY_SIZES = [8, 4, 2, 1];
const FULL = 100;
const total = (numbers) => numbers.reduce((sum, number) => sum + number, 0);

/**
 * `input` is { ship, state, damageCasualties, time, rules }; `allocation` the stations as now ordered.
 * Returns an allocation with the same men at the tasks and the rest shared between the sailing crew
 * and the batteries; penalties are counted in percentage points: speed lost, plus for each battery the
 * fire lost to guns left silent and hits missed.
 */
export function balancedCrewAllocation(input, allocation) {
  const assessment = assessCrewAllocation({ ...input, allocation });
  const tasks = assessment.stations.filter((station) => station.isTask);
  const duties = assessment.stations.filter((station) => !station.isTask);
  const taskMen = Object.fromEntries(tasks.map((station) => [station.id, station.men]));
  const menToShare = Math.max(0, assessment.assignable - total(tasks.map((station) => station.men)));

  const candidates = sharesOf(duties).filter((share) => total(share) <= menToShare);
  const asAllocation = (share) => ({ ...taskMen, ...Object.fromEntries(duties.map((station, index) => [station.id, share[index]])) });
  const scored = (share) => ({ share, cost: costOf(input, asAllocation(share)) });
  const best = candidates.map(scored).reduce((kept, candidate) => (isBetter(candidate, kept) ? candidate : kept));
  return asAllocation(refined(scored(toppedUp(best.share, duties, menToShare)), duties, scored).share);
}

/** Every combination of the manning levels over the stations, as men per station. */
function sharesOf(duties) {
  return duties.reduce(
    (shares, station) => shares.flatMap((share) => MANNING_LEVELS.map((level) => [...share, Math.ceil(station.required * level)])),
    [[]],
  );
}

/**
 * What an allocation costs, most important first: [the ship cannot make way, batteries that cannot
 * fire, speed lost plus fire lost in percentage points].
 */
function costOf(input, allocation) {
  const stationed = { ...input, state: { ...input.state, crewStations: allocation, crewStationsBefore: null } };
  const speedLost = FULL - speedWithCrew(FULL, stationed).value;
  const fireLost = armedSides(input.ship).map((side) => firepowerLost(stationed, side));
  return [speedLost >= FULL ? 1 : 0, fireLost.filter((lost) => lost >= FULL).length, speedLost + total(fireLost)];
}

/** Share of a battery's fire lost to short crews, in percentage points: guns left silent and hits missed. */
function firepowerLost(stationed, side) {
  const { ship, state } = stationed;
  const standing = total(gunsBySide(ship)[side].map((mounted, group) => mounted - state.gunsLost[side][group]));
  if (standing === 0) return 0;
  const manning = batteryManning({ ...stationed, side });
  return FULL - (manning.hitPercent * total(manning.guns)) / standing;
}

/** Lower cost wins, compared in order; among equal costs, the share using fewer men leaves more to top up with. */
function isBetter(candidate, kept) {
  if (isLower(candidate.cost, kept.cost)) return true;
  return !isLower(kept.cost, candidate.cost) && total(candidate.share) < total(kept.share);
}

function isLower(cost, other) {
  const firstDifference = cost.findIndex((value, index) => value !== other[index]);
  return firstDifference !== -1 && cost[firstDifference] < other[firstDifference];
}

/**
 * The coarse levels miss what a few men can do: a station may spare some at no cost while another gains
 * from every man (Z.9). Men are moved between stations, in ever smaller parties, for as long as the cost falls.
 */
function refined(start, duties, scored) {
  let best = start;
  for (const party of PARTY_SIZES) {
    let moved = true;
    while (moved) {
      const better = movesOf(best.share, duties, party).map(scored).find((candidate) => isLower(candidate.cost, best.cost));
      moved = Boolean(better);
      if (better) best = better;
    }
  }
  return best;
}

/** Every share reached by moving `party` men from one station to another that is not yet fully manned. */
function movesOf(share, duties, party) {
  return share.flatMap((men, from) => share.map((_, to) => {
    const isPossible = from !== to && men >= party && share[to] + party <= duties[to].required;
    return isPossible && share.map((value, index) => value + (index === to ? party : index === from ? -party : 0));
  })).filter(Boolean);
}

/** The men not yet placed go to the stations still short, in their listed order. */
function toppedUp(share, duties, menToShare) {
  let spare = menToShare - total(share);
  return share.map((men, index) => {
    const added = Math.min(spare, Math.max(0, duties[index].required - men));
    spare -= added;
    return men + added;
  });
}
