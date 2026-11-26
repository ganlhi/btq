// A fire action (rules/core/gunnery.md F.1–F.9; house rules gunnery.md, raking.md, wind-gauge.md,
// crew-quality.md). One side of a ship fires at one target; each calibre is resolved on its own.
// In a fleet engagement (rules/variants/fleet-engagement.md P.9–P.11) the long guns and the carronades
// of a broadside are resolved instead, on one roll and by their weight.
//
// input: {
//   rules, time, wind, firer, firerState, target, targetState,
//   side,           the firing side: 'port' | 'starboard' | 'bow' | 'stern'
//   aim, shot,      an AIMS entry and a SHOT_TYPES id
//   rangeCm,        measured after the declaration (F.1.2), in cm on the table (the charts follow A.2)
//   targetSide,     the side of the target that is hit
//   rake,           null, or a RAKES entry when the fire comes within the target's bow or stern arc
//   gauge,          a GAUGES entry; read only while Z.5 is on
//   isPartial,      under half of the target's hull is in arc (F.1.3)
//   targetIsBoat,   the target is a ship's boat (N.1.7); read only while N is on
// }
// Rolls: 'hit:<gun group index>' (d100) per calibre beyond point blank, or one 'hit' for the ship in a
// fleet engagement, then 'goingHigh' and 'waterline'.

import { NATIONS } from '../../../shared/nations.js';
import { currentQuality } from './boarding-state.js';
import { PHASES_PER_TURN, tickOf, timeOf } from './clock.js';
import { batteryManning } from './crew-assignment.js';
import { damageCasualties } from './crew-losses.js';
import { diceFrom } from './dice.js';
import { GUN_CLASSES, gunneryEffectiveness, gunsOfClass, weightOfClass } from './fleet-gunnery.js';
import { STATUSES } from './statuses.js';
import { damagePacket } from './gunnery-state.js';
import {
  AGROUND_PENALTY, AIM_HIGH, AT_ANCHOR_BONUS, BALL, BAND_NAMES, BOAT_TARGET_PENALTY, CLOSE, CLOSE_RANGE_BONUS,
  CREW_TIER_NGM, DISMASTED_ROLL_FACTOR, DOUBLE, ENHANCED_RAKE_MULTIPLIERS, EXTREME, FIRST_BROADSIDE_BONUS,
  FLEET_RULE, FULL_SAIL_SAIL_DAMAGE_FACTOR, GOING_HIGH_BY_GAUGE, LEEWARD, LONG,
  MAX_DOUBLE_SHOT_TURNS_IN_A_ROW, MAX_FIRING_ROLL, MEDIUM, MERCHANT_NGM, PARTIAL_BROADSIDE_FACTOR, POINT_BLANK,
  RAKE_CREW_TOLL, RAKE_MULTIPLIERS, SMOKE_NGM, WATERLINE_BONUS, WATERLINE_HIT_UP_TO,
  WIND_GAUGE_NGM, WINDWARD, foulingPenalty, goingHighPctByD100, goingHighPctByD6, isWithin, rangeBand, rangeChart,
  rangeModifiers, shotType,
} from './gunnery-tables.js';
import { nationalityModifier, usesNapoleonicTable } from './nationality-modifier.js';
import { isDismasted } from './sail-plan.js';
import { SHIPS_OF_THE_LINE, isRated } from './ship-rates.js';
import { armedSides, gunLabel, gunsBySide, roundHalfUp } from './ship-stats.js';
import { statsForTimeScale, turnsPerFire } from './time-scale.js';

const ACTIVE = STATUSES[0];
const GALE = 'Gale';
const HEAVY_WEATHER = ['Fresh breeze', GALE];
const FOURTH_RATE_OR_ABOVE = [...SHIPS_OF_THE_LINE, '4th rate'];
const BROADSIDES = ['port', 'starboard'];
const SEASONED_QUALITIES = ['crack', 'experienced'];
const PERCENT = 100;
const FLEET_ROLL = 'hit';

const HULL = 'hull';
const SAIL = 'sail';
const CREW = 'crew';
export const DAMAGE_COLUMNS = [HULL, SAIL, CREW];

const num = (value) => String(Math.round(value * PERCENT) / PERCENT);
const isBroadside = (side) => BROADSIDES.includes(side);
const isFleet = ({ rules }) => rules.has(FLEET_RULE);
const sideName = (side) => (isBroadside(side) ? `${side} broadside` : `${side} chasers`);

export const fireRollsNeeded = (input, rolls = {}) => fire(input, rolls).needed;

