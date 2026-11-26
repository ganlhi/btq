import { html } from '../../vendor/preact-htm.js';
import { currentTurn } from '../rules/game.js';
import { Working } from './components.js';
import { GameBar } from './game-bar.js';

export function LogScreen({ game, onChange, onOpenRules }) {
  const turn = currentTurn(game);
  const newestFirst = game.events.map((event, index) => ({ event, index })).reverse();
  return html`
    <${GameBar} game=${game} title="Log" back="#game/${game.id}" onChange=${onChange} onOpenRules=${onOpenRules} />
    <div class="body"><main class="col grow">
      ${game.events.length === 0 && html`<p class="muted">Nothing recorded yet.</p>`}
      <table class="grid">
        ${newestFirst.map(({ event, index }) => html`<tr key=${index} class=${event.turn < turn ? 'past' : ''}>
          <td class="num">Turn ${event.turn}</td>
          <td>${event.summary}${event.working && html`<${Working} lines=${event.working} />`}</td></tr>`)}
      </table>
      <p class="muted">Undo removes the latest entry, back to the start of turn ${turn}. Earlier turns are corrected on the ship's Battle Log.</p>
    </main></div>`;
}
