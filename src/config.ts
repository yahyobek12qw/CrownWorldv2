/**
 * O'yin sonlari bitta joyda. Rejadagi vaqtinchalik tanlovlar (davomiylik, davr, uslub)
 * o'zgarsa, asosan shu fayl tahrirlanadi.
 */
export const TICK = 0.1; // bitta hisob qadami, o'yin soniyasida

/**
 * 2.0 qoidalari. Har biri boshqasiga tegmaydi va partiya sozlamasida alohida o'chiriladi (SimOptions.off):
 * o'yinchi yoqmaganini o'chirib solishtiradi. Hammasi o'chiq bo'lsa, hisob aynan 1.9 dagidek ketadi.
 */
export const RULES = ['truce', 'rise', 'memory', 'league', 'march', 'pay', 'supply', 'port'] as const;
export type Rule = (typeof RULES)[number];

export type SizeId = 'S' | 'M' | 'L';
export const SIZES: Record<SizeId, { w: number; h: number; realms: number; minors: number }> = {
  S: { w: 800, h: 500, realms: 12, minors: 50 },
  M: { w: 1200, h: 750, realms: 20, minors: 110 },
  L: { w: 1536, h: 960, realms: 30, minors: 160 },
};
/** Menyuda davlat va beklik sonini shu oraliqda o'zgartirish mumkin */
export const COUNTS = { realms: [4, 40], minors: [0, 190] } as const;
export interface Counts { realms: number; minors: number }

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
  most: 1.35, // qo'shin necha baravar katta bo'lmasin, himoyachi hujumchidan ko'pi bilan shuncha marta ko'p askar yo'qotadi
  minFront: 12,
  lane: [4, 14], // strelka bo'ylab ochiladigan yo'lakning yarim kengligi, katak: eng tor va eng keng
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
  sated: 0.2, // raqibining shuncha yerini olgan davlat to'yadi va sulh so'raydi
  satedTime: 60,
  idle: 90, // shuncha vaqt jang bo'lmasa, urush o'zi so'nadi
};

/** Qo'riqchi: chegarada turadigan qo'shin. bonus: himoyada oddiy askardan necha baravar kuchli */
export const POST = { radius: 15, max: 8, merge: 7, bonus: 2.8, width: 24 };

/**
 * Noyob joylar. Har turda bitta foyda bor, katak kimning yerida bo'lsa, foydasi o'shaniki.
 * clear: shahar bundan yaqin qurilmaydi. start: o'yinchi bundan yaqindan boshlamaydi.
 */
export const SITE_KINDS = ['wonder', 'mine', 'ancient', 'spring', 'iron', 'marble', 'caravan', 'fort', 'horses'] as const;
export type SiteKind = (typeof SITE_KINDS)[number];
export const SITE_COUNT: Record<SizeId, number> = { S: 6, M: 10, L: 14 };
export const SITE = {
  clear: 9, start: 16,
  mine: 4, // oltin / soniya
  ancient: 0.15, // aholi sig'imi
  spring: 0.25, // aholi o'sishi
  iron: 0.3, // askar yig'ilishi
  marble: 0.2, // shahar va bino narxi
  caravan: 0.3, // savdo foydasi
  fort: 0.25, // himoya
  horses: 0.2, // hujum tezligi
  wonder: 0.1, // oltin, aholi sig'imi va askar yig'ilishi
};

/** Sulh hiylasiga qarshi. early: urushni boshlagan tomon shuncha vaqt sulh so'ray olmaydi. anger: yeri olingan tomon shuncha vaqt ko'nmaydi */
export const TRUCE = { early: 60, anger: 120, bound: 180 };

/**
 * Yengilgan o'yinchi. low: yeri eng katta paytidagining va butun quruqlikning shuncha ulushidan kam qolsa, davlat qulayapti.
 * area: qo'zg'olonda qaytadigan yer (eng kattasining ulushi), least va most: quruqlikdagi chegarasi. fill: yangi aholi (sig'imdan ulush),
 * army: uning askari, shield: eski bosqinchilar bilan sulh, times: bir partiyada necha marta mumkin.
 */
export const RISE = { low: 0.2, share: 0.01, wait: 15, area: 0.4, least: 0.008, most: 0.03, folk: 6000, fill: 0.55, army: 0.3, gold: 800, shield: 180, times: 2 };

/** Raqib xotirasi, -1 dan 1 gacha. fade: soniyasiga shuncha unutiladi. near: shartnomadan keyin shuncha vaqt ichida hujum xiyonat sanaladi */
export const MEMORY = { fade: 0.0014, near: 45, war: -0.25, land: -0.45, betray: -0.7, gossip: -0.2, pact: 0.2, ally: 0.4, leave: -0.3 };

