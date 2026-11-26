import { html, useState } from '../../vendor/preact-htm.js';
import { PHASES_PER_TURN } from '../rules/clock.js';
import { gameState, record } from '../rules/game.js';
import { withHullDamageQueued } from '../rules/damage-queue.js';
import { BOARDING_ACTIONS } from './actions/boarding-actions.js';
import { ANCHORING_ACTIONS } from './actions/anchoring-actions.js';
import { AUXILIARY_ACTIONS } from './actions/auxiliary-actions.js';
import { COLLISION_ACTIONS } from './actions/collision-actions.js';
import { FIRE_ACTIONS } from './actions/fire-actions.js';
import { FIRESHIP_ACTIONS } from './actions/fireship-actions.js';
import { GAME_ACTIONS } from './actions/game-actions.js';
import { GUNNERY_ACTIONS } from './actions/gunnery-actions.js';
import { MOVEMENT_ACTIONS } from './actions/movement-actions.js';
import { ORDNANCE_ACTIONS } from './actions/ordnance-actions.js';
import { Field, NumberInput, Segmented, Select } from './components.js';
import { GameBar } from './game-bar.js';
import { RollSheet } from './roll-sheet.js';

/**
 * Every action a ship can take. An action is
 *   { id, group, title, rule, isOffered(context), note?(context), fields, blockedReason?(context, form),
 *     problemBeforeMeasuring?(context, form), notices?(context, form), prepare(context, form) }
 * where `context` is { game, table, ship, state, rules, time }, `fields` describes what is read off
 * the table ({ name, kind, label, … }), `form` holds their values, blockedReason() says why the rules
 * forbid the action (or null), problemBeforeMeasuring() does the same before the form is complete, notices() lists what the player should know before rolling, and prepare() returns { rollsNeeded(rolls), resolve(rolls) } from a
 * rules module. A field of kind "otherShip" may list its candidates with among(context); a "select"
 * field gives its options(context); a "readout" shows text(context, form) and takes no input; any
 * field may be left out with isShown(context), and a number marked isRequired must be above zero.
 */
export const ACTIONS = [
  ...GUNNERY_ACTIONS, ...BOARDING_ACTIONS, ...FIRE_ACTIONS, ...COLLISION_ACTIONS, ...MOVEMENT_ACTIONS,
  ...AUXILIARY_ACTIONS, ...ANCHORING_ACTIONS, ...ORDNANCE_ACTIONS, ...FIRESHIP_ACTIONS, ...GAME_ACTIONS,
];

export function actionContext(game, shipId) {
  const table = gameState(game);
  return {
    game,
    table,
    ship: game.ships.find((entry) => entry.id === shipId),
    state: table.ships[shipId],
    rules: new Set(game.rules),
    // Outside the phases, timers count from the last phase of the turn.
    time: { turn: table.turn, phase: table.stage.phase ?? PHASES_PER_TURN },
  };
}

/** The actions offered to a ship now, grouped: [{ group, actions }]. */
export function offeredActions(context) {
  const offered = ACTIONS.filter((action) => action.isOffered(context));
  return [...new Set(offered.map((action) => action.group))].map((group) => (
    { group, actions: offered.filter((action) => action.group === group) }));
}

