// Optional crew assignment (rules/core/crew.md M.2–M.5, P.4) with its house rules: reduced sailing crew
// (P.4.1) and the undermanning sliding scale (Z.9), rules/house-rules/crew-casualties-and-assignment.md.
//
// An allocation is { [stationId]: men }. The stations of a ship are 'sailing', one per side that mounts
// guns ('port', 'starboard', 'bow', 'stern') and the tasks of CREW_TASKS; a station left out has no men.
// It is ordered with the turn's orders: men who arrive at a station do no duty that turn (M.4).
// A side is { ship, state, damageCasualties }, as in the boarding rules.

import { availableCrew } from './boarding-state.js';
import {
  CREW_TASKS, HVN_PER_SAILING_HAND, JURY_RIG_CREW_PCT, WRECKAGE_CREW_PCT, crewShare, gunCrew,
} from './crew-tables.js';
import { fireCrew } from './fire.js';
import { CLEAR_WRECKAGE, JURY_RIG } from './repairs.js';
import { armedSides, gunLabel, gunsBySide, roundHalfUp, shipStats } from './ship-stats.js';

export const CREW_ASSIGNMENT = 'M';
export const SAILING = 'sailing';

const REDUCED_SAILING_CREW = 'P.4.1';
const SLIDING_SCALE = 'Z.9';

const HVN_PER_SAILING_HAND_REDUCED = 30;
const PERCENT = 100;
// Each row: [minimum percent of the crew present, percent of the to-hit chance or speed kept] (M.3.3, M.5.2).
const MANNING_BANDS = [[100, 100], [75, 75], [50, 50]];
const UNMANNED = 0;
const SLIDING_STEP_PCT = 10;
const GUNS_SILENT_FROM_PCT_SHORT = 50;
const DRIFTS_FROM_PCT_SHORT = 90;

const SIDE_LABELS = { port: 'Port guns', starboard: 'Starboard guns', bow: 'Bow guns', stern: 'Stern guns' };
const TASK_CREW_PCT = { [CLEAR_WRECKAGE]: WRECKAGE_CREW_PCT, [JURY_RIG]: JURY_RIG_CREW_PCT };
const TASK_NAMES = { [CLEAR_WRECKAGE]: 'clearing wreckage', [JURY_RIG]: 'jury rigging' };

export function initialCrewState() {
  return { crewStations: null, crewStationsBefore: null, crewReassignedTurn: 0 };
}

// ---- Ordering the stations: input { ship, state, damageCasualties, allocation, time, rules } ----

/** Why the allocation cannot be ordered, as sentences; an empty list means it can. */
export function crewAllocationProblems(input) {
  const { ship, allocation, rules } = input;
  if (!rules.has(CREW_ASSIGNMENT)) return ['Crew stations need crew assignment (M).'];
  const stationIds = stationsOf(input).map((station) => station.id);
  const unknown = Object.keys(allocation).filter((id) => !stationIds.includes(id));
  const isHeadcount = (men) => Number.isInteger(men) && men >= 0;
  const assignable = assignableCrew(input).men;
  const assigned = totalMen(allocation);
  return [
    unknown.length > 0 && `${ship.name} has no station ${unknown.join(', ')}.`,
    !Object.values(allocation).every(isHeadcount) && 'Each station takes a whole number of men.',
    assigned > assignable && `${assigned} men assigned; ${ship.name} has ${assignable} to assign.`,
  ].filter(Boolean);
}

/**
 * What an allocation gives if it is ordered now:
 * { assignable, assigned, idle, problems, stations: [{ id, label, rule, isTask, men, onDuty, required, cost }] }.
 * onDuty leaves out the men still on their way (M.4.3); cost says what the shortage does, null when none.
 */
