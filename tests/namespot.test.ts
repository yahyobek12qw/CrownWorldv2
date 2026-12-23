import { describe, expect, it } from 'vitest';
import { numberAt, numberSpot, type NameShape } from '../src/render/namespot';
import { placeLabels } from '../src/sim/labels';
import { Sim } from '../src/sim/sim';
import { generateWorld } from '../src/sim/worldgen';

const W = 200, H = 120;
/** Yer: berilgan shart bajarilgan kataklar id=1, qolgani id=2 */
const land = (mine: (x: number, y: number) => boolean, rest = 2) => Uint8Array.from({ length: W * H }, (_, i) => (mine(i % W, (i / W) | 0) ? 1 : rest));
const at = (n: NameShape, p: { q: number; side: 1 | -1 }) => {
  const [x, y] = numberAt(n, p, n.size * 0.4);
  return [n.x + x * Math.cos(n.a) - y * Math.sin(n.a), n.y + x * Math.sin(n.a) + y * Math.cos(n.a)];
};

describe('aholi soni joyi', () => {
  const name: NameShape = { x: 100, y: 60, a: 0, size: 20, bow: 0, half: 50 };
  it("joy bo'lsa, nomning o'rtasi ostida turadi", () => {
    expect(numberSpot(land(() => true), W, H, 1, name, 2.5)).toEqual({ q: 0, side: 1 });
  });
  it("nom osti raqib yeri bo'lsa, son o'z yeriga suriladi", () => {
    const o = land((x, y) => y < 62 || x > 120), p = numberSpot(o, W, H, 1, name, 2.5)!;
    const [x, y] = at(name, p);
    expect(o[Math.floor(y) * W + Math.floor(x)]).toBe(1);
    const up = land((_, y) => y < 62), q = numberSpot(up, W, H, 1, name, 2.5)!;
    expect(q.side).toBe(-1);
  });
  it("hamma joy raqibniki bo'lsa, son yozilmaydi", () => {
    expect(numberSpot(land((_, y) => y > 56 && y < 62), W, H, 1, name, 2.5)).toBeNull();
  });
  it('haqiqiy dunyoda son hech qachon boshqa davlat yeriga tushmaydi', () => {
    const w = generateWorld('son-joyi', 'S'), s = new Sim(w, { seed: 'son-joyi', size: 'S', difficulty: 1, name: 'Men', color: 0xffffff } as never);
    let all = 0, shown = 0;
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 700; i++) s.step();
      const seen = new Set<number>();
      for (const l of placeLabels(s)) {
        if (seen.has(l.n) || l.len < 24) continue;
        seen.add(l.n);
        const wide = s.s.nations[l.n].name.length * 0.52, size = Math.min((l.len * 0.86) / wide, l.thick * 0.62);
        const n: NameShape = { x: l.x, y: l.y, a: l.angle, size, bow: l.bow, half: Math.max(wide * size, Math.min(l.len * 0.8, wide * size * 2.3)) / 2 };
        const own = (p: { q: number; side: 1 | -1 }) => { const [x, y] = at(n, p); return s.s.owner[Math.floor(y) * s.w + Math.floor(x)] ?? 0; };
        const p = numberSpot(s.s.owner, s.w, s.h, l.n, n, 2.5);
        all++;
        if (!p) continue;
        shown++;
        expect([0, l.n]).toContain(own(p));
      }
    }
    expect(shown / all).toBeGreaterThan(0.8);
  });
});
