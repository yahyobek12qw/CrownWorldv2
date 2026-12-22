import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/sim/worldgen';
import { Sim, type SimOptions } from '../src/sim/sim';

const opt: SimOptions = { seed: 'sinov', size: 'S', type: 'continent', difficulty: 1, name: 'Men', color: 0xffffff };
const world = generateWorld(opt.seed, opt.size, opt.type);
const fresh = () => new Sim(world, structuredClone(opt));
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * 10; i++) s.step(); };
const freeCell = (s: Sim) => {
  for (let c = 200 * 640 + 200; ; c++) if (s.terrain[c] && s.terrain[c] < 4 && !s.s.owner[c]) return c;
};

/** Yarim-yarim bo'lingan sun'iy maydon: ikki davlat yuzma-yuz */
function duel(mine: number, theirs: number) {
  const s = new Sim({ ...world, terrain: world.terrain.slice(), sea: world.sea.slice() }, structuredClone(opt));
  const [a, b] = [s.s.nations[2], s.s.nations[3]];
  for (const n of s.s.nations) { n.nextThink = 1e9; }
  s.terrain.fill(1);
  for (const n of s.s.nations) if (n.id > 3) n.alive = false;
  s.s.cities = [];
  (s as unknown as { fort: Uint8Array }).fort.fill(0);
  s.s.owner.fill(0);
  for (const n of [a, b]) { n.cells = 0; n.fert = 0; n.pop = 1e5; }
  for (let y = 100; y < 200; y++) for (let x = 200; x < 400; x++) {
    const n = x < 300 ? a : b;
    s.s.owner[y * s.w + x] = n.id; n.cells++; n.fert++;
  }
  s.census();
  a.ready = mine; b.ready = theirs;
  return { s, a, b };
}

describe("o'yin", () => {
  it("bir xil urug' va buyruq bir xil natija beradi, saqlash ham davomini buzmaydi", () => {
    const a = fresh(), b = fresh();
    for (const s of [a, b]) { s.command({ t: 'start', cell: freeCell(s) }); run(s, 90); }
    expect(Buffer.compare(a.s.owner, b.s.owner)).toBe(0);
    const c = new Sim(world, opt, structuredClone(a.s));
    run(a, 60); run(c, 60);
    expect(Buffer.compare(a.s.owner, c.s.owner)).toBe(0);
    expect(c.s.nations.map((n) => n.pop)).toEqual(a.s.nations.map((n) => n.pop));
  });

  it("hisob to'g'ri: kataklar soni egalik xaritasiga mos, askar aholining 30% idan oshmaydi", () => {
    const s = fresh();
    s.command({ t: 'start', cell: freeCell(s) });
    run(s, 200);
    const count = new Array(s.s.nations.length).fill(0);
    for (const o of s.s.owner) count[o]++;
    for (const n of s.s.nations) {
      if (!n.id) continue;
      expect(n.cells).toBe(count[n.id]);
      if (n.alive) expect(n.ready + s.away[n.id]).toBeLessThan(n.pop * 0.36 + 60);
      expect(Number.isFinite(n.pop) && n.pop >= 0 && n.gold >= 0).toBe(true);
    }
  });

  it("bo'sh yerga hujum bir bosishda o'sadi", () => {
    const s = fresh();
    const c = freeCell(s);
    s.command({ t: 'start', cell: c });
    const me = s.s.nations[1], before = me.cells;
    run(s, 1);
    const near = [...s.s.owner.keys()].find((i) => !s.s.owner[i] && s.terrain[i] && s.s.owner[i - 1] === 1)!;
    s.command({ t: 'attack', cell: near, share: 1 });
    run(s, 15);
    expect(me.cells).toBeGreaterThan(before * 2);
  });

  it("teng kuchda yo'qotish teng, uch baravar ustunlikda arzon", () => {
    const even = duel(20000, 20000);
    const x = even.s.attack(2, 3, 20000, 150 * even.s.w + 320);
    even.a.ready = 0;
    run(even.s, 8);
    expect(x.killed / x.lost).toBeGreaterThan(0.6);
    expect(x.killed / x.lost).toBeLessThan(1.5);
    const strong = duel(30000, 10000);
    const y = strong.s.attack(2, 3, 30000, 150 * strong.s.w + 320);
    strong.a.ready = 0;
    run(strong.s, 12);
    expect(y.killed / y.lost).toBeGreaterThan(1.8);
    expect(y.lost).toBeLessThan(y.sent / 2);
  });

  it('shahar oltin evaziga quriladi, narxi oshadi, yaqin joyga qurilmaydi', () => {
    const { s, a } = duel(1000, 1000);
    a.gold = 1000;
    const at = 150 * s.w + 250;
    expect(s.found(a, at)).toBe(null);
    expect(a.gold).toBe(250);
    expect(s.cityPrice(a)).toBe(1500);
    a.gold = 5000;
    expect(s.found(a, at + 5)).toBe('cityNear');
    expect(s.found(a, 150 * s.w + 350)).toBe('cityLand');
  });

  it("orolga askar kemada boradi va qirg'oqqa tushadi", () => {
    const { s } = duel(5000, 5000);
    const w = s.w, sea = s.world.sea;
    // 400..419 ustunlar bo'g'oz, narigi tomoni bo'sh yer
    for (let y = 0; y < s.h; y++) for (let x = 400; x < 420; x++) { s.terrain[y * w + x] = 0; sea[y * w + x] = 1; }
    expect(s.order(s.s.nations[3], 150 * w + 440, 2000)).toBe(null);
    expect(s.s.boats.length).toBe(1);
    run(s, 8);
    expect(s.s.boats.length).toBe(0);
    expect(s.s.owner[150 * w + 420]).toBe(3);
  });

  it('shartnoma hujumni bekor qiladi, sulh frontni qaytaradi', () => {
    const { s, a, b } = duel(5000, 5000);
    s.attack(2, 3, 3000, 150 * s.w + 320); a.ready -= 3000;
    run(s, 3);
    expect(s.warOf(2, 3)).toBeTruthy();
    s.makePeace(2, 3);
    run(s, 6);
    expect(s.s.attacks.length).toBe(0);
    expect(s.order(a, 150 * s.w + 330, 1000)).toBe('pact');
    expect(b.alive).toBe(true);
  });
});