/** Returns { working, changes, summary, complete, batteries, damage, rake }; `complete` once no roll is missing. */
export function resolveFire(input, rolls = {}) {
  const { needed, ...result } = fire(input, rolls);
  return { ...result, complete: needed.length === 0 };
}

function fire(input, rolls) {
  const problem = fireProblem(input);
  if (problem) throw new Error(problem);

  const dice = diceFrom(rolls);
  const working = [];
  const context = { input, dice, working, shipNgm: shipModifier(input, working) };
  const batteries = isFleet(input)
    ? withFleetDamage(firingBatteries(input), context)
    : firingBatteries(input).map((battery) => withDamage(withHits(battery, context), context));
  const fired = batteries.filter((battery) => battery.damage !== undefined);
  const unfinished = { needed: dice.needed, working, changes: {}, summary: '', batteries, damage: null, rake: null };
  if (dice.needed.length > 0) return unfinished;

  const split = splitByColumn(fired, context);
  if (dice.needed.length > 0) return unfinished;

  const rake = fired.some((battery) => battery.hasRaked) ? input.rake : null;
  const damage = { ...split.damage, casualties: rakeCrewToll(fired, context) };
  const packet = damagePacket({
    from: input.firer.id,
    side: input.targetSide,
    hull: damage.hull,
    sail: split.sailByShot,
    crew: damage.crew,
    casualties: damage.casualties,
    rake: input.rules.has('Z.6') ? rake : null,
    isWaterlineHit: split.isWaterlineHit,
  });
  return {
    needed: dice.needed,
    working,
    changes: {
      [input.firer.id]: firerChanges(input, fired),
      [input.target.id]: { pendingDamage: [...input.targetState.pendingDamage, packet] },
    },
    summary: summaryOf(input, damage),
    batteries,
    damage,
    rake,
  };
}

// ---- Eligibility ----

/** Why this fire cannot be made, or null. Covers the side, the shot and the range. */
export function fireProblem(input) {
  return batteryProblem(input) ?? shotProblem(input) ?? rangeProblem(input);
}

/** Why this battery cannot fire now, before any aim or range is given, or null. */
export function batteryProblem(input) {
  const { rules, time, firerState, side } = input;
  const isChangingShot = rules.has('F.1.3') && firerState.shotChangedTurn[side] === time.turn;
  return sideProblem(input) ?? (isChangingShot ? 'Changing shot this turn (F.1.3)' : null) ?? manningOf(input)?.problem ?? null;
}

/** The sides a ship may fire from: those that mount guns; no chasers in a fleet engagement (P.9). */
export const batterySides = (ship, rules) => (
  armedSides(ship).filter((side) => isBroadside(side) || !rules.has(FLEET_RULE)));

/** Why this side cannot fire now whatever the shot and range (F.2, C.3.2, P.5, P.9), or null. */
export function sideProblem(input) {
  const { rules, time, wind, firer, firerState, side } = input;
  if (firerState.status !== ACTIVE) return `${firer.name} is ${firerState.status.toLowerCase()}`;
  if (isFleet(input) && !isBroadside(side)) return 'Chasers are not used in a fleet engagement (P.9)';
  if (wind.strength === GALE && !isRated(firer.className)) return 'Unrated ships cannot fire in a gale (C.3.2)';
  if (tickOf(time) < firerState.readyToFireTick[side]) {
    const ready = timeOf(firerState.readyToFireTick[side]);
    const rule = turnsPerFire(firer, rules) > 1 ? 'P.5' : 'F.2.2';
    return `Reloading until turn ${ready.turn}, phase ${ready.phase} (${rule})`;
  }
  return isHeldByOtherBroadside(input) ? 'The other broadside has fired (F.2.3)' : null;
}

/**
 * F.2.3: one broadside per turn, or per two turns for a ship that fires every other turn (P.5). The rule
 * gives way to manning when crew assignment is in use, and does not bind a ship at anchor (F.7.1).
 */
function isHeldByOtherBroadside({ rules, time, firer, firerState, side }) {
  if (!isBroadside(side) || rules.has('M') || firerState.isAnchored === true) return false;
  const firstTurnOfThePeriod = Math.max(1, time.turn - turnsPerFire(firer, rules) + 1);
  return BROADSIDES.some((other) => other !== side && firerState.lastFiredTurn[other] >= firstTurnOfThePeriod);
}

