// A fire action (rules/core/gunnery.md F.1–F.9; house rules gunnery.md, raking.md, wind-gauge.md,
// crew-quality.md). One side of a ship fires at one target; each calibre is resolved on its own.
//
// input: {
//   rules, time, wind, firer, firerState, target, targetState,
//   side,           the firing side: 'port' | 'starboard' | 'bow' | 'stern'
//   aim, shot,      an AIMS entry and a SHOT_TYPES id
//   rangeCm,        measured after the declaration (F.1.2), in cm at 1/1200
//   targetSide,     the side of the target that is hit
//   rake,           null, or a RAKES entry when the fire comes within the target's bow or stern arc
//   gauge,          a GAUGES entry; read only while Z.5 is on
//   isPartial,      under half of the target's hull is in arc (F.1.3)
// }
// Rolls: 'hit:<gun group index>' (d100) per calibre beyond point blank, then 'goingHigh' and 'waterline'.

import { NATIONS } from '../../../shared/nations.js';
import { currentQuality } from './boarding-state.js';
import { PHASES_PER_TURN, tickOf, timeOf } from './clock.js';
import { diceFrom } from './dice.js';
import { STATUSES } from './statuses.js';
import { damagePacket } from './gunnery-state.js';
import {
  AIM_HIGH, BALL, BAND_NAMES, CLOSE, CLOSE_RANGE_BONUS, CREW_TIER_NGM, DISMASTED_ROLL_FACTOR, DOUBLE,
  ENHANCED_RAKE_MULTIPLIERS, EXTREME, FIRST_BROADSIDE_BONUS, FULL_SAIL_SAIL_DAMAGE_FACTOR, GOING_HIGH_BY_GAUGE,
  LEEWARD, LONG,
  MAX_DOUBLE_SHOT_TURNS_IN_A_ROW, MAX_FIRING_ROLL, MEDIUM, MERCHANT_NGM, PARTIAL_BROADSIDE_FACTOR, POINT_BLANK,
  RAKE_CREW_TOLL, RAKE_MULTIPLIERS, RANGE_MODIFIERS, SMOKE_NGM, WATERLINE_BONUS, WATERLINE_HIT_UP_TO,
  WIND_GAUGE_NGM, WINDWARD, foulingPenalty, goingHighPctByD100, goingHighPctByD6, isWithin, rangeBand, rangeChart,
  shotType,
} from './gunnery-tables.js';
import { isDismasted } from './sail-plan.js';
import { isRated } from './ship-rates.js';
import { gunLabel, gunneryModifier, gunsBySide, roundHalfUp } from './ship-stats.js';

const ACTIVE = STATUSES[0];
const GALE = 'Gale';
const HEAVY_WEATHER = ['Fresh breeze', GALE];
const BROADSIDES = ['port', 'starboard'];
const SEASONED_QUALITIES = ['crack', 'experienced'];
const PERCENT = 100;

const HULL = 'hull';
const SAIL = 'sail';
const CREW = 'crew';
export const DAMAGE_COLUMNS = [HULL, SAIL, CREW];

const num = (value) => String(Math.round(value * PERCENT) / PERCENT);
const isBroadside = (side) => BROADSIDES.includes(side);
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
  const batteries = firingBatteries(input).map((battery) => withDamage(withHits(battery, context), context));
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
  return sideProblem(input) ?? (isChangingShot ? 'Changing shot this turn (F.1.3)' : null);
}

