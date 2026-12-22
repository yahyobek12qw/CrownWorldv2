/**
 * O'yin sonlari bitta joyda. Rejadagi vaqtinchalik tanlovlar (davomiylik, davr, uslub)
 * o'zgarsa, asosan shu fayl tahrirlanadi.
 */
export const TICK = 0.1; // bitta hisob qadami, o'yin soniyasida

export type SizeId = 'S' | 'M' | 'L';
export const SIZES: Record<SizeId, { w: number; h: number; realms: number; minors: number }> = {
  S: { w: 800, h: 500, realms: 12, minors: 50 },
  M: { w: 1200, h: 750, realms: 20, minors: 110 },
  L: { w: 1536, h: 960, realms: 30, minors: 160 },
};
/** Menyuda davlat va beklik sonini shu oraliqda o'zgartirish mumkin */
export const COUNTS = { realms: [4, 40], minors: [0, 190] } as const;
export interface Counts { realms: number; minors: number }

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
  start: 1000, // yangi shahar aholisi
  capital: 2000,
  growth: 0.0085, // soniyasiga
  trade: 0.5, // shaharga kirib-chiqadigan har savdo yo'li o'sishni shuncha ulushga tezlatadi
  links: 3, // hisobga olinadigan eng ko'p yo'l
  levels: [0, 3000, 8000, 16000], // qishloq, shaharcha, shahar, buyuk shahar
  share: 0.55, // davlat aholisining ko'pi bilan shuncha qismi shaharda yashaydi
  toCap: 0.55, // shahar aholisining shuncha qismi davlat sig'imiga qo'shiladi
  sack: 0.55, // bosib olingan shaharda qoladigan aholi
  ruinBelow: 3500, // shundan kam qolsa, shahar xarobaga aylanadi
  rebuild: 600,
  hold: 90, // qamalga chidam: asosiy + aholidan ulush
  holdPop: 0.04,
  holdWalls: 3,
};

export const BUILDINGS = ['port', 'market', 'walls', 'bridge'] as const;
export type Building = (typeof BUILDINGS)[number];
export const BUILD: Record<Building, { price: number; time: number; pop: number }> = {
  port: { price: 1500, time: 60, pop: 0 },
  market: { price: 1000, time: 45, pop: 0 },
  walls: { price: 2500, time: 80, pop: 10000 },
  bridge: { price: 1200, time: 50, pop: 0 },
};

export const TRADE = {
  reach: 130, // karvon boradigan eng uzoq shahar
  caravan: 1.3, // katak / soniya
  ship: 3,
  base: 30,
  perCell: 0.8,
  perPop: 0.0015,
  guest: 0.4, // boradigan shahar egasining ulushi
  rest: 5,
};

export const WAR = {
  attrition: 0.085, // to'qnashuvda bir katakdagi zichlikning shuncha qismi yo'qoladi
  minFront: 12,
  emptyCost: 0.5,
  emptyDelay: 0.62, // bo'sh tekis katakni egallash vaqti, soniya
  enemyDelay: 1.9,
  militia: 0.035, // qo'shini yo'q yerda ham aholining shuncha qismi himoyaga chiqadi
  retreatTime: 4,
  truce: 60,
  pact: 180,
  offerTime: 45,
  boatSpeed: 5,
  maxBoats: 3,
  beach: 1.6, // desantdan keyin shuncha marta sekinroq siljiydi
  beachTime: 40,
  idle: 90, // shuncha vaqt jang bo'lmasa, urush o'zi so'nadi
};

/** Qo'riqchi: chegarada turadigan qo'shin. bonus: himoyada oddiy askardan necha baravar kuchli */
export const POST = { radius: 15, max: 8, merge: 7, bonus: 2.8, width: 24 };

/**
 * Polklar. att, def: bitta askar nechta oddiy lashkarga teng. good/bad: yer turi (T raqamlari).
 * beats: shu turdagi dushman polkiga qarshi kuchli, u esa bunga qarshi zaif.
 */
export const POLKS = ['spear', 'sword', 'bow', 'light', 'hbow', 'heavy', 'guard', 'siege'] as const;
export type PolkType = (typeof POLKS)[number];
export interface PolkDef { price: number; att: number; def: number; speed: number; siege: number; good: number[]; bad: number[]; beats: PolkType[] }
export const POLK: Record<PolkType, PolkDef> = {
  spear: { price: 200, att: 1.15, def: 1.75, speed: 1, siege: 1, good: [], bad: [], beats: ['light', 'heavy', 'hbow'] },
  sword: { price: 280, att: 1.5, def: 1.4, speed: 1, siege: 1.8, good: [2], bad: [], beats: ['spear', 'siege'] },
  bow: { price: 240, att: 1.25, def: 1.6, speed: 1, siege: 1, good: [8, 6], bad: [], beats: ['spear', 'guard'] },
  light: { price: 320, att: 1.5, def: 1, speed: 1.8, siege: 0.4, good: [3, 1], bad: [2, 5, 6, 7], beats: ['bow', 'siege'] },
  hbow: { price: 380, att: 1.65, def: 1.2, speed: 1.7, siege: 0.4, good: [3, 1, 4], bad: [2, 6, 7], beats: ['sword', 'heavy'] },
  heavy: { price: 550, att: 2.2, def: 1.4, speed: 1.35, siege: 0.6, good: [1, 3], bad: [5, 2, 6, 7], beats: ['sword', 'bow'] },
  guard: { price: 900, att: 2.1, def: 2.2, speed: 1.05, siege: 1.8, good: [], bad: [], beats: ['sword', 'light'] },
  siege: { price: 450, att: 0.6, def: 0.6, speed: 0.75, siege: 8, good: [], bad: [5], beats: [] },
};
/** Polk tajribasi shu chegaralardan oshsa, darajasi ko'tariladi */
export const RANKS = [0, 25, 60, 110];

