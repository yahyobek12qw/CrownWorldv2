import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BUILD, BUILDINGS, CITY, SHIP, TIERS, VASSAL } from '../config';
import { type City, type Offer, type OfferKind } from '../sim/sim';
import { blocked, type CityView } from '../sim/trade';
import type { Client } from '../worker/client';
import type { MapView } from '../render/view';
import { Flag, Portrait } from './art';
import { Envoy, Icon, Panel, Pennant, Shield } from './bits';
import { L, many } from '../lang/lang';
import { place } from '../lang/names';
import { clock, full, short } from './scale';
import { quote, RulerLine } from './Story';
import type { Site } from '../sim/sites';
import { ON } from '../track/track';
import { T } from './words';

/** Ochilgan tushuntirish oyna chetida qolib ketmasin */
const reveal = (e: HTMLElement | null): void => e?.scrollIntoView({ block: 'nearest' });

/** Davlat bilan munosabat: yozuvi va ohangi */
export function relation(client: Client, id: number): [string, string] {
  const f = client.frame!, me = client.player, l = client.live[id]?.lord, mine = client.live[me]?.lord;
  if (id === me) return [L('Sizning davlatingiz', 'Your realm'), 'good'];
  if (f.wars.some((w) => w.foe === id)) return [L('Urushda', 'At war'), 'bad'];
  const plan = f.plots.find((p) => p.from === id);
  if (plan) return [L('Hujumga tayyorlanmoqda', 'Preparing to attack'), 'bad'];
  if (l === me) return [L("Sizga bo'ysungan", 'Your vassal'), 'good'];
  if (mine === id) return [L('Hukmdoringiz', 'Your overlord'), ''];
  if (f.league?.crew.includes(me) && f.league.crew.includes(id)) return [L('Ittifoqdosh', 'Ally'), 'good'];
  const p = f.pacts.find((q) => q.with === id);
  if (p) return [`${L('Tinchlik', 'Pact')} ${clock(p.left)}`, 'good'];
  if (l) return [L(`${client.nations[l].name} davlatiga bo'ysungan`, `Vassal of ${client.nations[l].name}`), ''];
  if (f.look?.id === id && f.look.grudge) return [L('Dushmanona', 'Hostile'), 'bad'];
  return [client.nations[id].minor ? L('Mayda beklik', 'Minor beylik') : L('Betaraf', 'Neutral'), ''];
}

/** Sichqoncha ostidagi davlat haqida tepadagi qisqa ma'lumot */
export function HoverCard({ client, id }: { client: Client; id: number }) {
  const n = client.live[id], info = client.nations[id];
  if (!n?.alive || !client.frame) return null;
  const [rel, tone] = relation(client, id);
  const rank = client.live.filter((q) => q.alive && !client.nations[q.id].minor && q.cells > n.cells).length + 1;
  return (
    <Panel className="hover">
      {info.minor ? <Pennant color={client.shade(id)} w={12} h={27} /> : <Flag id={id} color={info.color} crest={client.crest(id)} h={38} />}
      <span className="who"><b>{info.name}</b><small className={tone}>{rel}</small></span>
      <span><small>{L('Aholi', 'People')}</small><b>{short(n.pop)}</b></span>
      <span><small>{L("Qo'shin", 'Army')}</small><b>{short(n.ready + n.away)}</b></span>
      {!info.minor && <span><small>{L("O'rin", 'Rank')}</small><b>{L(`${rank}-chi`, `#${rank}`)}</b></span>}
      <span><small>{L('Yer', 'Land')}</small><b>{((n.cells / client.world!.land) * 100).toFixed(1)}%</b></span>
    </Panel>
  );
}

export const tierOf = (share: number): number => TIERS.reduce((t, s, i) => (share >= s ? i : t), 0);

/** Oynadagi bir qator: shu yerda qanday noyob joy bor */
function SiteLine({ q }: { q: Site }) {
  return <p className="site"><Icon n={q.kind} size={22} /><span><b>{T.SITE_TEXT[q.kind][0]}</b><small>{T.SITE_TEXT[q.kind][2]}</small></span></p>;
}

const KIND_ICON: Record<OfferKind, string> = { peace: 'peace', pact: 'pact', submit: 'crown', demand: 'crown', league: 'guard' };
interface Reply { key: number; id: number; kind: OfferKind; text: string; good: boolean }

