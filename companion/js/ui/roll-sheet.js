import { html, useState } from '../../vendor/preact-htm.js';
import { RollInput, Working } from './components.js';

const rollDie = (sides) => 1 + Math.floor(Math.random() * sides);
// A resolver that keeps asking for dice after this many passes is not going to stop.
const MAX_ROLL_PASSES = 50;

/**
 * The dice of one action, then its result. `rollsNeeded(rolls)` lists the dice still missing given
 * those entered ({ key, label, die, byOpponent }); `resolve(rolls)` gives { summary, working } once
 * none is missing. Changing a die discards the ones asked after it, which may have depended on it.
 */
export function RollSheet({ rollsNeeded, resolve, onRecord, recordLabel = 'Record in the log' }) {
  // Dice entered so far, in the order they were asked: [{ key, label, die, byOpponent, value }].
  const [entered, setEntered] = useState([]);
  const rolls = Object.fromEntries(entered.map((roll) => [roll.key, roll.value]));
  const missing = rollsNeeded(rolls);
  const result = missing.length === 0 ? resolve(rolls) : null;

  const enter = (descriptor, value) => {
    const position = entered.findIndex((roll) => roll.key === descriptor.key);
    const kept = position === -1 ? entered : entered.slice(0, position);
    setEntered(value === null ? kept : [...kept, { ...descriptor, value }]);
  };
  const rollEverythingLeft = () => {
    let all = entered;
    for (let pass = 0; pass < MAX_ROLL_PASSES; pass += 1) {
      const stillMissing = rollsNeeded(Object.fromEntries(all.map((roll) => [roll.key, roll.value])));
      if (stillMissing.length === 0) break;
      all = [...all, ...stillMissing.map((descriptor) => ({ ...descriptor, value: rollDie(descriptor.die) }))];
    }
    setEntered(all);
  };

  const row = (descriptor, value) => html`<div class="rule" key=${descriptor.key}>
    <span class="grow">${descriptor.label}${descriptor.byOpponent && html` <span class="pill">opponent rolls</span>`}</span>
    <${RollInput} die=${descriptor.die} value=${value} onChange=${(typed) => enter(descriptor, typed)}
      aria-label=${descriptor.label} />
  </div>`;

  return html`
    ${(entered.length > 0 || missing.length > 0) && html`<section class="card">
      <div class="row"><h3 class="grow">Dice</h3>
        ${missing.length > 0 && html`<button type="button" onClick=${rollEverythingLeft}>Roll everything left</button>`}</div>
      ${entered.map((roll) => row(roll, roll.value))}
      ${missing.map((descriptor) => row(descriptor, null))}
    </section>`}
    ${result && html`<section class="card">
      <h3>Result</h3>
      <p>${result.summary}</p>
      <${Working} lines=${result.working} />
      <div class="row"><span class="grow"></span>
        <button type="button" class="flag" onClick=${() => onRecord(result)}>${recordLabel}</button></div>
    </section>`}`;
}
