import { html, useState } from '../../vendor/preact-htm.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { MODES } from '../rules/auxiliary-movement.js';
import { STAGES, activeShips, checkWind, endTurn, gameState, lockOrders, nextPhase } from '../rules/game.js';
import { driftOrder, movementLimits, movementOrder } from '../rules/movement.js';
import { headingAfter, totalMove } from '../rules/orders.js';
import { swingsEitherWay } from '../rules/turning-arcs.js';
import { damageReadout, gunsBySide, shipStats } from '../rules/ship-stats.js';
import { isHeldFast } from '../rules/shallow-water.js';
import { CALM } from '../rules/wind.js';
import { ConfirmButton, Field, Pips, RollInput, Segmented } from './components.js';
import { ChecksDue } from './checks-due.js';
import { GameBar } from './game-bar.js';
import { phaseLine } from './phase-line.js';

const SIDES_TO_SWING = [[-1, 'Port'], [1, 'Starboard']];
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const percent = (value) => `${Math.round(value)}%`;

export function TableScreen({ game, onChange, onOpenRules }) {
  const table = gameState(game);
  // Side to which each ship lying a-hull head to wind or dead before it swings (D.2.5): { [shipId]: -1 | 1 }.
  const [swingSides, setSwingSides] = useState({});
  const automaticOrders = automaticOrdersOf(game, table);
  const stageLine = (ship) => html`<${StageLine} game=${game} ship=${ship} table=${table} isAutomatic=${Boolean(automaticOrders[ship.id])}
    swingSide=${swingSides[ship.id]} onSwingSide=${(side) => setSwingSides({ ...swingSides, [ship.id]: side })} />`;

  return html`
    <${GameBar} game=${game} title=${game.name} onChange=${onChange} onOpenRules=${onOpenRules} />
    <div class="body">
      ${game.sides.map((side, index) => html`<main class="col grow">
        <span class="label">${side}</span>
        ${game.ships.filter((ship) => ship.side === index).map((ship) => html`
          <${ShipCard} gameId=${game.id} ship=${ship} state=${table.ships[ship.id]} stageLine=${stageLine(ship)} />`)}
      </main>`)}
    </div>
    <${ChecksDue} game=${game} table=${table} onChange=${onChange} />
    <footer class="foot">
      <a class="button" href="#games">All games</a>
      <${StageFooter} game=${game} table=${table} automaticOrders=${automaticOrders} swingSides=${swingSides} onChange=${onChange} />
    </footer>`;
}

/** Orders of the ships that have no choice: drifting, or becalmed. Keyed by ship id. */
function automaticOrdersOf(game, table) {
  const entries = activeShips(game, table).map((ship) => {
    const limits = movementLimits(ship, table.ships[ship.id], table.wind, new Set(game.rules), table.turn);
    const state = table.ships[ship.id];
    if (state.towLine?.role === 'towed') return [ship.id, { ...movementOrder(0), mode: MODES.towed }];
    if (isHeldFast(state) || state.shipAbandoned) return [ship.id, movementOrder(0)];
    const hasNoChoice = limits.isDrifting || table.wind.strength === CALM;
    return hasNoChoice && [ship.id, driftOrder(limits)];
  });
  return Object.fromEntries(entries.filter(Boolean));
}

function StageFooter({ game, table, automaticOrders, swingSides, onChange }) {
  const { stage, turn } = table;
  if (stage.name === STAGES.wind) return html`<${WindCheck} game=${game} onChange=${onChange} />`;
  if (stage.name === STAGES.orders) {
    const ships = activeShips(game, table);
    const orders = { ...automaticOrders, ...table.orders };
    const entered = ships.filter((ship) => orders[ship.id]).length;
    return html`
      <span class="grow muted">Orders: ${entered} of ${ships.length} entered. They stay hidden until all are locked.</span>
      <button type="button" class="flag" disabled=${entered < ships.length}
        onClick=${() => onChange(lockOrders(game, orders))}>Lock and reveal the orders</button>`;
  }
  if (stage.name === STAGES.phase) {
    return html`
      <span class="grow muted">Phase ${stage.phase}: move the ships as shown, then grapple, fire and check damage.</span>
      <button type="button" class="flag" onClick=${() => onChange(nextPhase(game))}>End phase ${stage.phase}</button>`;
  }
  const undecided = activeShips(game, table).filter((ship) => swingsToEitherSide(ship, table) && !swingSides[ship.id]);
  return html`
    <span class="grow muted">${undecided.length > 0
      ? `Choose the side ${undecided.map((ship) => ship.name).join(', ')} swings to, then end the turn.`
      : 'Headings follow the ordered turns.'}</span>
    ${undecided.length > 0
      ? html`<button type="button" disabled>End turn ${turn}</button>`
      : html`<${ConfirmButton} label="End turn ${turn}" question="Once ended, this turn can no longer be undone."
          onConfirm=${() => onChange(endTurn(game, swingSides))} />`}`;
}

/** True for a ship lying a-hull whose swing has no nearer side: the players settle it with a die (D.2.5). */
function swingsToEitherSide(ship, table) {
  const order = table.orders[ship.id];
  return Boolean(order?.liesAHull)
    && swingsEitherWay(headingAfter(table.ships[ship.id].heading, order.turns), table.wind.from);
}

