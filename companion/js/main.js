import { html, render, useEffect, useMemo, useState } from '../vendor/preact-htm.js';
import { appliedLookup, emptySelection } from './rules/rule-selection.js';
import { openStore } from './store.js';
import { LibraryFrame } from './ui/components.js';
import { ACTIONS, ActionScreen } from './ui/action-screen.js';
import { FleetScreen } from './ui/fleet.js';
import { GamesScreen } from './ui/games.js';
import { LogScreen } from './ui/log.js';
import { OrderScreen } from './ui/order.js';
import { RulesBrowser, RulesOverlay } from './ui/rules-browser.js';
import { RulesPicker } from './ui/rules-picker.js';
import { SetupScreen } from './ui/setup.js';
import { ShipScreen } from './ui/ship.js';
import { TableScreen } from './ui/table.js';
import { loadWholeWiki } from './wiki/library.js';

const DEFAULT_ROUTE = 'games';
const RULES_ROUTE = 'rules';

const currentHash = () => location.hash.slice(1) || DEFAULT_ROUTE;
/** The wiki location in a hash such as "rules/core/movement#tacking-d3". */
const wikiLocation = (hash) => hash.slice(RULES_ROUTE.length + 1);
const replaceById = (list, item) => [...list.filter((entry) => entry.id !== item.id), item];
const withoutId = (list, id) => list.filter((entry) => entry.id !== id);

function App({ store }) {
  const [data, setData] = useState(null);
  const [hash, setHash] = useState(currentHash());
  // Wiki location of the rules shown over a game screen, or null when they are closed.
  const [rulesOverGame, setRulesOverGame] = useState(null);

  useEffect(() => {
    store.load().then(({ fleet, games, defaultRules }) =>
      setData({ fleet, games, defaultRules: defaultRules ?? emptySelection() }));
    const onHashChange = () => { setHash(currentHash()); setRulesOverGame(null); };
    addEventListener('hashchange', onHashChange);
    return () => removeEventListener('hashchange', onHashChange);
  }, []);

  if (!data) return html`<p class="muted pad">Loading…</p>`;

  const saveShip = (ship) => { store.saveShip(ship); setData({ ...data, fleet: replaceById(data.fleet, ship) }); };
  const deleteShip = (id) => { store.deleteShip(id); setData({ ...data, fleet: withoutId(data.fleet, id) }); };
  const saveGame = (game) => { store.saveGame(game); setData({ ...data, games: replaceById(data.games, game) }); };
  const deleteGame = (id) => { store.deleteGame(id); setData({ ...data, games: withoutId(data.games, id) }); };
  const saveDefaultRules = (defaultRules) => { store.saveDefaultRules(defaultRules); setData({ ...data, defaultRules }); };
  const startGame = (game) => { saveGame(game); location.hash = `game/${game.id}`; };

  const [screen, id, view, viewId, actionId] = hash.split('/');
  if (screen === 'fleet') {
    return html`<${FleetScreen} fleet=${data.fleet} selectedId=${id} onSave=${saveShip} onDelete=${deleteShip} />`;
  }
  if (screen === RULES_ROUTE) {
    return html`<${LibraryFrame} current=${RULES_ROUTE}>
      <${RulesBrowser} location=${wikiLocation(hash)} onNavigate=${(to) => { location.hash = `${RULES_ROUTE}/${to}`; }} />
    <//>`;
  }
  if (screen === 'defaults') {
    return html`<${LibraryFrame} current="defaults">
      <main class="col grow">
        <p class="muted">Your default rules. Every new game starts from this set.</p>
        <${RulesPicker} selection=${data.defaultRules} onChange=${saveDefaultRules} />
      </main>
    <//>`;
  }
  if (screen === 'new') {
    return html`<${SetupScreen} fleet=${data.fleet} defaultRules=${data.defaultRules} onStart=${startGame} />`;
  }
  const game = screen === 'game' && data.games.find((entry) => entry.id === id);
  if (game) {
    return html`
      <${GameScreen} game=${game} view=${view} viewId=${viewId} actionId=${actionId} onChange=${saveGame} onOpenRules=${() => setRulesOverGame('')} />
      ${rulesOverGame !== null && html`
        <${GameRules} game=${game} location=${rulesOverGame} onNavigate=${setRulesOverGame} onClose=${() => setRulesOverGame(null)} />`}`;
  }
  return html`<${GamesScreen} games=${data.games} onSave=${saveGame} onDelete=${deleteGame} />`;
}

function GameScreen({ game, view, viewId, actionId, onChange, onOpenRules }) {
  const isShip = game.ships.some((ship) => ship.id === viewId);
  if (view === 'act' && isShip && ACTIONS.some((action) => action.id === actionId)) {
    return html`<${ActionScreen} key=${`${viewId}/${actionId}`} game=${game} shipId=${viewId} actionId=${actionId}
      onChange=${onChange} onOpenRules=${onOpenRules} />`;
  }
  if (view === 'ship' && game.ships.some((ship) => ship.id === viewId)) {
    return html`<${ShipScreen} key=${viewId} game=${game} shipId=${viewId} onChange=${onChange} onOpenRules=${onOpenRules} />`;
  }
  if (view === 'order' && game.ships.some((ship) => ship.id === viewId)) {
    return html`<${OrderScreen} key=${viewId} game=${game} shipId=${viewId} onChange=${onChange} onOpenRules=${onOpenRules} />`;
  }
  if (view === 'log') return html`<${LogScreen} game=${game} onChange=${onChange} onOpenRules=${onOpenRules} />`;
  return html`<${TableScreen} game=${game} onChange=${onChange} onOpenRules=${onOpenRules} />`;
}

function GameRules({ game, location, onNavigate, onClose }) {
  const isApplied = useMemo(() => appliedLookup(game.rules), [game.rules]);
  return html`<${RulesOverlay} location=${location} onNavigate=${onNavigate} onClose=${onClose} isApplied=${isApplied} />`;
}

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
loadWholeWiki().catch(() => {});

render(html`<${App} store=${openStore(indexedDB)} />`, document.querySelector('#app'));
