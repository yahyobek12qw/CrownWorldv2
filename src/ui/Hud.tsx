import { useEffect, useRef, useState } from 'react';
import { BUILD, BUILDINGS, CITY, POP, TIERS, VASSAL } from '../config';
import { realmsTotal, type City, type OfferKind } from '../sim/sim';
import { blocked } from '../sim/trade';

import type { Client } from '../worker/client';
import { Fold, Icon, Panel, Pennant, Shield } from './bits';
import { full, short } from './scale';
import { ASK_BLOCK, BLOCK_TEXT, BUILD_TEXT, clock, HELP, NOTE, OFFER_TEXT, TIER } from './uz';

/** Davlat bilan munosabat: yozuvi va ohangi */
export function relation(client: Client, id: number): [string, string] {
  const f = client.frame!, me = client.player, l = client.live[id]?.lord, mine = client.live[me]?.lord;
  if (id === me) return ['Sizning davlatingiz', 'good'];
  if (f.wars.some((w) => w.foe === id)) return ['Urushda', 'bad'];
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
      <Pennant color={info.color} w={12} h={27} />
      <span className="who"><b>{info.name}</b>{rel !== 'Betaraf' && rel !== 'Mayda beklik' && <small className={tone}>{rel}</small>}</span>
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
  const share = (n: number) => ((n / world.land) * 100).toFixed(1) + '%';
  return (
    <Panel className="board">
      <div className="me">
        <Pennant color={nations[player].color} w={21} h={50} rod />
        <span><b>{nations[player].name}</b><small>{TIER[tierOf(me.cells / world.land)]}</small></span>
        <span className="rank"><small>O'rin</small><b>{mine < 0 ? '–' : `${mine + 1}-chi`}</b></span>
        <Fold open={open} onClick={() => setOpen(!open)} />
      </div>
      {open && <>
        <div className="ranks">
          <div className="th"><span>Davlatlar</span><span>Yer</span><span>Aholi</span></div>
          <div className="rows">{rank.map((n, i) => (
            <button key={n.id} className={n.id === player ? 'self' : ''} onClick={() => focus(n.id)}>
              <em>{i + 1}</em><Pennant color={nations[n.id].color} />
              <b>{nations[n.id].name}{!i && <Icon n="crown" size={10} />}</b><span>{share(n.cells)}</span><span>{short(n.pop)}</span>
            </button>
          ))}</div>
        </div>
        <footer>{realmsTotal(client.opt!)} davlatdan {rank.length} tasi turibdi</footer>
      </>}
    </Panel>
  );
}

