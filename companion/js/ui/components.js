import { html, useEffect, useRef, useState } from '../../vendor/preact-htm.js';

const LIBRARY_LINKS = [['games', 'Games'], ['fleet', 'Fleet'], ['defaults', 'Defaults'], ['rules', 'Rules']];

/** Frame of the screens outside a game: top bar with the navigation, content. */
export function LibraryFrame({ current, children }) {
  return html`
    <header class="bar"><b>Beat to Quarters</b>
      <nav class="tabs">
        ${LIBRARY_LINKS.map(([route, label]) => html`
          <a href="#${route}" class=${route === current ? 'on' : ''}>${label}</a>`)}
      </nav>
    </header>
    <div class="body">${children}</div>`;
}

export function Field({ label, children }) {
  return html`<label class="field"><span class="label">${label}</span>${children}</label>`;
}

export function NumberInput({ value, onChange, width = 5, ...rest }) {
  return html`<input type="number" inputmode="numeric" min="0" style="width:${width}em" ...${rest}
    value=${value === 0 ? '' : value} placeholder="0"
    onInput=${(event) => onChange(Math.max(0, Number(event.target.value) || 0))} />`;
}

const rollDie = (sides) => 1 + Math.floor(Math.random() * sides);

/** A die result: typed in from real dice, or rolled by the app. `value` is null until there is one. */
export function RollInput({ die = 100, value, onChange, ...rest }) {
  return html`<span class="roll">
    <${NumberInput} value=${value ?? 0} width=${3.5} max=${die} ...${rest}
      onChange=${(typed) => onChange(typed === 0 ? null : Math.min(die, typed))} />
    <button type="button" onClick=${() => onChange(rollDie(die))}>Roll d${die}</button>
  </span>`;
}

/** The formulas behind a result, one line each with its rule ID. */
export function Working({ lines }) {
  return html`<div class="working">${lines.map((line) => html`
    <p>${line.text} <span class="rule-id">${line.rule}</span></p>`)}</div>`;
}

/**
 * A dropdown drawn by the app, so that the list opens under the control and looks like the other controls.
 * An option is a value, [value, label] or [value, label, whyUnavailable]: the last cannot be chosen.
 */
export function Select({ value, options, onChange, ...rest }) {
  // CSS position of the open list, or null while it is closed.
  const [listPosition, setListPosition] = useState(null);
  const container = useRef(null);
  const isOpen = listPosition !== null;
  const entries = options.map((option) => (Array.isArray(option) ? option : [option, option]));
  const isSelected = (optionValue) => String(optionValue) === String(value);
  const selectedEntry = entries.find(([optionValue]) => isSelected(optionValue));
  const close = () => setListPosition(null);
  const choose = (optionValue) => {
    close();
    onChange(optionValue);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const list = container.current.querySelector('.select-list');
    const selected = list.querySelector('[aria-selected="true"]');
    if (selected) list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;

    const closeIfOutside = (event) => { if (!container.current.contains(event.target)) close(); };
    const closeOnEscape = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('pointerdown', closeIfOutside);
    // The list does not follow its control, so it closes when anything else scrolls.
    document.addEventListener('scroll', closeIfOutside, true);
    document.addEventListener('keydown', closeOnEscape);
    addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeIfOutside);
      document.removeEventListener('scroll', closeIfOutside, true);
      document.removeEventListener('keydown', closeOnEscape);
      removeEventListener('resize', close);
    };
  }, [isOpen]);

  return html`<span class="select" ref=${container}>
    <button type="button" aria-haspopup="listbox" aria-expanded=${isOpen} ...${rest}
        onClick=${() => setListPosition(isOpen ? null : positionUnder(container.current))}>
      <span class="grow">${selectedEntry?.[1]}</span>
      <span aria-hidden="true">▾</span>
    </button>
    ${isOpen && html`<span class="select-list" role="listbox" style=${listPosition}>
      ${entries.map(([optionValue, label, whyUnavailable]) => html`
        <button type="button" role="option" aria-selected=${isSelected(optionValue)} disabled=${Boolean(whyUnavailable)}
          onClick=${() => choose(optionValue)}>${label}${whyUnavailable && html`<span class="muted">: ${whyUnavailable}</span>`}</button>`)}
    </span>`}
  </span>`;
}

const LIST_GAP = 4;
const SCREEN_MARGIN = 8;
const LIST_MAX_HEIGHT = 320;
const LIST_MIN_HEIGHT = 160;

/** Under the control; above it only when there is too little room underneath. */
function positionUnder(control) {
  const box = control.getBoundingClientRect();
  const roomBelow = innerHeight - box.bottom - LIST_GAP - SCREEN_MARGIN;
  const roomAbove = box.top - LIST_GAP - SCREEN_MARGIN;
  const vertical = roomBelow >= LIST_MIN_HEIGHT || roomBelow >= roomAbove
    ? `top:${box.bottom + LIST_GAP}px;max-height:${Math.min(LIST_MAX_HEIGHT, roomBelow)}px`
    : `bottom:${innerHeight - box.top + LIST_GAP}px;max-height:${Math.min(LIST_MAX_HEIGHT, roomAbove)}px`;
  return `${vertical};left:${box.left}px;min-width:${box.width}px;max-width:${innerWidth - box.left - SCREEN_MARGIN}px`;
}

export function Segmented({ value, options, onChange }) {
  return html`<span class="seg">
    ${options.map(([optionValue, label]) => html`
      <button type="button" class=${optionValue === value ? 'on' : ''} onClick=${() => onChange(optionValue)}>${label}</button>`)}
  </span>`;
}

export function Stepper({ value, max = Infinity, onChange }) {
  return html`<span class="stepper">
    <button type="button" disabled=${value <= 0} onClick=${() => onChange(value - 1)} aria-label="Less">−</button>
    <span class="num">${value}</span>
    <button type="button" disabled=${value >= max} onClick=${() => onChange(value + 1)} aria-label="More">+</button>
  </span>`;
}

/** A button that asks once more, in place, before acting. `tone` styles it, e.g. "danger" for a deletion. */
export function ConfirmButton({ label, question, onConfirm, tone = '' }) {
  const [isAsking, setAsking] = useState(false);
  const confirm = () => {
    setAsking(false);
    onConfirm();
  };
  if (!isAsking) return html`<button type="button" class=${tone} onClick=${() => setAsking(true)}>${label}</button>`;
  return html`<span class="confirm">
    <span>${question}</span>
    <button type="button" class=${tone || 'primary'} onClick=${confirm}>${label}</button>
    <button type="button" onClick=${() => setAsking(false)}>Cancel</button>
  </span>`;
}

/** A panel over the screen, closed by its button, the backdrop or Escape. */
export function Dialog({ title, onClose, children }) {
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);
  return html`<div class="backdrop" onClick=${onClose}>
    <section class="card dialog" role="dialog" aria-modal="true" aria-label=${title} onClick=${(event) => event.stopPropagation()}>
      <div class="row"><h3 class="grow">${title}</h3><button type="button" onClick=${onClose}>Close</button></div>
      ${children}
    </section>
  </div>`;
}

export function Pips({ total, left }) {
  return html`<span class="pips" aria-label="${left} of ${total} Surrender Points">
    ${Array.from({ length: total }, (_, i) => html`<i class=${i < total - left ? 'gone' : ''}></i>`)}
  </span>`;
}
