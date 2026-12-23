/** O'yin hisobi va fikrlar bazasi. So'rovlar shu yerda, ulanish esa api/ da: sinovda xotiradagi baza bilan ham ishlaydi. */
export type Sql = (text: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;

/** Ism, elektron manzil, IP saqlanmaydi. player: brauzerda tasodifiy yaratilgan raqam */
export const TABLES = [
  `create table if not exists visits (player uuid not null, day date not null default current_date, env text not null, device text not null, primary key (player, day, env))`,
  `create table if not exists games (id uuid primary key, player uuid not null, env text not null, at timestamptz not null default now(), seen timestamptz not null default now(),
    version text not null, device text not null, size text not null, diff int not null, nth int not null, joined int not null,
    real int not null, time int not null, share real not null, best real not null, guide int not null, sound boolean not null, ended text not null)`,
  `create table if not exists notes (id bigint generated always as identity primary key, at timestamptz not null default now(), env text not null, kind text not null, player uuid, game uuid,
    version text not null, device text not null, mood int not null, text text not null, time int not null)`,
  `create index if not exists games_at on games (at)`, `create index if not exists notes_at on notes (at)`,
];

export interface Beat {
  id: string; player: string; version: string; device: string; size: string; diff: number;
  /** Shu brauzerdagi nechanchi o'yin; joined: hisob boshlanganda o'yin necha soniya o'ynalgan edi (yangi o'yinda 0) */
  nth: number; joined: number;
  /** real: haqiqiy soniya, time: o'yin soniyasi */
  real: number; time: number; share: number; best: number; guide: number; sound: boolean; ended: string;
}
export interface Note { kind: 'fikr' | 'xato'; player: string | null; game: string | null; version: string; device: string; mood: number; text: string; time: number }
export type Hit = { t: 'visit'; player: string; device: string } | ({ t: 'game' } & Beat) | ({ t: 'note' } & Note);

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Kelgan narsaga ishonilmaydi: turi, uzunligi va oralig'i tekshiriladi, noto'g'ri bo'lsa null */
export function parse(raw: unknown): Hit | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;
  const id = (k: string) => (typeof q[k] === 'string' && UUID.test(q[k]) ? q[k] : null);
  const num = (k: string, hi: number) => { const n = Number(q[k]); return Number.isFinite(n) ? Math.min(hi, Math.max(0, n)) : 0; }, int = (k: string, hi: number) => Math.round(num(k, hi));
  const word = (k: string, max: number) => (typeof q[k] === 'string' ? q[k].slice(0, max) : ''), one = (k: string, of: string[], or: string) => (of.includes(q[k] as string) ? (q[k] as string) : or);
  const device = one('device', ['telefon', 'planshet', 'kompyuter'], 'kompyuter'), player = id('player'), version = word('version', 12);
  switch (q.t) {
    case 'visit': return player ? { t: 'visit', player, device } : null;
    case 'game': {
      const game = id('id');
      if (!game || !player) return null;
      return { t: 'game', id: game, player, version, device, size: one('size', ['S', 'M', 'L'], 'M'), diff: int('diff', 3), nth: int('nth', 9999), joined: int('joined', 1e6), real: int('real', 1e6), time: int('time', 1e6), share: num('share', 1), best: num('best', 1), guide: int('guide', 9), sound: q.sound === true, ended: one('ended', ['win', 'lose'], '') };
    }
    case 'note': {
      const text = word('text', 1500).trim(), kind = one('kind', ['fikr', 'xato'], ''), mood = int('mood', 3);
      if (!kind || (!text && !mood)) return null;
      return { t: 'note', kind: kind as Note['kind'], player, game: id('game'), version, device, mood, text, time: int('time', 1e6) };
    }
  }
  return null;
}

