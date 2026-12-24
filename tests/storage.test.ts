import { describe, expect, it } from 'vitest';
import type { SimState } from '../src/sim/sim';
import { victim, type SaveRow } from '../src/worker/storage';

const row = (slot: string, born: number, time: number, more: Partial<SaveRow> = {}): SaveRow =>
  ({ slot, at: 0, name: 'Men', time, share: 0.1, map: 5, state: { opt: { seed: 'A', size: 'S', difficulty: 0, name: 'Men', color: 1, born } } as unknown as SimState, ...more });

describe('saqlash joylari', () => {
  it("yangi o'yin oxirgi o'yinni o'chirmaydi, faqat ikkinchi tugamagan o'yin haqida so'raladi", () => {
    expect(victim([])).toBe(null);
    expect(victim([row('auto', 1, 900)])).toBe(null); // u "oldingi" ga ko'chadi
    const prev = row('oldingi', 1, 900);
    expect(victim([row('auto', 2, 900), prev])).toBe(prev);
  });

  it("tugagan yoki ikki daqiqadan qisqa o'yin uchun so'ralmaydi", () => {
    const auto = row('auto', 2, 900);
    expect(victim([auto, row('oldingi', 1, 900, { done: true })])).toBe(null);
    expect(victim([auto, row('oldingi', 1, 60)])).toBe(null);
    expect(victim([row('auto', 2, 60), row('oldingi', 1, 900)])).toBe(null); // qisqasi ko'chmaydi, oldingisi joyida qoladi
    expect(victim([row('auto', 2, 900, { done: true }), row('oldingi', 1, 900)])).toBe(null);
  });

  it("saqlangan o'yin ochilganda ham boshqasi so'ramasdan yo'qolmaydi", () => {
    const auto = row('auto', 2, 900), prev = row('oldingi', 1, 900), rows = [auto, prev];
    expect(victim(rows, auto)).toBe(null); // davom ettirish
    expect(victim(rows, prev)).toBe(null); // ikkalasi o'rin almashadi
    expect(victim(rows, row('1', 3, 500))).toBe(prev);
    expect(victim(rows, row('1', 2, 950))).toBe(null); // shu partiyaning uzoqroq o'ynalgani
    expect(victim(rows, row('1', 2, 300))).toBe(prev); // orqaga qaytish: hozirgisi "oldingi" ga ko'chadi
    // Oldingi joyda shu partiyaning eski nusxasi tursa, u hech kimga kerak emas
    expect(victim([auto, row('oldingi', 2, 600)])).toBe(null);
  });
});