/** Ittifoqqa chaqiriq: kimga qarshi va kimlar bilan */
function callUp(client: Client, on: number, crew: number[]): string {
  const k = (client.camp(on) * 100).toFixed(0), who = crew.map((q) => client.nations[q].name).join(', ');
  return L(`${client.campName(on)} quruqlikning ${k}% ini oldi. ${who} unga qarshi birlashdi va sizni ham chaqiryapti: birga urush ochasiz.`, `Land held by ${client.campName(on)}: ${k}%. ${who} have united against it and are calling you too: you will declare war together.`);
}

/** Kichik ekran: takliflar yig'ilgan holda turadi */
export const compact = () => window.innerWidth <= 700 || window.innerHeight <= 500;

/** Kelgan takliflar va ularning natijasi: javob bir necha soniya shu yerda ko'rinib turadi */
export function Offers({ client }: { client: Client }) {
  // Telefonda taklif xaritani yopib qo'ymasin: avval faqat sarlavhasi ko'rinadi
  const [open, setOpen] = useState(() => !compact());
  const [terms, setTerms] = useState(0);
  /** Bir vaqtda bitta taklif to'liq ochiq turadi, qolganlari bir qatorda: xarita ochiq qoladi */
  const [shown, setShown] = useState(0);
  const [replies, setReplies] = useState<Reply[]>([]);
  useEffect(() => {
    let key = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const add = (id: number, kind: OfferKind, text: string, good = true) => {
      const r = { key: ++key, id, kind, text, good };
      setReplies((l) => [...l.filter((q) => q.id !== id).slice(-2), r]);
      const t = setTimeout(() => { timers.delete(t); setReplies((l) => l.filter((q) => q !== r)); }, 5000);
      timers.add(t);
    };
    const off = client.onEvent((e) => {
      const me = client.player;
      if (e.k === 'refused') add(e.a, e.kind, e.why ? T.REFUSED_WHY[e.why] : T.REFUSED[e.kind], false);
      else if ((e.k === 'peace' || e.k === 'pact') && (e.a === me || e.b === me)) add(e.a === me ? e.b : e.a, e.k, e.k === 'peace' ? L('Sulh tuzildi', 'Peace made') : L('Shartnoma imzolandi', 'Pact signed'));
      else if (e.k === 'vassal' && (e.lord === me || e.v === me)) add(e.lord === me ? e.v : e.lord, 'submit', e.lord === me ? L("Sizga bo'ysundi", 'Submitted to you') : L("Siz bo'ysundingiz", 'You have submitted'));
    });
    return () => { off(); timers.forEach(clearTimeout); };
  }, [client]);
  const f = client.frame, offers = f?.offers ?? [];
  // Urushayotgan davlatning sulh taklifi yig'ilgan sarlavha ostida qolib ketmasin
  const urgent = offers.find((o) => (o.kind === 'peace' || o.kind === 'demand') && f!.wars.some((w) => w.foe === o.from))?.id ?? 0;
  useEffect(() => { if (urgent) { setShown(urgent); setOpen(true); } }, [urgent]);
  if (!f || !(offers.length + replies.length)) return null;
  const head = (id: number, right?: ReactNode) => {
    const n = client.nations[id];
    return <div className="from"><Envoy client={client} id={n.id} /><span><b>{n.name}</b><small>{L('Aholi', 'People')} {short(client.live[n.id].pop)}</small></span>{right}</div>;
  };
  const what = (o: Pick<Offer, 'id' | 'kind'>, more: boolean) => (
    <div className="what"><Icon n={KIND_ICON[o.kind]} size={24} /> <b>{T.OFFER_TEXT[o.kind][0]}</b>
      {more && <button className={`terms ${terms === o.id ? 'on' : ''}`} onClick={() => setTerms(terms === o.id ? 0 : o.id)} aria-expanded={terms === o.id}>{L('Shartlar', 'Terms')} <i /></button>}</div>
  );
  const main = offers.some((o) => o.id === shown) ? shown : offers[0]?.id;
  const last = offers.length ? offers[offers.length - 1].kind : replies[replies.length - 1].kind;
  return (
    <Panel title={<>{L('Diplomatiya', 'Diplomacy')} {offers.length > 0 && <i className="count">{offers.length}</i>}</>} className={`offers ${last}`} open={open} onFold={() => setOpen(!open)}>
      {offers.map((o) => o.id !== main ? (
        <button key={o.id} className="offer brief" onClick={() => setShown(o.id)}><Icon n={KIND_ICON[o.kind]} size={17} /><b>{client.nations[o.from].name}</b><span>{T.OFFER_TEXT[o.kind][0]}</span><em>{clock(o.left)}</em></button>
      ) : (
        <div key={o.id} className={`offer ${o.kind}`}>
          {head(o.from, <em><Icon n="time" size={10} /> {clock(o.left)}</em>)}
          {what(o, true)}
          {quote(client, o.from, o.kind, o.id) && <q>{quote(client, o.from, o.kind, o.id)}</q>}
          <p>{o.kind === 'league' && f.league ? callUp(client, f.league.on, f.league.crew) : T.OFFER_TEXT[o.kind][1]}</p>
          {terms === o.id && <ul>{T.OFFER_TERMS[o.kind].map((t) => <li key={t}>{t}</li>)}</ul>}
          <div className="pair">
            <button className="yes" onClick={() => client.cmd({ t: 'answer', id: o.id, yes: true })}>{L('Qabul qilish', 'Accept')}</button>
            <button onClick={() => client.cmd({ t: 'answer', id: o.id, yes: false })}>{L('Rad etish', 'Refuse')}</button>
          </div>
        </div>
      ))}
      {replies.map((q) => <div key={`r${q.key}`} className={`offer ${q.kind}`}>{head(q.id)}{what({ id: -1, kind: q.kind }, false)}<strong className={q.good ? 'good' : 'bad'}>{q.text}</strong></div>)}
    </Panel>
  );
}