function shotProblem(input) {
  const { rules, time, firer, firerState, side, aim } = input;
  const shot = shotType(input.shot);
  if (!shot.aims.includes(aim)) return `${shot.name} can only be aimed ${shot.aims[0]} (F.4)`;
  if (rules.has('F.1.3')) {
    const loaded = shotType(firerState.loadedShot[side]);
    if (loaded !== shot) return `Loaded with ${loaded.name.toLowerCase()}: changing shot takes a turn (F.1.3)`;
  }
  if (rules.has('F.4')) {
    if (shot.limit && firerState.shotsFired[shot.id] >= shot.limit) return `No ${shot.name.toLowerCase()} left (F.4)`;
    if (shot.id === DOUBLE && doubleShotStreakAfter(firerState, time.turn) > MAX_DOUBLE_SHOT_TURNS_IN_A_ROW) {
      return `Double shot was fired ${MAX_DOUBLE_SHOT_TURNS_IN_A_ROW} turns in a row (F.4)`;
    }
  }
  const hasLongGun = gunsAbleToFire(input).some((guns, index) => guns > 0 && !firer.guns[index].carronade);
  if (shot.id === DOUBLE && rules.has('Z.3.1') && !hasLongGun) return 'Carronades may not fire double shot (Z.3.1)';
  return null;
}

function rangeProblem(input) {
  const batteries = firingBatteries(input);
  if (batteries.some((battery) => !battery.problem)) return null;
  const reasons = batteries.map((battery) => `${battery.label} ${battery.problem.text}`);
  return `No gun can fire${reasons.length > 0 ? `: ${reasons.join('; ')}` : ''}`;
}

/**
 * What fires from the side, before any dice: its calibres, { index, label, group, guns, shot, band, rangeRule },
 * or in a fleet engagement its gun classes, { index, label, group, guns, weight, weightName, shot, band,
 * rangeRule }. A battery that stays silent is { …, problem }.
 */
export function firingBatteries(input) {
  const batteries = isFleet(input) ? gunClassesMounted(input) : calibresMounted(input);
  return batteries.map((battery) => inRange(battery, input));
}

function calibresMounted(input) {
  const able = gunsAbleToFire(input);
  const mounted = gunsBySide(input.firer)[input.side];
  return input.firer.guns
    .map((group, index) => ({ index, label: gunLabel(group), group, guns: able[index] }))
    .filter((battery) => mounted[battery.index] > 0);
}

/** P.11: the long guns and the carronades of the broadside, by weight of metal; no gun is tracked on its own. */
function gunClassesMounted(input) {
  const { firer, side } = input;
  const able = gunsBehindOpenPorts(input);
  const count = (guns) => guns.reduce((sum, ofGroup) => sum + ofGroup, 0);
  return GUN_CLASSES
    .filter((gunClass) => count(gunsOfClass(firer, gunClass, gunsBySide(firer)[side])) > 0)
    .map((gunClass) => ({
      index: gunClass.id,
      label: gunClass.label,
      group: { carronade: gunClass.carronade },
      guns: count(gunsOfClass(firer, gunClass, able)),
      weight: weightOfClass(firer, gunClass, able),
      weightName: gunClass.weightName,
    }));
}

function inRange(battery, input) {
  const silent = (text, rule) => ({ ...battery, problem: { text, rule } });
  if (battery.guns === 0) return silent('has no gun able to fire', 'F.2.6');
  const chart = rangeChart(battery.group, input.rules);
  if (!chart) return silent('has no range chart', 'F.5');
  const band = rangeBand(chart, input.rangeCm);
  if (!band) return silent(`is out of range at ${input.rangeCm} cm`, chart.rule);
  const shot = shotFiredBy(battery.group, input);
  if (!isWithin(band, shot.maxBand)) {
    return silent(`cannot fire ${shot.name.toLowerCase()} beyond ${BAND_NAMES[shot.maxBand]} range`, 'F.4');
  }
  return { ...battery, shot, band, rangeRule: chart.rule };
}

/** In a mixed arc ordered to fire double, the carronades fire ball (Z.3.1). */
function shotFiredBy(group, { rules, shot }) {
  return shot === DOUBLE && group.carronade && rules.has('Z.3.1') ? shotType(BALL) : shotType(shot);
}

/** Guns per gun group that can fire from the side: mounted, not knocked out, ports open, not at a fire. */
function gunsAbleToFire(input) {
  const { firer, firerState } = input;
  const guns = withoutGunsAtFires(gunsBehindOpenPorts(input), firer.guns, firerState.fires.length);
  const manning = manningOf(input);
  return manning ? guns.map((able, index) => Math.min(able, manning.guns[index])) : guns;
}

/** How the battery is manned under crew assignment (M); null when that rule is off. */
function manningOf({ rules, time, firer, firerState, side }) {
  return batteryManning({
    ship: firer, state: firerState, side, time, rules,
    damageCasualties: damageCasualties(firer, firerState, rules).casualties,
  });
}

