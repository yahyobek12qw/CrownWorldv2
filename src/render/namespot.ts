/** Xaritadagi davlat nomi: markazi, burchagi, harf bo'yi, egilishi va bo'yining yarmi (hammasi katakda) */
export interface NameShape { x: number; y: number; a: number; size: number; bow: number; half: number }
/** Aholi soni nomga nisbatan qayerda: q nom bo'ylab -1..1, side 1 = ostida, -1 = ustida */
export interface Spot { q: number; side: 1 | -1 }

const QS = [0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75];
const SPOTS: Spot[] = [...QS.map((q): Spot => ({ q, side: 1 })), ...QS.map((q): Spot => ({ q, side: -1 }))];

/** Son markazi, nomning o'z o'qlarida. small: sonning bo'yi */
export function numberAt(n: Pick<NameShape, 'size' | 'bow' | 'half'>, s: Spot, small: number): [number, number] {
  return [s.q * n.half, n.bow * s.q * s.q + s.side * (n.size * (s.side > 0 ? 0.52 : 0.6) + small * 0.3)];
}

/**
 * Son boshqa davlat yeriga tushsa, o'yinchi uni o'sha davlatniki deb o'qiydi. Shuning uchun avval butunlay o'z yeridagi joy,
 * bo'lmasa hech bo'lmaganda begona davlatga tegmaydigan joy olinadi. Joy topilmasa, son yozilmaydi.
 */
export function numberSpot(owner: ArrayLike<number>, w: number, h: number, id: number, n: NameShape, wide: number, last: Spot | null = null): Spot | null {
  const small = n.size * 0.4, c = Math.cos(n.a), s = Math.sin(n.a);
  let best: Spot | null = null, most = 0;
  for (const p of last ? [last, ...SPOTS] : SPOTS) {
    const [lx, ly] = numberAt(n, p, small);
    let own = 0, alien = 0;
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const X = lx + (i * wide * small) / 4, Y = ly + j * small * 0.4;
      const gx = Math.floor(n.x + X * c - Y * s), gy = Math.floor(n.y + X * s + Y * c);
      const o = gx < 0 || gy < 0 || gx >= w || gy >= h ? 0 : owner[gy * w + gx];
      if (o === id) own++; else if (o) alien++;
    }
    if (own === 15) return p;
    if (!alien && own > most) { most = own; best = p; }
  }
  return most >= 6 ? best : null;
}
