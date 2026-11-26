// One round of boarding melee (rules/core/boarding.md I.2–I.4, formula by DISC-18) and what the expanded
// boarding combat adds to it (rules/house-rules/boarding.md Z.7.5, Z.7.7). One round per attacker and
// per game turn, in step G. A side is { ship, state, damageCasualties }.

import { AREA_STATES, BOARDING_AREAS, MORALE_BASES } from './boarding-tables.js';
import {
  ACTIVE_POOLS, EXPANDED_BOARDING, POOL_LABELS, RESERVE, ROLE_ATTACKER, ROLE_DEFENDER, commitReserve, fitPools,
  poolsAgainst, takePoolCasualties,
} from './boarding-pools.js';
import { attackingFactorRoll, factorRoll } from './boarding-roll.js';
import {
  STATUS_ACTIVE, STATUS_CAPTURED, availableCrew, capture, changesBetween, currentQuality, draftOf, grappleWith,
  menLost, missingRolls, loseOfficer, payBoardingPenalty,
} from './boarding-state.js';
import { MERCHANTMEN, isMerchantman, neverSurrendersTo } from './merchants.js';

const D100 = 100;
const MELEE_ROLL = 'melee';
const OFFICER_ROLL = 'officer';
const MORALE_ROLL = 'morale';

const OFFICER_KILL_CHANCE = 3;
const MORALE_LOSS_FRACTION = 0.5;
const MORALE_PENALTY_PER_AREA = 5;

const FIRST_HALF_DECK = BOARDING_AREAS.indexOf('1st Half Deck');
const LAST_AREA = BOARDING_AREAS.length - 1;
const UNCONTESTED_TRACK = BOARDING_AREAS.map(() => AREA_STATES.uncontested);

const rollKey = (kind, side) => `${kind}:${side.ship.id}`;

/** The state of the four areas of `defenderState`'s ship against one attacker, Bulwark first. */
export const boardingAreasAgainst = (defenderState, attackerId) => (
  defenderState.boardingAreas[attackerId] ?? UNCONTESTED_TRACK);

/**
 * Why `attacker` cannot board `defender` this turn, or null.
 * `input` is { attacker, defender, time, rules, contactSinceTurn }; contactSinceTurn is only read for
 * ships in contact without a grapple (run afoul, K.2).
 */
export function boardingRoundBlockedReason(input) {
  const { attacker, defender, time, rules } = input;
  const since = grappleWith(attacker.state, defender.ship.id)?.sinceTurn ?? input.contactSinceTurn;
  if (since === undefined) return `${attacker.ship.name} and ${defender.ship.name} are not in contact`;
  if (time.turn <= since) return 'Boarding needs one full game turn of contact (I.2.1)';
  if (attacker.state.status !== STATUS_ACTIVE) return `${attacker.ship.name} is in no state to board`;
  if (defender.state.isFireship) return `${defender.ship.name} is a fireship and cannot be boarded (L.3.2)`;
  if (rules.has(MERCHANTMEN) && isMerchantman(attacker.ship)) {
    return `${attacker.ship.name} is a merchantman: she may only defend if boarded (P.6.1a)`;
  }
  if (defender.state.status === STATUS_CAPTURED) return `${defender.ship.name} is already captured`;
  if (attacker.state.lastBoardingActionTurn === time.turn) {
    return `${attacker.ship.name} has already fought a boarding action this turn`;
  }
  if (committedCrew(withFittedPools(attacker, rules), ROLE_ATTACKER, defender.ship.id, rules) === 0) {
    return `${attacker.ship.name} has no men to board with`;
  }
  return null;
}

export function boardingRoundRollsNeeded(input, rolls) {
  if (boardingRoundBlockedReason(input)) return [];
  const missing = missingRolls(roundRolls(input), rolls);
  if (missing.length > 0 || !input.rules.has(EXPANDED_BOARDING)) return missing;
  const { moraleTest } = fightRound(input, rolls);
  return moraleTest ? missingRolls([moraleRoll(moraleTest.side)], rolls) : [];
}

