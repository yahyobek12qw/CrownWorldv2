import { person, place, nick } from '../lang/names';
import { lang, onLang, type Lang } from '../lang/lang';
import * as uz from './text';
import * as en from './text.en';
import type { Line, Ruler, Said, Slot, StoryState } from './types';

type Loose<X> = X extends string ? string : X extends number ? number : X extends (infer Y)[] ? Loose<Y>[] : X extends object ? { [K in keyof X]: Loose<X[K]> } : X;
type Keys = 'TEMPER_NAME' | 'GEMS' | 'FALLS' | 'INTRO' | 'END_OF_ERA' | 'ROLES' | 'SOFT' | 'BLAME' | 'BLAME_S' | 'VOUCH' | 'SOURCE' | 'REVEAL' | 'WRONG' | 'WORD' | 'CHAPTERS' | 'CHAPTER' | 'CHAPTER2_SMALL' | 'GOAL1_SLOW' | 'GOALS' | 'CHOICES' | 'JUDGE'
  | 'AVENGE' | 'TRAITOR_FALLEN' | 'CHILD' | 'NAME' | 'DEAL' | 'RESULT' | 'FATE' | 'GROWN' | 'RUMOR' | 'LINES' | 'NEWS' | 'LOG' | 'END' | 'DEED' | 'SAID' | 'YEARS';
/** Bir tildagi hamma qissa matni */
export type Pack = { [K in Keys]: (typeof uz)[K] extends (infer Y)[] ? Loose<Y>[] : K extends 'ROLES' | 'SOFT' | 'GEMS' | 'CHAPTERS' | 'FALLS' ? (typeof uz)[K] : Loose<(typeof uz)[K]> };
export const PACKS: Record<Lang, Pack> = { uz, en };

/** Hozirgi tildagi matnlar */
export let S: Pack = PACKS[lang];
onLang(() => { S = PACKS[lang]; });

/** Gapdagi nomlar shu yerdan olinadi */
export interface Stage { me: string; old: Pick<StoryState['old'], 'father' | 'seat'>; rulers: (Ruler | null)[]; nation: (id: number) => string }

const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t);
export { cap };
/** "Bahrom" yoki "Bahrom Bo'ron" */
export const fullName = (r: Ruler): string => (r.role ? person(r.name) : `${person(r.name)} ${nick(r.nick)}`);
/** "amakingiz Bahrom" kabi to'liq atash */
const whoIs = (id: number, g: Stage): string => { const r = g.rulers[id]; return !r ? g.nation(id) : r.role ? `${S.ROLES[r.role].label} ${person(r.name)}` : fullName(r); };

/** "RESULT.judge.1" -> shu tildagi matn. Kalit topilmasa, bo'sh */
export function pick(k: string): string {
  let q: unknown = S;
  for (const p of k.split('.')) q = (q as Record<string, unknown> | undefined)?.[p];
  return typeof q === 'string' ? q : '';
}

function word(w: Slot, g: Stage): string | number {
  if (typeof w === 'number') return w;
  if ('k' in w) return tell(w, g);
  if ('who' in w) return whoIs(w.who, g);
  if ('nation' in w) return [w.nation].flat().map(g.nation).join(', ');
  if ('ruler' in w) return person(g.rulers[w.ruler]?.name ?? '');
  if ('years' in w) return uz.fill(S.YEARS[w.years === 1 ? 0 : 1], { k: w.years });
  return place(w.town);
}
/** Qissadagi gapni hozirgi tilda o'qiydi. 1.9 gacha saqlangan o'yinlarda tayyor o'zbekcha matn turadi, u o'zicha chiqadi */
export function tell(q: Said, g: Stage): string {
  if (typeof q === 'string') return q;
  if (Array.isArray(q)) return q.map((x) => tell(x, g)).filter(Boolean).join(' ');
  const line: Line = q, r = line.id ? g.rulers[line.id] : null, v: Record<string, string | number> = { me: g.me, old: person(g.old.father), seat: place(g.old.seat) };
  if (line.id) Object.assign(v, { n: g.nation(line.id), r: person(r?.name ?? ''), who: whoIs(line.id, g) });
  if (r) Object.assign(v, r.sex === 'f' ? { he: 'she', him: 'her', his: 'her' } : { he: 'he', him: 'him', his: 'his' });
  for (const [k, w] of Object.entries(line.v ?? {})) v[k] = word(w, g);
  return uz.fill(pick(line.k), v);
}