export function assessCrewAllocation(input) {
  const ordered = withEveryStation(input, input.allocation);
  const onDuty = menWhoStayed(stationsBeforeOrder(input), ordered);
  const assignable = assignableCrew(input).men;
  const assigned = totalMen(input.allocation);
  return {
    assignable,
    assigned,
    idle: assignable - assigned,
    problems: crewAllocationProblems(input),
    stations: stationsOf(input).map(({ id, label, rule, isTask, required, effect }) => ({
      id, label, rule, isTask, required, men: ordered[id], onDuty: onDuty[id], cost: effect(onDuty[id]).cost,
    })),
  };
}

/** Men go to their stations with the turn's orders (M.4.1). No dice. Returns { working, changes, summary }. */
export function resolveCrewAssignment(input) {
  const problems = crewAllocationProblems(input);
  if (problems.length > 0) throw new Error(problems.join(' '));
  const { ship, state, time } = input;
  const ordered = withEveryStation(input, input.allocation);
  if (state.crewStations && sameStations(state.crewStations, ordered)) {
    return { working: [], changes: {}, summary: `${ship.name} keeps her crew at their stations.` };
  }
  const assessment = assessCrewAllocation(input);
  const stationsBefore = stationsBeforeOrder(input);
  return {
    working: [
      ...assignableCrew(input).working, stationsLine(assessment), ...moversLines(assessment), ...costLines(assessment),
    ],
    changes: {
      [ship.id]: { crewStations: ordered, crewStationsBefore: stationsBefore, crewReassignedTurn: time.turn },
    },
    summary: `${ship.name} sends her crew to their stations.`,
  };
}

/** Sailing crew first, then each battery in turn, as far as the men go (P.4). */
export function defaultCrewAllocation(side, rules) {
  let menLeft = assignableCrew(side).men;
  const dutyStations = stationsOf({ ...side, rules }).filter((station) => !station.isTask);
  return Object.fromEntries(dutyStations.map(({ id, required }) => {
    const men = Math.min(required, menLeft);
    menLeft -= men;
    return [id, men];
  }));
}

function stationsLine({ stations }) {
  const manned = stations.filter((station) => station.men > 0 || !station.isTask);
  return {
    text: manned.map(({ label, men, required }) => `${label} ${men} of ${required}`).join(', '),
    rule: 'M.4.1',
  };
}

function moversLines({ stations }) {
  const arriving = stations.filter((station) => station.onDuty < station.men);
  if (arriving.length === 0) return [];
  const moves = arriving.map(({ label, men, onDuty }) => `${men - onDuty} to ${label}`).join(', ');
  return [{ text: `men changing station do no duty this turn: ${moves}`, rule: 'M.4.3' }];
}

const costLines = ({ stations }) => stations
  .filter((station) => station.cost !== null)
  .map(({ label, rule, cost }) => ({ text: `${label}: ${cost}`, rule }));

// ---- What gunnery and movement read: input { ship, state, damageCasualties, time, rules } ----

/**
 * How a battery is manned this turn, or null when crew assignment is not in use:
 * { men, required, guns, hitPercent, problem, line }. guns is the number of guns of each gun group that
 * may fire (index = group index), hitPercent the percent of the chance to hit that is kept, problem why
 * the battery cannot fire at all (or null), line the working line (null when fully manned).
 */
export function batteryManning(input) {
  const { side, rules } = input;
  if (!rules.has(CREW_ASSIGNMENT)) return null;
  const men = crewOnDuty(input)[side] ?? 0;
  const effect = batteryEffect(gunsStanding(input, side), men, rules);
  const label = SIDE_LABELS[side];
  return {
    men,
    required: effect.required,
    guns: effect.guns,
    hitPercent: effect.hitPercent,
    problem: effect.hitPercent === UNMANNED ? `${label}: ${effect.cost}` : null,
    line: effect.cost === null
      ? null
      : { text: `${label}: ${men} of ${effect.required} men, ${effect.cost}`, rule: gunneryRule(rules) },
  };
}

