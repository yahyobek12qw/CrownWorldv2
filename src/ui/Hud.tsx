import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BUILD, BUILDINGS, CITY, POP, TIERS, VASSAL } from '../config';
import { realmsTotal, type City, type Offer, type OfferKind } from '../sim/sim';
import { blocked, type CityView } from '../sim/trade';

import { TONE, type Client } from '../worker/client';
import type { MapView } from '../render/view';
import { Flag, Portrait } from './art';
import { Fold, Icon, Panel, Pennant, Shield } from './bits';
import { full, short } from './scale';
import type { Site } from '../sim/sites';
import { ASK_BLOCK, BLOCK_TEXT, BUILD_TEXT, clock, HELP, NOTE, OFFER_TERMS, OFFER_TEXT, SITE_TEXT, TIER } from './uz';

/** Davlat bilan munosabat: yozuvi va ohangi */
export function relation(client: Client, id: number): [string, string] {
  const f = client.frame!, me = client.player, l = client.live[id]?.lord, mine = client.live[me]?.lord;
  if (id === me) return ['Sizning davlatingiz', 'good'];
  if (f.wars.some((w) => w.foe === id)) return ['Urushda', 'bad'];
  const plan = f.plots.find((p) => p.from === id);
  if (plan) return ['Hujumga tayyorlanmoqda', 'bad'];
  if (l === me) return ["Sizga bo'ysungan", 'good'];
  if (mine === id) return ['Hukmdoringiz', ''];
  const p = f.pacts.find((q) => q.with === id);
  if (p) return [`Tinchlik ${clock(p.left)}`, 'good'];
  if (l) return [`${client.nations[l].name} davlatiga bo'ysungan`, ''];
  if (f.look?.id === id && f.look.grudge) return ['Dushmanona', 'bad'];
  return [client.nations[id].minor ? 'Mayda beklik' : 'Betaraf', ''];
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
      <span><small>Aholi</small><b>{short(n.pop)}</b></span>
      {!info.minor && <span><small>O'rin</small><b>{rank}-chi</b></span>}
      <span><small>Yer</small><b>{((n.cells / client.world!.land) * 100).toFixed(1)}%</b></span>
    </Panel>
  );
}

export const tierOf = (share: number): number => TIERS.reduce((t, s, i) => (share >= s ? i : t), 0);

export function Board({ client, focus }: { client: Client; focus: (n: number) => void }) {
  const [open, setOpen] = useState(() => window.innerWidth > 700);
  const { live, nations, player, world } = client;
  const me = live[player];
  if (!me || !world) return null;
  const rank = live.filter((n) => n.alive && !nations[n.id].minor).sort((a, b) => b.cells - a.cells);
  const mine = rank.findIndex((n) => n.id === player);
  const row = (n: (typeof rank)[0], i: number) => (
    <button key={n.id} className={n.id === player ? 'self' : ''} onClick={() => focus(n.id)}>
      <em>{i + 1}</em><Pennant color={client.shade(n.id)} />
      <b>{nations[n.id].name}{!i && <Icon n="crown" size={10} />}{client.frame?.pacts.some((p) => p.with === n.id) && <Icon n="pact" size={9} />}</b><span>{share(n.cells)}</span><span>{short(n.pop)}</span>
    </button>
  );
  const share = (n: number) => ((n / world.land) * 100).toFixed(1) + '%';
  return (
    <Panel className="board">
      <div className="me">
        <Pennant color={client.shade(player)} w={21} h={50} rod crest={client.crest(player)} />
        <span><b>{nations[player].name}</b><small>{TIER[tierOf(me.cells / world.land)]}</small></span>
        <span className="rank"><small>O'rin</small><b>{mine < 0 ? '–' : `${mine + 1}-chi`}</b></span>
        <Fold open={open} onClick={() => setOpen(!open)} />
      </div>
      {open && <>
        <div className="ranks">
          <div className="th"><span>Davlatlar</span><span>Yer</span><span>Aholi</span></div>
          <div className="rows">{rank.map(row)}</div>
          {mine > 2 && <div className="rows own">{row(rank[mine], mine)}</div>}
        </div>
        <footer>{client.colorful ? `${realmsTotal(client.opt!)} davlatdan ${rank.length} tasi turibdi` : <span className="legend">{([['me', 'siz'], ['foe', 'dushman'], ['ally', "ittifoqchi"], ['none', 'betaraf']] as const).map(([k, t]) => <span key={k}><i style={{ background: hex(k === 'me' ? client.shade(player) : TONE[k]) }} />{t}</span>)}</span>}</footer>
      </>}
    </Panel>
  );
}