/** Guns per gun group still mounted on the side that the weather lets fire (C.3.2). */
function gunsBehindOpenPorts(input) {
  const { firer, firerState, side } = input;
  const standing = gunsBySide(firer)[side].map((mounted, index) => mounted - firerState.gunsLost[side][index]);
  const isShut = (group) => (areLowerPortsClosed(input) && group.lowerDeck) || isTooHeavyForTheWeather(group, input);
  return standing.map((guns, index) => (isShut(firer.guns[index]) ? 0 : guns));
}

/** C.3.2: lower decks are shut in a gale; Z.5.3: from a fresh breeze, but never to leeward. */
function areLowerPortsClosed({ rules, wind, gauge }) {
  if (!rules.has('Z.5')) return wind.strength === GALE;
  return HEAVY_WEATHER.includes(wind.strength) && gauge !== LEEWARD;
}

/** C.3.2: in a gale a two-decker of fourth rate or above may not use her largest-calibre guns. */
function isTooHeavyForTheWeather(group, { wind, firer }) {
  const isTwoDecker = firer.guns.some((other) => other.lowerDeck);
  if (wind.strength !== GALE || !isTwoDecker || !FOURTH_RATE_OR_ABOVE.includes(firer.className)) return false;
  return group.pounds === Math.max(...firer.guns.map((other) => other.pounds));
}

/** Each fire aboard keeps one gun of the side from firing (L.2.4); the lightest guns are given up first. */
function withoutGunsAtFires(guns, groups, fireCount) {
  const able = [...guns];
  const lightestFirst = groups.map((_, index) => index).sort((a, b) => groups[a].pounds - groups[b].pounds);
  let toSilence = fireCount;
  for (const index of lightestFirst) {
    const silenced = Math.min(able[index], toSilence);
    able[index] -= silenced;
    toSilence -= silenced;
  }
  return able;
}

// ---- Nationality gunnery modifier ----

/** The NGM of the ship for this fire, with every adjustment that does not depend on the calibre. */
function shipModifier(input, working) {
  const adjustments = [baseModifier(input), ...shipAdjustments(input)];
  const total = adjustments.reduce((sum, { value }) => sum + value, 0);
  adjustments.forEach(({ value, text, rule }, index) => {
    working.push({ text: index === 0 ? `N = ${num(value)} (${text})` : `N ${signed(value)} (${text})`, rule });
  });
  if (adjustments.length > 1) working.push({ text: `N = ${num(Math.max(0, total))}`, rule: 'F.9.1' });
  return total;
}

function baseModifier({ rules, firer }) {
  const specialCaptain = NATIONS.find((nation) => nation.id === firer.nation)?.specialCaptain;
  if (rules.has('Z.14') && usesNapoleonicTable(rules) && firer.specialCaptain && specialCaptain) {
    return { value: Number(specialCaptain[1]), text: specialCaptain[0], rule: 'Z.14' };
  }
  return nationalityModifier(firer, rules);
}

function shipAdjustments(input) {
  const { rules, time, firer, firerState, side, gauge } = input;
  const quality = currentQuality(firer, firerState, time.turn, rules);
  const turnsFiring = streakAfter(firerState.foulingStreak[side], firerState.lastFiredTurn[side], time.turn);
  const target = aimedAt(input);
  return [
    rules.has('Z.1') && { value: CREW_TIER_NGM[quality] ?? 0, text: `${quality} crew`, rule: 'Z.1' },
    rules.has('Z.14') && firer.merchant && { value: MERCHANT_NGM, text: 'merchant', rule: 'Z.14' },
    rules.has('Z.5') && gauge && {
      value: WIND_GAUGE_NGM[target][gauge], text: `${gauge}, aimed at ${target}`, rule: 'Z.5.1',
    },
    rules.has('Z.8') && { value: foulingPenalty(turnsFiring), text: `fouled guns, ${side}`, rule: 'Z.8' },
  ].filter((adjustment) => adjustment && adjustment.value !== 0);
}

function aimedAt({ aim, shot }) {
  if (shotType(shot).hitsCrewOnly) return CREW;
  return aim === AIM_HIGH ? 'rigging' : HULL;
}

const signed = (value) => `${value < 0 ? '−' : '+'} ${num(Math.abs(value))}`;

/** Leeward smoke at Long or Extreme range costs that calibre 0.05 (Z.5.5). The NGM never goes below 0. */
function batteryModifier(battery, { input, working, shipNgm }) {
  const isInSmoke = input.rules.has('Z.5') && input.gauge === LEEWARD && [LONG, EXTREME].includes(battery.band);
  if (!isInSmoke) return Math.max(0, shipNgm);
  const total = Math.max(0, shipNgm + SMOKE_NGM);
  working.push({ text: `${battery.label}: N ${signed(SMOKE_NGM)} (smoke to leeward) = ${num(total)}`, rule: 'Z.5.5' });
  return total;
}

