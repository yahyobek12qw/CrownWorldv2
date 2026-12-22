import { describe, expect, it } from 'vitest';
import { ARMY, SUPPLY, type PolkType } from '../src/config';
import * as A from '../src/sim/army';
import { Rng } from '../src/sim/rng';
import { Sim, type Nation, type SimOptions } from '../src/sim/sim';
import { generateWorld } from '../src/sim/worldgen';

const opt: SimOptions = { seed: 'sinov', size: 'S', type: 'continent', difficulty: 1, name: 'Men', color: 0xffffff };
const world = generateWorld(opt.seed, opt.size, opt.type);

/** Ikki davlat yuzma-yuz: chegara x = 300 da, poytaxtlari 80 katak orqada */
function field(ready: number, foeReady: number, land = 1) {
  const s = new Sim({ ...world, terrain: world.terrain.slice(), sea: world.sea.slice() }, structuredClone(opt));
  const [a, b] = [s.s.nations[2], s.s.nations[3]], own = s as unknown as { fort: Uint8Array; core: Map<number, unknown>; addCity(cell: number, n: Nation, capital: boolean): void };
  for (const n of s.s.nations) { n.nextThink = 1e9; if (n.id > 3) n.alive = false; }
  s.terrain.fill(land);
  s.world.sea.fill(0);
  s.s.cities = [];
  own.fort.fill(0);
  own.core.clear();
  s.s.owner.fill(0);
  for (const n of [a, b]) { n.cells = 0; n.fert = 0; n.pop = 1e5; }
  for (let y = 60; y < 240; y++) for (let x = 150; x < 450; x++) { const n = x < 300 ? a : b; s.s.owner[y * s.w + x] = n.id; n.cells++; n.fert++; }
  a.capital = 150 * s.w + 220;
  b.capital = 150 * s.w + 380;
  own.addCity(a.capital, a, true);
  own.addCity(b.capital, b, true);
  s.census();
  a.ready = ready; b.ready = foeReady; a.gold = b.gold = 1e5;
  A.flow(s, false);
  return { s, a, b, at: (x: number, y = 150) => y * s.w + x };
}
function army(s: Sim, n: Nation, types: PolkType[], cell: number, skill = 3): A.Army {
  const lead = A.newLead(new Rng(5));
  Object.assign(lead, { s: [skill, skill, skill, skill], traits: [] });
  expect(A.raise(s, n, lead)).toBeNull();
  const a = s.s.armies[s.s.armies.length - 1];
  for (const t of types) a.polks.push({ t, n: 1200, xp: 0 });
  Object.assign(a, { cell, since: -99 });
  return a;
}
const run = (s: Sim, sec: number, till?: () => boolean) => { for (let i = 0; i < sec * 10 && !till?.(); i++) s.step(); };
const mix: PolkType[] = ['spear', 'spear', 'sword', 'bow'];

/** Ikki armiya to'qnashuvi: himoyachi yo'qotishi hujumchinikidan necha barobar ko'p */
function clash(x: PolkType, y: PolkType, land = 1): number {
  const { s, a, b, at } = field(0, 0, land), p = army(s, a, [x, x, x, x], at(296)), q = army(s, b, [y, y, y, y], at(306));
  s.declare(a.id, b.id);
  expect(A.march(s, p, at(340))).toBeNull();
  run(s, 25, () => p.order !== 'march' || !s.s.armies.includes(q));
  return q.lost / Math.max(1, p.lost);
}

