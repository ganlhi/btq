import { html, useState } from '../../vendor/preact-htm.js';
import { NATIONS } from '../../../shared/nations.js';
import { WINDS } from '../../../shared/tables.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { gameNameFromShips, sideNamesFromNations } from '../rules/naming.js';
import { appliedRuleIds, sameSelection } from '../rules/rule-selection.js';
import { shipStats } from '../rules/ship-stats.js';
import { STARTING_SURRENDER_POINTS, preBattleDeductions } from '../rules/surrender.js';
import { startingDirection, startingStrength } from '../rules/wind.js';
import { BATTERY_LABELS, batteryOptions, shotOptions } from './batteries.js';
import { Field, NumberInput, Select } from './components.js';
import { RulesPicker } from './rules-picker.js';

const STEPS = ['Ships', 'Rules', 'Name, wind and start'];
const SIDE_INDEXES = [0, 1];
const WIND_STRENGTHS = ['Calm', ...WINDS];
const SIDE_TOTALS_RULE = 'Z.12';
const SHOT_CHANGE_RULE = 'F.1.3';
const compassOptions = COMPASS_POINTS.map((name, index) => [index, name]);

const rollD100 = () => 1 + Math.floor(Math.random() * 100);
const isReady = (ship) => ship.tonnage > 0 && ship.sails > 0;
const nationName = (ship) => NATIONS.find((nation) => nation.id === ship.nation).name;

