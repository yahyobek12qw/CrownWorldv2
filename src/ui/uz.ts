/** Oynalar va xabarlarning o'zbekcha ro'yxatlari. Inglizchasi en.ts da, tuzilishi bir xil. Ekranda words.ts dagi T orqali o'qiladi */
import type { Deed } from '../sim/league';
import type { NoteCode, OfferKind, Refusal } from '../sim/sim';
import { MEMORY, PAY, POP, RISE, SHIP, SITE, SUPPLY, TRUCE, type Building, type Rule, type SiteKind, type SizeId } from '../config';

export const TIER = ['Beklik', 'Xonlik', 'Saltanat', 'Imperiya'];
export const SIZE: Record<SizeId, string> = { S: 'Kichik', M: "O'rta", L: 'Katta' };
export const DIFF: [string, string, string][] = [
  ['Navkar', 'Oson', "Raqiblar sizdan sekinroq o'sadi va kam hujum qiladi."], ['Botir', "O'rta", "Raqiblar sizdan sal sekinroq o'sadi."],
  ['Bek', 'Qiyin', "Raqiblar sizdek tez o'sadi va ko'proq hujum qiladi."], ['Sulton', 'Juda qiyin', "Raqiblar sizdek tez o'sadi va tinchlik bermaydi."],
];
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
  siteNear: "Noyob joyga juda yaqin. Sal naridan joy tanlang.",
  siteStart: "Noyob joyning ustidan boshlab bo'lmaydi. Uning yonidan joy tanlang.",
  cut: "Bu yer shaharlaringizdan uzilgan, qo'shin yetib bora olmaydi. U yerda shahar quring yoki portdan suzing.",
  postMax: "Ko'pi bilan 8 ta qo'riqchi qo'yish mumkin. Keraksizini qaytaring.",
};
export const BUILD_TEXT: Record<Building, [string, string]> = {
  port: ['Port', "Savdo kemasi qatnaydi, katta qo'shin dengizga chiqadi"],
  market: ['Bozor', "Yo'lda yana bitta karvon, shahar kattaroq bo'ladi"],
  walls: ['Devor', 'Qamalga uch baravar uzoqroq chidaydi'],
  bridge: ["Ko'prik", "Daryo ortida ham odam yashaydi: shahar 30% kattaroq bo'ladi"],
};
const pct = (n: number): string => `${Math.round(n * 100)}%`;
/** Noyob joy: nomi, qisqa foydasi va bir gaplik izohi */
export const SITE_TEXT: Record<SiteKind, [string, string, string]> = {
  wonder: ['Osmon minorasi', `hammasi +${pct(SITE.wonder)}`, `Dunyo mo'jizasi: oltin, aholi sig'imi va askar yig'ilishi +${pct(SITE.wonder)}.`],
  mine: ['Oltin koni', `oltin +${SITE.mine}/s`, `Har soniyada ${SITE.mine} oltin beradi.`],
  ancient: ['Qadimiy shahar', `aholi joyi +${pct(SITE.ancient)}`, `Davlatingizga ${pct(SITE.ancient)} ko'proq odam sig'adi.`],
  spring: ['Shifobaxsh buloq', `aholi o'sishi +${pct(SITE.spring)}`, `Aholi ${pct(SITE.spring)} tezroq ko'payadi.`],
  iron: ['Temir koni', `askar yig'ish +${pct(SITE.iron)}`, `Askar ${pct(SITE.iron)} tezroq to'planadi.`],
  marble: ['Marmar koni', `qurilish −${pct(SITE.marble)}`, `Shahar va binolar ${pct(SITE.marble)} arzonga tushadi.`],
  caravan: ['Karvonsaroy', `savdo +${pct(SITE.caravan)}`, `Karvon va kemalar ${pct(SITE.caravan)} ko'p oltin keltiradi.`],
  fort: ["Qadimiy qal'a", `himoya +${pct(SITE.fort)}`, `Dushman yeringizni ${pct(SITE.fort)} sekinroq oladi va ko'proq askar yo'qotadi.`],
  horses: ["Arg'umoq yaylovi", `hujum tezligi +${pct(SITE.horses)}`, `Hujumingiz ${pct(SITE.horses)} tezroq siljiydi.`],
};
export const BLOCK_TEXT = { small: 'Aholi kam', noSea: 'Dengiz uzoq', noRiver: "Daryo yo'q", has: 'Qurilgan' };
export const OFFER_TEXT: Record<OfferKind, [string, string]> = {
  peace: ['Sulh', "Urush tugaydi, har kim o'z yerida qoladi."],
  pact: ['Hujum qilmaslik', 'Ikkala davlat 3 daqiqa hujum qilmaydi.'],
  submit: ["Bo'ysunish", "U sizga bo'ysunadi: oltinining 30% i va askarining bir qismi sizniki, urushlari siznikiga ergashadi."],
  demand: ["Bo'ysunish talabi", "Siz unga bo'ysunasiz: oltiningizning 30% ini berasiz, u sizni himoya qiladi. Keyin mustaqillik e'lon qilish mumkin."],
  league: ['Ittifoq', "Kuchayib ketgan davlatga qarshi birga urush ochasiz. Ittifoqdoshlar bir-biriga tegmaydi."],
};
export const OFFER_TERMS: Record<OfferKind, string[]> = {
  peace: ['Hamma hujumlar darhol to\'xtaydi', 'Olingan yerlar egasida qoladi', 'Askarlar uyga qaytadi'],
  pact: ['Ikki tomon ham hujum qila olmaydi', 'Muddati 3 daqiqa, keyin o\'zi tugaydi', 'Savdo davom etadi'],
  submit: ['Oltinining 30% i sizga keladi', 'Urushda siz bilan birga jang qiladi', 'Orangizdagi urush tugaydi'],
  demand: ['Oltiningizning 30% i unga ketadi', 'Uning urushlariga qo\'shilasiz', 'Yeringiz o\'zingizda qoladi'],
  league: ['Hammangiz bir vaqtda urush ochasiz', 'Ittifoqdoshlar orasidagi urushlar tugaydi', 'Yolg\'iz sulh qilib ketsangiz, ular buni eslab qoladi'],
};
/** Sulh yoki shartnomani nega rad etdi */
export const REFUSED_WHY: Record<Refusal, string> = { angry: "Ko'nmadi: yo'qotgan yeri uchun qasos olmoqchi", league: "Ko'nmadi: ittifoqdoshlarini tashlab ketmaydi", trust: "Ko'nmadi: so'zingizga ishonmaydi" };
/** Hukmdor siz haqingizda nimani eslaydi */
export const DEED_TEXT: Record<Deed, string> = {
  betray: "Shartnomani buzganingizni eslaydi", gossip: "Boshqaga xiyonat qilganingizni bilib, ishonmaydi", war: "Unga urush ochganingizni eslaydi", land: "Yerini olganingizni unutmagan",
  pact: "So'zingizda turganingizni qadrlaydi", ally: "Birga jang qilganingizni eslaydi", leave: "Ittifoqni tashlab ketganingizni eslaydi",
};
/** Sinab ko'riladigan yangi qoidalar: menyuda va pauzada bittalab o'chiriladi */
export const RULE_TEXT: [string, [Rule, string, string][]][] = [
  ['Sulh', [['truce', 'Sulh hiylasi yopiq', `Urushni boshlagan tomon ${TRUCE.early} soniya sulh so'ray olmaydi, yeri olingan raqib darhol ko'nmaydi. Bo'ysungan davlat ${TRUCE.bound / 60} daqiqa mustaqil bo'la olmaydi.`]]],
  ["Mag'lubiyat", [['rise', "Qo'zg'olon", "Davlatingiz qulasa, eski yurtingizda yangidan boshlaysiz yoki taslim bo'lasiz. Yeri kichik o'yinchida ham qissa davom etadi."]]],
  ['Raqiblar', [['memory', 'Xotira', "Raqiblar xiyonat, urush va yaxshilikni eslaydi. Hujum qilmaslik shartnomasini buzish mumkin, lekin buni hamma eslab qoladi."], ['league', 'Ittifoq', "Juda kuchayib ketgan davlatga qarshi qolganlar birlashadi. Bu siz ham bo'lishingiz mumkin."]]],
  ["Qo'shin", [['march', "Yo'l vaqti", "Urushga askar shahar tomondan yurib boradi: karvon yo'lida tezroq, tog' va o'rmonda sekinroq. Bo'sh yer esa darhol egallanadi."], ['pay', 'Maosh', "Yurishdagi askar oltin yeydi. Xazina bo'shasa, askar tarqaladi."],
    ['supply', 'Oziq', `Shaharlaridan uzilib, o'ralib qolgan qo'shin ${SUPPLY.grace} soniyadan keyin kamaya boshlaydi.`], ['port', 'Port', `Portsiz bir safarda faqat ${SHIP.raft} askar suzadi, katta qo'shinga port kerak.`]]],
];
export const ASK_BLOCK = {
  war: 'Avval urushni tugating', peace: "Urush yo'q", pact: 'Shartnoma kuchda', minor: 'Beklik bilan tuzilmaydi', lord: "Tomonlardan biri boshqaga bo'ysungan", full: "Ko'pi bilan 5 ta davlat",
};
export const HELP: [string, string][] = [
  ['Maqsad', "Quruqlikning 60% ini egallagan davlat g'olib bo'ladi. Bo'ysungan davlatlar yeri ham hukmdorining hisobiga kiradi: siznikiga ham, raqibnikiga ham. Raqib 40% va 50% ga yetganda o'yin ogohlantiradi."],
  ['Hujum', "Bo'sh yer yoki dushman yerini bosing. Askar chegara bo'ylab siljib, katak-katak oladi. Dushman yeriga avval yurib borishi kerak."],
  ["Yo'l va oziq", `Askar frontga yurib boradi: karvon yo'lida tezroq, tog' va o'rmonda sekinroq. Qo'shin turgan yer shaharlaringizdan uzilib qolsa, ${SUPPLY.grace} soniyadan keyin och qolib kamaya boshlaydi. Dushman qo'shinini ham shunday o'rab olish mumkin. Dengiz bo'yidagi qo'shinni portingiz boqadi.`],
  ['Maosh', `Uydagi askar arzon, yurishdagi har ming askar soniyasiga ${(PAY.field * 1000).toFixed(1)} oltin yeydi. Xazina bo'shasa, askar tarqala boshlaydi. Oltin yonidagi son maosh ayirilgandan keyin qolgan foydani ko'rsatadi.`],
  ['Strelka', "Chegarangizdan dushman yoki bo'sh yer tomonga torting (telefonda yeringizni bosib turib torting): askar strelka bo'ylab yorib boradi. Jangdagi qo'shindan yoki uning strelkasi uchidan tortsangiz, o'sha qo'shin yangi tomonga buriladi. Yangi strelkani o'z yeringizga qaytarib qo'yib yuborsangiz, bekor bo'ladi. Chegara yonida xaritani surish uchun sichqonchaning o'ng tugmasidan foydalaning."],
  ["Qo'shinni qaytarish", "Xaritada qo'shiningiz yoki kemangiz soni yonidagi × belgisini, yoki ro'yxatdagi \"Qaytarish\" tugmasini bosing: askar uyga qaytadi. Jangdagi qo'shindan o'z yeringizga strelka tortsangiz ham bo'ladi. Olingan yer sizda qoladi, urushni tugatish uchun esa sulh so'rang."],
  ['Askar ulushi', "Sahifadagi qizil chiziqda tayyor askarning necha foizi ketishini tanlang (yoki 1–9, 0 tugmalari)."],
  ["Qo'shin chegarasi", `Har davlatda qo'shin aholining ${pct(POP.armyShare)} idan oshmaydi, raqiblarda ham shunday. Frontdagi askar ham shu hisobga kiradi, o'lgan askar esa aholini kamaytiradi. Ko'proq askar uchun aholini oshiring: yer oling va shahar quring. Raqib qo'shinining soni uning oynasida yozilgan.`],
  ['Noyob joylar', "Xaritadagi dumaloq belgilar: oltin koni, qadimiy shahar va boshqalar. Shu joy yeringiz ichida tursa, foydasi doim sizniki, hech narsa qurish kerak emas. Qo'ldan ketsa, foydasi ham ketadi. Raqiblar ham ular uchun kurashadi."],
  ['Shahar', "\"Shahar\" tugmasini, keyin o'z yeringizni bosing. Shahar aholi sig'imi va oltin beradi. Har keyingi shahar qimmatroq, narx raqiblarga ham xuddi shunday. Shaharni bossangiz, bozor, port, devor qurish oynasi ochiladi."],
  ['Qissa', "Otangizni to'rt guvohdan biri sotgan. Yon sahifa pastidagi bob nomini bossangiz (telefonda avval sahifani oching), guvohlar va solnoma ochiladi. Maktub va qarorlar faqat hikoyani o'zgartiradi: askar, oltin va yerga ta'sir qilmaydi."],
  ["Yana kuch qo'shish", "O'sha yerni yana bosing. Front oxirgi bosilgan tomonga tezroq suriladi."],
  ['Mudofaa', "Uydagi tayyor askar hamma chegarani o'zi himoya qiladi. Hammasini hujumga yuborsangiz, uy himoyasiz qoladi. Jangda ikki tomon deyarli teng askar yo'qotadi, shuning uchun katta qo'shin yutadi: kuchingiz kam bo'lsa, sulh so'rang. Raqib yeringizning bir qismini olgach, o'zi ham to'xtab, sulh taklif qiladi."],
  ['Dengiz orqali', `Orol yoki narigi qirg'oqni bossangiz, askar kemada boradi. Portsiz faqat qayiq bor: bir safarda ${SHIP.raft} askar. Har port yana ${SHIP.hold / 1000} ming askarga joy beradi, kema yollash ozgina oltin turadi.`],
  ['Sulh', `Urushni siz boshlagan bo'lsangiz, birinchi ${TRUCE.early} soniyada sulh so'rab bo'lmaydi. Yerini olgan raqibingiz ham darhol ko'nmaydi: avval qasos olmoqchi bo'ladi, vaqt o'tgach yumshaydi. Bo'ysungan davlat ${TRUCE.bound / 60} daqiqadan keyingina mustaqillik e'lon qila oladi.`],
  ['Xotira va ittifoq', `Raqiblar qilganlaringizni eslaydi: davlat oynasida yozilgan. Hujum qilmaslik shartnomasini buzsangiz yoki tugashi bilan ${MEMORY.near} soniya ichida ursangiz, hamma ishonmay qo'yadi. So'zida turganga esa osonroq ko'nishadi. Juda kuchayib ketgan davlatga qarshi qo'shnilari birlashib, birga urush ochadi. Sizni ham chaqirishadi, juda kuchaysangiz, sizga qarshi birlashishadi.`],
  ["Mag'lub bo'lsangiz", `Davlatingiz qulasa, eski yurtingizda qo'zg'olon ko'tarib, yangidan boshlash mumkin (bir partiyada ${RISE.times} marta). Bosqinchilar ${RISE.shield / 60} daqiqa tegmaydi. Yoki taslim bo'lib, qissa yakunini o'qiysiz.`],
  ['Davlat oynasi', "Tinch davlatni bosing yoki istalgan davlatni o'ng tugma bilan bosing (telefonda bosib turing)."],
  ["Qo'riqchi", "\"Qo'riqchi\" tugmasini, keyin chegaradagi yeringizni bosing. Tanlangan ulushdagi askar shu yerda turib himoya qiladi. Belgisini bossangiz, kuchaytirish yoki qaytarish mumkin."],
  ['Ogohlantirish', "Raqib hujumdan oldin qo'shin to'playdi: qizil belgi va vaqt chiqadi. Shu paytda qo'riqchi qo'ying, shartnoma taklif qiling yoki kuch to'plang. Kuchingiz yetarli bo'lsa, u fikridan qaytadi."],
  ['Ranglar', "Yashil siz (yoki o'zingiz tanlagan rang), qizil dushman, to'q sariq hujumga tayyorlanayotgan, ko'k ittifoqchi, och rang betaraf. Menyuda hamma davlatni o'z rangida ko'rsatish mumkin."],
  ['Savdo', "Karvon va savdo kemalari shaharlar orasida o'zi yuradi, qaytganda oltin olib keladi. Yangi shahar qurilishi bilan eng yaqin shahringizga yo'l oladi, har savdo yo'li shaharni tezroq o'stiradi. Urushda ular to'xtaydi."],
  ['Qamal', "Shahar devori yiqilguncha olinmaydi. Kichik shahar bosib olinsa, xarobaga aylanadi: uni tiklash mumkin."],
  ["Bo'ysundirish", "Kuchsiz davlatdan bo'ysunishni talab qiling: yerini olmasdan oltin va askar olasiz. Uning yeri g'alabaga ham hisoblanadi."],
  ['Yer turi', "O'rmon, botqoq, tog' va daryodan o'tish qimmatroq. Shahar atrofi kuchli himoyalangan."],
  ['Xarita', "Sudrab suring, g'ildirak bilan yaqinlashtiring. WASD ham ishlaydi. H tugmasi yeringizni ko'rsatadi. Bo'sh joy tugmasi: pauza, M: ovozni o'chirish."],
];
/** Hisob ulanmagan bo'lsa, bu mavzu qo'llanmada chiqmaydi */
export const PRIVACY: [string, string] = ['Maxfiylik', "O'yin qancha o'ynalgani va qayerda to'xtalgani ismsiz sanaladi, shunga qarab o'yin yaxshilanadi. Ism, manzil va boshqa saytlar kuzatilmaydi. Brauzeringizda kuzatmaslik so'rovi yoqilgan bo'lsa, hech narsa sanalmaydi."];
/** Javob berilgan taklif */
export const REFUSED: Record<OfferKind, string> = { peace: 'Sulh rad etildi', pact: 'Shartnoma rad etildi', submit: "Bo'ysunish rad etildi", demand: "Bo'ysunishdan bosh tortdi", league: 'Ittifoq rad etildi' };
/** Kema tugmasi nega ishlamayapti: tugmaga sig'adigan qisqa sabab */
export const FLEET_WHY: Partial<Record<NoteCode, string>> = { noWay: "Dengiz yo'li yo'q", noCoast: "Qirg'oqda emas", boats: 'Kema band', noTroops: 'Askar yetarli emas', pact: 'Shartnoma kuchda' };
/** Hujum qilmaslik shartnomasi buzilsa nima bo'ladi */
export const BREAK_TERMS: string[] = ["Darhol hujum qilish mumkin bo'ladi", "U buni uzoq eslaydi: sulhga qiyin ko'nadi", "Boshqa davlatlar ham sizga ishonmay qo'yadi"];
export const ASK_TERMS: Partial<Record<OfferKind, string[]>> = {
  demand: ['U oltinining 30% ini sizga beradi', 'Urushlaringizda yoningizda turadi', "Yeri o'zida qoladi, g'alabangizga hisoblanadi"],
  submit: ['Oltiningizning 30% ini berasiz', 'U sizni himoya qiladi', "Keyin mustaqillik e'lon qilish mumkin"],
};