// ---- Hits (F.9 step 1) ----

function withHits(battery, context) {
  const { input, dice, working } = context;
  const { label, guns, band, problem } = battery;
  if (problem) {
    working.push({ text: `${label} ${problem.text}`, rule: problem.rule });
    return battery;
  }
  working.push({ text: `${label}: ${input.rangeCm} cm is ${BAND_NAMES[band]} range`, rule: battery.rangeRule });
  if (band === POINT_BLANK) {
    working.push({ text: `${label}: every gun hits at point blank, hits = ${guns}`, rule: 'F.6.1' });
    return { ...battery, hits: guns };
  }
  const roll = dice.roll({ key: `hit:${battery.index}`, label: `Firing roll, ${guns} × ${label}`, die: PERCENT });
  if (roll === undefined) return battery;

  const modifiedRoll = modifiedFiringRoll(roll, battery, context);
  const rangeModifier = rangeModifiers(input.rules)[band];
  const exact = (modifiedRoll / PERCENT) * rangeModifier * guns;
  const hits = roundHalfUp(exact);
  working.push({
    text: `${label}: hits = ${num(modifiedRoll / PERCENT)} × ${rangeModifier} × ${guns} = ${num(exact)} → ${hits}`,
    rule: 'F.9',
  });
  return { ...battery, roll, modifiedRoll, hits };
}

/** Every bonus and penalty applies to the roll, which then stays within 0–100 (DISC-08). */
function modifiedFiringRoll(roll, battery, { input, working }) {
  const { label } = battery;
  const isShipDismasted = isDismasted(input.firer, input.firerState);
  const firstBroadside = firstBroadsideOf(input);
  const { rules, firerState } = input;
  const bonuses = [
    battery.band === CLOSE && { value: CLOSE_RANGE_BONUS, text: 'Close range', rule: 'F.6' },
    firstBroadside.hasBonus && { value: FIRST_BROADSIDE_BONUS, text: 'first broadside', rule: 'F.3.1' },
    firerState.isAnchored === true && { value: AT_ANCHOR_BONUS, text: 'firing at anchor', rule: 'F.7.1' },
    firerState.isAground === true && { value: AGROUND_PENALTY, text: 'firing aground', rule: 'J.2.3' },
    rules.has('N') && input.targetIsBoat === true && {
      value: BOAT_TARGET_PENALTY, text: "the target is a ship's boat", rule: 'N.1.7',
    },
  ].filter(Boolean);

  if (isShipDismasted) {
    working.push({ text: `${label}: roll ${roll} halved, the ship is dismasted`, rule: 'E.2.7' });
  }
  bonuses.forEach(({ value, text, rule }) => {
    working.push({ text: `${label}: ${value < 0 ? '−' : '+'}${Math.abs(value)} to the roll, ${text}`, rule });
  });
  if (firstBroadside.isFirst && !firstBroadside.hasBonus) {
    working.push({ text: `${label}: first broadside, but no bonus for ${firstBroadside.quality} crew`, rule: 'F.3.2' });
  }
  const ownRoll = isShipDismasted ? roll * DISMASTED_ROLL_FACTOR : roll;
  const sum = ownRoll + bonuses.reduce((total, { value }) => total + value, 0);
  const modified = Math.min(MAX_FIRING_ROLL, Math.max(0, sum));
  const cap = sum > MAX_FIRING_ROLL ? `, capped at ${MAX_FIRING_ROLL}` : '';
  working.push({ text: `${label}: roll ${roll} → ${num(sum)}${cap}`, rule: 'F.9' });
  return withShortGunCrews(modified, label, { input, working });
}

/** A battery short of men hits less often (M.3.3, Z.9). */
function withShortGunCrews(modifiedRoll, label, { input, working }) {
  const manning = manningOf(input);
  if (!manning?.line) return modifiedRoll;
  const manned = (modifiedRoll * manning.hitPercent) / PERCENT;
  working.push({ text: `${label}: ${manning.line.text}: ${num(modifiedRoll)} × ${manning.hitPercent}% = ${num(manned)}`, rule: manning.line.rule });
  return manned;
}