/** Noyob joylarimiz va foydasi. Pastida keyingi maqsad: bizga eng yaqin turgan begona joy */
export function Places({ client, go }: { client: Client; go: (cell: number) => void }) {
  const [open, setOpen] = useState(() => window.innerWidth > 700);
  const f = client.frame, me = client.player, w = client.world?.w ?? 1;
  if (!f?.sites.length || !client.live[me]?.alive) return null;
  const mine = f.sites.filter((q) => q.owner === me), l = client.labels.find((q) => q.n === me);
  const far = (q: Site) => (l ? Math.hypot((q.cell % w) - l.x, Math.floor(q.cell / w) - l.y) : 0);
  const next = f.sites.filter((q) => q.owner !== me).sort((a, b) => far(a) - far(b))[0];
  const row = (q: Site, goal: boolean) => (
    <button key={q.cell} className={goal ? 'goal' : ''} onClick={() => go(q.cell)} title={SITE_TEXT[q.kind][2]}>
      <Icon n={q.kind} size={16} /><b>{SITE_TEXT[q.kind][0]}</b><span>{SITE_TEXT[q.kind][1]}</span>
    </button>
  );
  return (
    <Panel title={<><Icon n="wonder" size={14} /> Noyob joylar <small>{mine.length} / {f.sites.length}</small></>} className="places" open={open} onFold={() => setOpen(!open)}>
      {mine.length > 0 && <div className="own">{mine.map((q) => row(q, false))}</div>}
      {next && <><small className="next">Eng yaqini{next.owner ? `, egasi ${client.nations[next.owner].name}` : ', hozir egasiz'}</small>{row(next, true)}</>}
    </Panel>
  );
}

/** Oynadagi bir qator: shu yerda qanday noyob joy bor */
function SiteLine({ q }: { q: Site }) {
  return <p className="site"><Icon n={q.kind} size={22} /><span><b>{SITE_TEXT[q.kind][0]}</b><small>{SITE_TEXT[q.kind][2]}</small></span></p>;
}

export function Wars({ client, focus }: { client: Client; focus: (n: number) => void }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(true);
  const f = client.frame;
  if (!f || !(f.wars.length + f.past.length)) return null;
  const hot = f.wars.filter((w) => w.mine + w.theirs > 0), quiet = f.wars.length - hot.length;
  const list = all ? f.wars : hot;
  return (
    <Panel title={<><Icon n="sword" size={14} /> Urushlar {f.wars.length > 0 && <small>{f.wars.length}</small>}</>} className="wars" open={open} onFold={() => setOpen(!open)}>
      <div className="list">
        {[...list.map((w) => ({ ...w, past: false })), ...f.past.map((w) => ({ mine: 0, theirs: 0, ...w, past: true }))].map((w) => {
          const foe = client.nations[w.foe], sum = w.mine + w.theirs;
          return (
            <button key={`${w.foe}${w.past}`} className={`war ${w.past ? 'past' : ''}`} onClick={() => focus(w.foe)} title={w.past ? 'Urush tugadi' : "Jang joyini ko'rsatish"}>
              <Shield id={client.player} color={client.shade(client.player)} crest={client.crest(client.player)} />
              <b>{w.past ? '' : short(w.mine)}</b>
              {w.past ? <em>Urush tugadi</em> : <span className="tug" style={{ background: sum ? hex(client.shade(w.foe)) : undefined }}>{sum > 0 && <i style={{ width: `${(w.mine / sum) * 100}%`, background: hex(client.shade(client.player)) }} />}</span>}
              <b>{w.past ? '' : short(w.theirs)}</b>
              <Shield id={w.foe} color={client.shade(w.foe)} crest={client.crest(w.foe)} />
              <small>−{short(w.lostMine)}</small><strong>{foe.name}</strong><small>−{short(w.lostTheirs)}</small>
            </button>
          );
        })}
        {quiet > 0 && <button className="quiet" onClick={() => setAll(!all)}>{all ? 'Sokinlarini yashirish' : `${hot.length ? 'Yana ' : ''}${quiet} ta sokin urush, hozir jang yo'q`}</button>}
      </div>
    </Panel>
  );
}
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

