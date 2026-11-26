// Per-class values from rules/data/ship-types.md (class lookup); test/ship-classes.test.mjs checks them.
// Columns: name, agility (turning points, D.2.1), sails (B.4), rigging (null when the wiki gives none).

const ROWS = [
  ['1st rate', 3, 10, 'square'],
  ['2nd rate', 4, 10, 'square'],
  ['3rd rate', 5, 10, 'square'],
  ['4th rate', 6, 10, 'square'],
  ['Large frigate / razee', 7, 10, 'square'],
  ['5th rate', 8, 10, 'square'],
  ['6th rate', 9, 10, 'square'],
  ['Sloop / corvette', 9, 10, 'square'],
  ['Hemena', 8, 10, 'square'],
  ['Turuma', 9, 10, null],
  ['Xebec', 9, 4, 'lateen'],
  ['Udema', 9, 8, 'bark'],
  ['Brig', 9, 7, 'square'],
  ['Snow', 9, 8, 'square'],
  ['Bomb ketch', 10, 6, 'ketch'],
  ['Pojama', 10, 6, null],
  ['Polacca', 10, 3, 'lateen'],
  ['Galley', 10, 2, 'lateen'],
  ['Gondola', 10, 2, 'square'],
  ['Lugger', 10, 7, 'fore-and-aft'],
  ['Schooner (double topsail)', 10, 5, 'fore-and-aft'],
  ['Schooner (single topsail)', 10, 4, 'fore-and-aft'],
  ['Cutter', 10, 4, 'fore-and-aft'],
  ['Colonial trading sloop', 10, 3, 'fore-and-aft'],
  ['Trabacolo', 10, 3, 'fore-and-aft'],
  ['Baghalah', 10, 2, 'lateen'],
  ['Proa', 10, 2, null],
  ['Batil', 10, 2, 'lateen'],
  ['Pattamar', 10, 2, 'lateen'],
  ['Swedish gunboat', 10, 2, null],
  ['Gunboat', 10, 1, 'fore-and-aft'],
  ['Gunyawl', 10, 1, 'lateen'],
  ['Dhow', 10, 1, 'lateen'],
  ['Galivat', 10, 1, 'fore-and-aft'],
];

export const SHIP_CLASSES = ROWS.map(([name, agility, sails, rigging]) => ({ name, agility, sails, rigging }));

export function shipClass(name) {
  const found = SHIP_CLASSES.find((entry) => entry.name === name);
  if (!found) throw new Error(`Unknown ship class: ${name}`);
  return found;
}

const SHIP_RIG_SAILS = [
  'Jib', 'Fore topgallant', 'Fore topsail', 'Fore course', 'Main topgallant', 'Main topsail', 'Main course',
  'Mizzen topgallant', 'Mizzen topsail', 'Driver',
];
// The brig of E.1.1, the only other plan the wiki names.
const BRIG_SAILS = [
  'Jib', 'Fore topgallant', 'Fore topsail', 'Fore course', 'Main topgallant', 'Main topsail', 'Driver',
];

/** Names of a ship's sails; plans the wiki does not describe are numbered. */
export function sailNames(count) {
  if (count === SHIP_RIG_SAILS.length) return SHIP_RIG_SAILS;
  if (count === BRIG_SAILS.length) return BRIG_SAILS;
  return Array.from({ length: count }, (_, i) => `Sail ${i + 1}`);
}