export async function save(sql: Sql, env: string, h: Hit): Promise<void> {
  if (h.t === 'visit') await sql(`insert into visits (player, env, device) values ($1, $2, $3) on conflict do nothing`, [h.player, env, h.device]);
  // Bitta o'yin bitta qator: xabarlar tartibsiz kelsa ham hisob orqaga qaytmaydi
  else if (h.t === 'game') await sql(`insert into games (id, player, env, version, device, size, diff, nth, joined, real, time, share, best, guide, sound, ended)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
    on conflict (id) do update set seen = now(), share = case when excluded.time >= games.time then excluded.share else games.share end, real = greatest(games.real, excluded.real), time = greatest(games.time, excluded.time),
      best = greatest(games.best, excluded.best), guide = greatest(games.guide, excluded.guide), sound = excluded.sound, version = excluded.version, ended = case when games.ended = '' then excluded.ended else games.ended end
    where games.player = excluded.player`, [h.id, h.player, env, h.version, h.device, h.size, h.diff, h.nth, h.joined, h.real, h.time, h.share, h.best, h.guide, h.sound, h.ended]);
  else await sql(`insert into notes (env, kind, player, game, version, device, mood, text, time) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [env, h.kind, h.player, h.game, h.version, h.device, h.mood, h.text, h.time]);
}

export interface Row { n: number; m1: number; m5: number; m15: number; m30: number; win: number; lose: number }
export interface Report {
  visitors: number; players: number; back: number; all: Row;
  byDiff: (Row & { key: number })[]; byDevice: (Row & { key: string })[];
  /** Birinchi o'yinida ko'rsatmaning qaysi qadamigacha yetdi */
  guide: { key: number; n: number }[];
  last: (Pick<Beat, 'device' | 'size' | 'diff' | 'real' | 'time' | 'share' | 'best' | 'ended' | 'version' | 'nth'> & { at: Date })[];
  notes: (Note & { at: Date })[]; errors: { text: string; n: number; players: number; version: string; at: Date }[];
}
/** O'rtadan qo'shilgan eski saqlovlar (joined) voronkaga kirmaydi: ularning boshi ko'rinmagan */
export async function report(sql: Sql, env: string, days: number): Promise<Report> {
  const v = [env, days], when = (t: string) => `env = $1 and ${t} > now() - make_interval(days => $2::int)`;
  const sum = `count(*)::int n, count(*) filter (where real >= 60)::int m1, count(*) filter (where real >= 300)::int m5, count(*) filter (where real >= 900)::int m15, count(*) filter (where real >= 1800)::int m30, count(*) filter (where ended = 'win')::int win, count(*) filter (where ended = 'lose')::int lose`;
  const from = `from games where ${when('at')} and joined < 10`;
  const [seen, who, all, byDiff, byDevice, guide, last, notes, errors] = await Promise.all([
    sql(`select count(distinct player)::int n from visits where env = $1 and day > current_date - $2::int`, v),
    sql(`select count(*)::int n, count(*) filter (where c > 1)::int back from (select player, count(distinct (at at time zone 'Asia/Tashkent')::date) c from games where ${when('at')} group by player) q`, v),
    sql(`select ${sum} ${from}`, v),
    sql(`select diff key, ${sum} ${from} group by diff order by diff`, v),
    sql(`select device key, ${sum} ${from} group by device order by count(*) desc`, v),
    sql(`select guide key, count(*)::int n ${from} and nth = 1 and guide > 0 group by guide order by guide`, v),
    sql(`select at, device, size, diff, real, time, share, best, ended, version, nth from games where ${when('seen')} order by seen desc limit 60`, v),
    sql(`select at, kind, player, game, version, device, mood, text, time from notes where ${when('at')} and kind = 'fikr' order by at desc limit 200`, v),
    sql(`select text, count(*)::int n, count(distinct player)::int players, max(version) version, max(at) at from notes where ${when('at')} and kind = 'xato' group by text order by max(at) desc limit 40`, v),
  ]);
  return { visitors: seen[0].n, players: who[0].n, back: who[0].back, all: all[0], byDiff, byDevice, guide, last, notes, errors } as unknown as Report;
}
