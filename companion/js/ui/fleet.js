import { html } from '../../vendor/preact-htm.js';
import { NATIONS } from '../../../shared/nations.js';
import { MERCHANTMEN, pointValue } from '../rules/merchants.js';
import { listedBoats } from '../rules/boats.js';
import { NO_OARS, oaredTypes, oaredVessel } from '../rules/oared-vessels-table.js';
import { SHIP_CLASSES, shipClass } from '../rules/ship-classes.js';
import { gunLabel, shipStats, statsWorking } from '../rules/ship-stats.js';
import { ConfirmButton, Field, LibraryFrame, NumberInput, Segmented, Select } from './components.js';

const QUALITIES = [['crack', 'Crack'], ['experienced', 'Experienced'], ['inexperienced', 'Inexp.'], ['untrained', 'Untrained']];
const POSITIONS = [['broadside', 'Broadside'], ['bow', 'Bow chasers'], ['stern', 'Stern chasers']];
const GUN_TYPES = [['long', 'Long gun'], ['carronade', 'Carronade']];
const WARSHIP = 'warship';
const LETTER_OF_MARQUE = 'letterOfMarque';
const MERCHANTMAN = 'merchant';
const VESSEL_KINDS = [
  [WARSHIP, 'Warship or privateer'], [LETTER_OF_MARQUE, 'Letter of marque'], [MERCHANTMAN, 'Merchantman'],
];
const MERCHANT_RULES = new Set([MERCHANTMEN]);
const MULTI_DECK_CLASSES = ['1st rate', '2nd rate', '3rd rate', '4th rate'];
const DEFAULT_CLASS = '5th rate';
const NEW_GUN_GROUP = { count: 2, pounds: 12, carronade: false, position: 'broadside', lowerDeck: false };

const nationOf = (id) => NATIONS.find((nation) => nation.id === id);
const defaultQuality = (nation) => (nation.experienced ? 'experienced' : 'inexperienced');
const isValuedAsMerchant = (ship) => Boolean(ship.merchant || ship.letterOfMarque);

function vesselKind(ship) {
  if (ship.merchant) return MERCHANTMAN;
  return ship.letterOfMarque ? LETTER_OF_MARQUE : WARSHIP;
}

function newShip() {
  const nation = NATIONS[0];
  return {
    id: crypto.randomUUID(),
    name: 'New ship',
    nation: nation.id,
    service: nation.napoleonic[0][0],
    className: DEFAULT_CLASS,
    tonnage: 0,
    crew: 0,
    quality: defaultQuality(nation),
    sails: shipClass(DEFAULT_CLASS).sails,
    guns: [],
  };
}

export function FleetScreen({ fleet, selectedId, onSave, onDelete }) {
  const ship = fleet.find((entry) => entry.id === selectedId);
  const addShip = () => {
    const created = newShip();
    onSave(created);
    location.hash = `fleet/${created.id}`;
  };
  const nationsInFleet = NATIONS.filter((nation) => fleet.some((entry) => entry.nation === nation.id));

  return html`<${LibraryFrame} current="fleet">
    <nav class="rail">
      <button type="button" class="primary" onClick=${addShip}>New ship</button>
      ${fleet.length === 0 && html`<p class="muted pad">No ships yet.</p>`}
      ${nationsInFleet.map((nation) => html`
        <span class="label pad">${nation.name}</span>
        ${fleet.filter((entry) => entry.nation === nation.id).map((entry) => html`
          <a href="#fleet/${entry.id}" class=${entry.id === selectedId ? 'on' : ''}>
            ${entry.name} <span class="muted">· ${entry.className}</span></a>`)}`)}
    </nav>
    ${ship
      ? html`<${ShipEditor} key=${ship.id} ship=${ship} onSave=${onSave} onDelete=${() => { onDelete(ship.id); location.hash = 'fleet'; }} />`
      : html`<main class="col"><p class="muted">Select a ship to edit it.</p></main>`}
  <//>`;
}

