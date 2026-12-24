import type { ReactNode } from 'react';
import { L } from '../lang/lang';
import { SITE_ICON } from '../render/siteicons';
import type { Client } from '../worker/client';
import { Emblem, Portrait } from './art';

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
const mix = (c: number, to: number, k: number) => {
  const q = (sh: number) => Math.round(((c >> sh) & 255) * (1 - k) + to * k);
  return `rgb(${q(16)},${q(8)},${q(0)})`;
};

/** Osilgan bayroq: pastki cheti tishli, buklamali mato. rod: tepasida yog'och */
export function Pennant({ color, w = 9, h = 12, rod = false, crest = -1 }: { color: number; w?: number; h?: number; rod?: boolean; crest?: number }) {
  const lit = mix(color, 255, 0.12), low = mix(color, 0, 0.16), n = rod ? 2 : 3, W = 24, H = (24 * h) / w, t = H - 5;
  const teeth = Array.from({ length: n * 2 + 1 }, (_, i) => `${W - (i * W) / (n * 2)},${i % 2 ? t - 1 : H}`).join(' ');
  return (
    <svg className="pennant" width={w} height={h} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <polygon points={`0,0 ${W},0 ${teeth}`} fill={css(color)} />
      <polygon points={`0,0 7,0 7,${t} 0,${t}`} fill={lit} />
      <polygon points={`15,0 ${W},0 ${W},${t} 15,${t}`} fill={low} />
      {rod && Array.from({ length: Math.floor(H / 5) }, (_, i) => <rect key={i} x={0} y={i * 5} width={W} height={1} fill="rgba(0,0,0,.05)" />)}
      {rod && <rect x={-3} y={0} width={W + 6} height={3} fill="#d6a541" />}
      {crest >= 0 && <Emblem n={crest} x={1.5} y={(H - 24) / 2} size={21} />}
    </svg>
  );
}

/** Qalqon: o'rtasida davlat gerbi. Gerbi yo'q mayda bekliklarda oddiy naqsh turadi */
export function Shield({ id, color, size = 22, crest = -1 }: { id: number; color: number; size?: number; crest?: number }) {
  const light = ((color >> 16) * 3 + ((color >> 8) & 255) * 6 + (color & 255)) / 10 > 150;
  const mark = light ? mix(color, 0, 0.14) : mix(color, 235, 0.68), k = `s${id}`;
  const art = [
    <rect key="a" x={0} y={8} width={20} height={7} />, <rect key="a" x={7} y={0} width={6} height={26} />, <polygon key="a" points="0,0 20,20 20,26 0,6" />,
    <rect key="a" x={10} y={0} width={10} height={26} />, <g key="a"><rect x={7.5} y={0} width={5} height={26} /><rect x={0} y={7} width={20} height={5} /></g>,
    <polygon key="a" points="0,26 10,8 20,26" />, <rect key="a" x={0} y={0} width={20} height={9} />, <polygon key="a" points="10,3 16,11 10,19 4,11" />,
  ];
  return (
    <svg className="shield" width={size * 0.8} height={size} viewBox="0 0 20 25" aria-hidden>
      <clipPath id={k}><path d="M0.5 0.5H19.5V13C19.5 19 13 23 10 24.5C7 23 0.5 19 0.5 13Z" /></clipPath>
      <g clipPath={`url(#${k})`}><rect width={20} height={26} fill={css(color)} />{crest < 0 && <g fill={mark}>{art[id % art.length]}</g>}</g>
      {crest >= 0 && <Emblem n={crest} x={1.5} y={2.5} size={17} />}
      <path d="M0.5 0.5H19.5V13C19.5 19 13 23 10 24.5C7 23 0.5 19 0.5 13Z" fill="none" stroke="rgba(200,190,175,.35)" />
    </svg>
  );
}

