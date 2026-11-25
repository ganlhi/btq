// Per-nation data: gunnery modifiers (F.9.1, U.1, P.10.5, P.5), boarding factors (Z.10),
// boats (N.2) and oared vessels (R.17). Boat counts run 1st rate to unrated.

export const NBCF_TABLES = {
  us: [['76+', 2], ['56–75', 3], ['26–55', 6], ['1–25', 12]],
  gb: [['82+', 3], ['34–81', 6], ['25–33', 9], ['1–24', 12]],
  fr: [['82+', 9], ['73–81', 15], ['37–72', 18], ['1–36', 39]],
  es: [['84+', 9], ['67–83', 24], ['50–66', 30], ['1–49', 45]],
  baltic: [['82+', 6], ['34–81', 9], ['25–33', 11], ['1–24', 18]],
  other: [['81+', 15], ['61–80', 30], ['41–60', 39], ['1–40', 45]],
};

const BALTIC_BOATS = ['14', '–', '11', '7', '5', '3', '–'];
const FRENCH_BOATS = ['17', '–', '13', '8', '6', '4', '–'];
const IBERIAN_BOATS = ['17', '–', '13', '8', '6', '4', '–'];

const FRENCH_OARS =
  'corvette, brig 117/20, schooner 90/16, lugger 135/16, xebec 180/20, bomb ketch 117/16, cutter 171/12, gunboat 225/16';
const SPANISH_OARS =
  'corvette, brig 117/20, xebec 180/20, galley 279/30, gunboat 153/22, bomb ketch 117/16';
const NORDIC_OARS =
  'brig 117/20, gunsloop 279/30, gunyawl 189/22, kaik (Danish) 255/32, turuma 231/38, hemena 202/40, udema 216/36, schooner, bomb ketch 117/16, pojama 189/32';

export const NATIONS = [
  {
    id: 'gb', name: 'Great Britain',
    napoleonic: [['Royal Navy, Bombay Marine', '1.0'], ['Mail packets 1812–15', '0.44']],
    revolution: '1.0', fleet: '1.0', shortTurn: '0.50', boarding: 'gb', boats: ['15', '13', '10', '6', '5', '–', '–'],
    oars: 'sloop 117/20, brig, snow 90/20, schooner 117/20, bomb ketch 117/16, cutter 171/16, gunboat 225/12',
    experienced: true, experiencedInRevolution: true, specialCaptain: ['Broke, Shannon 1813', '1.14'],
  },
  {
    id: 'fr', name: 'France',
    napoleonic: [
      ['Royal Navy 1778–91', '0.91'], ['Republican Navy 1792–1801', '0.38'], ['Imperial Navy 1803–15', '0.58'],
      ['Privateers 1792–1801', '0.34'], ['Privateers 1803–15', '0.59'],
    ],
    revolution: '0.91', fleet: '0.75', boarding: 'fr', revolutionBoarding: 'gb', boats: FRENCH_BOATS, oars: FRENCH_OARS,
  },
  {
    id: 'es', name: 'Spain',
    napoleonic: [
      ['Navy 1775–83', '0.36'], ['Navy 1792–1801', '0.41'], ['Navy 1803–15', '0.48'],
      ['Privateers 1792–1801', '0.38'], ['Privateers 1803–15', '0.44'],
    ],
    revolution: '0.36', fleet: '0.45', boarding: 'es', boats: IBERIAN_BOATS, oars: SPANISH_OARS,
  },
  {
    id: 'us', name: 'United States',
    napoleonic: [['Continental Navy 1775–83', '0.5'], ['Navy 1798–1811', '0.9'], ['Navy 1812–15', '1.0']],
    revolution: '0.5', fleet: '1.15', shortTurn: '0.575', boarding: 'us', revolutionBoarding: 'gb',
    boats: ['–', '–', '13', '8', '6', '4', '3'],
    oars: 'sloop (16 guns), brig 117/20, schooner 135/20, bomb ketch 90/16, gondola 225/16, trig. sloop 135/20, gunboat 153/22',
    experienced: true, specialCaptain: ['Lawrence, Chesapeake 1813', '0.90'],
  },
  {
    id: 'nl', name: 'Holland',
    napoleonic: [['United Provinces 1780–95', '1.0'], ['Batavia 1796–1801', '0.43'], ['Batavia 1803–14', '0.49']],
    revolution: '1.0', fleet: '1.0', boarding: 'fr', revolutionBoarding: 'gb',
    boats: ['–', '–', '8', '5', '4', '3', '2'], oars: 'brig 117/20, gunboat 144/16', experiencedInRevolution: true,
  },
  {
    id: 'pt', name: 'Portugal',
    napoleonic: [['1775–1801', '0.24'], ['1803–15', '0.37']],
    revolution: '0.24', fleet: '0.45', boarding: 'es', boats: IBERIAN_BOATS,
  },
  {
    id: 'dk', name: 'Denmark',
    napoleonic: [['1801', '0.65'], ['1807', '0.76']],
    revolution: '0.90', fleet: '0.55', boarding: 'baltic', boats: BALTIC_BOATS, oars: NORDIC_OARS,
  },
  {
    id: 'se', name: 'Sweden',
    napoleonic: [['1788–1801', '0.46'], ['1803–15', '0.54']],
    revolution: '0.90', fleet: '0.55', boarding: 'baltic', boats: BALTIC_BOATS, oars: NORDIC_OARS,
  },
  {
    id: 'ru', name: 'Russia',
    napoleonic: [['1788–1801', '0.44'], ['1803–15', '0.51']],
    revolution: '0.45', fleet: '0.50', boarding: 'baltic', boats: BALTIC_BOATS,
    oars: 'brig 117/20, xebec 90/20, gunsloop 279/30, gunyawl 189/28, galley 333/44, kaik 153/22, hemena 202/40, schooner, bomb ketch 117/16, doublesloop 180/20',
  },
  {
    id: 'at', name: 'Austria',
    napoleonic: [['Hapsburg Empire', '0.42']],
    revolution: '0.42', fleet: '0.35', boarding: 'other',
  },
  {
    id: 'it', name: 'Italian states',
    napoleonic: [
      ['Italy 1803–15', '0.45'], ['Naples 1806–15', '0.40'], ['Sardinia 1792–1801', '0.41'], ['Sardinia 1803–15', '0.48'],
      ['Two Sicilies 1792–1801', '0.40'], ['Two Sicilies 1803–15', '0.47'], ['Liguria', '0.27'], ['Venice 1792–97', '0.45'],
    ],
    revolution: '0.10', fleet: '0.35', boarding: 'other',
    boats: FRENCH_BOATS,
    oars: 'Venice: as France. Naples: as Spain',
  },
  {
    id: 'islamic', name: 'Islamic powers',
    napoleonic: [['Ottoman Empire 1792–1815', '0.15'], ['Others: no 2025 value (older tables)', '0.10']],
    revolution: '0.10', fleet: '0.10', boarding: 'other', boats: FRENCH_BOATS,
    oars: 'brig, polacre, sangardo, dhow 117/20, schooner 117/16, gunboat 189/28, galley 225/28, baghalah 225/20, galivat, proa, batil 225/16. Turkey: as France',
  },
];