describe('armiya', () => {
  it("bir xil sonda polkli armiya oddiy lashkardan kuchliroq", () => {
    const L = field(4800, 20000), front = L.s.attack(L.a.id, L.b.id, 4800, L.at(380))!;
    L.a.ready = 0; L.a.pop = 1;
    run(L.s, 60, () => !L.s.s.attacks.includes(front));
    const M = field(0, 20000), q = army(M.s, M.a, mix, M.at(290));
    expect(A.march(M.s, q, M.at(380))).toBeNull();
    run(M.s, 90, () => q.order !== 'march');
    expect(q.killed).toBeGreaterThan(front.killed * 1.8);
    expect(q.lost).toBeLessThan(front.lost);
  });

  it("polk turlari bir-biridan ustun: nayzachi otliqdan, otliq kamonchidan, kamonchi nayzachidan", () => {
    expect(clash('spear', 'light')).toBeGreaterThan(clash('spear', 'bow') * 1.2);
    expect(clash('light', 'bow')).toBeGreaterThan(clash('light', 'spear') * 1.2);
    expect(clash('bow', 'spear')).toBeGreaterThan(clash('bow', 'light') * 1.1);
  });

  it("og'ir otliq tekislikda kuchli, o'rmonda kuchsiz", () => {
    expect(clash('heavy', 'sword', 1)).toBeGreaterThan(clash('heavy', 'sword', 2) * 1.4);
  });

  it('qamalchilar devorni bir necha barobar tez buzadi, jangda esa ojiz', () => {
    const { s, a, at } = field(0, 0), q = army(s, a, ['spear', 'spear'], at(290)), r = army(s, a, [], at(290));
    r.polks.push({ t: 'siege', n: 1200, xp: 0 }, { t: 'siege', n: 1200, xp: 0 });
    expect(A.siegePower(r, true)).toBeGreaterThan(A.siegePower(q, true) * 10);
    expect(A.power(s, r, 'att', at(290))).toBeLessThan(A.power(s, q, 'att', at(290)));
  });

  it("sarkarda mahorati va polk tajribasi kuchga qo'shiladi, jangda ikkalasi ham o'sadi", () => {
    const { s, a, at } = field(0, 9000), weak = army(s, a, mix, at(290), 1), base = A.power(s, weak, 'att', at(290));
    weak.lead.s[0] = 6;
    const led = A.power(s, weak, 'att', at(290));
    expect(led).toBeGreaterThan(base * 1.2);
    for (const p of weak.polks) p.xp = 120;
    expect(A.power(s, weak, 'att', at(290))).toBeGreaterThan(led * 1.3);
    for (const p of weak.polks) p.xp = 0;
    A.march(s, weak, at(360));
    run(s, 60, () => weak.order !== 'march');
    expect(weak.polks[0].xp).toBeGreaterThan(10);
    expect(weak.lead.lvl).toBeGreaterThan(1);
  });

  it("ko'p askar yo'qotgan armiya o'zi shaharga chekinadi va u yerda to'ladi", () => {
    const { s, a, at } = field(3000, 20000), q = army(s, a, mix, at(290));
    A.march(s, q, at(380));
    run(s, 120, () => q.order === 'home');
    expect(q.order).toBe('home');
    a.ready = 9000;
    const left = A.men(q);
    s.makePeace(a.id, 3);
    run(s, 90);
    expect(s.gap(q.cell, a.capital)).toBeLessThan(SUPPLY.full);
    expect(A.men(q)).toBeGreaterThan(left * 1.5);
  });
});

describe("ta'minot va qurshov", () => {
  it("shahardan uzoqda va uzilgan bo'lakda armiya kuchsizlanadi", () => {
    const { s, a, at } = field(0, 0), q = army(s, a, mix, at(222)), near = A.power(s, q, 'def', q.cell);
    q.cell = at(160, 235);
    expect(s.fed(q.cell)).toBeLessThan(0.9);
    expect(A.power(s, q, 'def', q.cell)).toBeLessThan(near);
    expect(A.fedAt(255)).toBe(SUPPLY.cut);
  });

  it("o'rab olingan bo'lak bir daqiqadan keyin qo'shini bilan taslim bo'ladi", () => {
    const { s, a, b, at } = field(0, 5000);
    for (let y = 140; y < 160; y++) for (let x = 250; x < 270; x++) { s.s.owner[y * s.w + x] = b.id; a.cells--; b.cells++; }
    s.declare(a.id, b.id);
    const q = army(s, b, mix, at(260)), full = A.men(q);
    A.flow(s, false);
    run(s, 5);
    expect(s.s.rings).toHaveLength(1);
    expect(s.s.rings[0]).toMatchObject({ owner: b.id, by: a.id });
    run(s, SUPPLY.ring - 10);
    expect(A.men(q)).toBeLessThan(full);
    expect(s.s.owner[at(260)]).toBe(b.id);
    run(s, 12);
    expect(s.s.owner[at(260)]).toBe(a.id);
    expect(s.s.armies).not.toContain(q);
    expect(s.s.rings).toHaveLength(0);
  });

  it("yo'l ochilsa, qurshov bekor bo'ladi", () => {
    const { s, a, b, at } = field(0, 5000);
    for (let y = 140; y < 160; y++) for (let x = 250; x < 270; x++) { s.s.owner[y * s.w + x] = b.id; a.cells--; b.cells++; }
    s.declare(a.id, b.id);
    run(s, 20);
    expect(s.s.rings).toHaveLength(1);
    for (let y = 148; y < 152; y++) for (let x = 270; x < 300; x++) { s.s.owner[y * s.w + x] = b.id; a.cells--; b.cells++; }
    run(s, 60);
    expect(s.s.rings).toHaveLength(0);
    expect(s.s.owner[at(260)]).toBe(b.id);
  });
});