/** Why this side cannot fire now whatever the shot and range (F.2, C.3.2), or null. */
export function sideProblem({ rules, time, wind, firer, firerState, side }) {
  if (firerState.status !== ACTIVE) return `${firer.name} is ${firerState.status.toLowerCase()}`;
  if (wind.strength === GALE && !isRated(firer.className)) return 'Unrated ships cannot fire in a gale (C.3.2)';
  if (tickOf(time) < firerState.readyToFireTick[side]) {
    const ready = timeOf(firerState.readyToFireTick[side]);
    return `Reloading until turn ${ready.turn}, phase ${ready.phase} (F.2.2)`;
  }
  // F.2.3 gives way to manning when crew assignment is in use.
  const otherBroadsideFired = isBroadside(side)
    && BROADSIDES.some((other) => other !== side && firerState.lastFiredTurn[other] === time.turn);
  if (otherBroadsideFired && !rules.has('M')) return 'The other broadside has fired this turn (F.2.3)';
  return null;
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
 * The calibres mounted on the firing side, before any dice:
 * { index, label, group, guns, shot, band, rangeRule } or, when the calibre stays silent, { …, problem }.
 */
export function firingBatteries(input) {
  const able = gunsAbleToFire(input);
  const mounted = gunsBySide(input.firer)[input.side];
  return input.firer.guns
    .map((group, index) => ({ index, label: gunLabel(group), group, guns: able[index] }))
    .filter((battery) => mounted[battery.index] > 0)
    .map((battery) => inRange(battery, input));
}

function inRange(battery, input) {
  const silent = (text, rule) => ({ ...battery, problem: { text, rule } });
  if (battery.guns === 0) return silent('has no gun able to fire', 'F.2.6');
  const chart = rangeChart(battery.group, input.rules);
  if (!chart) return silent('has no range chart', 'F.5');
  const band = rangeBand(chart.limits, input.rangeCm);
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
  const { firer, firerState, side } = input;
  const standing = gunsBySide(firer)[side].map((mounted, index) => mounted - firerState.gunsLost[side][index]);
  const behindOpenPorts = areLowerPortsClosed(input)
    ? standing.map((guns, index) => (firer.guns[index].lowerDeck ? 0 : guns))
    : standing;
  return withoutGunsAtFires(behindOpenPorts, firer.guns, firerState.fires.length);
}

/** C.3.2: lower decks are shut in a gale; Z.5.3: from a fresh breeze, but never to leeward. */
function areLowerPortsClosed({ rules, wind, gauge }) {
  if (!rules.has('Z.5')) return wind.strength === GALE;
  return HEAVY_WEATHER.includes(wind.strength) && gauge !== LEEWARD;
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
  if (rules.has('Z.14') && firer.specialCaptain && specialCaptain) {
    return { value: Number(specialCaptain[1]), text: specialCaptain[0], rule: 'Z.14' };
  }
  return { value: gunneryModifier(firer), text: firer.service, rule: 'F.9.1' };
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
  const rangeModifier = RANGE_MODIFIERS[band];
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
  const bonuses = [
    battery.band === CLOSE && { value: CLOSE_RANGE_BONUS, text: 'Close range', rule: 'F.6' },
    firstBroadside.hasBonus && { value: FIRST_BROADSIDE_BONUS, text: 'first broadside', rule: 'F.3.1' },
  ].filter(Boolean);

  if (isShipDismasted) {
    working.push({ text: `${label}: roll ${roll} halved, the ship is dismasted`, rule: 'E.2.7' });
  }
  bonuses.forEach(({ value, text, rule }) => working.push({ text: `${label}: +${value} to the roll, ${text}`, rule }));
  if (firstBroadside.isFirst && !firstBroadside.hasBonus) {
    working.push({ text: `${label}: first broadside, but no bonus for ${firstBroadside.quality} crew`, rule: 'F.3.2' });
  }
  const ownRoll = isShipDismasted ? roll * DISMASTED_ROLL_FACTOR : roll;
  const sum = ownRoll + bonuses.reduce((total, { value }) => total + value, 0);
  const modified = Math.min(MAX_FIRING_ROLL, Math.max(0, sum));
  const cap = sum > MAX_FIRING_ROLL ? `, capped at ${MAX_FIRING_ROLL}` : '';
  working.push({ text: `${label}: roll ${roll} → ${num(sum)}${cap}`, rule: 'F.9' });
  return modified;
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
  const { input, working } = context;
  const { label, hits, group, shot } = battery;
  const ngm = batteryModifier(battery, context);
  const shotModifier = input.rules.has('Z.3') ? shot.rebalanced : shot.modifier;
  const rake = rakeOf(battery, input);
  const factors = [hits, group.pounds, ngm, shotModifier, ...(rake ? [rake.multiplier] : [])];
  const exact = factors.reduce((product, factor) => product * factor, 1);
  const whole = roundHalfUp(exact);

  if (rake) working.push({ text: `${label}: ${input.rake} rake × ${rake.multiplier}`, rule: rake.rule });
  working.push({
    text: `${label}: damage = H × P × N × S${rake ? ' × rake' : ''} = ${factors.map(num).join(' × ')}`
      + ` = ${num(exact)} → ${whole}`,
    rule: 'F.9',
  });
  const damage = input.isPartial && input.rules.has('F.1.3') ? roundHalfUp(whole * PARTIAL_BROADSIDE_FACTOR) : whole;
  if (damage !== whole) {
    const text = `${label}: partial broadside, ${whole} × ${PARTIAL_BROADSIDE_FACTOR} → ${damage}`;
    working.push({ text, rule: 'F.1.3' });
  }
  return { ...battery, ngm, damage, column: columnOf(battery, input), hasRaked: Boolean(rake) };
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
    readyToFireTick: { ...firerState.readyToFireTick, [side]: tickOf(time) + PHASES_PER_TURN },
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
