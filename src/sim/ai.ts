import { DIFFICULTY, T } from '../config';
import type { Nation, Sim } from './sim';

/** Raqib qoidani buzmaydi: faqat o'yinchi ham bera oladigan buyruqlarni beradi. */
export function think(sim: Sim, n: Nation): void {
  const { s, rng } = sim;
  const N = s.nations.length + 1;
  const row = n.id * N;
  const diff = DIFFICULTY[s.opt.difficulty];

  // 1. Bo'sh yer
  if (sim.border[row] > 0 && (!n.minor || n.cells < n.want)) {
    const busy = s.attacks.some((a) => a.from === n.id && a.to === 0);
    if (n.ready > 60 && (!busy || rng.next() < 0.5)) {
      const c = edgeCell(sim, n, 0);
      if (c >= 0) sim.order(n, c, Math.floor(n.ready * (n.minor ? 0.35 : 0.6)));
    }
  }
  if (n.minor) {
    // Beklik faqat o'zini bosib kelayotganga, kuchi yetsa, javob qaytaradi
    const foe = s.attacks.find((a) => a.to === n.id && !a.home);
    if (foe && n.ready > foe.troops * 1.3 && rng.next() < 0.2) hit(sim, n, foe.from, 0.25);
    return;
  }

  if (s.over && rng.next() < 0.5) return;
  if (n.gold > sim.cityPrice(n)) buildCity(sim, n);

  // 2. Hujumga javob
  let threat = 0, foe = 0;
  for (const a of s.attacks) if (a.to === n.id && !a.home && a.troops > threat) { threat = a.troops; foe = a.from; }
  if (foe && n.ready > threat * 0.5 && n.ready > n.pop * 0.05) hit(sim, n, foe, 0.55);

  // 3. Sulh
  let wars = 0;
  for (const w of s.wars.slice()) {
    if (w.a !== n.id && w.b !== n.id) continue;
    wars++;
    const other = w.a === n.id ? w.b : w.a;
    const age = sim.time - w.since;
    const land = w.a === n.id ? w.landA : -w.landA;
    const weak = sim.might(n) < sim.might(s.nations[other]) * 0.8;
    const idle = sim.time - w.last > 40;
    const sated = land > 0.2 * s.nations[other].cells && age > 60;
    if (age > 35 && ((weak && land < 0) || idle || sated || age > 260)) sim.ask(n.id, other, 'peace');
  }

  // 4. Yangi nishon
  const early = sim.time < diff.grace;
  if (threat < n.ready * 0.6 && n.ready > n.pop * 0.17) {
    let best = 0, score = 0;
    // Uzoq tinchlik jasoratni oshiradi, shuning uchun dunyo qotib qolmaydi
    const rest = sim.time - n.lastWar;
    const calm = Math.max(0.4, 1 - Math.max(0, rest - 240) / 1000);
    for (const m of s.nations) {
      if (!m.alive || m === n) continue;
      const edge = sim.border[row + m.id];
      if (edge < 3 || sim.pactOf(n.id, m.id)) continue;
      if (!m.minor && early && !sim.warOf(n.id, m.id)) continue; // avval bo'sh yer va bekliklar
      const atWar = !!sim.warOf(n.id, m.id);
      if (!m.minor && !atWar && rest < 150) continue;
      if (!m.minor && !atWar && wars >= 1 + (n.bold > 0.6 ? 1 : 0)) continue;
      // Allaqachon ikki urushda turgan davlatga hamma birdan yopirilmaydi
      if (!m.minor && !atWar && s.wars.filter((q) => q.a === m.id || q.b === m.id).length >= 2) continue;
      const def = m.ready + sim.away[m.id] * 0.5 + m.pop * 0.03 + 50;
      const ratio = (n.ready * 0.75) / def;
      const nerve = (m.minor ? 1.5 - n.bold * 0.4 : (diff.nerve - n.bold * 0.5) * calm) * (atWar ? 0.6 : 1);
      if (ratio < nerve) continue;
      const v = Math.min(4, ratio) * Math.min(3, 0.6 + edge / 60) * (m.minor ? 1.5 : 1) * (m.human ? diff.onPlayer : 1) * (atWar ? 1.6 : 1) * rng.range(0.6, 1.4);
      if (v > score) { score = v; best = m.id; }
    }
    if (best) hit(sim, n, best, s.nations[best].minor ? 0.5 : 0.7);
    else if (rng.next() < 0.12 && !s.boats.some((b) => b.from === n.id)) overseas(sim, n, early);
  }

  // 5. Hujum qilmaslik shartnomasi: kuchliroq qo'shniga
  if (rng.next() < 0.05) {
    for (const m of s.nations) {
      if (!m.alive || m.minor || m === n || sim.border[row + m.id] < 8 || sim.warOf(n.id, m.id)) continue;
      if (sim.might(m) > sim.might(n) * (1.05 + n.bold * 0.5)) { sim.ask(n.id, m.id, 'pact'); break; }
    }
  }
}