function WindCheck({ game, onChange }) {
  const [rolls, setRolls] = useState({ strength: null, direction: null });
  const isRolled = rolls.strength !== null && rolls.direction !== null;
  return html`
    <span class="muted">Wind check (C.1.2, C.2.2):</span>
    <${Field} label="Strength"><${RollInput} value=${rolls.strength} onChange=${(strength) => setRolls((current) => ({ ...current, strength }))} /><//>
    <${Field} label="Direction"><${RollInput} value=${rolls.direction} onChange=${(direction) => setRolls((current) => ({ ...current, direction }))} /><//>
    <span class="grow"></span>
    <button type="button" class="flag" disabled=${!isRolled} onClick=${() => onChange(checkWind(game, rolls))}>Apply the wind check</button>`;
}

function ShipCard({ gameId, ship, state, stageLine }) {
  const stats = shipStats(ship);
  const mounted = gunsBySide(ship);
  const standing = (side) => sum(mounted[side]) - sum(state.gunsLost[side]);
  const readout = damageReadout(stats, state);
  const open = () => { location.hash = `game/${gameId}/ship/${ship.id}`; };
  return html`<div class="card ship" role="link" tabindex="0" onClick=${open}
      onKeyDown=${(event) => { if (event.key === 'Enter') open(); }}>
    <div class="row"><h3 class="grow">${ship.name}</h3><span class="muted">${ship.className}</span>
      <span class="pill ${state.status === 'Active' ? 'ok' : 'bad'}">${state.status}</span></div>
    <div class="row"><span class="label fixed">Hull</span>
      <span class="track grow"><i style="width:${Math.min(100, readout.hullPct)}%"></i></span>
      <span class="num">${percent(readout.hullPct)}</span></div>
    <div class="row"><span class="label fixed">SP</span><${Pips} total=${ship.startingSurrenderPoints} left=${state.surrenderPoints} />
      <span class="grow"></span><span class="num muted">${state.surrenderPoints} of ${ship.startingSurrenderPoints}</span></div>
    <div class="row wrap chips">
      <span class="pill">Sails ${ship.sails - state.sailsLost.length} / ${ship.sails}</span>
      <span class="pill">Guns P ${standing('port')} · S ${standing('starboard')}</span>
      <span class="pill">Heading ${COMPASS_POINTS[state.heading]}</span>
      ${state.isUnderFullSail && html`<span class="pill flag">Full sail</span>`}
      ${state.sailChange && html`<span class="pill">${state.sailChange.toFullSail ? 'Making full sail' : 'Shortening sail'}, turn ${state.sailChange.effectiveTurn}</span>`}
      ${state.isTacking && html`<span class="pill flag">Tacking</span>`}
      ${state.fires.length > 0 && html`<span class="pill bad">On fire × ${state.fires.length}</span>`}
      ${state.fouledWith.length > 0 && html`<span class="pill bad">Fouled</span>`}
      ${state.rudderLost && html`<span class="pill bad">Rudder shot away</span>`}
      ${state.wheelLost && html`<span class="pill bad">Wheel shot away</span>`}
      ${state.sinksOnTurn !== null && state.status === 'Active' && html`<span class="pill bad">Sinks at the end of turn ${state.sinksOnTurn}</span>`}
      ${state.isAnchored && html`<span class="pill">At anchor</span>`}
      ${state.isAground && html`<span class="pill bad">Aground</span>`}
      ${state.towLine && html`<span class="pill">${state.towLine.role === 'towed' ? 'Under tow' : 'Towing'}</span>`}
      ${state.wreckage.length > 0 && html`<span class="pill bad">Wreckage alongside</span>`}
      ${state.grappledTo.length > 0 && html`<span class="pill bad">Grappled</span>`}
      ${state.pendingDamage.length > 0 && html`<span class="pill flag">Damage to check</span>`}
    </div>
    ${state.status === 'Active' && stageLine}
  </div>`;
}

/** What the current stage asks of one ship: its order, its move for the phase, the side it swings to. */
function StageLine({ game, ship, table, isAutomatic, swingSide, onSwingSide }) {
  const { stage } = table;
  const order = table.orders[ship.id];
  const keepCardClosed = (event) => event.stopPropagation();
  if (stage.name === STAGES.orders) {
    return html`<div class="row" onClick=${keepCardClosed}>
      <span class="pill ${order ? 'ok' : 'flag'}">${order ? 'Order entered' : isAutomatic ? 'No choice of speed' : 'No order yet'}</span>
      <span class="grow"></span>
      <a class="button" href="#game/${game.id}/order/${ship.id}">${order ? 'Change the order' : 'Enter the order'}</a>
    </div>`;
  }
  if (!order) return null;
  if (stage.name === STAGES.phase) {
    return html`<p><b>Phase ${stage.phase}:</b> ${phaseLine(order, stage.phase)}.</p>`;
  }
  if (stage.name !== STAGES.record) return null;
  return html`<div class="row" onClick=${keepCardClosed}>
    <span class="grow">Moved ${totalMove(order.phaseMoves)} mm.${order.liesAHull ? ' Lying a-hull: she swings 1 point towards beam-on.' : ''}</span>
    ${swingsToEitherSide(ship, table) && html`<${Field} label="Swings to (any die: odd port, even starboard)">
      <${Segmented} value=${swingSide} options=${SIDES_TO_SWING} onChange=${onSwingSide} /><//>`}
  </div>`;
}