export function NationCard({ client, id, cell, from, share, close }: { client: Client; id: number; cell: number; from?: number; share: number; close: () => void }) {
  const [more, setMore] = useState<OfferKind | 'break' | ''>('');
  useEffect(() => { client.look(id, cell, -1); return () => client.look(0, -1, -1); }, [client, id, cell]);
  const n = client.live[id], info = client.nations[id], f = client.frame, me = client.live[client.player];
  if (!n?.alive || !f || !me) return null;
  const war = f.wars.some((w) => w.foe === id), look = f.look?.id === id ? f.look : null;
  const [rel, tone] = relation(client, id);
  const vassal = n.lord === client.player, bound = vassal || me.lord === id;
  const pact = f.pacts.some((p) => p.with === id) || look?.fleet === 'pact';
  const odds = (me.ready * share) / Math.max(1, n.ready + n.pop * 0.035);
  const few = me.ready * share < 10;
  const act = (g: () => void) => () => { g(); close(); };
  const mayAsk = (kind: OfferKind) => {
    const wait = look?.wait[kind] ?? 0, why = look?.block[kind];
    return { off: !look || !!why || wait > 0, why: why ? T.ASK_BLOCK[why] : kind === 'peace' && look && look.early > 0 ? L(`Siz boshladingiz: ${clock(look.early + 0.99)}`, `You started it: ${clock(look.early + 0.99)}`) : wait > 0 ? L(`${Math.ceil(wait)} soniyadan keyin`, `in ${Math.ceil(wait)}s`) : '' };
  };
  const ask = (kind: OfferKind) => act(() => client.cmd({ t: 'ask', to: id, kind }));
  const askRow = (kind: OfferKind, icon: string, title: string, hint = '') => {
    const { off, why } = mayAsk(kind);
    return <button className="act" disabled={off} onClick={ask(kind)}><Icon n={icon} size={18} /><b>{title}</b><small>{why || hint}</small></button>;
  };
  /** Jiddiy taklif: avval shartlari ochiladi, keyin yuboriladi */
  const deepRow = (kind: OfferKind, title: string, send: string) => {
    const { off, why } = mayAsk(kind);
    return <>
      <button className={`act ${more === kind ? 'on' : ''}`} disabled={off} onClick={() => setMore(more === kind ? '' : kind)} aria-expanded={more === kind}><Icon n="crown" size={18} /><b>{title}</b>{off ? <small>{why}</small> : <i className="caret" />}</button>
      {more === kind && !off && <div className="deep" ref={reveal}><ul>{T.ASK_TERMS[kind]?.map((t) => <li key={t}>{t}</li>)}</ul><button className="violet" onClick={ask(kind)}>{send}</button></div>}
    </>;
  };
  const noWar = pact ? L('Shartnoma kuchda', 'Pact in force') : few ? L('Askar yetarli emas', 'Not enough soldiers') : look && !look.border ? L("Chegara yo'q", 'No shared border') : '';
  const noFleet = look?.fleet ? T.FLEET_WHY[look.fleet] ?? T.NOTE[look.fleet] : few ? L('Askar yetarli emas', 'Not enough soldiers') : '';
  /** Dengizdan ketadigan askar: portsiz faqat qayiqqa sig'gani */
  const ship = Math.min(me.ready * share, f.lift), tight = !noFleet && f.lift < me.ready * share - 1, union = f.league;
  return (
    <Panel className="card nation" title={<><Pennant color={client.shade(id)} w={12} h={17} /> <b>{info.name}</b><small className={tone}>{rel}</small></>} onClose={close}>
      {!info.minor && <div className="ruler"><Portrait face={client.face(id)} size={76} /><span><small>{L('Aholi', 'People')}</small><b>{short(n.pop)}</b><small>{L('Yer', 'Land')}</small><b>{((n.cells / client.world!.land) * 100).toFixed(1)}%</b></span><Flag id={id} color={info.color} crest={client.crest(id)} h={72} /></div>}
      <RulerLine client={client} id={id} />
      <p className="forces"><Icon n="soldier" size={17} />{L("Qo'shini", 'Their army')} <b>{short(n.ready + n.away)}</b><i />{L('sizniki', 'yours')} <b>{short(me.ready + me.away)}</b></p>
      {look?.trust && <p className={`note memory ${look.trust.v > 0 ? 'good' : 'bad'}`}><Icon n="book" size={14} /> {T.DEED_TEXT[look.trust.why]}.</p>}
      {union && union.crew.includes(id) && <p className="note">{L(`${union.on === client.player ? 'Sizga' : `${client.nations[union.on].name} davlatiga`} qarshi ittifoqda${union.open ? '' : `, ${clock(union.left)} dan keyin birga urush ochadi`}.`, `In the league against ${union.on === client.player ? 'you' : client.nations[union.on].name}${union.open ? '' : `, which goes to war in ${clock(union.left)}`}.`)}</p>}
      {union && union.on === id && <p className="note">{L('Unga qarshi ittifoq', 'The league against it')}: {union.crew.map((q) => client.nations[q].name).join(', ')}.</p>}
      {client.camp(id) * client.world!.land > n.cells && <p className="note">{L('Tobelari bilan birga yeri', 'Land with vassals:')} <b>{(client.camp(id) * 100).toFixed(1)}%</b>. {L('60% ga yetgan davlat yutadi.', 'Whoever reaches 60% wins.')}</p>}
      {f.sites.filter((q) => q.owner === id).sort((a, b) => Number(b.cell === cell) - Number(a.cell === cell)).slice(0, 2).map((q) => <SiteLine key={q.cell} q={q} />)}
      {bound ? <>
        {vassal && <p className="note">{L(`Oltinining ${VASSAL.tribute * 100}% ini to'laydi, urushda yoningizda.`, `Pays you ${VASSAL.tribute * 100}% of its gold and stands by you in war.`)}</p>}
        {!vassal && <button className="act danger" disabled={f.bound > 0} onClick={act(() => client.cmd({ t: 'break', to: id }))}><Icon n="sword" size={18} /><b>{L("Mustaqillik e'lon qilish", 'Declare independence')}</b><small>{f.bound > 0 ? clock(f.bound + 0.99) : L('Urush', 'War')}</small></button>}
      </> : <>
        <button className="act danger" disabled={!!noWar} onClick={act(() => client.cmd({ t: 'attack', cell, share, from }))} title={noWar ? '' : odds > 1.6 ? L('Ustunlik bizda', 'We have the upper hand') : odds > 0.9 ? L('Kuchlar teng', 'Evenly matched') : L('Xavfli: dushman kuchliroq', 'Risky: the enemy is stronger')}>
          <Icon n="sword" size={18} /><b>{war || info.minor ? L('Hujum', 'Attack') : L("Urush e'lon qilish", 'Declare war')}</b><small>{noWar || <><Icon n="soldier" size={11} /> {short(me.ready * share)}</>}</small>
        </button>
        <button className="act" disabled={!look || !!noFleet} onClick={act(() => client.cmd({ t: 'fleet', cell, share }))}>
          <Icon n="ship" size={18} /><b>{L('Kema yuborish', 'Send ships')}</b><small>{noFleet || <><Icon n="soldier" size={11} /> {short(ship)}</>}</small>
        </button>
        {tight && <p className="note">{f.lift <= SHIP.raft ? L(`Portsiz qayiqqa ${SHIP.raft} askar sig'adi. Dengiz bo'yidagi shahringizga port quring.`, `Without a port a raft carries only ${SHIP.raft} soldiers. Build a port in one of your coastal cities.`) : L(`Kemalaringizga ${short(f.lift)} askar sig'adi. Ko'proq port yoki oltin kerak.`, `Your ships can carry ${short(f.lift)} soldiers. You need more ports or gold.`)}</p>}
        {war ? askRow('peace', 'peace', L('Sulh taklif qilish', 'Offer peace')) : askRow('pact', 'pact', L('Hujum qilmaslik', 'Non-aggression pact'), '3:00')}
        {look?.vow && <>
          <button className={`act danger ${more === 'break' ? 'on' : ''}`} onClick={() => setMore(more === 'break' ? '' : 'break')} aria-expanded={more === 'break'}><Icon n="pact" size={18} /><b>{L('Shartnomani buzish', 'Break the pact')}</b><i className="caret" /></button>
          {more === 'break' && <div className="deep" ref={reveal}><ul>{T.BREAK_TERMS.map((t) => <li key={t}>{t}</li>)}</ul><button className="violet" onClick={act(() => client.cmd({ t: 'renounce', to: id }))}>{L('Buzish', 'Break it')}</button></div>}
        </>}
        {deepRow('demand', L("Bo'ysunishni talab qilish", 'Demand submission'), L('Talab yuborish', 'Send the demand'))}
        {!info.minor && deepRow('submit', L("Bo'ysunishni taklif qilish", 'Offer to submit'), L("Bo'ysunish", 'Submit'))}
        {n.lord > 0 && !war && <p className="note">{L(`Hujum qilsangiz, hukmdori ${client.nations[n.lord].name} ham urushga kiradi.`, `If you attack, its overlord ${client.nations[n.lord].name} will join the war too.`)}</p>}
      </>}
    </Panel>
  );
}

