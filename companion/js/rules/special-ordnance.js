// Land guns, howitzers and mortars (rules/core/special-ordnance.md F.7, F.8, Q; fires from shells L.1.2).
//
// None of these is a ship of the game: each resolver takes the ship fired on and a description of the
// battery, { guns, pounds, nation, service, quality? }, and changes the target only.
// Distances are in cm at 1/1200.

import { ALTERNATE_RANGES, HOWITZER_RANGE, LONG_GUN_RANGES } from '../../../shared/tables.js';
import { initialBoardingState } from './boarding-state.js';
import { initialFireState, resolveFireStart } from './fire.js';
import { DAMAGE_COLUMNS, fireProblem, fireRollsNeeded, resolveFire } from './gunnery.js';
import { damagePacket, initialGunneryState } from './gunnery-state.js';
import {
  AIM_HIGH, AT_ANCHOR_BONUS, BAND_NAMES, CLOSE, CLOSE_RANGE_BONUS, FULL_SAIL_SAIL_DAMAGE_FACTOR, MAX_FIRING_ROLL,
  MEDIUM, POINT_BLANK, isWithin, rangeBand, rangeChart, rangeModifiers,
} from './gunnery-tables.js';
import { STATUSES } from './statuses.js';
import { gunneryModifier, roundHalfUp } from './ship-stats.js';

export const SPECIAL_ORDNANCE = 'Q';

export const ON_LAND = 'land';
export const ON_ANCHORED_SHIP = 'anchoredShip';

export const MORTAR_MIN_RANGE_CM = 40;
export const MORTAR_MAX_RANGE_CM = 180;
export const MORTAR_ROUNDS = 20;

const PERCENT_DIE = 100;
const FIRE_STARTS_UP_TO = 35;

const LAND_GUN_BONUS = 30;
const BATTERY_ID = 'landBattery';
// A battery is given to the gunnery rules as a ship whose guns all bear from one face.
const BATTERY_FACE = 'bow';
// Rated, so that the ban on unrated ships firing in a gale (C.3.2) leaves a battery alone.
const BATTERY_STAND_IN_CLASS = '1st rate';
const HIT_ROLL_PREFIX = 'hit:';

const HOWITZER_POINT_BLANK_CM = 2;
const HOWITZER_CHART = { pointBlank: HOWITZER_POINT_BLANK_CM, limits: HOWITZER_RANGE.slice(1) };
const HOWITZER_HIT_ROLL = 'hit';

const MORTAR_RELOAD_TURNS = 3;
const SHELL_EXPLODES_UP_TO = 70;
const DIRECT_HIT_FROM = 91;
const ACCURACY_ROLL = 'accuracy';
const EXPLOSION_ROLL = 'explodes';
const SHELL_FIRE_ROLL = 'fire';
// Q.2, highest rolls first: [lowest roll, cm from the target centre, compass direction on the table].
const MORTAR_SCATTER = [
  [86, 15, 'North'], [81, 15, 'South'],
  [71, 20, 'N.E.'], [61, 20, 'N.W.'], [51, 20, 'S.E.'], [41, 20, 'S.W.'],
  [31, 30, 'North'], [21, 30, 'East'], [11, 30, 'West'], [1, 30, 'South'],
];
// Q.3: damage of an exploding shell and of one that fails to explode.
const MORTAR_DAMAGE = {
  '13"': { exploding: { hull: 300, sail: 150 }, unexploded: { hull: 33, sail: 16 } },
  '10"': { exploding: { hull: 180, sail: 90 }, unexploded: { hull: 16, sail: 8 } },
  '8"': { exploding: { hull: 108, sail: 54 }, unexploded: { hull: 9, sail: 4 } },
  '5.8"': { exploding: { hull: 60, sail: 30 }, unexploded: { hull: 5, sail: 2 } },
  '4.6"': { exploding: { hull: 30, sail: 15 }, unexploded: { hull: 3, sail: 1 } },
};
export const MORTAR_CALIBRES = Object.keys(MORTAR_DAMAGE);

// ---- Land guns (F.7.2, F.7.4) ----

