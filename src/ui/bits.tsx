import { useEffect, useRef, type ReactNode } from 'react';
import { INK } from '../render/sprites';

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** Gerb: davlat raqami va rangidan yaratiladi, shuning uchun har davlatniki boshqacha. */
export function Emblem({ id, color, size = 24 }: { id: number; color: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.clearRect(0, 0, 12, 14);
    const shape = (y: number) => (y < 8 ? 5 : 5 - (y - 7));
    const light = ((color >> 16) * 3 + ((color >> 8) & 255) * 6 + (color & 255)) / 10 > 150;
    const mark = light ? '#3b2a1c' : '#f3e3b8';
    for (let y = 0; y < 13; y++) {
      const k = Math.max(0, shape(y));
      g.fillStyle = INK.line; g.fillRect(5 - k, y, 2 * k + 2, 1);
      if (y > 0 && k > 0 && y < 12) { g.fillStyle = css(color); g.fillRect(6 - k, y, 2 * k, 1); }
    }
    g.fillStyle = mark;
    const p = (x: number, y: number, w = 1, h = 1) => g.fillRect(x, y, w, h);
    switch (id % 8) {
      case 0: p(5, 2, 2, 8); p(2, 4, 8, 2); break; // xoch nur
      case 1: p(4, 3, 4, 1); p(3, 4, 2, 3); p(4, 7, 4, 1); p(7, 5, 1, 1); break; // hilol
      case 2: p(2, 3, 8, 2); p(2, 7, 8, 1); break; // yo'llar
      case 3: p(5, 2, 2, 2); p(4, 4, 4, 2); p(3, 6, 6, 1); p(5, 7, 2, 2); break; // gumbaz
      case 4: for (let i = 0; i < 7; i++) p(2 + i, 2 + i, 2, 1); break; // qiyshiq
      case 5: p(5, 3, 2, 6); p(4, 4, 4, 4); p(3, 5, 6, 2); break; // yulduz
      case 6: p(3, 3, 2, 2); p(7, 3, 2, 2); p(5, 6, 2, 2); break; // uch nuqta
      default: p(3, 3, 1, 5); p(8, 3, 1, 5); p(5, 2, 2, 7); // minoralar
    }
  }, [id, color]);
  return <canvas ref={ref} width={12} height={14} className="px" style={{ width: size * 0.857, height: size }} />;
}

const ICON: Record<string, string[]> = {
  gold: ['..yyyy..', '.yYYYYy.', 'yYyyYYoy', 'yYyYYYoy', 'yYyYYYoy', 'yYYYYYoy', '.yooooy.', '..yyyy..'],
  people: ['.ss..ss.', '.ss..ss.', 'bbbbtttt', 'bbbbtttt', 'bbbbtttt', '.bb..tt.', '.bb..tt.', '........'],
  sword: ['......ww', '.....www', '....www.', 'k..www..', 'kkwww...', '.kkw....', 'dkkkk...', 'dd..k...'],
  city: ['...t....', '..ttt...', '.ttttt..', '.cccccs.', 'scccccss', 'scdccdcs', 'scdccdcs', 'ssssssss'],
  time: ['kkkkkkk.', '.y...y..', '.yyyyy..', '..yyy...', '...y....', '..y.y...', '.yyyyy..', 'kkkkkkk.'],
  peace: ['......w.', 'w....ww.', 'ww..www.', '.wwwwwww', '..wwwww.', '...www..', '..gw....', '.g......'],
  pact: ['pppppp..', 'pkkkkp..', 'pppppp..', 'pkkkkp..', 'pppppp..', 'pkkppr..', 'pppprrr.', '.....r..'],
  crown: ['........', 'y..yy..y', 'yy.yy.yy', 'yyyyyyyy', 'YYYYYYYY', 'yrytyyry', 'oooooooo', '........'],
  alarm: ['.rrrrrr.', 'rrrwwrrr', 'rrrwwrrr', 'rrrwwrrr', 'rrrwwrrr', 'rrrrrrrr', 'rrrwwrrr', '.rrrrrr.'],
  ruin: ['........', 's.......', 's..s...s', 'ss.s..ss', 'ssss..ss', 'scccs.cs', 'scdccsds', 'ssdsssds'],
  port: ['bbbbbbbb', 'bbkbbbbb', 'bbkwwbbb', 'bbkwwwbb', 'bdddddbb', 'bbdddbbb', 'kkkkkkkk', 'dbdbbdbd'],
  market: ['rwrwrwrw', 'rwrwrwrw', '.r.w.r.w', 'c......c', 'cyygggkc', 'dddddddd', 'dccccccd', 'd......d'],
  walls: ['w.w..w.w', 'www..www', 'wkwwwwkw', 'wwwwwwww', 'wkwkkwkw', 'wwwddwww', 'wkwddwkw', 'kkkddkkk'],
  bridge: ['........', '..wwww..', 'wwwwwwww', 'wkkwwkkw', 'wkbkkbkw', 'kbbbbbbk', 'bbbbbbbb', 'bbbbbbbb'],
  camel: ['......cc', '...r..ck', '.crrc.c.', 'ccrrccc.', 'ccccccc.', 'c.c..cc.', 'k.k..k.k', '........'],
  ship: ['...k....', '...kww..', '...kwww.', '...kwww.', '...kww..', 'dddddddd', '.dddddd.', '........'],
};
const COL: Record<string, string> = {
  y: '#e8b23c', Y: '#ffd873', o: '#b87f22', s: '#d9a679', b: '#c65b3c', t: '#2fb3a8', w: '#e9eef0', k: '#a07a4a', d: '#7b5434', c: '#cfa36b', g: '#6a9c4c', p: '#eadcb8', r: '#b83a2c',
};
export function Icon({ n, size = 20 }: { n: keyof typeof ICON | string; size?: number }) {
  const col = n === 'port' || n === 'bridge' ? { ...COL, b: '#3f86a0' } : COL;
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden>
      {ICON[n].flatMap((row, y) => [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={col[ch]} />)))}
    </svg>
  );
}

export function Panel({ title, children, className = '', onClose }: { title?: ReactNode; children: ReactNode; className?: string; onClose?: () => void }) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <header>
          <span>{title}</span>
          {onClose && <button className="x" onClick={onClose} aria-label="Yopish">×</button>}
        </header>
      )}
      {children}
    </section>
  );
}
