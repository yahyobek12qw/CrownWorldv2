import { describe, expect, it } from 'vitest';
import { LEAGUE, MARCH, RISE, RULES, SHIP, SUPPLY, TRUCE, type Rule } from '../src/config';
import { trustOf } from '../src/sim/league';
import { lift } from '../src/sim/march';
import type { Sim } from '../src/sim/sim';
import { Sim as Game } from '../src/sim/sim';
import { generateWorld } from '../src/sim/worldgen';
import { duel, opt, world } from './field';

const only = (...on: Rule[]) => RULES.filter((r) => !on.includes(r));
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * 10; i++) s.step(); };
const at = (s: Sim, x: number, y = 150) => y * s.w + x;
const kinds = (s: Sim) => s.events.map((e) => e.k);
/** 2-davlat o'yinchi, ikkalasining ham bittadan shahri bor */
function field(on: Rule[], mine = 20000, theirs = 5000) {
  const q = duel(mine, theirs, only(...on)), { s, a, b } = q;
  s.s.player = a.id;
  a.human = true;
  s.addCity(at(s, 220), a, true);
  s.addCity(at(s, 380), b, true);
  a.capital = at(s, 220); b.capital = at(s, 380);
  s.census();
  return q;
}

describe('sulh hiylalari', () => {
  it("urushni boshlagan tomon bir daqiqa sulh so'ray olmaydi, hujumga uchragan so'ray oladi", () => {
    const { s } = field(['truce']);
    s.declare(2, 3);
    expect(s.askWait(2, 3, 'peace')).toBeGreaterThan(TRUCE.early - 1);
    expect(s.askWait(3, 2, 'peace')).toBe(0);
    run(s, TRUCE.early + 1);
    expect(s.askWait(2, 3, 'peace')).toBe(0);
  });

  it("yer olib darhol sulh so'ralsa, kuchi teng raqib ko'nmaydi va sababini aytadi, vaqt o'tgach yumshaydi", () => {
    const ask = (on: Rule[], age: number) => {
      const { s, b } = field(on, 20000, 20000);
      s.declare(2, 3);
      const w = s.warOf(2, 3)!;
      w.landA = b.cells * 0.35; w.since = s.time - age;
      s.events = [];
      s.ask(2, 3, 'peace');
      return { peace: !s.warOf(2, 3), why: s.events.find((e) => e.k === 'refused')?.why };
    };
    expect(ask([], 70).peace).toBe(true);
    expect(ask(['truce'], 70)).toEqual({ peace: false, why: 'angry' });
    expect(ask(['truce'], TRUCE.early + TRUCE.anger + 5).peace).toBe(true);
  });

  it("bo'ysungan davlat darhol mustaqil bo'la olmaydi", () => {
    const { s, a, b } = field(['truce'], 500, 20000);
    s.ask(2, 3, 'submit');
    expect(a.lord).toBe(3);
    s.command({ t: 'break', to: 3 });
    expect(a.lord).toBe(3);
    run(s, TRUCE.bound + 1);
    s.command({ t: 'break', to: 3 });
    expect(a.lord).toBe(0);
    expect(s.warOf(2, b.id)).toBeTruthy();
  });
});

describe("qo'zg'olon", () => {
  /** O'yinchining hamma yeri raqibga o'tadi */
  const crush = (s: Sim) => {
    run(s, 4);
    s.declare(3, 2);
    for (let c = 0; c < s.s.owner.length; c++) if (s.s.owner[c] === 2) s.give(c, 3);
    s.census();
    run(s, 4);
  };

  it("qulagan davlat eski yurtida tiklanadi, bosqinchi bir muddat tegmaydi, imkoniyat cheklangan", () => {
    const { s, a, b } = field(['rise']);
    for (let k = 0; k < RISE.times; k++) {
      s.events = [];
      crush(s);
      expect(a.alive).toBe(false);
      expect(s.s.over).toBeFalsy();
      expect(kinds(s)).toContain('fallen');
      s.command({ t: 'rise' });
      expect(a.alive).toBe(true);
      expect(a.cells).toBeGreaterThan(300);
      expect(a.ready).toBeGreaterThan(1000);
      expect(s.s.cities.some((c) => c.owner === 2 && c.capital)).toBe(true);
      expect(s.warOf(2, 3)).toBeFalsy();
      expect(s.pactOf(2, 3)).toBeTruthy();
      expect(b.alive).toBe(true);
    }
    s.events = [];
    crush(s);
    expect(a.alive).toBe(false);
    expect(s.s.over).toBeTruthy();
  });

  it("taslim bo'lsa yoki qoida o'chiq bo'lsa, o'yin tugaydi", () => {
    const p = field(['rise']);
    crush(p.s);
    p.s.command({ t: 'yield' });
    expect(p.s.s.over).toBeTruthy();
    const q = field([]);
    crush(q.s);
    expect(q.s.s.over).toBeTruthy();
  });
});

