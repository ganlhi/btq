import { html, useState } from '../../vendor/preact-htm.js';
import { appliedRules } from '../../../shared/options.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { gameState } from '../rules/game.js';
import { ConfirmButton, Dialog, LibraryFrame } from './components.js';

export const windSummary = (wind) => (wind.strength === 'Calm' ? 'Calm' : `${wind.strength} from ${COMPASS_POINTS[wind.from]}`);

function summary(game) {
  const state = gameState(game);
  const active = game.ships.filter((ship) => state.ships[ship.id].status === 'Active').length;
  return `Turn ${state.turn} · ${windSummary(state.wind)} · ${active} of ${game.ships.length} ships active`;
}

export function GamesScreen({ games, onSave, onDelete }) {
  // The game whose applied rules are listed in a dialog, or null.
  const [rulesShownFor, setRulesShownFor] = useState(null);
  const newestFirst = [...games].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const duplicate = (game) => onSave({
    ...game, id: crypto.randomUUID(), name: `${game.name} (copy)`, createdAt: new Date().toISOString(),
  });

  return html`<${LibraryFrame} current="games">
    <main class="col grow">
      <div><a class="button primary" href="#new">New game</a></div>
      ${games.length === 0 && html`<p class="muted">No games yet. Add ships in Fleet, then start a new game.</p>`}
      ${newestFirst.map((game) => html`
        <section class="card" key=${game.id}>
          <div class="row"><h3 class="grow">${game.name}</h3>
            <span class="muted">started ${new Date(game.createdAt).toLocaleDateString()}</span></div>
          <p class="muted">${summary(game)}</p>
          <p class="muted">${game.sides.map((side, index) =>
            `${side}: ${game.ships.filter((ship) => ship.side === index).map((ship) => ship.name).join(', ')}`).join(' · ')}</p>
          <div class="row">
            <a class="button primary" href="#game/${game.id}">Continue</a>
            <button type="button" onClick=${() => duplicate(game)}>Duplicate</button>
            <button type="button" onClick=${() => setRulesShownFor(game)}>Applied rules (${appliedRules(new Set(game.rules)).length})</button>
            <span class="grow"></span>
            <${ConfirmButton} tone="danger" label="Delete" question="Delete ${game.name}? This cannot be undone." onConfirm=${() => onDelete(game.id)} />
          </div>
        </section>`)}
    </main>
    ${rulesShownFor && html`<${Dialog} title="Rules applied in ${rulesShownFor.name}" onClose=${() => setRulesShownFor(null)}>
      ${appliedRules(new Set(rulesShownFor.rules)).map((rule) => html`
        <div class="rule"><span class="rule-id fixed-id">${rule.id}</span><span class="grow">${rule.name}</span></div>`)}
    <//>`}
  <//>`;
}
