// A game is its setup plus an ordered list of events; the state of the game and of every ship's
// Battle Log is the events replayed. An event carries the new values it sets:
//   { type, turn, summary, working?, ships?: { [shipId]: changes }, game?: { wind?, stage?, orders? } }

import { auxiliaryAtEndOfTurn, initialAuxiliaryState } from './auxiliary-movement.js';
import { initialBoardingState } from './boarding-state.js';
import { PHASES_PER_TURN } from './clock.js';
import { initialCrewState, resolveCrewAssignment } from './crew-assignment.js';
import { damageCasualties } from './crew-losses.js';
import { initialCollisionState } from './collisions.js';
import { initialFireState } from './fire.js';
import { initialFireshipState, selfDestructionAtEndOfTurn } from './fireships.js';
import { resolveShotChange } from './gunnery.js';
import { initialGunneryState } from './gunnery-state.js';
import { initialMovementState, movementAtEndOfTurn, movementLimits } from './movement.js';
import { anchoringAtEndOfTurn, initialAnchoringState, isHeldFast } from './shallow-water.js';
import { SIDES } from './ship-stats.js';
import { STATUSES } from './statuses.js';
import { resolveEndOfTurn } from './ship-upkeep.js';
import { TURNING_ARCS_RULE, liesAHull } from './turning-arcs.js';
import { CALM, isWindCheckTurn, windAfterCheck } from './wind.js';

export { STATUSES };
const ACTIVE = STATUSES[0];

/** Where a turn stands (A.4): the wind check, the orders, the five phases, then the record. */
export const STAGES = { wind: 'wind', orders: 'orders', phase: 'phase', record: 'record' };

const END_TURN = 'endTurn';

const FIELD_LABELS = {
  hullDamage: 'Hull damage',
  sailDamage: 'Sail damage',
  crewDamage: 'Crew damage',
  surrenderPoints: 'Surrender Points',
  status: 'Status',
  rudderLost: 'Rudder shot away',
  wheelLost: 'Wheel shot away',
  gunsLost: 'Guns lost',
  sailsLost: 'Sails lost',
  heading: 'Heading',
};

function initialShipState(ship) {
  return {
    hullDamage: 0,
    sailDamage: 0,
    crewDamage: 0,
    surrenderPoints: ship.startingSurrenderPoints,
    status: ACTIVE,
    rudderLost: false,
    wheelLost: false,
    gunsLost: Object.fromEntries(SIDES.map((side) => [side, ship.guns.map(() => 0)])),
    sailsLost: [],
    // Set when a ship at 0 Surrender Points is told to fight on (scenario exceptions).
    fightsOn: false,
    ...initialMovementState(ship),
    ...initialFireState(),
    ...initialCollisionState(),
    ...initialBoardingState(),
    ...gunneryStateAtStart(ship),
    ...initialAuxiliaryState(ship),
    ...initialCrewState(),
    ...initialAnchoringState(),
    ...initialFireshipState(),
  };
}

/** Each battery starts loaded with the shot chosen at setup, round shot otherwise (F.1.3). */
function gunneryStateAtStart(ship) {
  const state = initialGunneryState();
  return { ...state, loadedShot: { ...state.loadedShot, ...ship.loadedShot } };
}

const firstStage = (turn) => ({ name: isWindCheckTurn(turn) ? STAGES.wind : STAGES.orders });

/** The game as it stands: { turn, stage, wind, orders, ships: { [shipId]: Battle Log } }. */
export function gameState(game) {
  const state = {
    turn: 1,
    stage: firstStage(1),
    wind: game.wind,
    orders: {},
    ships: Object.fromEntries(game.ships.map((ship) => [ship.id, initialShipState(ship)])),
  };
  for (const event of game.events) {
    for (const [shipId, changes] of Object.entries(shipChangesOf(event))) Object.assign(state.ships[shipId], changes);
    Object.assign(state, event.game);
    if (event.type === END_TURN) {
      state.turn += 1;
      state.stage = firstStage(state.turn);
      state.orders = {};
    }
  }
  return state;
}

// Events recorded before the turn tracker hold one ship's changes as { shipId, changes }.
const shipChangesOf = (event) => event.ships ?? (event.shipId ? { [event.shipId]: event.changes } : {});

