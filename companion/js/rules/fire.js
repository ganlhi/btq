// Fire aboard: the standard rules (rules/core/fire.md L.1–L.3, surrender.md H.1.8) and enhanced fire
// (rules/house-rules/fire.md Z.11). A game uses one or the other: `resolveFireFighting` at the end of
// every turn in the standard game, `resolveEnhancedFire` at the start of every turn under Z.11.
//
// A fire record is { id, age }.
// - id: the fires of a ship are numbered 1, 2, 3… in the order they start; a number is never reused.
// - age: the turn of burning the fire is in. A new fire has age 1.
//   Standard game: every fire still burning after the end-of-turn rolls ages by 1.
//   Z.11: at the end of the start-of-turn step a fire ages by 1 unless its extinguishing roll
//   succeeded, in which case it loses 1 instead and is out at 0.

import { roundHalfUp, shipStats } from './ship-stats.js';

export const ENHANCED_FIRE = 'Z.11';

export const CREW_PCT_PER_FIRE = 10;
export const FIRE_PARTY_CREW_PCT = 15;
export const MAGAZINE_FLOODING_CREW_PCT = 20;

export const BLAST_RADIUS_MM = 150;

/** The game has no "Exploded" status: a ship destroyed by her magazine is recorded as sunk. */
export const STATUS_AFTER_EXPLOSION = 'Sunk';

const PERCENT_DIE = 100;
const QUALITIES_WITH_FIRE_FIGHT_BONUS = ['crack', 'experienced'];

const EXTINGUISHED_UP_TO = { withBonus: 50, withoutBonus: 40 };
const ABANDON_SHIP_FIRE_TURN = 7;
const SURRENDER_POINTS_FOR_CATCHING_FIRE = 1;

const BLAST_DIE = 10;
const BLAST_STEP_MM = 25;
const BLAST_BONUS_PER_STEP = 2;

const SPREADS_UP_TO = {
  'Slight breeze': 15,
  'Light breeze': 25,
  'Gentle breeze': 35,
  'Moderate breeze': 45,
  'Fresh breeze': 60,
  Gale: 60,
};
// Highest first; a Minor fire costs its Surrender Point once, when it starts.
const INTENSITIES = [
  { name: 'conflagration', fromAge: 6, surrenderPoints: 2, hullPct: 10 },
  { name: 'major', fromAge: 3, surrenderPoints: 1, hullPct: 5 },
  { name: 'minor', fromAge: 1, surrenderPoints: 0, hullPct: 0 },
];
const SURRENDER_POINTS_PER_MINOR_FIRE = 1;
// [minimum age of the oldest fire, explosion on d100 up to], highest first.
const MAGAZINE_EXPLODES_UP_TO = [[8, 50], [7, 35], [6, 20], [5, 10], [4, 5]];
const ENHANCED_EXTINGUISH_UP_TO = 30;
const FIRE_PARTY_BONUS = 10;
const QUALITY_BONUS = 5;
const ALWAYS_OUT_ROLL = 1;

export function initialFireState() {
  return { fires: [], firesStarted: 0, fireParty: false, magazineFlooded: false, shipAbandoned: false };
}

/** Men each fire duty takes, from the ship's original complement (L.2.2, Z.11.4, Z.11.5, Z.13.3). */
export function fireCrew(ship) {
  const share = (pct) => roundHalfUp(ship.crew * pct / 100);
  return {
    perFire: share(CREW_PCT_PER_FIRE),
    fireParty: share(FIRE_PARTY_CREW_PCT),
    magazineFlooding: share(MAGAZINE_FLOODING_CREW_PCT),
  };
}

// ---- A fire starts ----

/** The state fields changed by one more fire starting, for other modules to merge into their changes. */
export function withNewFire(state, rules) {
  return newFireFields(state, 1, surrenderPointsForNewFires(state, 1, rules));
}

