import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SIZES, T, type SizeId } from '../src/config';
import { generateWorld, likeness, outline, START_RADIUS, startQuality } from '../src/sim/worldgen';
import { oldWorld, type OldType } from '../src/sim/worldgen4';
import { freshSeed } from '../src/ui/seed';

describe('xarita', () => {
  it("bir xil urug' bir xil dunyo, boshqa urug' boshqa dunyo beradi", () => {
    const a = generateWorld('test', 'S'), b = generateWorld('test', 'S'), c = generateWorld('test2', 'S');
    expect(Buffer.compare(a.terrain, b.terrain)).toBe(0);
    expect(a.realmStarts).toEqual(b.realmStarts);
    let same = 0;
    for (let i = 0; i < a.terrain.length; i++) if (a.terrain[i] === c.terrain[i]) same++;
    expect(same / a.terrain.length).toBeLessThan(0.7);
  });

  it.each(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'])("%s-urug': adolatli joylar, daryo, dengiz va quruqlik bor", (seed) => {
    const w = generateWorld(seed, 'S');
    expect(w.realmStarts.length).toBe(SIZES.S.realms);
    expect(w.minorStarts.length).toBe(SIZES.S.minors);
    const q = startQuality(w);
    const all = w.realmStarts.map((c) => q(c % w.w, Math.floor(c / w.w), START_RADIUS));
    expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.16);
    const share = w.land / (w.w * w.h);
    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.7);
    expect(w.parts[0]).toBeGreaterThan(0);
    expect(w.terrain.filter((t) => t === T.RIVER).length).toBeGreaterThan(150);
    expect(w.sea.filter(Boolean).length).toBeGreaterThan(20000);
  });

  it("ketma-ket ochilgan xaritalar bir-biriga o'xshamaydi", () => {
    const past: [string, SizeId][] = [];
    for (let i = 0; i < 40; i++) past.push([freshSeed('S', past.slice(-16)), 'S']);
    const all = past.map((p) => outline(...p));
    // 1 = bir xil. Eski olti turda oxirgi 16 xarita ichidan eng o'xshashi odatda 0,5, ba'zan 0,75 edi
    all.forEach((a, i) => { for (const b of all.slice(Math.max(0, i - 16), i)) expect(likeness(a, b)).toBeLessThan(0.42); });
  });

  // Izlar 0.9 kodi bilan olingan: o'zgarsa, eski saqlangan o'yinlar noto'g'ri xaritada ochiladi
  it.each(Object.entries({
    continent: '1c9d6139b4d8', twin: 'e674bbd2dc52', archipelago: '4204a3dd9074', innersea: '57fb220f0567', ring: '5730bd547e65', valley: '31f3d1e37836',
  }))('eski saqlovdagi %s dunyosi aynan qayta quriladi', (type, print) => {
    const w = oldWorld('eski', 'S', type as OldType);
    expect(createHash('sha1').update(w.terrain).update(w.height).update(w.sea).update(JSON.stringify([w.realmStarts, w.minorStarts])).digest('hex').slice(0, 12)).toBe(print);
  });
});
