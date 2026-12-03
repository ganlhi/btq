import { html, useState } from '../../vendor/preact-htm.js';
import {
  MODES, auxiliaryMovement, auxiliaryOrderProblems, sailingProblem,
} from '../rules/auxiliary-movement.js';
import { PHASES_PER_TURN } from '../rules/clock.js';
import { CREW_ASSIGNMENT, assessCrewAllocation, assignableCrew, crewOnDuty } from '../rules/crew-assignment.js';
import { balancedCrewAllocation } from '../rules/crew-balance.js';
import { damageCasualties } from '../rules/crew-losses.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { STAGES, gameState, saveOrder } from '../rules/game.js';
import { endsInIrons, movementLimits, movementOrder, sailChangeTurns, tackProblems } from '../rules/movement.js';
import {
  MAX_TURNS_PER_GAME_TURN, headingAfter, orderProblems, pointsTurned, splitInPhases, turnPenalty,
} from '../rules/orders.js';
import { isHeldFast } from '../rules/shallow-water.js';
import {
  TURNING, TURNING_ARCS_RULE, arcOrderProblems, arcTurnCost, arcTurnsOf, helmPlanOf, turningOf,
} from '../rules/turning-arcs.js';
import { actionContext } from './action-screen.js';
import { BATTERY_LABELS, batteryOptions, shotOptions } from './batteries.js';
import { Field, NumberInput, Segmented, Select, Stepper, Working } from './components.js';
import { GameBar } from './game-bar.js';
import { arcsText, phaseLine } from './phase-line.js';

const IN_IRONS_SAIL_LOSS_RULE = 'D.2.4';
const SHOT_CHANGE_RULE = 'F.1.3';
const DIRECTIONS = [[-1, 'Port'], [1, 'Starboard']];
const UNDER_SAIL = [MODES.sail, 'Under sail'];
// Ways of moving that keep the ship's sails at work, so that sail changes and tacks can still be ordered.
const MODES_UNDER_SAIL = [MODES.sail, MODES.tow];
const phaseOptions = Array.from({ length: PHASES_PER_TURN }, (_, index) => [index + 1, `Phase ${index + 1}`]);

// How she turns this game turn under turning arcs (D.2.5), by what her turns are.
const TURNING_NOTES = {
  [TURNING.arcs]: ({ turningPoints, steering }) => `${turningPoints} turning points. Each turn is made at the start of its phase, round her arc: ${
    steering.arcs.towards} towards the wind, ${steering.arcs.away} away from it.`,
  [TURNING.tack]: ({ turningPoints }) => `Tacking: she turns on the spot, up to ${turningPoints} points this turn, by phase ${
    splitInPhases(turningPoints).join(', ')}.`,
  [TURNING.irons]: ({ steering }) => `In irons: she falls off on the spot, ${steering.pointsToBeating} points away from the wind, to her beating heading.`,
  [TURNING.fallOff]: () => 'No way on: she can only fall off under her sails, on the spot, up to 2 points away from the wind.',
  [TURNING.boxHaul]: () => 'Box-hauling: she turns on the spot, up to 2 points towards or away from the wind.',
  [TURNING.none]: () => 'No way on and no sail standing: she cannot turn.',
};