/** Egasiz yer ustida o'ng tugma: hujum yoki kema */
export function LandCard({ client, cell, share, close }: { client: Client; cell: number; share: number; close: () => void }) {
  const me = client.live[client.player], troops = me ? me.ready * share : 0, site = client.frame?.sites.find((q) => q.cell === cell);
  const send = (t: 'attack' | 'fleet') => () => { client.cmd({ t, cell, share }); close(); };
  const count = (n: number) => <small>{n < 10 ? L('Askar yetarli emas', 'Not enough soldiers') : <><Icon n="soldier" size={11} /> {short(n)}</>}</small>;
  return (
    <Panel className="card nation" title={<b>{L('Egasiz yer', 'Unclaimed land')}</b>} onClose={close}>
      {site && <SiteLine q={site} />}
      <button className="act" disabled={troops < 10} onClick={send('attack')}><Icon n="sword" size={18} /><b>{L('Egallash', 'Take it')}</b>{count(troops)}</button>
      <button className="act" disabled={troops < 10} onClick={send('fleet')}><Icon n="ship" size={18} /><b>{L('Kema yuborish', 'Send ships')}</b>{count(Math.min(troops, client.frame?.lift ?? troops))}</button>
    </Panel>
  );
}

/** O'z yerimiz: qo'riqchi qo'yish, kuchaytirish yoki qaytarish */
export function PostCard({ client, cell, id, share, close }: { client: Client; cell: number; id: number; share: number; close: () => void }) {
  const p = client.frame?.posts.find((q) => q.id === id), me = client.live[client.player], troops = me ? me.ready * share : 0, site = client.frame?.sites.find((q) => q.cell === cell);
  const act = (f: () => void) => () => { f(); close(); };
  return (
    <Panel className="card nation" title={<><Icon n="guard" size={15} /> <b>{p ? L("Qo'riqchi", 'Guard') : L('Sizning yeringiz', 'Your land')}</b>{p && <small>{short(p.troops)} {L('askar', 'soldiers')}</small>}</>} onClose={close}>
      {site && <SiteLine q={site} />}
      <button className="act" disabled={troops < 10} onClick={act(() => client.cmd({ t: 'post', cell: p?.cell ?? cell, share }))}><Icon n="guard" size={18} /><b>{p ? L('Kuchaytirish', 'Reinforce') : L("Qo'riqchi qo'yish", 'Place a guard')}</b><small>{troops < 10 ? L('Askar yetarli emas', 'Not enough soldiers') : <><Icon n="soldier" size={11} /> {short(troops)}</>}</small></button>
      {p && <button className="act" onClick={act(() => client.cmd({ t: 'unpost', id }))}><Icon n="back" size={18} /><b>{L('Askarni qaytarish', 'Recall the soldiers')}</b><small><Icon n="soldier" size={11} /> {short(p.troops)}</small></button>}
      <p className="note">{L("Atrofidagi 15 katakni qo'riqlaydi. Dushman bu yerda ancha sekin siljiydi va ko'p askar yo'qotadi.", 'Protects 15 tiles around it. Here the enemy moves much slower and loses more soldiers.')}</p>
    </Panel>
  );
}

