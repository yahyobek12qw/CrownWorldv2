import type { Sim } from './sim';

const SMALL = 90;

/**
 * Asosiy yerdan uzilib qolgan mayda parchalar va o'ralib qolgan bo'sh joylar atrofidagi davlatga o'tadi.
 * Shaharli, dengizga chiqadigan yoki jang ketayotgan parchaga tegilmaydi.
 */
export function absorbPockets(sim: Sim): void {
  const { w, h, terrain } = sim, s = sim.s, o = s.owner, n = w * h;
  const seen = new Uint8Array(n);
  const stack: number[] = [];
  const towns = new Set<number>();
  for (const c of s.cities) if (!c.ruin) towns.add(c.cell);
  let mine = 0;
  for (let start = 0; start < n; start++) {
    if (seen[start] || !terrain[start]) continue;
    const id = o[start], cells: number[] = [];
    let around = -1, ok = true, shore = 0;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const c = stack.pop()!, x = c % w;
      if (cells.length <= SMALL) cells.push(c);
      if (towns.has(c)) ok = false;
      for (let d = 0; d < 4; d++) {
        if ((d === 0 && x === 0) || (d === 1 && x === w - 1)) continue;
        const m = d === 0 ? c - 1 : d === 1 ? c + 1 : d === 2 ? c - w : c + w;
        if (m < 0 || m >= n) continue;
        if (!terrain[m]) { shore++; continue; }
        const q = o[m];
        if (q === id) { if (!seen[m]) { seen[m] = 1; stack.push(m); } } else if (around < 0) around = q; else if (around !== q) ok = false;
      }
    }
    if (!ok || around <= 0 || cells.length > SMALL || (shore && cells.length > 8)) continue;
    if (id && (s.nations[id].cells <= cells.length || s.attacks.some((a) => !a.home && ((a.from === id && a.to === around) || (a.from === around && a.to === id))))) continue;
    for (const c of cells) sim.give(c, around);
    if (around === s.player) mine += cells.length;
  }
  if (mine >= 15) sim.events.push({ k: 'pocket', n: mine });
}