/** One ship's movement order for the turn: distance, five-phase split, turns, sail and tack. */
export function OrderScreen({ game, shipId, onChange, onOpenRules }) {
  const table = gameState(game);
  const ship = game.ships.find((entry) => entry.id === shipId);
  const state = table.ships[shipId];
  const rules = new Set(game.rules);
  const sailLimits = movementLimits(ship, state, table.wind, rules, table.turn);
  const saved = table.orders[shipId];
  // Other ways of moving than her own sails (oars, kedge, boats, tow), when rule N offers any.
  const ways = auxiliaryMovement(actionContext(game, shipId));
  const whyNotUnderSail = sailingProblem(state, rules);
  const modeOptions = [...(whyNotUnderSail ? [] : [UNDER_SAIL]), ...ways.map((entry) => [entry.id, entry.name])];
  const [mode, setMode] = useState(saved?.mode ?? modeOptions[0][0]);
  const way = ways.find((entry) => entry.id === mode);
  const isFast = isHeldFast(state);
  const limits = isFast
    ? { ...sailLimits, min: 0, max: 0, isDrifting: true }
    : way ? { ...way, isDrifting: way.id === MODES.towed } : sailLimits;
  const isUnderSail = MODES_UNDER_SAIL.includes(mode);
  // Oars, kedge, boats and tow keep the core turning rules.
  const turnsOnArcs = rules.has(TURNING_ARCS_RULE) && mode === MODES.sail;

  const [distance, setDistance] = useState(saved?.distance ?? 0);
  const [turns, setTurns] = useState(saved?.turns ?? []);
  const [changesSail, setChangesSail] = useState(saved?.changesSail ?? false);
  const [isTack, setTack] = useState(saved?.isTack ?? false);
  const [boxHaul, setBoxHaul] = useState(saved?.boxHaul ?? false);
  // Shot ordered for each battery, when it is not the one already loaded: { [side]: shot }.
  const [loads, setLoads] = useState(saved?.loads ?? {});
  const assignsCrew = rules.has(CREW_ASSIGNMENT);
  const casualties = damageCasualties(ship, state, rules);
  const crewInput = { ship, state, damageCasualties: casualties.casualties, time: { turn: table.turn, phase: 1 }, rules };
  // Men ordered to each station this turn (M): { [stationId]: men }. It starts from the men now at each
  // station, already thinned by the casualties since the last order.
  const [crew, setCrew] = useState(saved?.crew ?? (assignsCrew ? crewOnDuty(crewInput) : {}));
  const crewAssessment = assignsCrew ? assessCrewAllocation({ ...crewInput, allocation: crew }) : null;
  const crewWorking = [...(casualties.casualties > 0 ? casualties.working : []), ...assignableCrew(crewInput).working];

  const back = `#game/${game.id}`;
  if (table.stage.name !== STAGES.orders) {
    return html`<${GameBar} game=${game} title="${ship.name}: order" back=${back} onChange=${onChange} onOpenRules=${onOpenRules} />
      <div class="body"><main class="col grow"><p class="muted">Orders are locked for this turn.</p></main></div>`;
  }

  const isBoxHauling = turnsOnArcs && boxHaul;
  const orderedDistance = limits.isDrifting ? limits.max : isBoxHauling ? 0 : distance;
  const draft = {
    ...movementOrder(orderedDistance, turns), loads,
    ...(isUnderSail ? { changesSail, isTack } : {}),
    ...(isBoxHauling && { boxHaul }),
    ...(way && { mode }),
    ...(assignsCrew && { crew }),
  };
  const turning = turnsOnArcs ? turningOf(draft, limits.steering) : null;
  const arcTurns = turning === TURNING.arcs ? arcTurnsOf(turns, limits.steering, rules) : [];
  const pointsOfNewTurn = turning === TURNING.irons ? limits.steering.pointsToBeating : 1;
  const order = turnsOnArcs ? { ...draft, helmPlan: helmPlanOf(draft, limits.steering, rules) } : draft;
  const load = (side, shot) => {
    const { [side]: _, ...others } = loads;
    setLoads(shot === state.loadedShot[side] ? others : { ...others, [side]: shot });
  };
  const penalty = way?.turnPenaltyPerPointMm !== undefined ? pointsTurned(turns) * way.turnPenaltyPerPointMm
    : turnsOnArcs ? arcTurnCost(arcTurns, limits.max)
    : turnPenalty(turns, limits.max, rules);
  const moveProblems = way ? auxiliaryOrderProblems(order, way, rules)
    : turnsOnArcs ? arcOrderProblems(order, limits, rules)
    : orderProblems(order, limits, rules);
  const problems = [...moveProblems, ...(crewAssessment?.problems ?? [])];
  const goesInIrons = isUnderSail && endsInIrons(ship, state, order, table.wind);
  const inIronsNote = goesInIrons && html`<p class="note">These turns leave the ship head to wind: she will be in irons, must slow by
    as much as the rules allow and turn away from the wind next turn (D.2.4)${rules.has(IN_IRONS_SAIL_LOSS_RULE)
      ? ', and rolls d100: 1–30 loses a sail' : ''}. Tick "Tack" below if she is tacking.</p>`;
  const setTurn = (index, changes) => setTurns(turns.map((turn, i) => (i === index ? { ...turn, ...changes } : turn)));
  const save = () => {
    onChange(saveOrder(game, shipId, order));
    location.hash = back.slice(1);
  };

  return html`
    <${GameBar} game=${game} title="${ship.name}: order" back=${back} onChange=${onChange} onOpenRules=${onOpenRules} />
    <div class="body">
      <main class="col grow">
        ${(ways.length > 0 || whyNotUnderSail) && html`<section class="card"><h3>Way of moving</h3>
          <${Segmented} value=${mode} options=${modeOptions} onChange=${setMode} />
          ${whyNotUnderSail && html`<p class="muted">Not under sail: ${whyNotUnderSail}</p>`}
        </section>`}
        <section class="card"><h3>Distance</h3>
          ${limits.isDrifting
            ? html`<p>${isFast
              ? `The ship is ${state.isAground ? 'aground' : 'at anchor'}: she does not move.`
              : mode === MODES.towed
              ? 'The ship is under tow: she moves with her tug.'
              : `The ship drifts ${limits.max} mm downwind this turn; it has no choice of speed.`}</p>`
            : isBoxHauling ? html`<p>She box-hauls: she makes no move this turn.</p>`
            : html`<div class="row wrap">
                <${Field} label="This turn, mm"><${NumberInput} value=${distance} onChange=${setDistance} /><//>
                <button type="button" onClick=${() => setDistance(limits.min)}>Minimum ${limits.min}</button>
                <button type="button" onClick=${() => setDistance(Math.max(0, limits.max - penalty))}>Maximum ${Math.max(0, limits.max - penalty)}</button>
                ${penalty > 0 && html`<span class="muted">${limits.max} − ${penalty} for the turns</span>`}
              </div>`}
          <div class="row wrap"><span class="label">Phases</span>${order.phaseMoves.map((move, index) => html`
            <span class="pill">${index + 1}: ${turnsOnArcs ? phaseLine(order, index + 1) : `${move} mm`}</span>`)}</div>
        </section>

        ${turnsOnArcs
          ? html`<section class="card"><h3>Turns</h3>
              <p class="muted">${TURNING_NOTES[turning](limits)}${' '}
                Heading ${COMPASS_POINTS[state.heading]} → ${COMPASS_POINTS[headingAfter(state.heading, turns)]}.</p>
              ${turns.map((turn, index) => html`<div class="row wrap">
                <${Field} label="At the start of"><${Select} value=${turn.phase} options=${phaseOptions}
                  onChange=${(phase) => setTurn(index, { phase: Number(phase) })} /><//>
                <${Field} label="To"><${Segmented} value=${Math.sign(turn.points)} options=${DIRECTIONS}
                  onChange=${(direction) => setTurn(index, { points: direction * Math.abs(turn.points) })} /><//>
                <${Field} label="Points"><${Stepper} value=${Math.abs(turn.points)} max=${limits.turningPoints}
                  onChange=${(points) => setTurn(index, { points: Math.sign(turn.points) * Math.max(1, points) })} /><//>
                <span class="muted">${arcOf(arcTurns, turn)}</span>
                <button type="button" onClick=${() => setTurns(turns.filter((_, i) => i !== index))}
                  aria-label="Remove this turn">✕</button>
              </div>`)}
              ${turning !== TURNING.none && turns.length < PHASES_PER_TURN && html`<div>
                <button type="button" onClick=${() => setTurns([...turns, { phase: firstFreePhase(turns), points: pointsOfNewTurn }])}>Add a turn</button></div>`}
              ${inIronsNote}
            </section>`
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
              ${inIronsNote}
            </section>`}

        ${isUnderSail && html`<section class="card"><h3>Sail and tack</h3>
          <label class="rule"><input type="checkbox" checked=${changesSail}
            onChange=${(event) => setChangesSail(event.target.checked)} />
            <span>${state.isUnderFullSail ? 'Return to fighting sail' : 'Change to full sail'}: takes ${sailChangeTurns(ship, rules)} turns (D.5.1)</span></label>
          <label class="rule"><input type="checkbox" checked=${isTack} onChange=${(event) => setTack(event.target.checked)} />
            <span>Tack through the wind (D.3)</span></label>
          ${isTack && tackProblems(state, table.wind).map((problem) => html`<p class="note">${problem}</p>`)}
          ${turnsOnArcs && (boxHaul || !limits.steering.boxHaulProblem) && html`
            <label class="rule"><input type="checkbox" checked=${boxHaul} onChange=${(event) => setBoxHaul(event.target.checked)} />
              <span>Box-haul: turn up to 2 points on the spot and make no move; next turn at most twice her drifting speed (D.2.5)</span></label>`}
        </section>`}

        ${rules.has(SHOT_CHANGE_RULE) && batteryOptions(ship).length > 0 && html`<section class="card"><h3>Shot</h3>
          <p class="muted">A battery that changes shot does not fire this turn (F.1.3).</p>
          <div class="row wrap">${batteryOptions(ship).map(([side]) => html`
            <${Field} label=${BATTERY_LABELS[side]}><${Select} value=${loads[side] ?? state.loadedShot[side]} options=${shotOptions}
              onChange=${(shot) => load(side, shot)} /><//>
            ${loads[side] && html`<span class="pill flag">Changes shot: no fire</span>`}`)}</div>
        </section>`}

        ${crewAssessment && html`<section class="card">
          <div class="row"><h3 class="grow">Crew stations</h3>
            <span class="muted num">${crewAssessment.assigned} of ${crewAssessment.assignable} men, ${crewAssessment.idle} idle</span></div>
          <${Working} lines=${crewWorking} />
          <div class="row">
            <span class="grow muted">Men sent to a station do no duty there this turn (M.4).</span>
            <button type="button" onClick=${() => setCrew(balancedCrewAllocation(crewInput, crew))}>Balance the stations</button>
          </div>
          <p class="muted">Balancing keeps the men at the tasks, then shares the rest: first enough hands to make way,
            then as many batteries able to fire as possible, then the smallest total of speed and fire lost.</p>
          <table class="grid">
            <tr><th>Station</th><th>Men</th><th>Needed</th><th>On duty</th><th></th></tr>
            ${crewAssessment.stations.map((station) => html`<tr>
              <td>${station.label}</td>
              <td><${NumberInput} value=${station.men} width=${4.5} aria-label="Men at ${station.label}"
                onChange=${(men) => setCrew({ ...crew, [station.id]: men })} /></td>
              <td class="num">${station.required ?? '–'}</td>
              <td class="num">${station.onDuty}</td>
              <td class="muted">${station.cost}</td>
            </tr>`)}
          </table>
        </section>`}
      </main>
      <aside class="col side wide">
        <span class="label">Limits</span>
        <${Working} lines=${limits.working} />
        ${problems.map((problem) => html`<p class="note">${problem}</p>`)}
        <span class="grow"></span>
        <p class="muted">A saved order stays hidden on the table until every order is locked.</p>
        <div class="row"><a class="button" href=${back}>Cancel</a><span class="grow"></span>
          <button type="button" class="flag" disabled=${(crewAssessment?.problems.length ?? 0) > 0} onClick=${save}>Save the order</button></div>
      </aside>
    </div>`;
}

/** The arc a turn is ridden round with its distance, or that it is made on the spot. */
function arcOf(arcTurns, turn) {
  const arcTurn = arcTurns.find((entry) => entry.phase === turn.phase);
  return arcTurn ? `arc ${arcsText(arcTurn.runs)}: ${arcTurn.mm} mm` : 'on the spot';
}

const firstFreePhase = (turns) => phaseOptions.map(([phase]) => phase).find((phase) => turns.every((turn) => turn.phase !== phase));
