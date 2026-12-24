/** Syujet ma'lumotlari. Syujet o'yin hisobini faqat o'qiydi: yer, askar, oltin yoki raqib qaroriga ta'sir qilmaydi. */

export type Sex = 'm' | 'f';
export type Age = 'young' | 'adult' | 'old';
/** Fe'l: jahldor, mag'rur, ayyor, vazmin, mehribon, dono */
export type Temper = 'fierce' | 'proud' | 'sly' | 'calm' | 'kind' | 'wise';
/** O'sha kecha otangiz yonida bo'lgan odam kim edi */
export type RoleId = 'amaki' | 'aka' | 'opa' | 'vazir' | 'lashkarboshi' | 'ustoz' | 'tabib' | 'xazinachi' | 'ogay' | 'dost';

export interface Ruler {
  name: string;
  nick: string;
  sex: Sex;
  age: Age;
  temper: Temper;
  role: RoleId | null;
  /** Portret nomi, bo'sh bo'lsa portretsiz ko'rinadi */
  face: string;
}

/** Rasm qo'yish mumkin bo'lgan lahzalar */
export type Scene = 'fall' | 'piece' | 'clue' | 'traitor' | 'judge' | 'child' | 'scribe' | 'betrayal' | 'oath' | 'crown' | 'victory' | 'defeat';

/** Gapdagi o'rinbosar: son, boshqa gap yoki nomi hozirgi tilda o'qiladigan narsa (who: "amakingiz Bahrom", ruler: "Bahrom", nation: davlat raqami, town: shahar nomi) */
export type Slot = number | Line | { who: number } | { ruler: number } | { nation: number | number[] } | { town: string } | { years: number };
/** Tilga bog'liq bo'lmagan gap: matn kaliti, u haqida gapirilayotgan davlat va qolgan o'rinbosarlar. tell.ts uni o'qiydi */
export interface Line { k: string; id?: number; v?: Record<string, Slot> }
/** Bir yoki bir necha gap. 1.9 gacha saqlangan o'yinlarda tayyor o'zbekcha matn (string) turadi */
export type Said = string | Line | Line[];

export interface Shard { gem: number; at: number; mine: boolean }
export interface LogLine { t: number; text: Said }

export type ChoiceId = 'judge' | 'avenge' | 'child' | 'name' | 'deal';
export interface Card {
  id: number;
  /** Kim yozyapti: davlat raqami, 0 = solnomachi */
  who: number;
  title?: Said;
  text: Said;
  /** Matn ostidagi kichik izoh */
  foot?: Said;
  scene?: Scene;
  /** Qaror kutilyapti: tugmalari CHOICES da */
  choice?: ChoiceId;
  /** Muhim karta navbatda oldinga o'tadi va eskirib qolmaydi */
  hot: boolean;
  at: number;
}
export interface Word { blame: boolean; who: number }
export type Known = '' | 'clue' | 'guess' | 'confess';
export interface Epilogue { win: boolean; name: Said; lines: Said[] }

export interface StoryState {
  rng: number;
  cast: boolean;
  /** Kirish so'zi o'qilgan */
  intro: boolean;
  old: { father: string; seat: string; scribe: string; fall: number };
  /** davlat raqami -> hukmdor (0 va o'yinchi: null) */
  rulers: (Ruler | null)[];
  /** To'rt guvoh */
  key: number[];
  traitor: number;
  cleared: number[];
  known: Known;
  guessed: number;
  words: Record<number, Word>;
  shards: Shard[];
  chapter: number;
  tier: number;
  /** Munosabat: urush kamaytiradi, sulh va shartnoma oshiradi */
  mood: Record<number, number>;
  wars: Record<number, number>;
  met: number[];
  /** aytilgan gaplar: bir hukmdor bir gapni ikki marta aytmaydi */
  said: Record<string, number>;
  /** hukmdor taqdiri, FATE dagi kaliti: "judge.0", "gone" */
  fate: Record<number, string>;
  deeds: { wars: number; cities: number; vassals: number; pardon: number; exile: number; avenge: number; jail: number; deal: number; child: number; name: number };
  done: string[];
  later: { at: number; what: string; who: number }[];
  queue: Card[];
  card: Card | null;
  nextAt: number;
  idleAt: number;
  nextId: number;
  log: LogLine[];
  end: Epilogue | null;
}

export interface StoryView {
  intro: boolean;
  cast: boolean;
  old: StoryState['old'];
  rulers: (Ruler | null)[];
  key: number[];
  /** Aniqlanmaguncha 0 */
  traitor: number;
  cleared: number[];
  known: Known;
  guessed: number;
  words: Record<number, Word>;
  shards: Shard[];
  chapter: number;
  goal: Said;
  fate: Record<number, string>;
  bond: Record<number, 'friend' | 'foe'>;
  card: Card | null;
  log: LogLine[];
  end: Epilogue | null;
}

export type StoryCommand = { a: 'intro' } | { a: 'close'; id: number } | { a: 'pick'; id: number; n: number } | { a: 'accuse'; who: number };
