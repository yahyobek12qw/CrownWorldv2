import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/sim/worldgen';
import { oldWorld } from '../src/sim/worldgen4';
import { holdOf, Sim, type SimOptions } from '../src/sim/sim';
import { build, buildPrice } from '../src/sim/trade';
import { placeSites } from '../src/sim/sites';
import { think } from '../src/sim/ai';
import { DIFFICULTY, SITE, SITE_COUNT, type SiteKind } from '../src/config';

const opt: SimOptions = { seed: 'sinov', size: 'S', type: 'continent', difficulty: 1, name: 'Men', color: 0xffffff };
const world = generateWorld(opt.seed, opt.size);
const fresh = () => new Sim(world, structuredClone(opt));
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * 10; i++) s.step(); };
const freeCell = (s: Sim, row = 200) => {
  for (let c = row * s.w + 200; ; c++) if (s.terrain[c] && s.terrain[c] < 4 && !s.s.owner[c]) return c;
};

/** Yarim-yarim bo'lingan sun'iy maydon: ikki davlat yuzma-yuz */
function duel(mine: number, theirs: number) {
  const s = new Sim({ ...world, terrain: world.terrain.slice(), sea: world.sea.slice() }, structuredClone(opt));
  const [a, b] = [s.s.nations[2], s.s.nations[3]];
  for (const n of s.s.nations) { n.nextThink = 1e9; }
  s.terrain.fill(1);
  s.world.sea.fill(0);
  for (const n of s.s.nations) if (n.id > 3) n.alive = false;
  s.s.cities = [];
  s.s.sites = [];
  const own = s as unknown as { fort: Uint8Array; core: Map<number, unknown> };
  own.fort.fill(0);
  own.core.clear();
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

  it("v0.6 saqlovi ochiladi: undagi qo'shinlar umumiy lashkarga qaytadi", () => {
    const a = fresh();
    a.command({ t: 'start', cell: freeCell(a) });
    run(a, 60);
    const old = structuredClone(a.s) as unknown as Record<string, unknown> & typeof a.s, me = old.player, ready = old.nations[me].ready;
    old.armies = [{ owner: me, polks: [{ t: 'spear', n: 120, xp: 5 }, { t: 'bow', n: 80, xp: 0 }] }];
    old.rings = [];
    for (const n of old.nations) Object.assign(n, { court: [] });
    const c = new Sim(world, opt, old);
    expect(c.s.nations[me].ready).toBeCloseTo(ready + 200);
    expect(c.s).not.toHaveProperty('armies');
    expect(c.s.nations[me]).not.toHaveProperty('court');
    run(c, 30);
    expect(c.s.nations[me].alive).toBe(true);
  });

  it("hisob to'g'ri: kataklar soni egalik xaritasiga mos, askar aholining 30% idan oshmaydi", () => {
    const s = fresh();
    s.command({ t: 'start', cell: freeCell(s) });
    run(s, 200);
    s.countAway(); // oxirgi qadamda uyga qaytgan askar ikki marta sanalmasin
    const count = new Array(s.s.nations.length).fill(0);
    for (const o of s.s.owner) count[o]++;
    for (const n of s.s.nations) {
      if (!n.id) continue;
      expect(n.cells).toBe(count[n.id]);
      if (n.alive) expect(n.ready + s.away[n.id]).toBeLessThan(n.pop * 0.36 + 60 + s.vassals(n.id).reduce((q, v) => q + v.pop * 0.05, 0));
      const urban = s.s.cities.reduce((q, c) => q + (c.owner === n.id ? c.pop : 0), 0);
      expect(urban).toBeLessThan(n.pop + 100);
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

  it("yo'qotish ikki tomonda yaqin, ustun tomon arzonroq yutadi", () => {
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
    expect(y.killed / y.lost).toBeGreaterThan(1.1);
    expect(y.killed / y.lost).toBeLessThan(2);
    expect(y.taken).toBeGreaterThan(x.taken);
  });

  /** Olingan yerning markazi va strelka chizig'i atrofidagi ulushi */
  const won = (s: Sim, x0: number) => {
    const c = [...s.s.owner.keys()].filter((k) => s.s.owner[k] === 2 && k % s.w >= x0);
    const y = c.reduce((q, k) => q + Math.floor(k / s.w), 0) / c.length;
    return { n: c.length, y, deep: Math.max(...c.map((k) => k % s.w)) };
  };

  it("strelka: qo'shin tortilgan joydan chiziq bo'ylab yoriladi, bosishdan ortiq yer olmaydi", () => {
    const go = (from?: number) => {
      const { s, a } = duel(20000, 20000), w = s.w;
      s.s.player = 2;
      a.human = true;
      s.command({ t: 'attack', cell: 185 * w + 360, share: 0.5, from });
      run(s, 25);
      return { s, a: s.s.attacks[0], ...won(s, 300) };
    };
    const w = world.w, tap = go(), high = go(115 * w + 290), low = go(185 * w + 290);
    // Yuqoridan tortilgan strelka yuqoridan, pastdan tortilgani pastdan yoradi
    expect(high.y).toBeLessThan(low.y - 25);
    expect(high.deep).toBeGreaterThan(306);
    expect(high.n).toBeLessThan(tap.n * 1.25);
    expect(low.n).toBeLessThan(tap.n * 1.25);
    expect(high.a.hy).toBeLessThan(150);
  });

  it("strelka: yurishdagi qo'shin yangi askarsiz buriladi, boshqa davlatga ham o'tadi", () => {
    const { s, a } = duel(20000, 20000), w = s.w;
    s.s.player = 2;
    a.human = true;
    s.command({ t: 'attack', cell: 110 * w + 360, share: 0.5, from: 110 * w + 290 });
    run(s, 10);
    const q = s.s.attacks[0], home = a.ready, army = q.troops;
    s.command({ t: 'steer', id: q.id, cell: 190 * w + 330 });
    expect(s.s.attacks.length).toBe(1);
    expect(q.troops).toBe(army);
    expect(a.ready).toBe(home);
    expect([q.tx, q.ty]).toEqual([330, 190]);
    // O'z yeriga va suvga burib bo'lmaydi, qo'shin joyida qoladi
    s.command({ t: 'steer', id: q.id, cell: 150 * w + 250 });
    expect(s.events.some((e) => e.k === 'note' && e.code === 'own')).toBe(true);
    expect([q.tx, q.ty]).toEqual([330, 190]);
    // Egasiz yerga burilsa, o'sha askarning o'zi o'tadi
    s.command({ t: 'steer', id: q.id, cell: 90 * w + 250 });
    expect(s.s.attacks.length).toBe(1);
    expect(s.s.attacks[0].to).toBe(0);
    expect(s.s.attacks[0].troops).toBeCloseTo(army);
    expect(a.ready).toBeCloseTo(home);
    const before = a.cells;
    run(s, 10);
    expect(a.cells).toBeGreaterThan(before);
    // Saqlov: strelka ham birga saqlanadi
    const c = new Sim(s.world, opt, structuredClone(s.s));
    run(s, 5); run(c, 5);
    expect(Buffer.compare(s.s.owner, c.s.owner)).toBe(0);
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

  it("yuborilgan qo'shin qaytariladi: front to'xtaydi, qolgan askarning hammasi uyga keladi", () => {
    const { s, a } = duel(20000, 20000), w = s.w;
    s.s.player = 2;
    a.human = true;
    s.command({ t: 'attack', cell: 150 * w + 360, share: 0.5 });
    run(s, 8);
    const q = s.s.attacks[0], cells = a.cells, ready = a.ready;
    expect(cells).toBeGreaterThan(10000);
    s.command({ t: 'retreat', id: q.id });
    const left = q.troops;
    run(s, 3);
    // Hali yo'lda: yangi yer olinmaydi, askar yo'qotilmaydi, ikkinchi buyruq vaqtni cho'zmaydi
    s.command({ t: 'retreat', id: q.id });
    expect(q.troops).toBe(left);
    expect(a.cells).toBe(cells);
    expect(a.ready).toBeLessThan(ready + left * 0.9);
    run(s, 2);
    expect(s.s.attacks.length).toBe(0);
    expect(a.ready).toBeGreaterThanOrEqual(ready + left * 0.99);
    expect(a.cells).toBe(cells);
  });

  it("dengizdagi kema qaytariladi: qirg'oqqa tushmaydi, urush ham boshlanmaydi", () => {
    const { s, a } = duel(5000, 5000), w = s.w;
    s.s.player = 2;
    a.human = true;
    // Ikki davlat orasida 40 katak kenglikda dengiz
    for (let y = 0; y < s.h; y++) for (let x = 280; x < 320; x++) { const c = y * w + x; s.terrain[c] = 0; s.world.sea[c] = 1; s.s.owner[c] = 0; }
    s.census();
    s.command({ t: 'fleet', cell: 150 * w + 330, share: 0.4 });
    const b = s.s.boats[0], troops = b.troops, ready = a.ready;
    expect(troops).toBeGreaterThan(1900);
    run(s, 4);
    s.command({ t: 'retreat', id: b.id });
    expect(b.back).toBe(true);
    run(s, 2);
    expect(s.s.boats.length).toBe(1);
    run(s, 4);
    expect(s.s.boats.length).toBe(0);
    expect(a.ready).toBeGreaterThanOrEqual(ready + troops * 0.99);
    expect(s.s.attacks.length).toBe(0);
    expect(s.warOf(2, 3)).toBeUndefined();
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

  it("urushda kuch bosilgan joyga to'planadi", () => {
    const { s, a } = duel(20000, 12000);
    s.attack(2, 3, 20000, 120 * s.w + 330); a.ready = 0;
    run(s, 8);
    let top = 0, bottom = 0;
    for (let y = 100; y < 200; y++) for (let x = 300; x < 400; x++) if (s.s.owner[y * s.w + x] === 2) { if (y < 150) top++; else bottom++; }
    expect(top).toBeGreaterThan(bottom * 2);
  });

  it("shahar qamalga chidaydi, devor bilan uzoqroq; olingan kichik shahar xaroba bo'ladi va tiklanadi", () => {
    const fall = (walls: boolean) => {
      const { s, a, b } = duel(30000, 1000);
      b.gold = 1e4;
      const cell = 150 * s.w + 315;
      s.found(b, cell);
      const c = s.s.cities[0];
      c.pop = 5000;
      if (walls) c.b.walls = 0;
      c.hold = holdOf(c, s.time);
      s.attack(2, 3, 25000, cell); a.ready = 5000;
      let t = 0;
      while (c.owner === 3 && t < 900) { s.step(); t++; }
      return { s, a, c, t };
    };
    const open = fall(false), wall = fall(true);
    expect(open.c.owner).toBe(2);
    expect(wall.t).toBeGreaterThan(open.t + 20);
    expect(open.c.ruin).toBe(true);
    open.s.s.player = 2;
    open.a.gold = 700;
    open.s.command({ t: 'rebuild', cell: open.c.cell });
    expect(open.c.ruin).toBe(false);
  });

  it('karvon ikki shahar orasida yurib oltin keltiradi, port dengizsiz qurilmaydi', () => {
    const { s, a } = duel(1000, 1000);
    a.gold = 1e4;
    s.found(a, 150 * s.w + 220); s.found(a, 150 * s.w + 280);
    let got = 0;
    for (let i = 0; i < 1000; i++) { s.step(); }
    s.s.player = 2;
    for (let i = 0; i < 1100; i++) { s.step(); for (const e of s.events) if (e.k === 'trade') got += e.gold; s.events = []; }
    expect(s.s.roads.length).toBeGreaterThan(0);
    expect(got).toBeGreaterThan(50);
    s.s.cities[0].sea = -1;
    expect(build(s, s.s.cities[0], 'port')).toBe('cityBusy');
    expect(build(s, s.s.cities[0], 'market')).toBe(null);
  });

  it("shaharlar ko'p bo'lsa ham yangi shahar tez yo'l oladi va o'sadi", () => {
    const { s, a, b } = duel(1000, 1000);
    a.gold = b.gold = 1e6;
    for (let y = 105; y < 200; y += 15) for (let x = 205; x < 400; x += 15) if (x !== 250) s.found(x < 300 ? a : b, y * s.w + x);
    for (const c of s.s.cities) c.pop = 9000; // eski shaharlar aholi chegarasini to'ldirib turibdi
    run(s, 120);
    const cell = 150 * s.w + 250;
    a.gold = 1e9;
    expect(s.found(a, cell)).toBe(null);
    s.s.traders = [];
    for (const c of s.s.cities) if (c.cell !== cell) Object.assign(c, { next: 0, b: { market: 0 } }); // hamma birdan karvon kutmoqda
    run(s, 20);
    expect(s.s.roads.some((r) => r.a === cell || r.b === cell)).toBe(true);
    const c = s.s.cities.find((q) => q.cell === cell)!, was = c.pop, old = s.s.cities[0].pop;
    run(s, 60);
    expect(c.pop).toBeGreaterThan(was);
    expect(c.pop / was).toBeGreaterThan(s.s.cities[0].pop / old);
  });

  it("yangi shahar karvonni kutmay, qirg'oqda va qamalda ham darhol yo'l oladi", () => {
    const { s, a } = duel(1000, 1000);
    a.gold = 1e9;
    s.found(a, 150 * s.w + 220);
    run(s, 5);
    const cell = 150 * s.w + 280;
    s.found(a, cell);
    Object.assign(s.s.cities.find((c) => c.cell === cell)!, { next: 1e9, hit: s.time, sea: cell, b: { port: 0 } });
    run(s, 2);
    expect(s.s.roads.some((r) => !r.sea && (r.a === cell || r.b === cell))).toBe(true);
  });

  it("bo'ysungan davlat o'lpon to'laydi, unga hujum qilib bo'lmaydi, mustaqillik urush ochadi", () => {
    const { s, a, b } = duel(20000, 500);
    s.attack(2, 3, 3000, 150 * s.w + 320);
    s.ask(3, 2, 'submit');
    expect(b.lord).toBe(2);
    expect(s.warOf(2, 3)).toBeFalsy();
    expect(s.order(a, 150 * s.w + 350, 1000)).toBe('pact');
    run(s, 5);
    expect(s.tribute[2]).toBeGreaterThan(0);
    s.rebel(b);
    expect(b.lord).toBe(0);
    expect(s.warOf(2, 3)).toBeTruthy();
  });

  /** duel maydoniga yana ikki davlat: 4 o'ngda (3 ga yondosh), 5 chapda (2 ga yondosh) */
  const four = () => {
    const q = duel(20000, 20000), { s } = q;
    for (const [id, x0] of [[4, 400], [5, 100]]) {
      const n = s.s.nations[id];
      Object.assign(n, { alive: true, minor: false, cells: 0, fert: 0, pop: 1e5, ready: 20000 });
      for (let y = 100; y < 200; y++) for (let x = x0; x < x0 + 100; x++) s.give(y * s.w + x, id);
    }
    s.census();
    return q;
  };
  const fighting = (s: Sim) => s.s.attacks.filter((q) => q.to && !q.home).map((q) => `${q.from}>${q.to}`).sort();

  it("sulh ikkala tomonning tobe davlatlariga ham tegishli: shartnoma ostida hech kim jang qilmaydi", () => {
    // 4 davlat 3 ga tobe. 2 davlat 5 ga tobe, ya'ni urushayotgan tomonlardan biri hukmdor emas
    const { s } = four(), at = (x: number) => 150 * s.w + x;
    s.s.nations[4].lord = 3;
    s.s.nations[2].lord = 5;
    s.attack(3, 2, 5000, at(290));
    s.attack(2, 3, 5000, at(310));
    s.attack(4, 2, 5000, at(290));
    s.attack(5, 3, 5000, at(310));
    expect(fighting(s)).toEqual(['2>3', '3>2', '4>2', '5>3']);
    s.makePeace(2, 3);
    // 5 bilan 3 ning urushi alohida: u bilan hali hech kim yarashmagan
    expect(fighting(s)).toEqual(['5>3']);
    expect(s.warOf(4, 2)).toBeFalsy();
    s.makePeace(5, 3);
    expect(fighting(s)).toEqual([]);
    expect(s.s.wars.length).toBe(0);
  });

  it("bo'ysungan davlat o'z tobelarini ham olib keladi: yangi hukmdor bilan urushi shu zahoti to'xtaydi", () => {
    const { s } = four();
    s.s.nations[5].lord = 2;
    s.attack(3, 2, 5000, 150 * s.w + 290);
    s.attack(3, 5, 5000, 150 * s.w + 190);
    (s as unknown as { subdue(v: number, l: number): void }).subdue(2, 3);
    expect(s.s.nations[5].lord).toBe(3);
    expect(fighting(s)).toEqual([]);
    expect(s.s.wars.length).toBe(0);
  });

  it("xaroba yer bilan birga yangi egasiga o'tadi, uni endi yangi egasi tiklaydi", () => {
    const { s, a, b } = duel(30000, 1000), cell = 150 * s.w + 315;
    b.gold = 1e4;
    s.found(b, cell);
    const c = s.s.cities[0];
    Object.assign(c, { ruin: true, pop: 0 });
    (s as unknown as { markFort(c: unknown): void }).markFort(c);
    s.attack(2, 3, 25000, cell); a.ready = 5000;
    for (let t = 0; t < 900 && s.s.owner[cell] !== 2; t++) s.step();
    expect(s.s.owner[cell]).toBe(2);
    expect(c.owner).toBe(2);
    // Eski egasi begona yerdagi xarobani tiklay olmaydi
    s.s.player = 3;
    b.gold = 5000;
    s.command({ t: 'rebuild', cell });
    expect(c.ruin).toBe(true);
    // Eski saqlovda egasi eskirib qolgan xaroba ochilganda to'g'rilanadi
    const old = structuredClone(s.s);
    old.cities[0].owner = 3;
    expect(new Sim(s.world, opt, old).s.cities[0].owner).toBe(2);
    s.s.player = 2;
    a.gold = 5000;
    s.command({ t: 'rebuild', cell });
    expect(c.ruin).toBe(false);
    expect(a.gold).toBeLessThan(5000);
  });

  it("raqib ham xarobasini tiklaydi, lekin yonida jang ketayotgan bo'lsa kutadi", () => {
    const { s, a, b } = duel(1000, 20000), cell = 150 * s.w + 320;
    b.gold = 1e4;
    s.found(b, cell);
    const c = s.s.cities[0];
    Object.assign(c, { ruin: true, pop: 0 });
    (s as unknown as { markFort(c: unknown): void }).markFort(c);
    a.ready = 3000;
    s.attack(2, 3, 2000, cell);
    b.gold = 700; // yangi shaharga yetmaydi, xarobani tiklashga yetadi
    b.founded = 3;
    think(s, b);
    expect(c.ruin).toBe(true);
    s.makePeace(2, 3);
    run(s, 6);
    b.gold = 700;
    think(s, b);
    expect(c.ruin).toBe(false);
    expect(b.gold).toBeLessThan(200);
  });

  it("raqib tobelari bilan birga 40% va 50% yerga yetsa, har chegarada bir marta ogohlantiriladi", () => {
    const { s } = four(), land = s.world.land, seen: number[] = [];
    s.s.player = 5;
    s.s.nations[5].human = true;
    s.s.nations[4].lord = 3;
    // Yerning o'zi emas, ulush muhim: ikki davlat birga qancha bo'lsa, shuncha hisoblanadi
    const at = (share: number) => { s.world.land = Math.round(20000 / share); s.census(); for (const e of s.events) if (e.k === 'reign') seen.push(e.share); s.events = []; };
    at(0.3); expect(seen).toEqual([]);
    at(0.41); at(0.42); at(0.43); expect(seen).toEqual([0.4]);
    at(0.39); at(0.41); expect(seen).toEqual([0.4]); // chegarada tebranish qayta ogohlantirmaydi
    const c = new Sim(s.world, opt, structuredClone(s.s));
    expect(c.events).toEqual([]); // saqlov ochilganda takrorlanmaydi
    at(0.52); expect(seen).toEqual([0.4, 0.5]);
    at(0.2); at(0.45); expect(seen).toEqual([0.4, 0.5, 0.4]); // qulab, qayta o'sgan davlat haqida yana aytiladi
    expect(s.s.over).toBe(false);
    s.world.land = land;
  });

  it("o'ralib qolgan parcha atrofidagi davlatga o'tadi", () => {
    const { s } = duel(1000, 1000);
    for (let y = 150; y < 154; y++) for (let x = 230; x < 234; x++) s.give(y * s.w + x, 3);
    run(s, 4);
    expect(s.s.owner[151 * s.w + 231]).toBe(2);
  });

  it("qo'shin necha baravar katta bo'lmasin, himoyachi hujumchidan ko'pi bilan 1,35 baravar ko'p yo'qotadi", () => {
    const { s, a, b } = duel(60000, 3000);
    const x = s.attack(a.id, b.id, 60000, 150 * s.w + 320);
    a.ready = 0;
    run(s, 10);
    expect(x.taken).toBeGreaterThan(100);
    expect(x.killed / x.lost).toBeLessThan(1.36);
  });

  it("raqib frontga keragidan ortiq askar yig'maydi, yerning bir qismini olgach to'xtab sulh so'raydi", () => {
    const { s, a, b } = duel(60000, 6000);
    b.human = true; s.s.player = b.id;
    a.nextThink = 0;
    const land = b.cells;
    s.attack(a.id, b.id, 20000, 150 * s.w + 300);
    let over = 0, waves = 0, last = 20000, offer = 0;
    for (let i = 0; i < 1500; i++) {
      s.step();
      const x = s.s.attacks.find((q) => q.from === a.id && q.to === b.id && !q.home), now = x?.troops ?? 0;
      // Yangi kuch qo'shilgan lahza: jami askar kerakli chegaradan oshmasin
      if (now > last + 1) { waves++; over = Math.max(over, now - (b.ready * 3 + b.cells * 1.6 + 200)); }
      last = now;
      if (!offer && s.s.offers.some((o) => o.from === a.id && o.kind === 'peace')) offer = b.cells / land;
    }
    expect(waves).toBeGreaterThan(0);
    expect(over).toBeLessThan(500);
    expect(offer).toBeGreaterThan(0.6);
    // Taklifga javob berilmasa ham raqib qolgan yerni bosib ketmaydi
    expect(b.alive).toBe(true);
    expect(b.cells / land).toBeGreaterThan(0.6);
  });

  it("past darajada raqib sekinroq o'sadi, o'yinchi va bekliklar esa o'zgarmaydi", () => {
    const grown = (difficulty: number) => {
      const s = new Sim(world, { ...structuredClone(opt), difficulty }), rival = s.s.nations.find((n) => !n.human && !n.minor)!, minor = s.s.nations.find((n) => n.minor && n.id)!;
      s.command({ t: 'start', cell: freeCell(s) });
      const me = s.s.nations[s.s.player], perk = (n: { id: number }) => { const p = s.perk(n.id); return [p.grow, p.cap, p.income, p.muster]; };
      return { me: perk(me), minor: perk(minor), rival: perk(rival), cap: rival.cap, again: new Sim(world, s.s.opt, structuredClone(s.s)).perk(rival.id).grow };
    };
    const easy = grown(0), hard = grown(2);
    expect(easy.me).toEqual(hard.me);
    expect(easy.minor).toEqual(hard.minor);
    easy.rival.forEach((v, i) => expect(v / hard.rival[i]).toBeCloseTo(DIFFICULTY[0].rival));
    expect(easy.cap).toBeLessThan(hard.cap);
    // Eski saqlov ochilganda ham ishlaydi
    expect(easy.again).toBe(easy.rival[0]);
  });

  it("raqib o'yinchiga ogohlantirmasdan urush ochmaydi va urushlar soni chegaradan oshmaydi", () => {
    const s = fresh();
    s.command({ t: 'start', cell: freeCell(s, 300) });
    const me = s.s.player, plots = new Map<number, number>();
    let sudden = 0, most = 0, seen = 0;
    for (let i = 0; i < 12000 && s.s.nations[me].alive; i++) {
      s.step();
      for (const e of s.events) {
        if (e.k === 'plot') { plots.set(e.by, s.time); seen++; }
        if (e.k === 'war' && e.b === me && !(s.time - (plots.get(e.a) ?? -999) < 120)) sudden++;
      }
      s.events = [];
      most = Math.max(most, s.s.wars.filter((w) => !w.minor && (w.a === me || w.b === me)).length);
    }
    expect(seen).toBeGreaterThan(0);
    expect(sudden).toBe(0);
    expect(most).toBeLessThanOrEqual(1);
  });

  it("qo'riqchi turgan chegara sekinroq qo'ldan ketadi, chaqirib olinsa askar qaytadi", () => {
    const lost = (guard: boolean) => {
      const { s, a, b } = duel(16000, 9000);
      const cell = 150 * s.w + 303;
      if (guard) expect(s.station(b, cell, 5000)).toBeNull();
      s.attack(a.id, b.id, 16000, cell);
      a.ready = 0;
      let n = 0;
      run(s, 25);
      for (let y = 138; y < 163; y++) for (let x = 300; x < 400; x++) if (s.s.owner[y * s.w + x] === a.id) n++;
      return n;
    };
    expect(lost(true)).toBeLessThan(lost(false) * 0.7);
    const { s, b } = duel(1000, 8000);
    b.human = true; s.s.player = b.id;
    s.command({ t: 'post', cell: 150 * s.w + 303, share: 0.5 });
    expect(b.ready).toBe(4000);
    s.command({ t: 'unpost', id: s.s.posts[0].id });
    expect(b.ready).toBe(8000);
  });

  it("jangsiz qolgan urush o'zi so'nadi", () => {
    const { s, a, b } = duel(5000, 5000);
    s.attack(a.id, b.id, 20, 150 * s.w + 300);
    run(s, 130);
    expect(s.warOf(a.id, b.id)).toBeUndefined();
  });

  it("noyob joylar urug'dan topiladi: quruqlikda, davlat boshlanadigan joydan narida, mo'jiza bitta", () => {
    for (const w of [world, generateWorld('joy', 'S'), generateWorld('joy2', 'S'), oldWorld('joy', 'S', 'archipelago')]) {
      const a = placeSites(w), gap = (p: number, q: number) => Math.hypot((p % w.w) - (q % w.w), Math.floor(p / w.w) - Math.floor(q / w.w));
      expect(placeSites(w)).toEqual(a);
      expect(a.length).toBe(SITE_COUNT.S);
      expect(a.filter((q) => q.kind === 'wonder').length).toBe(1);
      for (const q of a) {
        expect(w.terrain[q.cell]).toBeGreaterThan(0);
        for (const c of w.realmStarts) expect(gap(c, q.cell)).toBeGreaterThan(20);
        for (const o of a) if (o !== q) expect(gap(o.cell, q.cell)).toBeGreaterThan(14);
      }
    }
  });

  it("noyob joy foydasi yeri kimda bo'lsa, o'shaniki, qo'ldan ketsa yo'qoladi", () => {
    const { s, a, b } = duel(20000, 1000);
    const near = 150 * s.w + 303, put = (kind: SiteKind, x: number) => s.s.sites.push({ cell: 150 * s.w + x, kind, owner: 0 });
    put('mine', 303); put('marble', 330); put('ancient', 250);
    s.s.player = a.id;
    const cap = a.cap;
    run(s, 3);
    expect(b.income - a.income).toBeCloseTo(SITE.mine, 0);
    expect(buildPrice(s, b.id, 'market')).toBe(800);
    expect(a.cap / cap).toBeCloseTo(1 + SITE.ancient, 2);
    s.events = [];
    a.human = true;
    s.command({ t: 'attack', cell: near, share: 1 });
    let t = 0;
    while (s.s.sites[0].owner !== a.id && t++ < 300) s.step();
    expect(s.events.some((e) => e.k === 'site' && e.kind === 'mine' && e.by === a.id && e.from === b.id)).toBe(true);
    s.step();
    expect(a.income - b.income).toBeGreaterThan(SITE.mine * 0.8);
    a.gold = 1e5;
    expect(s.found(a, 150 * s.w + 254)).toBe('siteNear');
  });

  it("qadimiy qal'a himoyani, yaylov hujumni kuchaytiradi", () => {
    const taken = (kind: SiteKind | null, x: number) => {
      const { s, a, b } = duel(16000, 9000);
      if (kind) s.s.sites.push({ cell: 150 * s.w + x, kind, owner: 0 });
      run(s, 1);
      const q = s.attack(a.id, b.id, 16000, 150 * s.w + 320);
      a.ready = 0;
      run(s, 12);
      return q.taken;
    };
    const plain = taken(null, 0);
    expect(taken('fort', 390)).toBeLessThan(plain * 0.95);
    expect(taken('horses', 210)).toBeGreaterThan(plain * 1.05);
  });

  it("v0.9 saqlovi ochiladi: noyob joylar qo'shiladi, shahar ustiga tushmaydi va egasi darhol ma'lum", () => {
    const a = fresh();
    a.command({ t: 'start', cell: freeCell(a) });
    run(a, 120);
    const old = structuredClone(a.s) as Partial<typeof a.s> & typeof a.s;
    delete (old as Partial<typeof a.s>).sites;
    const c = new Sim(world, opt, old);
    expect(c.s.sites.length).toBe(SITE_COUNT.S);
    for (const q of c.s.sites) {
      expect(q.owner).toBe(c.s.owner[q.cell]);
      for (const t of c.s.cities) expect(c.gap(t.cell, q.cell)).toBeGreaterThanOrEqual(SITE.clear);
    }
    run(c, 20);
    expect(c.s.nations[c.s.player].alive).toBe(true);
  });
});