/** Calibres of long gun, in pounds, that have a range chart under the applied rules, heaviest first. */
export function landGunCalibres(rules) {
  const listed = [
    ...LONG_GUN_RANGES.flatMap(([labels]) => labels.split(', ')),
    ...ALTERNATE_RANGES.map(([label]) => label).filter((label) => label.endsWith('# long')),
  ].map((label) => Number.parseInt(label, 10));
  return [...new Set(listed)]
    .filter((pounds) => rangeChart({ pounds, carronade: false }, rules))
    .sort((a, b) => b - a);
}

/**
 * A land battery fires on a ship as a ship would, with +30 to every firing roll.
 * `input` is { rules, time, wind, target, targetState, battery, aim, shot, rangeCm, targetSide, rake }.
 * Rolls: those of a ship's fire (gunnery.js).
 */
export const landGunFireProblem = (input) => fireProblem(asShipFire(input));

export const landGunFireRollsNeeded = (input, rolls) => fireRollsNeeded(asShipFire(input), withLandGunBonus(rolls));

export function resolveLandGunFire(input, rolls) {
  const fire = resolveFire(asShipFire(input), withLandGunBonus(rolls));
  if (!fire.complete) return fire;
  const { target, targetState } = input;
  const packet = { ...fire.changes[target.id].pendingDamage.at(-1), from: null };
  return {
    ...fire,
    working: [...landGunBonusLines(rolls), ...fire.working],
    changes: { [target.id]: { pendingDamage: [...targetState.pendingDamage, packet] } },
    summary: `A land battery fires on ${target.name}: ${damageText(fire.damage)}.`,
  };
}

function asShipFire(input) {
  const { battery, shot } = input;
  return {
    ...input, gauge: null, isPartial: false, side: BATTERY_FACE,
    firer: {
      id: BATTERY_ID, name: 'The land battery', className: BATTERY_STAND_IN_CLASS,
      nation: battery.nation, service: battery.service, quality: battery.quality,
      guns: [{ count: battery.guns, pounds: battery.pounds, carronade: false, position: BATTERY_FACE }],
    },
    firerState: {
      status: STATUSES[0],
      gunsLost: { [BATTERY_FACE]: [0] },
      ...initialGunneryState(), ...initialFireState(), ...initialBoardingState(),
      loadedShot: { [BATTERY_FACE]: shot },
    },
  };
}

/** The gunnery rules add their own bonuses and keep the roll within 0–100 (DISC-08). */
function withLandGunBonus(rolls) {
  return Object.fromEntries(Object.entries(rolls).map(
    ([key, roll]) => [key, key.startsWith(HIT_ROLL_PREFIX) ? roll + LAND_GUN_BONUS : roll]));
}

function landGunBonusLines(rolls) {
  return Object.entries(rolls)
    .filter(([key]) => key.startsWith(HIT_ROLL_PREFIX))
    .map(([, roll]) => ({
      text: `land guns: firing roll ${roll} + ${LAND_GUN_BONUS} = ${roll + LAND_GUN_BONUS}`, rule: 'F.7.2',
    }));
}

function damageText(damage) {
  const parts = [
    ...DAMAGE_COLUMNS.filter((column) => damage[column] > 0).map((column) => `${damage[column]} ${column} damage`),
    ...(damage.casualties > 0 ? [`${damage.casualties} crew casualties`] : []),
  ];
  return parts.join(', ') || 'no damage';
}

// ---- Howitzers (F.7.6, F.8) ----

/**
 * `input` is { rules, target, targetState, battery, platform, aim, rangeCm, targetSide }: `platform` is
 * ON_LAND or ON_ANCHORED_SHIP. Rolls: `hit` (d100) beyond point blank, then `fire:<n>` (d100) per hit.
 */
export function howitzerFireProblem({ rangeCm }) {
  const { limits } = HOWITZER_CHART;
  return rangeBand(HOWITZER_CHART, rangeCm) ? null : `Howitzers reach ${limits.at(-1)} cm: out of range (F.8)`;
}

