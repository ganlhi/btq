import assert from 'node:assert/strict';
import test from 'node:test';
import { performanceRating } from '../js/rules/performance-rating.js';

const BRITISH = { nation: 'gb', service: 'Royal Navy, Bombay Marine' };
const tenGuns = (pounds) => [{ count: 10, pounds, carronade: false, position: 'broadside' }];

// Gunnery Factor = 5 × 10 × 1.0 ÷ 5 = 10; Gunnery Damage Number = 400 ÷ 10 = 40.
const alpha = { ...BRITISH, id: 'alpha', name: 'Alpha', className: 'Brig', tonnage: 200, sails: 7, guns: tenGuns(10) };
// Gunnery Factor = 5 × 20 × 1.0 ÷ 5 = 20; Gunnery Damage Number = 800 ÷ 10 = 80.
const bravo = { ...BRITISH, id: 'bravo', name: 'Bravo', className: 'Brig', tonnage: 400, sails: 7, guns: tenGuns(20) };

const duel = (alphaDamage, bravoDamage) => performanceRating({
  ships: [
    { ship: alpha, state: { hullDamage: alphaDamage.hull, sailDamage: alphaDamage.sail, crewDamage: 500 } },
    { ship: bravo, state: { hullDamage: bravoDamage.hull, sailDamage: bravoDamage.sail, crewDamage: 500 } },
  ],
  firstToSurrenderId: 'alpha',
});

test('the paper duel stops at the last round that does not overshoot the loser\'s real damage (P.7)', () => {
  // Round 1: Alpha takes 5 × 20 = 100, Bravo 5 × 10 = 50. Alpha has lost floor(100 ÷ 40) = 2 guns, Bravo none.
  // Round 2: Alpha takes 100 more (200), Bravo 3 × 10 = 30 (80). Round 3 would bring Alpha to 280 > 250.
  const result = duel({ hull: 200, sail: 50 }, { hull: 100, sail: 20 });
  assert.equal(result.rounds, 2);
  assert.deepEqual(result.modelledDamage, { alpha: 200, bravo: 80 });
  assert.deepEqual(result.actualDamage, { alpha: 250, bravo: 120 });
  // Alpha: (200 ÷ 250) × (120 ÷ 80) = 120%; Bravo: (80 ÷ 120) × (250 ÷ 200) = 83%.
  assert.deepEqual(result.ratings, { alpha: 120, bravo: 83 });
  assert.ok(result.working.every((line) => line.rule === 'P.7'));
});

test('no rating when the paper duel stops before its first round or a ship took no damage (P.7)', () => {
  assert.deepEqual(duel({ hull: 60, sail: 0 }, { hull: 40, sail: 0 }).ratings, { alpha: null, bravo: null });
  assert.equal(duel({ hull: 200, sail: 50 }, { hull: 0, sail: 0 }).ratings.bravo, null);
});

test('a duel in which the loser cannot be hit ends at once (P.7)', () => {
  const unarmed = { ...bravo, guns: [] };
  const result = performanceRating({
    ships: [
      { ship: alpha, state: { hullDamage: 100, sailDamage: 0 } },
      { ship: unarmed, state: { hullDamage: 100, sailDamage: 0 } },
    ],
    firstToSurrenderId: 'alpha',
  });
  assert.equal(result.rounds, 0);
});