/** One action: what is read off the table, the dice, the result with its working. */
export function ActionScreen({ game, shipId, actionId, onChange, onOpenRules }) {
  const context = actionContext(game, shipId);
  const action = ACTIONS.find((entry) => entry.id === actionId);
  const [form, setForm] = useState(() => initialForm(action, context));
  const back = `#game/${game.id}/ship/${shipId}`;
  const fields = action.fields.filter((field) => field.isShown?.(context) ?? true);
  const isComplete = fields.every((field) => !(field.kind === 'otherShip' || field.isRequired) || form[field.name]);
  const blockedReason = action.problemBeforeMeasuring?.(context, form)
    ?? (isComplete ? action.blockedReason?.(context, form) ?? null : null);
  const prepared = isComplete && !blockedReason ? action.prepare(context, form) : null;
  const save = (result) => {
    onChange(record(game, {
      type: action.id, shipId, summary: result.summary, working: result.working,
      ships: action.id === DAMAGE_CHECK ? result.changes : withHullDamageQueued(result.changes, context.table.ships),
    }));
    location.hash = back.slice(1);
  };

  return html`
    <${GameBar} game=${game} title="${context.ship.name}: ${action.title}" back=${back} backLabel="Battle Log"
      onChange=${onChange} onOpenRules=${onOpenRules} />
    <div class="body"><main class="col grow">
      <p class="muted"><span class="rule-id">${action.rule}</span> ${action.note?.(context)}</p>
      ${fields.length > 0 && html`<section class="card"><h3>From the table</h3>
        <div class="row wrap">${fields.map((field) => html`
          <${FormField} field=${field} value=${form[field.name]} form=${form} context=${context}
            onChange=${(value) => setForm({ ...form, [field.name]: value })} />`)}</div>
      </section>`}
      ${blockedReason && html`<p class="note">Not allowed: ${blockedReason.replace(/\.$/, '')}.</p>`}
      ${!isComplete && !blockedReason && html`<p class="muted">Fill in the fields above.</p>`}
      ${prepared && (action.notices?.(context, form) ?? []).map((notice) => html`<p class="note">${notice}</p>`)}
      ${prepared && html`
        <${RollSheet} key=${JSON.stringify(form)} rollsNeeded=${prepared.rollsNeeded} resolve=${prepared.resolve} onRecord=${save} />`}
    </main></div>`;
}

const DAMAGE_CHECK = 'damage-check';

function initialForm(action, context) {
  return Object.fromEntries(action.fields.map((field) => [field.name, initialValue(field, context)]));
}

function initialValue(field, context) {
  if (field.kind === 'fires') return [];
  if (field.kind === 'flag') return false;
  if (field.kind === 'select') {
    const initial = typeof field.initial === 'function' ? field.initial(context) : field.initial;
    return initial ?? field.options(context)[0]?.[0] ?? null;
  }
  if (field.kind === 'otherShip') {
    const candidates = candidateShips(field, context);
    return candidates.length === 1 ? candidates[0].id : null;
  }
  if (field.kind === 'choice') return field.initial ?? field.options[0][0];
  return field.initial ?? null;
}

/** The ships an "otherShip" field offers: its own list, or every other ship still afloat. */
function candidateShips(field, context) {
  const { game, ship, table } = context;
  return field.among?.(context)
    ?? game.ships.filter((other) => other.id !== ship.id && table.ships[other.id].status !== 'Sunk');
}

function FormField({ field, value, form, context, onChange }) {
  const { state } = context;
  if (field.kind === 'readout') {
    return html`<${Field} label=${field.label}><span class="readout">${field.text(context, form)}</span><//>`;
  }
  if (field.kind === 'number') {
    return html`<${Field} label=${field.label}><${NumberInput} value=${value ?? 0} onChange=${onChange} /><//>`;
  }
  if (field.kind === 'select') {
    return html`<${Field} label=${field.label}><${Select} value=${value} options=${field.options(context)} onChange=${onChange} /><//>`;
  }
  if (field.kind === 'flag') {
    return html`<label class="rule"><input type="checkbox" checked=${value} onChange=${(event) => onChange(event.target.checked)} />
      ${field.label}</label>`;
  }
  if (field.kind === 'choice') {
    return html`<${Field} label=${field.label}><${Segmented} value=${value} options=${field.options} onChange=${onChange} /><//>`;
  }
  if (field.kind === 'otherShip') {
    const options = candidateShips(field, context).map((other) => [other.id, other.name]);
    return html`<${Field} label=${field.label}>
      <${Select} value=${value} options=${[[null, 'Choose a ship'], ...options]} onChange=${onChange} /><//>`;
  }
  const toggle = (fireId) => onChange(value.includes(fireId) ? value.filter((id) => id !== fireId) : [...value, fireId]);
  return html`<${Field} label=${field.label}><span class="row">${state.fires.map((fire) => html`
    <label class="rule"><input type="checkbox" checked=${value.includes(fire.id)} onChange=${() => toggle(fire.id)} />
      Fire ${fire.id}, age ${fire.age}</label>`)}</span><//>`;
}
