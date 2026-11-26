import { html } from '../../vendor/preact-htm.js';
import { STAGES, canUndo, gameState, undo } from '../rules/game.js';
import { windSummary } from './games.js';

export function stageLabel(stage) {
  if (stage.name === STAGES.wind) return 'Wind check';
  if (stage.name === STAGES.orders) return 'Orders';
  if (stage.name === STAGES.phase) return `Phase ${stage.phase} of 5`;
  return 'End of turn';
}

export function GameBar({ game, title, back, backLabel = 'Table', onChange, onOpenRules }) {
  const state = gameState(game);
  return html`<header class="bar">
    ${back && html`<a class="button" href=${back}>‹ ${backLabel}</a>`}
    <b>${title}</b>
    <span class="chip">Turn ${state.turn}</span>
    <span class="chip on">${stageLabel(state.stage)}</span>
    <span class="chip">${windSummary(state.wind)}</span>
    <span class="spacer"></span>
    <button type="button" onClick=${onOpenRules}>Rules</button>
    <a class="button" href="#game/${game.id}/log">Log</a>
    <button type="button" disabled=${!canUndo(game)} onClick=${() => onChange(undo(game))}>Undo</button>
  </header>`;
}