export function Clock({ client, onMenu, onPause, onHome }: { client: Client; onMenu: () => void; onPause: () => void; onHome: () => void }) {
  const f = client.frame, v = f?.speed ?? 1;
  return (
    <Panel className="clock">
      {f?.started && !client.demo && <button className="homeb" onClick={onHome} title="Yerimni ko'rsatish (H)"><Icon n="keep" size={12} /><span>Yerim</span></button>}
      <button onClick={onPause} title="Pauza (bo'sh joy tugmasi)" aria-label={v ? 'Pauza' : 'Davom etish'}><Icon n="time" size={12} /></button><b>{clock(f?.time ?? 0)}</b>
      <button className="spd" onClick={() => client.speed(v ? (v % 3) + 1 : 1)} title="Tezlik" aria-label={`Tezlik ${v}`}>{v ? `${v}x` : 'II'}</button>
      <button className="burger" onClick={onMenu} aria-label="Menyu"><i /><i /><i /></button>
    </Panel>
  );
}

/** Kim gapiryapti: hukmdor yuzi, burchagida davlat qalqoni. Mayda bekliklarda faqat qalqon */
function Envoy({ client, id }: { client: Client; id: number }) {
  const face = client.face(id), shield = <Shield id={id} color={client.shade(id)} size={face ? 22 : 30} crest={client.crest(id)} />;
  return face ? <span className="envoy"><Portrait face={face} size={46} />{shield}</span> : shield;
}

const KIND_ICON: Record<OfferKind, string> = { peace: 'peace', pact: 'pact', submit: 'crown', demand: 'crown' };
interface Reply { key: number; id: number; kind: OfferKind; text: string; good: boolean }

/** Kelgan takliflar va ularning natijasi: javob bir necha soniya shu yerda ko'rinib turadi */
export function Offers({ client }: { client: Client }) {
  const [open, setOpen] = useState(true);
  const [terms, setTerms] = useState(0);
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
      if (e.k === 'refused') add(e.a, e.kind, REFUSED[e.kind], false);
      else if ((e.k === 'peace' || e.k === 'pact') && (e.a === me || e.b === me)) add(e.a === me ? e.b : e.a, e.k, e.k === 'peace' ? 'Sulh tuzildi' : 'Shartnoma imzolandi');
      else if (e.k === 'vassal' && (e.lord === me || e.v === me)) add(e.lord === me ? e.v : e.lord, 'submit', e.lord === me ? "Sizga bo'ysundi" : "Siz bo'ysundingiz");
    });
    return () => { off(); timers.forEach(clearTimeout); };
  }, [client]);
  const f = client.frame, offers = f?.offers ?? [];
  if (!f || !(offers.length + replies.length)) return null;
  const head = (id: number, right?: ReactNode) => {
    const n = client.nations[id];
    return <div className="from"><Envoy client={client} id={n.id} /><span><b>{n.name}</b><small>Aholi {short(client.live[n.id].pop)}</small></span>{right}</div>;
  };
  const what = (o: Pick<Offer, 'id' | 'kind'>, more: boolean) => (
    <div className="what"><Icon n={KIND_ICON[o.kind]} size={24} /> <b>{OFFER_TEXT[o.kind][0]}</b>
      {more && <button className={`terms ${terms === o.id ? 'on' : ''}`} onClick={() => setTerms(terms === o.id ? 0 : o.id)} aria-expanded={terms === o.id}>Shartlar <i /></button>}</div>
  );
  const last = offers.length ? offers[offers.length - 1].kind : replies[replies.length - 1].kind;
  return (
    <Panel title={<>Diplomatiya {offers.length > 0 && <i className="count">{offers.length}</i>}</>} className={`offers ${last}`} open={open} onFold={() => setOpen(!open)}>
      {offers.map((o) => (
        <div key={o.id} className={`offer ${o.kind}`}>
          {head(o.from, <em><Icon n="time" size={10} /> {clock(o.left)}</em>)}
          {what(o, true)}
          <p>{OFFER_TEXT[o.kind][1]}</p>
          {terms === o.id && <ul>{OFFER_TERMS[o.kind].map((t) => <li key={t}>{t}</li>)}</ul>}
          <div className="pair">
            <button className="yes" onClick={() => client.cmd({ t: 'answer', id: o.id, yes: true })}>Qabul qilish</button>
            <button onClick={() => client.cmd({ t: 'answer', id: o.id, yes: false })}>Rad etish</button>
          </div>
        </div>
      ))}
      {replies.map((q) => <div key={`r${q.key}`} className={`offer ${q.kind}`}>{head(q.id)}{what({ id: -1, kind: q.kind }, false)}<strong className={q.good ? 'good' : 'bad'}>{q.text}</strong></div>)}
    </Panel>
  );
}
const REFUSED: Record<OfferKind, string> = { peace: 'Sulh rad etildi', pact: 'Shartnoma rad etildi', submit: "Bo'ysunish rad etildi", demand: "Bo'ysunishdan bosh tortdi" };

