import { lang } from './lang';

/**
 * Dunyo nomlari o'yin hisobida o'zbekcha turadi (src/sim/names.ts, src/story/text.ts), inglizcha o'yinda shu yerda o'giriladi.
 * Joy nomlari tarixiy inglizcha yozuvga keltiriladi: Xoriston -> Khoristan, Nurqo'rg'on -> Nurqorghon.
 */
const ENDS: [RegExp, string][] = [
  [/ston$/, 'stan'], [/bod$/, 'bad'], [/iya$/, 'ia'], [/diyor$/, 'diyar'], [/soy$/, 'sai'], [/bog'$/, 'bagh'], [/chul$/, 'chol'], [/bozor$/, 'bazaar'], [/rabot$/, 'rabat'], [/minor$/, 'minar'], [/darvoza$/, 'darvaza'],
];
const STARTS: [RegExp, string][] = [[/^Shoh/, 'Shah'], [/^Jon/, 'Jan'], [/^Oq/, 'Aq'], [/^Ziyo/, 'Ziya']];
/** Inglizcha o'qilganda kulgili yoki haqoratli so'z chiqib qolmasin */
const SAFE: [RegExp, string][] = [[/^Fart/, 'Firt'], [/^Turd/, 'Tord'], [/shit/, 'shyt'], [/kikent$/, 'kikand'], [/gay/, 'ghay'], [/moron/, 'moran']];
const letters = (s: string): string => s.replace(/X/g, 'Kh').replace(/x/g, 'kh').replace(/g'/g, 'gh').replace(/G'/g, 'Gh').replace(/'/g, '');

export function placeEn(name: string): string {
  let s = name;
  for (const [a, b] of ENDS) if (a.test(s)) { s = s.replace(a, b); break; }
  for (const [a, b] of [...STARTS, ...SAFE]) s = s.replace(a, b);
  return letters(s);
}
/** 1.9 gacha saqlangan o'yinlarda "Nazi..." bilan boshlanadigan nomlar uchraydi */
const mild = (name: string): string => name.replace(/^Nazi/, 'Nozi');
export const place = (name: string): string => (lang === 'en' ? placeEn(mild(name)) : mild(name));

const OWN = { uz: 'Turoniya', en: 'Turania' };
/** O'yinchi davlatining tayyor nomi. O'zi yozgan nom o'girilmaydi */
export const ownDefault = (): string => OWN[lang];
export const ownName = (name: string): string => (name === OWN.uz || name === OWN.en ? OWN[lang] : name);

export const PEOPLE: Record<string, string> = {
  Sanjar: 'Sanjar', Arslon: 'Arslan', Bahrom: 'Bahram', Farrux: 'Farrukh', Qobus: 'Qabus', Mardon: 'Mardan', Siyovush: 'Siyavush', Rustam: 'Rustam', "To'g'rul": 'Tughril', Alptegin: 'Alptegin', Botir: 'Batir', Davron: 'Davran',
  Humoyun: 'Humayun', Zafar: 'Zafar', Iskandar: 'Iskandar', Shohmurod: 'Shahmurad', Eltuz: 'Eltuz', "O'tkir": 'Utkir', Savlat: 'Savlat', Jahongir: 'Jahangir', Anvar: 'Anvar', Bobur: 'Babur', Kamol: 'Kamal', Nodir: 'Nadir', Sardor: 'Sardar',
  Temur: 'Timur', Ulmas: 'Ulmas', Xisrav: 'Khusraw', Yodgor: 'Yadgar', Asad: 'Asad', Doniyor: 'Daniyar', Eldor: 'Eldar', Faridun: 'Faridun', "G'iyos": 'Ghiyas', Hamdam: 'Hamdam', Jasur: 'Jasur', Luqmon: 'Luqman', Mansur: 'Mansur',
  Parviz: 'Parviz', Saidkarim: 'Sayid Karim',
  Zulfiya: 'Zulfiya', Gulbahor: 'Gulbahar', Nigora: 'Nigora', Sarvinoz: 'Sarvinaz', Oyxon: 'Aykhan', Turkon: 'Turkan', Shirin: 'Shirin', "Qutlug'oy": 'Qutlughay', Robiya: 'Rabia', Saodat: 'Saodat', Zebo: 'Zeba', Barno: 'Barno', Oyqiz: 'Ayqiz',
  Xonzoda: 'Khanzada', Humo: 'Huma', Dilorom: 'Dilaram', Ruxshona: 'Rukhshana', Marjona: 'Marjana',
};
export const NICK: Record<string, string> = {
  "Bo'ron": 'the Storm', "Temirqo'l": 'Ironhand', Yalangtosh: 'the Fearless', "Bo'ri": 'the Wolf', Olov: 'the Flame', Qoraqilich: 'Blacksword', Sherdil: 'the Lionheart', Chaqmoq: 'the Thunderbolt',
  Burgut: 'the Eagle', Oltinkamar: 'Goldbelt', Baland: 'the Tall', Tojdor: 'the Crowned', Yulduz: 'the Star', 'Yetti otaxon': 'of Seven Fathers', Marmar: 'the Marble',
  Tulki: 'the Fox', Soya: 'the Shadow', 'Ming yuz': 'Thousandface', "Ipakqo'l": 'Silkhand', Tungi: 'the Nightwalker', 'Oq ilon': 'the White Snake', Shaxmatchi: 'the Chess Player',
  Sokin: 'the Quiet', Tosh: 'the Stone', 'Chuqur daryo': 'the Deep River', Kamgap: 'of Few Words', Qish: 'the Winter', "Og'ir": 'the Heavy', "Uzoq yo'l": 'of the Long Road',
  Saxiy: 'the Generous', "Bog'bon": 'the Gardener', 'Ochiq eshik': 'of the Open Door', "Oqko'ngil": 'the Kindhearted', "Mehmondo'st": 'the Hospitable', 'Issiq non': 'of the Warm Bread', Bahor: 'the Spring',
  Kitobxon: 'the Bookish', Dono: 'the Wise', Yulduzshunos: 'the Stargazer', Oqsoqol: 'Whitebeard', Mezon: 'the Just', Chiroq: 'the Lantern', Hisobdon: 'the Reckoner',
};
/** Ism, "Bahrom II" kabi ikkinchisi ham */
export const person = (name: string): string => (lang === 'en' ? name.replace(/^(.+?)( II)?$/, (_, n: string, two = '') => (PEOPLE[n] ?? letters(n)) + two) : name);
export const nick = (n: string): string => (lang === 'en' ? NICK[n] ?? n : n);

/** Nomi bor narsa (davlat, shahar): nomi doim hozirgi tilda o'qiladi */
export function spoken<X extends { name: string }>(q: X, say: (name: string) => string = place): X {
  const raw = q.name;
  return Object.defineProperty(q, 'name', { get: () => say(raw), enumerable: true, configurable: true });
}
