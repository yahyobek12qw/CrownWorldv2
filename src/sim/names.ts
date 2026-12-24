import { hashSeed, Rng } from './rng';

const A = ['Xor', 'Naz', 'Shoh', 'Mar', 'Zar', 'Qor', 'Tur', 'Sug', 'Bar', 'Nur', 'Ark', 'Gur', 'Vax', 'Jon', 'Kesh', 'Ravo', 'Chag', 'Tol', 'Mir', 'Osh', 'York', 'Far', 'Sab', 'Dil', 'Kar', 'Ashk', 'Boz', 'Oq', 'Ulu', 'Zum', 'Hisor', 'Lab', 'Bek', 'Parv', 'Ziyo', 'Tem'];
const B = ['', 'a', 'i', 'o', 'an', 'ar', 'in', 'or', 'ur', 'am'];
const WORLD = ['iya', 'oniya', 'oriya', 'andiya', 'avar', 'osiya'];
const REALM = ['iston', 'zamin', 'shahr', 'on', 'obod', 'diyor', 'mulk', 'ron', 'zor', 'eran'];
const MINOR = ['tepa', "qo'rg'on", 'soy', 'dara', 'kent', "bog'", 'qala', 'quduq', "to'qay", 'yop', 'band', 'chul'];
const TOWN = ['kent', 'obod', 'qala', 'shahar', 'bozor', 'rabot', 'guzar', 'band', 'minor', 'kat', 'darvoza', 'gir'];

// Haqiqiy joy nomlari tasodifan chiqib qolmasin: dunyo xayoliy.
const REAL = new Set(['Turoniya', 'Nuriya', 'Turon', 'Eron', 'Turkiston', 'Xorazm', 'Markent', 'Nurobod', 'Dilobod', 'Karshahar', 'Oshkent']);

const join = (a: string, b: string, tail: string): string => (a + b + tail).replace(/([aiou])[aiou]/g, '$1').replace(/^Nazi/, 'Nozi');
function make(rng: Rng, tail: string[], used: Set<string>): string {
  for (let i = 0; ; i++) {
    let name = join(rng.pick(A), rng.pick(B), rng.pick(tail));
    if (i > 200) name += ' ' + (i - 199);
    if (used.has(name) || REAL.has(name)) continue;
    used.add(name);
    return name;
  }
}
/** Chiqishi mumkin bo'lgan hamma nom: tarjimani tekshirish uchun */
export const allNames = (): Record<'world' | 'realm' | 'minor' | 'town', string[]> => {
  const all = (tail: string[]) => A.flatMap((a) => B.flatMap((b) => tail.map((t) => join(a, b, t))));
  return { world: all(WORLD), realm: all(REALM), minor: all(MINOR), town: all(TOWN) };
};
/** Dunyoning o'z nomi, urug'idan chiqadi */
export const worldName = (seed: string) => make(new Rng(hashSeed(`${seed}|nom`)), WORLD, new Set());
export const realmName = (r: Rng, u: Set<string>) => make(r, REALM, u);
export const minorName = (r: Rng, u: Set<string>) => make(r, MINOR, u);
export const townName = (r: Rng, u: Set<string>) => make(r, TOWN, u);
