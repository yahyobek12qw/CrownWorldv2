/**
 * O'yin tili: o'zbekcha (asosiy) va inglizcha. Tanlov brauzerda saqlanadi, `?lang=en` li havola inglizcha ochiladi.
 * Qoida: ekranga chiqadigan har yozuv ikkala tilda yoziladi. Qisqasi joyida `L("Hujum", 'Attack')`, ro'yxatlar src/ui/uz.ts va en.ts da,
 * qissa src/story/text.ts va text.en.ts da. Hisob va saqlovga tayyor gap yozilmaydi, faqat kaliti: til o'yin o'rtasida ham almashadi.
 */
export type Lang = 'uz' | 'en';
export const LANGS: [Lang, string][] = [['uz', "O'zbekcha"], ['en', 'English']];
const KEY = 'crownworld2.lang', known = (q: unknown): q is Lang => q === 'uz' || q === 'en';

function first(): Lang {
  try {
    const asked = new URLSearchParams(location.search).get('lang');
    if (known(asked)) return asked;
    const kept = localStorage.getItem(KEY);
    if (known(kept)) return kept;
  } catch { /* worker, sinov yoki maxfiy rejim */ }
  return 'uz';
}

export let lang: Lang = first();
const subs = new Set<() => void>();
export const getLang = (): Lang => lang;
export const onLang = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
const page = (): void => { if (typeof document !== 'undefined') document.documentElement.lang = lang; };
page();

export function setLang(to: Lang): void {
  if (to === lang) return;
  lang = to;
  try { localStorage.setItem(KEY, to); } catch { /* maxfiy rejim */ }
  page();
  for (const f of subs) f();
}

/** Bir gapning ikki tildagi yozuvi */
export const L = (uz: string, en: string): string => (lang === 'en' ? en : uz);
/** Inglizcha son va ot: 1 war, 3 wars */
export const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