export const TRAITS = ['wolf', 'steppe', 'careful', 'bold', 'supply', 'breaker', 'loved', 'teacher'] as const;
export type Trait = (typeof TRAITS)[number];
export const TRICKS = ['feint', 'night', 'shield', 'forced', 'sap'] as const;
export type Trick = (typeof TRICKS)[number];
/** Maxsus buyruq necha soniya davom etadi (0 = bir zumda) */
export const TRICK_TIME: Record<Trick, number> = { feint: 14, night: 12, shield: 22, forced: 22, sap: 0 };

export const ARMY = {
  polks: 8, // bitta sarkarda boshqaradigan polklar
  perCity: 2, // har shahar shuncha polkni boqadi
  baseCap: 2,
  share: 0.012, // to'liq polk aholining shuncha qismi
  minSize: 200,
  maxSize: 4000,
  fresh: 0.35, // yangi polk shuncha odam bilan boshlanadi, qolgani asta to'ladi
  refill: 0.025, // soniyasiga
  upkeep: 0.001, // narxining shuncha qismi har soniyada maosh
  speed: 3.2, // katak / soniya
  reach: 9, // shu radiusdagi dushman kataklarini oladi
  cover: 12, // shu radiusdagi yerni himoya qiladi
  width: 26,
  coverWidth: 24,
  spread: 100, // oddiy lashkar kamida shuncha katakka yoyilib turadi
  delay: 1.6,
  loss: 0.5,
  dug: 1.9, // joyida turgan armiya himoyada shuncha kuchliroq
  siege: 0.006, // bitta askar devorga soniyasiga beradigan zarba
  weary: 0.3, // tarkibining shuncha qismi qolsa, o'zi chekinadi
  nearCity: 40, // polk shahardan shu masofagacha tuziladi
  cooldown: 110,
};

/** Ta'minot: shahardan shu masofagacha to'liq, keyin kamayadi. cut: uzilgan bo'lak, sea: faqat dengizdan */
export const SUPPLY = { full: 50, low: 120, floor: 0.7, sea: 0.75, cut: 0.5, wither: 0.01, ring: 60, ringMin: 25 };

/** Bo'ysundirish shartlari */
export const VASSAL = { tribute: 0.3, service: 0.05, max: 5 };

/** Terrain: suv, o'tloq, o'rmon, dasht, cho'l, botqoq, tog', qor, daryo */
export const T = { SEA: 0, GRASS: 1, FOREST: 2, STEPPE: 3, DESERT: 4, SWAMP: 5, MOUNTAIN: 6, SNOW: 7, RIVER: 8 } as const;
export const TERRAIN_COST = [99, 1, 1.25, 1, 1.15, 1.4, 1.6, 1.7, 1.8];
export const FERTILITY = [0, 1.25, 0.8, 0.95, 0.35, 0.55, 0.4, 0.2, 1];

/** Unvonlar: yer ulushi bo'yicha */
export const TIERS = [0, 0.02, 0.06, 0.15];
export const WIN_SHARE = 0.6;

/**
 * gang: o'yinchi shuncha urushda bo'lsa, boshqa davlat unga yangi urush ochmaydi.
 * rest: oxirgi urushdan keyin o'yinchiga tinch vaqt. warn: hujumdan oldin necha soniya qo'shin to'planib, ogohlantirish chiqadi.
 * polks: raqibning bitta armiyasidagi eng ko'p polk.
 */
export const DIFFICULTY = [
  { think: 4.5, nerve: 2.4, onPlayer: 0.35, grace: 300, gang: 1, rest: 240, warn: 50, polks: 3 },
  { think: 3, nerve: 2, onPlayer: 0.8, grace: 180, gang: 1, rest: 150, warn: 40, polks: 5 },
  { think: 2, nerve: 1.75, onPlayer: 1.1, grace: 90, gang: 2, rest: 80, warn: 30, polks: 7 },
  { think: 1.3, nerve: 1.5, onPlayer: 1.4, grace: 45, gang: 2, rest: 40, warn: 22, polks: 8 },
];