export function howitzerFireRollsNeeded(input, rolls) {
  if (howitzerFireProblem(input)) return [];
  const { battery } = input;
  const hitRoll = { key: HOWITZER_HIT_ROLL, label: `Firing roll, ${battery.guns} howitzers`, die: PERCENT_DIE };
  const isHitRollDue = howitzerBand(input) !== POINT_BLANK && rolls[HOWITZER_HIT_ROLL] === undefined;
  return isHitRollDue ? [hitRoll] : missing(shellFireRolls(howitzerHits(input, rolls).hits), rolls);
}

export function resolveHowitzerFire(input, rolls) {
  const problem = howitzerFireProblem(input);
  if (problem) throw new Error(problem);
  assertNoRollMissing(howitzerFireRollsNeeded(input, rolls));
  const { rules, target, targetState, battery, aim, rangeCm, targetSide } = input;
  const band = howitzerBand(input);
  const { hits, working: hitLines } = howitzerHits(input, rolls);
  const modifier = gunneryModifier(battery);
  const points = roundHalfUp(hits * battery.pounds * modifier);
  const damage = shellDamageByColumn(input, band, points);
  const fires = shellFireRolls(hits).map(({ key }) => rolls[key]);
  const struck = strike({ ship: target, state: targetState, rules, side: targetSide, damage, fires });
  return {
    working: [
      { text: `${rangeCm} cm is ${BAND_NAMES[band]} range for a howitzer`, rule: 'F.8' },
      ...hitLines,
      {
        text: `damage = H × P × N = ${hits} × ${battery.pounds} × ${modifier} → ${points}, as a gun of the calibre`,
        rule: 'F.8',
      },
      {
        text: `aimed ${aim} at ${BAND_NAMES[band]} range: ${damage.hull} to the hull, ${damage.sail} to the sails`,
        rule: 'F.4',
      },
      ...struck.working,
    ],
    changes: struck.changes,
    summary: `Howitzers fire on ${target.name}: ${hits} ${hits === 1 ? 'hit' : 'hits'}, `
      + `${struck.damage.hull} hull and ${struck.damage.sail} sail damage, ${fireCountText(struck.fireCount)}.`,
    hits,
    damage: struck.damage,
    fireCount: struck.fireCount,
  };
}

const howitzerBand = ({ rangeCm }) => rangeBand(HOWITZER_CHART, rangeCm);

/** Hits as for any gun (F.6, F.9); howitzers on an anchored ship fire with her +25 (F.7.1). */
function howitzerHits(input, rolls) {
  const { rules, battery, platform } = input;
  const band = howitzerBand(input);
  if (band === POINT_BLANK) {
    return {
      hits: battery.guns,
      working: [{ text: `every howitzer hits at point blank, hits = ${battery.guns}`, rule: 'F.6.1' }],
    };
  }
  const roll = rolls[HOWITZER_HIT_ROLL];
  const bonuses = [
    band === CLOSE && { value: CLOSE_RANGE_BONUS, text: 'Close range', rule: 'F.6' },
    platform === ON_ANCHORED_SHIP && { value: AT_ANCHOR_BONUS, text: 'firing at anchor', rule: 'F.7.1' },
  ].filter(Boolean);
  const modified = Math.min(MAX_FIRING_ROLL, roll + bonuses.reduce((total, { value }) => total + value, 0));
  const rangeModifier = rangeModifiers(rules)[band];
  const hits = roundHalfUp((modified / PERCENT_DIE) * rangeModifier * battery.guns);
  return {
    hits,
    working: [
      ...bonuses.map(({ value, text, rule }) => ({ text: `+${value} to the roll, ${text}`, rule })),
      {
        text: `roll ${roll} → ${modified}: hits = ${modified / PERCENT_DIE} × ${rangeModifier} × ${battery.guns}`
          + ` → ${hits}`,
        rule: 'F.9',
      },
    ],
  };
}

/** High fire, and all fire beyond Medium range, strikes the sails (F.4, F.5). */
function shellDamageByColumn({ aim }, band, points) {
  const strikesSails = aim === AIM_HIGH || !isWithin(band, MEDIUM);
  return strikesSails ? { hull: 0, sail: points } : { hull: points, sail: 0 };
}

const shellFireRolls = (hits) => Array.from({ length: hits }, (_, index) => (
  { key: `fire:${index + 1}`, label: `Hit ${index + 1}: a fire starts on 1–${FIRE_STARTS_UP_TO}`, die: PERCENT_DIE }));

