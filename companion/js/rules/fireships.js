// Fireships and burning your own ship (rules/core/fire.md L.1.1, L.3.1, L.3.2). The blast of the
// explosion is in fire.js (L.3.3).
//
// A ship being destroyed on purpose carries `selfDestruction`:
// { abandonedOnTurn, explosionRollsFromTurn, lastRollTurn }: the turn her last men leave her, the first
// turn her owner rolls for the explosion, and the turn of the latest roll (0 before the first).

import { menLost } from './boarding-state.js';
import { COMPASS_POINTS } from './compass.js';
import { damageCasualties } from './crew-losses.js';
import { STATUS_AFTER_EXPLOSION, BLAST_RADIUS_MM, resolveFireStart } from './fire.js';
import { HEADING_SAME, grappleBlockedReason, resolveGrapple } from './grappling.js';
import { headingAfter, turningPoints } from './orders.js';
import { DRIFTING, pointOfSail, pointsOffWind } from './sailing.js';
import { roundHalfUp } from './ship-stats.js';

export const FIRESHIPS = 'L.3';
export const ABANDON_FIRESHIP_WITHIN_CM = 50;

const TURNS_BEFORE_EXPLOSION_ROLLS = 4;
const EXPLODES_UP_TO = 60;
const PERCENT_DIE = 100;
const EXPLOSION_ROLL = 'explosion';
const CONTACT_FIRES_DIE = 6;
const CONTACT_FIRES_ROLL = 'fires';
const SHARE_OF_TURNING_POINTS_ON_WIND_SHIFT = 0.5;
const WIND_ASTERN = COMPASS_POINTS.length / 2;
// L.3.2 makes the grapple automatic and nobody boards a fireship: neither the size penalty (Z.2.3)
// nor the crew pools (Z.7) of the grappling rules apply.
const NO_HOUSE_RULES = new Set();

// Burning your own ship (L.1.1).
const BOAT_MANNING_TURNS = 2;
const CASUALTY_PCT_PER_EXTRA_TURN = 15;
const FIRE_PARTY_TURNS = 2;
const FIRE_PARTY_MEN = 20;

export function initialFireshipState() {
  return { isFireship: false, selfDestruction: null, driftsToLeeward: false };
}

// ---- Preparing a fireship (L.3.1) ----

/** Why the ship cannot be made a fireship, or null. `input` is { ship, state, time }. */
export function fireshipDesignationBlockedReason({ ship, state, time }) {
  if (state.isFireship) return `${ship.name} is already a fireship`;
  return time.turn > 1 ? 'Fireships are prepared before the game begins (L.3.1)' : null;
}

/** No dice. */
export function resolveFireshipDesignation(input) {
  const reason = fireshipDesignationBlockedReason(input);
  if (reason) throw new Error(reason);
  const { ship } = input;
  return {
    working: [{ text: 'prepared as a fireship before the game, sailed by a minimal crew', rule: 'L.3.1' }],
    changes: { [ship.id]: { isFireship: true } },
    summary: `${ship.name} is a fireship.`,
  };
}

// ---- The crew abandons the fireship (L.3.1) ----

/** `input` is { ship, state, time, distanceCm }: the distance to her target. */
export function fireshipAbandonBlockedReason({ ship, state, distanceCm }) {
  if (!state.isFireship) return `${ship.name} is not a fireship`;
  if (state.selfDestruction) return `The crew has already abandoned ${ship.name}`;
  return distanceCm > ABANDON_FIRESHIP_WITHIN_CM
    ? `The crew stays aboard until she is within ${ABANDON_FIRESHIP_WITHIN_CM} cm of her target (L.3.1)`
    : null;
}

/** No dice. */
export function resolveFireshipAbandon(input) {
  const reason = fireshipAbandonBlockedReason(input);
  if (reason) throw new Error(reason);
  const { ship, state, time, distanceCm } = input;
  const selfDestruction = selfDestructionFrom(time.turn);
  return {
    working: [
      {
        text: `${distanceCm} cm from the target: the crew abandons her, the helm tied on ${COMPASS_POINTS[state.heading]}`,
        rule: 'L.3.1',
      },
      explosionRollsLine(selfDestruction),
    ],
    changes: { [ship.id]: { shipAbandoned: true, selfDestruction } },
    summary: `${ship.name}'s crew abandons her; she holds her course.`,
    explosionRollsFromTurn: selfDestruction.explosionRollsFromTurn,
  };
}

const selfDestructionFrom = (abandonedOnTurn) => (
  { abandonedOnTurn, explosionRollsFromTurn: abandonedOnTurn + TURNS_BEFORE_EXPLOSION_ROLLS, lastRollTurn: 0 });

const explosionRollsLine = ({ abandonedOnTurn, explosionRollsFromTurn }) => ({
  text: `abandoned in turn ${abandonedOnTurn}: explosion rolls from turn ${explosionRollsFromTurn}, `
    + `the ${TURNS_BEFORE_EXPLOSION_ROLLS}th turn after`,
  rule: 'L.3.2',
});

// ---- The wind shifts on an abandoned fireship (L.3.1) ----