function hit(sim: Sim, n: Nation, to: number, share: number): void {
  if (sim.pactOf(n.id, to)) return;
  const def = sim.s.nations[to].ready;
  const troops = Math.min(n.ready * share, def * 3 + sim.s.nations[to].cells * 1.6 + 200);
  const c = edgeCell(sim, n, to);
  if (c >= 0) sim.order(n, c, Math.floor(troops));
}

/** Umumiy chegaradan tasodifiy katak (0 = bo'sh yer) */
function edgeCell(sim: Sim, n: Nation, to: number): number {
  const { w, h, terrain } = sim, o = sim.s.owner;
  const bw = n.x1 - n.x0 + 1, bh = n.y1 - n.y0 + 1;
  if (bw < 1 || bh < 1) return -1;
  const total = bw * bh;
  let i = sim.rng.int(total);
  for (let k = 0; k < total; k++, i = i + 1 === total ? 0 : i + 1) {
    const x = n.x0 + (i % bw), y = n.y0 + ((i / bw) | 0), c = y * w + x;
    if (o[c] !== n.id) continue;
    if (x > 0 && o[c - 1] === to && terrain[c - 1]) return c - 1;
    if (x < w - 1 && o[c + 1] === to && terrain[c + 1]) return c + 1;
    if (y > 0 && o[c - w] === to && terrain[c - w]) return c - w;
    if (y < h - 1 && o[c + w] === to && terrain[c + w]) return c + w;
  }
  return -1;
}

function buildCity(sim: Sim, n: Nation): void {
  const bw = n.x1 - n.x0 + 1, bh = n.y1 - n.y0 + 1;
  let best = -1, score = 0;
  for (let k = 0; k < 30; k++) {
    const x = n.x0 + sim.rng.int(bw), y = n.y0 + sim.rng.int(bh), c = y * sim.w + x;
    const t = sim.terrain[c];
    if (sim.s.owner[c] !== n.id || t === T.RIVER || t === T.MOUNTAIN || t === T.SNOW || sim.cityNear(c)) continue;
    // Chegaradan ichkarida bo'lgani yaxshi
    let v = 1 + sim.rng.next();
    for (const d of [-8, 8, -8 * sim.w, 8 * sim.w]) if (sim.s.owner[c + d] === n.id) v++;
    if (v > score) { score = v; best = c; }
  }
  if (best >= 0) sim.found(n, best);
}

function overseas(sim: Sim, n: Nation, early: boolean): void {
  for (let k = 0; k < 40; k++) {
    const c = sim.rng.int(sim.w * sim.h);
    const to = sim.s.owner[c];
    if (!sim.terrain[c] || to === n.id) continue;
    const m = sim.s.nations[to];
    if (to && (m.ready * 1.6 > n.ready * 0.6 || sim.pactOf(n.id, to) || (m.human && early))) continue;
    sim.order(n, c, Math.floor(n.ready * 0.6));
    return;
  }
}
