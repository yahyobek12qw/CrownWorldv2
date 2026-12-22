import type { NoteCode } from '../sim/sim';
import type { SizeId, WorldType } from '../config';

export const TIER = ['Beklik', 'Xonlik', 'Saltanat', 'Imperiya'];
export const WORLD: Record<WorldType | 'random', string> = {
  random: 'Tasodifiy', continent: "Yaxlit qit'a", twin: "Ikki qit'a", archipelago: 'Arxipelag', innersea: 'Ichki dengiz', ring: "Tog' halqasi", valley: 'Daryo vodiysi',
};
export const SIZE: Record<SizeId, string> = { S: 'Kichik', M: "O'rta", L: 'Katta' };
export const DIFF = ['Oson', "O'rta", 'Qiyin', 'Juda qiyin'];
export const TERRAIN = ['Dengiz', "O'tloq", "O'rmon", 'Dasht', "Cho'l", 'Botqoq', "Tog'", 'Qorli yer', 'Daryo'];
export const NOTE: Record<NoteCode, string> = {
  sea: 'Bu yer suv. Quruqlikni bosing.',
  own: "Bu sizning yeringiz. Bo'sh yer yoki qo'shni davlatni bosing.",
  pact: "Shartnoma kuchda: hozir hujum qilib bo'lmaydi.",
  noTroops: "Tayyor askar yetarli emas. Qo'shin to'planishini kuting.",
  noWay: "Bu yerga yo'l yo'q.",
  boats: "Bir vaqtda ko'pi bilan 3 ta kema yuborish mumkin.",
  poor: 'Oltin yetmaydi.',
  cityNear: 'Boshqa shaharga juda yaqin.',
  cityLand: "Shahar o'z yeringizdagi tekis joyga quriladi.",
  taken: "Bu yer band. Bo'sh joyni tanlang.",
  sailing: "Askarlar kemada yo'lga chiqdi.",
};
export const HELP: [string, string][] = [
  ['Hujum', "Bo'sh yer yoki dushman yerini bosing. Askar chegara bo'ylab siljib, katak-katak oladi."],
  ['Askar ulushi', "Pastdagi qizil chiziqda tayyor askarning necha foizi ketishini tanlang (yoki 1–9, 0 tugmalari)."],
  ["Yana kuch qo'shish", "O'sha yerni yana bosing. Front oxirgi bosilgan tomonga tezroq suriladi."],
  ['Dengiz orqali', "Orol yoki narigi qirg'oqni bossangiz, askar kemada boradi."],
  ['Davlat oynasi', "Tinch davlatni bosing yoki istalgan davlatni o'ng tugma bilan bosing (telefonda bosib turing)."],
  ['Shahar', "Pastdagi uy tugmasini, keyin o'z yeringizni bosing. Shahar aholi sig'imi va oltin beradi."],
  ['Yer turi', "O'rmon, botqoq, tog' va daryodan o'tish qimmatroq. Shahar atrofi kuchli himoyalangan."],
  ['Xarita', "Sudrab suring, g'ildirak bilan yaqinlashtiring. WASD ham ishlaydi. Bo'sh joy tugmasi: pauza."],
];
export const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
