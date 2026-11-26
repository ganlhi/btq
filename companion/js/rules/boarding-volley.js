// Musketry volleys of the expanded boarding combat (rules/house-rules/boarding.md Z.7.3, Z.7.4): both
// grappled ships fire once in each of the two game turns after the grapple, before the melee.
// Merchantmen fire no volley but receive them in full.

import { volleyDice } from './boarding-tables.js';
import {
  ACTIVE_POOLS, EXPANDED_BOARDING, RESERVE, ROLE_ATTACKER, ROLE_DEFENDER, fitPools, poolsAgainst,
  takePoolCasualties,
} from './boarding-pools.js';
import { soldierPercent } from './boarding-roll.js';
import { changesBetween, draftOf, grappleWith, missingRolls, loseOfficer } from './boarding-state.js';
import { isMerchantman } from './merchants.js';

const D100 = 100;
const VOLLEY_ROLL = 'volley';
const CASUALTY_ROLL = 'volleyCasualties';

const VOLLEY_TURNS = 2;
const HIT_CHANCE = 25;
const HIT_CHANCE_WITH_SOLDIERS = 35;
const SOLDIER_PERCENT_FOR_BONUS = 20;
const OFFICER_KILL_CHANCE = 5;

const volleyKey = (side) => `${VOLLEY_ROLL}:${side.ship.id}`;
const casualtyKey = (side, dieNumber) => `${CASUALTY_ROLL}:${side.ship.id}:${dieNumber}`;

/** Why the two ships cannot exchange a volley this turn, or null. `input` is { sides: [side, side], time, rules }. */
export function volleyBlockedReason({ sides: [first, second], time, rules }) {
  if (!rules.has(EXPANDED_BOARDING)) return 'Musketry volleys need expanded boarding combat (Z.7)';
  const grapple = grappleWith(first.state, second.ship.id);
  if (!grapple) return `${first.ship.name} and ${second.ship.name} are not grappled`;
  const turnsSinceGrapple = time.turn - grapple.sinceTurn;
  if (turnsSinceGrapple < 1 || turnsSinceGrapple > VOLLEY_TURNS) {
    return `Volleys are fired in the ${VOLLEY_TURNS} turns after the grapple only (Z.7.3)`;
  }
  if (grapple.lastVolleyTurn === time.turn) return 'The volleys of this turn have been fired';
  return null;
}

export function volleyRollsNeeded(input, rolls) {
  if (volleyBlockedReason(input)) return [];
  const needed = input.sides.filter(firesVolley).flatMap((side) => [
    { key: volleyKey(side), label: `${side.ship.name}'s volley roll`, die: D100 },
    ...(isHit(side, rolls) ? casualtyRolls(side) : []),
  ]);
  return missingRolls(needed, rolls);
}

/**
 * Returns { working, changes, summary, hits, casualties, officersKilled }: hits is { [firing shipId]: boolean },
 * casualties { [shipId]: men lost }, officersKilled the ids of the ships that lost an officer.
 */
export function resolveVolley(input, rolls) {
  const reason = volleyBlockedReason(input);
  if (reason) throw new Error(reason);
  const { sides, time } = input;
  const drafts = sides.map(draftOf);
  const [first, second] = drafts;
  const exchange = { working: drafts.flatMap(fitPools), hits: {}, casualties: {}, officersKilled: [], input };
  fire(exchange, first, second, rolls);
  fire(exchange, second, first, rolls);
  markVolleyFired(first, second, time.turn);
  markVolleyFired(second, first, time.turn);
  const { working, hits, casualties, officersKilled } = exchange;
  return {
    working,
    changes: changesBetween(sides, drafts),
    summary: `${first.ship.name} and ${second.ship.name} exchange volleys: ${first.ship.name} loses`
      + ` ${casualties[first.ship.id]} men, ${second.ship.name} loses ${casualties[second.ship.id]}.`,
    hits,
    casualties,
    officersKilled,
  };
}

function casualtyRolls(side) {
  const { count, die } = volleyDice(side.ship.className);
  return Array.from({ length: count }, (_, index) => ({
    key: casualtyKey(side, index + 1),
    label: `${side.ship.name}'s volley casualties, die ${index + 1} of ${count}`,
    die,
  }));
}

const firesVolley = (side) => !isMerchantman(side.ship);

const isHit = (side, rolls) => rolls[volleyKey(side)] <= hitChance(side.ship);

const hitChance = (ship) => (
  soldierPercent(ship) >= SOLDIER_PERCENT_FOR_BONUS ? HIT_CHANCE_WITH_SOLDIERS : HIT_CHANCE);

function fire(exchange, firer, enemy, rolls) {
  const { working, input: { rules, time } } = exchange;
  exchange.hits[firer.ship.id] = false;
  exchange.casualties[enemy.ship.id] = 0;
  if (!firesVolley(firer)) {
    working.push({ text: `${firer.ship.name} is a merchantman: she fires no volley`, rule: 'Z.7.3' });
    return;
  }
  const roll = rolls[volleyKey(firer)];
  const chance = hitChance(firer.ship);
  const hit = isHit(firer, rolls);
  exchange.hits[firer.ship.id] = hit;
  working.push({
    text: `${firer.ship.name}'s volley: d100 = ${roll}, hits on 1–${chance}: ${hit ? 'hit' : 'miss'}`,
    rule: 'Z.7.3',
  });
  if (!hit) return;

  const dice = casualtyRolls(firer).map(({ key }) => rolls[key]);
  const inflicted = dice.reduce((sum, value) => sum + value, 0);
  const taken = takePoolCasualties(enemy, firer.ship.id, [engagedPool(enemy, firer.ship.id), RESERVE], inflicted);
  exchange.casualties[enemy.ship.id] = taken;
  const { count, die } = volleyDice(firer.ship.className);
  working.push({
    text: `${count}d${die} = ${dice.join(' + ')} = ${inflicted} casualties: ${enemy.ship.name} loses ${taken} men`,
    rule: 'Z.7.4',
  });
  if (roll > OFFICER_KILL_CHANCE) return;

  exchange.officersKilled.push(enemy.ship.id);
  working.push({
    text: `roll of 1–${OFFICER_KILL_CHANCE}: ${loseOfficer(enemy, time.turn, rules)}`,
    rule: 'Z.7.3',
  });
}

/** A volley falls on the boarding party of a ship that has one, otherwise on her defenders. */
function engagedPool(side, enemyId) {
  const role = poolsAgainst(side.state, enemyId).boardingParty > 0 ? ROLE_ATTACKER : ROLE_DEFENDER;
  return ACTIVE_POOLS[role];
}

function markVolleyFired(side, other, turn) {
  side.state.grappledTo = side.state.grappledTo.map((grapple) => (
    grapple.shipId === other.ship.id ? { ...grapple, lastVolleyTurn: turn } : grapple));
}
