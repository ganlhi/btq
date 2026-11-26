// Collisions, running afoul, line-ahead spacing and ramming (rules/core/collisions.md K.1–K.3, P.3;
// rules/house-rules/movement.md K.4).
//
// Two fouled ships each hold a record of the other in `fouledWith`:
// { shipId, sinceTurn, speed }, `speed` being the average of their speeds (mm) when they fouled.
// Ships of the same `side` are friendly; any other pair is belligerent.

import { roundHalfUp, shipStats } from './ship-stats.js';
import { sailNames } from './ship-classes.js';

export const RAMMING = 'K.4';
export const MINIMUM_SPACING_MM = 100;

const PERCENT_DIE = 100;
const MINOR_COLLISION_UP_TO = 25;
const MINOR_COLLISION_HULL_PCT = 5;
const STILL_FOULED_UP_TO = 25;
const BOWSPRIT_BROKEN_UP_TO = 35;
const BOWSPRIT_SAIL = 0;
const RAMMER_HULL_PCT = 3;
const RAMMED_HULL_PCT = 8;

export function initialCollisionState() {
  return { fouledWith: [] };
}

// ---- Collision (K.1.1, K.2.1) ----

/**
 * `input` is { ships: [a, b], states: { [shipId]: state }, speeds: { [shipId]: mm this turn }, time }.
 * Rolls: `collision:<ship id>` (d100) for each of two friendly ships; belligerents foul without a roll.
 */
export function collisionRollsNeeded({ ships }, rolls) {
  if (!areFriendly(ships)) return [];
  return ships.map(collisionRoll).filter(({ key }) => rolls[key] === undefined);
}

export function resolveCollision(input, rolls) {
  assertNoRollMissing(collisionRollsNeeded(input, rolls));
  return areFriendly(input.ships) ? friendlyCollision(input, rolls) : runAfoul(input);
}

/** Each friendly ship rolls for herself; one fouling result is enough to entangle the pair. */
function friendlyCollision(input, rolls) {
  const { ships, states } = input;
  const isMinor = (ship) => rolls[collisionKey(ship)] <= MINOR_COLLISION_UP_TO;
  const damaged = ships.filter(isMinor);
  const fouled = damaged.length < ships.length;
  const damage = damaged.map((ship) => hullDamage(ship, states[ship.id], MINOR_COLLISION_HULL_PCT, 'K.1.1'));
  const rollLines = ships.map((ship) => ({
    text: `${ship.name}: rolled ${rolls[collisionKey(ship)]}: `
      + `${isMinor(ship) ? `minor collision (1–${MINOR_COLLISION_UP_TO})` : 'fouled'}`,
    rule: 'K.1.1',
  }));
  const fouling = fouled ? foul(input, 'K.1.1') : { changes: {}, working: [] };
  return {
    working: [...rollLines, ...damage.map(({ line }) => line), ...fouling.working],
    changes: mergedChanges([...damage.map(({ changes }) => changes), fouling.changes]),
    summary: `${names(ships)} collide: ${fouled ? 'fouled' : 'minor collision'}`
      + `${damaged.length > 0 ? `, hull damage to ${names(damaged)}` : ''}.`,
    fouled,
    ...damageReport(damaged),
  };
}

function runAfoul(input) {
  const fouling = foul(input, 'K.2.1');
  return {
    ...fouling,
    summary: `${names(input.ships)} run afoul of each other: only a boarding action can free them.`,
    fouled: true,
    ...damageReport([]),
  };
}

// ---- Ramming (K.4) ----

/** `input` is { rammer, target, states, speeds, time, rules }. No dice. */
export function resolveRam({ rammer, target, states, speeds, time, rules }) {
  if (!rules.has(RAMMING)) throw new Error('Ramming (K.4) is not applied in this game');
  const ships = [rammer, target];
  const damage = [
    hullDamage(rammer, states[rammer.id], RAMMER_HULL_PCT, 'K.4.2'),
    hullDamage(target, states[target.id], RAMMED_HULL_PCT, 'K.4.3'),
  ];
  const fouling = foul({ ships, states, speeds, time }, 'K.4.4');
  return {
    working: [...damage.map(({ line }) => line), ...fouling.working],
    changes: mergedChanges([...damage.map(({ changes }) => changes), fouling.changes]),
    summary: `${rammer.name} rams ${target.name}: both damaged and fouled.`,
    fouled: true,
    ...damageReport(ships),
  };
}

