// Crew pools of the expanded boarding combat (rules/house-rules/boarding.md, Z.7.1). A ship keeps one set
// of pools per ship she is grappled to: state.boardingPools is
// { [otherShipId]: { boardingParty, defenders, reserve } }.

import { roundHalfUp } from './ship-stats.js';
import { availableCrew, changesBetween, draftOf, grappleWith } from './boarding-state.js';

export const EXPANDED_BOARDING = 'Z.7';

export const POOLS = ['boardingParty', 'defenders', 'reserve'];
export const POOL_LABELS = { boardingParty: 'Boarding Party', defenders: 'Defenders', reserve: 'Reserve' };

export const ROLE_ATTACKER = 'attacker';
export const ROLE_DEFENDER = 'defender';

/** The pool that fights in each role; its casualties overflow into the Reserve. */
export const ACTIVE_POOLS = { [ROLE_ATTACKER]: 'boardingParty', [ROLE_DEFENDER]: 'defenders' };
export const RESERVE = 'reserve';

// Percent of the crew; the Reserve takes the rest.
const DEFAULT_SPLITS = {
  [ROLE_ATTACKER]: { boardingParty: 70, defenders: 20 },
  [ROLE_DEFENDER]: { boardingParty: 0, defenders: 70 },
};

const NO_POOLS = { boardingParty: 0, defenders: 0, reserve: 0 };

/** Sets a ship's pools against one grappled ship to the numbers the player chose. No dice. */
export function resolvePoolAllocation(input) {
  const reason = poolAllocationBlockedReason(input);
  if (reason) throw new Error(reason);
  const { side, opponentId, pools } = input;
  const draft = draftOf(side);
  const working = fitPools(draft);
  draft.state.boardingPools = { ...draft.state.boardingPools, [opponentId]: pickPools(pools) };
  working.push({ text: `${side.ship.name}: ${describePools(pools)}`, rule: 'Z.7.1' });
  return {
    working,
    changes: changesBetween([side], [draft]),
    summary: `${side.ship.name} allocates her crew: ${describePools(pools)}.`,
    pools: pickPools(pools),
  };
}

/** Why the allocation cannot be made, or null. */
export function poolAllocationBlockedReason({ side, opponentId, pools, rules }) {
  if (!rules.has(EXPANDED_BOARDING)) return 'Crew pools need expanded boarding combat (Z.7)';
  if (!grappleWith(side.state, opponentId)) return `${side.ship.name} is not grappled to that ship`;
  if (!POOLS.every((pool) => Number.isInteger(pools[pool]) && pools[pool] >= 0)) {
    return 'Each pool must be a whole number of men';
  }
  const assignable = unallocatedCrew(side) + poolTotal(poolsAgainst(side.state, opponentId));
  if (poolTotal(pools) > assignable) return `${side.ship.name} has only ${assignable} men to allocate`;
  return null;
}

/** Default split of a crew for a role (Z.7.1). */
export function defaultPools(role, crew) {
  const split = DEFAULT_SPLITS[role];
  const boardingParty = roundHalfUp((crew * split.boardingParty) / 100);
  const defenders = roundHalfUp((crew * split.defenders) / 100);
  return { boardingParty, defenders, reserve: crew - boardingParty - defenders };
}

/** A new grapple splits the crew not yet allocated to another one (Z.7.1). Returns the working lines. */
export function allocateDefaultPools(draft, role, opponentId) {
  const working = fitPools(draft);
  const crew = unallocatedCrew(draft);
  const pools = defaultPools(role, crew);
  draft.state.boardingPools = { ...draft.state.boardingPools, [opponentId]: pools };
  const split = DEFAULT_SPLITS[role];
  working.push({
    text: `${draft.ship.name}, ${role}: ${crew} men split ${split.boardingParty}% / ${split.defenders}% / rest`
      + ` → ${describePools(pools)}`,
    rule: 'Z.7.1',
  });
  return working;
}

/**
 * When losses elsewhere leave fewer men than are allocated, every pool shrinks in proportion, rounded
 * down (Z.7.1). Changes the draft and returns the working lines.
 */
export function fitPools(draft) {
  const allocated = allocatedCrew(draft.state);
  const crew = availableCrew(draft);
  if (allocated <= crew) return [];
  const fitted = Object.entries(draft.state.boardingPools).map(([opponentId, pools]) => (
    [opponentId, Object.fromEntries(POOLS.map((pool) => [pool, Math.floor((pools[pool] * crew) / allocated)]))]));
  draft.state.boardingPools = Object.fromEntries(fitted);
  return [{
    text: `${draft.ship.name}: ${allocated} men allocated but ${crew} left, pools scaled by ${crew} ÷ ${allocated}`,
    rule: 'Z.7.1',
  }];
}

export const poolsAgainst = (state, opponentId) => state.boardingPools[opponentId] ?? NO_POOLS;

export function setPools(draft, opponentId, pools) {
  draft.state.boardingPools = { ...draft.state.boardingPools, [opponentId]: pools };
}

/**
 * Casualties empty the pools in the given order (Z.7.1: the engaged pool first, then the Reserve); men
 * beyond those are not lost. Changes the draft and returns the men actually lost.
 */
export function takePoolCasualties(draft, opponentId, poolOrder, casualties) {
  const pools = { ...poolsAgainst(draft.state, opponentId) };
  let remaining = casualties;
  for (const pool of poolOrder) {
    const lost = Math.min(remaining, pools[pool]);
    pools[pool] -= lost;
    remaining -= lost;
  }
  setPools(draft, opponentId, pools);
  draft.state.crewLost += casualties - remaining;
  return casualties - remaining;
}

/** The Reserve joins the Defenders for good (Z.7.6, Z.7.7): no more counter-boarding against this ship. */
export function commitReserve(draft, opponentId) {
  const pools = poolsAgainst(draft.state, opponentId);
  setPools(draft, opponentId, { ...pools, defenders: pools.defenders + pools.reserve, reserve: 0 });
  if (!draft.state.counterBoardingClosedTo.includes(opponentId)) {
    draft.state.counterBoardingClosedTo = [...draft.state.counterBoardingClosedTo, opponentId];
  }
}

export const describePools = (pools) => POOLS.map((pool) => `${POOL_LABELS[pool]} ${pools[pool]}`).join(', ');

const unallocatedCrew = (side) => Math.max(0, availableCrew(side) - allocatedCrew(side.state));

const allocatedCrew = (state) => Object.values(state.boardingPools).reduce((sum, pools) => sum + poolTotal(pools), 0);

const poolTotal = (pools) => POOLS.reduce((sum, pool) => sum + pools[pool], 0);

const pickPools = (pools) => Object.fromEntries(POOLS.map((pool) => [pool, pools[pool]]));
