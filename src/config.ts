/**
 * O'yin sonlari bitta joyda. Rejadagi vaqtinchalik tanlovlar (davomiylik, davr, uslub)
 * o'zgarsa, asosan shu fayl tahrirlanadi.
 */
export const TICK = 0.1; // bitta hisob qadami, o'yin soniyasida

export type SizeId = 'S' | 'M' | 'L';
export const SIZES: Record<SizeId, { w: number; h: number; realms: number; minors: number }> = {
  S: { w: 640, h: 400, realms: 12, minors: 60 },
  M: { w: 960, h: 600, realms: 20, minors: 100 },
  L: { w: 1344, h: 840, realms: 30, minors: 140 },
};

export const WORLD_TYPES = ['continent', 'twin', 'archipelago', 'innersea', 'ring', 'valley'] as const;
export type WorldType = (typeof WORLD_TYPES)[number];

/** Aholi va lashkar. Videodan o'lchangan sonlarga moslangan. */
export const POP = {
  start: 2200,
  growth: 0.014, // soniyasiga
  smallBoost: 3, // kichik davlat tezroq o'sadi
  smallAt: 3000,
  capBase: 6000,
  capScale: 85, // sig'im = capBase + capScale * unumdorlik^0.7
  capPower: 0.7,
  armyShare: 0.3, // tayyor + urushdagi askar aholining 30% idan oshmaydi
  muster: 0.0085, // soniyasiga aholining shuncha qismi askarga yoziladi
  taken: 0.3, // egallangan yerdagi aholining qancha qismi bizga o'tadi
};

export const GOLD = { start: 500, perPop: 0.00015, perCity: 0.8 };

export const CITY = {
  prices: [750, 1500, 3000, 4500, 6000],
  priceStep: 1500,
  gap: 14, // shaharlar orasidagi eng kam masofa
  growEvery: 100, // soniya
  maxLevel: 4,
  cap: [0, 0, 3000, 6000, 10000],
};

export const WAR = {
  attrition: 0.085, // egallangan har katakda mahalliy zichlikning shuncha qismi yo'qoladi
  minFront: 12,
  emptyDelay: 0.85, // bo'sh tekis katakni egallash vaqti, soniya
  enemyDelay: 1.7,
  militia: 0.035, // qo'shini yo'q yerda ham aholining shuncha qismi himoyaga chiqadi
  retreatTime: 4,
  truce: 60,
  pact: 180,
  offerTime: 45,
  boatSpeed: 5,
  maxBoats: 3,
};

/** Terrain: suv, o'tloq, o'rmon, dasht, cho'l, botqoq, tog', qor, daryo */
export const T = { SEA: 0, GRASS: 1, FOREST: 2, STEPPE: 3, DESERT: 4, SWAMP: 5, MOUNTAIN: 6, SNOW: 7, RIVER: 8 } as const;
export const TERRAIN_COST = [99, 1, 1.25, 1, 1.15, 1.4, 1.6, 1.7, 1.8];
export const FERTILITY = [0, 1.25, 0.8, 0.95, 0.35, 0.55, 0.4, 0.2, 1];

/** Unvonlar: yer ulushi bo'yicha */
export const TIERS = [0, 0.02, 0.06, 0.15];
export const WIN_SHARE = 0.6;

export const DIFFICULTY = [
  { think: 4.5, nerve: 2.4, onPlayer: 0.35, grace: 300 },
  { think: 3, nerve: 2, onPlayer: 0.8, grace: 180 },
  { think: 2, nerve: 1.75, onPlayer: 1.1, grace: 90 },
  { think: 1.3, nerve: 1.5, onPlayer: 1.4, grace: 45 },
];