// ---- Release (K.1.2, K.2.1) ----

/**
 * End of turn, for two fouled friendly ships. `input` is { ships: [a, b], states, time }.
 * Rolls: `release` (d100) at the end of the turn they fouled; free without a roll one turn later.
 */
export function releaseRollsNeeded(input, rolls) {
  const isRolled = areFriendly(input.ships) && contactTurn(input) === 1 && rolls.release === undefined;
  return isRolled ? [{ key: 'release', label: `${names(input.ships)}: break free`, die: PERCENT_DIE }] : [];
}

export function resolveRelease(input, rolls) {
  assertNoRollMissing(releaseRollsNeeded(input, rolls));
  const { ships } = input;
  if (!areFriendly(ships)) {
    return stillFouled(ships, { text: 'belligerents break free only through a boarding action', rule: 'K.2.1' });
  }
  if (contactTurn(input) > 1) {
    return released(input, { text: 'end of the 2nd turn of contact: free, no roll', rule: 'K.1.2' });
  }
  const text = `end of the 1st turn of contact: free on ${STILL_FOULED_UP_TO + 1}–100, rolled ${rolls.release}`;
  return rolls.release > STILL_FOULED_UP_TO
    ? released(input, { text: `${text}: free`, rule: 'K.1.2' })
    : stillFouled(ships, { text: `${text}: still fouled`, rule: 'K.1.2' });
}

/** Frees two ships outright: after a boarding action cut them loose (I.5.2), or by hand. No dice. */
export function resolveManualRelease(input) {
  return released(input, { text: 'cut free', rule: 'K.2.1' });
}

function released({ ships, states }, line) {
  const [a, b] = ships;
  const without = (ship, other) => ({
    fouledWith: states[ship.id].fouledWith.filter((record) => record.shipId !== other.id),
  });
  return {
    working: [line],
    changes: { [a.id]: without(a, b), [b.id]: without(b, a) },
    summary: `${names(ships)} are free of each other.`,
    released: true,
  };
}

function stillFouled(ships, line) {
  return { working: [line], changes: {}, summary: `${names(ships)} remain fouled.`, released: false };
}

/** 1 in the turn the ships fouled, 2 in the next. */
function contactTurn({ ships: [a, b], states, time }) {
  const record = states[a.id].fouledWith.find(({ shipId }) => shipId === b.id);
  if (!record) throw new Error(`${a.name} and ${b.name} are not fouled`);
  return time.turn - record.sinceTurn + 1;
}

// ---- Speed when afoul (K.3.1) ----

/**
 * Speed in mm of a fouled ship this turn: the average at contact, halved for each turn since,
 * never under the drifting speed (an input from the movement rules). Null when the ship is not fouled.
 * At the drifting speed the ships drift downwind.
 */
export function fouledSpeed(state, time, driftSpeed) {
  const record = state.fouledWith.at(-1);
  if (!record) return null;
  const halvings = time.turn - record.sinceTurn;
  return Math.max(driftSpeed, roundHalfUp(record.speed / 2 ** halvings));
}

// ---- Line-ahead spacing challenge (P.3) ----

/** `input` is { follower, leader, states, distanceMm }. Rolls: `spacing` (d100) when under 10 cm. */
export function spacingRollsNeeded({ follower, distanceMm }, rolls) {
  const isRolled = distanceMm < MINIMUM_SPACING_MM && rolls.spacing === undefined;
  return isRolled ? [{ key: 'spacing', label: `${follower.name}: following too close`, die: PERCENT_DIE }] : [];
}

