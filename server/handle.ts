import { timingSafeEqual } from 'node:crypto';
import { page } from './page.js';
import { parse, report, save, TABLES, type Sql } from './store.js';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
let ready: Promise<unknown> | null = null;
/** Jadvallar birinchi so'rovda yaratiladi */
const prepare = (sql: Sql) => (ready ??= (async () => { for (const t of TABLES) await sql(t); })().catch((e) => { ready = null; throw e; }));

/** O'yindan kelgan xabar: kirish, o'yin holati, xato yoki fikr */
export async function hit(req: Request, sql: Sql | null, env: string): Promise<Response> {
  // Boshqa saytdan yuborilgan xabar qabul qilinmaydi
  if ((req.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') return json(403, { ok: false });
  const text = await req.text();
  if (text.length > 6000) return json(413, { ok: false });
  let h;
  try { h = parse(JSON.parse(text)); } catch { return json(400, { ok: false }); }
  if (!h) return json(400, { ok: false });
  if (!sql) return json(503, { ok: false });
  try { await prepare(sql); await save(sql, env, h); } catch (e) { console.error('hisob yozilmadi', e); return json(500, { ok: false }); }
  return json(200, { ok: true });
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Natijalar sahifasi. Maxfiy havola bir marta ochilsa, kalit brauzerda qoladi va manzildan yo'qoladi */
export async function results(req: Request, sql: Sql | null, env: string, key: string | undefined): Promise<Response> {
  const url = new URL(req.url), given = url.searchParams.get('k'), cookie = req.headers.get('cookie')?.match(/(?:^|; )natija=([^;]+)/)?.[1] ?? '';
  const html = (status: number, body: string, more: Record<string, string> = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex', ...more } });
  if (!key || key.length < 16) return html(404, 'Topilmadi');
  if (given && same(given, key)) return html(302, '', { location: url.pathname, 'set-cookie': `natija=${key}; Path=${url.pathname}; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` });
  if (!same(cookie, key)) return html(404, 'Topilmadi');
  if (!sql) return html(503, 'Baza ulanmagan');
  const days = Math.min(3650, Math.max(1, Math.round(Number(url.searchParams.get('kun')) || 7)));
  await prepare(sql);
  return html(200, page(await report(sql, url.searchParams.get('env') === 'preview' ? 'preview' : env, days), days));
}
