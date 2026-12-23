import type { Client } from '../worker/client';
import { cue, type Effect } from './cues';
import { sound } from './sound';

const CLASH: Effect[] = ['clash1', 'clash2', 'clash3', 'clash4'];
/** Xaritadagi joy ekranning qayerida: -1 chap, 1 o'ng. Ekrandan tashqarida bo'lsa, near kichik */
export type Where = (x: number, y: number) => { pan: number; near: number };

/** O'yin voqealarini tovushga aylantiradi. O'yin hisobini faqat o'qiydi. Qaytgan funksiya hammasini uzadi */
export function listen(client: Client, where: Where): () => void {
  let fresh = true, card = 0, clash = 0, calmAt = 0;
  const orders = new Set<number>(), offers = new Set<number>(), losses = new Map<number, number>();
  const minor = (id: number) => client.nations[id]?.minor ?? true;

  const offEvents = client.onEvent((e) => {
    const name = cue(e, { me: client.player, minor });
    if (name) sound.play(name, { gain: name === 'fall' ? 0.5 : 1 });
  });

  const offFrames = client.subscribe(() => {
    const f = client.frame, me = client.player;
    if (!f || client.demo || !f.started || f.over) { fresh = true; sound.tension(0); return; }
    // Yangi ochilgan o'yindagi eski yurish va takliflar bir vaqtda chalinib ketmasin
    const quiet = fresh; fresh = false;
    if (quiet) { orders.clear(); offers.clear(); losses.clear(); card = client.story?.card?.id ?? 0; calmAt = 0; }
    for (const a of f.attacks) if (a.from === me && !a.home && !orders.has(a.id)) { orders.add(a.id); if (!quiet) sound.play('march', { gain: 0.9 }); }
    for (const o of f.offers) if (!offers.has(o.id)) { offers.add(o.id); if (!quiet) sound.play('offer'); }
    const c = client.story?.card;
    if (c && c.id !== card) { card = c.id; if (!quiet && (c.hot || !client.brief)) sound.play('letter'); }

    // Jang: yo'qotishlar o'sayotgan joyda qilichlar jaranglaydi, qancha qattiq bo'lsa, shuncha tez
    const now = performance.now();
    let hot = 0, at = { x: 0, y: 0 };
    for (const a of f.attacks) {
      if ((a.from !== me && a.to !== me) || !a.to) continue;
      const lost = a.killed + a.lost, d = lost - (losses.get(a.id) ?? lost);
      losses.set(a.id, lost);
      if (d <= 0) continue;
      if (!minor(a.to === me ? a.from : a.to)) calmAt = now + 8000;
      hot += d;
      if (Math.random() < d / hot) at = a;
    }
    sound.tension(f.speed && now < calmAt ? 1 : 0);
    if (!hot || !f.speed || now < clash) return;
    const army = client.live[me].ready + client.live[me].away, k = Math.min(1, Math.sqrt((hot * 40) / Math.max(200, army)));
    const { pan, near } = where(at.x, at.y);
    sound.play(CLASH[Math.floor(Math.random() * 4)], { gain: (0.25 + 0.6 * k) * near * (0.75 + Math.random() * 0.35), pan: pan * 0.7, rate: 0.9 + Math.random() * 0.22 });
    clash = now + (1500 - 1050 * k) * (0.55 + Math.random() * 0.9);
  });

  // Bosish: ovozga ruxsat ochiladi, tugmalar esa yengil tiqillaydi
  const wake = () => sound.wake();
  const click = (e: Event) => { sound.wake(); if ((e.target as Element | null)?.closest?.('button:not(:disabled)')) sound.play('tap'); };
  const hide = () => sound.show(!document.hidden);
  const opt = { capture: true, passive: true } as const;
  document.addEventListener('pointerup', wake, opt);
  document.addEventListener('keydown', wake, opt);
  document.addEventListener('click', click, opt);
  document.addEventListener('visibilitychange', hide);
  return () => {
    offEvents(); offFrames();
    document.removeEventListener('pointerup', wake, opt); document.removeEventListener('keydown', wake, opt); document.removeEventListener('click', click, opt);
    document.removeEventListener('visibilitychange', hide);
  };
}
