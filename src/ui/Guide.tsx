import { useEffect, useRef, useState } from 'react';
import type { Client } from '../worker/client';
import type { MapView } from '../render/view';
import { Panel } from './bits';
import { L } from '../lang/lang';
import { full } from './scale';
import { citySpot, landSpot, siteSpot, type Land } from './spots';
import { T } from './words';

const KEY = 'crownworld2.guide';
/** Ko'rsatmalar birinchi marta o'zi chiqadi, tugatilsa yoki yopilsa, qayta chiqmaydi */
export const guideOn = (): boolean => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const keepGuide = (on: boolean): void => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* maxfiy rejim */ } };

export const landOf = (client: Client): Land => { const w = client.world!; return { w: w.w, h: w.h, terrain: w.terrain, starts: w.starts }; };

const LAST = 6;
interface Aim { cell?: number; at?: string; text: string }

/**
 * Birinchi besh daqiqa: xaritaning o'zida bittadan ish ko'rsatadi. O'yinchi ishni bajarishi bilan keyingisiga o'tadi,
 * boshqa ish qilsa ham hech narsa to'xtamaydi.
 */
export function Guide({ client, view, ui, share, building, start, step, setStep, onEnd, target }: {
  client: Client; view: () => MapView | null; ui: number; share: number; building: boolean; start: number; step: number; setStep: (n: number) => void; onEnd: (skipped: boolean) => void;
  /** Belgi turgan katak: uning yonini bosish ham shu joyni bosish degani */
  target: { current: number };
}) {
  const f = client.frame!, me = client.live[client.player], own = client.owner, player = client.player;
  const aim = useRef(-1), aimAt = useRef(-9), since = useRef(f.time), first = useRef(share);
  const [ok, setOk] = useState(false);
  const mine = client.cities.filter((c) => c.owner === player && !c.capital).length, gold = me?.gold ?? 0, rich = gold >= f.cityPrice;
  const site = step === 4 ? f.sites.find((q) => q.cell === aim.current) : undefined;

  /** Joyni qayta qidirish butun xaritani ko'radi, shuning uchun soniyada bir martadan oshmaydi */
  const seek = (find: () => number) => {
    if (f.time - aimAt.current < 1 && f.time >= aimAt.current) return;
    aimAt.current = f.time;
    aim.current = find();
  };
  useEffect(() => {
    const go = () => { since.current = f.time; aimAt.current = -9; aim.current = -1; setOk(false); setStep(step + 1); };
    if (step === 1) { if (f.started) go(); return; }
    if (!me?.alive) return;
    const m = landOf(client);
    if (step === 2) {
      if (f.attacks.some((a) => a.from === player) || me.cells > 400) return go();
      if (aim.current < 0 || own[aim.current]) { seek(() => landSpot(m, own, player)); if (aim.current < 0) go(); }
    } else if (step === 3) {
      if (ok || f.time - since.current > 30) go();
    } else if (step === 4) {
      if (f.sites.some((q) => q.owner === player)) return go();
      if (aim.current < 0 || own[aim.current]) { seek(() => siteSpot(m, own, player, f.sites)?.cell ?? -1); if (aim.current < 0) go(); }
    } else if (step === 5) {
      if (mine) return go();
      if (rich && (aim.current < 0 || own[aim.current] !== player)) seek(() => citySpot(m, own, player, client.cities, f.sites));
    }
  });
  // Ulush surilib bo'lgach, bir lahza kutiladi: yozuv qo'l ostida almashib ketmasin
  useEffect(() => {
    if (step !== 3 || share === first.current) return;
    const t = setTimeout(() => setOk(true), 1300);
    return () => clearTimeout(t);
  }, [step, share]);
  useEffect(() => { if (step === LAST) keepGuide(false); }, [step]);

  const where: Aim | null = step === 1 ? { cell: start, text: L('Shu yerni bosing', 'Tap here') } : step === 2 ? { cell: aim.current, text: L("Bo'sh yerni bosing", 'Tap this empty land') } : step === 4 ? { cell: aim.current, text: L('Shuni bosing', 'Tap this') }
    : step === 5 && building ? { cell: aim.current, text: L('Shu yer qulay', 'A good spot') } : step === 5 && rich ? { at: '.acts .main', text: L('Shu tugmani bosing', 'Tap this button') } : null;
  useEffect(() => { target.current = where?.cell ?? -1; });
  useEffect(() => () => { target.current = -1; }, [target]);
  const say: [string, string] | null = step === 2 ? [L('Yer oling', 'Take land'), L("Belgilangan bo'sh yerni bosing. Askarlar o'zi borib egallaydi.", 'Tap the marked empty land. Your soldiers will go and take it on their own.')]
    : step === 3 ? [L('Kuchni tanlang', 'Choose your strength'), L("Qizil chiziqni suring: har bosishda askarning shuncha qismi ketadi. Qolgani uyda yerni qo'riqlaydi.", 'Move the red slider: that share of your soldiers goes out with every tap. The rest stay home and guard your land.')]
    : step === 4 ? [site ? L(`${T.SITE_TEXT[site.kind][0]} yaqin`, `${T.SITE_TEXT[site.kind][0]} nearby`) : L('Noyob joyni oling', 'Take the landmark'), `${L("Belgisini bosing, askarlar o'sha tomonga yuradi.", 'Tap its mark and your soldiers will head that way.')} ${site ? T.SITE_TEXT[site.kind][2] : ''}`]
    : step === 5 && !building ? [L('Shahar quring', 'Build a city'), rich ? L('Oltin yetdi. Belgilangan “Shahar” tugmasini bosing.', 'You have enough gold. Tap the marked “City” button.') : L("Shahar aholini ko'paytiradi va oltin keltiradi. Oltin yig'ilguncha yana bo'sh yer oling.", 'A city brings more people and more gold. While the gold adds up, take more empty land.')]
    : step === LAST ? [L("Endi yo'l sizniki", 'The road is yours'), L("Quruqlikning 60% ini birlashtirsangiz, yangi sulton bo'lasiz. Qo'shni davlatni bossangiz, shartnoma, urush va bo'ysundirish oynasi ochiladi.", 'Unite 60% of the land and you will be the new sultan. Tap a neighboring realm to open its window: pacts, war and vassals are there.')] : null;
  return <>
    {where && (where.at || (where.cell ?? -1) >= 0) && <Beacon key={`${step}${where.at ?? ''}`} view={view} ui={ui} aim={where} />}
    {say && (
      <Panel className="guide" title={<><b>{say[0]}</b><span className="dots" aria-label={L(`${Math.min(step, 5)}-ko'rsatma, jami 5 ta`, `Step ${Math.min(step, 5)} of 5`)}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n < step ? 'done' : n === step ? 'cur' : ''} />)}</span></>} onClose={() => onEnd(step < LAST)}>
        <p>{say[1]}</p>
        {step === 5 && !rich && <div className="save"><i><i style={{ width: `${Math.min(100, (gold / f.cityPrice) * 100)}%` }} /></i><span>{full(gold)} / {full(f.cityPrice)} {L('oltin', 'gold')}</span></div>}
        {step === 3 && <button className="gold" onClick={() => setOk(true)}>{L('Tushunarli', 'Got it')}</button>}
        {step === LAST && <button className="gold" onClick={() => onEnd(false)}>{L('Davom etish', 'Continue')}</button>}
      </Panel>
    )}
  </>;
}

