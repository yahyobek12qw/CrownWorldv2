import type { NoteCode, OfferKind } from '../sim/sim';
import type { Building, SizeId, WorldType } from '../config';

export const TIER = ['Beklik', 'Xonlik', 'Saltanat', 'Imperiya'];
export const WORLD: Record<WorldType | 'random', string> = {
  random: 'Tasodifiy', continent: "Yaxlit qit'a", twin: "Ikki qit'a", archipelago: 'Arxipelag', innersea: 'Ichki dengiz', ring: "Tog' halqasi", valley: 'Daryo vodiysi',
};
export const SIZE: Record<SizeId, string> = { S: 'Kichik', M: "O'rta", L: 'Katta' };
export const DIFF: [string, string][] = [['Navkar', 'Oson'], ['Botir', "O'rta"], ['Bek', 'Qiyin'], ['Sulton', 'Juda qiyin']];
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
  noCoast: "Dengizga chiqish yo'li yo'q.",
  cityBusy: "Bu bino hozir qurilmaydi.",
  vassals: "Bo'ysungan davlatlar soni to'lgan.",
  postOwn: "Qo'riqchi faqat o'z yeringizga qo'yiladi.",
  postMax: "Ko'pi bilan 8 ta qo'riqchi qo'yish mumkin. Keraksizini qaytaring.",
};
export const BUILD_TEXT: Record<Building, [string, string]> = {
  port: ['Port', "Dengiz orqali savdo: bitta savdo kemasi qatnaydi"],
  market: ['Bozor', "Yo'lda yana bitta karvon, shahar kattaroq bo'ladi"],
  walls: ['Devor', 'Qamalga uch baravar uzoqroq chidaydi'],
  bridge: ["Ko'prik", "Daryo ortida ham odam yashaydi: shahar 30% kattaroq bo'ladi"],
};
export const BLOCK_TEXT = { small: 'Aholi kam', noSea: 'Dengiz uzoq', noRiver: "Daryo yo'q", has: 'Qurilgan' };
export const OFFER_TEXT: Record<OfferKind, [string, string]> = {
  peace: ['Sulh', "Urush tugaydi, har kim o'z yerida qoladi."],
  pact: ['Hujum qilmaslik', 'Ikkala davlat 3 daqiqa hujum qilmaydi.'],
  submit: ["Bo'ysunish", "U sizga bo'ysunadi: oltinining 30% i va askarining bir qismi sizniki, urushlari siznikiga ergashadi."],
  demand: ["Bo'ysunish talabi", "Siz unga bo'ysunasiz: oltiningizning 30% ini berasiz, u sizni himoya qiladi. Keyin mustaqillik e'lon qilish mumkin."],
};
export const OFFER_TERMS: Record<OfferKind, string[]> = {
  peace: ['Hamma hujumlar darhol to\'xtaydi', 'Olingan yerlar egasida qoladi', 'Askarlar uyga qaytadi'],
  pact: ['Ikki tomon ham hujum qila olmaydi', 'Muddati 3 daqiqa, keyin o\'zi tugaydi', 'Savdo davom etadi'],
  submit: ['Oltinining 30% i sizga keladi', 'Urushda siz bilan birga jang qiladi', 'Orangizdagi urush tugaydi'],
  demand: ['Oltiningizning 30% i unga ketadi', 'Uning urushlariga qo\'shilasiz', 'Yeringiz o\'zingizda qoladi'],
};
export const ASK_BLOCK = {
  war: 'Avval urushni tugating', peace: "Urush yo'q", pact: 'Shartnoma kuchda', minor: 'Beklik bilan tuzilmaydi', lord: "Tomonlardan biri boshqaga bo'ysungan", full: "Ko'pi bilan 5 ta davlat",
};
export const HELP: [string, string][] = [
  ['Maqsad', "Quruqlikning 60% ini egallagan davlat g'olib bo'ladi. Sizga bo'ysungan davlatlar yeri ham hisobga kiradi."],
  ['Qissa', "Otangizni to'rt guvohdan biri sotgan. Chapdagi kitobni bossangiz, bob, guvohlar va solnoma ochiladi. Maktub va qarorlar faqat hikoyani o'zgartiradi: askar, oltin va yerga ta'sir qilmaydi."],
  ['Hujum', "Bo'sh yer yoki dushman yerini bosing. Askar chegara bo'ylab siljib, katak-katak oladi."],
  ['Askar ulushi', "Pastdagi qizil chiziqda tayyor askarning necha foizi ketishini tanlang (yoki 1–9, 0 tugmalari)."],
  ["Yana kuch qo'shish", "O'sha yerni yana bosing. Front oxirgi bosilgan tomonga tezroq suriladi."],
  ['Dengiz orqali', "Orol yoki narigi qirg'oqni bossangiz, askar kemada boradi."],
  ['Davlat oynasi', "Tinch davlatni bosing yoki istalgan davlatni o'ng tugma bilan bosing (telefonda bosib turing)."],
  ["Qo'riqchi", "Qalqon tugmasini, keyin chegaradagi yeringizni bosing. Tanlangan ulushdagi askar shu yerda turib himoya qiladi. Belgisini bossangiz, kuchaytirish yoki qaytarish mumkin."],
  ['Ogohlantirish', "Raqib hujumdan oldin qo'shin to'playdi: qizil belgi va vaqt chiqadi. Shu paytda qo'riqchi qo'ying, shartnoma taklif qiling yoki kuch to'plang. Kuchingiz yetarli bo'lsa, u fikridan qaytadi."],
  ['Ranglar', "Yashil siz (yoki o'zingiz tanlagan rang), qizil dushman, to'q sariq hujumga tayyorlanayotgan, ko'k ittifoqchi, och rang betaraf. Menyuda hamma davlatni o'z rangida ko'rsatish mumkin."],
  ['Shahar', "Pastdagi uy tugmasini, keyin o'z yeringizni bosing. Shahar aholi sig'imi va oltin beradi. Shaharni bossangiz, bozor, port, devor qurish oynasi ochiladi."],
  ['Savdo', "Karvon va savdo kemalari shaharlar orasida o'zi yuradi, qaytganda oltin olib keladi. Yangi shahar qurilishi bilan eng yaqin shahringizga yo'l oladi, har savdo yo'li shaharni tezroq o'stiradi. Urushda ular to'xtaydi."],
  ['Qamal', "Shahar devori yiqilguncha olinmaydi. Kichik shahar bosib olinsa, xarobaga aylanadi: uni tiklash mumkin."],
  ["Bo'ysundirish", "Kuchsiz davlatdan bo'ysunishni talab qiling: yerini olmasdan oltin va askar olasiz. Uning yeri g'alabaga ham hisoblanadi."],
  ['Yer turi', "O'rmon, botqoq, tog' va daryodan o'tish qimmatroq. Shahar atrofi kuchli himoyalangan."],
  ['Xarita', "Sudrab suring, g'ildirak bilan yaqinlashtiring. WASD ham ishlaydi. H tugmasi yeringizni ko'rsatadi. Bo'sh joy tugmasi: pauza."],
];
export const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
