import { lang, onLang, type Lang } from '../lang/lang';
import * as en from './en';
import * as uz from './uz';

/** Bir tildagi hamma ro'yxat. en.ts da bittasi yetishmasa, loyiha yig'ilmaydi */
export type Words = typeof uz;
export const WORDS: Record<Lang, Words> = { uz, en };
/** Hozirgi tildagi ro'yxatlar. Fayl boshida o'zgaruvchiga ko'chirib qo'yilmaydi: til o'yin o'rtasida almashadi */
export let T: Words = WORDS[lang];
onLang(() => { T = WORDS[lang]; });
