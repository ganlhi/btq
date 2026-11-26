// Vessels with oars: speed in mm per game turn and number of oars, by nation (rules/data/oared-vessels.md, R.17).
// Rows: type id, name as printed, speed, oars.

const BRITISH = [
  ['sloop', 'Sloop', 117, 20],
  ['brig', 'Brig, snow', 90, 20],
  ['schooner', 'Schooner', 117, 20],
  ['bombKetch', 'Bomb ketch', 117, 16],
  ['cutter', 'Cutter', 171, 16],
  ['gunboat', 'Gunboat', 225, 12],
];
const FRENCH = [
  ['sloop', 'Corvette', 117, 20],
  ['brig', 'Brig', 117, 20],
  ['schooner', 'Schooner', 90, 16],
  ['lugger', 'Lugger', 135, 16],
  ['xebec', 'Xebec', 180, 20],
  ['bombKetch', 'Bomb ketch', 117, 16],
  ['cutter', 'Cutter', 171, 12],
  ['gunboat', 'Gunboat', 225, 16],
];
const SPANISH = [
  ['sloop', 'Corvette', 117, 20],
  ['brig', 'Brig', 117, 20],
  ['xebec', 'Xebec', 180, 20],
  ['galley', 'Galley', 279, 30],
  ['gunboat', 'Gunboat', 153, 22],
  ['bombKetch', 'Bomb ketch', 117, 16],
];
const AMERICAN = [
  ['sloop', '(16 gun) Sloop', 117, 20],
  ['brig', 'Brig', 117, 20],
  ['schooner', 'Schooner', 135, 20],
  ['bombKetch', 'Bomb ketch', 90, 16],
  ['gondola', 'Gondola', 225, 16],
  ['tradingSloop', 'Trig. sloop', 135, 20],
  ['gunboat', 'Gunboat', 153, 22],
];
const DUTCH = [
  ['brig', 'Brig', 117, 20],
  ['gunboat', 'Gunboat', 144, 16],
];
const NORDIC = [
  ['brig', 'Brig', 117, 20],
  ['gunsloop', 'Gunsloop', 279, 30],
  ['gunyawl', 'Gunyawl', 189, 22],
  ['kaik', 'Kaik (Danish)', 255, 32],
  ['turuma', 'Turuma', 231, 38],
  ['hemena', 'Hemena', 202, 40],
  ['udema', 'Udema', 216, 36],
  ['schooner', 'Schooner', 117, 16],
  ['pojama', 'Pojama', 189, 32],
  ['bombKetch', 'Bomb ketch', 117, 16],
];
const RUSSIAN = [
  ['brig', 'Brig', 117, 20],
  ['gunsloop', 'Gunsloop', 279, 30],
  ['gunyawl', 'Gunyawl', 189, 28],
  ['galley', 'Galley', 333, 44],
  ['kaik', 'Kaik', 153, 22],
  ['hemena', 'Hemena', 202, 40],
  ['xebec', 'Xebec', 90, 20],
  ['schooner', 'Schooner', 117, 16],
  ['doublesloop', 'Doublesloop', 180, 20],
  ['bombKetch', 'Bomb ketch', 117, 16],
];
const ISLAMIC = [
  ['brig', 'Brig', 117, 20],
  ['gunboat', 'Gunboat', 189, 28],
  ['galley', 'Galley', 225, 28],
  ['polacre', 'Polacre', 117, 20],
  ['schooner', 'Schooner', 117, 16],
  ['sangardo', 'Sangardo', 117, 20],
  ['baghalah', 'Baghalah', 225, 20],
  ['dhow', 'Dhow', 117, 20],
  ['galivat', 'Galivat', 225, 16],
  ['proa', 'Proa', 225, 16],
  ['batil', 'Batil', 225, 16],
];

const TABLE_BY_NATION = {
  gb: BRITISH, fr: FRENCH, es: SPANISH, us: AMERICAN, nl: DUTCH, dk: NORDIC, se: NORDIC, ru: RUSSIAN, islamic: ISLAMIC,
};
// R.17 heads its tables "France / Turkey / Venice" and "Spain / Naples": these services use another nation's table.
const TABLE_BY_SERVICE = [[/Ottoman/, FRENCH], [/Venice/, FRENCH], [/Naples/, SPANISH]];

// The R.17 type a class rows as, unless the ship says otherwise with `oaredType`.
const TYPE_BY_CLASS = {
  'Sloop / corvette': 'sloop',
  Brig: 'brig',
  Snow: 'brig',
  'Schooner (double topsail)': 'schooner',
  'Schooner (single topsail)': 'schooner',
  'Bomb ketch': 'bombKetch',
  Cutter: 'cutter',
  Gunboat: 'gunboat',
  Lugger: 'lugger',
  Xebec: 'xebec',
  Galley: 'galley',
  Gondola: 'gondola',
  'Colonial trading sloop': 'tradingSloop',
  Gunyawl: 'gunyawl',
  Turuma: 'turuma',
  Hemena: 'hemena',
  Udema: 'udema',
  Pojama: 'pojama',
  Polacca: 'polacre',
  Baghalah: 'baghalah',
  Dhow: 'dhow',
  Galivat: 'galivat',
  Proa: 'proa',
  Batil: 'batil',
};

/** Value of a ship's `oaredType` for a vessel that carries no oars although her class is listed. */
export const NO_OARS = 'none';

/** The oared types listed for the ship's nation, for a picker: [[type id, name]]. */
export const oaredTypes = (ship) => tableOf(ship).map(([type, name]) => [type, name]);

/**
 * The ship's row of R.17 as { type, name, speed, oars }, or null when she has no oars. Her type is
 * `ship.oaredType` when it is set, the type of her class otherwise.
 */
export function oaredVessel(ship) {
  const type = ship.oaredType ?? TYPE_BY_CLASS[ship.className];
  const row = tableOf(ship).find(([listedType]) => listedType === type);
  if (!row) return null;
  const [, name, speed, oars] = row;
  return { type, name, speed, oars };
}

function tableOf(ship) {
  const byService = TABLE_BY_SERVICE.find(([service]) => service.test(ship.service ?? ''));
  return byService?.[1] ?? TABLE_BY_NATION[ship.nation] ?? [];
}
