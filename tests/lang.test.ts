import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../src/lang/lang';
import { NICK, ownName, PEOPLE, person, place, placeEn } from '../src/lang/names';
import { allNames, worldName } from '../src/sim/names';
import { PACKS, tell, type Stage } from '../src/story/tell';
import { NAMES, NICKS } from '../src/story/text';
import type { Ruler, Said } from '../src/story/types';
import { WORDS } from '../src/ui/words';

afterEach(() => setLang('uz'));

/** Ikki tildagi ro'yxatning bir xil joydagi yozuvlari */
function pairs(a: unknown, b: unknown, path = ''): [string, string, string][] {
  if (typeof a === 'string') return [[path, a, b as string]];
  if (!a || typeof a !== 'object') return [];
  expect(Object.keys(b as object).sort(), path).toEqual(Object.keys(a).sort());
  return Object.entries(a).flatMap(([k, v]) => pairs(v, (b as Record<string, unknown>)[k], `${path}.${k}`));
}
const holes = (s: string): string[] => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1][0].toLowerCase() + m[1].slice(1)))].sort();
/** Inglizcha ro'yxatda o'zbekcha gap qolib ketganini bildiradigan belgilar */
const UZBEK = /[oOgG]['‘ʻ](?!clock)[a-z]|\w(ingiz|yapti|moqda|larni|imiz)\b|\b(va|bilan|uchun|yoki|emas|bor|siz)\b/;

describe('ikki til', () => {
  const same = (Object.keys(PACKS.en) as (keyof typeof PACKS.en)[]).map((k) => pairs(PACKS.uz[k], PACKS.en[k], k)).flat();
  const words = (Object.keys(WORDS.uz) as (keyof typeof WORDS.uz)[]).flatMap((k) => pairs(WORDS.uz[k], WORDS.en[k], k));

  it("har o'zbekcha yozuvning inglizchasi bor", () => {
    expect(same.length).toBeGreaterThan(400);
    for (const [path, uz, en] of [...same, ...words]) {
      expect(typeof en, path).toBe('string');
      expect(en.length > 0, path).toBe(uz.length > 0);
      expect(en, path).not.toMatch(UZBEK);
    }
  });
  it("qissa yozuvlarida o'rinbosarlar mos: hech bir gap nomsiz yoki ochiq qavs bilan chiqmaydi", () => {
    for (const [path, uz, en] of same) {
      const extra = holes(en).filter((h) => !holes(uz).includes(h) && !['he', 'him', 'his', 'years'].includes(h)), lost = holes(uz).filter((h) => !holes(en).includes(h));
      expect({ path, extra }).toEqual({ path, extra: [] });
      // Yo'qolgani mumkin: {k} o'rniga {years}
      expect({ path, lost: lost.filter((h) => !(h === 'k' && holes(en).includes('years'))) }).toEqual({ path, lost: [] });
    }
  });
  it('joy nomlari: inglizchasi takrorlanmaydi, tutuq belgisiz, yomon so\'zsiz', () => {
    const bad = /nazi|fart|turd|shit|cunt|dick|anus|rape|porn|fag|slut|whore|cock|hitler|piss|crap|homo|gay|kike|moron/i;
    for (const [kind, list] of Object.entries(allNames())) {
      const en = list.map(placeEn);
      expect(new Set(en).size, kind).toBe(new Set(list).size);
      for (const [i, n] of en.entries()) {
        expect(n, list[i]).toMatch(/^[A-Z][a-z]+$/);
        expect(n, list[i]).not.toMatch(bad);
        expect(list[i]).not.toMatch(/^Nazi/);
      }
    }
    for (let i = 0; i < 300; i++) expect(worldName(`urug ${i}`)).not.toMatch(/^Nazi/);
    // 1.9 gacha saqlangan o'yinlardagi nom ham yumshatiladi
    expect(place('Nazidara')).toBe('Nozidara');
  });
  it("odam ismlari va laqablari to'liq o'girilgan", () => {
    for (const n of [...NAMES.m, ...NAMES.f]) expect(PEOPLE[n], n).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)?$/);
    for (const n of Object.values(NICKS).flat()) expect(NICK[n], n).toBeTruthy();
    setLang('en');
    expect(person("To'g'rul II")).toBe('Tughril II');
    expect([ownName('Turoniya'), ownName('Mening yurtim')]).toEqual(['Turania', 'Mening yurtim']);
    setLang('uz');
    expect([ownName('Turania'), person("To'g'rul II")]).toEqual(['Turoniya', "To'g'rul II"]);
  });
  it("bir yozuv ikki tilda o'qiladi, eski saqlovdagi tayyor gap esa o'zicha chiqadi", () => {
    const ruler = (q: Partial<Ruler>): Ruler => ({ name: 'Bahrom', nick: "Bo'ron", sex: 'm', age: 'old', temper: 'wise', role: null, face: '', ...q });
    const g: Stage = { me: 'Turania', old: { father: 'Iskandar', seat: 'Xorobod' }, rulers: [null, null, ruler({ role: 'amaki' }), ruler({ name: 'Zebo', sex: 'f' })], nation: (id) => `N${id}` };
    const feud: Said = { k: 'LOG.feud', id: 2, v: { foe: { who: 3 } } };
    expect(tell(feud, g)).toBe("Amakingiz Bahrom va Zebo Bo'ron o'rtasida urush boshlandi.");
    setLang('en');
    expect(tell(feud, g)).toBe('War broke out between your uncle Bahram and Zeba the Storm.');
    expect(tell({ k: 'CHAPTER', v: { k: 2, title: { k: 'CHAPTERS.2.0' } } }, g)).toMatch(/^Chapter 2\. [A-Z]/);
    expect(tell([{ k: 'END.win', v: { years: { years: 1 } } }, { k: 'END.lose', v: { years: { years: 7 } } }], g)).toMatch(/one year|1 year\b[^s]?.*7 years/);
    expect(tell('Eski gap.', g)).toBe('Eski gap.');
  });
  it("ekran fayllarida L(...) ga o'ralmagan yozuv yo'q", () => {
    const loose: string[] = [];
    for (const f of readdirSync('src/ui').filter((q) => q.endsWith('.tsx'))) {
      const code = readFileSync(`src/ui/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      for (const m of code.matchAll(/(?:title|label|text|placeholder|aria-label|alt)="([^"]*[A-Za-z]{2}[^"]*)"/g)) loose.push(`${f}: ${m[1]}`);
      // Teglar orasidagi oddiy matn
      for (const m of code.matchAll(/<\/?[A-Za-z][^<>{}]*(?:\{[^{}]*\}[^<>{}]*)*>([^<>{}()=;]*[A-Za-zʻ']{3}[^<>{}()=;]*)(?=<\/|<[a-z]|\{)/g)) if (/^[^:]/.test(m[1].trim())) loose.push(`${f}: ${m[1].trim()}`);
    }
    expect(loose.filter((q) => !/: (Tojnoma|Til \/ Language)$/.test(q))).toEqual([]);
  });
});
