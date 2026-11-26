import { html, useState } from '../../vendor/preact-htm.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { damageCasualties } from '../rules/crew-losses.js';
import { STAGES, STATUSES, adjust, changeOrder, gameState } from '../rules/game.js';
import { movementLimits } from '../rules/movement.js';
import { afterSpillingWind, afterStopping, totalMove } from '../rules/orders.js';
import { sailNames } from '../rules/ship-classes.js';
import { SIDES, damageReadout, gunLabel, gunsBySide, shipStats } from '../rules/ship-stats.js';
import { actionContext, offeredActions } from './action-screen.js';
import { ConfirmButton, Field, NumberInput, Select, Stepper, Working } from './components.js';
import { GameBar } from './game-bar.js';

const SIDE_LABELS = { port: 'Port', starboard: 'Starboard', bow: 'Bow', stern: 'Stern' };
const SPILLING_WIND_RULE = 'D.6.8';
const compassOptions = COMPASS_POINTS.map((name, index) => [index, name]);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const percent = (value) => `${Math.round(value)}%`;
const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The fields of `changes` whose value is not the one already in `state`. */
const differingFrom = (state, changes) => Object.fromEntries(
  Object.entries(changes).filter(([field, value]) => !isSame(value, state[field])));

export function ShipScreen({ game, shipId, onChange, onOpenRules }) {
  const ship = game.ships.find((entry) => entry.id === shipId);
  const table = gameState(game);
  const state = table.ships[shipId];
  // The draft holds only the fields changed since the last record.
  const [draft, setDraft] = useState({});
  const [note, setNote] = useState('');
  const shown = { ...state, ...draft };
  const set = (changes) => setDraft(differingFrom(state, { ...draft, ...changes }));
  const hasChanges = Object.keys(draft).length > 0;
  const record = () => {
    onChange(adjust(game, shipId, draft, note.trim()));
    setDraft({});
    setNote('');
  };

  const stats = shipStats(ship);
  const readout = damageReadout(stats, shown);
  const mounted = gunsBySide(ship);
  const sails = sailNames(ship.sails);
  const setGunsLost = (side, index, lost) => set({
    gunsLost: { ...shown.gunsLost, [side]: shown.gunsLost[side].map((value, i) => (i === index ? lost : value)) },
  });
  const toggleSail = (index) => set({
    sailsLost: shown.sailsLost.includes(index) ? shown.sailsLost.filter((lost) => lost !== index) : [...shown.sailsLost, index],
  });
  const recordedGunsLost = sum(Object.values(shown.gunsLost).flat());

  return html`
    <${GameBar} game=${game} title=${ship.name} back="#game/${game.id}" onChange=${onChange} onOpenRules=${onOpenRules} />
    <div class="body">
      <main class="col grow">
        ${table.stage.name === STAGES.phase && table.orders[shipId] && html`
          <${MovementCard} game=${game} ship=${ship} state=${state} table=${table} onChange=${onChange} />`}
        <section class="card"><h3>Actions</h3>
          ${offeredActions(actionContext(game, shipId)).map(({ group, actions }) => html`
            <div class="row wrap"><span class="label fixed-wide">${group}</span>${actions.map((action) => html`
              <a class="button" href="#game/${game.id}/act/${shipId}/${action.id}">${action.title}</a>`)}</div>`)}
        </section>
        <p class="muted">${ship.className} · HVN ${stats.hvn} · GDN ${stats.gdn ?? '–'} · SVN ${stats.svn} · NGM ${stats.ngm} · crew ${ship.crew} · agility ${stats.agility}</p>
        <section class="card">
          <div class="row wrap">
            <${Field} label="Hull damage"><${NumberInput} value=${shown.hullDamage} onChange=${(hullDamage) => set({ hullDamage })} /><//>
            <${Field} label="Sail damage"><${NumberInput} value=${shown.sailDamage} onChange=${(sailDamage) => set({ sailDamage })} /><//>
            <${Field} label="Crew damage"><${NumberInput} value=${shown.crewDamage} onChange=${(crewDamage) => set({ crewDamage })} /><//>
            <${Field} label="Surrender Points"><${Stepper} value=${shown.surrenderPoints} onChange=${(surrenderPoints) => set({ surrenderPoints })} /><//>
            <${Field} label="Status"><${Select} value=${shown.status} options=${STATUSES} onChange=${(status) => set({ status })} /><//>
            <${Field} label="Heading"><${Select} value=${shown.heading} options=${compassOptions}
              onChange=${(heading) => set({ heading: Number(heading) })} /><//>
          </div>
          <div class="row"><span class="track grow"><i style="width:${Math.min(100, readout.hullPct)}%"></i></span>
            <span class="num">${shown.hullDamage} of ${stats.hvn} · ${percent(readout.hullPct)}</span></div>
          <${CrewLosses} ship=${ship} state=${shown} rules=${new Set(game.rules)} />
          <p class="muted">By the totals (G.1): ${readout.surrenderPointsLostToHull} SP lost to hull, ${readout.gunsLost} guns lost
            (${recordedGunsLost} recorded), ${readout.sailsLost} sails lost (${shown.sailsLost.length} recorded). Sinking at ${readout.sinkingAt} hull.</p>
        </section>
        <section class="card"><h3>Guns lost</h3>
          <table class="grid">
            <tr><th></th>${ship.guns.map((group) => html`<th>${gunLabel(group)}</th>`)}</tr>
            ${SIDES.filter((side) => sum(mounted[side]) > 0).map((side) => html`<tr>
              <td>${SIDE_LABELS[side]}</td>
              ${ship.guns.map((_, index) => html`<td>${mounted[side][index] > 0 && html`
                <${Stepper} value=${shown.gunsLost[side][index]} max=${mounted[side][index]}
                  onChange=${(lost) => setGunsLost(side, index, lost)} /> <span class="muted num">of ${mounted[side][index]}</span>`}</td>`)}
            </tr>`)}
          </table>
        </section>
      </main>
      <aside class="col side wide">
        <span class="label">Sails, tap one to mark it lost</span>
        <div class="sails">${sails.map((name, index) => html`
          <button type="button" class=${shown.sailsLost.includes(index) ? 'lost' : ''} aria-pressed=${shown.sailsLost.includes(index)}
            onClick=${() => toggleSail(index)}>${name}</button>`)}</div>
        <span class="label">Special damage</span>
        <label class="rule"><input type="checkbox" checked=${shown.rudderLost}
          onChange=${(event) => set({ rudderLost: event.target.checked })} /> Rudder shot away</label>
        <label class="rule"><input type="checkbox" checked=${shown.wheelLost}
          onChange=${(event) => set({ wheelLost: event.target.checked })} /> Wheel shot away</label>
        <span class="grow"></span>
        <${Field} label="Note for the log"><input type="text" value=${note} placeholder="Optional"
          onInput=${(event) => setNote(event.target.value)} /><//>
        <div class="row"><button type="button" disabled=${!hasChanges} onClick=${() => setDraft({})}>Discard</button>
          <span class="grow"></span>
          <button type="button" class="flag" disabled=${!hasChanges} onClick=${record}>Record in the log</button></div>
      </aside>
    </div>`;
}

