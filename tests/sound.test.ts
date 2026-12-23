import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../src/sim/sim';
import { allowed, cue, RULE, type Effect } from '../src/sound/cues';
import { Score } from '../src/sound/score';
import { BAR, EFFECTS, MUSIC } from '../src/sound/sheet';

const side = { me: 1, minor: (n: number) => n > 20 };

describe('ovoz', () => {
  it("har tovushning qoidasi va fayldagi joyi bor, bo'laklar ustma-ust tushmaydi", () => {
    expect(Object.keys(RULE).sort()).toEqual(Object.keys(EFFECTS).sort());
    for (const sheet of [EFFECTS, MUSIC]) {
      const rows = Object.values(sheet) as [number, number][];
      for (let i = 1; i < rows.length; i++) expect(rows[i][0]).toBeGreaterThan(rows[i - 1][0] + rows[i - 1][1]);
    }
    // Fon va nog'ora bir xil usulda aylanadi, aks holda kuydan siljib ketadi
    expect(MUSIC.bed[1]).toBeCloseTo(BAR * 8, 3);
    expect(MUSIC.drums[1]).toBeCloseTo(BAR * 4, 3);
  });

  it('fayllar joyida va telefon uchun yengil', () => {
    const size = (n: string) => readFileSync(new URL(`../public/sound/${n}.mp3`, import.meta.url)).length / 1024;
    expect(size('effects')).toBeLessThan(500);
    expect(size('music')).toBeLessThan(1100);
  });

  it("o'yinchiga tegishli voqea eshitiladi, begonalarniki jim o'tadi", () => {
    const at = (e: SimEvent) => cue(e, side);
    expect(at({ k: 'war', a: 5, b: 1 })).toBe('war');
    expect(at({ k: 'war', a: 30, b: 1 })).toBe('alarm');
    expect(at({ k: 'war', a: 5, b: 6 })).toBe('');
    expect(at({ k: 'peace', a: 5, b: 6 })).toBe('');
    expect(at({ k: 'peace', a: 5, b: 1 })).toBe('peace');
    expect(at({ k: 'cityTaken', cell: 0, by: 1, from: 5, ruin: false, loot: 0 })).toBe('taken');
    expect(at({ k: 'cityTaken', cell: 0, by: 5, from: 1, ruin: false, loot: 0 })).toBe('lost');
    expect(at({ k: 'cityTaken', cell: 0, by: 5, from: 6, ruin: false, loot: 0 })).toBe('');
    expect(at({ k: 'end', win: true, by: 1 })).toBe('win');
    expect(at({ k: 'end', win: false, by: 5 })).toBe('lose');
  });

  it("baland tovushlar ustma-ust tushmaydi: muhimrog'i qoladi, bir xili tez-tez qaytarilmaydi", () => {
    const busy = { till: 10, rank: RULE.taken[0] };
    expect(allowed('built', 9, undefined, busy)).toBe(false);
    expect(allowed('war', 9, undefined, busy)).toBe(true);
    expect(allowed('built', 10, undefined, busy)).toBe(true);
    expect(allowed('tap', 9, undefined, busy)).toBe(true);
    expect(allowed('alarm', 12, 9, busy)).toBe(false);
    expect(allowed('alarm', 14, 9, busy)).toBe(true);
  });

  it("musiqa bir xil band bilan ketma-ket qaytmaydi, urushda ney chalinmaydi va jimlik ham bo'ladi", () => {
    let n = 3;
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647, score = new Score(), calm = Array.from({ length: 300 }, () => score.next(false, random));
    expect(calm.slice(0, 5)).toEqual(['daromad', 'miyon', 'avj', 'furovard', null]);
    for (let i = 1; i < calm.length; i++) if (calm[i]) expect(calm[i]).not.toBe(calm[i - 1]);
    expect(calm.filter((q) => !q).length).toBeGreaterThan(75);
    const war = Array.from({ length: 200 }, () => score.next(true, random));
    expect(war[0]).not.toBeNull();
    expect(war.some((q) => q?.startsWith('ney'))).toBe(false);
    expect(new Set<Effect | string>(war.filter(Boolean) as string[]).size).toBe(4);
  });
});