/**
 * Returns { working, changes, summary, area, areaResult, areas, casualties, captured, officersKilled, morale }.
 * areaResult is 'attacker', 'defender' or 'contested'; casualties is { [shipId]: men lost };
 * morale is null or { shipId, target, roll, broken }.
 */
export function resolveBoardingRound(input, rolls) {
  const reason = boardingRoundBlockedReason(input);
  if (reason) throw new Error(reason);
  const round = fightRound(input, rolls);
  const morale = round.moraleTest ? testMorale(round, rolls) : null;
  const { attacker, defender } = round;
  return {
    working: round.working,
    changes: changesBetween([input.attacker, input.defender], [attacker, defender]),
    summary: summaryOf(round, morale),
    area: BOARDING_AREAS[round.areaIndex],
    areaResult: round.areaResult,
    areas: boardingAreasAgainst(defender.state, attacker.ship.id),
    casualties: round.casualties,
    captured: defender.state.status === STATUS_CAPTURED,
    officersKilled: round.officersKilled,
    morale,
  };
}

function roundRolls({ attacker, defender, rules }) {
  const sides = [attacker, defender];
  const melee = sides.map((side) => (
    { key: rollKey(MELEE_ROLL, side), label: `${side.ship.name}'s melee roll`, die: D100 }));
  if (!rules.has(EXPANDED_BOARDING)) return melee;
  const officers = sides.map((side) => (
    { key: rollKey(OFFICER_ROLL, side), label: `${side.ship.name}'s roll to kill an enemy officer`, die: D100 }));
  return [...melee, ...officers];
}

const moraleRoll = (side) => ({ key: rollKey(MORALE_ROLL, side), label: `${side.ship.name}'s morale roll`, die: D100 });

/** Everything of the round up to the morale test, which needs a roll that depends on the result. */
function fightRound(input, rolls) {
  const { rules, time } = input;
  const isExpanded = rules.has(EXPANDED_BOARDING);
  const attacker = draftOf(input.attacker);
  const defender = draftOf(input.defender);
  const round = { attacker, defender, working: [], officersKilled: [], input };
  if (isExpanded) round.working.push(...fitPools(attacker), ...fitPools(defender));
  const penaltyLine = payBoardingPenalty(defender);
  if (penaltyLine) round.working.push(penaltyLine);

  const attack = strike(attacker, ROLE_ATTACKER, defender, input, rolls);
  const defence = strike(defender, ROLE_DEFENDER, attacker, input, rolls);
  round.working.push(...attack.lines, ...defence.lines);
  round.casualties = {
    [attacker.ship.id]: suffer(round, attacker, ROLE_ATTACKER, defender, defence.inflicted),
    [defender.ship.id]: suffer(round, defender, ROLE_DEFENDER, attacker, attack.inflicted),
  };
  attacker.state.lastBoardingActionTurn = time.turn;

  decideArea(round, attack.inflicted, defence.inflicted);
  if (isExpanded) killOfficers(round, rolls);
  round.moraleTest = isExpanded ? moraleTestOf(round) : null;
  return round;
}

function strike(side, role, enemy, input, rolls) {
  const { rules, time } = input;
  const crew = committedCrew(side, role, enemy.ship.id, rules);
  const readFactor = role === ROLE_ATTACKER ? attackingFactorRoll : factorRoll;
  const { factor, line } = readFactor(side, rolls[rollKey(MELEE_ROLL, side)], time, rules);
  const inflicted = Math.ceil(crew / factor);
  const formula = {
    text: `${side.ship.name} inflicts ceil(${crew} ÷ ${factor}) = ${inflicted} casualties`,
    rule: rules.has(EXPANDED_BOARDING) ? 'Z.7.5' : 'I.2.3',
  };
  return { inflicted, lines: [crewLine(side, role, enemy.ship.id, rules), line, formula] };
}

function committedCrew(side, role, enemyId, rules) {
  return rules.has(EXPANDED_BOARDING) ? poolsAgainst(side.state, enemyId)[ACTIVE_POOLS[role]] : availableCrew(side);
}

