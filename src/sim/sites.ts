import { SITE, SITE_COUNT, SITE_KINDS, T, type SiteKind } from '../config';
import { hashSeed, Rng } from './rng';
import { components, type World } from './worldgen';

/** Xaritadagi noyob joy. Katak kimning yerida bo'lsa, foydasi o'shaniki. */
export interface Site { cell: number; kind: SiteKind; owner: number }

/** Bitta davlatning hamma noyob joylaridan yig'ilgan foydasi */
export interface Perks { gold: number; income: number; cap: number; grow: number; muster: number; price: number; trade: number; guard: number; pace: number }
export const NO_PERKS: Readonly<Perks> = { gold: 0, income: 1, cap: 1, grow: 1, muster: 1, price: 1, trade: 1, guard: 1, pace: 1 };

export function perksOf(sites: Site[], nations: number): Perks[] {
  const all = Array.from({ length: nations }, () => ({ ...NO_PERKS }));
  for (const s of sites) {
    const p = all[s.owner];
    if (!s.owner || !p) continue;
    switch (s.kind) {
      case 'mine': p.gold += SITE.mine; break;
      case 'ancient': p.cap += SITE.ancient; break;
      case 'spring': p.grow += SITE.spring; break;
      case 'iron': p.muster += SITE.iron; break;
      case 'marble': p.price *= 1 - SITE.marble; break;
      case 'caravan': p.trade += SITE.caravan; break;
      case 'fort': p.guard += SITE.fort; break;
      case 'horses': p.pace += SITE.horses; break;
      case 'wonder': p.income += SITE.wonder; p.cap += SITE.wonder; p.muster += SITE.wonder; break;
    }
  }
  return all;
}

/** Har tur o'ziga mos yerda turadi: kon tog' yonida, yaylov dashtda */
const LIKES: Record<SiteKind, readonly number[]> = {
  mine: [T.MOUNTAIN, T.SNOW], iron: [T.MOUNTAIN, T.SNOW], marble: [T.MOUNTAIN, T.DESERT], ancient: [T.DESERT, T.STEPPE], spring: [T.FOREST],
  caravan: [T.STEPPE, T.DESERT], fort: [T.MOUNTAIN, T.FOREST], horses: [T.STEPPE, T.GRASS], wonder: [],
};

/**
 * Joylarni dunyo urug'idan topadi, o'yin tasodifiga tegmaydi: eski saqlovga ham xuddi shunday qo'shiladi.
 * avoid: turgan shaharlar, ularning ustiga tushmaydi.
 */
export function placeSites(world: World, avoid: number[] = []): Site[] {
  const { w, h, terrain, sea } = world, rng = new Rng(hashSeed(`${world.seed}|${world.size}|joy`)), want = SITE_COUNT[world.size];
  const big = new Uint8Array(w * h);
  let sx = 0, sy = 0, n = 0;
  components(terrain, w, h, (land, cells) => {
    if (land && cells.length > 2500) for (const c of cells) { big[c] = 1; sx += c % w; sy += (c / w) | 0; n++; }
  });
  if (!n) return [];
  sx /= n; sy /= n;
  const near = (list: number[], x: number, y: number, r: number) => list.some((c) => (c % w - x) ** 2 + (((c / w) | 0) - y) ** 2 < r * r);
  /** Atrofi quruq va tekis: rasmi suv ustiga chiqib qolmaydi */
  const fits = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const t = terrain[(y + dy) * w + x + dx]; if (!t || t === T.RIVER || sea[(y + dy) * w + x + dx]) return false; }
    const t = terrain[y * w + x];
    return t !== T.MOUNTAIN && t !== T.SNOW && t !== T.SWAMP;
  };
  const shuffled = () => { const a = SITE_KINDS.filter((k) => k !== 'wonder' && k !== 'mine'); for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const kinds: SiteKind[] = ['wonder', 'mine', ...shuffled(), 'mine', ...shuffled()].slice(0, want) as SiteKind[];
  const out: Site[] = [], taken: number[] = [], apart = Math.sqrt(n / want);
  for (const kind of kinds) {
    let best = -1;
    for (let gap = apart * 0.85, away = 36; best < 0 && gap > 14; gap *= 0.8, away *= 0.9) {
      let top = -Infinity;
      for (let k = 0; k < 900; k++) {
        const x = 8 + rng.int(w - 16), y = 8 + rng.int(h - 16), c = y * w + x;
        if (!big[c] || !fits(x, y) || near(taken, x, y, gap) || near(world.realmStarts, x, y, away) || near(avoid, x, y, SITE.clear)) continue;
        let v = rng.next() * 6;
        if (kind === 'wonder') v = -Math.hypot(x - sx, y - sy);
        else for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (LIKES[kind].includes(terrain[(y + dy) * w + x + dx])) v++;
        if (v > top) { top = v; best = c; }
      }
    }
    if (best < 0) continue;
    taken.push(best);
    out.push({ cell: best, kind, owner: 0 });
  }
  return out;
}