/** Whether this is the ship's first broadside of the game, and whether her crew earns the bonus for it (F.3). */
function firstBroadsideOf({ rules, time, firer, firerState, side }) {
  const quality = currentQuality(firer, firerState, time.turn, rules);
  const isFirst = isBroadside(side) && !firerState.hasFiredBroadside;
  const article = quality === 'crack' ? 'a' : 'an';
  return { isFirst, hasBonus: isFirst && SEASONED_QUALITIES.includes(quality), quality: `${article} ${quality}` };
}

// ---- Damage points (F.9 step 2) ----

function withDamage(battery, context) {
  if (battery.hits === undefined) return battery;
  const ngm = batteryModifier(battery, context);
  const factors = [
    { symbol: 'H', value: battery.hits },
    { symbol: 'P', value: battery.group.pounds },
    { symbol: 'N', value: ngm },
    { symbol: 'S', value: shotModifierOf(battery, context.input) },
  ];
  return withDamagePoints({ ...battery, ngm }, factors, 'F.9', context);
}

const shotModifierOf = ({ shot }, { rules }) => (rules.has('Z.3') ? shot.rebalanced : shot.modifier);

/** The damage points of a battery: the product of `factors` ({ symbol, value }), a rake and a partial broadside. */
function withDamagePoints(battery, factors, rule, { input, working }) {
  const { label } = battery;
  const rake = rakeOf(battery, input);
  const allFactors = rake ? [...factors, { symbol: 'rake', value: rake.multiplier }] : factors;
  const exact = allFactors.reduce((product, { value }) => product * value, 1);
  const whole = roundHalfUp(exact);

  if (rake) working.push({ text: `${label}: ${input.rake} rake × ${rake.multiplier}`, rule: rake.rule });
  working.push({
    text: `${label}: damage = ${allFactors.map(({ symbol }) => symbol).join(' × ')}`
      + ` = ${allFactors.map(({ value }) => num(value)).join(' × ')} = ${num(exact)} → ${whole}`,
    rule,
  });
  const damage = input.isPartial && input.rules.has('F.1.3') ? roundHalfUp(whole * PARTIAL_BROADSIDE_FACTOR) : whole;
  if (damage !== whole) {
    const text = `${label}: partial broadside, ${whole} × ${PARTIAL_BROADSIDE_FACTOR} → ${damage}`;
    working.push({ text, rule: 'F.1.3' });
  }
  return { ...battery, damage, column: columnOf(battery, input), hasRaked: Boolean(rake) };
}

/** Ball fired into a bow or stern at Close range or nearer rakes (F.6.2); chasers too (P.1). */
function rakeOf(battery, { rules, rake, side }) {
  if (!rake || battery.shot.id !== BALL || !isWithin(battery.band, CLOSE)) return null;
  if (rules.has('Z.6')) return { multiplier: ENHANCED_RAKE_MULTIPLIERS[rake], rule: 'Z.6.1' };
  return { multiplier: RAKE_MULTIPLIERS[rake], rule: isBroadside(side) ? 'F.6.2' : 'P.1' };
}

/** The damage column a calibre's hits go to (F.4): beyond Medium range everything strikes the sails. */
function columnOf(battery, { aim }) {
  if (battery.shot.hitsCrewOnly) return CREW;
  return aim === AIM_HIGH || !isWithin(battery.band, MEDIUM) ? SAIL : HULL;
}

// ---- Fleet engagement (P.11) ----

/** One d100 serves both gun classes; each takes its own range band, and so its own bonus at Close range. */
function withFleetDamage(batteries, context) {
  const { input, dice, working } = context;
  const firing = batteries.filter((battery) => !battery.problem);
  const needsRoll = firing.some((battery) => battery.band !== POINT_BLANK);
  const roll = needsRoll
    ? dice.roll({ key: FLEET_ROLL, label: `Firing roll, ${sideName(input.side)}`, die: PERCENT })
    : null;
  const effectiveness = firing.length > 0 && roll !== undefined ? effectivenessOf(input, working) : null;
  return batteries.map((battery) => withFleetDamagePoints(battery, { roll, effectiveness }, context));
}

function effectivenessOf({ rules, firer, firerState }, working) {
  const { hvn } = statsForTimeScale(firer, rules);
  const effectiveness = gunneryEffectiveness(firerState.hullDamage, hvn);
  const text = `GEN = 1 − hull damage ${firerState.hullDamage} ÷ HVN ${hvn} = ${decimal(effectiveness)}`;
  working.push({ text, rule: 'P.9' });
  return effectiveness;
}

const GEN_DECIMALS = 4;
const decimal = (value) => String(Number(value.toFixed(GEN_DECIMALS)));

