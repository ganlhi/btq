// One run of a damage check: a draft of the ship's state that the steps change, the dice entered so far,
// the working and the report. The steps are in damage-check.js, gun-loss.js and mast-loss.js.

import { describeTable, diceFrom, percentTable, readTable } from './dice.js';
import { sailNames } from './ship-classes.js';
import { statsForTimeScale } from './time-scale.js';

const PERCENT_DIE = 100;

/** `input` is { rules, time, wind, ship, state }. The input state is left untouched. */
export function startRun(input, rolls) {
  return {
    ...input,
    stats: statsForTimeScale(input.ship, input.rules),
    draft: structuredClone(input.state),
    dice: diceFrom(rolls),
    working: [],
    report: {
      gunsLost: [], sailsLost: [], mastSectionsLost: [], mastsLost: [], effects: [], crewKilled: 0, startsFire: false,
    },
  };
}

export const note = (run, text, rule) => run.working.push({ text, rule });

export function loseSurrenderPoints(run, points, cause, rule) {
  const before = run.draft.surrenderPoints;
  run.draft.surrenderPoints = Math.max(0, before - points);
  note(run, `${cause}: Surrender Points ${before} − ${points} = ${run.draft.surrenderPoints}`, rule);
}

export function killCrew(run, men, cause, rule) {
  run.draft.crewCasualties += men;
  run.report.crewKilled += men;
  note(run, `${cause}: ${men} crew killed`, rule);
}

export function loseSail(run, sail, cause, rule) {
  run.draft.sailsLost.push(sail);
  run.report.sailsLost.push(sail);
  note(run, `${cause}: ${sailName(run, sail)} lost`, rule);
}

export const sailName = (run, sail) => sailNames(run.ship.sails)[sail];

/**
 * Picks one of `entries` ({ value, name, weight }) on a d100 shared out by weight; no roll for a single
 * entry. Returns undefined while the roll is missing.
 */
export function pickByWeight(run, entries, request) {
  if (entries.length === 1) return entries[0].value;
  const table = percentTable(entries);
  const roll = run.dice.roll({ ...request, label: `${request.label}: ${describeTable(table)}`, die: PERCENT_DIE });
  return roll === undefined ? undefined : readTable(table, roll);
}

/** Picks one of `options` ({ value, name }) evenly, on a die with one face each; no roll for a single one. */
export function pickEvenly(run, options, request) {
  if (options.length === 1) return options[0].value;
  const faces = options.map((option, index) => `${index + 1} ${option.name}`).join(', ');
  const roll = run.dice.roll({ ...request, label: `${request.label}: ${faces}`, die: options.length });
  return roll === undefined ? undefined : options[roll - 1].value;
}