/** `input` is { ship, state, wind }: the wind after its shift. */
export function fireshipWindShiftBlockedReason({ ship, state }) {
  if (!state.isFireship || !state.selfDestruction) return `${ship.name} is not an abandoned fireship`;
  return state.driftsToLeeward ? `${ship.name} already drifts to leeward` : null;
}

/** No dice. */
export function resolveFireshipWindShift(input) {
  const reason = fireshipWindShiftBlockedReason(input);
  if (reason) throw new Error(reason);
  const { ship, state, wind } = input;
  const offWind = pointsOffWind(state.heading, wind.from);
  if (pointOfSail(ship, offWind) === DRIFTING) {
    return {
      working: [{
        text: `the shift leaves her ${offWind} points off the wind, sailing into it: she stops and from next `
          + 'turn drifts to leeward at drifting speed',
        rule: 'L.3.1',
      }],
      changes: { [ship.id]: { driftsToLeeward: true } },
      summary: `${ship.name} is taken aback by the wind shift: she stops and will drift to leeward.`,
      heading: state.heading,
    };
  }
  const points = Math.min(pointsToBearAway(ship, state), WIND_ASTERN - offWind);
  const heading = headingAfter(state.heading, [{ points: points * bearingAwayDirection(state.heading, wind.from) }]);
  return {
    working: [{
      text: `she bears away ${points} points, half of her ${turningPoints(ship, state)} turning points and no `
        + `further than dead before the wind: ${COMPASS_POINTS[state.heading]} → ${COMPASS_POINTS[heading]}`,
      rule: 'L.3.1',
    }],
    changes: heading === state.heading ? {} : { [ship.id]: { heading } },
    summary: `${ship.name} bears away from the new wind to ${COMPASS_POINTS[heading]}.`,
    heading,
  };
}

const pointsToBearAway = (ship, state) => (
  roundHalfUp(turningPoints(ship, state) * SHARE_OF_TURNING_POINTS_ON_WIND_SHIFT));

/** 1 when turning to starboard takes the bow further from the wind, −1 when turning to port does. */
function bearingAwayDirection(heading, windFrom) {
  const toStarboard = headingAfter(heading, [{ points: 1 }]);
  return pointsOffWind(toStarboard, windFrom) > pointsOffWind(heading, windFrom) ? 1 : -1;
}

// ---- The fireship touches her target (L.3.2) ----

/** `input` is { fireship, target, time, rules }, the two sides as { ship, state }. */
export function fireshipContactBlockedReason({ fireship, target, time }) {
  if (!fireship.state.isFireship) return `${fireship.ship.name} is not a fireship`;
  if (!fireship.state.selfDestruction) return `${fireship.ship.name}'s crew has not abandoned her yet (L.3.1)`;
  return grappleBlockedReason(grappleOf({ fireship, target, time }));
}

/** Rolls: `fires` (d6), rolled by the target. */
export function fireshipContactRollsNeeded(input, rolls) {
  const isRolled = !fireshipContactBlockedReason(input) && rolls[CONTACT_FIRES_ROLL] === undefined;
  return isRolled
    ? [{ key: CONTACT_FIRES_ROLL, label: `${input.target.ship.name}: fires started`, die: CONTACT_FIRES_DIE }]
    : [];
}

export function resolveFireshipContact(input, rolls) {
  const reason = fireshipContactBlockedReason(input);
  if (reason) throw new Error(reason);
  if (fireshipContactRollsNeeded(input, rolls).length > 0) throw new Error(`Rolls missing: ${CONTACT_FIRES_ROLL}`);
  const { fireship, target, rules } = input;
  const targetId = target.ship.id;
  const grapple = resolveGrapple(grappleOf(input), {});
  const grappledTarget = { ...target.state, ...grapple.changes[targetId] };
  const fireCount = rolls[CONTACT_FIRES_ROLL];
  const fires = resolveFireStart({ ship: target.ship, state: grappledTarget, rules, count: fireCount });
  return {
    working: [
      { text: `${fireship.ship.name} touches ${target.ship.name}: grappled automatically`, rule: 'L.3.2' },
      ...grapple.working.filter((line) => line.rule !== 'I.1'),
      { text: `d6 = ${fireCount} fires on ${target.ship.name}; her crew may not board the fireship`, rule: 'L.3.2' },
      ...fires.working,
    ],
    changes: { ...grapple.changes, [targetId]: { ...grapple.changes[targetId], ...fires.changes[targetId] } },
    summary: `${fireship.ship.name} grapples ${target.ship.name} and starts ${fireCount} `
      + `${fireCount === 1 ? 'fire' : 'fires'} aboard her.`,
    fireCount,
  };
}

const grappleOf = ({ fireship, target, time }) => (
  { grappler: fireship, target, relativeHeading: HEADING_SAME, time, rules: NO_HOUSE_RULES });

// ---- Burning your own ship (L.1.1) ----