describe("armiya o'yinchi qo'lida", () => {
  const start = () => {
    const s = new Sim(world, structuredClone(opt));
    let c = 200 * s.w + 200;
    while (!s.terrain[c] || s.terrain[c] > 3 || s.s.owner[c]) c++;
    s.command({ t: 'start', cell: c });
    run(s, 60);
    return { s, me: s.s.nations[s.s.player] };
  };
  const notes = (s: Sim) => s.events.flatMap((e) => (e.k === 'note' ? [e.code] : []));

  it("yollash, polk tuzish va cheklovlar: narx, unvon, shahar va gvardiya", () => {
    const { s, me } = start();
    expect(me.court).toHaveLength(3);
    me.gold = 0;
    s.events = [];
    s.command({ t: 'army', lead: 0, city: -1 });
    expect(notes(s)).toEqual(['poor']);
    me.gold = 1e5;
    me.ready = 5000;
    const price = A.leadPrice(me.court[0]);
    s.command({ t: 'army', lead: 0, city: -1 });
    expect(me.gold).toBe(1e5 - price);
    expect(me.court).toHaveLength(3);
    const q = s.s.armies.find((a) => a.owner === me.id)!;
    s.events = [];
    s.command({ t: 'army', lead: 0, city: -1 });
    expect(notes(s)).toEqual(['armyMax']);
    s.command({ t: 'polk', id: q.id, what: 'guard' });
    expect(q.polks).toHaveLength(1);
    expect(q.polks[0].n).toBe(Math.floor(A.polkSize(me) * ARMY.fresh));
    s.events = [];
    s.command({ t: 'polk', id: q.id, what: 'guard' });
    expect(notes(s)).toEqual(['guardMax']);
    while (A.polksOf(s, me.id) < A.polkCap(s, me)) s.command({ t: 'polk', id: q.id, what: 'spear' });
    s.events = [];
    s.command({ t: 'polk', id: q.id, what: 'spear' });
    expect(notes(s)).toEqual(['polkMax']);
    const ready = me.ready, men = A.men(q);
    s.command({ t: 'disband', id: q.id });
    expect(me.ready).toBeCloseTo(ready + men);
    expect(s.s.armies.some((a) => a.owner === me.id)).toBe(false);
  });

  it("begona armiyaga buyruq berib bo'lmaydi", () => {
    const { s } = start();
    run(s, 240, () => s.s.armies.some((a) => a.owner !== s.s.player));
    const q = s.s.armies.find((a) => a.owner !== s.s.player)!, was = structuredClone(q);
    for (const t of ['halt', 'home', 'trick', 'disband'] as const) s.command({ t, id: q.id });
    s.command({ t: 'march', id: q.id, cell: s.s.nations[s.s.player].capital });
    expect(q).toEqual(was);
    expect(s.s.armies).toContain(q);
  });

  it("armiyali o'yin saqlangandan keyin aynan davom etadi", () => {
    const { s, me } = start();
    me.gold = 1e5;
    s.command({ t: 'army', lead: 1, city: -1 });
    s.command({ t: 'polk', id: s.s.armies.find((a) => a.owner === me.id)!.id, what: 'spear' });
    run(s, 90);
    expect(s.s.armies.length).toBeGreaterThan(3);
    const c = new Sim(world, opt, structuredClone(s.s));
    run(s, 40); run(c, 40);
    expect(Buffer.compare(s.s.owner, c.s.owner)).toBe(0);
    expect(c.s.armies).toEqual(s.s.armies);
  });

  it("armiya bo'lmagan eski saqlov ham ochiladi", () => {
    const old = structuredClone(start().s.s) as unknown as Record<string, unknown> & { nations: Record<string, unknown>[] };
    delete old.armies; delete old.rings;
    for (const n of old.nations) delete n.court;
    const o = new Sim(world, opt, old as never);
    run(o, 10);
    expect(o.s.nations[o.s.player].court).toHaveLength(3);
  });
});