/** Men lost to damage and in boarding, with the working: hull damage costs men even when no shot was aimed at the crew (G.1.2). */
function CrewLosses({ ship, state, rules }) {
  const { casualties, working } = damageCasualties(ship, state, rules);
  const lost = casualties + state.crewLost;
  if (lost === 0) return html`<p class="muted">Crew: ${ship.crew} men, no casualties.</p>`;
  return html`
    <p><b>Crew: ${ship.crew - lost} of ${ship.crew} men fit for duty.</b>${state.crewLost > 0 && ` ${state.crewLost} lost in boarding.`}</p>
    ${casualties > 0 && html`<${Working} lines=${working} />`}`;
}

/** The locked order as it plays out, with the only changes the rules allow during the phases. */
function MovementCard({ game, ship, state, table, onChange }) {
  const order = table.orders[ship.id];
  const { phase } = table.stage;
  const [spillTo, setSpillTo] = useState(0);
  const thisPhase = order.phaseMoves[phase - 1];
  const minimum = movementLimits(ship, state, table.wind, new Set(game.rules), table.turn).min;
  const spilled = afterSpillingWind(order.phaseMoves, phase, spillTo);
  const canSpill = spillTo < thisPhase && totalMove(spilled) >= minimum;
  const withMoves = (phaseMoves) => ({ ...order, phaseMoves });

  return html`<section class="card">
    <div class="row"><h3 class="grow">Movement this turn</h3>
      <span class="muted num">${totalMove(order.phaseMoves)} mm</span></div>
    <div class="row">${order.phaseMoves.map((move, index) => html`
      <span class="pill ${index === phase - 1 ? 'flag' : ''}">${index + 1}: ${move} mm${turnAfter(order, index + 1)}</span>`)}</div>
    <div class="row wrap">
      ${new Set(game.rules).has(SPILLING_WIND_RULE) && html`
        <${Field} label="Spill the wind: this phase, mm"><${NumberInput} value=${spillTo} onChange=${setSpillTo} /><//>
        <button type="button" disabled=${!canSpill}
          onClick=${() => onChange(changeOrder(game, ship.id, withMoves(spilled), `spills the wind, ${spillTo} mm from phase ${phase} (D.6.8)`))}>
          Spill the wind</button>
        <span class="muted">Shorter than ${thisPhase} mm; the turn's total stays at ${minimum} mm or more.</span>`}
      <${ConfirmButton} label="Ship stopped" question="No more movement this turn?"
        onConfirm=${() => onChange(changeOrder(game, ship.id, withMoves(afterStopping(order.phaseMoves, phase)), `stopped in phase ${phase}`))} />
    </div>
  </section>`;
}

function turnAfter(order, phase) {
  const turn = order.turns.find((entry) => entry.phase === phase);
  if (!turn) return '';
  return `, then ${Math.abs(turn.points)} ${turn.points < 0 ? 'port' : 'starboard'}`;
}
