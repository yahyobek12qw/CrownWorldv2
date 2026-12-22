import { ARMY, POLKS, SUPPLY, TICK, WAR, type Counts, type PolkType } from '../config';
import { armyCap, leadPrice, men, polkCap, polkPrice, polkSize, power } from '../sim/army';
import { placeLabels } from '../sim/labels';
import { makeRelief } from '../sim/relief';
import { Sim, type OfferKind } from '../sim/sim';
import { cityView } from '../sim/trade';
import { generateWorld, type World } from '../sim/worldgen';
import type { ArmyView, AttackView, Fed, Frame, FromWorker, NationLook, RingView, StaffView, ToWorker } from './protocol';

declare const self: DedicatedWorkerGlobalScope;
const send = (m: FromWorker, move: Transferable[] = []) => self.postMessage(m, move);

let world: World | null = null;
let worldKey = '';
let sim: Sim | null = null;
/** Menyu orqasidagi jonli xarita: o'yinchisiz o'ynaladigan o'yin */
let demo = false;
let speed = 1;
let debt = 0;
let last = performance.now();
let citySig = '';
let labelAt = 0;
let roadSig = '';
let look = { nation: 0, cell: -1, city: -1 };
let fleet: { at: number; block: NationLook['fleet'] } = { at: -99, block: null };

function make(seed: string, size: World['size'], type: World['type'] | 'random', counts: Partial<Counts>): World {
  const key = `${counts.realms}/${counts.minors}`;
  if (!world || worldKey !== key || world.seed !== seed || world.size !== size || (type !== 'random' && world.type !== type)) world = generateWorld(seed, size, type, counts);
  worldKey = key;
  return world;
}

/** Berilmagan sonlar qoldirilmaydi: ular hajm bo'yicha olinadi */
function countsOf(o: Partial<Counts>): Partial<Counts> {
  return { ...(o.realms !== undefined && { realms: o.realms }), ...(o.minors !== undefined && { minors: o.minors }) };
}

function sendWorld(w: World): void {
  send({ m: 'world', w: w.w, h: w.h, seed: w.seed, size: w.size, type: w.type, land: w.land, terrain: w.terrain, height: w.height, relief: makeRelief(w), starts: w.realmStarts });
}

function begin(s: Sim, show = false): void {
  sim = s;
  demo = show;
  citySig = '';
  roadSig = '';
  ringKey = '';
  look = { nation: 0, cell: -1, city: -1 };
  labelAt = 0;
  debt = 0;
  s.dirty.length = 0;
  send({
    m: 'begin', demo, player: s.s.player, opt: s.s.opt, owner: s.s.owner.slice(),
    nations: s.s.nations.map((n) => ({ id: n.id, name: n.name, color: n.color, minor: n.minor })),
  });
  frame(s);
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const q = e.data;
  try {
    switch (q.m) {
      case 'generate': {
        sim = null;
        const w = make(q.seed, q.size, q.type, q.counts);
        sendWorld(w);
        const s = new Sim(w, { seed: q.seed, size: q.size, type: w.type, difficulty: 1, name: '', color: 0xf3eedd, ...q.counts });
        s.s.over = true;
        begin(s, true);
        break;
      }
      case 'new': {
        const w = make(q.opt.seed, q.opt.size, q.opt.type, countsOf(q.opt));
        // Tur aniq yozib qo'yiladi: saqlangan o'yin aynan shu dunyoni qayta quradi
        begin(new Sim(w, { ...q.opt, type: w.type }));
        break;
      }
      case 'load': {
        world = null;
        const o = q.state.opt;
        const w = make(o.seed, o.size, o.type, countsOf(o));
        sendWorld(w);
        begin(new Sim(w, o, q.state));
        break;
      }
      case 'cmd': if (sim) { sim.command(q.c); frame(sim); } break;
      case 'look': look = q; fleet.at = -99; if (sim) frame(sim); break;
      case 'speed': speed = q.v; if (sim) frame(sim); break;
      case 'save': if (sim) send({ m: 'saved', slot: q.slot, state: sim.s }); break;
      case 'stop': sim = null; break;
    }
  } catch (err) {
    send({ m: 'error', text: String((err as Error)?.stack ?? err) });
  }
};

