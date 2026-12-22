import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COUNTS } from '../src/config';
import { CRESTS, FACES, pickFace } from '../src/sim/faces';

describe('rasmlar', () => {
  it("har yuzning rasmi bor, ortiqcha rasm yo'q", () => {
    for (const f of FACES) expect(existsSync(`public/art/face/${f.id}.webp`), f.id).toBe(true);
    expect(readdirSync('public/art/face').length).toBe(FACES.length);
    expect(new Set(FACES.map((f) => f.id)).size).toBe(FACES.length);
  });
  it('eng ko\'p davlatda ham gerb va yuz takrorlanmaydi', () => {
    expect(CRESTS).toBeGreaterThan(COUNTS.realms[1]);
    expect(FACES.length).toBeGreaterThan(COUNTS.realms[1]);
  });
  it('yuz odamga mos tanlanadi va bir marta beriladi', () => {
    const used = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const id = pickFace({ sex: 'f', age: 'old', temper: 'kind' }, used, () => 0.5);
      expect(id.startsWith(i < 3 ? 'f-old-kind' : i < 18 ? 'f-old' : 'f-')).toBe(true);
    }
    expect(used.size).toBe(20);
  });
  it('rasmlar yengil', () => {
    const size = (d: string) => readdirSync(d).map((f) => statSync(`${d}/${f}`).size);
    expect(statSync('public/art/crests.webp').size).toBeLessThan(30_000);
    expect(Math.max(...size('public/art/face'))).toBeLessThan(8_000);
    expect(Math.max(...size('public/art/scene'))).toBeLessThan(30_000);
  });
});
