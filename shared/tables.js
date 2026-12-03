// Transcribed from rules/tables; shared/test/wiki-data.test.mjs checks it against the wiki.

export const WINDS = ['Slight breeze', 'Light breeze', 'Gentle breeze', 'Moderate breeze', 'Fresh breeze', 'Gale'];

// One row per wind level, columns QR, Ru, RN, B, D (mm per turn, fighting sail, 1/1200).
export const SPEED_CHARTS = [
  {
    title: '1st and 2nd rates',
    rows: [
      [90, 73, 68, 46, 18],
      [181, 145, 135, 90, 36],
      [247, 200, 186, 124, 50],
      [318, 253, 240, 158, 64],
      [453, 363, 340, 228, 90],
      [272, 218, 206, 136, 55],
    ],
  },
  {
    title: '3rd rates',
    rows: [
      [101, 80, 77, 50, 21],
      [203, 163, 152, 101, 40],
      [272, 218, 206, 136, 55],
      [340, 272, 256, 172, 68],
      [475, 380, 358, 240, 95],
      [272, 218, 206, 136, 55],
    ],
  },
  {
    title: '4th rates',
    rows: [
      [114, 90, 86, 58, 24],
      [228, 181, 173, 117, 46],
      [296, 235, 223, 149, 61],
      [363, 290, 272, 181, 73],
      [499, 395, 374, 250, 105],
      [250, 200, 189, 127, 50],
    ],
  },
  {
    title: 'American 4th rates (large frigates)',
    rows: [
      [136, 108, 104, 70, 28],
      [274, 218, 206, 139, 56],
      [354, 283, 266, 179, 71],
      [434, 346, 326, 218, 87],
      [599, 474, 450, 299, 126],
      [299, 238, 226, 152, 61],
    ],
  },
  {
    title: '5th and 6th rates',
    rows: [
      [225, 178, 172, 114, 47],
      [268, 212, 201, 136, 56],
      [389, 308, 295, 198, 81],
      [485, 383, 367, 247, 102],
      [586, 462, 443, 299, 124],
      [268, 212, 201, 136, 56],
    ],
  },
  {
    title: 'Sloops (corvettes) and xebecs',
    rows: [
      [207, 164, 157, 105, 43],
      [268, 212, 201, 136, 56],
      [451, 357, 340, 229, 95],
      [586, 462, 441, 299, 124],
      [537, 425, 406, 272, 112],
      [244, 192, 184, 124, 50],
    ],
  },
  {
    title: 'Brigs, snows, pojamas, gondolas, ketches, galleys, polaccas',
    rows: [
      [104, 81, 78, 53, 22],
      [138, 110, 104, 70, 30],
      [229, 181, 173, 114, 49],
      [320, 250, 240, 160, 70],
      [456, 364, 342, 229, 92],
      [92, 73, 70, 47, 18],
    ],
  },
  {
    title: 'Trabacolos, baghalahs, dhows, schooners, luggers, cutters, gunboats, galivats, proas, batils, colonial trade sloops',
    rows: [
      [244, 192, 183, 124, 50],
      [327, 259, 247, 167, 70],
      [389, 308, 295, 198, 81],
      [451, 357, 340, 229, 95],
      [537, 425, 406, 274, 112],
      [207, 164, 157, 105, 44],
    ],
  },
];

// Upper limit of each range band in cm: Close, Medium, Long, Extreme (point blank is always 0–2).
export const LONG_GUN_RANGES = [
  ['48#, 42#, 36#', 23, 41, 63, 150],
  ['32#, 30#, 29#, 26#', 23, 43, 66, 158],
  ['24#', 23, 52, 79, 188],
  ['18#', 25, 54, 82, 195],
  ['12#', 20, 40, 60, 143],
  ['9#, 8#, 6#, 4#', 19, 37, 57, 135],
  ['3#', 8, 21, 40, 75],
];

export const CARRONADE_RANGES = [
  ['68#c', 14, 23, 35, 94],
  ['42#c', 14, 21, 32, 86],
  ['36#c, 32#c', 10, 20, 30, 83],
  ['24#c', 13, 19, 29, 79],
  ['18#c', 14, 18, 27, 75],
  ['12#c', 10, 17, 26, 68],
];