export const currentTurn = (game) => 1 + game.events.filter((event) => event.type === END_TURN).length;

/** Every ship's current Battle Log, keyed by ship id. */
export const shipStates = (game) => gameState(game).ships;

export const activeShips = (game, state) => game.ships.filter((ship) => state.ships[ship.id].status === ACTIVE);

/** Appends an event built by a rules module: `event` is { type, summary, working?, ships?, game? }. */
export function record(game, event) {
  return { ...game, events: [...game.events, { turn: currentTurn(game), ...event }] };
}

/** Records a manual change to a ship's log. `changes` holds the new value of each changed field. */
export function adjust(game, shipId, changes, note) {
  const ship = game.ships.find((entry) => entry.id === shipId);
  const before = shipStates(game)[shipId];
  return record(game, {
    type: 'adjust',
    ships: { [shipId]: changes },
    summary: `${ship.name}: ${describeChanges(before, changes)}${note ? ` (${note})` : ''}`,
  });
}

/** `rolls` is { strength, direction }, two d100 (step A). */
export function checkWind(game, rolls) {
  const { wind, working } = windAfterCheck(gameState(game).wind, rolls);
  return record(game, {
    type: 'windCheck',
    game: { wind, stage: { name: STAGES.orders } },
    working,
    summary: `Wind check: ${working.map((line) => line.text).join('; ')}`,
  });
}

/** Saves one ship's order; nothing about it is written to the log until the orders are locked. */
export function saveOrder(game, shipId, order) {
  const ship = game.ships.find((entry) => entry.id === shipId);
  return record(game, {
    type: 'order',
    game: { orders: { ...gameState(game).orders, [shipId]: order } },
    summary: `${ship.name}: order entered`,
  });
}

/**
 * Locks the orders and opens phase 1. `orders` holds every ship's order, automatic ones included.
 * Ordered changes of shot take effect now: those batteries do not fire this turn (F.1.3). Under turning
 * arcs each order is marked `liesAHull` when its ship will swing beam-on at the end of the turn (D.2.5).
 */
export function lockOrders(game, orders) {
  const state = gameState(game);
  const time = { turn: state.turn, phase: 1 };
  const rules = new Set(game.rules);
  const changes = game.ships.flatMap((ship) => [
    shotChangesOf(ship, state.ships[ship.id], orders[ship.id]?.loads ?? {}, time),
    crewChangesOf(ship, state.ships[ship.id], orders[ship.id]?.crew, time, rules),
  ]).filter((change) => change.working.length > 0);
  return record(game, {
    type: 'lockOrders',
    game: { orders: rules.has(TURNING_ARCS_RULE) ? withShipsLyingAHull(game, state, orders, rules) : orders, stage: { name: STAGES.phase, phase: 1 } },
    ships: changes.reduce((ships, change) => ({ ...ships, [change.shipId]: { ...ships[change.shipId], ...change.fields } }), {}),
    ...(changes.length > 0 && { working: changes.flatMap((change) => change.working) }),
    summary: 'Orders locked and revealed',
  });
}

/** A ship without way, under her own sails and held by nothing, lies a-hull: not in a calm, which has no wind to swing her. */
function withShipsLyingAHull(game, state, orders, rules) {
  const isLeftToTheWind = (ship) => {
    const shipState = state.ships[ship.id];
    const order = orders[ship.id];
    const isHeld = isHeldFast(shipState) || shipState.fouledWith.length > 0 || shipState.grappledTo.length > 0;
    return order && !order.mode && !isHeld && state.wind.strength !== CALM
      && liesAHull(order, movementLimits(ship, shipState, state.wind, rules, state.turn).steering);
  };
  return Object.fromEntries(game.ships.filter((ship) => orders[ship.id])
    .map((ship) => [ship.id, { ...orders[ship.id], liesAHull: isLeftToTheWind(ship) }]));
}

/** The crew stations ordered for the turn (M.4); nothing when the order has none or they are unchanged. */
function crewChangesOf(ship, shipState, allocation, time, rules) {
  if (!allocation) return { shipId: ship.id, fields: {}, working: [] };
  const result = resolveCrewAssignment({
    ship, state: shipState, time, rules, allocation,
    damageCasualties: damageCasualties(ship, shipState, rules).casualties,
  });
  return { shipId: ship.id, fields: result.changes[ship.id] ?? {}, working: result.working };
}

