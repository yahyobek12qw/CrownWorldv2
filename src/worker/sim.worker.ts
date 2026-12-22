import { TICK } from '../config';
import { placeLabels } from '../sim/labels';
import { Sim } from '../sim/sim';
import { generateWorld, type World } from '../sim/worldgen';
import type { AttackView, Frame, FromWorker, ToWorker } from './protocol';

declare const self: DedicatedWorkerGlobalScope;
const send = (m: FromWorker, move: Transferable[] = []) => self.postMessage(m, move);

let world: World | null = null;
let sim: Sim | null = null;
let speed = 1;
let debt = 0;
let last = performance.now();
let citySig = '';
let labelAt = 0;

function make(seed: string, size: World['size'], type: World['type'] | 'random'): World {
  if (!world || world.seed !== seed || world.size !== size || (type !== 'random' && world.type !== type)) world = generateWorld(seed, size, type);
  return world;
}

function sendWorld(w: World): void {
  send({ m: 'world', w: w.w, h: w.h, seed: w.seed, size: w.size, type: w.type, land: w.land, terrain: w.terrain, height: w.height, starts: w.realmStarts });
}

function begin(s: Sim): void {
  sim = s;
  citySig = '';
  labelAt = 0;
  debt = 0;
  s.dirty.length = 0;
  send({
    m: 'begin', player: s.s.player, opt: s.s.opt, owner: s.s.owner.slice(),
    nations: s.s.nations.map((n) => ({ id: n.id, name: n.name, color: n.color, minor: n.minor })),
  });
  frame(s);
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const q = e.data;
  try {
    switch (q.m) {
      case 'generate': sim = null; world = null; sendWorld(make(q.seed, q.size, q.type)); break;
      case 'new': {
        const w = make(q.opt.seed, q.opt.size, q.opt.type);
        // Tur aniq yozib qo'yiladi: saqlangan o'yin aynan shu dunyoni qayta quradi
        begin(new Sim(w, { ...q.opt, type: w.type }));
        break;
      }
      case 'load': {
        world = null;
        const o = q.state.opt;
        const w = make(o.seed, o.size, o.type);
        sendWorld(w);
        begin(new Sim(w, o, q.state));
        break;
      }
      case 'cmd': if (sim) { sim.command(q.c); frame(sim); } break;
      case 'speed': speed = q.v; if (sim) frame(sim); break;
      case 'save': if (sim) send({ m: 'saved', slot: q.slot, state: sim.s }); break;
      case 'stop': sim = null; break;
    }
  } catch (err) {
    send({ m: 'error', text: String((err as Error)?.stack ?? err) });
  }
};

/** Front bo'ylab bir tekis namuna: ekranda askarlar shu nuqtalarda turadi */
function frontPoints(a: { front: { v: number[] } }): number[] {
  const v = a.front.v, max = 36, step = Math.max(1, v.length / max), out: number[] = [];
  for (let i = 0; i < v.length && out.length < max; i += step) out.push(v[Math.floor(i)]);
  return out;
}

function frame(s: Sim): void {
  const me = s.s.player, st = s.s;
  const cells = Int32Array.from(new Set(s.dirty));
  s.dirty.length = 0;
  const owners = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) owners[i] = st.owner[cells[i]];
  s.countAway();
  const sig = st.cities.map((c) => c.owner * 10 + c.level).join();
  let labels: Frame['labels'] = null;
  if (performance.now() > labelAt) { labelAt = performance.now() + 900; labels = placeLabels(s); }
  const attacks: AttackView[] = st.attacks.map((a) => ({
    id: a.id, from: a.from, to: a.to, troops: a.troops, home: a.home > 0, killed: a.killed, lost: a.lost, pts: frontPoints(a), n: a.front.v.length,
  }));
  const msg: Frame = {
    m: 'frame', time: s.time, speed, cells, owners, attacks, labels,
    nations: st.nations.map((n) => ({
      id: n.id, alive: n.alive, cells: n.cells, pop: n.pop, cap: n.cap, ready: n.ready, away: s.away[n.id], gold: n.gold, income: n.income, growth: n.growth,
    })),
    boats: st.boats.map((b) => {
      const c = b.path[Math.min(b.path.length - 1, Math.floor(b.pos))], t = b.path[Math.min(b.path.length - 1, Math.floor(b.pos) + 6)];
      return { id: b.id, from: b.from, troops: b.troops, x: c % s.w, y: (c / s.w) | 0, tx: t % s.w, ty: (t / s.w) | 0, back: b.back };
    }),
    cities: sig === citySig ? null : st.cities,
    events: s.events,
    offers: st.offers.map((o) => ({ ...o, left: o.until - s.time })),
    pacts: st.pacts.filter((p) => p.a === me || p.b === me).map((p) => ({ with: p.a === me ? p.b : p.a, left: p.until - s.time })),
    wars: st.wars.filter((w) => w.a === me || w.b === me).map((w) => {
      const foe = w.a === me ? w.b : w.a;
      const sum = (f: number, t: number) => st.attacks.reduce((n, a) => n + (a.from === f && a.to === t && !a.home ? a.troops : 0), 0);
      return {
        foe, mine: sum(me, foe), theirs: sum(foe, me), lostMine: w.a === me ? w.lostA : w.lostB, lostTheirs: w.a === me ? w.lostB : w.lostA,
        land: w.a === me ? w.landA : -w.landA,
      };
    }),
    cityPrice: s.cityPrice(st.nations[me]), started: st.nations[me].alive || st.over, over: st.over,
  };
  citySig = sig;
  s.events = [];
  send(msg, [cells.buffer, owners.buffer]);
}

setInterval(() => {
  const now = performance.now();
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const s = sim;
  if (!s || !speed || !(s.s.nations[s.s.player].alive || s.s.over)) return;
  debt = Math.min(0.6 * speed, debt + dt * speed);
  let steps = 0;
  // Sekin kompyuterda ham ekran javob berishi uchun bitta navbatda ko'pi bilan 60 ms ishlaydi
  while (debt >= TICK && performance.now() - now < 60) { s.step(); debt -= TICK; steps++; }
  if (steps) frame(s);
}, 66);