/** Speed with the sailing crew on duty (M.5.2, Z.9): { value, line }, line null when nothing changes. */
export function speedWithCrew(speed, input) {
  const { rules } = input;
  if (!rules.has(CREW_ASSIGNMENT)) return { value: speed, line: null };
  const effect = sailingCrewEffect(input);
  if (effect.speedPercent === PERCENT) return { value: speed, line: null };
  const reduced = (speed * effect.speedPercent) / PERCENT;
  const value = rules.has(SLIDING_SCALE) ? Math.ceil(reduced) : roundHalfUp(reduced);
  return {
    value,
    line: {
      text: `sailing crew ${effect.men} of ${effect.required}: speed ${speed} × ${effect.speedPercent}% → ${value}`,
      rule: sailingRule(rules),
    },
  };
}

/** Turning points with the sailing crew on duty (P.4, Z.9): { value, line }, line null when nothing changes. */
export function turningPointsWithCrew(points, input) {
  const { rules } = input;
  if (!rules.has(CREW_ASSIGNMENT)) return { value: points, line: null };
  const { men, required, turningPercent } = sailingCrewEffect(input);
  if (men >= required || turningPercent === PERCENT) return { value: points, line: null };
  if (rules.has(SLIDING_SCALE)) {
    const value = Math.floor((points * turningPercent) / PERCENT);
    return {
      value,
      line: {
        text: `sailing crew ${men} of ${required}: turning ${points} × ${turningPercent}% → ${value}`,
        rule: SLIDING_SCALE,
      },
    };
  }
  const value = roundHalfUp((points * men) / required);
  return {
    value,
    line: {
      text: `sailing crew ${men} of ${required}: turning ${points} × ${men} ÷ ${required} → ${value}`,
      rule: 'P.4',
    },
  };
}

/**
 * Men at work at each station this turn: those ordered there, less the men still on their way (M.4.3).
 * A ship never given stations has the default ones. When losses leave fewer men than are stationed,
 * every station shrinks in proportion, rounded down.
 */
export function crewOnDuty(input) {
  const { state, time, rules } = input;
  const stations = state.crewStations ?? defaultCrewAllocation(input, rules);
  const isMoving = state.crewReassignedTurn === time.turn && state.crewStationsBefore !== null;
  const onDuty = isMoving ? menWhoStayed(state.crewStationsBefore, stations) : stations;
  const stationed = totalMen(onDuty);
  const crew = assignableCrew(input).men;
  if (stationed <= crew) return onDuty;
  return Object.fromEntries(Object.entries(onDuty).map(([id, men]) => [id, Math.floor((men * crew) / stationed)]));
}

function sailingCrewEffect(input) {
  const { ship, rules } = input;
  return sailingEffect(sailingCrewRequired(ship, rules), crewOnDuty(input)[SAILING] ?? 0, rules);
}

// ---- Men to assign ----

/**
 * Men who can be given a station: the crew able to fight (I.2.2) less those tied up by fires and
 * repairs (M.2, Z.11.5). Returns { men, working }.
 */
export function assignableCrew(side) {
  const { ship } = side;
  const able = availableCrew(side);
  const duties = tiedUpDuties(side);
  const tiedUp = duties.reduce((total, duty) => total + duty.men, 0);
  const men = Math.max(0, able - tiedUp);
  const ableLine = { text: `${ship.name} has ${able} men fit for duty`, rule: 'I.2.2' };
  if (duties.length === 0) return { men, working: [ableLine] };
  return {
    men,
    working: [
      ableLine,
      ...duties.map(({ text, rule }) => ({ text, rule })),
      { text: `men to assign = ${able} − ${tiedUp} = ${men}`, rule: 'M.2' },
    ],
  };
}