/** Askarlar hujum boshi atrofida to'planib turadi: frontning shu nuqtaga eng yaqin kataklari */
function frontPoints(a: { front: { v: number[] }; hx: number; hy: number }, w: number): number[] {
  const v = a.front.v;
  if (v.length <= 32) return v.slice();
  const d = v.map((c) => ({ c, d: ((c % w) - a.hx) ** 2 + (((c / w) | 0) - a.hy) ** 2 })).sort((p, q) => p.d - q.d);
  const out: number[] = [];
  for (let i = 0; i < d.length && out.length < 32; i += i < 40 ? 2 : 3) out.push(d[i].c);
  return out;
}

function lookAt(s: Sim, id: number): NationLook | null {
  const st = s.s, me = st.player, n = st.nations[id];
  if (!n?.alive || !st.nations[me].alive) return null;
  if (s.time - fleet.at > 3 || s.time < fleet.at) fleet = { at: s.time, block: s.fleetBlock(st.nations[me], look.cell) };
  const kinds: OfferKind[] = ['peace', 'pact', 'submit', 'demand'];
  const all = <X>(f: (k: OfferKind) => X) => Object.fromEntries(kinds.map((k) => [k, f(k)])) as Record<OfferKind, X>;
  return {
    id, border: s.border[me * (st.nations.length + 1) + id] > 0, fleet: fleet.block, vassals: s.vassals(id).length,
    grudge: s.time - (st.grudge[s.pair(me, id)] ?? -999) < 300, block: all((k) => s.askBlock(me, id, k)), wait: all((k) => s.askWait(me, id, k)),
  };
}

const FED: Record<number, Fed> = { 255: 'cut', 254: 'ok', 200: 'sea' };
/** O'z armiyalarimiz va urushdagi yoki hujumga tayyorlanayotgan davlatniki. Boshqalarniki xaritani to'ldirmaydi. */
function armyViews(s: Sim): ArmyView[] {
  const st = s.s, me = st.player, w = s.w, out: ArmyView[] = [];
  for (const a of st.armies) {
    const mine = a.owner === me;
    if (!mine && !s.warOf(me, a.owner) && !st.plots.some((p) => p.from === a.owner && p.to === me)) continue;
    if (!mine && !a.polks.length) continue;
    const i = Math.floor(a.pos), f = a.pos - i, next = a.path[i + 1], x = a.cell % w, y = (a.cell / w) | 0, go = next !== undefined && !a.stuck && st.owner[next] === a.owner ? f : 0;
    const v = s.supply[a.cell], land = s.terrain[a.cell] > 0, target = a.path.length ? a.path[a.path.length - 1] : -1, aims = target >= 0 && (st.owner[target] === me || a.foe === me);
    out.push({
      id: a.id, owner: a.owner, cell: a.cell, x: x + 0.5 + (go ? ((next % w) - x) * go : 0), y: y + 0.5 + (go ? (((next / w) | 0) - y) * go : 0),
      lead: a.lead, men: men(a), full: a.polks.length * polkSize(st.nations[a.owner]), order: a.order, foe: a.foe, polks: a.polks, ship: !land,
      fed: land ? FED[v] ?? (v > SUPPLY.full + 10 ? 'low' : 'ok') : 'sea', force: power(s, a, a.order === 'march' ? 'att' : 'def', a.cell),
      wait: Math.max(0, a.trickAt - s.time), active: Math.max(0, a.trickTill - s.time),
      route: a.order !== 'hold' && a.path.length - i > 2 && (mine || aims) ? thin(a.path.slice(i), 3) : null, target,
      town: land && v <= ARMY.nearCity, fresh: s.time - a.fought < 4,
    });
  }
  return out;
}
function staff(s: Sim): StaffView {
  const n = s.s.nations[s.s.player], list = s.s.armies.filter((a) => a.owner === n.id);
  return {
    court: n.court.map((lead) => ({ lead, price: leadPrice(lead) })), armies: list.length, armyCap: armyCap(s, n), polks: list.reduce((q, a) => q + a.polks.length, 0), polkCap: polkCap(s, n),
    size: polkSize(n), pay: s.upkeep[n.id], prices: Object.fromEntries(POLKS.map((t) => [t, polkPrice(n, t)])) as Record<PolkType, number>,
  };
}
/** O'yinchiga tegishli qurshovlar: bo'lak kataklari qatorlab yig'iladi */
let ringKey = '', ringList: (Omit<RingView, 'left'> & { since: number })[] = [];
function ringViews(s: Sim): RingView[] {
  const st = s.s, me = st.player, w = s.w, mine = st.rings.filter((r) => r.owner === me || r.by === me), key = mine.map((r) => `${r.cell}/${r.cells}/${r.since}`).join();
  if (key !== ringKey) {
    ringKey = key;
    ringList = mine.map((r) => {
      const seen = new Set([r.cell]), q = [r.cell], lines = new Map<number, number[]>();
      for (let k = 0; k < q.length && k < 40000; k++) {
        const c = q[k], y = (c / w) | 0;
        if (!lines.has(y)) lines.set(y, []);
        lines.get(y)!.push(c % w);
        for (const m of [c - 1, c + 1, c - w, c + w]) if (st.owner[m] === r.owner && s.supply[m] === 255 && !seen.has(m)) { seen.add(m); q.push(m); }
      }
      const rows: number[] = [];
      for (const [y, xs] of lines) {
        xs.sort((a, b) => a - b);
        for (let i = 0, from = xs[0]; i < xs.length; i++) if (xs[i + 1] !== xs[i] + 1) { rows.push(y, from, xs[i] + 1); from = xs[i + 1]; }
      }
      return { owner: r.owner, by: r.by, cell: r.cell, since: r.since, rows };
    });
  }
  return ringList.map(({ since, ...r }) => ({ ...r, left: Math.max(0, SUPPLY.ring - (s.time - since)) }));
}

