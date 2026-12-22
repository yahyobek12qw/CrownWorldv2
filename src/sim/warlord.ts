import { ARMY, DIFFICULTY, POLK, POLKS, T, type PolkType } from '../config';
import {
  armiesOf, armyCap, enlist, halt, leadPrice, march, men, newLead, polkCap, polkPrice, polkSize, polksOf, power, raise, retreat, siegePower, upkeepOf, useTrick, type Army,
} from './army';
import type { City, Nation, Sim } from './sim';

/** Raqibning sarkardalari: armiya tuzadi, himoyaga boradi, urushda dushman shahrini nishonga oladi. */
export function command(sim: Sim, n: Nation, wars: number): void {
  const { s, rng } = sim, mine = armiesOf(sim, n.id), most = DIFFICULTY[s.opt.difficulty].polks, now = sim.time;
  const plot = s.plots.find((p) => p.from === n.id);
  // Tuzish: tinch paytda sekinroq, urushda tezroq
  if (now > 100 && mine.length < armyCap(sim, n) && mine.every((a) => a.polks.length >= Math.min(4, most)) && rng.next() < (wars || plot ? 0.5 : 0.12)) {
    const lead = [newLead(rng), newLead(rng)].sort((a, b) => worth(b.s) - worth(a.s))[0];
    if (n.gold > leadPrice(lead) + polkPrice(n, 'spear')) raise(sim, n, lead);
  }
  for (const a of mine) {
    if (!sim.terrain[a.cell]) continue;
    const pay = upkeepOf(n, mine);
    if (a.polks.length < most && polksOf(sim, n.id) < polkCap(sim, n) && pay < (n.income + pay) * 0.35 && rng.next() < 0.5) recruit(sim, n, a, mine.length);
    if (a.polks.length) orders(sim, n, a, plot && !plot.sea ? plot.cell : -1);
  }
}
const worth = (s: number[]): number => s[0] * 1.2 + s[1] + s[2] * 0.6 + s[3] * 0.7;

function recruit(sim: Sim, n: Nation, a: Army, armies: number): void {
  const land = sim.terrain[a.cell], foe = sim.s.armies.filter((q) => q.owner !== n.id && sim.warOf(n.id, q.owner));
  let best: PolkType = 'spear', top = 0;
  for (const t of POLKS) {
    const d = POLK[t], count = a.polks.filter((p) => p.t === t).length;
    if (t === 'siege' && (count || a.polks.length < 3)) continue;
    let v = t === 'siege' ? 2.4 : (d.att + d.def) / 2 + (d.good.includes(land) ? 0.4 : 0) - (d.bad.includes(land) ? 0.4 : 0);
    for (const q of foe) for (const p of q.polks) if (d.beats.includes(p.t)) v += 0.08;
    v = (v * sim.rng.range(0.6, 1.4)) / Math.pow(d.price / 250, 0.35) / (1 + count * 0.5);
    if (v > top) { top = v; best = t; }
  }
  // Oltinning hammasi qo'shinga ketmaydi: shahar qurish ham kerak
  if (n.gold > polkPrice(n, best) * (armies > 1 ? 1.2 : 1.6)) enlist(sim, n, a, best);
}