function tiedUpDuties({ ship, state }) {
  const { perFire, fireParty } = fireCrew(ship);
  const repairs = state.tasks.filter((task) => task.type in TASK_CREW_PCT).map((task) => {
    const percent = TASK_CREW_PCT[task.type];
    return { men: crewShare(ship, percent), text: `${TASK_NAMES[task.type]}: ${percent}% of crew`, rule: 'M.2' };
  });
  return [
    state.fires.length > 0 && {
      men: perFire * state.fires.length, text: `fire fighting: ${state.fires.length} × ${perFire} men`, rule: 'M.2',
    },
    state.fireParty && { men: fireParty, text: 'permanent fire party', rule: 'Z.11.5' },
    ...repairs,
  ].filter(Boolean).map((duty) => ({ ...duty, text: `${duty.text} = ${duty.men} men` }));
}

// ---- Stations and what a shortage costs ----

/** The stations of a ship: [{ id, label, rule, required, isTask, effect(men) → { cost, … } }]. */
function stationsOf(input) {
  const { ship, rules } = input;
  const sailingRequired = sailingCrewRequired(ship, rules);
  const sailing = {
    id: SAILING, label: 'Sailing crew', rule: sailingRule(rules), required: sailingRequired, isTask: false,
    effect: (men) => sailingEffect(sailingRequired, men, rules),
  };
  const batteries = armedSides(ship).map((side) => {
    const guns = gunsStanding(input, side);
    return {
      id: side, label: SIDE_LABELS[side], rule: gunneryRule(rules), required: gunCrewRequired(guns), isTask: false,
      effect: (men) => batteryEffect(guns, men, rules),
    };
  });
  const tasks = CREW_TASKS.filter((task) => task.men(ship) !== null).map((task) => {
    const required = task.men(ship);
    return {
      id: task.id, label: task.label, rule: task.rule, required, isTask: true,
      effect: (men) => ({ cost: men > 0 && men < required ? 'too few men: not done this turn' : null }),
    };
  });
  return [sailing, ...batteries, ...tasks];
}

/** Men needed to work the ship at full speed: the Crew Assignment Number (M.5.1), or HVN ÷ 30 (P.4.1). */
export function sailingCrewRequired(ship, rules) {
  const hvnPerHand = rules.has(REDUCED_SAILING_CREW) ? HVN_PER_SAILING_HAND_REDUCED : HVN_PER_SAILING_HAND;
  return roundHalfUp(shipStats(ship).hvn / hvnPerHand);
}

/** { men, required, speedPercent, turningPercent, cost }; turningPercent is only read under Z.9. */
function sailingEffect(required, men, rules) {
  if (men >= required) return { men, required, speedPercent: PERCENT, turningPercent: PERCENT, cost: null };
  if (!rules.has(SLIDING_SCALE)) {
    const speedPercent = bandPercent(men, required);
    const cost = speedPercent === UNMANNED
      ? 'under half the sailing crew: cannot make way'
      : `speed ${speedPercent}%, turning points × ${men} ÷ ${required}`;
    return { men, required, speedPercent, turningPercent: null, cost };
  }
  const percentShort = shortagePercent(men, required);
  const lost = SLIDING_STEP_PCT * Math.floor(percentShort / SLIDING_STEP_PCT);
  const turningPercent = PERCENT - lost;
  if (percentShort >= DRIFTS_FROM_PCT_SHORT) {
    const cost = `${percentShort}% short: drifts only, turning −${lost}%`;
    return { men, required, speedPercent: UNMANNED, turningPercent, cost };
  }
  const cost = lost === 0 ? null : `${percentShort}% short: speed and turning −${lost}%`;
  return { men, required, speedPercent: PERCENT - lost, turningPercent, cost };
}

