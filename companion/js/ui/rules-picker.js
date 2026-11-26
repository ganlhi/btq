import { html } from '../../vendor/preact-htm.js';
import { CHOICES, PRESETS, TOGGLE_GROUPS, unavailableReason } from '../../../shared/options.js';
import { ALWAYS_ON, chosenOption, withChoice, withPreset, withToggle } from '../rules/rule-selection.js';
import { Segmented } from './components.js';

// Chapters and variants of later build slices: the app records the choice and leaves the rule to the players.
const NOT_COMPUTED = ['U', 'P.9', 'P.5', 'A.2', 'J', 'Q', 'N', 'L.3', 'P.6', 'M', 'P.4.1', 'Z.9', 'P.7'];
const notComputed = (id) => NOT_COMPUTED.includes(id) && html`<span class="pill">Not in the app yet: apply by hand</span>`;

/**
 * The rule catalogue as toggles and choices. `baseline`, when given, is the selection to compare with:
 * rows that differ from it are marked.
 */
export function RulesPicker({ selection, baseline, onChange }) {
  const selected = new Set(selection);
  const differs = (id) => baseline && baseline.includes(id) !== selection.includes(id);

  const toggleRow = (option) => {
    if (option.id === ALWAYS_ON) {
      return html`<div class="rule"><span class="pill ok">Always on</span>
        <span class="grow"><b>${option.id}</b> ${option.name}</span><span class="muted">built into the app</span></div>`;
    }
    const reason = unavailableReason(option, selected);
    return html`<label class="rule ${reason ? 'unavailable' : ''}">
      <input type="checkbox" checked=${selected.has(option.id)}
        onChange=${(event) => onChange(withToggle(selection, option.id, event.target.checked))} />
      <span class="grow"><b>${option.id}</b> ${option.name}</span>
      ${reason && html`<span class="muted">${reason}</span>`}
      ${!reason && option.hint && html`<span class="muted">${option.hint}</span>`}
      ${notComputed(option.id)}
      ${differs(option.id) && html`<span class="pill flag">Changed for this game</span>`}
    </label>`;
  };

  const choiceRow = (choice) => {
    const chosen = chosenOption(selection, choice);
    const isChanged = baseline && chosenOption(baseline, choice) !== chosen;
    return html`<div class="rule">
      <span class="grow">${choice.title}</span>
      ${notComputed(chosen)}
      ${isChanged && html`<span class="pill flag">Changed for this game</span>`}
      <${Segmented} value=${chosen} options=${choice.options.map((option) => [option.id, option.name])}
        onChange=${(id) => onChange(withChoice(selection, choice, id))} />
    </div>`;
  };

  return html`<div class="rules-picker">
    <div class="row wrap">
      <span class="muted">Presets set the toggles only:</span>
      ${PRESETS.map((preset) => html`
        <button type="button" onClick=${() => onChange(withPreset(selection, preset))}>${preset.name}</button>`)}
    </div>
    <section class="card"><h3>Game</h3>${CHOICES.map(choiceRow)}</section>
    ${TOGGLE_GROUPS.map((group) => html`
      <section class="card"><h3>${group.title}</h3>${group.options.map(toggleRow)}</section>`)}
  </div>`;
}