/** `loads` is { [side]: shot } as ordered; only the batteries whose shot differs are reloaded. */
function shotChangesOf(ship, shipState, loads, time) {
  let fields = {};
  const working = [];
  for (const [side, shot] of Object.entries(loads)) {
    const loaded = { ...shipState, ...fields };
    if (loaded.loadedShot[side] === shot) continue;
    const change = resolveShotChange({ time, ship, state: loaded, side, shot });
    fields = { ...fields, ...change.changes[ship.id] };
    working.push(...change.working.map((line) => ({ ...line, text: `${ship.name}: ${line.text}` })));
  }
  return { shipId: ship.id, fields, working };
}

/** Replaces one ship's locked order, for the changes the rules allow during the phases. */
export function changeOrder(game, shipId, order, reason) {
  const ship = game.ships.find((entry) => entry.id === shipId);
  return record(game, {
    type: 'orderChange',
    game: { orders: { ...gameState(game).orders, [shipId]: order } },
    summary: `${ship.name}: ${reason}`,
  });
}

export function nextPhase(game) {
  const { phase } = gameState(game).stage;
  const stage = phase < PHASES_PER_TURN ? { name: STAGES.phase, phase: phase + 1 } : { name: STAGES.record };
  return record(game, {
    type: 'phaseEnd',
    game: { stage },
    summary: `Phase ${phase} ended`,
  });
}

/**
 * Closes the turn (step H). `swingSides` gives the side, −1 for port or 1 for starboard, to which each
 * ship lying a-hull head to wind or dead before it swings (D.2.5), keyed by ship id.
 */
export function endTurn(game, swingSides = {}) {
  const state = gameState(game);
  const rules = new Set(game.rules);
  const time = { turn: state.turn, phase: PHASES_PER_TURN };
  const upkeep = activeShips(game, state).map((ship) => upkeepAtEndOfTurn(ship, state.ships[ship.id], time));
  const ships = Object.fromEntries(activeShips(game, state).map((ship, index) => [ship.id, {
    ...movementAtEndOfTurn(ship, state.ships[ship.id], {
      order: state.orders[ship.id], wind: state.wind, turn: state.turn, rules, swingSide: swingSides[ship.id],
    }),
    ...upkeep[index].fields,
  }]));
  const working = upkeep.flatMap((result) => result.working);
  return record(game, {
    type: END_TURN,
    ships,
    ...(working.length > 0 && { working }),
    summary: `Turn ${state.turn} ended`,
  });
}

/** Repairs, sinking, boat and tow work, anchor work and burning ships: what one more turn does to a ship. */
function upkeepAtEndOfTurn(ship, shipState, time) {
  const repairs = resolveEndOfTurn({ ship, state: shipState, time });
  const anchoring = anchoringAtEndOfTurn(shipState);
  const burning = selfDestructionAtEndOfTurn(shipState, time.turn);
  const named = (lines) => lines.map((line) => ({ ...line, text: `${ship.name}: ${line.text}` }));
  return {
    fields: {
      ...repairs.changes[ship.id], ...auxiliaryAtEndOfTurn(shipState, time), ...anchoring.fields, ...burning.fields,
    },
    working: [...repairs.working, ...named(anchoring.working), ...named(burning.working)],
  };
}

/** Undo reaches back to the start of the current turn and no further. */
export const canUndo = (game) => game.events.length > 0 && game.events.at(-1).type !== END_TURN;

export function undo(game) {
  return canUndo(game) ? { ...game, events: game.events.slice(0, -1) } : game;
}

function describeChanges(before, changes) {
  return Object.entries(changes).map(([field, value]) => {
    const label = FIELD_LABELS[field] ?? field;
    if (typeof value === 'boolean') return `${label}: ${value ? 'yes' : 'no'}`;
    if (field === 'gunsLost') return `${label} ${gunCount(before.gunsLost)} → ${gunCount(value)}`;
    if (field === 'sailsLost') return `${label} ${before.sailsLost.length} → ${value.length}`;
    return `${label} ${before[field]} → ${value}`;
  }).join(', ');
}

const gunCount = (gunsLost) => Object.values(gunsLost).flat().reduce((sum, lost) => sum + lost, 0);
