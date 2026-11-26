// Merchantmen and letters of marque (rules/core/special-cases.md P.6, ship-statistics.md B.5.2) and the
// ships that never surrender (P.2, surrender.md). `ship.merchant` marks a merchantman, armed or not;
// `ship.letterOfMarque` a letter of marque. Privateers and pirates are warships of their nation.

import { HVN_PER_SAILING_HAND, gunCrew } from './crew-tables.js';
import { gunCount, gunLabel, pointValuePounds, roundHalfUp, shipStats, statsWorking } from './ship-stats.js';

export const MERCHANTMEN = 'P.6';

/** How an armed enemy makes an unarmed merchantman strike (P.6.1b), as worded in the log. */
export const MERCHANT_ATTACKS = { fire: 'fired upon', grapple: 'grappled', collision: 'run afoul of' };

const STATUS_ACTIVE = 'Active';
const STATUS_STRUCK = 'Struck';
const HVN_PER_UNARMED_POINT = 5;
const WARSHIP_POINT_VALUE = 'B.5.1';

// Nation id → the nations it never strikes to (P.2: Russians against Turks and Barbary States).
const NEVER_SURRENDERS_TO = { ru: ['islamic'] };

export const isMerchantman = (ship) => Boolean(ship.merchant);

const isUnarmed = (ship) => gunCount(ship) === 0;

// ---- Point Value Number ----

/**
 * The PVN of a ship under the rules of the game, for scenario balance and the pre-battle deductions:
 * { pvn, working }. Merchantmen and letters of marque are valued by B.5.2 and P.6.1c when P.6 is in use.
 */
export function pointValue(ship, rules) {
  const isValuedAsMerchant = rules.has(MERCHANTMEN) && (isMerchantman(ship) || ship.letterOfMarque);
  if (!isValuedAsMerchant) {
    return {
      pvn: shipStats(ship).pvn,
      working: statsWorking(ship).filter((line) => line.rule === WARSHIP_POINT_VALUE),
    };
  }
  return isUnarmed(ship) ? unarmedPointValue(ship) : mannedGunsPointValue(ship);
}

function unarmedPointValue(ship) {
  const { hvn } = shipStats(ship);
  const pvn = roundHalfUp(hvn / HVN_PER_UNARMED_POINT);
  return {
    pvn,
    working: [{
      text: `unarmed merchantman: PVN = HVN ÷ ${HVN_PER_UNARMED_POINT} = ${hvn} ÷ ${HVN_PER_UNARMED_POINT} → ${pvn}`,
      rule: 'P.6.1c',
    }],
  };
}

/** B.5.2: only the guns of one broadside that the men left after working the ship can fully man count. */
function mannedGunsPointValue(ship) {
  const { hvn, ngm } = shipStats(ship);
  const workingCrew = roundHalfUp(hvn / HVN_PER_SAILING_HAND);
  const gunCrewPool = Math.max(0, ship.crew - workingCrew);
  const manned = fullyMannedBroadside(ship, gunCrewPool);
  const broadside = manned.reduce((total, { guns, group }) => total + guns * pointValuePounds(group), 0);
  const pvn = roundHalfUp(broadside * ngm) * ship.tonnage;
  const mannedGuns = manned.map(({ guns, group }) => `${guns} × ${gunLabel(group)}`).join(', ') || 'none';
  return {
    pvn,
    working: [
      {
        text: `working crew = HVN ÷ ${HVN_PER_SAILING_HAND} = ${hvn} ÷ ${HVN_PER_SAILING_HAND} → ${workingCrew};`
          + ` ${ship.crew} − ${workingCrew} = ${gunCrewPool} men for the guns`,
        rule: 'B.5.2',
      },
      { text: `guns of one broadside fully manned, heaviest first: ${mannedGuns}`, rule: 'B.5.2' },
      {
        text: `PVN = round(broadside × NGM) × tonnage = round(${broadside} × ${ngm}) × ${ship.tonnage} = ${pvn}`,
        rule: 'B.5.2',
      },
    ],
  };
}

/** The guns of one broadside manned from the pool, most valuable first: [{ guns, group }]. */
function fullyMannedBroadside(ship, gunCrewPool) {
  const mostValuableFirst = [...ship.guns].sort((a, b) => pointValuePounds(b) - pointValuePounds(a));
  let menLeft = gunCrewPool;
  return mostValuableFirst.map((group) => {
    const guns = Math.min(Math.floor(group.count / 2), Math.floor(menLeft / gunCrew(group)));
    menLeft -= guns * gunCrew(group);
    return { guns, group };
  }).filter(({ guns }) => guns > 0);
}

// ---- Automatic surrender of unarmed merchantmen (P.6.1b) ----

/** True when `enemy` (a ship) firing on, grappling or running afoul of the merchantman makes her strike. */
export function merchantStrikesTo({ ship, state }, enemy, rules) {
  return rules.has(MERCHANTMEN) && isMerchantman(ship) && isUnarmed(ship) && state.status === STATUS_ACTIVE
    && enemy.side !== ship.side && !isUnarmed(enemy);
}

/**
 * The merchantman strikes. `input` is { merchantman: { ship, state }, enemy: ship, attack, rules }, attack
 * being one of MERCHANT_ATTACKS. No dice. Returns { working, changes, summary }.
 */
export function resolveMerchantSurrender({ merchantman, enemy, attack, rules }) {
  const { ship } = merchantman;
  if (!merchantStrikesTo(merchantman, enemy, rules)) throw new Error(`${ship.name} does not strike to ${enemy.name}`);
  return {
    working: [{
      text: `${ship.name} is an unarmed merchantman ${attack} by ${enemy.name}, an armed enemy: she surrenders`,
      rule: 'P.6.1b',
    }],
    changes: { [ship.id]: { status: STATUS_STRUCK } },
    summary: `${ship.name} strikes to ${enemy.name}.`,
  };
}

// ---- Ships that never surrender (P.2) ----

export const neverSurrendersTo = (ship, enemy) => (NEVER_SURRENDERS_TO[ship.nation] ?? []).includes(enemy.nation);

/** True for a ship that fights on at 0 Surrender Points because of who she is fighting (P.2). */
export const neverStrikes = (ship, enemies) => enemies.some((enemy) => neverSurrendersTo(ship, enemy));