/** Xaritadagi (yoki sahifadagi) joy ustida turadigan belgi. Joy ekrandan chiqib ketsa, chetda turib o'sha tomonni ko'rsatadi */
function Beacon({ view, ui, aim }: { view: () => MapView | null; ui: number; aim: Aim }) {
  const box = useRef<HTMLDivElement>(null), pin = useRef<SVGSVGElement>(null), tag = useRef<HTMLElement>(null), now = useRef(aim);
  now.current = aim;
  // Joy hoshiyadan tashqarida yoki varaq ostida qolgan bo'lsa, xarita bir marta suriladi
  useEffect(() => {
    if (aim.cell === undefined) return;
    const t = setTimeout(() => {
      const v = view();
      if (!v) return;
      const m = v.app.canvas.getBoundingClientRect(), p = v.toScreen(aim.cell!), x = m.left + p.x, y = m.top + p.y, near = 26 * ui;
      const over = (q: string) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top ? r : undefined; };
      const card = over('.guide, .pick'), clock = over('.time');
      const under = [card, clock, over('.mini')].some((r) => r && x > r.left - near && x < r.right + near && y > r.top - near && y < r.bottom + near);
      if (!under && x > m.left + near && x < m.right - near && y > m.top + near && y < m.bottom - near) return;
      const top = clock ? clock.bottom : m.top, wide = !card || m.right - card.right > 140 * ui;
      const tx = card && wide ? (card.right + m.right) / 2 : (m.left + m.right) / 2, ty = card && !wide ? (top + card.top) / 2 + 20 * ui : (top + m.bottom) / 2;
      v.jump(v.cam.x + (x - tx) / v.cam.z, v.cam.y + (y - ty) / v.cam.z);
    }, 650);
    return () => clearTimeout(t);
  }, [view, ui, aim.cell]);
  useEffect(() => {
    let id = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const v = view(), el = box.current, host = el?.offsetParent, { cell, at } = now.current;
      // Oyna ochilganda belgi yashirinadi va joylashtiradigan ustuni bo'lmaydi
      if (!v || !el || !host) return;
      const m = v.app.canvas.getBoundingClientRect();
      let x = 0, y = 0, turn = 0;
      if (at) {
        const r = document.querySelector(at)?.getBoundingClientRect();
        if (!r) return;
        x = r.left + r.width / 2; y = r.top + 4;
      } else {
        const p = v.toScreen(cell!), gap = 30 * ui, tx = m.left + p.x, ty = m.top + p.y;
        x = Math.max(m.left + gap, Math.min(m.right - gap, tx)); y = Math.max(m.top + gap, Math.min(m.bottom - gap, ty));
        if (Math.hypot(tx - x, ty - y) > 1) turn = (Math.atan2(ty - y, tx - x) * 180) / Math.PI - 90;
      }
      const far = turn !== 0;
      el.classList.toggle('far', far);
      // Tepada joy qolmasa, yozuv belgining tagiga tushadi
      el.classList.toggle('low', !far && !at && y - m.top < 96 * ui);
      const base = host.getBoundingClientRect();
      el.style.transform = `translate(${(x - base.left) / ui}px, ${(y - base.top) / ui}px)`;
      // Yozuv xarita hoshiyasidan chiqib ketmasin
      const half = tag.current!.offsetWidth / 2 + 6, left = (x - m.left) / ui, right = (m.right - x) / ui;
      tag.current!.style.marginLeft = at ? '' : `${Math.max(0, half - left) - Math.max(0, half - right)}px`;
      pin.current!.style.rotate = `${turn}deg`;
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [view, ui]);
  return (
    <div ref={box} className={`beacon ${aim.at ? 'onpage' : ''}`} aria-hidden>
      <i className="halo" />
      <svg ref={pin} viewBox="0 0 20 30" width={26} height={39}><path d="M10 29C4 22 1 16 1 10a9 9 0 0 1 18 0c0 6-3 12-9 19z" /><circle cx={10} cy={10} r={3.6} /></svg>
      <b ref={tag}>{aim.text}</b>
    </div>
  );
}
