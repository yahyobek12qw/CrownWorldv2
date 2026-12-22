import type { ReactNode } from 'react';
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
      {rod && <rect x={-3} y={0} width={W + 6} height={3} fill="#7c705c" />}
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

/** Belgilar 16 x 16 to'rda to'rtburchaklardan yig'iladi: [rang, x, y, en, bo'y] */
type Box = [string, number, number, number, number];
const Y = '#f0b23a', Y2 = '#ffd978', Y3 = '#b5741d', S = '#d6a27a', K = '#4b3a2c', ST = '#d9dde0', ST2 = '#98a1a7', BR = '#8c5f3b', RO = '#a5502f', G = '#a49c8a', G2 = '#7d7566', BL = '#7ba6e4', BL2 = '#b6cff3', DK = '#17120e';
const ICON: Record<string, Box[]> = {
  ...SITE_ICON,
  gold: [[Y, 5, 1, 6, 14], [Y, 3, 3, 10, 10], [Y, 1, 5, 14, 6], [Y2, 5, 2, 3, 2], [Y2, 3, 4, 2, 5], [Y2, 7, 4, 2, 5], [Y3, 7, 9, 2, 3], [Y3, 12, 6, 2, 5], [Y3, 6, 13, 6, 1], [Y3, 11, 11, 2, 2]],
  people: [[S, 10, 1, 4, 4], [K, 10, 0, 4, 2], ['#7d4a38', 9, 5, 6, 6], [K, 10, 11, 2, 2], [K, 12, 11, 2, 2], [S, 3, 5, 4, 3], ['#37506e', 2, 3, 6, 3], ['#4a6a92', 1, 8, 7, 5], ['#37506e', 1, 11, 7, 2], [K, 2, 13, 2, 2], [K, 5, 13, 2, 2]],
  soldier: [[BR, 12, 0, 1, 15], [ST, 11, 0, 3, 3], [ST2, 4, 1, 5, 3], [S, 5, 4, 3, 2], ['#7d4a38', 3, 6, 7, 6], ['#5c3427', 3, 10, 7, 2], [K, 4, 12, 2, 3], [K, 7, 12, 2, 3], [S, 10, 7, 2, 2]],
  sword: [...Array.from({ length: 10 }, (_, i): Box => [ST, 2 + i, 1 + i, 2, 1]), ...Array.from({ length: 10 }, (_, i): Box => [ST2, 12 - i, 1 + i, 2, 1]), [Y3, 9, 12, 4, 1], [Y3, 3, 12, 4, 1], [Y3, 12, 10, 1, 3], [Y3, 3, 10, 1, 3], [Y, 13, 13, 2, 2], [Y, 1, 13, 2, 2]],
  time: [[Y3, 3, 1, 10, 2], [Y3, 3, 13, 10, 2], [Y, 4, 3, 8, 2], [Y, 5, 5, 6, 1], [Y, 6, 6, 4, 1], [Y2, 7, 7, 2, 2], [Y, 6, 9, 4, 1], [Y, 5, 10, 6, 1], [Y, 4, 11, 8, 2]],
  city: [[DK, 11, 1, 1, 1], [DK, 10, 2, 3, 1], [DK, 9, 3, 5, 1], [DK, 8, 4, 7, 1], [DK, 9, 5, 5, 6], [DK, 13, 1, 1, 2], [DK, 4, 5, 1, 1], [DK, 3, 6, 3, 1], [DK, 2, 7, 5, 1], [DK, 1, 8, 7, 1], [DK, 0, 9, 9, 1], [DK, 2, 10, 5, 4], [DK, 1, 6, 1, 2]],
  ruin: [[G, 1, 5, 3, 9], [G, 4, 7, 8, 7], [G, 12, 4, 3, 10], [G, 6, 5, 2, 2], [G, 9, 6, 2, 1], [G2, 1, 13, 14, 1], [G2, 4, 9, 2, 2], [G2, 10, 10, 2, 1], [DK, 7, 11, 2, 3], ['#cfc7b4', 1, 5, 3, 1], ['#cfc7b4', 12, 4, 3, 1]],
  pact: [['#e9dfc6', 3, 1, 10, 14], ['#c5b896', 3, 13, 10, 2], ['#5a4a38', 5, 4, 6, 1], ['#5a4a38', 5, 6, 6, 1], ['#5a4a38', 5, 8, 6, 1], ['#5a4a38', 5, 10, 4, 1], ['#b23a2e', 10, 11, 3, 3]],
  peace: [[BL, 1, 2, 3, 3], [BL, 2, 4, 5, 3], [BL, 6, 3, 3, 4], [BL2, 4, 7, 8, 3], [BL2, 3, 9, 7, 2], [BL2, 1, 11, 4, 2], [BL2, 10, 5, 4, 4], ['#ffffff', 11, 5, 3, 2], [DK, 12, 6, 1, 1], [Y, 14, 7, 2, 1]],
  book: [['#7d2f27', 1, 2, 14, 13], ['#5c211b', 1, 13, 14, 2], ['#e9dfc6', 2, 1, 5, 12], ['#f6eed8', 9, 1, 5, 12], ['#c5b896', 7, 2, 2, 11], ['#5a4a38', 3, 4, 3, 1], ['#5a4a38', 3, 6, 3, 1], ['#5a4a38', 3, 8, 2, 1], ['#b23a2e', 10, 3, 3, 3], ['#5a4a38', 10, 8, 3, 1], ['#5a4a38', 10, 10, 2, 1]],
  crown: [[Y, 2, 7, 12, 6], [Y, 1, 3, 2, 5], [Y, 13, 3, 2, 5], [Y, 7, 2, 2, 6], [Y, 4, 6, 2, 2], [Y, 10, 6, 2, 2], [Y2, 2, 7, 12, 1], [Y3, 2, 12, 12, 1], ['#b23a2e', 7, 9, 2, 2]],
  alarm: [['#c8412f', 4, 1, 8, 14], ['#c8412f', 1, 4, 14, 8], ['#c8412f', 2, 2, 12, 12], ['#fff3d6', 7, 3, 2, 6], ['#fff3d6', 7, 11, 2, 2]],
  keep: [[G, 2, 4, 3, 11], [G, 11, 4, 3, 11], [G, 5, 7, 6, 8], [G, 2, 2, 1, 2], [G, 4, 2, 1, 2], [G, 11, 2, 1, 2], [G, 13, 2, 1, 2], [G, 6, 5, 1, 2], [G, 9, 5, 1, 2], ['#cfc7b4', 2, 4, 3, 1], ['#cfc7b4', 11, 4, 3, 1], [DK, 7, 11, 2, 4]],
  guard: [['#2f7d3f', 2, 1, 12, 8], ['#2f7d3f', 3, 9, 10, 3], ['#2f7d3f', 5, 12, 6, 2], ['#2f7d3f', 7, 14, 2, 1], ['#58b26a', 2, 1, 2, 8], ['#f6eed8', 5, 5, 6, 6], ['#f6eed8', 4, 3, 2, 2], ['#f6eed8', 7, 3, 2, 2], ['#f6eed8', 10, 3, 2, 2], [DK, 7, 8, 2, 3]],
  back: [[ST2, 3, 3, 9, 2], [ST2, 11, 4, 2, 8], [ST2, 5, 11, 7, 2], [ST2, 3, 9, 2, 6], [ST2, 1, 11, 2, 2], [ST2, 5, 8, 1, 8]],
  ship: [[BR, 1, 11, 14, 2], [K, 3, 13, 10, 2], [K, 7, 1, 1, 10], ['#efe8d4', 3, 3, 9, 7], ['#c6bca2', 3, 8, 9, 2], ['#efe8d4', 12, 5, 2, 4]],
  camel: [[BR, 3, 5, 8, 5], ['#a97b50', 3, 5, 8, 2], ['#a97b50', 10, 1, 3, 6], ['#a97b50', 12, 2, 4, 3], [K, 11, 0, 2, 2], [K, 3, 10, 2, 5], [K, 8, 10, 2, 5], [K, 1, 5, 2, 4]],
  // Shahar oynasidagi binolar
  port: [['#44729a', 0, 0, 13, 16], ['#c9b27c', 13, 0, 1, 16], ['#7f9f56', 14, 0, 2, 16], [BR, 1, 6, 12, 4], ['#a97b50', 1, 6, 12, 1], [K, 3, 5, 1, 1], [K, 7, 5, 1, 1], [K, 11, 5, 1, 1], [K, 3, 10, 1, 1], [K, 7, 10, 1, 1], [K, 11, 10, 1, 1], ['#5c8ab0', 2, 2, 3, 1], ['#5c8ab0', 7, 13, 4, 1]],
  market: [['#bba985', 0, 0, 16, 9], ['#9a9160', 0, 9, 16, 7], ['#cdbd98', 5, 2, 6, 6], ['#3f6187', 1, 6, 5, 2], ['#efe8d4', 3, 6, 1, 4], [RO, 1, 5, 5, 1], ['#3f6187', 1, 8, 5, 2], ['#d99a3c', 10, 6, 5, 2], ['#efe8d4', 12, 6, 1, 4], ['#7f9f56', 10, 5, 5, 1], ['#d99a3c', 10, 8, 5, 2], ['#b34a37', 10, 13, 5, 3]],
  walls: [['#6d6d6b', 0, 0, 16, 7], ['#7f817c', 0, 10, 16, 6], ['#a9a9a5', 0, 7, 16, 3], ['#a9a9a5', 1, 6, 1, 1], ['#a9a9a5', 4, 6, 1, 1], ['#a9a9a5', 7, 6, 1, 1], ['#a9a9a5', 14, 6, 1, 1], ['#c4c4bf', 10, 4, 3, 6], ['#c4c4bf', 10, 3, 1, 1], ['#c4c4bf', 12, 3, 1, 1], ['#454543', 11, 5, 1, 2], ['#38332d', 4, 8, 2, 2]],
  bridge: [['#81857b', 0, 0, 16, 16], ['#5d6676', 0, 5, 16, 6], ['#6e7889', 1, 8, 2, 1], ['#6e7889', 12, 7, 3, 1], ['#979a93', 5, 1, 6, 14], ['#c5c6c0', 5, 1, 1, 14], ['#c5c6c0', 10, 1, 1, 14], ['#74776f', 4, 6, 1, 4], ['#74776f', 11, 6, 1, 4]],
};
export function Icon({ n, size = 14 }: { n: string; size?: number }) {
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
          {onClose && <button className="sq" onClick={onClose} aria-label="Yopish">×</button>}
        </header>
      )}
      {open && children}
    </section>
  );
}
export function Fold({ open, onClick }: { open: boolean; onClick: () => void }) {
  return <button className="sq" onClick={onClick} aria-expanded={open} aria-label={open ? "Yig'ish" : 'Ochish'}><i className={open ? 'up' : 'dn'} /></button>;
}

/** Kim gapiryapti: hukmdor yuzi, burchagida davlat qalqoni. Mayda bekliklarda faqat qalqon */
export function Envoy({ client, id }: { client: Client; id: number }) {
  const face = client.face(id), shield = <Shield id={id} color={client.shade(id)} size={face ? 22 : 30} crest={client.crest(id)} />;
  return face ? <span className="envoy"><Portrait face={face} size={46} />{shield}</span> : shield;
}