/** `input` is { ship, state, rules, count = 1 }. No dice. */
export function resolveFireStart({ ship, state, rules, count = 1 }) {
  const lost = surrenderPointsForNewFires(state, count, rules);
  const fields = newFireFields(state, count, lost);
  const ids = fields.fires.slice(state.fires.length).map((fire) => fire.id);
  const cost = rules.has(ENHANCED_FIRE)
    ? { text: `minor, −${SURRENDER_POINTS_PER_MINOR_FIRE} SP each`, rule: 'Z.11.1' }
    : { text: lost > 0 ? `ship on fire, −${lost} SP` : 'already on fire, no further SP loss', rule: 'H.1.8' };
  return {
    working: [{
      text: `${fireList(ids)} ${ids.length > 1 ? 'start' : 'starts'} at age 1: ${cost.text}, `
        + `SP ${state.surrenderPoints} → ${fields.surrenderPoints}`,
      rule: cost.rule,
    }],
    changes: { [ship.id]: fields },
    summary: `${ship.name} catches fire: ${fireList(ids)}, ${fields.fires.length} burning.`,
    fireIds: ids,
  };
}

function surrenderPointsForNewFires(state, count, rules) {
  if (rules.has(ENHANCED_FIRE)) return count * SURRENDER_POINTS_PER_MINOR_FIRE;
  return state.fires.length === 0 ? SURRENDER_POINTS_FOR_CATCHING_FIRE : 0;
}

function newFireFields(state, count, surrenderPointsLost) {
  const newFires = Array.from({ length: count }, (_, index) => ({ id: state.firesStarted + index + 1, age: 1 }));
  return {
    fires: [...state.fires, ...newFires],
    firesStarted: state.firesStarted + count,
    surrenderPoints: Math.max(0, state.surrenderPoints - surrenderPointsLost),
  };
}

// ---- Blast of an exploding ship (L.3.3) ----

/** `input` is { ship, state, rules, distanceMm }: the ship near the explosion and her measured distance. */
export function blastRollsNeeded(input, rolls) {
  if (input.distanceMm > BLAST_RADIUS_MM) return [];
  return missing([{ key: 'blast', label: `${input.ship.name}: fires from the explosion`, die: BLAST_DIE }], rolls);
}

export function resolveBlast(input, rolls) {
  assertNoRollMissing(blastRollsNeeded(input, rolls));
  const { ship, distanceMm } = input;
  if (distanceMm > BLAST_RADIUS_MM) {
    return blastResult(ship, 0, { text: `${distanceMm} mm away, beyond 150 mm: no effect`, rule: 'L.3.3' });
  }
  const bonus = BLAST_BONUS_PER_STEP * Math.floor((BLAST_RADIUS_MM - distanceMm) / BLAST_STEP_MM);
  const fireCount = Math.floor((rolls.blast + bonus) / 2);
  const line = {
    text: `${distanceMm} mm away: (d10 ${rolls.blast} + ${bonus}) ÷ 2, rounded down = ${fireCount} fires`,
    rule: 'L.3.3',
  };
  if (fireCount === 0) return blastResult(ship, 0, line);
  const start = resolveFireStart({ ...input, count: fireCount });
  return { ...blastResult(ship, fireCount, line), working: [line, ...start.working], changes: start.changes };
}

function blastResult(ship, fireCount, line) {
  return {
    working: [line],
    changes: {},
    summary: `${ship.name}: ${fireCount} ${fireCount === 1 ? 'fire' : 'fires'} from the explosion.`,
    fireCount,
  };
}

// ---- Standard game: fighting fires at the end of the turn (L.2) ----

/** `input` is { ship, state, unfoughtFireIds = [] }. Rolls: `extinguish:<fire id>` (d100) per fought fire. */
export function fireFightingRollsNeeded(input, rolls) {
  return missing(firesFought(input).map(extinguishRoll), rolls);
}