function withFleetDamagePoints(battery, { roll, effectiveness }, context) {
  const { input, working } = context;
  const { label, band, problem } = battery;
  if (problem) {
    working.push({ text: `${label} ${problem.text}`, rule: problem.rule });
    return battery;
  }
  if (roll === undefined) return battery;
  working.push({ text: `${label}: ${input.rangeCm} cm is ${BAND_NAMES[band]} range`, rule: battery.rangeRule });
  const ngm = batteryModifier(battery, context);
  const factors = [
    ...diceAndRangeFactors(roll, battery, context),
    { symbol: 'S', value: shotModifierOf(battery, input) },
    { symbol: 'N', value: ngm },
    { symbol: 'GEN', value: effectiveness },
    { symbol: battery.weightName, value: battery.weight },
  ];
  return withDamagePoints({ ...battery, ngm }, factors, 'P.11', context);
}

/** D and R of one gun class; at point blank every hit is automatic, so that D × R = 1 (P.10.3). */
function diceAndRangeFactors(roll, battery, context) {
  const { band } = battery;
  if (band === POINT_BLANK) {
    context.working.push({ text: `${battery.label}: every hit is automatic at point blank`, rule: 'P.10.3' });
    return [];
  }
  return [
    { symbol: 'D', value: modifiedFiringRoll(roll, battery, context) / PERCENT },
    { symbol: 'R', value: rangeModifiers(context.input.rules)[band] },
  ];
}

// ---- Totals by damage column ----

function splitByColumn(fired, context) {
  const { input, working } = context;
  const damage = { hull: 0, sail: 0, crew: 0 };
  const sailByShot = {};
  const addSail = (shotId, points) => {
    damage.sail += points;
    sailByShot[shotId] = (sailByShot[shotId] ?? 0) + points;
  };

  const goingHigh = goingHighCheck(fired, context);
  const waterlineRoll = waterlineRollFor(fired, context);
  for (const battery of fired) {
    const high = battery.column === HULL ? roundHalfUp(battery.damage * goingHigh(battery) / PERCENT) : 0;
    if (battery.column === SAIL) addSail(battery.shot.id, battery.damage);
    else damage[battery.column] += battery.damage - high;
    if (high > 0) {
      addSail(battery.shot.id, high);
      working.push({
        text: `${battery.label}: ${goingHigh(battery)}% of ${battery.damage} goes high: ${high} to the sails`,
        rule: goingHighRule(input.rules),
      });
    }
  }

  const isWaterlineHit = waterlineRoll !== null && waterlineRoll <= WATERLINE_HIT_UP_TO && damage.hull > 0;
  if (isWaterlineHit) {
    const bonus = roundHalfUp(damage.hull * WATERLINE_BONUS);
    working.push({
      text: `waterline roll ${waterlineRoll}: hulled between wind and water, hull ${damage.hull} + ${bonus}`,
      rule: 'Z.5.4',
    });
    damage.hull += bonus;
  }
  if (input.targetState.isUnderFullSail && damage.sail > 0) {
    working.push({
      text: `target under full sail: sail damage ${damage.sail} × ${FULL_SAIL_SAIL_DAMAGE_FACTOR}`,
      rule: 'D.5',
    });
    damage.sail *= FULL_SAIL_SAIL_DAMAGE_FACTOR;
    Object.keys(sailByShot).forEach((shotId) => { sailByShot[shotId] *= FULL_SAIL_SAIL_DAMAGE_FACTOR; });
  }
  working.push({ text: `damage: hull ${damage.hull}, sail ${damage.sail}, crew ${damage.crew}`, rule: 'F.4' });
  return {
    damage,
    sailByShot: Object.entries(sailByShot).map(([shot, points]) => ({ shot, damage: points })),
    isWaterlineHit,
  };
}

const goingHighRule = (rules) => ['H.2.1', 'H.2'].find((id) => rules.has(id));

/**
 * Low fire going high (H.2, H.2.1), rolled once for the broadside. Returns the percentage of a
 * hull-aimed calibre's damage that strikes the sails instead; the wind gauge shifts it (Z.5.2).
 */
function goingHighCheck(fired, { input, dice }) {
  const rule = goingHighRule(input.rules);
  const atHull = fired.filter((battery) => battery.column === HULL && battery.damage > 0);
  if (!rule || atHull.length === 0) return () => 0;

  const needsRoll = atHull.some((battery) => battery.band !== POINT_BLANK);
  const roll = needsRoll
    ? dice.roll({ key: 'goingHigh', label: 'Low fire going high', die: rule === 'H.2' ? 6 : PERCENT })
    : null;
  if (roll === undefined) return () => 0;
  const shift = input.rules.has('Z.5') ? GOING_HIGH_BY_GAUGE[input.gauge] ?? 0 : 0;
  return (battery) => {
    if (battery.band === POINT_BLANK) return Math.max(0, shift);
    return lowFireGoingHighPct(rule, battery.band, roll, shift);
  };
}

