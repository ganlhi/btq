// Men lost to damage (rules/core/damage.md G.1.2, house rule B.3). Boarding losses are counted elsewhere.

import { roundHalfUp, shipStats } from './ship-stats.js';

const CREW_DAMAGE_PER_CASUALTY = 3;

/**
 * Casualties from the damage columns and from men killed outright (guns knocked out, falling masts, rakes).
 * Returns { casualties, working }, casualties never above the ship's crew.
 */
export function damageCasualties(ship, state, rules) {
  const { hvn } = shipStats(ship);
  const share = rules.has('B.3') ? shareWithCrewDamageScale(ship, state, hvn) : shareOfDamage(ship, state, hvn);
  const killed = state.crewCasualties;
  const casualties = Math.min(ship.crew, share.casualties + killed);
  if (killed === 0) return { casualties, working: share.working };
  const total = { text: `${share.casualties} + ${killed} killed outright = ${casualties} casualties`, rule: 'G.1.2' };
  return { casualties, working: [...share.working, total] };
}

function shareOfDamage(ship, state, hvn) {
  const damage = state.hullDamage + state.crewDamage;
  const casualties = roundHalfUp(ship.crew * damage / hvn);
  return {
    casualties,
    working: [{
      text: `casualties = crew × (hull + crew damage) ÷ HVN = ${ship.crew} × ${damage} ÷ ${hvn} → ${casualties}`,
      rule: 'G.1.2',
    }],
  };
}

/** B.3: damage aimed at the crew is counted in men, 3 points each, instead of as a share of the HVN. */
function shareWithCrewDamageScale(ship, state, hvn) {
  const fromHull = roundHalfUp(ship.crew * state.hullDamage / hvn);
  const fromCrewDamage = Math.floor(state.crewDamage / CREW_DAMAGE_PER_CASUALTY);
  return {
    casualties: fromHull + fromCrewDamage,
    working: [
      {
        text: `casualties = crew × hull damage ÷ HVN = ${ship.crew} × ${state.hullDamage} ÷ ${hvn} → ${fromHull}`,
        rule: 'G.1.2',
      },
      {
        text: `crew damage ${state.crewDamage} ÷ ${CREW_DAMAGE_PER_CASUALTY} = ${fromCrewDamage} casualties`,
        rule: 'B.3',
      },
    ],
  };
}