describe('xotira va ittifoq', () => {
  it("shartnomani buzgan davlatga boshqalar ham ishonmaydi, vaqt o'tgach unutiladi", () => {
    const { s } = field(['memory']);
    s.ask(3, 2, 'pact');
    const o = s.s.offers.find((q) => q.kind === 'pact')!;
    s.command({ t: 'answer', id: o.id, yes: true });
    expect(s.pactOf(2, 3)).toBeTruthy();
    s.command({ t: 'renounce', to: 3 });
    expect(s.pactOf(2, 3)).toBeFalsy();
    expect(trustOf(s, 3, 2)).toBeLessThan(-0.4);
    const was = trustOf(s, 3, 2);
    run(s, 60);
    expect(trustOf(s, 3, 2)).toBeGreaterThan(was);
    expect(trustOf(s, 3, 2)).toBeLessThan(0);
  });

  it("kuchayib ketgan o'yinchiga qarshi qo'shnilari birlashadi, ogohlantiradi va birga urush ochadi", () => {
    const { s, a, b } = field(['league'], 3000, 9000), c = s.s.nations[4];
    c.alive = true; c.minor = false; c.lord = 0;
    // 4-davlat o'yinchining chap tomonida
    for (let y = 100; y < 200; y++) for (let x = 200; x < 240; x++) s.give(at(s, x, y), 4);
    c.pop = 1e5; c.ready = 9000;
    s.world.land = (a.cells + b.cells + c.cells) * 1.02;
    s.s.tick = 6000;
    s.census();
    expect(a.cells / s.world.land).toBeLessThan(LEAGUE.human[1]);
    for (let y = 100; y < 200; y++) for (let x = 300; x < 330; x++) s.give(at(s, x, y), 2);
    s.census();
    expect(a.cells / s.world.land).toBeGreaterThan(LEAGUE.human[1]);
    run(s, 3);
    expect(s.s.league?.on).toBe(2);
    expect(s.s.league!.crew.sort()).toEqual([3, 4]);
    expect(s.warOf(2, 3) || s.warOf(2, 4)).toBeFalsy();
    run(s, LEAGUE.warn + 2);
    expect(s.warOf(2, 3)).toBeTruthy();
    expect(s.warOf(2, 4)).toBeTruthy();
    // Qoida o'rtada o'chirilsa, ittifoq tarqaladi
    s.command({ t: 'rules', off: ['league'] });
    expect(s.s.league).toBeUndefined();
  });
});

