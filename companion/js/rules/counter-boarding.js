// Counter-boarding of the expanded boarding combat (rules/house-rules/boarding.md Z.7.6): the defender's
// Reserve sorties against the boarding party and may push it back one area.

import { AREA_STATES, BOARDING_AREAS } from './boarding-tables.js';
import { boardingAreasAgainst } from './boarding.js';
import {
  EXPANDED_BOARDING, POOL_LABELS, commitReserve, fitPools, poolsAgainst, takePoolCasualties,
} from './boarding-pools.js';
import { attackingFactorRoll, factorRoll } from './boarding-roll.js';
import { changesBetween, draftOf, missingRolls } from './boarding-state.js';
import { roundHalfUp } from './ship-stats.js';

const D100 = 100;
const COUNTER_BOARD_ROLL = 'counterBoard';
const DEEPEST_AREA_FOR_SORTIE = BOARDING_AREAS.indexOf('1st Half Deck');

export const SORTIE_SUCCESS = 'success';
export const SORTIE_FAILURE = 'failure';
export const SORTIE_DRAW = 'draw';

const rollKey = (side) => `${COUNTER_BOARD_ROLL}:${side.ship.id}`;

/** Why `defender` cannot counter-board `attacker` this turn, or null. `input` is { defender, attacker, time, rules }. */
export function counterBoardingBlockedReason({ defender, attacker, time, rules }) {
  const attackerId = attacker.ship.id;
  if (!rules.has(EXPANDED_BOARDING)) return 'Counter-boarding needs expanded boarding combat (Z.7)';
  if (!defender.state.boardingAreas[attackerId]) return `${attacker.ship.name} has not boarded ${defender.ship.name}`;
  if (defender.state.counterBoardingClosedTo.includes(attackerId)) {
    return `${defender.ship.name} may no longer counter-board ${attacker.ship.name} (Z.7.6)`;
  }
  if (areaFoughtOver(defender.state, attackerId) > DEEPEST_AREA_FOR_SORTIE) {
    return 'Counter-boarding is closed once the fight is past the 1st Half Deck (Z.7.6)';
  }
  if (defender.state.lastBoardingActionTurn === time.turn) {
    return `${defender.ship.name} has already fought a boarding action this turn (Z.7.2)`;
  }
  const fitted = draftOf(defender);
  fitPools(fitted);
  if (poolsAgainst(fitted.state, attackerId).reserve < 1) return `${defender.ship.name} has no Reserve (Z.7.6)`;
  return null;
}

export function counterBoardingRollsNeeded(input, rolls) {
  if (counterBoardingBlockedReason(input)) return [];
  const needed = [input.defender, input.attacker].map((side) => (
    { key: rollKey(side), label: `${side.ship.name}'s counter-boarding roll`, die: D100 }));
  return missingRolls(needed, rolls);
}

/**
 * Returns { working, changes, summary, outcome, casualties, areas }: outcome is 'success' (push-back),
 * 'failure' or 'draw'; casualties is { [shipId]: men lost }.
 */
export function resolveCounterBoarding(input, rolls) {
  const reason = counterBoardingBlockedReason(input);
  if (reason) throw new Error(reason);
  const { time } = input;
  const defender = draftOf(input.defender);
  const attacker = draftOf(input.attacker);
  const working = [...fitPools(defender), ...fitPools(attacker)];

  const { reserve } = poolsAgainst(defender.state, attacker.ship.id);
  const { boardingParty } = poolsAgainst(attacker.state, defender.ship.id);
  const sortie = strike(defender, reserve, POOL_LABELS.reserve, sortieRoll(defender, rolls, input));
  const reply = strike(attacker, boardingParty, POOL_LABELS.boardingParty, replyRoll(attacker, rolls, input));
  working.push(...sortie.lines, ...reply.lines);
  const casualties = {
    [attacker.ship.id]: takePoolCasualties(attacker, defender.ship.id, ['boardingParty'], sortie.inflicted),
    [defender.ship.id]: takePoolCasualties(defender, attacker.ship.id, ['reserve'], reply.inflicted),
  };
  defender.state.lastBoardingActionTurn = time.turn;

  const outcome = outcomeOf(sortie.inflicted, reply.inflicted);
  working.push({ text: applyOutcome(outcome, defender, attacker), rule: 'Z.7.6' });
  return {
    working,
    changes: changesBetween([input.defender, input.attacker], [defender, attacker]),
    summary: `${defender.ship.name} counter-boards ${attacker.ship.name}: ${defender.ship.name} loses`
      + ` ${casualties[defender.ship.id]} men, ${attacker.ship.name} loses ${casualties[attacker.ship.id]};`
      + ` ${outcome === SORTIE_DRAW ? 'no result' : outcome}.`,
    outcome,
    casualties,
    areas: boardingAreasAgainst(defender.state, attacker.ship.id),
  };
}

const areaFoughtOver = (defenderState, attackerId) => (
  boardingAreasAgainst(defenderState, attackerId).findIndex((holder) => holder !== AREA_STATES.attacker));

/** The Reserve that sorties is the side attacking: a merchantman's sortie rolls at −20 (Z.10). */
const sortieRoll = (side, rolls, { time, rules }) => attackingFactorRoll(side, rolls[rollKey(side)], time, rules);

const replyRoll = (side, rolls, { time, rules }) => factorRoll(side, rolls[rollKey(side)], time, rules);

function strike(side, crew, poolLabel, { factor, line }) {
  const inflicted = roundHalfUp(crew / factor);
  const formula = {
    text: `${side.ship.name}'s ${poolLabel} inflicts ${crew} ÷ ${factor} → ${inflicted} casualties`,
    rule: 'Z.7.6',
  };
  return { inflicted, lines: [line, formula] };
}

function outcomeOf(inflictedByDefender, inflictedByAttacker) {
  if (inflictedByDefender > inflictedByAttacker) return SORTIE_SUCCESS;
  return inflictedByDefender < inflictedByAttacker ? SORTIE_FAILURE : SORTIE_DRAW;
}

/** Applies the result of the sortie and returns its description. */
function applyOutcome(outcome, defender, attacker) {
  const attackerId = attacker.ship.id;
  if (outcome === SORTIE_DRAW) return 'equal losses: nobody wins the sortie';
  if (outcome === SORTIE_FAILURE) {
    commitReserve(defender, attackerId);
    return `${defender.ship.name} loses more men: her Reserve joins the Defenders, no more counter-boarding`;
  }
  const areas = [...boardingAreasAgainst(defender.state, attackerId)];
  const deepestCaptured = areas.lastIndexOf(AREA_STATES.attacker);
  if (deepestCaptured < 0) return `${defender.ship.name} loses fewer men; ${attacker.ship.name} holds no area to lose`;
  areas[deepestCaptured] = AREA_STATES.uncontested;
  defender.state.boardingAreas = { ...defender.state.boardingAreas, [attackerId]: areas };
  return `${defender.ship.name} loses fewer men: ${attacker.ship.name} is pushed back,`
    + ` the ${BOARDING_AREAS[deepestCaptured]} is uncontested again`;
}
