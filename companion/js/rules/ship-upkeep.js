// What gunnery damage asks for between turns: work on repairs and the sinking countdown at the end of a
// turn (E.2.8, E.3.1, H.1.9, P.8), the waterline sinking check at the start of one (Z.5.4).

import { diceFrom } from './dice.js';
import { STATUSES } from './statuses.js';
import { progressTasks } from './repairs.js';

const SUNK = STATUSES[3];
const PERCENT_DIE = 100;
const WATERLINE_HITS_TO_CHECK = 3;
const SINKING_PCT_PER_WATERLINE_HIT = 5;

/** `input` is { ship, state, time }, `time.turn` being the turn that ends. No dice. */
export function resolveEndOfTurn({ ship, state, time }) {
  const tasks = progressTasks(state);
  const sinks = state.status !== SUNK && state.sinksOnTurn !== null && time.turn >= state.sinksOnTurn;
  const working = sinks ? [...tasks.working, { text: `${ship.name} sinks`, rule: 'P.8' }] : tasks.working;
  const fields = sinks ? { ...tasks.fields, status: SUNK } : tasks.fields;
  return {
    working,
    changes: Object.keys(fields).length > 0 ? { [ship.id]: fields } : {},
    summary: working.length > 0 ? `${ship.name}: ${working.map((line) => line.text).join('; ')}` : '',
  };
}

const mustCheckWaterline = (state) => state.status !== SUNK && state.waterlineHits >= WATERLINE_HITS_TO_CHECK;

/** `input` is { ship, state }. Roll 'waterlineSinking' (d100), only from three waterline hits. */
export const waterlineSinkingRollsNeeded = (input, rolls = {}) => waterlineCheck(input, rolls).needed;

export function resolveWaterlineSinking(input, rolls = {}) {
  const { needed, ...result } = waterlineCheck(input, rolls);
  return { ...result, complete: needed.length === 0 };
}

function waterlineCheck({ ship, state }, rolls) {
  const dice = diceFrom(rolls);
  const idle = { needed: dice.needed, working: [], changes: {}, summary: '', sinks: false };
  if (!mustCheckWaterline(state)) return idle;
  const sinksUpTo = state.waterlineHits * SINKING_PCT_PER_WATERLINE_HIT;
  const roll = dice.roll({
    key: 'waterlineSinking', label: `${ship.name} sinks on 1–${sinksUpTo} (${state.waterlineHits} waterline hits)`,
    die: PERCENT_DIE,
  });
  if (roll === undefined) return idle;
  const sinks = roll <= sinksUpTo;
  return {
    needed: dice.needed,
    working: [{
      text: `${state.waterlineHits} waterline hits × ${SINKING_PCT_PER_WATERLINE_HIT} = ${sinksUpTo}, roll ${roll}: `
        + `${sinks ? 'she sinks' : 'she stays afloat'}`,
      rule: 'Z.5.4',
    }],
    changes: sinks ? { [ship.id]: { status: SUNK } } : {},
    summary: `${ship.name} ${sinks ? 'sinks, hulled between wind and water' : 'stays afloat'}`,
    sinks,
  };
}
