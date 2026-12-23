import type { SizeId } from '../config';
import { likeness, outline } from '../sim/worldgen';

const KEY = 'crownworld2.seen', KEEP = 16, TRIES = 12;
type Seen = [seed: string, size: SizeId];
const seen = (): Seen[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

/** Ko'rsatilgan xaritani eslab qoladi: keyingilari unga o'xshamasin */
export function remember(seed: string, size: SizeId): void {
  const list = seen().filter((q) => q[0] !== seed || q[1] !== size);
  try { localStorage.setItem(KEY, JSON.stringify([...list, [seed, size]].slice(-KEEP))); } catch { /* maxfiy rejim */ }
}

const roll = (): string => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0].toString(36).toUpperCase();
};

/** Bir nechta tasodifiy urug'dan oxirgi ko'rilgan xaritalarga eng kam o'xshaydigani tanlanadi */
export function freshSeed(size: SizeId, past: Seen[] = seen()): string {
  const old = past.map((q) => outline(...q));
  let best = roll(), low = 9;
  for (let k = 0; k < TRIES && old.length; k++) {
    const seed = roll(), o = outline(seed, size), v = Math.max(...old.map((q) => likeness(q, o)));
    if (v < low) { low = v; best = seed; }
  }
  return best;
}
