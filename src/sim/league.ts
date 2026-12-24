import { DIFFICULTY, LEAGUE, MEMORY } from '../config';
import type { Nation, Sim, SimState } from './sim';

// ---------- Xotira ----------

export type Deed = 'war' | 'land' | 'betray' | 'gossip' | 'pact' | 'ally' | 'leave';
/** v: ishonch, -1 dushman .. 1 do'st. why: shu ishonchga eng ko'p ta'sir qilgan ish, by: uning kuchi */
export interface Memory { v: number; why: Deed; by: number }

export function feel(sim: Sim, a: number, b: number, why: Deed, k = 1): void {
  const N = sim.s.nations, A = N[a], B = N[b];
  if (!sim.on('memory') || a === b || !A?.alive || !B || A.human || A.minor || B.minor) return;
  const all = (sim.s.trust ??= {}), key = a * 256 + b, add = MEMORY[why] * k, m = all[key];
  if (!m) all[key] = { v: Math.max(-1, Math.min(1, add)), why, by: Math.abs(add) };
  else {
    m.v = Math.max(-1, Math.min(1, m.v + add));
    if (Math.abs(add) >= m.by || Math.sign(add) !== Math.sign(MEMORY[m.why])) { m.why = why; m.by = Math.abs(add); }
  }
}
export const trustOf = (sim: Sim, a: number, b: number): number => (sim.on('memory') ? sim.s.trust?.[a * 256 + b]?.v ?? 0 : 0);

/** Vaqt hamma narsani yumshatadi. Har 2 soniyada */
export function fadeTrust(sim: Sim): void {
  const all = sim.s.trust;
  if (all) for (const key of Object.keys(all)) {
    const k = Number(key), m = all[k], step = MEMORY.fade * 2;
    m.by = Math.max(0, m.by - step);
    m.v = m.v > 0 ? Math.max(0, m.v - step) : Math.min(0, m.v + step);
    if (Math.abs(m.v) < 0.03) delete all[k];
  }
}

/** a shartnomani buzdi: b uzoq eslaydi, boshqalar ham ehtiyot bo'ladi */
export function broken(sim: Sim, a: number, b: number): void {
  feel(sim, b, a, 'betray');
  for (const n of sim.s.nations) if (n.id !== b) feel(sim, n.id, a, 'gossip');
}
/** a davlati b ga urush ochdi. Shartnoma tugashi bilan urilgan zarba oddiy urushdan yomonroq esda qoladi */
export function vowed(sim: Sim, a: number, b: number): void {
  if (!sim.on('memory')) return;
  const { s } = sim, k = sim.pair(a, b), until = s.vows?.[k];
  const sly = until !== undefined && until <= sim.time && sim.time - until < MEMORY.near;
  if (until !== undefined) delete s.vows![k];
  if (sly) feel(sim, b, a, 'betray', 0.6); else feel(sim, b, a, 'war');
}

// ---------- Ittifoq ----------

/** on davlatiga qarshi birlashganlar. at: shu vaqtda birga urush ochadi */
export interface League { on: number; crew: number[]; at: number; until: number; open: boolean }

/** a'zolar bir-biriga tegmaydi: shuncha vaqtgacha */
export function allies(s: SimState, a: number, b: number): number {
  const L = s.league;
  return L && L.crew.includes(a) && L.crew.includes(b) ? L.until : 0;
}
/** member davlati on ga qarshi ittifoqda va urush boshlangan */
export function leagueAgainst(sim: Sim, on: number, member: number): boolean {
  const L = sim.s.league;
  return !!L && L.open && L.on === on && L.crew.includes(member);
}

const strong = (sim: Sim, id: number): number => sim.s.nations.reduce((q, n) => q + (n.alive && (n.id === id || n.lord === id) ? sim.might(n) : 0), 0);

/** Yetakchining yer ulushi shu chegaraga yetsa, qolganlar birlashadi */
export function brink(sim: Sim, n: Nation): number { return n.human ? LEAGUE.human[sim.s.opt.difficulty] : LEAGUE.at; }

