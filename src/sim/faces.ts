/**
 * Hukmdor yuzlari: rasmlar public/art/face/<id>.webp da, shu ro'yxat bilan bir xil.
 * id = jins-yosh-fe'l-raqam. Erkaklar har birikmada 4 ta, ayollar 3 ta.
 */
export type Sex = 'm' | 'f';
export type Age = 'young' | 'adult' | 'old';
export type Temper = 'fierce' | 'proud' | 'sly' | 'calm' | 'kind' | 'wise';
export interface Face { id: string; sex: Sex; age: Age; temper: Temper }

const AGES: Age[] = ['young', 'adult', 'old'];
const TEMPERS: Temper[] = ['fierce', 'proud', 'sly', 'calm', 'kind', 'wise'];
/** public/art/crests.webp dagi gerblar soni */
export const CRESTS = 56;
/** Fe'l topilmasa, shunga yaqini */
const NEAR: Record<Temper, Temper> = { fierce: 'proud', proud: 'fierce', sly: 'proud', calm: 'wise', kind: 'calm', wise: 'calm' };

export const FACES: Face[] = (['m', 'f'] as const).flatMap((sex) => AGES.flatMap((age) => TEMPERS.flatMap((temper) =>
  Array.from({ length: sex === 'm' ? 4 : 3 }, (_, i) => ({ id: `${sex}-${age}-${temper}-${i + 1}`, sex, age, temper })))));

/** Shu odamga eng mos va hali hech kimga berilmagan yuz. Jins doim to'g'ri keladi, yosh va fe'l imkon boricha. */
export function pickFace(who: { sex: Sex; age: Age; temper: Temper }, used: Set<string>, random: () => number): string {
  const free = FACES.filter((f) => f.sex === who.sex && !used.has(f.id));
  const score = (f: Face) => (f.age === who.age ? 4 : 0) + (f.temper === who.temper ? 2 : f.temper === NEAR[who.temper] ? 1 : 0);
  const best = Math.max(...free.map(score)), list = free.filter((f) => score(f) === best);
  const id = (list[Math.floor(random() * list.length)] ?? FACES[0]).id;
  used.add(id);
  return id;
}
