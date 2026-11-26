// Grappling, cutting grapples and casting off a prize (rules/core/boarding.md I.1, I.5; grapple size
// penalty Z.2.3 in rules/house-rules/boarding.md; unarmed merchantmen strike when grappled, P.6.1b).
// A side is { ship, state, damageCasualties }.

import { AREA_STATES, grappleRank } from './boarding-tables.js';
import {
  EXPANDED_BOARDING, ROLE_ATTACKER, ROLE_DEFENDER, allocateDefaultPools,
} from './boarding-pools.js';
import {
  STATUS_CAPTURED, capture, changesBetween, draftOf, grappleWith, missingRolls, payBoardingPenalty,
} from './boarding-state.js';
import { MERCHANT_ATTACKS, merchantStrikesTo } from './merchants.js';

export const HEADING_SAME = 'same';
export const HEADING_OPPOSITE = 'opposite';

const GRAPPLE_SIZE_PENALTY = 'Z.2.3';
const GRAPPLE_CHANCES = { [HEADING_SAME]: 100, [HEADING_OPPOSITE]: 50 };
const AUTOMATIC = 100;
const PENALTY_PER_RANK = 15;
const FREE_RANKS = 1;
const CUT_GRAPPLES_CHANCE = 30;
const D100 = 100;

const GRAPPLE_ROLL = 'grapple';
const CUT_ROLL = 'cutGrapples';

/**
 * Why the grapple cannot be attempted, or null.
 * `input` is { grappler, target, relativeHeading: 'same' | 'opposite', time, rules }.
 */
export function grappleBlockedReason(input) {
  const { grappler, target } = input;
  if (grappleWith(grappler.state, target.ship.id)) {
    return `${grappler.ship.name} and ${target.ship.name} are already grappled`;
  }
  if (grappleChance(input).threshold <= 0) {
    return `${grappler.ship.name} cannot grapple a ship of that size (Z.2.3)`;
  }
  return null;
}

export function grappleRollsNeeded(input, rolls) {
  if (grappleBlockedReason(input) || grappleChance(input).threshold >= AUTOMATIC) return [];
  const roll = { key: GRAPPLE_ROLL, label: `${input.grappler.ship.name}'s grapple roll`, die: D100 };
  return missingRolls([roll], rolls);
}

/** Returns { working, changes, summary, success, threshold, contactSinceTurn, surrendered }. */
export function resolveGrapple(input, rolls) {
  const reason = grappleBlockedReason(input);
  if (reason) throw new Error(reason);
  const { grappler, target, time } = input;
  const chance = grappleChance(input);
  const working = [...chance.working];
  const success = chance.threshold >= AUTOMATIC || rolls[GRAPPLE_ROLL] <= chance.threshold;
  if (chance.threshold < AUTOMATIC) {
    working.push({
      text: `d100 = ${rolls[GRAPPLE_ROLL]}, needs ${chance.threshold} or less: ${success ? 'grappled' : 'missed'}`,
      rule: 'I.1',
    });
  }
  const drafts = [draftOf(grappler), draftOf(target)];
  const surrendered = success && merchantStrikesTo(target, grappler.ship, input.rules);
  if (success) working.push(...lockTogether(drafts, input));
  if (surrendered) working.push(takeMerchantman(drafts));
  const verb = success ? 'grapples' : 'fails to grapple';
  const surrender = surrendered ? ` ${target.ship.name} surrenders.` : '';
  return {
    working,
    changes: changesBetween([grappler, target], drafts),
    summary: `${grappler.ship.name} ${verb} ${target.ship.name}.${surrender}`,
    success,
    threshold: chance.threshold,
    contactSinceTurn: success ? time.turn : null,
    surrendered,
  };
}

function grappleChance({ grappler, target, relativeHeading, rules }) {
  const base = GRAPPLE_CHANCES[relativeHeading];
  const baseLine = {
    text: base === AUTOMATIC ? 'same heading: the grapple is automatic' : `opposite headings: d100 1–${base}`,
    rule: 'I.1',
  };
  if (!rules.has(GRAPPLE_SIZE_PENALTY)) return { threshold: base, working: [baseLine] };
  const ranks = [grappler, target].map((side) => grappleRank(side.ship.className));
  const penalty = PENALTY_PER_RANK * Math.max(0, Math.abs(ranks[0] - ranks[1]) - FREE_RANKS);
  if (penalty === 0) return { threshold: base, working: [baseLine] };
  const penaltyLine = {
    text: `size penalty = ${PENALTY_PER_RANK} × (|rank ${ranks[0]} − rank ${ranks[1]}| − ${FREE_RANKS}) = ${penalty}:`
      + ` success on ${base} − ${penalty} = ${base - penalty} or less`,
    rule: 'Z.2.3',
  };
  return { threshold: base - penalty, working: [baseLine, penaltyLine] };
}