export function mayJoin(sim: Sim, id: number): boolean {
  const L = sim.s.league, n = sim.s.nations[id];
  return !!L && n.alive && !n.lord && L.on !== id && !L.crew.includes(id) && L.crew.length > 0 && !sim.pactOf(id, L.on);
}
export function joinLeague(sim: Sim, id: number): void {
  const L = sim.s.league;
  if (!L || !mayJoin(sim, id)) return;
  L.crew.push(id);
  for (const k of L.crew) if (k !== id) feel(sim, k, id, 'ally');
  sim.calm();
  if (L.open && !sim.warOf(id, L.on)) sim.declare(id, L.on);
}

function gather(sim: Sim, land: number[]): void {
  const { s } = sim, N = s.nations, diff = DIFFICULTY[s.opt.difficulty];
  let lead: Nation | null = null;
  for (const n of N) if (n.alive && !n.minor && !n.lord && land[n.id] >= brink(sim, n) * sim.world.land && (!lead || land[n.id] > land[lead.id])) lead = n;
  if (!lead || sim.time < diff.grace + 60) return;
  const on = lead.id, W = N.length + 1, camp = N.filter((n) => n.alive && (n.id === on || n.lord === on));
  // Faqat yetakchi yoniga yetib bora oladiganlar: chegaradoshi yoki yaqini. Yetakchidan ko'proq yomonlik ko'rgani birinchi
  const crew = N.filter((n) => n.alive && !n.minor && !n.human && !n.lord && n.id !== on && !sim.pactOf(n.id, on) && camp.some((c) => sim.border[n.id * W + c.id] > 0))
    .map((n) => ({ n, v: sim.might(n) * (1.2 - trustOf(sim, n.id, on)) })).sort((a, b) => b.v - a.v)
    .slice(0, lead.human ? LEAGUE.crew[s.opt.difficulty] : LEAGUE.most).map((q) => q.n);
  if (crew.length < 2 || crew.reduce((q, n) => q + strong(sim, n.id), 0) < strong(sim, on) * LEAGUE.nerve) return;
  s.league = { on, crew: crew.map((n) => n.id), at: sim.time + LEAGUE.warn, until: sim.time + LEAGUE.last, open: false };
  sim.calm();
  s.plots = s.plots.filter((p) => !(s.league!.crew.includes(p.from) && s.league!.crew.includes(p.to)));
  sim.events.push({ k: 'league', on, crew: s.league.crew.slice(), sec: LEAGUE.warn });
  // O'yinchi ham chaqiriladi
  if (mayJoin(sim, s.player)) s.offers.push({ id: s.nextId++, from: crew[0].id, kind: 'league', until: sim.time + LEAGUE.warn });
}

export function disband(sim: Sim): void {
  const { s } = sim, L = s.league;
  if (!L) return;
  s.league = undefined;
  s.leagueRest = sim.time + LEAGUE.rest;
  s.offers = s.offers.filter((o) => o.kind !== 'league');
  sim.events.push({ k: 'leagueEnd', on: L.on, crew: L.crew });
}

/** Har 2 soniyada: ittifoq tuziladi, birga urush ochadi, xavf o'tgach tarqaladi */
export function stepLeague(sim: Sim, land: number[]): void {
  const { s } = sim, L = s.league;
  if (s.over) return;
  if (!L) { if (sim.time >= (s.leagueRest ?? 0)) gather(sim, land); return; }
  const lead = s.nations[L.on];
  for (const id of L.crew.slice()) {
    const n = s.nations[id], left = L.open && !!sim.pactOf(id, L.on);
    if (n.alive && !n.lord && !left) continue;
    L.crew = L.crew.filter((k) => k !== id);
    // Yolg'iz o'zi sulh qilib ketgan a'zoni qolganlar eslab qoladi
    if (left) for (const k of L.crew) feel(sim, k, id, 'leave');
  }
  if (!lead.alive || lead.lord || L.crew.length < 1 || sim.time >= L.until || land[L.on] < LEAGUE.end * sim.world.land) {
    disband(sim);
    return;
  }
  if (L.open || sim.time < L.at) return;
  L.open = true;
  for (const id of L.crew) if (!sim.warOf(id, L.on) && !sim.pactOf(id, L.on)) sim.declare(id, L.on);
}
