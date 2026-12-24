import { describe, expect, it } from 'vitest';
import { Sim, type SimOptions } from '../src/sim/sim';
import { generateWorld } from '../src/sim/worldgen';
import { Story } from '../src/story/story';
import * as text from '../src/story/text';

const opt = (seed: string): SimOptions => ({ seed, size: 'S', difficulty: 1, name: 'Sinov', color: 0x23963a });
const world = generateWorld('QISSA', 'S');
function free(sim: Sim): number {
  const { w, h } = sim;
  for (let k = 0; k < w * h; k++) {
    const c = (k * 7919 + ((h >> 1) * w + (w >> 1))) % (w * h), x = c % w, y = (c / w) | 0;
    if (x > 20 && y > 20 && x < w - 20 && y < h - 20 && sim.terrain[c] === 1 && !sim.s.owner[c]) return c;
  }
  return -1;
}
/** O'yinchi o'rniga: bo'sh yer va eng zaif qo'shniga hujum qiladi */
function play(sim: Sim, story: Story | null, seconds: number, seen: (s: Story) => void = () => {}): void {
  const N = sim.s.nations.length + 1;
  for (let i = 0; i < seconds * 10; i++) {
    sim.step();
    const me = sim.s.nations[1];
    if (i % 40 === 0 && me.alive && me.ready > 100) {
      const foes = sim.s.nations.filter((n) => n.alive && n.id > 1 && sim.border[N + n.id] > 0).sort((a, b) => a.ready - b.ready).map((n) => n.id);
      const to = sim.border[N] > 0 ? 0 : foes[0] ?? 0;
      const o = sim.s.owner, w = sim.w;
      for (let c = me.y0 * w + me.x0; c < me.y1 * w + me.x1; c++) if (o[c] === to && sim.terrain[c] && (o[c - 1] === 1 || o[c + 1] === 1)) { sim.command({ t: 'attack', cell: c, share: 0.5 }); break; }
      if (me.gold > sim.cityPrice(me)) for (let c = me.y0 * w + me.x0; c < me.y1 * w + me.x1; c += 13) if (o[c] === 1 && !sim.found(me, c)) break;
    }
    if (story) { story.update(sim.events); seen(story); }
    sim.events = [];
  }
}
const start = (seed = 'QISSA') => { const sim = new Sim(world, opt(seed)); return sim; };