export function resolveFireFighting(input, rolls) {
  assertNoRollMissing(fireFightingRollsNeeded(input, rolls));
  const { ship, state } = input;
  const upTo = QUALITIES_WITH_FIRE_FIGHT_BONUS.includes(ship.quality)
    ? EXTINGUISHED_UP_TO.withBonus : EXTINGUISHED_UP_TO.withoutBonus;
  const fought = firesFought(input);
  const isOut = (fire) => fought.includes(fire) && rolls[extinguishKey(fire)] <= upTo;
  const fires = state.fires.filter((fire) => !isOut(fire)).map((fire) => ({ ...fire, age: fire.age + 1 }));
  const mustAbandonShip = !state.shipAbandoned && fires.some((fire) => fire.age >= ABANDON_SHIP_FIRE_TURN);
  const extinguishedFireIds = state.fires.filter(isOut).map((fire) => fire.id);

  const working = state.fires.map((fire) => (fought.includes(fire)
    ? {
      text: `fire ${fire.id}, turn ${fire.age}: ${fireCrew(ship).perFire} men (${CREW_PCT_PER_FIRE}% of crew), `
        + `${ship.quality} crew puts it out on 1–${upTo}, rolled ${rolls[extinguishKey(fire)]}: `
        + `${isOut(fire) ? 'out' : 'still burning'}`,
      rule: 'L.2.2',
    }
    : { text: `fire ${fire.id}, turn ${fire.age}: not fought, still burning`, rule: 'L.2.1' }));
  if (mustAbandonShip) {
    working.push({
      text: `a fire begins its turn ${ABANDON_SHIP_FIRE_TURN}: the crew must abandon ship`,
      rule: 'L.2.3',
    });
  }
  return {
    working,
    changes: { [ship.id]: mustAbandonShip ? { fires, shipAbandoned: true } : { fires } },
    summary: `${ship.name}: ${extinguishedFireIds.length} of ${state.fires.length} fires put out, `
      + `${fires.length} burning${mustAbandonShip ? '; the crew must abandon ship' : ''}.`,
    extinguishedFireIds,
    mustAbandonShip,
  };
}

function firesFought({ state, unfoughtFireIds = [] }) {
  if (state.shipAbandoned) return [];
  return state.fires.filter((fire) => !unfoughtFireIds.includes(fire.id));
}

// ---- Enhanced fire: the start-of-turn step (Z.11) ----

/**
 * `input` is { ship, state, wind, unfoughtFireIds = [] }.
 * Rolls: `spread:<fire id>` and `magazine` first; once they are in and the ship has not blown up,
 * `extinguish:<fire id>` for every fought fire, the ones that just spread included. All d100.
 */
export function enhancedFireRollsNeeded(input, rolls) {
  const opening = missing([...spreadRolls(input), ...magazineRolls(input.state)], rolls);
  if (opening.length > 0) return opening;
  if (magazineExplodes(input.state, rolls)) return [];
  const fires = { ...input.state, ...spreadFires(input, rolls).changes }.fires;
  return missing(fires.filter(isFought(input)).map(extinguishRoll), rolls);
}

export function resolveEnhancedFire(input, rolls) {
  assertNoRollMissing(enhancedFireRollsNeeded(input, rolls));
  const { ship, state } = input;
  const exploded = magazineExplodes(state, rolls);
  const steps = [
    () => spreadFires(input, rolls),
    (current) => burn(ship, current),
    exploded ? () => blowUp(state, rolls) : () => magazineHolds(state, rolls),
    ...(exploded ? [] : [(current) => fightFires(input, current, rolls)]),
  ];
  const { changes, working } = steps.reduce((done, step) => {
    const result = step({ ...state, ...done.changes });
    return { changes: { ...done.changes, ...result.changes }, working: [...done.working, ...result.working] };
  }, { changes: {}, working: [] });
  const hullDamage = (changes.hullDamage ?? state.hullDamage) - state.hullDamage;
  return {
    working,
    changes: { [ship.id]: changes },
    summary: exploded
      ? `${ship.name}: the magazine explodes, the ship is destroyed.`
      : `${ship.name}: ${changes.fires.length} fires burning, ${hullDamage} hull damage from fire.`,
    exploded,
    needsDamageCheck: !exploded && hullDamage > 0,
  };
}