/** { required, guns, hitPercent, cost } for the guns still standing in a battery: [{ group, guns }]. */
function batteryEffect(standing, men, rules) {
  const required = gunCrewRequired(standing);
  const allGuns = standing.map(({ guns }) => guns);
  if (men >= required) return { required, guns: allGuns, hitPercent: PERCENT, cost: null };
  const silent = (cost) => ({ required, guns: standing.map(() => 0), hitPercent: UNMANNED, cost });
  if (!rules.has(SLIDING_SCALE)) {
    const hitPercent = bandPercent(men, required);
    if (hitPercent === UNMANNED) return silent('under half the gun crews: cannot fire');
    return { required, guns: allGuns, hitPercent, cost: `−${PERCENT - hitPercent}% to hit` };
  }
  const percentShort = shortagePercent(men, required);
  if (percentShort >= GUNS_SILENT_FROM_PCT_SHORT) return silent(`${percentShort}% short: cannot fire`);
  const guns = fullyCrewedGuns(standing, men);
  const firing = `${total(guns)} of ${total(allGuns)} guns fully crewed, heaviest first (${firingList(standing, guns)})`;
  return {
    required,
    guns,
    hitPercent: PERCENT - percentShort,
    cost: `${percentShort}% short: ${firing}, −${percentShort}% to hit`,
  };
}

/** Z.9: crews are made up gun by gun, the heaviest shot first; a gun without its full crew does not fire. */
function fullyCrewedGuns(standing, men) {
  const guns = standing.map(() => 0);
  const heaviestFirst = standing.map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => b.group.pounds - a.group.pounds);
  let menLeft = men;
  for (const { group, guns: mounted, index } of heaviestFirst) {
    guns[index] = Math.min(mounted, Math.floor(menLeft / gunCrew(group)));
    menLeft -= guns[index] * gunCrew(group);
  }
  return guns;
}

const firingList = (standing, guns) => standing
  .map(({ group }, index) => `${guns[index]} × ${gunLabel(group)}`)
  .filter((_, index) => standing[index].guns > 0)
  .join(', ');

/** The whole guns of each group still mounted on a side: [{ group, guns }], index = group index. */
function gunsStanding({ ship, state }, side) {
  const mounted = gunsBySide(ship)[side];
  return ship.guns.map((group, index) => (
    { group, guns: Math.max(0, Math.floor(mounted[index]) - state.gunsLost[side][index]) }));
}

const gunCrewRequired = (standing) => standing.reduce((men, { group, guns }) => men + guns * gunCrew(group), 0);

/** The discrete bands of M.3.3 and M.5.2: 75% of the crew keeps 75%, 50% keeps 50%, fewer nothing. */
function bandPercent(men, required) {
  const percentPresent = (men / required) * PERCENT;
  return MANNING_BANDS.find(([minimum]) => percentPresent >= minimum)?.[1] ?? UNMANNED;
}

/** Z.9: whole percents short of the men required. */
const shortagePercent = (men, required) => Math.floor(((required - men) / required) * PERCENT);

const sailingRule = (rules) => (rules.has(SLIDING_SCALE) ? SLIDING_SCALE : 'M.5.2');
const gunneryRule = (rules) => (rules.has(SLIDING_SCALE) ? SLIDING_SCALE : 'M.3.3');

// ---- Allocations ----

/** The stations as they stood before this turn's order, null for a ship never given stations. */
function stationsBeforeOrder({ state, time }) {
  return state.crewReassignedTurn === time.turn ? state.crewStationsBefore : state.crewStations;
}

/** Station by station, the men who were already there: the others are on their way (M.4.2). */
function menWhoStayed(before, ordered) {
  if (before === null) return ordered;
  return Object.fromEntries(Object.entries(ordered).map(([id, men]) => [id, Math.min(men, before[id] ?? 0)]));
}

const withEveryStation = (input, allocation) => (
  Object.fromEntries(stationsOf(input).map(({ id }) => [id, allocation[id] ?? 0])));

const sameStations = (before, ordered) => Object.keys(ordered).every((id) => (before[id] ?? 0) === ordered[id]);

const totalMen = (allocation) => total(Object.values(allocation));

const total = (values) => values.reduce((sum, value) => sum + value, 0);