/** Kichik xarita: yerimiz qayerdaligi va ekran qaysi joyni ko'rsatayotgani */
export function MiniMap({ client, view }: { client: Client; view: () => MapView | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 190, H = Math.round((W * client.world!.h) / client.world!.w);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!, img = g.createImageData(W, H), back = document.createElement('canvas');
    back.width = W; back.height = H;
    const bg = back.getContext('2d')!;
    const land = () => {
      const { w, terrain } = client.world!, k = w / W, tone = client.nations.map((n) => client.shade(n.id));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = Math.floor((y + 0.5) * k) * w + Math.floor((x + 0.5) * k), o = client.owner[c], i = (y * W + x) * 4, v = !terrain[c] ? 0x7f8fb8 : o ? tone[o] : 0xe9cf9f;
        img.data[i] = v >> 16; img.data[i + 1] = (v >> 8) & 255; img.data[i + 2] = v & 255; img.data[i + 3] = 255;
      }
      bg.putImageData(img, 0, 0);
    };
    let n = 0;
    const draw = () => {
      if (!client.world || !client.frame) return;
      if (n++ % 8 === 0) land();
      g.drawImage(back, 0, 0);
      const k = W / client.world.w, r = view()?.window();
      if (r) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(r[0] * k, r[1] * k, r[2] * k, r[3] * k); }
      for (const q of client.frame.sites) {
        const x = (q.cell % client.world.w) * k, y = Math.floor(q.cell / client.world.w) * k;
        const r = q.owner === client.player ? 3.5 : 2.5;
        g.fillStyle = '#1d2350'; g.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2); g.fillStyle = q.owner === client.player ? '#ffe34d' : '#e8952a'; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      if (n % 8 < 4) for (const p of client.frame.plots) { g.fillStyle = '#ff5a3c'; g.beginPath(); g.arc((p.cell % client.world.w) * k, Math.floor(p.cell / client.world.w) * k, 4, 0, 7); g.fill(); }
    };
    draw();
    const t = setInterval(draw, 120);
    return () => clearInterval(t);
  }, [client, view, H]);
  const move = (e: React.PointerEvent) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const b = e.currentTarget.getBoundingClientRect(), w = client.world!;
    view()?.jump(((e.clientX - b.left) / b.width) * w.w, ((e.clientY - b.top) / b.height) * w.h);
  };
  return <Panel className="mini"><canvas ref={ref} width={W} height={H} onPointerDown={move} onPointerMove={move} aria-label={L('Kichik xarita', 'Minimap')} /></Panel>;
}

