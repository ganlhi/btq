import { CHOICES, PRESETS, SELECTABLE_OPTIONS, TOGGLE_GROUPS, appliedRules, effectiveRules, unavailableReason } from '../../shared/options.js';
import { NATIONS } from '../../shared/nations.js';
import { buildDocument } from './pdf.js';
import { buildSheet } from './sheet/index.js';

const FILE_NAME = 'btq-quick-reference.pdf';
const DEFAULT_NATIONS = ['gb', 'fr'];
const PREVIEW_DELAY_MS = 300;

const form = document.querySelector('#options');
const preview = document.querySelector('#preview');
const status = document.querySelector('#status');
const downloadButton = document.querySelector('#download');

let previewUrl = null;
let previewTimer = null;
let latestRender = 0;

renderForm();
form.addEventListener('change', refresh);
downloadButton.addEventListener('click', () => createPdf().download(FILE_NAME));
refresh();

function renderForm() {
  form.append(
    fieldset('Presets', 'Sets the rule checkboxes only.', PRESETS.map(presetButton)),
    ...CHOICES.map((choice, i) => fieldset(choice.title, null, choice.options.map((option) =>
      optionInput({ type: 'radio', name: `choice-${i}`, option, checked: option.id === null })))),
    ...TOGGLE_GROUPS.map((group) => fieldset(group.title, group.hint, group.options.map((option) =>
      optionInput({ type: 'checkbox', name: 'rule', option, checked: false })))),
    fieldset('Nations in play', null, NATIONS.map((nation) =>
      optionInput({ type: 'checkbox', name: 'nation', option: nation, checked: DEFAULT_NATIONS.includes(nation.id) }))),
  );
}

function fieldset(title, hint, children) {
  const element = document.createElement('fieldset');
  element.append(textElement('legend', title));
  if (hint) element.append(textElement('p', hint, 'hint'));
  element.append(...children);
  return element;
}

function optionInput({ type, name, option, checked }) {
  const label = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type, name, value: option.id ?? '', checked });
  const text = textElement('span', option.name);
  label.append(input, text);
  if (name !== 'nation' && option.id) text.prepend(textElement('b', option.id, 'rule-id'));
  text.append(textElement('small', option.hint ?? ''));
  return label;
}

function presetButton(preset) {
  const button = textElement('button', preset.name);
  button.type = 'button';
  button.addEventListener('click', () => {
    for (const option of presetOptions()) ruleInput(option.id).checked = preset.ids.includes(option.id);
    refresh();
  });
  return button;
}

function presetOptions() {
  return TOGGLE_GROUPS.filter((group) => !group.situational).flatMap((group) => group.options);
}

function ruleInput(id) {
  return form.querySelector(`input:not([name="nation"])[value="${id}"]`);
}

function textElement(tag, text, className = '') {
  return Object.assign(document.createElement(tag), { textContent: text, className });
}

function selectedRules() {
  const inputs = form.querySelectorAll('input:checked:not([name="nation"])');
  return new Set([...inputs].map((input) => input.value).filter(Boolean));
}

function selectedNations() {
  return NATIONS.filter((nation) => form.querySelector(`input[name="nation"][value="${nation.id}"]`).checked);
}

function createPdf() {
  const rules = effectiveRules(selectedRules());
  return pdfMake.createPdf(buildDocument(buildSheet(rules, selectedNations()), appliedRules(rules)));
}

function refresh() {
  updateAvailability();
  clearTimeout(previewTimer);
  const hasNation = selectedNations().length > 0;
  downloadButton.disabled = !hasNation;
  status.textContent = hasNation ? 'Updating preview…' : 'Pick at least one nation.';
  latestRender += 1;
  if (hasNation) previewTimer = setTimeout(showPreview, PREVIEW_DELAY_MS, latestRender);
}

function updateAvailability() {
  const selected = selectedRules();
  for (const option of SELECTABLE_OPTIONS) {
    const reason = unavailableReason(option, selected);
    const input = ruleInput(option.id);
    input.disabled = reason !== null;
    input.parentElement.querySelector('small').textContent = reason ?? option.hint ?? '';
  }
}

async function showPreview(render) {
  try {
    const blob = await createPdf().getBlob();
    if (render !== latestRender) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    preview.src = `${previewUrl}#toolbar=0&navpanes=0&view=FitH`;
    status.textContent = '';
  } catch (error) {
    status.textContent = `Could not build the PDF: ${error.message}`;
  }
}
