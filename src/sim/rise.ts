import { RISE, T } from '../config';
import type { City, Sim } from './sim';

/** O'yinchining eng katta payti va qulashi. by: oxirgi bosqinchi, home: eski poytaxt katagi */
export interface Fall { peak: number; home: number; by: number; since: number; told: boolean; dead: boolean; used: number }

/** Har 2 soniyada: o'yinchi qulayaptimi */
export function watchFall(sim: Sim): void {
  const { s } = sim, me = s.nations[s.player], land = sim.world.land;
  if (!me.alive || s.over) return;
  const f = (s.fall ??= { peak: 0, home: me.capital, by: 0, since: 0, told: false, dead: false, used: 0 });
  if (me.cells >= f.peak) { f.peak = me.cells; if (s.owner[me.capital] === me.id) f.home = me.capital; }
  let most = 0;
  for (const w of s.wars) if (w.a === me.id || w.b === me.id) {
    const lost = w.a === me.id ? -w.landA : w.landA;
    if (lost > most) { most = lost; f.by = w.a === me.id ? w.b : w.a; }
  }
  const low = me.cells < f.peak * RISE.low && me.cells < land * RISE.share;
  if (!low) { f.since = 0; if (me.cells > land * RISE.share * 1.5) f.told = false; return; }
  f.since ||= sim.time;
  if (f.told || sim.time - f.since < RISE.wait || !able(sim)) return;
  f.told = true;
  sim.events.push({ k: 'fallen', by: f.by, dead: false });
}

/** Qo'zg'olonga imkon qolganmi: eski yurti bo'lgan va imkoniyat tugamagan */
export function able(sim: Sim): boolean {
  const f = sim.s.fall;
  return sim.on('rise') && !!f && f.used < RISE.times && f.peak > sim.world.land * RISE.least * 0.4;
}
export const canRise = (sim: Sim): boolean => able(sim) && (sim.s.fall!.dead || sim.s.fall!.told);