function lockTogether([grappler, target], { time, rules }) {
  const working = [];
  for (const [side, other] of [[grappler, target], [target, grappler]]) {
    side.state.grappledTo = [
      ...side.state.grappledTo, { shipId: other.ship.id, sinceTurn: time.turn, lastVolleyTurn: 0 },
    ];
  }
  const penaltyLine = payBoardingPenalty(target);
  if (penaltyLine) working.push(penaltyLine);
  if (rules.has(EXPANDED_BOARDING)) {
    working.push(...allocateDefaultPools(grappler, ROLE_ATTACKER, target.ship.id));
    working.push(...allocateDefaultPools(target, ROLE_DEFENDER, grappler.ship.id));
  }
  return working;
}

/** The grappled merchantman strikes to the ship alongside, which takes her (P.6.1b). Returns the working line. */
function takeMerchantman([grappler, target]) {
  capture(target, grappler);
  return {
    text: `${target.ship.name} is an unarmed merchantman ${MERCHANT_ATTACKS.grapple} by ${grappler.ship.name},`
      + ' an armed enemy: she surrenders and is captured',
    rule: 'P.6.1b',
  };
}

/** Why `cutter` cannot try to cut the grapples holding her to `other`, or null. `input` is { cutter, other, time }. */
export function cutGrapplesBlockedReason({ cutter, other, time }) {
  if (!grappleWith(cutter.state, other.ship.id)) {
    return `${cutter.ship.name} and ${other.ship.name} are not grappled`;
  }
  if (cutter.state.lastCutAttemptTurn === time.turn) {
    return `${cutter.ship.name} has already tried to cut grapples this turn (I.5.3)`;
  }
  if (holdsBulwark(cutter.state, other.ship.id)) {
    return `${other.ship.name} holds ${cutter.ship.name}'s Bulwark (I.5.1)`;
  }
  return null;
}

export function cutGrapplesRollsNeeded(input, rolls) {
  if (cutGrapplesBlockedReason(input)) return [];
  const roll = { key: CUT_ROLL, label: `${input.cutter.ship.name}'s roll to cut the grapples`, die: D100 };
  return missingRolls([roll], rolls);
}

/** Returns { working, changes, summary, success }. */
export function resolveCutGrapples(input, rolls) {
  const reason = cutGrapplesBlockedReason(input);
  if (reason) throw new Error(reason);
  const { cutter, other, time } = input;
  const success = rolls[CUT_ROLL] <= CUT_GRAPPLES_CHANCE;
  const drafts = [draftOf(cutter), draftOf(other)];
  drafts[0].state.lastCutAttemptTurn = time.turn;
  if (success) separate(drafts);
  const outcome = success ? 'grapples cut, the ships separate' : 'the grapples remain';
  return {
    working: [{ text: `d100 = ${rolls[CUT_ROLL]}, needs ${CUT_GRAPPLES_CHANCE} or less: ${outcome}`, rule: 'I.5.2' }],
    changes: changesBetween([cutter, other], drafts),
    summary: success
      ? `${cutter.ship.name} cuts the grapples and breaks free of ${other.ship.name}.`
      : `${cutter.ship.name} fails to cut the grapples of ${other.ship.name}.`,
    success,
  };
}

/** Why two grappled ships cannot simply cast off, or null: only a capture unlocks them (I.1.1). */
export function castOffBlockedReason({ sides: [first, second] }) {
  if (!grappleWith(first.state, second.ship.id)) return `${first.ship.name} and ${second.ship.name} are not grappled`;
  const isCaptured = (side) => side.state.status === STATUS_CAPTURED;
  return isCaptured(first) || isCaptured(second) ? null : 'Neither ship is captured: the grapples must be cut (I.5)';
}

/** Releases the grapples once one of the two ships is captured. No dice. `input` is { sides: [side, side] }. */
export function resolveCastOff(input) {
  const reason = castOffBlockedReason(input);
  if (reason) throw new Error(reason);
  const drafts = input.sides.map(draftOf);
  separate(drafts);
  const [first, second] = input.sides;
  return {
    working: [{ text: 'a ship is captured: the grapples are released', rule: 'I.1.1' }],
    changes: changesBetween(input.sides, drafts),
    summary: `${first.ship.name} and ${second.ship.name} cast off.`,
  };
}

const holdsBulwark = (state, attackerId) => state.boardingAreas[attackerId]?.[0] === AREA_STATES.attacker;

/** Ends everything that tied the two ships: grapples, the boarding of either by the other, crew pools. */
function separate([first, second]) {
  for (const [side, other] of [[first, second], [second, first]]) {
    const otherId = other.ship.id;
    const { state } = side;
    state.grappledTo = state.grappledTo.filter((grapple) => grapple.shipId !== otherId);
    state.boardingAreas = without(state.boardingAreas, otherId);
    state.boardingPools = without(state.boardingPools, otherId);
    if (state.counterBoardingClosedTo.includes(otherId)) {
      state.counterBoardingClosedTo = state.counterBoardingClosedTo.filter((id) => id !== otherId);
    }
    if (state.grappledTo.length === 0) state.boardingPenaltyPaid = false;
  }
}

function without(record, key) {
  if (!(key in record)) return record;
  return Object.fromEntries(Object.entries(record).filter(([entryKey]) => entryKey !== key));
}
