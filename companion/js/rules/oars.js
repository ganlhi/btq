// Movement under oars (rules/core/auxiliary-movement.md D.8, data/oared-vessels.md R.17).
// Log fields: oarsOut; oarsChange { toOut, effectiveTurn } while the oars are being prepared or
// stowed; rowers, the men told off to row (two to an oar).

import { effectiveTurnAfter, takesEffectAfter } from './countdown.js';
import { damageCasualties } from './crew-losses.js';
import { oaredVessel } from './oared-vessels-table.js';
import { roundHalfUp } from './ship-stats.js';
import { CALM } from './wind.js';

export const OARS = 'oars';
export const ROWERS_PER_OAR = 2;
export const TURN_PENALTY_UNDER_OARS_MM = 15;

const OARS_CHANGE_TURNS = 2;
const OARS_CHANGE_TURNS_INEXPERIENCED = 4;
const INEXPERIENCED_QUALITIES = ['inexperienced', 'untrained'];

export function initialOarsState() {
  return { oarsOut: false, oarsChange: null, rowers: 0 };
}

/** Turns to prepare or to stow the oars (D.8.1, D.8.2). */
export const oarsChangeTurns = (ship) => (
  INEXPERIENCED_QUALITIES.includes(ship.quality) ? OARS_CHANGE_TURNS_INEXPERIENCED : OARS_CHANGE_TURNS);

export const fullRowingCrew = (vessel) => vessel.oars * ROWERS_PER_OAR;

/** `input` is { ship, state, time }. No dice. Every oar is manned until the rowers are changed. */
export function resolveOarsOut({ ship, time }) {
  const vessel = oaredVessel(ship);
  const turns = oarsChangeTurns(ship);
  const effectiveTurn = effectiveTurnAfter(time, turns);
  return {
    working: [
      { text: `${vessel.name}: ${vessel.oars} oars, ${vessel.speed} mm per turn fully manned`, rule: 'R.17' },
      {
        text: `${ship.quality} crew: ${turns} turns to prepare the oars, rowing from turn ${effectiveTurn}`,
        rule: 'D.8.1',
      },
    ],
    changes: { [ship.id]: { oarsChange: { toOut: true, effectiveTurn }, rowers: fullRowingCrew(vessel) } },
    summary: `${ship.name} prepares her oars: rowing from turn ${effectiveTurn}.`,
  };
}

/** `input` is { ship, state, time }. No dice. The ship neither rows nor sails until the oars are stowed. */
export function resolveOarsStowed({ ship, time }) {
  const turns = oarsChangeTurns(ship);
  const effectiveTurn = effectiveTurnAfter(time, turns);
  return {
    working: [{
      text: `${ship.quality} crew: ${turns} turns to stow the oars, under sail from turn ${effectiveTurn}`,
      rule: 'D.8.2',
    }],
    changes: { [ship.id]: { oarsOut: false, oarsChange: { toOut: false, effectiveTurn } } },
    summary: `${ship.name} stows her oars: under sail from turn ${effectiveTurn}.`,
  };
}

/** `input` is { ship, state, rules, rowers }. No dice. */
export function resolveRowersChange({ ship, state, rules, rowers }) {
  const { working, speed } = rowingSpeed(ship, { ...state, rowers }, rules);
  return {
    working,
    changes: { [ship.id]: { rowers } },
    summary: `${ship.name}: ${rowers} rowers, ${speed} mm per turn under oars.`,
  };
}

/**
 * Speed under oars with the rowers told off, as far as the men left allow (D.8.2, gap Q8).
 * Returns { oarsManned, speed, working }.
 */
export function rowingSpeed(ship, state, rules) {
  const vessel = oaredVessel(ship);
  const menLeft = ship.crew - damageCasualties(ship, state, rules).casualties;
  const rowers = Math.min(state.rowers, menLeft);
  const oarsManned = Math.min(vessel.oars, Math.floor(rowers / ROWERS_PER_OAR));
  const speed = roundHalfUp(vessel.speed * oarsManned / vessel.oars);
  const shortOfMen = rowers < state.rowers ? ` (${state.rowers} told off, ${menLeft} men left)` : '';
  return {
    oarsManned,
    speed,
    working: [{
      text: `${rowers} rowers${shortOfMen} man ${oarsManned} of ${vessel.oars} oars: `
        + `${vessel.speed} × ${oarsManned} ÷ ${vessel.oars} = ${speed} mm`,
      rule: 'D.8.2 (Q8)',
    }],
  };
}

/**
 * Rowing as a way to move this turn, or null when the oars are not out. Rowing into the wind costs
 * nothing; each point turned costs 15 mm (D.8.3).
 */
export function oarsWay(ship, state, wind, rules) {
  if (!state.oarsOut) return null;
  const { speed, working } = rowingSpeed(ship, state, rules);
  return {
    id: OARS,
    name: 'Under oars',
    min: 0,
    max: speed,
    turnPenaltyPerPointMm: TURN_PENALTY_UNDER_OARS_MM,
    working: [...working, { text: `${TURN_PENALTY_UNDER_OARS_MM} mm less per point turned`, rule: 'D.8.3' }],
    ...(wind.strength !== CALM && { problem: 'Oars are used only in a calm (D.8.1).' }),
  };
}

/** Why the ship may not move under sail on account of her oars, or null. */
export function oarsSailingProblem(state) {
  if (state.oarsOut) return 'The oars are out: stow them to proceed under sail (D.8.2).';
  if (state.oarsChange && !state.oarsChange.toOut) {
    return `The oars are being stowed until turn ${state.oarsChange.effectiveTurn} (D.8.2).`;
  }
  return null;
}

/** The oar fields of the log once `turn` is over. */
export function oarsAtEndOfTurn(state, turn) {
  if (!takesEffectAfter(state.oarsChange, turn)) return {};
  return { oarsOut: state.oarsChange.toOut, oarsChange: null };
}
