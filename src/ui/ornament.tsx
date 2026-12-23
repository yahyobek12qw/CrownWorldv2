import { memo, type ReactNode } from 'react';

/** Miniatyura unvoni: laj ichida oltin islimiy naqsh. O'rtadan ikki tomonga simmetrik */
export const Unvon = memo(function Unvon({ w, h }: { w: number; h: number }) {
  const gold = '#e0b24c', rose = '#e58f8f', light = '#fff3df';
  const r = h * 0.235, step = r * 1.72, n = Math.ceil(w / 2 / step) + 1, half: ReactNode[] = [];
  for (let i = 0; i < n; i++) for (const row of [0, 1]) {
    const cx = step * (i + 0.5), up = (i + row) % 2 ? 1 : -1, cy = row ? h * 0.74 : h * 0.26, pts: string[] = [], leaves: ReactNode[] = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, a = Math.PI + up * t * Math.PI * 3.3, q = r * (1.02 - t * 0.8), x = cx + q * Math.cos(a), y = cy + q * Math.sin(a);
      pts.push(`${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
      if (k % 6 === 3 && k < 34) { const s = r * (0.42 - t * 0.2), deg = (a * 180) / Math.PI + (up > 0 ? 62 : -62); leaves.push(<path key={k} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(0)})`} d={`M0 0 C ${s * 0.35} ${-s * 0.42} ${s * 0.85} ${-s * 0.3} ${s} 0 C ${s * 0.7} ${s * 0.16} ${s * 0.3} ${s * 0.2} 0 0Z`} fill={gold} />); }
    }
    half.push(<g key={`${i}${row}`}><path d={pts.join('')} fill="none" stroke={gold} strokeWidth={Math.max(0.9, r * 0.05)} strokeLinecap="round" />{leaves}
      {Array.from({ length: 6 }, (_, k) => <circle key={k} cx={cx + r * 0.12 * Math.cos((k * Math.PI) / 3)} cy={cy + r * 0.12 * Math.sin((k * Math.PI) / 3)} r={r * 0.09} fill={rose} />)}<circle cx={cx} cy={cy} r={r * 0.07} fill={light} /></g>);
  }
  return (
    <svg className="unvon" width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width={w} height={h} fill="#1f3690" />
      <g opacity={0.6}><g transform={`translate(${w / 2} 0)`}>{half}</g><g transform={`translate(${w / 2} 0) scale(-1 1)`}>{half}</g></g>
    </svg>
  );
});