export function Wars({ client, focus }: { client: Client; focus: (n: number) => void }) {
  const [open, setOpen] = useState(true);
  const f = client.frame;
  if (!f || !(f.wars.length + f.past.length)) return null;
  const me = client.nations[client.player];
  return (
    <Panel title={<><Icon n="sword" size={14} /> Urushlar {f.wars.length > 0 && <small>{f.wars.length}</small>}</>} className="wars" open={open} onFold={() => setOpen(!open)}>
      <div className="list">
        {[...f.wars.map((w) => ({ ...w, past: false })), ...f.past.map((w) => ({ mine: 0, theirs: 0, ...w, past: true }))].map((w) => {
          const foe = client.nations[w.foe], sum = w.mine + w.theirs;
          return (
            <button key={`${w.foe}${w.past}`} className={`war ${w.past ? 'past' : ''}`} onClick={() => focus(w.foe)} title={w.past ? 'Urush tugadi' : "Jang joyini ko'rsatish"}>
              <Shield id={client.player} color={me.color} />
              <b>{w.past ? '' : short(w.mine)}</b>
              <span className="tug" style={{ background: sum ? hex(foe.color) : undefined }}>{sum > 0 && <i style={{ width: `${(w.mine / sum) * 100}%`, background: hex(me.color) }} />}</span>
              <b>{w.past ? '' : short(w.theirs)}</b>
              <Shield id={w.foe} color={foe.color} />
              <small>−{short(w.lostMine)}</small><strong>{foe.name}</strong><small>−{short(w.lostTheirs)}</small>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

export function Clock({ client, onMenu, onPause }: { client: Client; onMenu: () => void; onPause: () => void }) {
  const f = client.frame, v = f?.speed ?? 1;
  return (
    <Panel className="clock">
      <button onClick={onPause} title="Pauza (bo'sh joy tugmasi)" aria-label={v ? 'Pauza' : 'Davom etish'}><Icon n="time" size={12} /></button><b>{clock(f?.time ?? 0)}</b>
      <button className="spd" onClick={() => client.speed(v ? (v % 3) + 1 : 1)} title="Tezlik" aria-label={`Tezlik ${v}`}>{v ? `${v}x` : 'II'}</button>
      <button className="burger" onClick={onMenu} aria-label="Menyu"><i /><i /><i /></button>
    </Panel>
  );
}

export function Offers({ client }: { client: Client }) {
  const [open, setOpen] = useState(true);
  const f = client.frame;
  if (!f?.offers.length) return null;
  return (
    <Panel title={<>Diplomatiya <i className="count">{f.offers.length}</i></>} className="offers" open={open} onFold={() => setOpen(!open)}>
      {f.offers.map((o) => {
        const n = client.nations[o.from];
        return (
          <div key={o.id} className="offer">
            <div className="from"><Shield id={n.id} color={n.color} size={26} /><span><b>{n.name}</b><small>Aholi {short(client.live[n.id].pop)}</small></span><em><Icon n="time" size={10} /> {clock(o.left)}</em></div>
            <div className="what"><Icon n={o.kind === 'peace' ? 'peace' : o.kind === 'pact' ? 'pact' : 'crown'} size={24} /> <b>{OFFER_TEXT[o.kind][0]}</b></div>
            <p>{OFFER_TEXT[o.kind][1]}</p>
            <div className="pair">
              <button className="yes" onClick={() => client.cmd({ t: 'answer', id: o.id, yes: true })}>Qabul qilish</button>
              <button onClick={() => client.cmd({ t: 'answer', id: o.id, yes: false })}>Rad etish</button>
            </div>
          </div>
        );
      })}
    </Panel>
  );
}

export function Bar({ client, share, setShare, building, setBuilding, go, ruins, onRuins }: {
  client: Client; share: number; setShare: (n: number) => void; building: boolean; setBuilding: (b: boolean) => void;
  go: (x: number, y: number) => void; ruins: number; onRuins: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const f = client.frame, me = client.live[client.player];
  if (!f || !me) return null;
  const drag = (e: React.PointerEvent) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.buttons) return;
    const r = ref.current!.getBoundingClientRect();
    setShare(Math.max(0.05, Math.min(1, Math.round(((e.clientX - r.left) / r.width) * 20) / 20)));
  };
  const attacks = f.attacks.filter((a) => a.from === client.player && !a.home);
  const raids = f.attacks.filter((a) => a.to === client.player && !a.home && a.troops > 20);
  const boats = f.boats.filter((b) => b.from === client.player && !b.back);
  return (
    <div className="bottom">
      <div className="orders">
        {raids.map((a) => <span key={a.id} className="order raid"><button onClick={() => go(a.x, a.y)}><Icon n="alarm" size={11} /> <b>{short(a.troops)}</b> <Pennant color={client.nations[a.from].color} w={7} h={10} /> {client.nations[a.from].name} hujumi</button></span>)}
        {boats.map((b) => <span key={b.id} className="order"><button onClick={() => go(b.x, b.y)}><Icon n="ship" size={11} /> <b>{short(b.troops)}</b> kemada <em>{clock(b.left)}</em></button><button onClick={() => client.cmd({ t: 'retreat', id: b.id })} aria-label="Qaytarish">×</button></span>)}
        {attacks.map((a) => (
          <span key={a.id} className="order"><button onClick={() => go(a.x, a.y)}><Icon n="sword" size={11} /> <b>{short(a.troops)}</b> {a.to > 0 && <Pennant color={client.nations[a.to].color} w={7} h={10} />} {a.to ? client.nations[a.to].name : "Bo'sh yer"}</button>
            <button onClick={() => client.cmd({ t: 'retreat', id: a.id })} aria-label="Askarni qaytarish" title="Askarni qaytarish">×</button></span>
        ))}
        {f.pacts.map((p) => <span key={p.with} className="order pact"><Icon n="pact" size={11} /> Tinchlik <Pennant color={client.nations[p.with].color} w={7} h={10} /> {client.nations[p.with].name} <em><Icon n="time" size={9} /> {clock(p.left)}</em></span>)}
        {me.lord > 0 && <span className="order pact"><Icon n="crown" size={11} /> O'lpon <Pennant color={client.nations[me.lord].color} w={7} h={10} /> {client.nations[me.lord].name}</span>}
      </div>
      <Panel className="bar">
        <div className="money" title="Oltin"><Icon n="gold" size={15} /><b>{full(me.gold)}</b><small>+{me.income.toFixed(1)}/s</small></div>
        <div className="ready" title="Tayyor askar"><Icon n="soldier" size={15} /><b>{short(me.ready)}</b><small>tayyor</small><i><i style={{ width: `${Math.min(100, (me.ready / Math.max(1, me.pop * POP.armyShare)) * 100)}%` }} /></i></div>
        <Icon n="people" size={15} />
        <div className={`meter pop ${me.growth < 0 || me.pop > me.cap ? 'falling' : ''}`} title="Aholi / sig'im">
          <i style={{ width: `${Math.min(100, (me.pop / me.cap) * 100)}%` }} />
          <span>{short(me.pop)} / {short(me.cap)}</span><em>{me.growth >= 0 ? '+' : '−'}{Math.abs(Math.round(me.growth))}/s</em>
        </div>
        <Icon n="sword" size={15} />
        <div className="meter force" ref={ref} onPointerDown={drag} onPointerMove={drag} role="slider" tabIndex={0} aria-label="Hujumga ketadigan ulush" aria-valuenow={Math.round(share * 100)} aria-valuemin={5} aria-valuemax={100}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') setShare(Math.min(1, share + 0.05)); if (e.key === 'ArrowLeft') setShare(Math.max(0.05, share - 0.05)); }}>
          <i style={{ width: `${share * 100}%` }} /><u style={{ left: `${share * 100}%` }} />
          <span>{Math.round(share * 100)}% ({full(me.ready * share)})</span><em>{me.away >= 1 ? `${short(me.away)} urushda` : ''}</em>
        </div>
        {ruins > 0 && <button className="ruins" onClick={onRuins} title="Xarobalarni ko'rsatish"><Icon n="ruin" size={22} /><small><b>{ruins}</b> xaroba</small></button>}
        <button className={`build ${building ? 'on' : ''} ${me.gold < f.cityPrice ? 'poor' : ''}`} onClick={() => setBuilding(!building)} disabled={me.gold < f.cityPrice && !building} title="Shahar qurish (B)">
          <Icon n="city" size={24} /><small><Icon n="gold" size={10} /> {full(f.cityPrice)}</small>
        </button>
      </Panel>
    </div>
  );
}

export function NationCard({ client, id, cell, share, close }: { client: Client; id: number; cell: number; share: number; close: () => void }) {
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
  const askRow = (kind: OfferKind, icon: string, title: string, hint: string) => {
    const wait = look?.wait[kind] ?? 0, why = look?.block[kind];
    return (
      <button className="act" disabled={!look || !!why || wait > 0} onClick={act(() => client.cmd({ t: 'ask', to: id, kind }))}>
        <Icon n={icon} size={22} /><b>{title}</b><small>{why ? ASK_BLOCK[why] : wait > 0 ? `Yana ${Math.ceil(wait)} soniyadan keyin` : hint}</small>
      </button>
    );
  };
  const noWar = pact ? 'Shartnoma kuchda' : few ? 'Tayyor askar yetarli emas' : look && !look.border ? "Umumiy chegara yo'q" : '';
  const noFleet = look?.fleet ? NOTE[look.fleet] : few ? 'Tayyor askar yetarli emas' : '';
  return (
    <Panel className="card" title={<><Pennant color={info.color} w={12} h={17} /> {info.name}</>} onClose={close}>
      <div className="stats">
        <span><b><Icon n="people" size={11} /> {short(n.pop)}</b><small>Aholi</small></span>
        <span><b>{((n.cells / client.world!.land) * 100).toFixed(1)}%</b><small>Yer</small></span>
        <span><b><Icon n="soldier" size={11} /> {short(n.ready + n.away)}</b><small>Askar</small></span>
      </div>
      <p className="note"><b className={tone}>{rel}</b>{!!look?.vassals && `, ${look.vassals} ta bo'ysungan davlati bor`}</p>
      {bound ? <>
        {vassal && <p className="note">Oltinining {VASSAL.tribute * 100}% ini to'laydi, urushda yoningizda.</p>}
        {!vassal && <button className="act danger" onClick={act(() => client.cmd({ t: 'break', to: id }))}><Icon n="sword" size={22} /><b>Mustaqillik e'lon qilish</b><small>Bu urush degani</small></button>}
      </> : <>
        {n.lord > 0 && !war && <p className="note">Hujum qilsangiz, hukmdori {client.nations[n.lord].name} ham urushga kiradi.</p>}
        <button className="act danger" disabled={!!noWar} onClick={act(() => client.cmd({ t: 'attack', cell, share }))}>
          <Icon n="sword" size={22} /><b>{war || info.minor ? 'Hujum' : "Urush e'lon qilish"}</b><small>{noWar || `${short(me.ready * share)} askar, ${odds > 1.6 ? 'ustunlik bizda' : odds > 0.9 ? 'kuchlar teng' : 'xavfli'}`}</small>
        </button>
        <button className="act" disabled={!look || !!noFleet} onClick={act(() => client.cmd({ t: 'fleet', cell, share }))}>
          <Icon n="ship" size={22} /><b>Kema yuborish</b><small>{noFleet || `${short(me.ready * share)} askar dengizdan`}</small>
        </button>
        {war ? askRow('peace', 'peace', 'Sulh taklif qilish', "Har kim o'z yerida qoladi") : askRow('pact', 'pact', 'Hujum qilmaslik', '3 daqiqa')}
        {askRow('demand', 'crown', "Bo'ysunishni talab qilish", `${VASSAL.tribute * 100}% o'lpon, urushda birga`)}
        {!info.minor && askRow('submit', 'crown', "O'zimiz bo'ysunamiz", "O'lpon to'laymiz, u himoya qiladi")}
      </>}
    </Panel>
  );
}

export function CityCard({ client, city, close }: { client: Client; city: City; close: () => void }) {
  const [tab, setTab] = useState<'build' | 'trade'>('build');
  useEffect(() => { client.look(0, -1, city.cell); return () => client.look(0, -1, -1); }, [client, city.cell]);
  const f = client.frame, me = client.live[client.player];
  const c = client.cities.find((q) => q.cell === city.cell) ?? city;
  if (!f || !me || c.owner !== client.player) return null;
  const v = f.city?.cell === c.cell ? f.city : null;
  const title = <><Pennant color={client.nations[client.player].color} w={12} h={17} /> {c.name}{c.capital && <small>poytaxt</small>}</>;
  if (c.ruin) return (
    <Panel className="card town" title={title} onClose={close}>
      <p className="note">Shahar urushda vayron bo'lgan. Tiklansa, yangi qishloqdan boshlanadi.</p>
      <button className="gold" disabled={me.gold < CITY.rebuild} onClick={() => { client.cmd({ t: 'rebuild', cell: c.cell }); close(); }}>Tiklash: {CITY.rebuild} oltin</button>
    </Panel>
  );
  return (
    <Panel className="card town" title={title} onClose={close}>
      <div className="stats">
        <span><b><Icon n="people" size={11} /> {short(c.pop)}</b><small>Aholi</small></span>
        <span><b><Icon n="gold" size={11} /> +{(v?.perSec ?? 0).toFixed(1)}/s</b><small>Oltin</small></span>
        <span><b><Icon n="camel" size={11} /> {v ? v.land + v.sea : 0} <i>/ {v ? v.landMax + v.seaMax : 1}</i></b><small>Karvon</small></span>
      </div>
      {f.time - c.hit < 6 && <p className="note bad">Shahar qamalda! Chidami: {short(Math.max(0, c.hold))} askar.</p>}
      <div className="tabs"><button className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>Binolar</button><button className={tab === 'trade' ? 'on' : ''} onClick={() => setTab('trade')}>Savdo</button></div>
      {tab === 'build' ? BUILDINGS.map((b) => {
        const at = c.b[b], busy = at !== undefined && at > f.time, done = at !== undefined && !busy, why = at === undefined ? blocked(c, b) : null;
        return (
          <div key={b} className={`work ${why ? 'off' : ''}`}>
            <Icon n={b} size={46} />
            <span><b>{BUILD_TEXT[b][0]}</b><small>{why === 'small' ? `${short(BUILD[b].pop)} aholi kerak` : BUILD_TEXT[b][1]}{b === 'port' && v && !why && !done ? `. ${v.ports ? `${v.ports} ta portga yo'l bor` : "Hali boshqa port yo'q"}` : ''}</small>
</span>
            {done ? <em className="pill good">Tayyor</em> : busy ? <em className="pill good">{clock(at - f.time)}</em> : why ? <em className="pill line">{BLOCK_TEXT[why]}</em>
              : <button className="gold" disabled={me.gold < BUILD[b].price} onClick={() => client.cmd({ t: 'build', cell: c.cell, what: b })}><Icon n="gold" size={11} /> {full(BUILD[b].price)}</button>}
            {busy && <i className="load"><i style={{ width: `${(1 - (at - f.time) / BUILD[b].time) * 100}%` }} /></i>}
          </div>
        );
      }) : v?.routes.length ? v.routes.map((q, i) => (
        <div key={i} className="work">
          <Icon n={q.sea ? 'ship' : 'camel'} size={28} />
          <span><b>{q.name}</b><small>{client.nations[q.owner]?.name}, {q.back ? 'qaytmoqda' : "yo'lda"}</small></span>
          <em className="pill good">+{q.gold}</em>
        </div>
      )) : <p className="note">Hozir yo'lda karvon yo'q. Biroz kuting. Baribir chiqmasa, yaqin atrofda urushda bo'lmagan shahar kerak: yana shahar quring yoki qo'shni bilan yarashing.</p>}
    </Panel>
  );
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
