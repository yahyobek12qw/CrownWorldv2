import { useSyncExternalStore } from 'react';
import { getLang, LANGS, onLang, setLang } from '../lang/lang';

/** Til almashsa, ekran qayta chiziladi */
export const useLang = () => useSyncExternalStore(onLang, getLang);

/** Til tanlash: har til o'z nomida yozilgan, shuning uchun boshqa tilni bilmagan odam ham topadi */
export function LangPick() {
  const now = useLang();
  return <div className="langs" role="group" aria-label="Til / Language">{LANGS.map(([k, name]) => <button key={k} lang={k} className={k === now ? 'on' : ''} aria-pressed={k === now} onClick={() => setLang(k)}>{name}</button>)}</div>;
}