// ---- Mortars (Q, range limits of F.7.5) ----

/**
 * One mortar fires one shell at a ship, the target centre.
 * `input` is { ship, state, rules, time, calibre, rangeCm, roundsFired, lastFiredTurn }: the last two are
 * the mortar's rounds already fired and the turn of its previous shot (0 when it has not fired).
 * Rolls: `accuracy` (d100); on a direct hit, those of resolveMortarHit.
 */
export function mortarShotProblem({ time, rangeCm, roundsFired, lastFiredTurn }) {
  if (rangeCm < MORTAR_MIN_RANGE_CM || rangeCm > MORTAR_MAX_RANGE_CM) {
    return `Mortars fire between ${MORTAR_MIN_RANGE_CM} and ${MORTAR_MAX_RANGE_CM} cm (F.7.5)`;
  }
  if (roundsFired >= MORTAR_ROUNDS) return `The mortar has fired its ${MORTAR_ROUNDS} rounds (Q.5.2)`;
  const readyTurn = lastFiredTurn + MORTAR_RELOAD_TURNS;
  const isReloading = lastFiredTurn > 0 && time.turn < readyTurn;
  return isReloading ? `Reloading until turn ${readyTurn} (Q.1.3)` : null;
}

export function mortarShotRollsNeeded(input, rolls) {
  if (mortarShotProblem(input)) return [];
  if (rolls[ACCURACY_ROLL] === undefined) {
    return [{ key: ACCURACY_ROLL, label: 'Mortar accuracy', die: PERCENT_DIE }];
  }
  return isDirectHit(rolls) ? mortarHitRollsNeeded(input, rolls) : [];
}

export function resolveMortarShot(input, rolls) {
  const problem = mortarShotProblem(input);
  if (problem) throw new Error(problem);
  assertNoRollMissing(mortarShotRollsNeeded(input, rolls));
  const { ship, time, calibre, roundsFired } = input;
  const nextShotTurn = time.turn + MORTAR_RELOAD_TURNS;
  const landing = landingOf(rolls[ACCURACY_ROLL]);
  const hit = isDirectHit(rolls) ? resolveMortarHit(input, rolls) : null;
  const roundLine = {
    text: `round ${roundsFired + 1} of ${MORTAR_ROUNDS}; the mortar fires again in turn ${nextShotTurn} at the earliest`,
    rule: 'Q.1.3',
  };
  const accuracyLine = { text: `accuracy roll ${rolls[ACCURACY_ROLL]}: ${landing.text}`, rule: 'Q.2' };
  return {
    working: [roundLine, accuracyLine, ...(hit ? hit.working : [])],
    changes: hit ? hit.changes : {},
    summary: hit
      ? `A ${calibre} mortar fires at ${ship.name}: direct hit. ${hit.summary}`
      : `A ${calibre} mortar fires at ${ship.name}: the shell lands ${landing.distanceCm} cm ${landing.direction} `
        + 'of her centre.',
    isDirectHit: Boolean(hit),
    landing: { distanceCm: landing.distanceCm, direction: landing.direction },
    roundsFired: roundsFired + 1,
    nextShotTurn,
  };
}

const isDirectHit = (rolls) => rolls[ACCURACY_ROLL] >= DIRECT_HIT_FROM;

function landingOf(roll) {
  if (roll >= DIRECT_HIT_FROM) return { distanceCm: 0, direction: null, text: 'direct hit on the target centre' };
  const [, distanceCm, direction] = MORTAR_SCATTER.find(([from]) => roll >= from);
  return {
    distanceCm,
    direction,
    text: `the shell lands ${distanceCm} cm ${direction} of the target centre; `
      + 'a ship whose base covers that spot is hit, otherwise it falls in the water',
  };
}

/**
 * A mortar shell lands on a ship, aimed at her or not (gap Q12). `input` is { ship, state, rules, calibre }.
 * Rolls: `explodes` (d100), then `fire` (d100) when the shell explodes.
 */
