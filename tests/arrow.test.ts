import { describe, expect, it } from 'vitest';
import { around, line, nearEdge, strike, type Ground } from '../src/ui/arrow';

/** 40 x 9 maydon: 0..9 biz (1), 10..19 qo'shni (2), 20..29 uning ortidagi davlat (3), 30..34 suv, 35..39 egasiz orol. Eng pastki uch qator egasiz */
const w = 40, h = 9;
const owner = new Uint8Array(w * h), terrain = new Uint8Array(w * h).fill(1);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const c = y * w + x;
  if (x >= 30 && x < 35) terrain[c] = 0;
  owner[c] = y > 5 || x >= 30 ? 0 : 1 + Math.floor(x / 10);
}
const g: Ground = { w, h, terrain, owner, me: 1 }, near = around(g), at = (x: number, y: number) => y * w + x;

describe('strelka', () => {
  it("chiziq boshidan oxirigacha uzluksiz", () => {
    const p = line(w, at(3, 7), at(20, 1));
    expect([p[0], p[p.length - 1], p.length]).toEqual([at(3, 7), at(20, 1), 18]);
    expect(line(w, at(4, 4), at(4, 4))).toEqual([at(4, 4)]);
  });
  it("qo'shnilar va yetib boriladigan egasiz yer topiladi, orol kirmaydi", () => {
    expect([...near.realms]).toEqual([2]);
    expect(near.open(at(25, 8))).toBe(true);
    expect(near.open(at(37, 4))).toBe(false);
  });
  it("uchi qo'shni yerida bo'lsa, aynan o'sha katak", () => { expect(strike(g, near, at(5, 2), at(15, 3))).toBe(at(15, 3)); });
  it("o'z yerimizda yoki suvda tugasa, buyruq yo'q", () => {
    expect(strike(g, near, at(5, 2), at(2, 2))).toBe(-1);
    expect(strike({ ...g, terrain: terrain.map((t, c) => (c % w >= 10 ? 0 : t)) }, near, at(5, 2), at(15, 2))).toBe(-1);
  });
  it("chegaradosh bo'lmagan davlatgacha tortilsa, yo'ldagi qo'shni olinadi", () => { expect(strike(g, near, at(5, 2), at(25, 2))).toBe(at(19, 2)); });
  it("suvga chiqib ketgan uchi qirg'oqqa qaytadi", () => { expect(strike(g, near, at(5, 7), at(32, 7))).toBe(at(29, 7)); });
  it("yo'lda qo'shni bo'lsa ham, piyoda boriladigan egasiz yer o'zi olinadi", () => { expect(strike(g, near, at(5, 4), at(25, 7))).toBe(at(25, 7)); });
  it("orolga: yo'lda qo'shni bo'lmasa, orolning o'zi (kema)", () => { expect(strike(g, near, at(5, 7), at(37, 8))).toBe(at(37, 8)); });
  it("chegaraga yaqinlik", () => {
    expect(nearEdge(g, at(8, 3), 3)).toBe(true);
    expect(nearEdge(g, at(3, 1), 3)).toBe(false);
  });
});
