import { townName } from '../sim/names';
import type { Rng } from '../sim/rng';
import type { Sim } from '../sim/sim';
import { NAMES, NICKS, polite, ROLES, rude } from './text';
import type { Age, RoleId, Ruler, Sex, StoryState, Temper } from './types';

/** Portret tanlash. Rasmlar hali yo'q: bo'sh nom portretsiz ko'rsatiladi. */
export function faceFor(_r: Ruler, _used: Set<string>): string { return ''; }

/** Eski saltanat: o'yin boshlanmasdan oldin ham kerak */
export function past(rng: Rng, falls: number, sim: Sim): StoryState['old'] {
  const used = new Set(sim.s.nations.map((n) => n.name)), men = NAMES.m;
  const father = rng.int(men.length), scribe = (father + 1 + rng.int(men.length - 1)) % men.length;
  return { father: men[father], seat: townName(rng, used), scribe: men[scribe], fall: rng.int(falls) };
}

function shuffle<X>(rng: Rng, a: readonly X[]): X[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = rng.int(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Hukmdor fe'li raqibning haqiqiy jasoratidan chiqadi, shuning uchun gapi bilan ishi bir-biriga mos keladi */
function temperOf(rng: Rng, bold: number): Temper {
  return rng.pick<Temper>(bold > 0.62 ? ['fierce', 'proud'] : bold > 0.3 ? ['sly', 'calm', 'proud'] : ['kind', 'wise', 'calm']);
}

/** Har davlatga hukmdor, to'rttasiga o'tmish va bittasiga sir beradi */
export function cast(rng: Rng, sim: Sim, old: StoryState['old']): { rulers: (Ruler | null)[]; key: number[]; traitor: number } {
  const { s, w } = sim, me = s.nations[s.player];
  const names: Record<Sex, string[]> = { m: shuffle(rng, NAMES.m).filter((n) => n !== old.father && n !== old.scribe), f: shuffle(rng, NAMES.f) };
  const nicks = Object.fromEntries(Object.entries(NICKS).map(([k, v]) => [k, shuffle(rng, v)])) as Record<Temper, string[]>;
  const at: Record<string, number> = {}, faces = new Set<string>();
  const next = (list: string[], key: string, twin = '') => { const i = (at[key] = (at[key] ?? -1) + 1); return list[i % list.length] + (i >= list.length ? twin : ''); };

  const realms = s.nations.filter((n) => n.id && n.id !== s.player && !n.minor);
  const where = (c: number) => [c % w, Math.floor(c / w)];
  const [mx, my] = me.capital >= 0 ? where(me.capital) : [(me.x0 + me.x1) / 2, (me.y0 + me.y1) / 2];
  const near = realms.filter((n) => n.alive).map((n) => { const [x, y] = where(Math.max(0, n.capital)); return { id: n.id, d: Math.hypot(x - mx, y - my) }; }).sort((a, b) => a.d - b.d).map((q) => q.id);
  // Guvohlar turli masofada: biri yonginada, biri uzoqda
  const key: number[] = [];
  for (const [a, b] of [[0, 2], [2, 4], [4, 7], [7, 12]]) {
    const left = near.filter((id) => !key.includes(id));
    if (!left.length) break;
    const pool = near.slice(a, b).filter((id) => !key.includes(id));
    key.push(rng.pick(pool.length ? pool : left));
  }
  const roles = shuffle(rng, Object.keys(ROLES) as RoleId[]);

  const rulers: (Ruler | null)[] = s.nations.map(() => null);
  for (const n of realms) {
    const k = key.indexOf(n.id), role = k < 0 ? null : roles[k], R = role && ROLES[role];
    const sex: Sex = R?.sex ?? (rng.next() < 0.3 ? 'f' : 'm');
    const age: Age = R?.age ?? rng.pick<Age>(['young', 'adult', 'adult', 'old']);
    let temper = temperOf(rng, n.bold);
    if (role && polite(role) && rude(temper)) temper = rng.pick<Temper>(['sly', 'calm']);
    const r: Ruler = { name: next(names[sex], sex, ' II'), nick: next(nicks[temper], temper), sex, age, temper, role, face: '' };
    r.face = faceFor(r, faces);
    if (r.face) faces.add(r.face);
    rulers[n.id] = r;
  }
  return { rulers, key, traitor: key.length ? rng.pick(key) : 0 };
}