export function CityCard({ client, city, close, onTrade }: { client: Client; city: City; close: () => void; onTrade: (on: boolean) => void }) {
  const [tab, setTab] = useState<'build' | 'trade'>('build');
  const [open, setOpen] = useState(true);
  const [details, setDetails] = useState(false);
  useEffect(() => { onTrade(tab === 'trade'); return () => onTrade(false); }, [tab, onTrade]);
  useEffect(() => { client.look(0, -1, city.cell); return () => client.look(0, -1, -1); }, [client, city.cell]);
  const f = client.frame, me = client.live[client.player];
  const c = client.cities.find((q) => q.cell === city.cell) ?? city;
  if (!f || !me || c.owner !== client.player) return null;
  const v = f.city?.cell === c.cell ? f.city : null;
  const title = <><Pennant color={client.shade(client.player)} w={12} h={17} /> {c.name}{c.capital && <small className="cap"><Icon n="crown" size={10} /> {L('Poytaxt', 'Capital')}</small>}</>;
  if (c.ruin) return (
    <Panel className="card town" title={title} onClose={close}>
      <p className="note">{L("Shahar urushda vayron bo'lgan. Tiklansa, yangi qishloqdan boshlanadi.", 'This city was destroyed in war. If you rebuild it, it starts over as a village.')}</p>
      <button className="gold" disabled={me.gold < Math.round(CITY.rebuild * f.cheap)} onClick={() => { client.cmd({ t: 'rebuild', cell: c.cell }); close(); }}>{L('Tiklash', 'Rebuild')}: {Math.round(CITY.rebuild * f.cheap)} {L('oltin', 'gold')}</button>
    </Panel>
  );
  return (
    <Panel className="card town" title={title} onClose={close} open={open} onFold={() => setOpen(!open)}>
      <div className="stats">
        <span><b><Icon n="people" size={11} /> {short(c.pop)}</b><small>{L('Aholi', 'People')}</small></span>
        <span><b><Icon n="gold" size={11} /> +{(v?.perSec ?? 0).toFixed(1)}/s</b><small>{L('Oltin', 'Gold')}</small></span>
        <span><b><Icon n="camel" size={11} /> {v ? v.land + v.sea : 0} <i>/ {v ? v.landMax + v.seaMax : 1}</i></b><small>{L('Karvon', 'Caravans')}</small></span>
      </div>
      {f.time - c.hit < 6 && <p className="note bad">{L('Shahar qamalda! Chidami', 'Under siege! Holding out')}: {short(Math.max(0, c.hold))}{L(' askar.', '.')}</p>}
      {v && f.time - c.hit >= 10 && <p className={`note flow ${v.links ? 'good' : ''}`}>{v.links ? L(`${v.links} ta savdo yo'li: shahar ${v.boost.toFixed(1)} baravar tez o'syapti`, `${many(v.links, 'trade route')}: the city grows ${v.boost.toFixed(1)}× faster`)
        : v.road && v.near ? L(`Yo'l ochiq, karvon ${v.wait >= 1 ? `${Math.ceil(v.wait)} soniyadan keyin` : 'tez orada'} chiqadi`, `The road is open, a caravan leaves ${v.wait >= 1 ? `in ${Math.ceil(v.wait)}s` : 'soon'}`)
          : L("Yo'l yo'q: yaqinda savdo qiladigan shahar yo'q. Yaqinroqqa yana shahar quring.", 'No road: there is no city nearby to trade with. Build another one closer.')}</p>}
      <div className="tabs"><button className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>{L('Binolar', 'Buildings')}</button><button className={tab === 'trade' ? 'on' : ''} onClick={() => setTab('trade')}>{L('Savdo', 'Trade')}</button></div>
      {tab === 'build' ? BUILDINGS.map((b) => {
        const at = c.b[b], busy = at !== undefined && at > f.time, done = at !== undefined && !busy, why = at === undefined ? blocked(c, b) : null;
        return (
          <div key={b} className={`work ${why ? 'off' : ''}`}>
            <Icon n={b} size={46} />
            <span><b>{T.BUILD_TEXT[b][0]}</b><small>{why === 'small' ? L(`${short(BUILD[b].pop)} aholi kerak`, `Needs ${short(BUILD[b].pop)} people`) : T.BUILD_TEXT[b][1]}{b === 'port' && v && !why && !done ? `. ${v.ports ? L(`${v.ports} ta portga yo'l bor`, `${many(v.ports, 'port')} in reach`) : L("Hali boshqa port yo'q", 'No other ports yet')}` : ''}</small></span>
            {done ? <em className="pill good">{L('Tayyor', 'Done')}</em> : busy ? <em className="pill good">{clock(at - f.time)}</em> : why ? <em className="pill line">{T.BLOCK_TEXT[why]}</em>
              : <button className="gold" disabled={me.gold < Math.round(BUILD[b].price * f.cheap)} onClick={() => client.cmd({ t: 'build', cell: c.cell, what: b })}><Icon n="gold" size={11} /> {full(Math.round(BUILD[b].price * f.cheap))}</button>}
            {busy && <i className="load"><i style={{ width: `${(1 - (at - f.time) / BUILD[b].time) * 100}%` }} /></i>}
          </div>
        );
      }) : <TradeTab client={client} v={v} details={details} setDetails={setDetails} />}
    </Panel>
  );
}

function TradeTab({ client, v, details, setDetails }: { client: Client; v: CityView | null; details: boolean; setDetails: (b: boolean) => void }) {
  if (!v) return null;
  const used = v.land + v.sea, towns = new Set(v.routes.map((q) => q.name)).size, back = v.routes.filter((q) => q.back).length;
  return <>
    <div className="tiles">
      <span className="g"><b><Icon n="gold" size={12} /> +{Math.round(v.perSec * 60)}</b><small>{L('oltin/daq', 'gold/min')}</small></span>
      <span><b><Icon n="camel" size={12} /> {used} / {Math.max(0, v.landMax + v.seaMax - used)}</b><small>{L("band / bo'sh", 'busy / free')}</small></span>
      <span className="n"><b><Icon n="keep" size={12} /> {towns}</b><small>{L('shahar', towns === 1 ? 'city' : 'cities')}</small></span>
    </div>
    <button className="more" onClick={() => setDetails(!details)} aria-expanded={details}>{details ? L('Qisqacha', 'Less') : L('Batafsil', 'Details')} <i className={details ? 'up' : 'dn'} /></button>
    {details && <dl className="facts">
      <div><dt>{L('Quruqlikdagi karvonlar', 'Caravans on land')}</dt><dd>{v.land} / {v.landMax}</dd></div>
      <div><dt>{L('Savdo kemalari', 'Trading ships')}</dt><dd>{v.sea} / {v.seaMax}</dd></div>
      <div><dt>{L('Ketmoqda / qaytmoqda', 'Outbound / returning')}</dt><dd>{used - back} / {back}</dd></div>
      <div><dt>{L("Savdo mumkin bo'lgan portlar", 'Ports to trade with')}</dt><dd>{v.ports}</dd></div>
    </dl>}
    {v.routes.length ? v.routes.map((q, i) => (
      <div key={i} className="work route">
        <Shield id={q.owner} color={client.shade(q.owner)} size={26} crest={client.crest(q.owner)} />
        <span><b>{place(q.name)}</b><small>{client.nations[q.owner]?.name}</small></span>
        <em><i title={L("Yo'l uzunligi", 'Length of the road')}>{q.len}</i><b className="gain"><Icon n="gold" size={11} /> {q.gold}</b><Icon n={q.sea ? 'ship' : 'camel'} size={12} /></em>
      </div>
    )) : <p className="note">{L("Hozir yo'lda karvon yo'q. Biroz kuting. Baribir chiqmasa, yaqin atrofda urushda bo'lmagan shahar kerak.", 'No caravans on the road right now. Wait a little. If none set out, you need a nearby city that you are not at war with.')}</p>}
  </>;
}

/** Avval boshlash uchun yetadigan oltita band, qolgani so'ralganda ochiladi */
export function Help() {
  const [all, setAll] = useState(false), list = ON ? [...T.HELP, T.PRIVACY] : T.HELP;
  return <>
    <dl className="help">{list.slice(0, all ? undefined : 6).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    {!all && <button className="link" onClick={() => setAll(true)}>{L(`Yana ${list.length - 6} ta mavzu`, `${list.length - 6} more topics`)}</button>}
  </>;
}

export function Toasts({ list }: { list: { id: number; text: string; bad?: boolean }[] }) {
  return <div className="toasts" role="status">{list.map((t) => <div key={t.id} className={t.bad ? 'bad' : ''}>{t.text}</div>)}</div>;
}

export function useEscape(f: () => void): void {
  const r = useRef(f);
  r.current = f;
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') r.current(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
}