/** Uzun yo'lni siyraklashtiradi, boshi va oxiri qoladi */
function thin(p: number[], step = 4): number[] {
  return p.filter((_, i) => i % step === 0 || i === p.length - 1);
}

/** Kataklar bo'ylab topilgan siniq yo'lni tabiiy egri chiziqqa aylantiradi. Karvon ham, chizilgan yo'l ham shundan foydalanadi. */
const curves = new WeakMap<number[], Float32Array>();
function curve(p: number[], w: number): Float32Array {
  let q = curves.get(p);
  if (q) return q;
  q = new Float32Array(p.length * 2);
  p.forEach((c, i) => { q![i * 2] = (c % w) + 0.5; q![i * 2 + 1] = ((c / w) | 0) + 0.5; });
  for (let k = 0; k < 16; k++) for (let i = 2; i < q.length - 2; i++) q[i] = (q[i - 2] + q[i] * 2 + q[i + 2]) / 4;
  curves.set(p, q);
  return q;
}
function sparse(q: Float32Array, step: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < q.length; i += 2) if ((i / 2) % step === 0 || i === q.length - 2) out.push(q[i], q[i + 1]);
  return out;
}

function frame(s: Sim): void {
  const me = s.s.player, st = s.s;
  const cells = Int32Array.from(new Set(s.dirty));
  s.dirty.length = 0;
  const owners = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) owners[i] = st.owner[cells[i]];
  s.countAway();
  const sig = st.cities.map((c) => c.owner * 10 + c.level + (c.ruin ? 5 : 0) + (s.time - c.hit < 6 ? 0.5 : 0)).join();
  let labels: Frame['labels'] = null;
  if (performance.now() > labelAt) { labelAt = performance.now() + 900; labels = placeLabels(s); }
  const roads = `${st.roads.length}|${st.traders.filter((t) => t.sea && t.owner === me).map((t) => t.road).join()}|${sig}`;
  const attacks: AttackView[] = st.attacks.map((a) => ({
    id: a.id, from: a.from, to: a.to, troops: a.troops, home: a.home > 0, killed: a.killed, lost: a.lost, pts: frontPoints(a, s.w), n: a.front.v.length,
    x: a.hx, y: a.hy, tx: a.tx, ty: a.ty,
  }));
  const msg: Frame = {
    m: 'frame', time: s.time, speed, cells, owners, attacks, labels,
    nations: st.nations.map((n) => ({
      id: n.id, alive: n.alive, cells: n.cells, pop: n.pop, cap: n.cap, ready: n.ready, away: s.away[n.id], gold: n.gold, income: n.income, growth: n.growth, lord: n.lord,
    })),
    boats: st.boats.map((b) => {
      const c = b.path[Math.min(b.path.length - 1, Math.floor(b.pos))], t = b.path[Math.min(b.path.length - 1, Math.floor(b.pos) + 6)];
      return { id: b.id, from: b.from, troops: b.troops, x: c % s.w, y: (c / s.w) | 0, tx: t % s.w, ty: (t / s.w) | 0, back: b.back, left: (b.path.length - b.pos) / WAR.boatSpeed,
        route: b.from === me && !b.back ? thin(b.path.slice(Math.floor(b.pos))) : null };
    }),
    cities: sig === citySig && !labels ? null : st.cities,
    events: s.events,
    offers: st.offers.map((o) => ({ ...o, left: o.until - s.time })),
    pacts: st.pacts.filter((p) => p.a === me || p.b === me).map((p) => ({ with: p.a === me ? p.b : p.a, left: p.until - s.time })),
    wars: st.wars.filter((w) => w.a === me || w.b === me).map((w) => {
      const foe = w.a === me ? w.b : w.a;
      const sum = (f: number, t: number) => st.attacks.reduce((n, a) => n + (a.from === f && a.to === t && !a.home ? a.troops : 0), 0) + st.armies.reduce((n, a) => n + (a.owner === f && a.foe === t ? men(a) : 0), 0);
      return {
        foe, mine: sum(me, foe), theirs: sum(foe, me), lostMine: w.a === me ? w.lostA : w.lostB, lostTheirs: w.a === me ? w.lostB : w.lostA,
        land: w.a === me ? w.landA : -w.landA,
      };
    }),
    past: st.past,
    posts: st.posts.filter((p) => p.owner === me).map((p) => ({ ...p })), plots: st.plots.map(({ at, ...p }) => ({ ...p, left: at - s.time })),
    traders: st.traders.map((t) => {
      const p = st.roads[t.road].path, home = st.roads[t.road].a === t.from, k = Math.max(0, Math.min(p.length - 1, home ? t.pos : p.length - 1 - t.pos));
      const i = Math.floor(k), j = Math.min(p.length - 1, i + 1), q = k - i, c = curve(p, s.w), ax = c[i * 2], ay = c[i * 2 + 1], bx = c[j * 2], by = c[j * 2 + 1];
      const f = c[Math.min(p.length - 1, i + 4) * 2] - ax;
      return { id: t.id, owner: t.owner, x: ax + (bx - ax) * q, y: ay + (by - ay) * q, dx: home === t.back ? -f : f, sea: t.sea };
    }),
    roads: roads === roadSig ? null : st.roads.map((r, i) => ({ sea: r.sea, path: sparse(curve(r.path, s.w), r.sea ? 5 : 3), mine: r.sea && st.traders.some((t) => t.road === i && t.owner === me) })),
    look: look.nation ? lookAt(s, look.nation) : null,
    city: look.city >= 0 ? (() => { const c = st.cities.find((q) => q.cell === look.city && q.owner === me); return c ? cityView(s, c) : null; })() : null,
    armies: demo ? [] : armyViews(s), staff: staff(s), rings: demo ? [] : ringViews(s),
    cityPrice: s.cityPrice(st.nations[me]), started: st.nations[me].alive || st.over, over: st.over,
  };
  citySig = sig;
  roadSig = roads;
  s.events = [];
  send(msg, [cells.buffer, owners.buffer]);
}

setInterval(() => {
  const now = performance.now();
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const s = sim;
  if (s && demo) {
    // Boshida tez o'tkaziladi, keyin sekin davom etadi va yarim soatdan keyin to'xtaydi
    const quick = s.time < 270;
    for (let i = 0; s.time < 1800 && i < (quick ? 400 : 2) && performance.now() - now < 45; i++) s.step();
    if (s.time < 1800) frame(s);
    return;
  }
  if (!s || !speed || !(s.s.nations[s.s.player].alive || s.s.over)) return;
  debt = Math.min(0.6 * speed, debt + dt * speed);
  let steps = 0;
  // Sekin kompyuterda ham ekran javob berishi uchun bitta navbatda ko'pi bilan 60 ms ishlaydi
  while (debt >= TICK && performance.now() - now < 60) { s.step(); debt -= TICK; steps++; }
  if (steps) frame(s);
}, 66);