export function SetupScreen({ fleet, defaultRules, onStart }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  // Side names typed by hand; a side left at null is named after the nations of its ships.
  const [typedSides, setTypedSides] = useState([null, null]);
  // Ship id → { side, heading, startingSurrenderPoints (only once edited by hand) }.
  const [entries, setEntries] = useState({});
  const [rules, setRules] = useState(defaultRules);
  const [wind, setWind] = useState({ strength: WINDS[2], from: 0 });

  const chosen = fleet.filter((ship) => entries[ship.id]);
  const onSide = (index) => chosen.filter((ship) => entries[ship.id].side === index);
  const setEntry = (id, changes) => setEntries({ ...entries, [id]: { ...entries[id], ...changes } });
  const remove = (id) => setEntries(Object.fromEntries(Object.entries(entries).filter(([key]) => key !== id)));

  const proposedSides = sideNamesFromNations(SIDE_INDEXES.map((index) => onSide(index).map(nationName)));
  const sides = typedSides.map((typed, index) => typed?.trim() || proposedSides[index]);
  const typeSide = (index, text) => setTypedSides(typedSides.map((typed, i) => (i === index ? text : typed)));

  const pvnLists = SIDE_INDEXES.map((index) => onSide(index).map((ship) => ({ id: ship.id, pvn: shipStats(ship).pvn })));
  const deductions = preBattleDeductions(pvnLists, appliedRuleIds(rules).includes(SIDE_TOTALS_RULE));
  const deductionOf = (id) => deductions.find((deduction) => deduction.id === id);
  const startingPoints = (id) => entries[id].startingSurrenderPoints
    ?? Math.max(0, STARTING_SURRENDER_POINTS - (deductionOf(id)?.lost ?? 0));

  const hasShipsOnEachSide = onSide(0).length > 0 && onSide(1).length > 0;
  const nameFromShips = () => setName(gameNameFromShips(SIDE_INDEXES.map((index) => onSide(index).map((ship) => ship.name))));

  const choosesShot = appliedRuleIds(rules).includes(SHOT_CHANGE_RULE);

  const blockers = [
    name.trim() === '' && 'Give the game a name.',
    !hasShipsOnEachSide && 'Put at least one ship on each side.',
  ].filter(Boolean);

  const start = () => onStart({
    id: crypto.randomUUID(),
    name: name.trim(),
    createdAt: new Date().toISOString(),
    rules: appliedRuleIds(rules),
    wind,
    sides,
    ships: chosen.map((ship) => ({
      ...ship,
      id: crypto.randomUUID(),
      side: entries[ship.id].side,
      heading: entries[ship.id].heading,
      startingSurrenderPoints: startingPoints(ship.id),
      loadedShot: entries[ship.id].loadedShot ?? {},
    })),
    events: [],
  });

  const stepBody = [
    () => html`<main class="col grow">
      <section class="card"><h3>Fleet</h3>
        ${fleet.length === 0 && html`<p class="muted">Your fleet is empty. Create ships in Fleet first.</p>`}
        ${fleet.filter((ship) => !entries[ship.id]).map((ship) => html`<div class="rule">
          <span class="grow"><b>${ship.name}</b> <span class="muted">· ${ship.className}</span></span>
          ${isReady(ship)
            ? SIDE_INDEXES.map((index) => html`
              <button type="button" onClick=${() => setEntry(ship.id, { side: index, heading: 0 })}>To side ${index + 1}</button>`)
            : html`<span class="muted">Needs tonnage and sails</span>`}
        </div>`)}
      </section>
    </main>
    <aside class="col side wide">
      ${sides.map((side, index) => html`
        <span class="label">Side ${index + 1} · ${side}</span>
        ${onSide(index).length === 0 && html`<p class="muted">No ship yet.</p>`}
        ${onSide(index).map((ship) => html`<div class="rule">
          <span class="grow"><b>${ship.name}</b> <span class="muted num">PVN ${shipStats(ship).pvn.toLocaleString('en')}</span></span>
          <button type="button" onClick=${() => remove(ship.id)}>Remove</button></div>`)}`)}
    </aside>`,

    () => html`<main class="col grow"><${RulesPicker} selection=${rules} baseline=${defaultRules} onChange=${setRules} /></main>
    <aside class="col side">
      <p class="muted">Copied from your defaults. Changes apply to this game only, and the rules are locked once the game starts.</p>
      <button type="button" disabled=${sameSelection(rules, defaultRules)} onClick=${() => setRules(defaultRules)}>Reset to my defaults</button>
    </aside>`,

    () => html`<main class="col grow">
      <div class="row wrap">
        <${Field} label="Name of the game"><input type="text" value=${name} placeholder="Action off Lissa"
          onInput=${(event) => setName(event.target.value)} /><//>
        <button type="button" disabled=${!hasShipsOnEachSide} onClick=${nameFromShips}>Name it from the ships</button>
        ${SIDE_INDEXES.map((index) => html`
          <${Field} label="Side ${index + 1}"><input type="text" value=${typedSides[index] ?? proposedSides[index]}
            onInput=${(event) => typeSide(index, event.target.value)} /><//>`)}
      </div>
      <div class="row wrap">
        <${Field} label="Wind strength"><${Select} value=${wind.strength} options=${WIND_STRENGTHS}
          onChange=${(strength) => setWind({ ...wind, strength })} /><//>
        <${Field} label="Wind from"><${Select} value=${wind.from} options=${compassOptions}
          onChange=${(from) => setWind({ ...wind, from: Number(from) })} /><//>
        <button type="button" onClick=${() => setWind({ strength: startingStrength(rollD100()), from: startingDirection(rollD100()) })}>
          Roll the wind (C.1, C.2.1)</button>
      </div>
      ${sides.map((side, index) => html`<section class="card">
        <div class="row"><h3 class="grow">${side}</h3>
          <span class="muted num">PVN ${pvnLists[index].reduce((sum, ship) => sum + ship.pvn, 0).toLocaleString('en')}</span></div>
        <table class="grid">
          <tr><th>Ship</th><th>PVN</th><th>Heading</th><th>Surrender Points</th><th></th>${choosesShot && html`<th>Loaded at the start</th>`}</tr>
          ${onSide(index).map((ship) => {
            const deduction = deductionOf(ship.id);
            return html`<tr>
              <td><b>${ship.name}</b></td>
              <td class="num">${shipStats(ship).pvn.toLocaleString('en')}</td>
              <td><${Select} value=${entries[ship.id].heading} options=${compassOptions}
                onChange=${(heading) => setEntry(ship.id, { heading: Number(heading) })} aria-label="Heading of ${ship.name}" /></td>
              <td><${NumberInput} value=${startingPoints(ship.id)} width=${4.5}
                onChange=${(points) => setEntry(ship.id, { startingSurrenderPoints: points })} aria-label="Surrender Points of ${ship.name}" /></td>
              <td class="muted">${deduction
                ? `${STARTING_SURRENDER_POINTS} − ${deduction.lost}: ratio ${deduction.ratio.toFixed(2)} (${deduction.rule})`
                : 'No deduction'}</td>
              ${choosesShot && html`<td><div class="row wrap">${batteryOptions(ship).map(([side]) => html`
                <${Field} label=${BATTERY_LABELS[side]}><${Select} value=${entries[ship.id].loadedShot?.[side] ?? shotOptions[0][0]}
                  options=${shotOptions} aria-label="${BATTERY_LABELS[side]} of ${ship.name}"
                  onChange=${(shot) => setEntry(ship.id, { loadedShot: { ...entries[ship.id].loadedShot, [side]: shot } })} /><//>`)}</div></td>`}
            </tr>`;
          })}
        </table>
      </section>`)}
      <p class="muted">Surrender Points can be edited for scenario rules, such as the +5 of Turkish and Tripolitan ships (H.1.7).</p>
    </main>`,
  ];

  const isLast = step === STEPS.length - 1;
  return html`
    <header class="bar"><b>New game</b>
      ${STEPS.map((label, index) => html`
        <button type="button" class="chip ${index === step ? 'on' : ''}" onClick=${() => setStep(index)}>${index + 1} ${label}</button>`)}
      <span class="spacer"></span>
      <a class="button" href="#games">Cancel</a>
      ${isLast
        ? html`<button type="button" class="flag" disabled=${blockers.length > 0} onClick=${start}>Start the game</button>`
        : html`<button type="button" class="flag" onClick=${() => setStep(step + 1)}>Next</button>`}
    </header>
    <div class="body">${stepBody[step]()}</div>
    ${isLast && blockers.length > 0 && html`<footer class="foot"><span class="muted">${blockers.join(' ')}</span></footer>`}`;
}