describe('syujet', () => {
  it("o'yin hisobiga ta'sir qilmaydi: syujetli va syujetsiz o'yin bir xil ketadi", () => {
    const a = start(), b = start(), story = new Story(b), c = free(a);
    a.command({ t: 'start', cell: c });
    b.command({ t: 'start', cell: c });
    play(a, null, 240);
    play(b, story, 240, (q) => { const k = q.st.card; if (k) q.command(k.picks ? { a: 'pick', id: k.id, n: 0 } : { a: 'close', id: k.id }); });
    const { story: _, ...rest } = b.s;
    expect(rest).toEqual(a.s);
    expect(story.st.log.length).toBeGreaterThan(1);
  }, 30000);

  it("yeri kichik o'yinchi 1-bobda qolib ketmaydi: guvohlar gapirib bo'lgach, 2-bob boshlanadi", () => {
    const chapter = (off: SimOptions['off']) => {
      const sim = new Sim(world, { ...opt('QISSA'), off }), story = new Story(sim);
      sim.command({ t: 'start', cell: free(sim) });
      const me = sim.s.nations[1];
      // Hisob yurmaydi, faqat vaqt o'tadi: o'yinchining yeri boshlang'ichligicha qoladi
      for (; sim.s.tick < 5000; sim.s.tick += 10) { story.update([]); const k = story.st.card; if (k) story.command(k.picks ? { a: 'pick', id: k.id, n: 0 } : { a: 'close', id: k.id }); }
      expect(me.cells / world.land).toBeLessThan(0.02);
      return story.st.chapter;
    };
    expect(chapter(['rise'])).toBe(1);
    expect(chapter([])).toBeGreaterThan(1);
  });

  it("to'rt guvoh, bitta xoin, besh bo'lak; har o'yinda boshqacha", () => {
    const seen = new Set<string>();
    for (const seed of ['A1', 'B2', 'C3', 'D4', 'E5']) {
      const sim = start(seed), story = new Story(sim);
      sim.command({ t: 'start', cell: free(sim) });
      story.update([]);
      const st = story.st;
      expect(new Set(st.key).size).toBe(4);
      expect(st.key).toContain(st.traitor);
      expect(st.shards.filter((q) => q.mine)).toHaveLength(1);
      expect(st.shards).toHaveLength(5);
      const names = st.rulers.filter(Boolean).map((r) => r!.name);
      expect(new Set(names).size).toBe(names.length);
      expect(story.view().traitor).toBe(0);
      seen.add(`${st.old.father}|${st.old.fall}|${st.key.map((k) => st.rulers[k]!.role).join()}`);
    }
    expect(seen.size).toBe(5);
  });

  it("har hukmdorning o'z yuzi bor: takrorlanmaydi, jinsi, yoshi va fe'liga mos", () => {
    const sim = start(), story = new Story(sim), c = free(sim);
    sim.command({ t: 'start', cell: c });
    play(sim, story, 2);
    const all = story.st.rulers.filter((r) => r !== null), fit = all.filter((r) => r.face.startsWith(`${r.sex}-${r.age}-${r.temper}-`));
    expect(all.length).toBeGreaterThan(5);
    expect(new Set(all.map((r) => r.face)).size).toBe(all.length);
    for (const r of all) expect(r.face.startsWith(`${r.sex}-`)).toBe(true);
    expect(fit.length).toBeGreaterThan(all.length * 0.7);
  });
  it('uch dalildan keyin xoin aniqlanadi, adashgan ayblov bir marta', () => {
    const sim = start(), story = new Story(sim);
    sim.command({ t: 'start', cell: free(sim) });
    story.update([]);
    const st = story.st, wrong = st.key.find((k) => k !== st.traitor)!;
    story.command({ a: 'accuse', who: wrong });
    expect(st.cleared).toEqual([wrong]);
    story.command({ a: 'accuse', who: st.traitor });
    expect(st.known).toBe('');
    const [x, y] = st.key.filter((k) => k !== st.traitor && k !== wrong);
    for (const n of [x, y]) { sim.s.nations[n].alive = false; story.update([{ k: 'dead', n, by: 1 }]); }
    expect(st.known).toBe('clue');
    expect(story.view().traitor).toBe(st.traitor);
    expect(st.queue.some((q) => q.choice === 'judge')).toBe(true);
  });

  it('saqlab ochilganda davom etadi va eski saqlovga ham qo\'shiladi', () => {
    const sim = start(), story = new Story(sim), c = free(sim);
    sim.command({ t: 'start', cell: c });
    play(sim, story, 60);
    const copy = new Sim(world, sim.s.opt, structuredClone(sim.s)), again = new Story(copy);
    expect(again.view()).toEqual(story.view());
    delete copy.s.story;
    const fresh = new Story(copy);
    fresh.update([]);
    expect(fresh.st.key).toHaveLength(4);
    expect(fresh.st.intro).toBe(true);
  });

  it("raqib kam yoki yo'q bo'lsa ham ishlaydi", () => {
    for (const realms of [0, 1, 2]) {
      const sim = new Sim(generateWorld('KAM', 'S', { realms, minors: 10 }), { ...opt('KAM'), realms, minors: 10 }), story = new Story(sim);
      sim.command({ t: 'start', cell: free(sim) });
      play(sim, story, 30);
      expect(story.st.key).toHaveLength(realms);
      story.update([{ k: 'end', win: true, by: 1 }]);
      expect(story.st.end!.lines.length).toBeGreaterThan(1);
    }
  });

  it("matnlarda to'ldirilmagan o'rin qolmaydi", () => {
    const vars = { me: 'M', n: 'N', r: 'R', who: 'w', old: 'O', seat: 'S', city: 'C', crime: 'c', say: 's', gem: 'g', k: 1, all: 5, by: 'B', list: 'L', x: 'X', a: 'A', b: 'B', four: 'F' };
    const walk = (q: unknown): void => {
      if (typeof q === 'string') expect(text.fill(q, vars)).not.toMatch(/[{}]/);
      else if (q && typeof q === 'object') Object.values(q).forEach(walk);
    };
    walk({ ...text });
    expect(text.fill('{r:ga} {Who}', { r: 'Otabek', who: 'amakingiz' })).toBe('Otabekka Amakingiz');
  });
});