export function Bar({ client, share, setShare, building, setBuilding, posting, setPosting, go, ruins, onRuins }: {
  client: Client; share: number; setShare: (n: number) => void; building: boolean; setBuilding: (b: boolean) => void; posting: boolean; setPosting: (b: boolean) => void;
  go: (x: number, y: number) => void; ruins: number; onRuins: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const recent = useRef<{ t: number; pop: number }[]>([]);
  const f = client.frame, me = client.live[client.player];
  if (!f || !me) return null;
  // Oxirgi bir daqiqada ko'p odam yo'qotilgan bo'lsa, aholi chizig'i qizaradi
  const log = recent.current;
  if (log.length && log[log.length - 1].t > f.time) log.length = 0;
  if (!log.length || f.time - log[log.length - 1].t >= 1) log.push({ t: f.time, pop: me.pop });
  while (log.length && f.time - log[0].t > 60) log.shift();
  const hurt = me.pop < Math.max(...log.map((q) => q.pop)) * 0.94;
  const drag = (e: React.PointerEvent) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.buttons) return;
    const r = ref.current!.getBoundingClientRect();
    setShare(Math.max(0.05, Math.min(1, Math.round(((e.clientX - r.left) / r.width) * 20) / 20)));
  };
  const attacks = f.attacks.filter((a) => a.from === client.player && !a.home);
  const homeward = f.attacks.filter((a) => a.from === client.player && a.home && a.troops >= 1);
  const raids = f.attacks.filter((a) => a.to === client.player && !a.home && a.troops > 20);
  const boats = f.boats.filter((b) => b.from === client.player && !b.back);
  const plots = f.plots.filter((p) => p.to === client.player || client.live[p.to]?.lord === client.player);
  const guards = f.posts.reduce((n, p) => n + p.troops, 0), out = me.away - guards;
  const soon = f.pacts.filter((p) => p.left < 30), calm = f.pacts.length - soon.length;
  return (
    <div className="bottom">
      <div className="orders">
        {plots.map((p) => (
          <span key={`p${p.from}`} className="order plot"><button onClick={() => go(p.cell % client.world!.w, Math.floor(p.cell / client.world!.w))} title={p.site ? `Maqsadi: ${SITE_TEXT[p.site][0]}` : p.sea ? 'Dengizdan hujumga tayyorlanmoqda' : "Chegarada qo'shin to'playapti"}><Icon n="alarm" size={12} />{p.site && <Icon n={p.site} size={14} />} {client.nations[p.from].name} hujumga tayyor: <em>{clock(p.left)}</em></button>
            {client.owner[p.cell] === client.player && me.ready * share >= 10 && <button className="guard" onClick={() => client.cmd({ t: 'post', cell: p.cell, share })} title={`${short(me.ready * share)} askarni shu yerga qo'yish`}>Himoyalash</button>}</span>
        ))}
        {raids.map((a) => <span key={a.id} className="order raid" title="Sizga hujum qilmoqda"><button onClick={() => go(a.x, a.y)}><Icon n="keep" size={12} /> <b>{short(a.troops)}</b> <Pennant color={client.shade(a.from)} w={7} h={10} /> {client.nations[a.from].name}</button></span>)}
        {homeward.map((a) => <span key={a.id} className="order home" title="Askar uyga qaytmoqda"><Icon n="back" size={11} /> <b>{short(a.troops)}</b> {a.to > 0 && <Pennant color={client.shade(a.to)} w={7} h={10} />} {a.to ? client.nations[a.to].name : 'Qaytmoqda'}</span>)}
        {boats.map((b) => <span key={b.id} className="order"><button onClick={() => go(b.x, b.y)}><Icon n="ship" size={11} /> <b>{short(b.troops)}</b> kemada <em>{clock(b.left)}</em></button><button onClick={() => client.cmd({ t: 'retreat', id: b.id })} aria-label="Qaytarish">×</button></span>)}
        {attacks.map((a) => (
          <span key={a.id} className="order"><button onClick={() => go(a.x, a.y)}><Icon n="sword" size={11} /> <b>{short(a.troops)}</b> {a.to > 0 && <Pennant color={client.shade(a.to)} w={7} h={10} />} {a.to ? client.nations[a.to].name : "Bo'sh yer"}</button>
            <button onClick={() => client.cmd({ t: 'retreat', id: a.id })} aria-label="Askarni qaytarish" title="Askarni qaytarish">×</button></span>
        ))}
        {calm > 0 && <span className="order pact" title={f.pacts.map((p) => `${client.nations[p.with].name} ${clock(p.left)}`).join(', ')}><Icon n="pact" size={11} /> {calm} ta tinchlik shartnomasi</span>}
        {soon.map((p) => <span key={p.with} className="order pact"><Icon n="pact" size={11} /> Hujum qilmaslik <Pennant color={client.shade(p.with)} w={7} h={10} /> {client.nations[p.with].name} <em><Icon n="time" size={9} /> {clock(p.left)}</em></span>)}
        {me.lord > 0 && <span className="order pact"><Icon n="crown" size={11} /> O'lpon <Pennant color={client.shade(me.lord)} w={7} h={10} /> {client.nations[me.lord].name}</span>}
      </div>
      <Panel className="bar">
        <div className="money" title="Oltin"><Icon n="gold" size={15} /><b>{full(me.gold)}</b><small>+{me.income.toFixed(1)}/s</small></div>
        <div className="ready" title="Tayyor askar"><Icon n="soldier" size={15} /><b>{short(me.ready)}</b><small>tayyor</small><i><i style={{ width: `${Math.min(100, (me.ready / Math.max(1, me.pop * POP.armyShare)) * 100)}%` }} /></i></div>
        <Icon n="people" size={15} />
        <div className={`meter pop ${hurt ? 'falling' : ''}`} title="Aholi / sig'im">
          <i style={{ width: `${Math.min(100, (me.pop / me.cap) * 100)}%` }} />
          <span>{short(me.pop)} / {short(me.cap)}</span><em>{me.growth >= 0 ? '+' : '−'}{Math.abs(Math.round(me.growth))}/s</em>
        </div>
        <Icon n="sword" size={15} />
        <div className="meter force" ref={ref} onPointerDown={drag} onPointerMove={drag} role="slider" tabIndex={0} aria-label="Hujumga ketadigan ulush" aria-valuenow={Math.round(share * 100)} aria-valuemin={5} aria-valuemax={100}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') setShare(Math.min(1, share + 0.05)); if (e.key === 'ArrowLeft') setShare(Math.max(0.05, share - 0.05)); }}>
          <i style={{ width: `${share * 100}%` }} /><u style={{ left: `${share * 100}%` }} />
          <span>{Math.round(share * 100)}% ({full(me.ready * share)})</span><em>{out >= 1 ? `${short(out)} urushda` : ''}</em>
        </div>
        <button className={`ruins post ${posting ? 'on' : ''}`} onClick={() => setPosting(!posting)} disabled={me.ready * share < 10 && !posting} title="Qo'riqchi qo'yish: tanlangan ulush chegarada turib himoya qiladi (G)"><Icon n="guard" size={22} /><small>{guards >= 1 ? <b>{short(guards)}</b> : "Qo'riqchi"}</small></button>
        {ruins > 0 && <button className="ruins" onClick={onRuins} title="Xarobalarni ko'rsatish"><Icon n="ruin" size={22} /><small><b>{ruins}</b> xaroba</small></button>}
        <button className={`build ${building ? 'on' : ''} ${me.gold < f.cityPrice ? 'poor' : ''}`} onClick={() => setBuilding(!building)} disabled={me.gold < f.cityPrice && !building} title="Shahar qurish (B)">
          <Icon n="city" size={24} /><small><Icon n="gold" size={10} /> {full(f.cityPrice)}</small>
        </button>
      </Panel>
    </div>
  );
}