describe("qo'shin yo'li, maoshi, oziqi va porti", () => {
  it("askar frontga yurib boradi, yo'lda qaytarilsa uyiga keladi, soni yo'qolmaydi", () => {
    const { s, a } = field(['march']);
    s.command({ t: 'attack', cell: at(s, 340), share: 0.5 });
    expect(s.s.attacks.length).toBe(0);
    const m = s.s.marches[0], sent = m.troops;
    expect(s.warOf(2, 3)).toBeTruthy();
    // Shahar 80 katak narida, lekin askar ko'pi bilan reach katakdan yig'iladi
    const sec = MARCH.reach / MARCH.speed;
    run(s, sec * 0.6);
    expect(s.s.attacks.length).toBe(0);
    run(s, sec * 0.6);
    expect(s.s.marches.length).toBe(0);
    expect(s.s.attacks[0].from).toBe(2);
    expect(s.s.attacks[0].sent).toBeCloseTo(sent);

    const q = field(['march']);
    q.a.pop = 1e6;
    q.s.command({ t: 'attack', cell: at(q.s, 340), share: 0.5 });
    run(q.s, 2);
    const ready = q.a.ready, go = q.s.s.marches[0];
    q.s.command({ t: 'retreat', id: go.id });
    expect(go.back).toBe(true);
    run(q.s, 5);
    expect(q.s.s.marches.length).toBe(0);
    expect(q.a.ready).toBeGreaterThanOrEqual(ready + go.troops * 0.99);
    expect(a.alive).toBe(true);
  });

  it("bo'sh yerga askar darhol kiradi", () => {
    const { s } = field(['march']);
    s.command({ t: 'attack', cell: at(s, 190), share: 0.5 });
    expect([s.s.marches.length, s.s.attacks.length]).toEqual([0, 1]);
  });

  it("yo'ldagi qo'shin saqlovdan keyin ham yo'lini davom ettiradi", () => {
    const { s } = field(['march']);
    s.command({ t: 'attack', cell: at(s, 340), share: 0.5 });
    run(s, 2);
    const copy = new Game(s.world, s.s.opt, structuredClone(s.s));
    copy.terrain.set(s.terrain);
    run(s, 8); run(copy, 8);
    expect(copy.s.attacks.length).toBe(1);
    expect(copy.s.attacks[0].troops).toBeCloseTo(s.s.attacks[0].troops, 0);
  });

  it("yurishdagi askar oltin yeydi, xazina bo'shasa tarqaladi, lekin aholi kamaymaydi", () => {
    const gone = (on: Rule[]) => {
      const { s, a } = field(on, 30000, 30000);
      a.gold = 1;
      s.s.cities.find((c) => c.owner === 2)!.pop = 10;
      s.command({ t: 'attack', cell: at(s, 340), share: 0.9 });
      a.pop = 5e4;
      const army = () => a.ready + s.s.attacks.filter((q) => q.from === 2).reduce((n, q) => n + q.troops + q.lost, 0), was = army(), pop = a.pop;
      run(s, 20);
      return { left: army() / was, broke: kinds(s).includes('broke'), wage: s.wage[2], pop: a.pop / pop };
    };
    const free = gone([]), paid = gone(['pay']);
    expect(free.wage || 0).toBe(0);
    expect(paid.wage).toBeGreaterThan(5);
    expect(paid.broke).toBe(true);
    expect(paid.left).toBeLessThan(free.left - 0.05);
    expect(paid.pop).toBeGreaterThan(free.pop - 0.03);
  });

  it("shaharlaridan uzilgan qo'shin och qolib kamayadi, bog'langani kamaymaydi", () => {
    const left = (cut: boolean) => {
      const { s, b } = field(['supply'], 20000, 100);
      // Raqib yeri ichidagi orolcha: 330..350
      for (let y = 140; y < 160; y++) for (let x = cut ? 330 : 300; x < 350; x++) s.give(at(s, x, y), 2);
      b.ready = 0; b.pop = 10;
      s.census();
      const a = s.attack(2, 3, 5000, at(s, 355));
      a.hx = 349; a.hy = 150;
      s.events = [];
      run(s, 5);
      a.wait = 1e9; // jang qilmay turadi
      run(s, SUPPLY.grace + 25);
      return { part: a.troops / 5000, told: kinds(s).includes('cut') };
    };
    const lone = left(true), linked = left(false);
    expect(lone.told).toBe(true);
    expect(linked.told).toBe(false);
    expect(lone.part).toBeLessThan(linked.part - 0.2);
  });

  it("portsiz qayiqqa ozgina askar sig'adi, port bilan katta qo'shin suzadi va oltin turadi", () => {
    const send = (port: boolean) => {
      const { s, a } = field(['port'], 20000, 5000), w = s.w;
      for (let y = 0; y < s.h; y++) for (let x = 280; x < 320; x++) { const c = y * w + x; s.terrain[c] = 0; s.world.sea[c] = 1; s.s.owner[c] = 0; }
      a.gold = 5000;
      if (port) { s.addCity(at(s, 276), a, false); Object.assign(s.s.cities.find((c) => c.cell === at(s, 276))!, { sea: at(s, 280), b: { port: 0 } }); }
      s.census();
      const most = lift(s, a), gold = a.gold;
      s.command({ t: 'fleet', cell: at(s, 330), share: 0.5 });
      return { most, sailed: s.s.boats[0]?.troops ?? 0, paid: gold - a.gold };
    };
    const raft = send(false), ship = send(true);
    expect(raft).toEqual({ most: SHIP.raft, sailed: SHIP.raft, paid: 0 });
    expect(ship.sailed).toBeGreaterThan(SHIP.raft * 5);
    expect(ship.paid).toBeGreaterThan(50);
  });

  it("qoidalar o'chiq saqlanadi, eski (sozlamasiz) saqlov ham ochiladi", () => {
    const s = new Game(world, { ...structuredClone(opt), off: ['march', 'port'] });
    expect([s.on('march'), s.on('pay')]).toEqual([false, true]);
    expect(new Game(world, s.s.opt, structuredClone(s.s)).on('march')).toBe(false);
    const old = structuredClone(s.s) as unknown as Record<string, unknown>;
    delete old.marches; delete old.trust; delete old.fall;
    const c = new Game(world, { ...structuredClone(opt) }, old as never);
    expect(c.s.marches).toEqual([]);
    run(c, 10);
    expect(c.s.attacks.length).toBeGreaterThan(0);
  });

  it("qoida o'yin o'rtasida o'chirilsa, undan qolgan holat ham tugaydi", () => {
    const { s, a } = field(['supply', 'rise']);
    const q = s.attack(2, 3, 500, at(s, 340));
    q.cut = 0;
    s.command({ t: 'rules', off: ['supply'] });
    expect(q.cut).toBeUndefined();
    run(s, 4);
    for (let c = 0; c < s.s.owner.length; c++) if (s.s.owner[c] === 2) s.give(c, 3);
    s.census();
    run(s, 3);
    expect([a.alive, !!s.s.over]).toEqual([false, false]);
    s.command({ t: 'rules', off: ['rise'] });
    expect(s.s.over).toBe(true);
  });

  it("hamma qoida yoqilgan partiya saqlab ochilganda ham bir xil davom etadi", () => {
    const w = generateWorld('R1', 'S'), a = new Game(w, { ...opt, seed: 'R1' });
    let c = 200 * a.w + 200;
    while (!(a.terrain[c] && a.terrain[c] < 4 && !a.s.owner[c])) c++;
    a.command({ t: 'start', cell: c });
    run(a, 150);
    expect(a.s.marches.length + a.s.attacks.length).toBeGreaterThan(0);
    const b = new Game(w, { ...opt, seed: 'R1' }, structuredClone(a.s));
    run(a, 60); run(b, 60);
    expect(Buffer.compare(a.s.owner, b.s.owner)).toBe(0);
    expect(b.s.nations.map((n) => n.ready)).toEqual(a.s.nations.map((n) => n.ready));
  });
});
