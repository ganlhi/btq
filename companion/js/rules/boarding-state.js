// Per-ship state of grappling and boarding, and what the resolvers read from it.
// A "side" is { ship, state, damageCasualties }: damageCasualties is the men lost to damage checks
// (G.1.2, B.3), worked out by the damage rules.

import { QUALITY_LADDER } from './boarding-tables.js';

export const STATUS_ACTIVE = 'Active';
export const STATUS_CAPTURED = 'Captured';

const BOARDING_SURRENDER_POINTS = 2;
const OFFICER_RECOVERY_FULL_TURNS = 5;
const CREW_QUALITY_TIERS = 'Z.1';
const LOWEST_CORE_QUALITY = 'inexperienced';

export function initialBoardingState() {
  return {
    crewLost: 0,
    grappledTo: [],
    boardingPenaltyPaid: false,
    lastCutAttemptTurn: 0,
    lastBoardingActionTurn: 0,
    boardingAreas: {},
    boardingPools: {},
    counterBoardingClosedTo: [],
    officerRecoveryTurns: [],
    capturedBy: null,
    prizeCrew: 0,
    prizeCrewReadyTurn: null,
    prizeCrewSent: 0,
  };
}

/** A copy of a side whose state the resolver may change. */
export const draftOf = (side) => ({ ...side, state: { ...side.state } });

/** The new value of every state field a resolver changed, keyed by ship id. */
export function changesBetween(sides, drafts) {
  const changes = {};
  sides.forEach((side, index) => {
    const changed = Object.entries(drafts[index].state).filter(([field, value]) => value !== side.state[field]);
    if (changed.length > 0) changes[side.ship.id] = Object.fromEntries(changed);
  });
  return changes;
}

/** Men able to fight (I.2.2): crew less damage-check casualties, boarding losses and prize crews sent away. */
export function availableCrew({ ship, state, damageCasualties }) {
  return Math.max(0, ship.crew - damageCasualties - state.crewLost - state.prizeCrewSent);
}

export const menLost = ({ state, damageCasualties }) => damageCasualties + state.crewLost;

export const grappleWith = (state, otherShipId) => state.grappledTo.find((grapple) => grapple.shipId === otherShipId);

/** Crew quality at a turn: the ship's own, one tier lower per officer killed and not yet replaced (Z.1.3). */
export function currentQuality(ship, state, turn, rules) {
  const tiersLost = state.officerRecoveryTurns.filter((recoveryTurn) => recoveryTurn > turn).length;
  const startingTier = QUALITY_LADDER.indexOf(ship.quality);
  return QUALITY_LADDER[Math.min(startingTier + tiersLost, Math.max(startingTier, lowestTier(rules)))];
}

/** The side's ship loses an officer: changes the draft and returns the wording of the effect. */
export function loseOfficer(side, turn, rules) {
  const isDegraded = killOfficer(side, turn, rules);
  const quality = currentQuality(side.ship, side.state, turn, rules);
  return `an officer of ${side.ship.name} is killed, her crew is ${isDegraded ? 'now' : 'already'} ${quality}`;
}

/**
 * An officer of the side's ship is killed (Z.1.3): her quality drops one tier until the recovery turn,
 * five full turns later, or five turns after the previous recovery. No effect on the lowest tier.
 */
function killOfficer(side, turn, rules) {
  const { ship, state } = side;
  if (QUALITY_LADDER.indexOf(currentQuality(ship, state, turn, rules)) >= lowestTier(rules)) return false;
  const pending = state.officerRecoveryTurns.filter((recoveryTurn) => recoveryTurn > turn);
  const countedFrom = pending.length > 0 ? Math.max(...pending) : turn + 1;
  state.officerRecoveryTurns = [...pending, countedFrom + OFFICER_RECOVERY_FULL_TURNS];
  return true;
}

const lowestTier = (rules) => (rules.has(CREW_QUALITY_TIERS)
  ? QUALITY_LADDER.length - 1
  : QUALITY_LADDER.indexOf(LOWEST_CORE_QUALITY));

/**
 * Being grappled or boarded costs 2 Surrender Points each time the condition begins (H.1.8, Q14).
 * Changes the draft and returns the working line, or null when the ship has already paid.
 */
export function payBoardingPenalty(side) {
  const { ship, state } = side;
  if (state.boardingPenaltyPaid) return null;
  const before = state.surrenderPoints;
  state.surrenderPoints = Math.max(0, before - BOARDING_SURRENDER_POINTS);
  state.boardingPenaltyPaid = true;
  return {
    text: `${ship.name} is grappled or boarded: Surrender Points ${before} − ${BOARDING_SURRENDER_POINTS}`
      + ` = ${state.surrenderPoints}`,
    rule: 'H.1.8',
  };
}

export function capture(prize, captor) {
  prize.state.status = STATUS_CAPTURED;
  prize.state.capturedBy = captor.ship.id;
}

export const missingRolls = (needed, rolls) => needed.filter((roll) => rolls[roll.key] === undefined);