function orders(sim: Sim, n: Nation, a: Army, gather: number): void {
  const { s, rng, w } = sim, now = sim.time, all = men(a), full = a.polks.length * polkSize(n), strong = all > full * 0.65;
  const fighting = now - a.fought < 2;
  if (fighting) trick(sim, a);
  if (a.order === 'home') return;
  if (a.order === 'march' && a.foe > 0) {
    // Oldida ancha kuchli armiya bo'lsa, behuda qirilmaydi
    const c = sim.cover(a.path[Math.min(a.path.length - 1, Math.floor(a.pos) + 4)], a.foe);
    if (c && c.eff > power(sim, a, 'att', a.cell) * 2.2 && rng.next() < 0.5) retreat(sim, a);
    return;
  }
  if (a.order === 'march' && now - a.since < 25) return;
  // 1. Himoya: shahriga eng yaqin kelgan dushman
  let at = -1, near = 1e9;
  const threat = (x: number, y: number, k: number) => {
    const c = Math.round(y) * w + Math.round(x), d = sim.gap(c, a.cell) - k;
    if (k > 0 && d < near && sim.gap(c, a.cell) < 170) { near = d; at = c; }
  };
  for (const q of s.attacks) if (q.to === n.id && !q.home && q.troops > all * 0.4) threat(q.hx, q.hy, Math.min(40, q.troops / 200));
  for (const q of s.armies) if (q.foe === n.id) threat(q.cell % w, (q.cell / w) | 0, 40);
  if (at >= 0 && all > full * 0.4) {
    const c = inside(sim, n.id, at);
    if (c >= 0 && sim.gap(c, a.cell) > 6) { if (!march(sim, a, c, false)) a.since = now; return; }
    if (c >= 0) return;
  }
  // 2. Hujum: urushdagi dushmanning yaqin shahri yoki chegarasi
  if (strong) {
    let best = -1, top = 0;
    const N = s.nations.length + 1;
    const try1 = (c: number, v: number) => { v *= rng.range(0.6, 1.4) / (30 + sim.gap(c, a.cell)); if (v > top) { top = v; best = c; } };
    for (const c of s.cities) {
      if (c.ruin || !sim.warOf(n.id, c.owner) || !sim.border[n.id * N + c.owner] || sim.gap(c.cell, a.cell) > 190) continue;
      try1(c.cell, takes(a, c, now) < 60 ? (c.capital ? 1.6 : 1.2) : 0.3);
    }
    for (const q of s.attacks) if (q.from === n.id && q.to && !q.home && s.nations[q.to].alive) try1(q.ty * w + q.tx, s.nations[q.to].minor ? 0.8 : 0.7);
    if (best >= 0 && s.owner[best] !== n.id && s.owner[best] && sim.warOf(n.id, s.owner[best])) {
      const c = sim.cover(best, s.owner[best]);
      if (!c || c.eff < power(sim, a, 'att', best) * 1.3) { if (!march(sim, a, best, false)) a.since = now; return; }
    }
  }
  // Tinch paytda bekliklarni bosib, tajriba oladi
  if (strong && gather < 0 && !fighting && rng.next() < 0.1) {
    const N = s.nations.length + 1, near = s.nations.filter((m) => m.alive && m.minor && sim.border[n.id * N + m.id] > 4 && !sim.pactOf(n.id, m.id) && (!m.lord || sim.warOf(n.id, m.lord)));
    let best = -1, bd = 120;
    for (const m of near) { const c = Math.round((m.y0 + m.y1) / 2) * w + Math.round((m.x0 + m.x1) / 2), d = sim.gap(c, a.cell); if (s.owner[c] === m.id && d < bd) { bd = d; best = c; } }
    if (best >= 0 && !march(sim, a, best, false)) { a.since = now; return; }
  }
  // 3. Hujumga tayyorgarlik: armiya chegarada to'planadi, buni o'yinchi ham ko'radi
  if (gather >= 0 && strong) {
    const c = inside(sim, n.id, gather);
    if (c >= 0 && sim.gap(c, a.cell) > 8 && !march(sim, a, c, false)) a.since = now;
    return;
  }
  if (a.order === 'hold' && !fighting && !strong && sim.supply[a.cell] > ARMY.nearCity) retreat(sim, a);
  else if (a.order === 'march' && now - a.since > 90) halt(sim, a);
}

const takes = (a: Army, c: City, now: number): number => c.hold / Math.max(0.1, siegePower(a, c.b.walls !== undefined && c.b.walls <= now));

/** Berilgan nuqtaga eng yaqin, chegaradan biroz ichkaridagi o'z katagi */
function inside(sim: Sim, id: number, at: number): number {
  const { w, h } = sim, o = sim.s.owner, cx = at % w, cy = (at / w) | 0;
  for (let r = 2; r <= 24; r += 2) {
    let best = -1, top = 1;
    for (let k = 0; k < 16; k++) {
      const x = Math.round(cx + Math.cos((k * Math.PI) / 8) * r), y = Math.round(cy + Math.sin((k * Math.PI) / 8) * r);
      if (x < 4 || y < 4 || x >= w - 4 || y >= h - 4 || o[y * w + x] !== id || sim.terrain[y * w + x] === T.RIVER) continue;
      let v = 0;
      for (const d of [-3, 3, -3 * w, 3 * w]) if (o[y * w + x + d] === id) v++;
      if (v > top) { top = v; best = y * w + x; }
    }
    if (best >= 0) return best;
  }
  return -1;
}

function trick(sim: Sim, a: Army): void {
  if (sim.time < a.trickAt || sim.rng.next() > 0.5) return;
  const t = a.lead.trick, push = a.order === 'march';
  if (t === 'shield' ? !push : t === 'sap' ? push : t === 'forced' ? false : push) useTrick(sim, a);
}
