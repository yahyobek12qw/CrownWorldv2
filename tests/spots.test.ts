import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/sim/worldgen';
import { Sim } from '../src/sim/sim';
import { citySpot, landSpot, siteSpot, startSpot, type Land } from '../src/ui/spots';
import type { SizeId } from '../src/config';

/** Ko'rsatmaga so'zma-so'z amal qiladigan yangi o'yinchi: qaysi soniyada nimaga erishdi */
function novice(seed: string, size: SizeId, limit = 300) {
  const world = generateWorld(seed, size), s = new Sim(world, { seed, size, difficulty: 0, name: 'Men', color: 0xffffff });
  const m: Land = { w: world.w, h: world.h, terrain: world.terrain, starts: world.realmStarts }, me = s.s.nations[s.s.player], own = s.s.owner;
  const spot = startSpot(m, own, s.s.sites);
  if (!spot) return { seed, spot: false } as const;
  s.command({ t: 'start', cell: spot.cell });
  const out = { seed, spot: true, alive: me.alive, land: 0, site: 0, city: 0, kind: spot.site.kind };
  const start = me.cells;
  let goal = 0;
  for (let i = 0; i < limit * 10 && !(out.site && out.city); i++) {
    // Har 7 soniyada bitta bosish: odam ham shoshmaydi
    if (i % 70 === 30 && me.ready > 40 && !out.site) {
      const q = i < 100 ? null : siteSpot(m, own, me.id, s.s.sites), cell = q ? q.cell : landSpot(m, own, me.id, spot.site.cell);
      if (q) goal ||= s.time;
      if (cell >= 0) s.command({ t: 'attack', cell, share: 0.5 });
    }
    if (i % 50 === 0 && !out.city && me.gold >= s.cityPrice(me)) { const cell = citySpot(m, own, me.id, s.s.cities, s.s.sites); if (cell >= 0) { s.command({ t: 'city', cell }); if (s.s.cities.some((c) => c.cell === cell)) out.city = s.time; } }
    s.step();
    if (!out.land && me.cells > start * 1.5) out.land = s.time;
    if (!out.site && s.s.sites.some((q) => q.owner === me.id)) out.site = s.time;
  }
  return out;
}

describe("boshlang'ich ko'rsatmalar", () => {
  it.each([['KOR1', 'S'], ['KOR2', 'M'], ['KOR3', 'L']] as [string, SizeId][])("%s (%s): ko'rsatilgan joylarni bosgan odam yer, noyob joy va shahar oladi", (seed, size) => {
    const r = novice(seed, size);
    expect(r).toMatchObject({ spot: true, alive: true });
    if (!r.spot) return;
    expect(r.land).toBeGreaterThan(0);
    expect(r.land).toBeLessThan(30);
    expect(r.site).toBeGreaterThan(0);
    expect(r.site).toBeLessThan(180);
    expect(r.city).toBeGreaterThan(0);
  });
});
