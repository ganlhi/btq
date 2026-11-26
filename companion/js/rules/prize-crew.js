// Putting a prize crew aboard a captured ship: HVN ÷ 12 men at once (rules/core/crew.md M.2), or with the
// expanded boarding combat 10–25% of the captor's crew, working after 3 turns (Z.7.8).

import { EXPANDED_BOARDING } from './boarding-pools.js';
import { STATUS_CAPTURED, availableCrew, changesBetween, draftOf, grappleWith } from './boarding-state.js';
import { roundHalfUp, shipStats } from './ship-stats.js';

const HVN_PER_PRIZE_CREWMAN = 12;
const TRANSFER_MINIMUM_PERCENT = 10;
const TRANSFER_MAXIMUM_PERCENT = 25;
const TRANSFER_MINIMUM_MEN = 10;
const TRANSFER_TURNS = 3;
const PERCENT = 100;

/** True once the prize crew can work the ship, which then fights for her captor's side. */
export const isPrizeOperational = (state, turn) => state.prizeCrew > 0 && turn >= state.prizeCrewReadyTurn;

/** Men of the core prize crew (M.2). */
export const corePrizeCrew = (prizeShip) => roundHalfUp(shipStats(prizeShip).hvn / HVN_PER_PRIZE_CREWMAN);

/** The fewest and the most men the captor may transfer under Z.7.8: { minimum, maximum }. */
export function prizeCrewRange(captor) {
  const crew = availableCrew(captor);
  return {
    minimum: Math.max(TRANSFER_MINIMUM_MEN, Math.ceil((crew * TRANSFER_MINIMUM_PERCENT) / PERCENT)),
    maximum: Math.floor((crew * TRANSFER_MAXIMUM_PERCENT) / PERCENT),
  };
}

/**
 * Why the prize crew cannot be sent, or null. `input` is { captor, prize, time, rules, men };
 * men is the player's choice under Z.7.8 and is not read otherwise.
 */
export function prizeCrewBlockedReason(input) {
  const { captor, prize, rules } = input;
  if (prize.state.status !== STATUS_CAPTURED || prize.state.capturedBy !== captor.ship.id) {
    return `${prize.ship.name} is not a prize of ${captor.ship.name}`;
  }
  if (prize.state.prizeCrew > 0) return `${prize.ship.name} already has a prize crew`;
  return rules.has(EXPANDED_BOARDING) ? transferBlockedReason(input) : corePrizeCrewBlockedReason(input);
}

/** No dice. Returns { working, changes, summary, men, readyTurn }. */
export function resolvePrizeCrew(input) {
  const reason = prizeCrewBlockedReason(input);
  if (reason) throw new Error(reason);
  const { captor, prize, time, rules } = input;
  const isTransfer = rules.has(EXPANDED_BOARDING);
  const men = isTransfer ? input.men : corePrizeCrew(prize.ship);
  const readyTurn = isTransfer ? time.turn + TRANSFER_TURNS : time.turn;
  const drafts = [draftOf(captor), draftOf(prize)];
  drafts[0].state.prizeCrewSent += men;
  drafts[1].state.prizeCrew = men;
  drafts[1].state.prizeCrewReadyTurn = readyTurn;
  const delay = isTransfer ? `, at work from turn ${readyTurn}` : '';
  return {
    working: [isTransfer ? transferLine(input) : corePrizeCrewLine(prize.ship)],
    changes: changesBetween([captor, prize], drafts),
    summary: `${captor.ship.name} puts a prize crew of ${men} men aboard ${prize.ship.name}${delay}.`,
    men,
    readyTurn,
  };
}

function transferBlockedReason({ captor, prize, men }) {
  if (!grappleWith(captor.state, prize.ship.id)) return `${captor.ship.name} is not grappled to her prize (Z.7.8)`;
  const { minimum, maximum } = prizeCrewRange(captor);
  if (maximum < minimum) return `${captor.ship.name} has too few men to spare a prize crew (Z.7.8)`;
  if (!Number.isInteger(men) || men < minimum || men > maximum) {
    return `The prize crew must be ${minimum} to ${maximum} men (Z.7.8)`;
  }
  return null;
}

function corePrizeCrewBlockedReason({ captor, prize }) {
  const men = corePrizeCrew(prize.ship);
  return availableCrew(captor) < men ? `${captor.ship.name} cannot spare the ${men} men of a prize crew (M.2)` : null;
}

function transferLine({ captor, men, time }) {
  const { minimum, maximum } = prizeCrewRange(captor);
  return {
    text: `${TRANSFER_MINIMUM_PERCENT}–${TRANSFER_MAXIMUM_PERCENT}% of ${availableCrew(captor)} men, at least`
      + ` ${TRANSFER_MINIMUM_MEN}: ${minimum} to ${maximum}; ${men} sent, at work on turn ${time.turn} + ${TRANSFER_TURNS}`
      + ` = ${time.turn + TRANSFER_TURNS}`,
    rule: 'Z.7.8',
  };
}

function corePrizeCrewLine(prizeShip) {
  const { hvn } = shipStats(prizeShip);
  return {
    text: `prize crew = HVN ÷ ${HVN_PER_PRIZE_CREWMAN} = ${hvn} ÷ ${HVN_PER_PRIZE_CREWMAN} → ${corePrizeCrew(prizeShip)}`,
    rule: 'M.2',
  };
}
