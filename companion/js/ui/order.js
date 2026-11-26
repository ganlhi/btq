import { html, useState } from '../../vendor/preact-htm.js';
import { PHASES_PER_TURN } from '../rules/clock.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { STAGES, gameState, saveOrder } from '../rules/game.js';
import { endsInIrons, movementLimits, movementOrder, sailChangeTurns, tackProblems } from '../rules/movement.js';
import { MAX_TURNS_PER_GAME_TURN, headingAfter, orderProblems, splitInPhases, turnPenalty } from '../rules/orders.js';
import { BATTERY_LABELS, batteryOptions, shotOptions } from './batteries.js';
import { Field, NumberInput, Segmented, Select, Stepper, Working } from './components.js';
import { GameBar } from './game-bar.js';

const TURNING_ARCS_RULE = 'D.2.5';
const IN_IRONS_SAIL_LOSS_RULE = 'D.2.4';
const SHOT_CHANGE_RULE = 'F.1.3';
const DIRECTIONS = [[-1, 'Port'], [1, 'Starboard']];
const phaseOptions = Array.from({ length: PHASES_PER_TURN }, (_, index) => [index + 1, `Phase ${index + 1}`]);

/** One ship's movement order for the turn: distance, five-phase split, turns, sail and tack. */
export function OrderScreen({ game, shipId, onChange, onOpenRules }) {
  const table = gameState(game);
  const ship = game.ships.find((entry) => entry.id === shipId);
  const state = table.ships[shipId];
  const rules = new Set(game.rules);
  const usesArcs = rules.has(TURNING_ARCS_RULE);
  const limits = movementLimits(ship, state, table.wind);
  const saved = table.orders[shipId];

  const [distance, setDistance] = useState(saved?.distance ?? 0);
  const [turns, setTurns] = useState(saved?.turns ?? []);
  const [changesSail, setChangesSail] = useState(saved?.changesSail ?? false);
  const [isTack, setTack] = useState(saved?.isTack ?? false);
  // Shot ordered for each battery, when it is not the one already loaded: { [side]: shot }.
  const [loads, setLoads] = useState(saved?.loads ?? {});

  const back = `#game/${game.id}`;
  if (table.stage.name !== STAGES.orders) {
    return html`<${GameBar} game=${game} title="${ship.name}: order" back=${back} onChange=${onChange} onOpenRules=${onOpenRules} />
      <div class="body"><main class="col grow"><p class="muted">Orders are locked for this turn.</p></main></div>`;
  }

  const orderedDistance = limits.isDrifting ? limits.max : distance;
  const order = { ...movementOrder(orderedDistance, turns), changesSail, isTack, loads };
  const load = (side, shot) => {
    const { [side]: _, ...others } = loads;
    setLoads(shot === state.loadedShot[side] ? others : { ...others, [side]: shot });
  };
  const penalty = turnPenalty(turns, limits.max, rules);
  const problems = orderProblems(order, limits, rules);
  const goesInIrons = !usesArcs && endsInIrons(ship, state, order, table.wind);
  const setTurn = (index, changes) => setTurns(turns.map((turn, i) => (i === index ? { ...turn, ...changes } : turn)));
  const save = () => {
    onChange(saveOrder(game, shipId, order));
    location.hash = back.slice(1);
  };

  return html`
    <${GameBar} game=${game} title="${ship.name}: order" back=${back} onChange=${onChange} onOpenRules=${onOpenRules} />
    <div class="body">
      <main class="col grow">
        <section class="card"><h3>Distance</h3>
          ${limits.isDrifting
            ? html`<p>The ship drifts ${limits.max} mm downwind this turn; it has no choice of speed.</p>`
            : html`<div class="row wrap">
                <${Field} label="This turn, mm"><${NumberInput} value=${distance} onChange=${setDistance} /><//>
                <button type="button" onClick=${() => setDistance(limits.min)}>Minimum ${limits.min}</button>
                <button type="button" onClick=${() => setDistance(Math.max(0, limits.max - penalty))}>Maximum ${Math.max(0, limits.max - penalty)}</button>
                ${penalty > 0 && html`<span class="muted">${limits.max} − ${penalty} for the turns</span>`}
              </div>`}
          <div class="row"><span class="label">Phases</span>${splitInPhases(orderedDistance).map((move, index) => html`
            <span class="pill">${index + 1}: ${move} mm</span>`)}</div>
        </section>

        ${usesArcs
          ? html`<p class="note">Turning arcs (D.2.5): turns are not ordered here. Turn on the table with the arc table and
              set the new heading at the end of the turn.</p>`
          : html`<section class="card"><h3>Turns</h3>
              <p class="muted">${limits.turningPoints} turning points, at most ${MAX_TURNS_PER_GAME_TURN} turns, each at the end of a phase.
                Heading ${COMPASS_POINTS[state.heading]} → ${COMPASS_POINTS[headingAfter(state.heading, turns)]}.</p>
              ${turns.map((turn, index) => html`<div class="row wrap">
                <${Field} label="After"><${Select} value=${turn.phase} options=${phaseOptions}
                  onChange=${(phase) => setTurn(index, { phase: Number(phase) })} /><//>
                <${Field} label="To"><${Segmented} value=${Math.sign(turn.points)} options=${DIRECTIONS}
                  onChange=${(direction) => setTurn(index, { points: direction * Math.abs(turn.points) })} /><//>
                <${Field} label="Points"><${Stepper} value=${Math.abs(turn.points)} max=${limits.turningPoints}
                  onChange=${(points) => setTurn(index, { points: Math.sign(turn.points) * Math.max(1, points) })} /><//>
                <button type="button" onClick=${() => setTurns(turns.filter((_, i) => i !== index))}
                  aria-label="Remove this turn">✕</button>
              </div>`)}
              ${turns.length < MAX_TURNS_PER_GAME_TURN && html`<div>
                <button type="button" onClick=${() => setTurns([...turns, { phase: 1, points: 1 }])}>Add a turn</button></div>`}
              ${goesInIrons && html`<p class="note">These turns leave the ship head to wind: she will be in irons, must slow by
                as much as the rules allow and turn away from the wind next turn (D.2.4)${rules.has(IN_IRONS_SAIL_LOSS_RULE)
                  ? ', and rolls d100: 1–30 loses a sail' : ''}. Tick "Tack" below if she is tacking.</p>`}
            </section>`}

        <section class="card"><h3>Sail and tack</h3>
          <label class="rule"><input type="checkbox" checked=${changesSail}
            onChange=${(event) => setChangesSail(event.target.checked)} />
            <span>${state.isUnderFullSail ? 'Return to fighting sail' : 'Change to full sail'}: takes ${sailChangeTurns(ship)} turns (D.5.1)</span></label>
          <label class="rule"><input type="checkbox" checked=${isTack} onChange=${(event) => setTack(event.target.checked)} />
            <span>Tack through the wind (D.3)</span></label>
          ${isTack && tackProblems(state, table.wind).map((problem) => html`<p class="note">${problem}</p>`)}
        </section>

        ${rules.has(SHOT_CHANGE_RULE) && batteryOptions(ship).length > 0 && html`<section class="card"><h3>Shot</h3>
          <p class="muted">A battery that changes shot does not fire this turn (F.1.3).</p>
          <div class="row wrap">${batteryOptions(ship).map(([side]) => html`
            <${Field} label=${BATTERY_LABELS[side]}><${Select} value=${loads[side] ?? state.loadedShot[side]} options=${shotOptions}
              onChange=${(shot) => load(side, shot)} /><//>
            ${loads[side] && html`<span class="pill flag">Changes shot: no fire</span>`}`)}</div>
        </section>`}
      </main>
      <aside class="col side wide">
        <span class="label">Limits</span>
        <${Working} lines=${limits.working} />
        ${problems.map((problem) => html`<p class="note">${problem}</p>`)}
        <span class="grow"></span>
        <p class="muted">A saved order stays hidden on the table until every order is locked.</p>
        <div class="row"><a class="button" href=${back}>Cancel</a><span class="grow"></span>
          <button type="button" class="flag" onClick=${save}>Save the order</button></div>
      </aside>
    </div>`;
}