export function mortarHitRollsNeeded(input, rolls) {
  if (rolls[EXPLOSION_ROLL] === undefined) {
    return [{ key: EXPLOSION_ROLL, label: `The shell explodes on 1–${SHELL_EXPLODES_UP_TO}`, die: PERCENT_DIE }];
  }
  const fireRoll = { key: SHELL_FIRE_ROLL, label: `A fire starts on 1–${FIRE_STARTS_UP_TO}`, die: PERCENT_DIE };
  return explodes(rolls) ? missing([fireRoll], rolls) : [];
}

export function resolveMortarHit(input, rolls) {
  assertNoRollMissing(mortarHitRollsNeeded(input, rolls));
  const { ship, state, rules, calibre } = input;
  const exploded = explodes(rolls);
  const damage = MORTAR_DAMAGE[calibre][exploded ? 'exploding' : 'unexploded'];
  const fires = exploded ? [rolls[SHELL_FIRE_ROLL]] : [];
  const struck = strike({ ship, state, rules, side: null, damage, fires });
  const outcome = exploded ? 'the shell explodes' : 'the shell fails to explode';
  return {
    working: [
      { text: `explodes on 1–${SHELL_EXPLODES_UP_TO}, rolled ${rolls[EXPLOSION_ROLL]}: ${outcome}`, rule: 'Q.4.1' },
      { text: `${calibre} shell: ${damage.hull} hull and ${damage.sail} sail and mast damage`, rule: 'Q.3' },
      ...struck.working,
    ],
    changes: struck.changes,
    summary: `${ship.name} is hit by a ${calibre} mortar shell: ${outcome}, ${struck.damage.hull} hull and `
      + `${struck.damage.sail} sail damage, ${fireCountText(struck.fireCount)}.`,
    exploded,
    damage: struck.damage,
    fireCount: struck.fireCount,
  };
}

const explodes = (rolls) => rolls[EXPLOSION_ROLL] <= SHELL_EXPLODES_UP_TO;

// ---- What a shell does to the ship it hits ----

/**
 * Queues the damage for the ship's damage check and starts the fires. `fires` holds one d100 per exploding
 * shell (L.1.2). Returns { working, changes, damage, fireCount }, sail damage doubled under full sail (D.5).
 */
function strike({ ship, state, rules, side, damage, fires }) {
  const isDoubled = state.isUnderFullSail && damage.sail > 0;
  const sail = isDoubled ? damage.sail * FULL_SAIL_SAIL_DAMAGE_FACTOR : damage.sail;
  const fireCount = fires.filter((roll) => roll <= FIRE_STARTS_UP_TO).length;
  const started = fireCount > 0 ? resolveFireStart({ ship, state, rules, count: fireCount }) : null;
  const packet = damagePacket({ side, hull: damage.hull, sail: sail > 0 ? [{ shot: null, damage: sail }] : [] });
  const isDamaged = damage.hull > 0 || sail > 0;
  const fields = {
    ...(isDamaged && { pendingDamage: [...state.pendingDamage, packet] }),
    ...started?.changes[ship.id],
  };
  return {
    working: [
      ...(isDoubled ? [{
        text: `target under full sail: sail damage ${damage.sail} × ${FULL_SAIL_SAIL_DAMAGE_FACTOR} = ${sail}`,
        rule: 'D.5',
      }] : []),
      ...fires.map((roll, index) => ({
        text: `shell ${index + 1}: a fire starts on 1–${FIRE_STARTS_UP_TO}, rolled ${roll}: `
          + `${roll <= FIRE_STARTS_UP_TO ? 'fire' : 'no fire'}`,
        rule: 'L.1.2',
      })),
      ...(started ? started.working : []),
    ],
    changes: Object.keys(fields).length > 0 ? { [ship.id]: fields } : {},
    damage: { hull: damage.hull, sail },
    fireCount,
  };
}

// ---- Shared ----

const fireCountText = (count) => (count === 0 ? 'no fire' : `${count} ${count === 1 ? 'fire' : 'fires'} started`);

const missing = (needed, rolls) => needed.filter(({ key }) => rolls[key] === undefined);

function assertNoRollMissing(needed) {
  if (needed.length > 0) throw new Error(`Rolls missing: ${needed.map(({ key }) => key).join(', ')}`);
}