function crewLine(side, role, enemyId, rules) {
  const { ship, state, damageCasualties } = side;
  if (rules.has(EXPANDED_BOARDING)) {
    const pool = ACTIVE_POOLS[role];
    const men = poolsAgainst(state, enemyId)[pool];
    return { text: `${ship.name} commits her ${POOL_LABELS[pool]}: ${men} men`, rule: 'Z.7.5' };
  }
  const away = state.prizeCrewSent > 0 ? ` − ${state.prizeCrewSent} in prizes` : '';
  return {
    text: `${ship.name}'s available crew = ${ship.crew} − ${damageCasualties} damage casualties`
      + ` − ${state.crewLost} lost boarding${away} = ${availableCrew(side)}`,
    rule: 'I.2.2',
  };
}

/** Applies the casualties a side receives and returns the men she actually loses. */
function suffer(round, side, role, enemy, casualties) {
  const taken = round.input.rules.has(EXPANDED_BOARDING)
    ? takePoolCasualties(side, enemy.ship.id, [ACTIVE_POOLS[role], RESERVE], casualties)
    : loseCrew(side, casualties);
  round.working.push({ text: `${side.ship.name} loses ${taken} men, ${availableCrew(side)} left`, rule: 'I.2' });
  return taken;
}

function loseCrew(side, casualties) {
  const taken = Math.min(casualties, availableCrew(side));
  side.state.crewLost += taken;
  return taken;
}

/**
 * The side that has fewer casualties inflicted on it wins the first area the attacker does not hold.
 * A ship that never surrenders to her attacker keeps fighting for her last area while she has men (P.2).
 */
function decideArea(round, inflictedByAttacker, inflictedByDefender) {
  const { attacker, defender, working, input } = round;
  const areas = [...boardingAreasAgainst(defender.state, attacker.ship.id)];
  round.areaIndex = areas.findIndex((holder) => holder !== AREA_STATES.attacker);
  const winner = areaResult(inflictedByAttacker, inflictedByDefender);
  round.fightsToTheLastMan = winner === AREA_STATES.attacker && round.areaIndex === LAST_AREA
    && neverSurrendersTo(defender.ship, attacker.ship) && availableCrew(defender) > 0;
  round.areaResult = round.fightsToTheLastMan ? AREA_STATES.contested : winner;
  areas[round.areaIndex] = round.areaResult;
  defender.state.boardingAreas = { ...defender.state.boardingAreas, [attacker.ship.id]: areas };
  working.push({ text: areaOutcome(round), rule: round.fightsToTheLastMan ? 'P.2' : 'I.2.3' });
  if (round.areaResult !== AREA_STATES.attacker) return;

  if (round.areaIndex === LAST_AREA) {
    capture(defender, attacker);
    working.push({ text: `${defender.ship.name} loses her Stern Castle: she strikes and is captured`, rule: 'I.4.2' });
  } else if (round.areaIndex === FIRST_HALF_DECK && input.rules.has(EXPANDED_BOARDING)) {
    commitReserve(defender, attacker.ship.id);
    working.push({
      text: `${attacker.ship.name} reaches the 2nd Half Deck: ${defender.ship.name}'s Reserve joins her Defenders,`
        + ' counter-boarding is closed',
      rule: 'Z.7.6',
    });
  }
}

function areaResult(inflictedByAttacker, inflictedByDefender) {
  if (inflictedByAttacker > inflictedByDefender) return AREA_STATES.attacker;
  return inflictedByAttacker < inflictedByDefender ? AREA_STATES.defender : AREA_STATES.contested;
}

function areaOutcome({ attacker, defender, areaIndex, areaResult: result, fightsToTheLastMan }) {
  const area = BOARDING_AREAS[areaIndex];
  if (fightsToTheLastMan) {
    return `${attacker.ship.name} loses fewer men, but ${defender.ship.name} never surrenders to her:`
      + ` the ${area} is fought over until her crew is wiped out`;
  }
  if (result === AREA_STATES.attacker) return `${attacker.ship.name} loses fewer men and takes the ${area}`;
  if (result === AREA_STATES.defender) return `${defender.ship.name} loses fewer men and holds the ${area}`;
  return `equal losses: the ${area} stays contested`;
}