function ShipEditor({ ship, onSave, onDelete }) {
  const set = (changes) => onSave({ ...ship, ...changes });
  const nation = nationOf(ship.nation);
  const setNation = (id) => {
    const chosen = nationOf(id);
    set({ nation: id, service: chosen.napoleonic[0][0], quality: defaultQuality(chosen) });
  };
  const setClass = (className) => set({ className, sails: shipClass(className).sails });
  const setGroup = (index, changes) => set({ guns: ship.guns.map((group, i) => (i === index ? { ...group, ...changes } : group)) });
  const setKind = (kind) => set({ merchant: kind === MERCHANTMAN, letterOfMarque: kind === LETTER_OF_MARQUE });
  const hasDecks = MULTI_DECK_CLASSES.includes(ship.className);

  return html`
    <main class="col grow">
      <div class="row wrap">
        <${Field} label="Name"><input type="text" value=${ship.name} onInput=${(event) => set({ name: event.target.value })} /><//>
        <${Field} label="Nation"><${Select} value=${ship.nation} options=${NATIONS.map((entry) => [entry.id, entry.name])} onChange=${setNation} /><//>
        <${Field} label="Service and period"><${Select} value=${ship.service}
          options=${nation.napoleonic.map(([label, modifier]) => [label, `${label} (${modifier})`])}
          onChange=${(service) => set({ service })} /><//>
      </div>
      <div class="row wrap">
        <${Field} label="Class"><${Select} value=${ship.className} options=${SHIP_CLASSES.map((entry) => entry.name)} onChange=${setClass} /><//>
        <${Field} label="Tonnage"><${NumberInput} value=${ship.tonnage} onChange=${(tonnage) => set({ tonnage })} /><//>
        <${Field} label="Crew"><${NumberInput} value=${ship.crew} onChange=${(crew) => set({ crew })} /><//>
        <${Field} label="Sails"><${NumberInput} value=${ship.sails} width=${4.5} onChange=${(sails) => set({ sails })} /><//>
        <${Field} label="Soldiers"><${NumberInput} value=${ship.soldiers ?? 0} width=${4.5} onChange=${(soldiers) => set({ soldiers })} /><//>
        <${Field} label="Crew quality"><${Segmented} value=${ship.quality} options=${QUALITIES} onChange=${(quality) => set({ quality })} /><//>
      </div>
      <div class="row wrap">
        <${Field} label="Vessel (P.6, Z.14)"><${Segmented} value=${vesselKind(ship)} options=${VESSEL_KINDS} onChange=${setKind} /><//>
        <${Field} label="Boats (N)"><${NumberInput} value=${ship.boats ?? listedBoats(ship) ?? 0} width=${4}
          onChange=${(boats) => set({ boats })} /><//>
        <${Field} label="Oars (N)"><${Select} value=${ship.oaredType ?? oaredVessel(ship)?.type ?? NO_OARS}
          options=${[[NO_OARS, 'No oars'], ...oaredTypes(ship)]} onChange=${(oaredType) => set({ oaredType })} /><//>
        <label class="rule"><input type="checkbox" checked=${Boolean(ship.specialCaptain)}
          onChange=${(event) => set({ specialCaptain: event.target.checked })} /> Special captain (Z.14)</label>
      </div>
      <section class="card">
        <h3>Armament</h3>
        <div class="scroll-x"><table class="grid">
          <tr><th>Count</th><th>Pounds</th><th>Type</th><th>Position</th>${hasDecks && html`<th>Lower deck</th>`}<th></th></tr>
          ${ship.guns.map((group, index) => html`<tr>
            <td><${NumberInput} value=${group.count} width=${3.5} onChange=${(count) => setGroup(index, { count })} /></td>
            <td><${NumberInput} value=${group.pounds} width=${3.5} onChange=${(pounds) => setGroup(index, { pounds })} /></td>
            <td><${Select} value=${group.carronade ? 'carronade' : 'long'} options=${GUN_TYPES}
              onChange=${(type) => setGroup(index, { carronade: type === 'carronade' })} /></td>
            <td><${Select} value=${group.position} options=${POSITIONS} onChange=${(position) => setGroup(index, { position })} /></td>
            ${hasDecks && html`<td><input type="checkbox" checked=${group.lowerDeck}
              onChange=${(event) => setGroup(index, { lowerDeck: event.target.checked })} aria-label="Lower deck" /></td>`}
            <td><button type="button" onClick=${() => set({ guns: ship.guns.filter((_, i) => i !== index) })}
              aria-label="Remove ${gunLabel(group)} group">✕</button></td>
          </tr>`)}
        </table></div>
        <div><button type="button" onClick=${() => set({ guns: [...ship.guns, NEW_GUN_GROUP] })}>Add gun group</button></div>
      </section>
      <div class="row"><span class="grow muted">Changes are saved as you type. Ships already in a game are not affected.</span>
        <${ConfirmButton} tone="danger" label="Delete ship" question="Delete ${ship.name} from the fleet?" onConfirm=${onDelete} /></div>
    </main>
    <aside class="col side"><${DerivedStats} ship=${ship} /></aside>`;
}

function DerivedStats({ ship }) {
  if (ship.tonnage === 0 || ship.sails === 0) return html`<p class="muted">Enter the tonnage and the sails to see the derived values.</p>`;
  const stats = shipStats(ship);
  const merchantValue = isValuedAsMerchant(ship) ? pointValue(ship, MERCHANT_RULES) : null;
  const values = [
    ['HVN', stats.hvn], ['GDN', stats.gdn ?? 'no guns'], ['SVN', stats.svn], ['NGM', stats.ngm],
    ['PVN', stats.pvn.toLocaleString('en')],
    ...(merchantValue ? [['PVN with P.6', merchantValue.pvn.toLocaleString('en')]] : []),
    ['Agility', `${stats.agility} points`],
  ];
  const working = [...statsWorking(ship), ...(merchantValue?.working ?? [])];
  return html`
    <span class="label">Derived</span>
    <dl class="pairs">${values.map(([name, value]) => html`<dt>${name}</dt><dd class="num">${value}</dd>`)}</dl>
    <span class="label">Working</span>
    <div class="working">${working.map((line) => html`<p>${line.text} <span class="rule-id">${line.rule}</span></p>`)}</div>`;
}