/** Markaz atrofidagi want katak: chegarasi egri-bugri, tog'ga kamroq chiqadi. Bekliklar va raqib poytaxtlariga tegilmaydi */
function spread(sim: Sim, from: number, want: number): number[] {
  const { w, h, terrain } = sim, { owner, nations } = sim.s, cx = from % w, cy = (from / w) | 0;
  const free = (c: number) => { const n = nations[owner[c]]; return !n.minor && !(n.id && !n.human && sim.gap(c, n.capital) < 14); };
  if (!terrain[from]) return [];
  /** markazdan start katagigacha quruqlikdan yetiladiganlar */
  const flood = (most: number, ok: (c: number) => boolean) => {
    const seen = new Set([from]), q = [from];
    for (let k = 0; k < q.length && k < most; k++) {
      const c = q[k], x = c % w;
      for (const m of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (m >= 0 && m < w * h && terrain[m] && !seen.has(m) && ok(m)) { seen.add(m); q.push(m); }
    }
    return q;
  };
  const far = (c: number) => {
    const dx = (c % w) - cx, dy = ((c / w) | 0) - cy, t = Math.atan2(dy, dx), f = from;
    return Math.hypot(dx, dy) * (1 + 0.16 * Math.sin(2 * t + f) + 0.11 * Math.sin(3 * t + f * 1.7) + 0.07 * Math.sin(7 * t + f * 2.3)) * (terrain[c] >= T.MOUNTAIN ? 1.25 : 1);
  };
  const near = new Set(flood(want * 4, () => true).filter(free).map((c) => ({ c, d: far(c) })).sort((a, b) => a.d - b.d || a.c - b.c).slice(0, want).map((q) => q.c));
  return flood(Infinity, (c) => near.has(c) || !free(c)).filter((c) => near.has(c));
}

/** Eski yurtda qo'zg'olon: xalq bosqinchidan yerning bir qismini qaytarib oladi, davlat yangidan boshlanadi */
export function rise(sim: Sim): void {
  const { s } = sim, me = s.nations[s.player], f = s.fall!, land = sim.world.land;
  const want = Math.round(Math.max(land * RISE.least, Math.min(land * RISE.most, f.peak * RISE.area)));
  // Eski poytaxt atrofi band bo'lsa (masalan, u yer endi raqib poytaxti), boshqa sobiq shahar atrofi
  const spots = [f.home, ...s.cities.filter((c) => !c.capital && s.owner[c.cell] !== me.id && !s.nations[c.owner].minor).sort((a, b) => sim.gap(a.cell, f.home) - sim.gap(b.cell, f.home)).slice(0, 8).map((c) => c.cell)];
  let cells: number[] = [], heart = f.home;
  for (const c of spots) {
    const got = spread(sim, c, want);
    if (got.length > cells.length) { cells = got; heart = c; }
    if (got.length >= want * 0.8) break;
  }
  if (cells.length < 40) return;
  me.alive = true;
  me.lord = 0;
  const lost = new Map<number, number>();
  for (const c of cells) { const n = s.owner[c]; if (n && n !== me.id) lost.set(n, (lost.get(n) ?? 0) + 1); }
  // Bosqinchi ham odamidan ayriladi: yer bilan birga o'sha yerdagi aholi ketadi
  for (const [id, k] of lost) { const n = s.nations[id], part = k / Math.max(1, n.cells); n.pop *= 1 - part * 0.8; n.ready *= 1 - part * 0.4; }
  const mine = new Set(cells);
  for (const c of cells) sim.give(c, me.id);
  const towns: City[] = [];
  for (const c of s.cities) if (mine.has(c.cell)) {
    c.owner = me.id;
    c.capital = false;
    if (!c.ruin) towns.push(c);
  } else if (c.owner === me.id && s.owner[c.cell] === me.id && !c.ruin) towns.push(c);
  if (towns.length) { const top = towns.reduce((a, b) => (b.pop > a.pop ? b : a)); for (const c of towns) c.capital = c === top; me.capital = top.cell; } else {
    // Hammasi vayron bo'lgan: poytaxt eng yaqin qulay joyda yangidan quriladi
    const t = sim.terrain, spot = cells.filter((c) => t[c] !== T.RIVER && t[c] !== T.MOUNTAIN && t[c] !== T.SNOW && !sim.cityNear(c)).sort((a, b) => sim.gap(a, heart) - sim.gap(b, heart))[0];
    me.capital = spot ?? heart;
    if (spot !== undefined) sim.addCity(spot, me, true);
  }
  me.pop = Math.max(me.pop, RISE.folk);
  me.ready = me.pop * RISE.army;
  me.gold += RISE.gold;
  // Hamma urush tugaydi, yer yo'qotganlar ham bir muddat tegmaydi: yangi davlat oyoqqa turib olsin
  for (const w of s.wars.slice()) if (w.a === me.id || w.b === me.id) { const other = w.a === me.id ? w.b : w.a; sim.endWar(w); sim.recall(me.id, other); lost.set(other, 0); }
  if (f.by && s.nations[f.by].alive) lost.set(f.by, 0);
  s.pacts = s.pacts.filter((p) => !(p.a === me.id && lost.has(p.b)) && !(p.b === me.id && lost.has(p.a)));
  for (const id of lost.keys()) s.pacts.push({ a: me.id, b: id, until: sim.time + RISE.shield });
  s.plots = s.plots.filter((p) => p.to !== me.id);
  me.lastWar = sim.time;
  Object.assign(f, { used: f.used + 1, peak: me.cells, home: me.capital, since: 0, told: false, dead: false });
  sim.census();
  // Aholi yangi yerga mos bo'lsin
  me.pop = Math.max(me.pop, me.cap * RISE.fill);
  me.ready = Math.max(me.ready, me.pop * RISE.army);
  sim.events.push({ k: 'rise', cell: me.capital, from: f.by });
}