export function resolveSpacing(input, rolls) {
  assertNoRollMissing(spacingRollsNeeded(input, rolls));
  const { follower, leader, distanceMm } = input;
  if (distanceMm >= MINIMUM_SPACING_MM) {
    const text = `${distanceMm} mm apart, at least ${MINIMUM_SPACING_MM} mm: spacing is legal`;
    return spacingResult(follower, leader, { working: [{ text, rule: 'P.3' }], changes: {} }, []);
  }
  const text = `${distanceMm} mm apart, under ${MINIMUM_SPACING_MM} mm: `
    + `bowsprit broken on 1–${BOWSPRIT_BROKEN_UP_TO}, rolled ${rolls.spacing}`;
  if (rolls.spacing > BOWSPRIT_BROKEN_UP_TO) {
    const line = { text: `${text}: no damage, the ships must separate to ${MINIMUM_SPACING_MM} mm`, rule: 'P.3' };
    return spacingResult(follower, leader, { working: [line], changes: {} }, []);
  }
  return spacingResult(follower, leader, bowspritBroken(input, text), [leader]);
}

function bowspritBroken({ follower, leader, states }, text) {
  const { svn } = shipStats(leader);
  const damage = roundHalfUp(svn / 2);
  const sailsLost = states[follower.id].sailsLost;
  const isAlreadyLost = sailsLost.includes(BOWSPRIT_SAIL);
  const sail = sailNames(follower.sails)[BOWSPRIT_SAIL];
  return {
    working: [
      { text: `${text}: ${follower.name} loses her bowsprit and its sail (${sail})`, rule: 'P.3' },
      { text: `${leader.name}: ½ of SVN ${svn} = ${damage} hull damage`, rule: 'P.3' },
    ],
    changes: {
      ...(isAlreadyLost ? {} : { [follower.id]: { sailsLost: [...sailsLost, BOWSPRIT_SAIL] } }),
      [leader.id]: { hullDamage: states[leader.id].hullDamage + damage },
    },
  };
}

function spacingResult(follower, leader, { working, changes }, damaged) {
  const bowspritLost = damaged.length > 0;
  return {
    working,
    changes,
    summary: bowspritLost
      ? `${follower.name} breaks her bowsprit on ${leader.name}.`
      : `${follower.name} and ${leader.name}: no damage from the spacing challenge.`,
    bowspritLost,
    ...damageReport(damaged),
  };
}

// ---- Shared ----

const areFriendly = ([a, b]) => a.side === b.side;

const collisionKey = (ship) => `collision:${ship.id}`;
const collisionRoll = (ship) => ({ key: collisionKey(ship), label: `${ship.name}: collision`, die: PERCENT_DIE });

function foul({ ships, states, speeds, time }, rule) {
  const [a, b] = ships;
  const speed = roundHalfUp((speeds[a.id] + speeds[b.id]) / 2);
  const withRecord = (ship, other) => ({
    fouledWith: [...states[ship.id].fouledWith, { shipId: other.id, sinceTurn: time.turn, speed }],
  });
  return {
    working: [
      { text: `${names(ships)} are fouled`, rule },
      {
        text: `fouled speed: average of ${speeds[a.id]} and ${speeds[b.id]} mm = ${speed} mm, halved each turn`,
        rule: 'K.3.1',
      },
    ],
    changes: { [a.id]: withRecord(a, b), [b.id]: withRecord(b, a) },
  };
}

/** Hull damage as a percentage of the ship's own HVN (decision Q23 for K.4). */
function hullDamage(ship, state, pct, rule) {
  const { hvn } = shipStats(ship);
  const damage = roundHalfUp(hvn * pct / 100);
  return {
    line: { text: `${ship.name}: ${pct}% of HVN ${hvn} = ${damage} hull damage`, rule },
    changes: { [ship.id]: { hullDamage: state.hullDamage + damage } },
  };
}

/** Merges per-ship changes without losing a ship's earlier fields. */
function mergedChanges(changeSets) {
  const merged = {};
  for (const changes of changeSets) {
    for (const [shipId, fields] of Object.entries(changes)) merged[shipId] = { ...merged[shipId], ...fields };
  }
  return merged;
}

const damageReport = (damaged) => ({
  needsDamageCheck: damaged.length > 0,
  damagedShipIds: damaged.map((ship) => ship.id),
});

function assertNoRollMissing(needed) {
  if (needed.length > 0) throw new Error(`Rolls missing: ${needed.map(({ key }) => key).join(', ')}`);
}

const names = (ships) => ships.map((ship) => ship.name).join(' and ');