export const ALTERNATE_RANGES = [
  ['48# long', 25, 55, 85, 200],
  ['42# long', 25, 54, 83, 197],
  ['36-livre long (= 38#)', 24, 53, 82, 193],
  ['36# long', 24, 52, 80, 190],
  ['32# long', 23, 50, 77, 183],
  ['30# long', 23, 49, 75, 180],
  ['29# long', 23, 49, 75, 178],
  ['24# long', 22, 46, 70, 168],
  ['18# long', 20, 40, 62, 148],
  ['12# long', 18, 36, 55, 130],
  ['9# long', 17, 33, 50, 120],
  ['8# long', 16, 32, 48, 115],
  ['6# long', 15, 30, 45, 108],
  ['4# long', 14, 28, 42, 100],
  ['3# long', 13, 26, 39, 93],
  ['½# swivel', 8, 15, 23, 54],
  ['68# carronade', 14, 23, 35, 94],
  ['42# carronade', 14, 21, 32, 86],
  ['36# carronade', 12, 20, 31, 84],
  ['32# carronade', 10, 20, 30, 83],
  ['24# carronade', 9, 18, 27, 75],
  ['18# carronade', 8, 16, 24, 68],
  ['12# carronade', 7, 14, 21, 60],
];

export const HOWITZER_RANGE = ['Howitzer', 22, 45, 68, 162];

export const FLEET_RANGES = [
  ['Long guns', 19, 37, 57, 135],
  ['Carronades', 13, 20, 30, 81],
];

// Turning points, sails, minimum depth (fathoms), grapple rank (Z.2.3), volley dice (Z.7.4).
export const SHIP_CLASSES = [
  { name: '1st rate', turn: 3, sails: 10, depth: '5', rank: 1, volley: '3d6' },
  { name: '2nd rate', turn: 4, sails: 10, depth: '4½', rank: 1, volley: '3d6' },
  { name: '3rd rate', turn: 5, sails: 10, depth: '4', rank: 2, volley: '3d6' },
  { name: '4th rate', turn: 6, sails: 10, depth: '3½', rank: 3, volley: '2d6' },
  { name: 'Large frigate, razee', turn: 7, sails: 10, depth: '–', rank: 4, volley: '2d6' },
  { name: '5th rate', turn: 8, sails: 10, depth: '3', rank: 5, volley: '1d6' },
  { name: '6th rate', turn: 9, sails: 10, depth: '2½', rank: 5, volley: '1d6' },
  { name: 'Sloop, corvette', turn: 9, sails: 10, depth: '2', rank: 6, volley: '–' },
  { name: 'Brig / snow', turn: 9, sails: '7 / 8', depth: '2 / –', rank: 7, volley: '1d3' },
  { name: 'Xebec', turn: 9, sails: 4, depth: '–', rank: 8, volley: '1d3' },
  { name: 'Schooner', turn: 10, sails: '4–5', depth: '1½', rank: 8, volley: '1d3' },
  { name: 'Cutter', turn: 10, sails: 4, depth: '1½', rank: 8, volley: '1d3' },
  { name: 'Gunboat', turn: 10, sails: 1, depth: '1', rank: 8, volley: '1d3' },
];

// Turning arcs (D.2.5): the arcs from tightest to widest, with their radius in mm at 1/1200.
export const ARCS = [
  ['A', 22], ['B', 28], ['C', 35], ['D', 45], ['E', 56], ['F', 71], ['G', 89], ['H', 112], ['I', 141], ['J', 178], ['K', 224],
];

export const MAX_ARC_POINTS = 10;

/** Distance used by a turn of `points` round an arc of `radius`, to the nearest unit (32 points to the circle). */
export const arcLength = (points, radius) => Math.round((points * Math.PI * radius) / 16);

// Base arc by row of the turning-points table (D.2.1): classes, turning points, arc.
export const BASE_ARCS = [
  ['1st and 2nd rates', '3–4', 'H'],
  ['3rd and 4th rates', '5–6', 'G'],
  ['Large frigates, razees, 5th rates, hemenas', '7–8', 'F'],
  ['6th rates', '9', 'F'],
  ['Sloops, xebecs, turumas, udemas, brigs, snows', '9', 'E'],
  ['All others', '10', 'B'],
];

const SIXTH_RATE = '6th rate';

/** The base arc of a class, from its name and its turning points (D.2.1). */
export function baseArc(className, turningPoints) {
  if (turningPoints <= 4) return 'H';
  if (turningPoints <= 6) return 'G';
  if (turningPoints <= 8 || className === SIXTH_RATE) return 'F';
  return turningPoints === 9 ? 'E' : 'B';
}

// Letters added to the base arc, in the order of the wiki's shift table; a lost rudder makes it the widest arc.
export const ARC_SHIFTS = {
  towardsWind: -1,
  awayFromWind: 1,
  barelyMakingWay: 2,
  wheelLost: 2,
  headCanvasLostTurningAway: 3,
  afterCanvasLostTurningTowards: 2,
};

// Share of the speed lost per point turned towards the wind and away from it.
export const ARC_TURN_COST = { towardsWind: 0.05, awayFromWind: 0.025 };
