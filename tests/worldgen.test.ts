import { describe, expect, it } from 'vitest';
import { SIZES, T, WORLD_TYPES } from '../src/config';
import { generateWorld, START_RADIUS, startQuality } from '../src/sim/worldgen';

describe('xarita', () => {
  it("bir xil urug' bir xil dunyo, boshqa urug' boshqa dunyo beradi", () => {
    const a = generateWorld('test', 'S', 'random');
    const b = generateWorld('test', 'S', 'random');
    const c = generateWorld('test2', 'S', a.type);
    expect(Buffer.compare(a.terrain, b.terrain)).toBe(0);
    expect(a.realmStarts).toEqual(b.realmStarts);
    let same = 0;
    for (let i = 0; i < a.terrain.length; i++) if (a.terrain[i] === c.terrain[i]) same++;
    expect(same / a.terrain.length).toBeLessThan(0.8);
  });

  it.each(WORLD_TYPES)('%s: adolatli joylar, daryo va quruqlik bor', (type) => {
    for (const seed of ['1', '2', '3']) {
      const w = generateWorld(seed, 'S', type);
      expect(w.realmStarts.length).toBe(SIZES.S.realms);
      expect(w.minorStarts.length).toBe(SIZES.S.minors);
      const q = startQuality(w);
      const all = w.realmStarts.map((c) => q(c % w.w, Math.floor(c / w.w), START_RADIUS));
      expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.16);
      const share = w.land / (w.w * w.h);
      expect(share).toBeGreaterThan(0.3);
      expect(share).toBeLessThan(0.7);
      expect(w.terrain.filter((t) => t === T.RIVER).length).toBeGreaterThan(150);
    }
  });
});
