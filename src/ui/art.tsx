import { useId } from 'react';
import { CRESTS } from '../sim/faces';

/** Rasmlar faqat oyna ochilganda yuklanadi, xaritaga aloqasi yo'q. Hammasi public/art ichida. */
const COLS = 8, CELL = 40, SHEET = '/art/crests.webp';

/** Gerb rasmi: katta varaqdan bitta katak. x, y, size: atrofdagi svg birligida */
export function Emblem({ n, x, y, size }: { n: number; x: number; y: number; size: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} style={{ overflow: 'hidden' }} viewBox={`${(n % COLS) * CELL} ${Math.floor(n / COLS) * CELL} ${CELL} ${CELL}`}>
      <image href={SHEET} width={COLS * CELL} height={(CRESTS / COLS) * CELL} style={{ imageRendering: 'pixelated' }} />
    </svg>
  );
}

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
const lum = (c: number) => ((c >> 16) * 3 + ((c >> 8) & 255) * 6 + (c & 255)) / 2550;
/** Ikkinchi ranglar: krem, qora, to'q qizil, zangori, o'rmon yashili, binafsha */
const SECOND = [0xeadfc4, 0x241d18, 0x8e2a22, 0x23476e, 0x265a38, 0x55306b];
const hue = (a: number, b: number) => Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));

/**
 * Davlat bayrog'i: matosi davlatning o'z rangida, naqshi va ikkinchi rangi raqamidan, o'rtasida gerbi.
 * Shuning uchun bitta o'yinda ikkita bir xil bayroq bo'lmaydi.
 */
export function Flag({ id, color, crest, h = 60 }: { id: number; color: number; crest: number; h?: number }) {
  const key = useId(), W = 44, H = 60, mix = Math.imul(id + 7, 2654435761) >>> 0;
  const fit = SECOND.filter((c) => Math.abs(lum(c) - lum(color)) > 0.16 && hue(c, color) > 130), two = css(fit[mix % fit.length] ?? 0xeadfc4), pat = (mix >>> 8) % 7;
  return (
    <svg className="flag" width={(W * h) / H} height={h} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden>
      <clipPath id={key}><path d={`M2 4H42V52L32 60L22 52L12 60L2 52Z`} /></clipPath>
      <g clipPath={`url(#${key})`}>
        <rect width={W} height={H} fill={css(color)} />
        <g fill={two}>
          {pat === 0 && <><rect x={2} y={4} width={5} height={H} /><rect x={37} y={4} width={5} height={H} /></>}
          {pat === 1 && <rect y={4} width={W} height={10} />}
          {pat === 2 && <><rect y={6} width={W} height={3} /><rect y={43} width={W} height={3} /><rect x={4} y={6} width={3} height={40} /><rect x={37} y={6} width={3} height={40} /></>}
          {pat === 3 && <rect y={44} width={W} height={H} />}
          {pat === 4 && <rect x={22} width={22} height={H} />}
          {pat === 5 && <polygon points="2,4 42,4 2,56" />}
          {pat === 6 && <><rect y={4} width={W} height={5} /><rect y={12} width={W} height={2} /><rect y={43} width={W} height={2} /><rect y={48} width={W} height={12} /></>}
        </g>
        {/* Mato buklamalari */}
        <rect x={2} width={7} height={H} fill="#fff" opacity={0.12} /><rect x={29} width={13} height={H} fill="#000" opacity={0.14} />
      </g>
      <rect y={0} width={W} height={4} fill="#7c705c" /><rect y={3} width={W} height={1} fill="#4a4030" />
      <Emblem n={crest} x={5} y={10} size={34} />
    </svg>
  );
}

/** Hukmdor yuzi */
export function Portrait({ face, size = 64 }: { face: string; size?: number }) {
  return <img className="face" src={`/art/face/${face}.webp`} width={size} height={size} alt="" decoding="async" draggable={false} />;
}

export type SceneName = 'fall' | 'piece' | 'clue' | 'traitor' | 'judge' | 'child' | 'scribe' | 'betrayal' | 'oath' | 'crown' | 'victory' | 'defeat';
/** Muhim voqea manzarasi, eni oynaga moslashadi */
export function Scene({ name }: { name: SceneName }) {
  return <img className="scene" src={`/art/scene/${name}.webp`} alt="" decoding="async" draggable={false} />;
}
