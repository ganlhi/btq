// A ship towing another (rules/core/auxiliary-movement.md O.1).
// Log fields, on both ships: towLine { role, shipId } once the tow is rigged, role being TUG or TOWED
// and shipId the other ship; towRigging { role, shipId, effectiveTurn } while it is being rigged.

import { effectiveTurnAfter, takesEffectAfter } from './countdown.js';
import { movementLimits } from './movement.js';
import { roundHalfUp, shipStats } from './ship-stats.js';

export const TUG = 'tug';
export const TOWED = 'towed';
export const TOW = 'tow';

export const TOW_RIGGING_TURNS = 2;
export const TOW_ROPE_MAX_MM = 50;
/** How the tow line reaches the other ship (O.1.1). */
export const LINE_PASSED = { touching: 'touching', byBoat: 'boat' };

const TOO_WINDY_TO_RIG = ['Fresh breeze', 'Gale'];

export function initialTowingState() {
  return { towLine: null, towRigging: null };
}

/** Why no tow can be rigged in this wind, or null (O.1.2). */
export const towWindProblem = (wind) => (TOO_WINDY_TO_RIG.includes(wind.strength)
  ? `a tow is rigged only below a Fresh breeze; the wind is a ${wind.strength.toLowerCase()} (O.1.2)` : null);

/** `input` is { tug, towed, states, wind, linePassed }. Why the tow may not be rigged, or null (O.1.1, O.1.2). */
export function towRiggingProblem({ tug, towed, states, wind, linePassed }) {
  const tied = [tug, towed].find((ship) => states[ship.id].towLine || states[ship.id].towRigging);
  if (tied) return `${tied.name} already has a tow line`;
  const hasBoatInTheWater = [tug, towed].some((ship) => states[ship.id].boatsLaunched > 0);
  if (linePassed === LINE_PASSED.byBoat && !hasBoatInTheWater) {
    return 'neither ship has a boat in the water to pass the line (O.1.1)';
  }
  return towWindProblem(wind);
}

/** `input` is { tug, towed, time }. No dice. */
export function resolveTowRigging({ tug, towed, time }) {
  const effectiveTurn = effectiveTurnAfter(time, TOW_RIGGING_TURNS);
  return {
    working: [
      { text: `${TOW_RIGGING_TURNS} game turns to rig the tow, towing from turn ${effectiveTurn}`, rule: 'O.1.2' },
      { text: `the tow rope is at most ${TOW_ROPE_MAX_MM} mm long`, rule: 'O.1.3' },
    ],
    changes: {
      [tug.id]: { towRigging: { role: TUG, shipId: towed.id, effectiveTurn } },
      [towed.id]: { towRigging: { role: TOWED, shipId: tug.id, effectiveTurn } },
    },
    summary: `${tug.name} rigs a tow to ${towed.name}: towing from turn ${effectiveTurn}.`,
  };
}

/** `input` is { ship, state, ships }: either ship of the pair casts off, or gives up rigging. No dice. */
export function resolveTowCastOff({ ship, state, ships }) {
  const { role, shipId } = state.towLine ?? state.towRigging;
  const other = ships.find((entry) => entry.id === shipId);
  const [tug, towed] = role === TUG ? [ship, other] : [other, ship];
  const wasTowing = Boolean(state.towLine);
  return {
    working: wasTowing
      ? [{ text: `${towed.name} starts from a standstill: half her chart maximum on her first turn`, rule: 'D.1 (Q1)' }]
      : [{ text: 'the tow was not yet rigged', rule: 'O.1.2' }],
    changes: {
      [tug.id]: initialTowingState(),
      [towed.id]: wasTowing ? { ...initialTowingState(), lastMove: 0 } : initialTowingState(),
    },
    summary: `The tow from ${tug.name} to ${towed.name} is cast off.`,
  };
}

/** Maximum speed of both vessels: X ÷ (X + Y) × Z (O.1.4). */
export function towSpeed(tug, towed, normalMax) {
  const tugHvn = shipStats(tug).hvn;
  const towedHvn = shipStats(towed).hvn;
  return roundHalfUp(tugHvn / (tugHvn + towedHvn) * normalMax);
}

/** The tug under sail as a way to move, before the tow slows her: her normal speed range. */
export function tugUnderSail(tug, state, wind, towed, rules) {
  const { min, max, turningPoints, working } = movementLimits(tug, state, wind, rules);
  return { id: TOW, name: `Towing ${towed.name}`, min, max, turningPoints, working };
}

/** A way the tug may move, held to the speed of the tow (O.1.4). */
export function limitedByTow(way, tug, towed) {
  const max = towSpeed(tug, towed, way.max);
  const tugHvn = shipStats(tug).hvn;
  const line = {
    text: `towing ${towed.name}: ${tugHvn} ÷ (${tugHvn} + ${shipStats(towed).hvn}) × ${way.max} = ${max} mm`,
    rule: 'O.1.4',
  };
  return { ...way, min: Math.min(way.min, max), max, working: [...way.working, line] };
}

/** The only way a ship under tow moves: with her tug. */
export const towedWay = (tug) => ({
  id: TOWED,
  name: `Towed by ${tug.name}`,
  min: 0,
  max: 0,
  followsShipId: tug.id,
  working: [{ text: `moves with ${tug.name}, at her speed; no order of her own`, rule: 'O.1.4' }],
});

/** Why the ship may not move under sail on her own order on account of a tow, or null. */
export function towSailingProblem(state) {
  if (state.towLine?.role === TOWED) return 'The ship is under tow: she moves with her tug (O.1.4).';
  if (state.towLine?.role === TUG) return 'The ship is towing: her speed is that of the tow (O.1.4).';
  return null;
}

/** The towing fields of the log once `turn` is over. */
export function towingAtEndOfTurn(state, turn) {
  if (!takesEffectAfter(state.towRigging, turn)) return {};
  const { role, shipId } = state.towRigging;
  return { towLine: { role, shipId }, towRigging: null };
}