/** Percentage of low fire going high for one roll: `rule` is 'H.2' (d6) or 'H.2.1' (d100). */
export function lowFireGoingHighPct(rule, band, roll, gaugeShift = 0) {
  const pct = rule === 'H.2' ? goingHighPctByD6(band, roll) : goingHighPctByD100(band, roll);
  return Math.min(PERCENT, Math.max(0, pct + gaugeShift));
}

/** Z.5.4: windward fire into the hull at Point blank or Close range may strike below the waterline. */
function waterlineRollFor(fired, { input, dice }) {
  const { rules, gauge } = input;
  const mayHull = (battery) => battery.column === HULL && battery.damage > 0 && isWithin(battery.band, CLOSE);
  if (!rules.has('Z.5') || gauge !== WINDWARD || !fired.some(mayHull)) return null;
  return dice.roll({ key: 'waterline', label: 'Hulled between wind and water on 1–10', die: PERCENT }) ?? null;
}

/** Z.6.2: every rake kills crew on top of its damage, rounded up. */
function rakeCrewToll(fired, { input, working }) {
  const raking = fired.filter((battery) => battery.hasRaked).reduce((total, battery) => total + battery.damage, 0);
  if (!input.rules.has('Z.6') || raking === 0) return 0;
  const share = RAKE_CREW_TOLL[input.rake];
  const casualties = Math.ceil(raking * share);
  working.push({
    text: `${input.rake} rake: ${num(share * PERCENT)}% of ${raking} damage, rounded up`
      + ` = ${casualties} crew casualties`,
    rule: 'Z.6.2',
  });
  return casualties;
}

// ---- What the fire leaves on the firer ----

function firerChanges(input, fired) {
  const { rules, time, firerState, side } = input;
  const shot = shotType(input.shot);
  const changes = {
    readyToFireTick: { ...firerState.readyToFireTick, [side]: tickOf(time) + phasesToReload(input) },
    lastFiredTurn: { ...firerState.lastFiredTurn, [side]: time.turn },
  };
  if (isBroadside(side)) changes.hasFiredBroadside = true;
  if (rules.has('Z.8')) {
    const streak = streakAfter(firerState.foulingStreak[side], firerState.lastFiredTurn[side], time.turn);
    changes.foulingStreak = { ...firerState.foulingStreak, [side]: streak };
  }
  if (rules.has('F.4') && shot.limit) {
    changes.shotsFired = { ...firerState.shotsFired, [shot.id]: firerState.shotsFired[shot.id] + 1 };
  }
  if (rules.has('F.4') && fired.some((battery) => battery.shot.id === DOUBLE)) {
    changes.doubleShotStreak = doubleShotStreakAfter(firerState, time.turn);
    changes.lastDoubleShotTurn = time.turn;
  }
  return changes;
}

/** F.2.2: five phases, or ten for a ship that fires every other turn (P.5). */
const phasesToReload = ({ rules, firer }) => PHASES_PER_TURN * turnsPerFire(firer, rules);

const doubleShotStreakAfter = (state, turn) => streakAfter(state.doubleShotStreak, state.lastDoubleShotTurn, turn);

/** Turns in a row once something is done in `turn`, given the streak as it stood at `lastTurn`. */
function streakAfter(streak, lastTurn, turn) {
  if (lastTurn === turn) return streak;
  return lastTurn === turn - 1 ? streak + 1 : 1;
}

/** Loads another shot on a side (F.1.3): that side cannot fire for the rest of the turn. No dice. */
export function resolveShotChange({ time, ship, state, side, shot }) {
  const { name } = shotType(shot);
  return {
    working: [{ text: `${sideName(side)} loads ${name.toLowerCase()}: no fire this turn`, rule: 'F.1.3' }],
    changes: {
      [ship.id]: {
        loadedShot: { ...state.loadedShot, [side]: shot },
        shotChangedTurn: { ...state.shotChangedTurn, [side]: time.turn },
      },
    },
    summary: `${ship.name} changes her ${sideName(side)} to ${name.toLowerCase()}`,
  };
}

function summaryOf({ firer, target, side }, damage) {
  const parts = [
    ...DAMAGE_COLUMNS.filter((column) => damage[column] > 0).map((column) => `${damage[column]} ${column} damage`),
    ...(damage.casualties > 0 ? [`${damage.casualties} crew casualties`] : []),
  ];
  return `${firer.name} fires her ${sideName(side)} at ${target.name}: ${parts.join(', ') || 'no damage'}`;
}