function spreadRolls({ state, wind }) {
  if (!(wind.strength in SPREADS_UP_TO)) return [];
  return state.fires.map((fire) => ({ key: spreadKey(fire), label: `Fire ${fire.id}: spread`, die: PERCENT_DIE }));
}

function spreadFires({ state, wind }, rolls) {
  const upTo = SPREADS_UP_TO[wind.strength];
  if (upTo === undefined) return { changes: {}, working: [] };
  const spreads = (fire) => rolls[spreadKey(fire)] <= upTo;
  const spreadCount = state.fires.filter(spreads).length;
  const working = state.fires.map((fire) => ({
    text: `fire ${fire.id}: spreads on 1–${upTo} in a ${wind.strength.toLowerCase()}, `
      + `rolled ${rolls[spreadKey(fire)]}: `
      + `${spreads(fire) ? `spreads, new fire at age 1, −${SURRENDER_POINTS_PER_MINOR_FIRE} SP` : 'no spread'}`,
    rule: 'Z.11.2',
  }));
  if (spreadCount === 0) return { changes: {}, working };
  return { changes: newFireFields(state, spreadCount, spreadCount * SURRENDER_POINTS_PER_MINOR_FIRE), working };
}

function burn(ship, state) {
  const { hvn } = shipStats(ship);
  const effects = state.fires.map((fire) => {
    const intensity = INTENSITIES.find(({ fromAge }) => fire.age >= fromAge);
    return { fire, intensity, hullDamage: roundHalfUp(hvn * intensity.hullPct / 100) };
  });
  const working = effects.map(({ fire, intensity, hullDamage }) => ({
    text: `fire ${fire.id}, age ${fire.age}: ${intensity.name}, ${intensity.hullPct === 0
      ? 'no damage yet'
      : `${intensity.hullPct}% of HVN ${hvn} = ${hullDamage} hull damage, −${intensity.surrenderPoints} SP`}`,
    rule: 'Z.11.1',
  }));
  const hullDamage = sum(effects.map((effect) => effect.hullDamage));
  if (hullDamage === 0) return { changes: {}, working };
  const surrenderPointsLost = sum(effects.map(({ intensity }) => intensity.surrenderPoints));
  return {
    changes: {
      hullDamage: state.hullDamage + hullDamage,
      surrenderPoints: Math.max(0, state.surrenderPoints - surrenderPointsLost),
    },
    working,
  };
}

function magazineRolls(state) {
  if (magazineExplodesUpTo(state) === null) return [];
  return [{ key: 'magazine', label: 'Magazine explosion', die: PERCENT_DIE }];
}

function magazineExplodes(state, rolls) {
  const upTo = magazineExplodesUpTo(state);
  return upTo !== null && rolls.magazine <= upTo;
}

/** The d100 limit for this turn, from the oldest fire; null when no roll is due. */
function magazineExplodesUpTo(state) {
  if (state.magazineFlooded) return null;
  const oldest = Math.max(0, ...state.fires.map((fire) => fire.age));
  return MAGAZINE_EXPLODES_UP_TO.find(([fromAge]) => oldest >= fromAge)?.[1] ?? null;
}

function blowUp(state, rolls) {
  return {
    changes: { fires: [], surrenderPoints: 0, status: STATUS_AFTER_EXPLOSION },
    working: [
      { text: `${magazineRollText(state, rolls)}: the magazine explodes, ship destroyed, SP → 0`, rule: 'Z.11.3' },
      { text: `ships within ${BLAST_RADIUS_MM} mm roll for fires`, rule: 'L.3.3' },
    ],
  };
}

function magazineHolds(state, rolls) {
  const isRolled = magazineExplodesUpTo(state) !== null;
  return {
    changes: {},
    working: isRolled ? [{ text: `${magazineRollText(state, rolls)}: no explosion`, rule: 'Z.11.3' }] : [],
  };
}