/** Rasm belgilar (binolar, noyob joylar, karvon) 16 x 16 to'rda to'rtburchaklardan yig'iladi: [rang, x, y, en, bo'y] */
type Box = [string, number, number, number, number];
const K = '#4b3a2c', BR = '#8c5f3b', RO = '#a5502f';
const ICON: Record<string, Box[]> = {
  ...SITE_ICON,
  camel: [[BR, 3, 5, 8, 5], ['#a97b50', 3, 5, 8, 2], ['#a97b50', 10, 1, 3, 6], ['#a97b50', 12, 2, 4, 3], [K, 11, 0, 2, 2], [K, 3, 10, 2, 5], [K, 8, 10, 2, 5], [K, 1, 5, 2, 4]],
  port: [['#44729a', 0, 0, 13, 16], ['#c9b27c', 13, 0, 1, 16], ['#7f9f56', 14, 0, 2, 16], [BR, 1, 6, 12, 4], ['#a97b50', 1, 6, 12, 1], [K, 3, 5, 1, 1], [K, 7, 5, 1, 1], [K, 11, 5, 1, 1], [K, 3, 10, 1, 1], [K, 7, 10, 1, 1], [K, 11, 10, 1, 1], ['#5c8ab0', 2, 2, 3, 1], ['#5c8ab0', 7, 13, 4, 1]],
  market: [['#bba985', 0, 0, 16, 9], ['#9a9160', 0, 9, 16, 7], ['#cdbd98', 5, 2, 6, 6], ['#3f6187', 1, 6, 5, 2], ['#efe8d4', 3, 6, 1, 4], [RO, 1, 5, 5, 1], ['#3f6187', 1, 8, 5, 2], ['#d99a3c', 10, 6, 5, 2], ['#efe8d4', 12, 6, 1, 4], ['#7f9f56', 10, 5, 5, 1], ['#d99a3c', 10, 8, 5, 2], ['#b34a37', 10, 13, 5, 3]],
  walls: [['#6d6d6b', 0, 0, 16, 7], ['#7f817c', 0, 10, 16, 6], ['#a9a9a5', 0, 7, 16, 3], ['#a9a9a5', 1, 6, 1, 1], ['#a9a9a5', 4, 6, 1, 1], ['#a9a9a5', 7, 6, 1, 1], ['#a9a9a5', 14, 6, 1, 1], ['#c4c4bf', 10, 4, 3, 6], ['#c4c4bf', 10, 3, 1, 1], ['#c4c4bf', 12, 3, 1, 1], ['#454543', 11, 5, 1, 2], ['#38332d', 4, 8, 2, 2]],
  bridge: [['#81857b', 0, 0, 16, 16], ['#5d6676', 0, 5, 16, 6], ['#6e7889', 1, 8, 2, 1], ['#6e7889', 12, 7, 3, 1], ['#979a93', 5, 1, 6, 14], ['#c5c6c0', 5, 1, 1, 14], ['#c5c6c0', 10, 1, 1, 14], ['#74776f', 4, 6, 1, 4], ['#74776f', 11, 6, 1, 4]],
};
/** Qolgan belgilar bir rangli siyoh bilan chizilgan, rangini turgan joyidan oladi (24 x 24) */
const GLYPH: Record<string, string> = {
  gold: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM12 6.8l5.2 5.2-5.2 5.2L6.8 12z',
  people: 'M8.5 11.2a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM1.5 20.5c0-4.3 2.8-7.5 7-7.5s7 3.2 7 7.5zM16.2 11.8a3.1 3.1 0 1 0-1.5-5.8c.8 1.7.7 3.6-.3 5.2.5.4 1.2.6 1.8.6zM17.3 20.5h5.2c0-3.7-2.2-6.5-5.7-6.7 1.1 1.8 1.5 4.1.5 6.7z',
  soldier: 'M11.3.8h1.4v3.3c4.1.4 6.9 3.8 6.9 8.5v.9H4.4v-.9c0-4.7 2.8-8.1 6.9-8.5zM4.4 15h4.7v6.8c-2.8-.6-4.7-2.3-4.7-4.7zM19.6 15h-4.7v6.8c2.8-.6 4.7-2.3 4.7-4.7zM11 15h2v5.2l-1 1.6-1-1.6z',
  sword: 'M16.8 2H22v5.2L11.2 18 6 12.8zM3.6 11.2l2-1.6 8.8 8.8-1.6 2-3-1.8-3.4 3.4a2.2 2.2 0 1 1-3.1-3.1l3.1-3.4z',
  time: 'M5 2h14v3h-1.4c0 3.4-1.7 5.5-3.9 7 2.2 1.5 3.9 3.6 3.9 7H19v3H5v-3h1.4c0-3.4 1.7-5.5 3.9-7C8.1 10.5 6.4 8.4 6.4 5H5z',
  city: 'M12 1.5c.6 2 5.8 3.4 5.8 8.5H21.5v11.5h-6V17c0-2-1.4-3.4-3.5-4.4C9.9 13.6 8.5 15 8.5 17v4.5h-6V10h3.7C6.2 4.9 11.4 3.5 12 1.5z',
  guard: 'M12 1.5l9 3v7c0 5.4-3.7 9.2-9 11.2-5.3-2-9-5.8-9-11.2v-7zM12 4.7v14.8c3.8-1.7 6-4.4 6-8V6.7z',
  crown: 'M3.3 18.3L1.5 6.8l5.7 4.3L12 3l4.8 8.1 5.7-4.3-1.8 11.5zM3.3 19.8h17.4V22H3.3z',
  book: 'M2 4.3c3.6-1.3 7-1 9.2.9v15.5C9 19 5.6 18.6 2 19.7zM22 4.3c-3.6-1.3-7-1-9.2.9v15.5c2.2-1.7 5.6-2.1 9.2-1z',
  home: 'M4 1.8h2.3v20.4H4zM7.6 3H21l-3.7 4.7L21 12.5H7.6z',
  alarm: 'M12 1.8L23 21.5H1zM10.9 8.5v6.7h2.2V8.5zm0 8.2v2.2h2.2v-2.2z',
  pact: 'M6 2h11.5A2.5 2.5 0 0 1 20 4.5V7h-2.5v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-2h2.5V4c0-.8.5-2 1.5-2zM8 7v1.7h6V7zm0 4v1.7h6V11z',
  peace: 'M20.5 2.5C11 3.5 4.5 9 3.5 21.5h2.2c.4-3 1.2-5.2 2.4-7C15 15.2 20.3 11.5 20.5 2.5z',
  ship: 'M11 1.5h2v2.2l6.3 8.3H13v2h9l-3 7H5l-3-7h9V12H5z',
  back: 'M10.5 3.5v4.7c6.2.1 10.3 3.8 11.2 11.8-2.7-4.2-6.2-5.5-11.2-5.5v4.7L1.8 11.3z',
  keep: 'M4.5 2h3.2v3h2.7V2h3.2v3h2.7V2h3.2v7.2l-2 1.8v11H14v-4.2a2 2 0 0 0-4 0V22H6.5V11l-2-1.8z',
  ruin: 'M2.5 20h19v2.2h-19zM4.5 8.5h5V19h-5zM3.5 5h7v2.2h-7zM14 13.5l5-2.5v8h-5z',
  menu: 'M3 5h18v2.6H3zM3 10.7h18v2.6H3zM3 16.4h18V19H3z',
  sound: 'M2.5 8.8h4L12.5 3.5v17L6.5 15.2h-4zM15 8.2c2.2 1.7 2.2 5.9 0 7.6v2.4c4-2 4-10.4 0-12.4zM18 3.6c5.6 3 5.6 13.8 0 16.8v-2.5c3.4-2.5 3.4-9.3 0-11.8z',
  mute: 'M2.5 8.8h4L12.5 3.5v17L6.5 15.2h-4zM15 9.9l1.5-1.5 2.1 2.1 2.1-2.1 1.5 1.5-2.1 2.1 2.1 2.1-1.5 1.5-2.1-2.1-2.1 2.1-1.5-1.5 2.1-2.1z',
  play: 'M6.5 3.5v17L20.5 12z', pause: 'M6 4h4.2v16H6zM13.8 4H18v16h-4.2z',
};
export function Icon({ n, size = 14 }: { n: string; size?: number }) {
  if (GLYPH[n]) return <svg className={`glyph g-${n}`} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden><path d={GLYPH[n]} /></svg>;
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
      {ICON[n].map(([f, x, y, w, h], i) => <rect key={i} fill={f} x={x} y={y} width={w} height={h} />)}
    </svg>
  );
}

export function Panel({ title, children, className = '', onClose, open = true, onFold }: {
  title?: ReactNode; children?: ReactNode; className?: string; onClose?: () => void; open?: boolean; onFold?: () => void;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <header>
          <span>{title}</span>
          {onFold && <Fold open={open} onClick={onFold} />}
          {onClose && <button className="sq" onClick={onClose} aria-label={L('Yopish', 'Close')}>×</button>}
        </header>
      )}
      {open && children}
    </section>
  );
}
export function Fold({ open, onClick }: { open: boolean; onClick: () => void }) {
  return <button className="sq" onClick={onClick} aria-expanded={open} aria-label={open ? L("Yig'ish", 'Collapse') : L('Ochish', 'Expand')}><i className={open ? 'up' : 'dn'} /></button>;
}

/** Kim gapiryapti: hukmdor yuzi, burchagida davlat qalqoni. Mayda bekliklarda faqat qalqon */
export function Envoy({ client, id }: { client: Client; id: number }) {
  const face = client.face(id), shield = <Shield id={id} color={client.shade(id)} size={face ? 22 : 30} crest={client.crest(id)} />;
  return face ? <span className="envoy"><Portrait face={face} size={46} />{shield}</span> : shield;
}
