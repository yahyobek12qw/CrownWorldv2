import type { Rng } from './rng';

const A = ['Xor', 'Naz', 'Shoh', 'Mar', 'Zar', 'Qor', 'Tur', 'Sug', 'Bar', 'Nur', 'Ark', 'Gur', 'Vax', 'Jon', 'Kesh', 'Ravo', 'Chag', 'Tol', 'Mir', 'Osh', 'York', 'Far', 'Sab', 'Dil', 'Kar', 'Ashk', 'Boz', 'Oq', 'Ulu', 'Zum', 'Hisor', 'Lab', 'Bek', 'Parv', 'Ziyo', 'Tem'];
const B = ['', 'a', 'i', 'o', 'an', 'ar', 'in', 'or', 'ur', 'am'];
const REALM = ['iston', 'zamin', 'shahr', 'on', 'obod', 'diyor', 'mulk', 'ron', 'zor', 'eran'];
const MINOR = ['tepa', "qo'rg'on", 'soy', 'dara', 'kent', "bog'", 'qala', 'quduq', "to'qay", 'yop', 'band', 'chul'];
const TOWN = ['kent', 'obod', 'qala', 'shahar', 'bozor', 'rabot', 'guzar', 'band', 'minor', 'kat', 'darvoza', 'gir'];

// Haqiqiy joy nomlari tasodifan chiqib qolmasin: dunyo xayoliy.
const REAL = new Set(['Turon', 'Eron', 'Turkiston', 'Xorazm', 'Markent', 'Nurobod', 'Dilobod', 'Karshahar', 'Oshkent']);

function make(rng: Rng, tail: string[], used: Set<string>): string {
  for (let i = 0; ; i++) {
    let name = rng.pick(A) + rng.pick(B) + rng.pick(tail);
    if (i > 200) name += ' ' + (i - 199);
    name = name.replace(/([aiou])[aiou]/g, '$1');
    if (used.has(name) || REAL.has(name)) continue;
    used.add(name);
    return name;
  }
}
export const realmName = (r: Rng, u: Set<string>) => make(r, REALM, u);
export const minorName = (r: Rng, u: Set<string>) => make(r, MINOR, u);
export const townName = (r: Rng, u: Set<string>) => make(r, TOWN, u);

const LEAD = ['Alp', 'Arslon', 'Bahrom', 'Behzod', 'Botir', 'Doniyor', 'Eltuz', 'Elbek', 'Jasur', 'Kamol', 'Mirzo', 'Oybek', 'Qutlug\'', 'Rustam', 'Sanjar', 'Shohruh', 'Temir', "To'maris", "Tog'ay", 'Ulmas', 'Yodgor', 'Zafar', 'Oyxon', 'Barno', 'Kumush', 'Nodir', 'Saodat', 'Farrux', 'Siyovush', 'Chaqmoq'];
const NICK = ['Botir', 'Mergan', 'Alp', 'Bahodir', 'Tarxon', 'Chavandoz', 'Dovul', 'Lochin', "Po'lat", 'Qalqon', 'Burgut', 'Tosh', 'Sher', "Bo'ron", 'Dono'];
/** Sarkarda nomi: ism va laqab */
export function leadName(r: Rng): string {
  for (;;) { const a = r.pick(LEAD), b = r.pick(NICK); if (a !== b) return `${a} ${b}`; }
}
