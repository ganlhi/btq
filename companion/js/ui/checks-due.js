import { html } from '../../vendor/preact-htm.js';
import { STAGES, activeShips, adjust, record } from '../rules/game.js';
import { neverStrikes } from '../rules/merchants.js';
import { isKedgingRollDue } from '../rules/shallow-water.js';

const ENHANCED_FIRE_RULE = 'Z.11';
const WIND_GAUGE_RULE = 'Z.5';
const WATERLINE_HITS_TO_CHECK = 3;

/**
 * What the rules ask for now and has not been done: [{ shipId, label, actionId }]. The app reminds;
 * it never refuses to move on.
 */
export function checksDue(game, table) {
  const rules = new Set(game.rules);
  const isDone = (actionId, shipId) => game.events.some(
    (event) => event.turn === table.turn && event.type === actionId && event.shipId === shipId);
  const isStartOfTurn = table.stage.name === STAGES.orders || table.stage.name === STAGES.wind;
  const isEndOfTurn = table.stage.name === STAGES.record;

  return activeShips(game, table).flatMap((ship) => {
    const state = table.ships[ship.id];
    const isBurning = state.fires.length > 0;
    const usesEnhancedFire = rules.has(ENHANCED_FIRE_RULE);
    const friendsFouled = state.fouledWith.filter((link) => (
      game.ships.find((other) => other.id === link.shipId).side === ship.side && ship.id < link.shipId));
    return [
      state.pendingDamage.length > 0 && { label: 'damage check', actionId: 'damage-check' },
      isStartOfTurn && usesEnhancedFire && isBurning && !isDone('enhanced-fire', ship.id)
        && { label: 'fire step', actionId: 'enhanced-fire' },
      isStartOfTurn && rules.has(WIND_GAUGE_RULE) && state.waterlineHits >= WATERLINE_HITS_TO_CHECK
        && !isDone('waterline-check', ship.id) && { label: 'waterline check', actionId: 'waterline-check' },
      isStartOfTurn && isKedgingRollDue(state) && { label: 'kedging off, result', actionId: 'kedging-result' },
      state.selfDestruction && table.turn >= state.selfDestruction.explosionRollsFromTurn
        && state.selfDestruction.lastRollTurn !== table.turn && { label: 'explosion roll', actionId: 'explosion-roll' },
      isEndOfTurn && !usesEnhancedFire && isBurning && !state.shipAbandoned && !isDone('fire-fighting', ship.id)
        && { label: 'fight the fires', actionId: 'fire-fighting' },
      isEndOfTurn && friendsFouled.length > 0 && !isDone('release', ship.id) && { label: 'try to get free', actionId: 'release' },
    ].filter(Boolean).map((check) => ({ ...check, shipId: ship.id, label: `${ship.name}: ${check.label}` }));
  });
}

/** Ships at 0 Surrender Points that have neither struck nor been told to fight on (H.1). */
export const shipsThatMustStrike = (game, table) => activeShips(game, table).filter((ship) => {
  const state = table.ships[ship.id];
  const enemies = game.ships.filter((other) => other.side !== ship.side);
  return state.surrenderPoints <= 0 && !state.fightsOn && !neverStrikes(ship, enemies);
});

export function ChecksDue({ game, table, onChange }) {
  const due = checksDue(game, table);
  const mustStrike = shipsThatMustStrike(game, table);
  if (due.length === 0 && mustStrike.length === 0) return null;
  const fightOn = (ship) => onChange(record(game, {
    type: 'fightsOn', shipId: ship.id, ships: { [ship.id]: { fightsOn: true } },
    summary: `${ship.name} is at 0 Surrender Points and fights on`,
  }));
  return html`<div class="due">
    ${mustStrike.map((ship) => html`<div class="row">
      <span class="grow"><b>${ship.name}</b> is at 0 Surrender Points and must strike (H.1).</span>
      <button type="button" class="flag" onClick=${() => onChange(adjust(game, ship.id, { status: 'Struck' }, 'no Surrender Points left'))}>Strike</button>
      <button type="button" onClick=${() => fightOn(ship)}>Fights on</button>
    </div>`)}
    ${due.length > 0 && html`<div class="row wrap chips"><span class="label">Due now</span>${due.map((check) => html`
      <a class="button" href="#game/${game.id}/act/${check.shipId}/${check.actionId}">${check.label}</a>`)}</div>`}
  </div>`;
}