/**
 * Kuchayib ketgan davlatga qarshi ittifoq. at: yetakchi (tobelari bilan) quruqlikning shuncha ulushini olsa tuziladi, end: shungacha tushsa tarqaladi.
 * human: o'yinchi yetakchi bo'lsa, daraja bo'yicha boshqa chegara va a'zolar soni. nerve: birlashgan kuchi yetakchinikining shuncha qismiga yetsa boshlanadi. warn: tuzilgandan urushgacha, last: eng uzoq muddat, rest: keyingisigacha.
 */
export const LEAGUE = { at: 0.28, end: 0.2, human: [0.38, 0.33, 0.28, 0.25], crew: [2, 2, 3, 4], most: 5, nerve: 0.7, warn: 45, last: 420, rest: 240 };

/** Urushga yurish (egasiz yer darhol egallanadi): tekis yerda soniyasiga shuncha katak, karvon yo'lida ikki baravar tez. reach: askar ko'pi bilan shuncha katak naridan yig'iladi. least: bundan qisqa yo'lda darhol yetadi */
export const MARCH = { speed: 12, reach: 45, least: 1.2, far: 90000 };
/** Askar maoshi, bir askarga soniyasiga oltin. Uydagi qo'shin haqini soliq qoplaydi, qimmati yurish (field). desert: xazina bo'sh bo'lsa, soniyasiga shuncha qismi tarqaladi */
export const PAY = { home: 0.0001, field: 0.0005, desert: 0.01 };
/** O'ralib qolgan qo'shin: grace soniyadan keyin soniyasiga shuncha qismi kamayadi. escape: qurshovdan chiqish vaqti */
export const SUPPLY = { every: 4, grace: 10, starve: 0.015, escape: 20 };
/** Portsiz faqat qayiq: raft askar. Har port bitta karvon kemaga hold askar qo'shadi, bir askar yo'li fare oltin */
export const SHIP = { raft: 600, hold: 6000, fare: 0.03 };

/** Bo'ysundirish shartlari */
export const VASSAL = { tribute: 0.3, service: 0.05, max: 5 };

/** Terrain: suv, o'tloq, o'rmon, dasht, cho'l, botqoq, tog', qor, daryo */
export const T = { SEA: 0, GRASS: 1, FOREST: 2, STEPPE: 3, DESERT: 4, SWAMP: 5, MOUNTAIN: 6, SNOW: 7, RIVER: 8 } as const;
export const TERRAIN_COST = [99, 1, 1.25, 1, 1.15, 1.4, 1.6, 1.7, 1.8];
export const FERTILITY = [0, 1.25, 0.8, 0.95, 0.35, 0.55, 0.4, 0.2, 1];

/** Unvonlar: yer ulushi bo'yicha */
export const TIERS = [0, 0.02, 0.06, 0.15];
export const WIN_SHARE = 0.6;
/** Raqib tobelari bilan birga yerning shuncha ulushini olsa, o'yinchi ogohlantiriladi. slack: shuncha qaytib, yana o'ssa, yana aytiladi */
export const REIGN = { warn: [0.4, 0.5], slack: 0.05 };

/**
 * rival: raqib aholisi, sig'imi, oltini va askar yig'ishi shu marta sekin. Past darajada oddiy odam ortda qolib ketmasligi uchun.
 * gang: o'yinchi shuncha urushda bo'lsa, boshqa davlat unga yangi urush ochmaydi.
 * rest: oxirgi urushdan keyin o'yinchiga tinch vaqt. warn: hujumdan oldin necha soniya qo'shin to'planib, ogohlantirish chiqadi.
 * greed: o'yinchi yerining shuncha ulushini olgan raqib to'xtaydi, askarini qaytaradi va sulh taklif qiladi.
 */
export const DIFFICULTY = [
  { rival: 0.8, think: 4.5, nerve: 2.4, onPlayer: 0.35, grace: 300, gang: 1, rest: 240, warn: 50, greed: 0.12 },
  { rival: 0.95, think: 3, nerve: 2, onPlayer: 0.8, grace: 180, gang: 1, rest: 150, warn: 40, greed: 0.2 },
  { rival: 1, think: 2, nerve: 1.75, onPlayer: 1.1, grace: 90, gang: 2, rest: 80, warn: 30, greed: 0.35 },
  { rival: 1, think: 1.3, nerve: 1.5, onPlayer: 1.4, grace: 45, gang: 2, rest: 40, warn: 22, greed: 0.6 },
];
