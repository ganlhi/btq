// How well each ship of a duel fought (rules/core/special-cases.md P.7, optional), in the form
// reconstructed and accepted by decision DISC-27: a paper duel between the two ships gives the damage
// each "should" have taken; the rating compares it with the damage on the Battle Logs.

import { gunCount, shipStats } from './ship-stats.js';

const PERCENT = 100;
const toTwoDecimals = (value) => Math.round(value * PERCENT) / PERCENT;

/**
 * `input` is { ships: [duellist, duellist], firstToSurrenderId }, a duellist being { ship, state } with the
 * state at the end of the game. Returns { rounds, modelledDamage, actualDamage, ratings, working }:
 * the three records are keyed by ship id; a rating is a percentage, or null when a division is by zero
 * (a ship that took no damage, or a paper duel that stops before its first round).
 */
export function performanceRating({ ships, firstToSurrenderId }) {
  const duellists = ships.map(paperDuellist);
  const firstToSurrender = duellists.find((duellist) => duellist.id === firstToSurrenderId);
  if (!firstToSurrender) throw new Error('The ship that surrendered first is not one of the two');
  const { rounds, modelled } = paperDuel(duellists, firstToSurrender);
  const [first, second] = duellists;
  const ratings = {
    [first.id]: ratingOf(first, second, modelled),
    [second.id]: ratingOf(second, first, modelled),
  };
  return {
    rounds,
    modelledDamage: modelled,
    actualDamage: Object.fromEntries(duellists.map(({ id, actualDamage }) => [id, actualDamage])),
    ratings,
    working: [
      ...duellists.map(factorsLine),
      ...duellists.map((duellist) => damageLine(duellist, modelled, rounds)),
      ...duellists.map((duellist) => ratingLine(duellist, ratings)),
    ],
  };
}

/** Steps 1 to 3: actual damage (hull and sails, not crew), Gunnery Factor and Gunnery Damage Number. */
function paperDuellist({ ship, state }) {
  const { hvn, ngm } = shipStats(ship);
  const broadsideGuns = gunCount(ship) / 2;
  const broadsideWeight = ship.guns.reduce((total, group) => total + (group.count / 2) * group.pounds, 0);
  return {
    id: ship.id,
    name: ship.name,
    actualDamage: state.hullDamage + state.sailDamage,
    broadsideGuns,
    gunneryFactor: broadsideGuns > 0 ? toTwoDecimals((broadsideWeight * ngm) / broadsideGuns) : 0,
    gunneryDamageNumber: broadsideGuns > 0 ? toTwoDecimals(hvn / gunCount(ship)) : null,
  };
}

/**
 * Steps 4 to 6: rounds are fought until the next one would model more damage on the ship that surrendered
 * first than she really took, or until the paper duel can do her no more damage.
 */
function paperDuel(duellists, firstToSurrender) {
  let modelled = Object.fromEntries(duellists.map(({ id }) => [id, 0]));
  let rounds = 0;
  for (;;) {
    const next = afterOneRound(duellists, modelled);
    const isStalled = next[firstToSurrender.id] === modelled[firstToSurrender.id];
    if (isStalled || next[firstToSurrender.id] > firstToSurrender.actualDamage) return { rounds, modelled };
    modelled = next;
    rounds += 1;
  }
}

/** Each ship deals her Gunnery Factor for every broadside gun she still has. */
function afterOneRound([first, second], modelled) {
  return {
    [first.id]: toTwoDecimals(modelled[first.id] + damageDealt(second, modelled[second.id])),
    [second.id]: toTwoDecimals(modelled[second.id] + damageDealt(first, modelled[first.id])),
  };
}

/** One gun is lost per complete Gunnery Damage Number of damage received (B.2.1). */
function damageDealt(duellist, damageReceived) {
  if (duellist.gunneryDamageNumber === null) return 0;
  const gunsLost = Math.floor(damageReceived / duellist.gunneryDamageNumber);
  return duellist.gunneryFactor * Math.max(0, duellist.broadsideGuns - gunsLost);
}

/** Step 7, as a percentage. */
function ratingOf(duellist, enemy, modelled) {
  if (duellist.actualDamage === 0 || modelled[enemy.id] === 0) return null;
  const damageTaken = modelled[duellist.id] / duellist.actualDamage;
  const damageDone = enemy.actualDamage / modelled[enemy.id];
  return Math.round(damageTaken * damageDone * PERCENT);
}

const factorsLine = ({ name, gunneryFactor, gunneryDamageNumber, broadsideGuns }) => ({
  text: `${name}: Gunnery Factor ${gunneryFactor} for each of ${broadsideGuns} broadside guns,`
    + ` Gunnery Damage Number ${gunneryDamageNumber ?? 'none'}`,
  rule: 'P.7',
});

const damageLine = ({ id, name, actualDamage }, modelled, rounds) => ({
  text: `${name}: ${modelled[id]} damage in the paper duel of ${rounds} rounds, ${actualDamage} on her Battle Log`,
  rule: 'P.7',
});

const ratingLine = ({ id, name }, ratings) => ({
  text: ratings[id] === null ? `${name}: no rating, a division by zero` : `${name} fought at ${ratings[id]}%`,
  rule: 'P.7',
});
