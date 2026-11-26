import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { NATIONS } from '../../../shared/nations.js';
import { CHOICES } from '../../../shared/options.js';
import { WINDS } from '../../../shared/tables.js';
import { COMPASS_POINTS } from '../rules/compass.js';
import { gameNameFromShips, sideNamesFromNations } from '../rules/naming.js';
import { appliedRuleIds, sameSelection, withChoice } from '../rules/rule-selection.js';
import { pointValue } from '../rules/merchants.js';
import { STARTING_SURRENDER_POINTS, preBattleDeductions } from '../rules/surrender.js';
import { startingDirection, startingStrength } from '../rules/wind.js';
import { BATTERY_LABELS, batteryOptions, shotOptions } from './batteries.js';
import { Field, NumberInput, Select } from './components.js';
import { RulesPicker } from './rules-picker.js';
import { loadPage } from '../wiki/library.js';
import { parseScenarios } from '../wiki/scenarios.js';

const STEPS = ['Ships', 'Rules', 'Name, wind and start'];
const SIDE_INDEXES = [0, 1];
const WIND_STRENGTHS = ['Calm', ...WINDS];
const SIDE_TOTALS_RULE = 'Z.12';
const SHOT_CHANGE_RULE = 'F.1.3';
const AMERICAN_REVOLUTION = 'U';
const FLEET_ENGAGEMENT_RULE = 'P.9';
const FLAGSHIP_EXTRA_SURRENDER_POINTS = 1;
const SCENARIOS_PAGE = 'data/scenarios';
const periodChoice = CHOICES.find((choice) => choice.options.some((option) => option.id === AMERICAN_REVOLUTION));
const compassOptions = COMPASS_POINTS.map((name, index) => [index, name]);

const rollD100 = () => 1 + Math.floor(Math.random() * 100);
const isReady = (ship) => ship.tonnage > 0 && ship.sails > 0;
const nationName = (ship) => NATIONS.find((nation) => nation.id === ship.nation).name;

const scenarioLabel = (scenario) => `${scenario.title}: ${scenario.ships.map((ship) => ship.name).join(', ')}`;

