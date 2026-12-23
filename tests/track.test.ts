import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { hit, results } from '../server/handle';
import { page } from '../server/page';
import { parse, report, type Sql } from '../server/store';
import { deviceOf, nextMark } from '../src/track/track';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', KEY = 'maxfiy-kalit-1234567890';
const game = (n: number, q = {}) => ({ t: 'game', id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa${String(n).padStart(2, '0')}`, player: A, version: '1.7', device: 'telefon', size: 'M', diff: 0, nth: 1, joined: 0, real: 0, time: 0, share: 0.01, best: 0.01, guide: 1, sound: true, ended: '', ...q });
let sql: Sql;
const send = (body: unknown, head: Record<string, string> = {}, db: Sql | null = sql) => hit(new Request('https://x.test/api/hit', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: head }), db, 'production');

beforeAll(async () => { const db = new PGlite(); sql = async (t, v) => (await db.query<Record<string, unknown>>(t, v)).rows; }, 30000);

describe('hisob va fikr', () => {
  it("noto'g'ri xabar bazaga yetmaydi", async () => {
    expect(parse(null)).toBeNull();
    expect(parse({ t: 'game', id: 'x', player: A })).toBeNull();
    expect(parse({ t: 'note', kind: 'fikr', text: '  ', mood: 0 })).toBeNull();
    expect(parse(game(1, { share: 7, diff: -3, size: 'XXL', device: '<b>' }))).toMatchObject({ share: 1, diff: 0, size: 'M', device: 'kompyuter' });
    expect((await send('{')).status).toBe(400);
    expect((await send('x'.repeat(7000))).status).toBe(413);
    expect((await send(game(1), { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    // Baza ulanmagan bo'lsa ham o'yin buzilmaydi
    expect((await send(game(1), {}, null)).status).toBe(503);
  });

  it("bitta o'yin bitta qator, kech kelgan eski xabar hisobni orqaga qaytarmaydi", async () => {
    await send({ t: 'visit', player: A, device: 'telefon' }); await send({ t: 'visit', player: A, device: 'telefon' }); await send({ t: 'visit', player: B, device: 'kompyuter' });
    await send(game(1)); await send(game(1, { real: 310, time: 600, share: 0.2, best: 0.25, guide: 6 })); await send(game(1, { real: 60, time: 90, share: 0.05, best: 0.05, guide: 3 }));
    await send(game(1, { player: B, real: 99999 }));
    await send(game(2, { nth: 2, real: 1000, time: 2000, diff: 2, ended: 'win' })); await send(game(2, { nth: 2, real: 1001, time: 2001, diff: 2 }));
    await send(game(3, { player: B, device: 'kompyuter', guide: 2, real: 20 }));
    await send(game(4, { player: B, joined: 900, real: 4000 }));
    const r = await report(sql, 'production', 7);
    expect(r.visitors).toBe(2);
    expect(r.players).toBe(2);
    expect(r.all).toMatchObject({ n: 3, m1: 2, m5: 2, m15: 1, m30: 0, win: 1, lose: 0 });
    const one = r.last.find((g) => g.nth === 1 && g.device === 'telefon' && g.real === 310)!;
    expect(one.time).toBe(600); expect(one.share).toBeCloseTo(0.2, 4); expect(one.best).toBeCloseTo(0.25, 4);
    expect(r.guide).toEqual([{ key: 2, n: 1 }, { key: 6, n: 1 }]);
    expect(r.byDiff.map((q) => [q.key, q.n])).toEqual([[0, 2], [2, 1]]);
    expect((await report(sql, 'preview', 7)).all.n).toBe(0);
  });

  it("fikr saqlanadi, undagi kod sahifada ishlamaydi, bir xil xatolar jamlanadi", async () => {
    expect(await (await send({ t: 'note', kind: 'fikr', mood: 3, text: "<script>alert('x')</script> zo'r", version: '1.7', device: 'telefon' })).json()).toEqual({ ok: true });
    for (const player of [A, B]) await send({ t: 'note', kind: 'xato', text: 'TypeError: a', player, version: '1.7' });
    const r = await report(sql, 'production', 7), html = page(r, 7);
    expect(r.errors).toMatchObject([{ text: 'TypeError: a', n: 2, players: 2 }]);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#60;script&#62;');
  });

  it('natijalar sahifasi faqat kalit bilan ochiladi', async () => {
    const at = (path: string, cookie = '') => results(new Request(`https://x.test/api/natija${path}`, { headers: { cookie } }), sql, 'production', KEY);
    expect((await at('')).status).toBe(404);
    expect((await at('?k=boshqa')).status).toBe(404);
    expect((await results(new Request('https://x.test/api/natija?k='), sql, 'production', undefined)).status).toBe(404);
    const r = await at(`?k=${KEY}`);
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('/api/natija');
    const ok = await at('?kun=30', r.headers.get('set-cookie')!.split(';')[0]);
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain('Tojnoma: natijalar');
  });

  it("o'yindan holat kerakli daqiqalarda yuboriladi", () => {
    expect([0, 59, 60, 299, 300, 3600, 5399, 5400].map(nextMark)).toEqual([60, 60, 180, 300, 600, 5400, 5400, 7200]);
    expect(deviceOf(412, 915, true)).toBe('telefon'); expect(deviceOf(820, 1180, true)).toBe('planshet'); expect(deviceOf(1440, 900, false)).toBe('kompyuter');
  });
});