function magazineRollText(state, rolls) {
  const oldest = Math.max(...state.fires.map((fire) => fire.age));
  return `magazine, oldest fire age ${oldest}: explodes on 1–${magazineExplodesUpTo(state)}, rolled ${rolls.magazine}`;
}

function fightFires(input, state, rolls) {
  const upTo = enhancedExtinguishUpTo(input.ship, state);
  const outcomes = state.fires.map((fire) => {
    if (!isFought(input)(fire)) return { fire, age: fire.age + 1, text: 'not fought' };
    const roll = rolls[extinguishKey(fire)];
    if (roll === ALWAYS_OUT_ROLL) return { fire, age: 0, text: `rolled a natural ${ALWAYS_OUT_ROLL}` };
    const text = `extinguishing succeeds on 1–${upTo}, rolled ${roll}`;
    return { fire, age: roll <= upTo ? fire.age - 1 : fire.age + 1, text };
  });
  return {
    changes: { fires: outcomes.filter(({ age }) => age > 0).map(({ fire, age }) => ({ ...fire, age })) },
    working: outcomes.map(({ fire, age, text }) => ({
      text: `fire ${fire.id}: ${text}: ${age === 0 ? 'out' : `age ${fire.age} → ${age}`}`,
      rule: 'Z.11.5',
    })),
  };
}

function enhancedExtinguishUpTo(ship, state) {
  const partyBonus = state.fireParty ? FIRE_PARTY_BONUS : 0;
  const qualityBonus = QUALITIES_WITH_FIRE_FIGHT_BONUS.includes(ship.quality) ? QUALITY_BONUS : 0;
  return ENHANCED_EXTINGUISH_UP_TO + partyBonus + qualityBonus;
}

const isFought = ({ unfoughtFireIds = [] }) => (fire) => !unfoughtFireIds.includes(fire.id);

// ---- Enhanced fire: the captain's two permanent decisions (Z.11.4, Z.11.5) ----

/** `input` is { ship, state }. No dice. */
export function resolveFirePartyAssignment({ ship }) {
  const men = fireCrew(ship).fireParty;
  return {
    working: [{
      text: `${men} men (${FIRE_PARTY_CREW_PCT}% of crew) form a permanent fire party: `
        + `+${FIRE_PARTY_BONUS} to extinguishing; they cannot man guns, sail or board`,
      rule: 'Z.11.5',
    }],
    changes: { [ship.id]: { fireParty: true } },
    summary: `${ship.name} assigns a fire party of ${men} men.`,
  };
}

/** `input` is { ship, state }. No dice. Resolve it after the turn's enhanced fire step. */
export function resolveMagazineFlooding({ ship }) {
  const men = fireCrew(ship).magazineFlooding;
  return {
    working: [{
      text: `${men} men (${MAGAZINE_FLOODING_CREW_PCT}% of crew) flood the magazine this turn: `
        + 'no more magazine rolls, no gun may fire again',
      rule: 'Z.11.4',
    }],
    changes: { [ship.id]: { magazineFlooded: true } },
    summary: `${ship.name} floods her magazine: her guns are silent for the rest of the game.`,
  };
}

// ---- Shared ----

const extinguishKey = (fire) => `extinguish:${fire.id}`;
const spreadKey = (fire) => `spread:${fire.id}`;
const extinguishRoll = (fire) => (
  { key: extinguishKey(fire), label: `Fire ${fire.id}: extinguish`, die: PERCENT_DIE });

const missing = (needed, rolls) => needed.filter(({ key }) => rolls[key] === undefined);

function assertNoRollMissing(needed) {
  if (needed.length > 0) throw new Error(`Rolls missing: ${needed.map(({ key }) => key).join(', ')}`);
}

const fireList = (ids) => `fire${ids.length > 1 ? 's' : ''} ${ids.join(', ')}`;
const sum = (values) => values.reduce((total, value) => total + value, 0);