export function NationCard({ client, id, cell, share, close }: { client: Client; id: number; cell: number; share: number; close: () => void }) {
  const [more, setMore] = useState<OfferKind | ''>('');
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
    return { off: !look || !!why || wait > 0, why: why ? ASK_BLOCK[why] : wait > 0 ? `${Math.ceil(wait)} soniyadan keyin` : '' };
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
      {more === kind && !off && <div className="deep"><ul>{ASK_TERMS[kind]?.map((t) => <li key={t}>{t}</li>)}</ul><button className="violet" onClick={ask(kind)}>{send}</button></div>}
    </>;
  };
  const noWar = pact ? 'Shartnoma kuchda' : few ? 'Askar yetarli emas' : look && !look.border ? "Chegara yo'q" : '';
  const noFleet = look?.fleet ? FLEET_WHY[look.fleet] ?? NOTE[look.fleet] : few ? 'Askar yetarli emas' : '';
  return (
    <Panel className="card nation" title={<><Pennant color={client.shade(id)} w={12} h={17} /> <b>{info.name}</b><small className={tone}>{rel}</small></>} onClose={close}>
      {!info.minor && <div className="ruler"><Portrait face={client.face(id)} size={76} /><span><small>Aholi</small><b>{short(n.pop)}</b><small>Yer</small><b>{((n.cells / client.world!.land) * 100).toFixed(1)}%</b></span><Flag id={id} color={info.color} crest={client.crest(id)} h={72} /></div>}
      {f.sites.filter((q) => q.owner === id).sort((a, b) => Number(b.cell === cell) - Number(a.cell === cell)).slice(0, 2).map((q) => <SiteLine key={q.cell} q={q} />)}
      {bound ? <>
        {vassal && <p className="note">Oltinining {VASSAL.tribute * 100}% ini to'laydi, urushda yoningizda.</p>}
        {!vassal && <button className="act danger" onClick={act(() => client.cmd({ t: 'break', to: id }))}><Icon n="sword" size={18} /><b>Mustaqillik e'lon qilish</b><small>Urush</small></button>}
      </> : <>
        <button className="act danger" disabled={!!noWar} onClick={act(() => client.cmd({ t: 'attack', cell, share }))} title={noWar ? '' : odds > 1.6 ? 'Ustunlik bizda' : odds > 0.9 ? 'Kuchlar teng' : 'Xavfli: dushman kuchliroq'}>
          <Icon n="sword" size={18} /><b>{war || info.minor ? 'Hujum' : "Urush e'lon qilish"}</b><small>{noWar || <><Icon n="soldier" size={11} /> {short(me.ready * share)}</>}</small>
        </button>
        <button className="act" disabled={!look || !!noFleet} onClick={act(() => client.cmd({ t: 'fleet', cell, share }))}>
          <Icon n="ship" size={18} /><b>Kema yuborish</b><small>{noFleet || <><Icon n="soldier" size={11} /> {short(me.ready * share)}</>}</small>
        </button>
        {war ? askRow('peace', 'peace', 'Sulh taklif qilish') : askRow('pact', 'pact', 'Hujum qilmaslik', '3:00')}
        {deepRow('demand', "Bo'ysunishni talab qilish", 'Talab yuborish')}
        {!info.minor && deepRow('submit', "Bo'ysunishni taklif qilish", "Bo'ysunish")}
        {n.lord > 0 && !war && <p className="note">Hujum qilsangiz, hukmdori {client.nations[n.lord].name} ham urushga kiradi.</p>}
      </>}
    </Panel>
  );
}
const FLEET_WHY: Partial<Record<keyof typeof NOTE, string>> = { noWay: "Dengiz yo'li yo'q", noCoast: "Qirg'oqda emas", boats: 'Kema band', noTroops: 'Askar yetarli emas', pact: 'Shartnoma kuchda' };
const ASK_TERMS: Partial<Record<OfferKind, string[]>> = {
  demand: ["U oltinining 30% ini sizga beradi", 'Urushlaringizda yoningizda turadi', "Yeri o'zida qoladi, g'alabangizga hisoblanadi"],
  submit: ["Oltiningizning 30% ini berasiz", 'U sizni himoya qiladi', "Keyin mustaqillik e'lon qilish mumkin"],
};

/** Egasiz yer ustida o'ng tugma: hujum yoki kema */
export function LandCard({ client, cell, share, close }: { client: Client; cell: number; share: number; close: () => void }) {
  const me = client.live[client.player], troops = me ? me.ready * share : 0, site = client.frame?.sites.find((q) => q.cell === cell);
  const send = (t: 'attack' | 'fleet') => () => { client.cmd({ t, cell, share }); close(); };
  const count = <small>{troops < 10 ? 'Askar yetarli emas' : <><Icon n="soldier" size={11} /> {short(troops)}</>}</small>;
  return (
    <Panel className="card nation" title={<b>Egasiz yer</b>} onClose={close}>
      {site && <SiteLine q={site} />}
      <button className="act" disabled={troops < 10} onClick={send('attack')}><Icon n="sword" size={18} /><b>Egallash</b>{count}</button>
      <button className="act" disabled={troops < 10} onClick={send('fleet')}><Icon n="ship" size={18} /><b>Kema yuborish</b>{count}</button>
    </Panel>
  );
}

/** O'z yerimiz: qo'riqchi qo'yish, kuchaytirish yoki qaytarish */
export function PostCard({ client, cell, id, share, close }: { client: Client; cell: number; id: number; share: number; close: () => void }) {
  const p = client.frame?.posts.find((q) => q.id === id), me = client.live[client.player], troops = me ? me.ready * share : 0, site = client.frame?.sites.find((q) => q.cell === cell);
  const act = (f: () => void) => () => { f(); close(); };
  return (
    <Panel className="card nation" title={<><Icon n="guard" size={15} /> <b>{p ? "Qo'riqchi" : 'Sizning yeringiz'}</b>{p && <small>{short(p.troops)} askar</small>}</>} onClose={close}>
      {site && <SiteLine q={site} />}
      <button className="act" disabled={troops < 10} onClick={act(() => client.cmd({ t: 'post', cell: p?.cell ?? cell, share }))}><Icon n="guard" size={18} /><b>{p ? 'Kuchaytirish' : "Qo'riqchi qo'yish"}</b><small>{troops < 10 ? 'Askar yetarli emas' : <><Icon n="soldier" size={11} /> {short(troops)}</>}</small></button>
      {p && <button className="act" onClick={act(() => client.cmd({ t: 'unpost', id }))}><Icon n="back" size={18} /><b>Askarni qaytarish</b><small><Icon n="soldier" size={11} /> {short(p.troops)}</small></button>}
      <p className="note">Atrofidagi 15 katakni qo'riqlaydi. Dushman bu yerda ancha sekin siljiydi va ko'p askar yo'qotadi.</p>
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
        const c = Math.floor((y + 0.5) * k) * w + Math.floor((x + 0.5) * k), o = client.owner[c], i = (y * W + x) * 4, v = !terrain[c] ? 0x34506a : o ? tone[o] : 0xa9ac7d;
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
        g.fillStyle = '#1c1712'; g.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2); g.fillStyle = q.owner === client.player ? '#ffe34d' : '#e8952a'; g.fillRect(x - r, y - r, 2 * r, 2 * r);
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
  return <Panel className="mini"><canvas ref={ref} width={W} height={H} onPointerDown={move} onPointerMove={move} aria-label="Kichik xarita" /></Panel>;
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
  const title = <><Pennant color={client.shade(client.player)} w={12} h={17} /> {c.name}{c.capital && <small className="cap"><Icon n="crown" size={10} /> Poytaxt</small>}</>;
  if (c.ruin) return (
    <Panel className="card town" title={title} onClose={close}>
      <p className="note">Shahar urushda vayron bo'lgan. Tiklansa, yangi qishloqdan boshlanadi.</p>
      <button className="gold" disabled={me.gold < Math.round(CITY.rebuild * f.cheap)} onClick={() => { client.cmd({ t: 'rebuild', cell: c.cell }); close(); }}>Tiklash: {Math.round(CITY.rebuild * f.cheap)} oltin</button>
    </Panel>
  );
  return (
    <Panel className="card town" title={title} onClose={close} open={open} onFold={() => setOpen(!open)}>
      <div className="stats">
        <span><b><Icon n="people" size={11} /> {short(c.pop)}</b><small>Aholi</small></span>
        <span><b><Icon n="gold" size={11} /> +{(v?.perSec ?? 0).toFixed(1)}/s</b><small>Oltin</small></span>
        <span><b><Icon n="camel" size={11} /> {v ? v.land + v.sea : 0} <i>/ {v ? v.landMax + v.seaMax : 1}</i></b><small>Karvon</small></span>
      </div>
      {f.time - c.hit < 6 && <p className="note bad">Shahar qamalda! Chidami: {short(Math.max(0, c.hold))} askar.</p>}
      {v && f.time - c.hit >= 10 && <p className={`note flow ${v.links ? 'good' : ''}`}>{v.links ? `${v.links} ta savdo yo'li: shahar ${v.boost.toFixed(1)} baravar tez o'syapti`
        : v.road && v.near ? `Yo'l ochiq, karvon ${v.wait >= 1 ? `${Math.ceil(v.wait)} soniyadan keyin` : 'tez orada'} chiqadi` : "Yo'l yo'q: yaqinda savdo qiladigan shahar yo'q. Yaqinroqqa yana shahar quring."}</p>}
      <div className="tabs"><button className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>Binolar</button><button className={tab === 'trade' ? 'on' : ''} onClick={() => setTab('trade')}>Savdo</button></div>
      {tab === 'build' ? BUILDINGS.map((b) => {
        const at = c.b[b], busy = at !== undefined && at > f.time, done = at !== undefined && !busy, why = at === undefined ? blocked(c, b) : null;
        return (
          <div key={b} className={`work ${why ? 'off' : ''}`}>
            <Icon n={b} size={46} />
            <span><b>{BUILD_TEXT[b][0]}</b><small>{why === 'small' ? `${short(BUILD[b].pop)} aholi kerak` : BUILD_TEXT[b][1]}{b === 'port' && v && !why && !done ? `. ${v.ports ? `${v.ports} ta portga yo'l bor` : "Hali boshqa port yo'q"}` : ''}</small>
</span>
            {done ? <em className="pill good">Tayyor</em> : busy ? <em className="pill good">{clock(at - f.time)}</em> : why ? <em className="pill line">{BLOCK_TEXT[why]}</em>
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
      <span className="g"><b><Icon n="gold" size={12} /> +{Math.round(v.perSec * 60)}</b><small>oltin/daq</small></span>
      <span><b><Icon n="camel" size={12} /> {used} / {Math.max(0, v.landMax + v.seaMax - used)}</b><small>band / bo'sh</small></span>
      <span className="n"><b><Icon n="keep" size={12} /> {towns}</b><small>shahar</small></span>
    </div>
    <button className="more" onClick={() => setDetails(!details)} aria-expanded={details}>{details ? 'Qisqacha' : 'Batafsil'} <i className={details ? 'up' : 'dn'} /></button>
    {details && <dl className="facts">
      <div><dt>Quruqlikdagi karvonlar</dt><dd>{v.land} / {v.landMax}</dd></div>
      <div><dt>Savdo kemalari</dt><dd>{v.sea} / {v.seaMax}</dd></div>
      <div><dt>Ketmoqda / qaytmoqda</dt><dd>{used - back} / {back}</dd></div>
      <div><dt>Savdo mumkin bo'lgan portlar</dt><dd>{v.ports}</dd></div>
    </dl>}
    {v.routes.length ? v.routes.map((q, i) => (
      <div key={i} className="work route">
        <Shield id={q.owner} color={client.shade(q.owner)} size={26} crest={client.crest(q.owner)} />
        <span><b>{q.name}</b><small>{client.nations[q.owner]?.name}</small></span>
        <em><i title="Yo'l uzunligi">{q.len}</i><b className="gain"><Icon n="gold" size={11} /> {q.gold}</b><Icon n={q.sea ? 'ship' : 'camel'} size={12} /></em>
      </div>
    )) : <p className="note">Hozir yo'lda karvon yo'q. Biroz kuting. Baribir chiqmasa, yaqin atrofda urushda bo'lmagan shahar kerak.</p>}
  </>;
}

export function Help() {
  return <dl className="help">{HELP.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>;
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