/** Each side rolls to kill an enemy officer (Z.7.5 step 5). */
function killOfficers(round, rolls) {
  const { attacker, defender, working, input: { rules, time } } = round;
  for (const [side, enemy] of [[attacker, defender], [defender, attacker]]) {
    const roll = rolls[rollKey(OFFICER_ROLL, side)];
    if (roll > OFFICER_KILL_CHANCE) continue;
    round.officersKilled.push(enemy.ship.id);
    working.push({
      text: `${side.ship.name} rolls ${roll}, 1–${OFFICER_KILL_CHANCE}: ${loseOfficer(enemy, time.turn, rules)}`,
      rule: 'Z.7.5',
    });
  }
}

/**
 * The round's loser tests morale once half of her original crew is lost (Z.7.7); null when no test is due.
 * A defender who never surrenders to her attacker does not test (P.2).
 */
function moraleTestOf(round) {
  const { attacker, defender, areaResult: result, input: { rules, time } } = round;
  if (result === AREA_STATES.contested || defender.state.status === STATUS_CAPTURED) return null;
  const [side, role, lostAreaState] = result === AREA_STATES.attacker
    ? [defender, ROLE_DEFENDER, AREA_STATES.attacker]
    : [attacker, ROLE_ATTACKER, AREA_STATES.defender];
  if (side === defender && neverSurrendersTo(defender.ship, attacker.ship)) return null;
  if (menLost(side) < side.ship.crew * MORALE_LOSS_FRACTION) return null;
  const quality = currentQuality(side.ship, side.state, time.turn, rules);
  const areasLost = boardingAreasAgainst(defender.state, attacker.ship.id)
    .filter((holder) => holder === lostAreaState).length;
  return { side, role, quality, areasLost, target: MORALE_BASES[quality] - MORALE_PENALTY_PER_AREA * areasLost };
}

function testMorale(round, rolls) {
  const { side, quality, areasLost, target } = round.moraleTest;
  const roll = rolls[rollKey(MORALE_ROLL, side)];
  const isBroken = roll > target;
  round.working.push({
    text: `${side.ship.name} has lost ${menLost(side)} of ${side.ship.crew} men: morale target = ${MORALE_BASES[quality]}`
      + ` (${quality}) − ${MORALE_PENALTY_PER_AREA} × ${areasLost} areas lost = ${target}; d100 = ${roll}:`
      + ` ${isBroken ? 'broken' : 'she fights on'}`,
    rule: 'Z.7.7',
  });
  if (isBroken) round.working.push({ text: breakMorale(round), rule: 'Z.7.7' });
  return { shipId: side.ship.id, target, roll, broken: isBroken };
}

/** Applies the effect of a broken morale and returns its description. */
function breakMorale({ attacker, defender, moraleTest }) {
  const attackerId = attacker.ship.id;
  if (moraleTest.role === ROLE_ATTACKER) {
    defender.state.boardingAreas = { ...defender.state.boardingAreas, [attackerId]: UNCONTESTED_TRACK };
    return `${attacker.ship.name}'s boarding party retreats: every area is uncontested again, the ships stay grappled`;
  }
  if (poolsAgainst(defender.state, attackerId).reserve > 0) {
    commitReserve(defender, attackerId);
    return `${defender.ship.name}'s survivors join her Reserve to hold the next area; she may no longer counter-board`;
  }
  defender.state.surrenderPoints = 0;
  capture(defender, attacker);
  return `${defender.ship.name} has no Reserve left: she strikes at once`;
}

function summaryOf(round, morale) {
  const { attacker, defender, casualties } = round;
  const fight = `${attacker.ship.name} boards ${defender.ship.name}: ${attacker.ship.name} loses`
    + ` ${casualties[attacker.ship.id]} men, ${defender.ship.name} loses ${casualties[defender.ship.id]};`
    + ` ${areaOutcome(round)}.`;
  if (defender.state.status === STATUS_CAPTURED) return `${fight} ${defender.ship.name} is captured.`;
  if (!morale?.broken) return fight;
  const broken = morale.shipId === attacker.ship.id ? attacker : defender;
  return `${fight} ${broken.ship.name}'s morale breaks.`;
}

function withFittedPools(side, rules) {
  const draft = draftOf(side);
  if (rules.has(EXPANDED_BOARDING)) fitPools(draft);
  return draft;
}