export function SetupScreen({ fleet, defaultRules, onStart }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  // Side names typed by hand; a side left at null is named after the nations of its ships.
  const [typedSides, setTypedSides] = useState([null, null]);
  // Ship id → { side, heading, startingSurrenderPoints (only once edited by hand) }.
  const [entries, setEntries] = useState({});
  const [rules, setRules] = useState(defaultRules);
  const [wind, setWind] = useState({ strength: WINDS[2], from: 0 });
  const [scenarios, setScenarios] = useState([]);
  // The wiki scenario the game starts from, or null when the ships come from the fleet.
  const [scenario, setScenario] = useState(null);

  useEffect(() => {
    loadPage(SCENARIOS_PAGE).then((page) => setScenarios(parseScenarios(page.body)), () => setScenarios([]));
  }, []);

  const chooseScenario = (id) => {
    const picked = scenarios.find((entry) => entry.id === id) ?? null;
    setScenario(picked);
    setEntries(Object.fromEntries((picked?.ships ?? []).map((ship) => [ship.id, { side: ship.side, heading: 0 }])));
    if (picked?.isAmericanRevolution) setRules(withChoice(rules, periodChoice, AMERICAN_REVOLUTION));
  };
  const shipPool = scenario ? scenario.ships : fleet;

  const chosen = shipPool.filter((ship) => entries[ship.id]);
  const onSide = (index) => chosen.filter((ship) => entries[ship.id].side === index);
  const setEntry = (id, changes) => setEntries({ ...entries, [id]: { ...entries[id], ...changes } });
  const remove = (id) => setEntries(Object.fromEntries(Object.entries(entries).filter(([key]) => key !== id)));

  const proposedSides = sideNamesFromNations(SIDE_INDEXES.map((index) => onSide(index).map(nationName)));
  const sides = typedSides.map((typed, index) => typed?.trim() || proposedSides[index]);
  const typeSide = (index, text) => setTypedSides(typedSides.map((typed, i) => (i === index ? text : typed)));

  const appliedRules = new Set(appliedRuleIds(rules));
  /** Point value by the rules chosen for this game: merchantmen are valued by B.5.2 when P.6 is applied. */
  const pvnOf = (ship) => pointValue(ship, appliedRules).pvn;
  const pvnLists = SIDE_INDEXES.map((index) => onSide(index).map((ship) => ({ id: ship.id, pvn: pvnOf(ship) })));
  const deductions = preBattleDeductions(pvnLists, appliedRuleIds(rules).includes(SIDE_TOTALS_RULE));
  const deductionOf = (id) => deductions.find((deduction) => deduction.id === id);
  const usesFlagships = appliedRuleIds(rules).includes(FLEET_ENGAGEMENT_RULE);
  const isFlagship = (id) => usesFlagships && Boolean(entries[id].isFlagship);
  const startingPoints = (id) => entries[id].startingSurrenderPoints ?? Math.max(0, STARTING_SURRENDER_POINTS
    + (isFlagship(id) ? FLAGSHIP_EXTRA_SURRENDER_POINTS : 0) - (deductionOf(id)?.lost ?? 0));
  /** One flagship per side (P.9): choosing one clears the other ships of her side. */
  const setFlagship = (id) => setEntries(Object.fromEntries(Object.entries(entries).map(([key, entry]) => (
    [key, entry.side === entries[id].side ? { ...entry, isFlagship: key === id && !entry.isFlagship } : entry]))));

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
      isFlagship: isFlagship(ship.id),
    })),
    events: [],
  });

  const stepBody = [
    () => html`<main class="col grow">
      <${Field} label="Start from a scenario of the rules (T, U.6)">
        <${Select} value=${scenario?.id ?? null} onChange=${chooseScenario}
          options=${[[null, 'No scenario: ships from my fleet'], ...scenarios.map((entry) => [entry.id, scenarioLabel(entry)])]} /><//>
      ${scenario && html`<p class="note">The ships are those of the scenario, as printed. An odd gun is entered as a bow
        chaser. Special instructions of the scenario are not applied: see the Scenarios page in Rules.</p>`}
      <section class="card"><h3>${scenario ? 'Ships left out' : 'Fleet'}</h3>
        ${!scenario && fleet.length === 0 && html`<p class="muted">Your fleet is empty. Create ships in Fleet first.</p>`}
        ${shipPool.filter((ship) => !entries[ship.id]).map((ship) => html`<div class="rule">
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
          <span class="grow"><b>${ship.name}</b> <span class="muted num">PVN ${pvnOf(ship).toLocaleString('en')}</span></span>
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
          <tr><th>Ship</th><th>PVN</th><th>Heading</th><th>Surrender Points</th><th></th>${usesFlagships && html`<th>Flagship</th>`}${choosesShot && html`<th>Loaded at the start</th>`}</tr>
          ${onSide(index).map((ship) => {
            const deduction = deductionOf(ship.id);
            return html`<tr>
              <td><b>${ship.name}</b></td>
              <td class="num">${pvnOf(ship).toLocaleString('en')}</td>
              <td><${Select} value=${entries[ship.id].heading} options=${compassOptions}
                onChange=${(heading) => setEntry(ship.id, { heading: Number(heading) })} aria-label="Heading of ${ship.name}" /></td>
              <td><${NumberInput} value=${startingPoints(ship.id)} width=${4.5}
                onChange=${(points) => setEntry(ship.id, { startingSurrenderPoints: points })} aria-label="Surrender Points of ${ship.name}" /></td>
              <td class="muted">${deduction
                ? `${STARTING_SURRENDER_POINTS} − ${deduction.lost}: ratio ${deduction.ratio.toFixed(2)} (${deduction.rule})`
                : 'No deduction'}</td>
              ${usesFlagships && html`<td><input type="checkbox" checked=${isFlagship(ship.id)}
                onChange=${() => setFlagship(ship.id)} aria-label="${ship.name} is the flagship" /></td>`}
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