/** `input` is { ship, state, time, rules }. */
export function shipBurningBlockedReason({ ship, state }) {
  if (state.isFireship) return `${ship.name} is a fireship: her crew abandons her near the target (L.3.1)`;
  if (state.selfDestruction) return `${ship.name} is already being burnt`;
  return state.shipAbandoned ? `${ship.name} has been abandoned` : null;
}

/** No dice. Returns also { abandonedOnTurn, explosionRollsFromTurn }. */
export function resolveShipBurning(input) {
  const reason = shipBurningBlockedReason(input);
  if (reason) throw new Error(reason);
  const { ship, state, time, rules } = input;
  const casualties = menLost({ state, damageCasualties: damageCasualties(ship, state, rules).casualties });
  const casualtyPct = (casualties / ship.crew) * PERCENT_DIE;
  const woundedTurns = Math.floor(casualtyPct / CASUALTY_PCT_PER_EXTRA_TURN);
  // The turn of the order is the first turn of the work.
  const abandonedOnTurn = time.turn + BOAT_MANNING_TURNS + woundedTurns + FIRE_PARTY_TURNS - 1;
  const selfDestruction = selfDestructionFrom(abandonedOnTurn);
  return {
    working: [
      { text: `manning the boats: ${BOAT_MANNING_TURNS} turns`, rule: 'L.1.1' },
      {
        text: `unloading the wounded: ${casualties} casualties are ${Math.floor(casualtyPct)}% of the crew, `
          + `1 turn per ${CASUALTY_PCT_PER_EXTRA_TURN}% = ${woundedTurns} turns`,
        rule: 'L.1.1',
      },
      {
        text: `a fire party of ${FIRE_PARTY_MEN} men places the combustibles: ${FIRE_PARTY_TURNS} turns, `
          + `then abandons ship at the end of turn ${abandonedOnTurn}`,
        rule: 'L.1.1',
      },
      { ...explosionRollsLine(selfDestruction), rule: 'L.1.1' },
    ],
    changes: { [ship.id]: { selfDestruction } },
    summary: `${ship.name} is to be burnt: abandoned at the end of turn ${abandonedOnTurn}, `
      + `explosion rolls from turn ${selfDestruction.explosionRollsFromTurn}.`,
    abandonedOnTurn,
    explosionRollsFromTurn: selfDestruction.explosionRollsFromTurn,
  };
}

/** End of `turn`: the fire party leaves a ship being burnt. Returns { fields, working }. */
export function selfDestructionAtEndOfTurn(state, turn) {
  const isLeftNow = state.selfDestruction?.abandonedOnTurn === turn && !state.shipAbandoned;
  return isLeftNow
    ? { fields: { shipAbandoned: true }, working: [{ text: 'the fire party abandons ship', rule: 'L.1.1' }] }
    : { fields: {}, working: [] };
}

// ---- The explosion roll (L.1.1, L.3.2) ----

/** `input` is { ship, state, time }. One roll a turn from `explosionRollsFromTurn`. */
export function explosionRollBlockedReason({ ship, state, time }) {
  const { selfDestruction } = state;
  if (!selfDestruction) return `${ship.name} is not set to explode`;
  if (time.turn < selfDestruction.explosionRollsFromTurn) {
    return `The first explosion roll is in turn ${selfDestruction.explosionRollsFromTurn}`;
  }
  return selfDestruction.lastRollTurn === time.turn ? 'The explosion roll of this turn has been made' : null;
}

/** Rolls: `explosion` (d100). */
export function explosionRollsNeeded(input, rolls) {
  const isRolled = !explosionRollBlockedReason(input) && rolls[EXPLOSION_ROLL] === undefined;
  return isRolled
    ? [{ key: EXPLOSION_ROLL, label: `${input.ship.name} explodes on 1–${EXPLODES_UP_TO}`, die: PERCENT_DIE }]
    : [];
}

export function resolveExplosionRoll(input, rolls) {
  const reason = explosionRollBlockedReason(input);
  if (reason) throw new Error(reason);
  if (explosionRollsNeeded(input, rolls).length > 0) throw new Error(`Rolls missing: ${EXPLOSION_ROLL}`);
  const { ship, state, time } = input;
  const roll = rolls[EXPLOSION_ROLL];
  const exploded = roll <= EXPLODES_UP_TO;
  const rollLine = (outcome) => (
    { text: `explodes on 1–${EXPLODES_UP_TO}, rolled ${roll}: ${outcome}`, rule: state.isFireship ? 'L.3.2' : 'L.1.1' });
  if (!exploded) {
    return {
      working: [rollLine('no explosion, roll again next turn')],
      changes: { [ship.id]: { selfDestruction: { ...state.selfDestruction, lastRollTurn: time.turn } } },
      summary: `${ship.name} does not explode this turn.`,
      exploded,
    };
  }
  return {
    working: [
      rollLine('she blows up'),
      { text: `ships within ${BLAST_RADIUS_MM} mm roll for fires`, rule: 'L.3.3' },
    ],
    changes: { [ship.id]: { fires: [], surrenderPoints: 0, status: STATUS_AFTER_EXPLOSION, selfDestruction: null } },
    summary: `${ship.name} explodes.`,
    exploded,
  };
}
