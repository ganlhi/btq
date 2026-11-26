// Dice are never rolled here: a resolver reads the rolls it was given and lists the ones still missing.

const PERCENT = 100;

/** `roll(request)` returns the roll entered for `request.key`, or undefined after noting it as needed. */
export function diceFrom(rolls) {
  const needed = [];
  const roll = (request) => {
    if (rolls[request.key] === undefined) needed.push(request);
    return rolls[request.key];
  };
  return { roll, needed };
}

/**
 * A d100 table sharing 1–100 between `entries` ({ value, name, weight }) in proportion to their weights,
 * as in the gun-type example of B.2: 26, 8 and 4 guns → 1–68, 69–89, 90–100.
 */
export function percentTable(entries) {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let cumulated = 0;
  let from = 1;
  return entries.map(({ value, name, weight }) => {
    cumulated += weight;
    const row = { value, name, from, to: Math.floor((cumulated * PERCENT) / total + 0.5) };
    from = row.to + 1;
    return row;
  });
}

export const readTable = (table, roll) => table.find((row) => roll <= row.to).value;

export const describeTable = (table) => table
  .filter((row) => row.from <= row.to)
  .map((row) => `${row.from}–${row.to} ${row.name}`)
  .join(', ');
