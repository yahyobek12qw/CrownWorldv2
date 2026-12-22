import { useEffect, useRef, useState } from 'react';
import { BUILD, BUILDINGS, CITY, TIERS, VASSAL } from '../config';
import type { City, OfferKind } from '../sim/sim';
import { blocked } from '../sim/trade';
import { short } from '../render/view';
import type { Client } from '../worker/client';
import { Emblem, Icon, Panel } from './bits';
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
      <Emblem id={id} color={info.color} size={30} />
      <span className="who"><b>{info.name}</b><small className={tone}>{rel}</small></span>
      <span><small>Aholi</small><b>{short(n.pop)}</b></span>
      {!info.minor && <span><small>O'rin</small><b>{rank}</b></span>}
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
  const top = rank.slice(0, 5);
  if (mine > 4) top.push(rank[mine]);
  const share = (n: number) => ((n / world.land) * 100).toFixed(1) + '%';
  return (
    <Panel className="board">
      <button className="me" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Emblem id={player} color={nations[player].color} size={36} />
        <span><b>{nations[player].name}</b><small>{TIER[tierOf(me.cells / world.land)]}</small></span>
        <span className="rank"><small>O'rin</small><b>{mine < 0 ? '–' : mine + 1}</b></span>
      </button>
      {open && <table>
        <thead><tr><th colSpan={3}>Davlatlar</th><th>Yer</th><th>Aholi</th></tr></thead>
        <tbody>{top.map((n) => (
          <tr key={n.id} className={n.id === player ? 'self' : ''} onClick={() => focus(n.id)}>
            <td>{rank.indexOf(n) + 1}</td><td><Emblem id={n.id} color={nations[n.id].color} size={16} /></td>
            <td className="nm">{nations[n.id].name}</td><td>{share(n.cells)}</td><td>{short(n.pop)}</td>
          </tr>
        ))}</tbody>
      </table>}
      {open && <footer>{rank.length} ta davlat, {live.filter((n) => n.alive && nations[n.id].minor).length} ta beklik qoldi</footer>}
    </Panel>
  );
}

export function Wars({ client, focus }: { client: Client; focus: (n: number) => void }) {
  const f = client.frame;
  if (!f || !(f.wars.length + f.past.length)) return null;
  const me = client.nations[client.player];
  return (
    <Panel title={<><Icon n="sword" size={14} /> Urushlar {f.wars.length || ''}</>} className="wars">
      {f.wars.map((w) => {
        const foe = client.nations[w.foe], sum = w.mine + w.theirs || 1;
        return (
          <button key={w.foe} className="war" onClick={() => focus(w.foe)} title="Jang joyini ko'rsatish">
            <Emblem id={client.player} color={me.color} size={24} />
            <span>
              <span className="nums"><b>{short(w.mine)}</b><i>{foe.name}</i><b>{short(w.theirs)}</b></span>
              <span className="tug"><i style={{ width: `${(w.mine / sum) * 100}%` }} /></span>
              <span className="nums lost"><small>−{short(w.lostMine)}</small><small className={w.land >= 0 ? 'good' : 'bad'}>{w.land >= 0 ? '+' : '−'}{Math.abs(w.land)} katak</small><small>−{short(w.lostTheirs)}</small></span>
            </span>
            <Emblem id={w.foe} color={foe.color} size={24} />
          </button>
        );
      })}
      {f.past.map((w) => (
        <div key={`p${w.foe}`} className="war past">
          <Emblem id={client.player} color={me.color} size={24} />
          <span>
            <span className="nums"><i>{client.nations[w.foe].name}: urush tugadi</i></span>
            <span className="nums lost"><small>−{short(w.lostMine)}</small><small className={w.land >= 0 ? 'good' : 'bad'}>{w.land >= 0 ? '+' : '−'}{Math.abs(w.land)} katak</small><small>−{short(w.lostTheirs)}</small></span>
          </span>
          <Emblem id={w.foe} color={client.nations[w.foe].color} size={24} />
        </div>
      ))}
    </Panel>
  );
}

export function Clock({ client, onMenu }: { client: Client; onMenu: () => void }) {
  const f = client.frame;
  return (
    <Panel className="clock">
      <Icon n="time" size={16} /><b>{clock(f?.time ?? 0)}</b>
      {[0, 1, 2, 3].map((v) => (
        <button key={v} className={f?.speed === v ? 'on' : ''} onClick={() => client.speed(v)} aria-label={v ? `Tezlik ${v}` : 'Pauza'}>{v ? `${v}×` : 'II'}</button>
      ))}
      <button onClick={onMenu} aria-label="Menyu">☰</button>
    </Panel>
  );
}

export function Offers({ client }: { client: Client }) {
  const f = client.frame;
  if (!f?.offers.length) return null;
  return (
    <Panel title={<>Takliflar {f.offers.length}</>} className="offers">
      {f.offers.map((o) => {
        const n = client.nations[o.from];
        return (
          <div key={o.id} className="offer">
            <div className="row"><Emblem id={n.id} color={n.color} size={24} /><b>{n.name}</b><small>{clock(o.left)}</small></div>
            <p><Icon n={o.kind === 'peace' ? 'peace' : o.kind === 'pact' ? 'pact' : 'crown'} size={16} /> <b>{OFFER_TEXT[o.kind][0]}.</b> {OFFER_TEXT[o.kind][1]}</p>
            <div className="row">
              <button className="yes" onClick={() => client.cmd({ t: 'answer', id: o.id, yes: true })}>Roziman</button>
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
        {raids.map((a) => <span key={a.id} className="order raid"><button className="to" onClick={() => go(a.x, a.y)}><Icon n="alarm" size={14} /> {client.nations[a.from].name} hujum qilmoqda: {short(a.troops)}</button></span>)}
        {boats.map((b) => <span key={b.id} className="order"><button className="to" onClick={() => go(b.x, b.y)}><Icon n="ship" size={13} /> {short(b.troops)} kemada, {clock(b.left)}</button> <button onClick={() => client.cmd({ t: 'retreat', id: b.id })} aria-label="Qaytarish">×</button></span>)}
        {attacks.map((a) => (
          <span key={a.id} className="order"><button className="to" onClick={() => go(a.x, a.y)}><Icon n="sword" size={13} /> {short(a.troops)} · {a.to ? client.nations[a.to].name : "bo'sh yer"}</button>
            <button onClick={() => client.cmd({ t: 'retreat', id: a.id })} aria-label="Askarni qaytarish" title="Askarni qaytarish">×</button></span>
        ))}
        {f.pacts.map((p) => <span key={p.with} className="order pact"><Icon n="pact" size={13} /> {client.nations[p.with].name} bilan tinchlik {clock(p.left)}</span>)}
        {me.lord > 0 && <span className="order pact"><Icon n="crown" size={13} /> {client.nations[me.lord].name} davlatiga o'lpon to'laysiz</span>}
      </div>
      <Panel className="bar">
        <div className="cell" title="Oltin"><Icon n="gold" /><b>{Math.floor(me.gold)}</b><small className="good">+{me.income.toFixed(1)}</small></div>
        <div className={`meter pop ${me.growth < 0 ? 'falling' : ''}`} title="Aholi / sig'im">
          <i style={{ width: `${Math.min(100, (me.pop / me.cap) * 100)}%` }} />
          <span><Icon n="people" size={16} /> {short(me.pop)} / {short(me.cap)}</span><em>{me.growth >= 0 ? '+' : '−'}{Math.abs(Math.round(me.growth))}</em>
        </div>
        <div className="cell" title="Tayyor askar"><Icon n="sword" /><b>{short(me.ready)}</b><small>tayyor</small></div>
        <div className="meter force" ref={ref} onPointerDown={drag} onPointerMove={drag} role="slider" tabIndex={0} aria-label="Hujumga ketadigan ulush" aria-valuenow={Math.round(share * 100)} aria-valuemin={5} aria-valuemax={100}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') setShare(Math.min(1, share + 0.05)); if (e.key === 'ArrowLeft') setShare(Math.max(0.05, share - 0.05)); }}>
          <i style={{ width: `${share * 100}%` }} /><u style={{ left: `${share * 100}%` }} />
          <span>{Math.round(share * 100)}% ({short(me.ready * share)})</span><em>{me.away >= 1 ? `${short(me.away)} urushda` : ''}</em>
        </div>
        <button className="ruins" disabled={!ruins} onClick={onRuins} title="Xarobalarni ko'rsatish"><Icon n="ruin" size={22} /><small>{ruins}</small></button>
        <button className={`build ${building ? 'on' : ''}`} disabled={me.gold < f.cityPrice && !building} onClick={() => setBuilding(!building)} title="Shahar qurish">
          <Icon n="city" size={26} /><small>{f.cityPrice}</small>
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
      <button disabled={!look || !!why || wait > 0} onClick={act(() => client.cmd({ t: 'ask', to: id, kind }))}>
        <Icon n={icon} size={16} /> {title} <small>{why ? ASK_BLOCK[why] : wait > 0 ? `Yana ${Math.ceil(wait)} soniyadan keyin` : hint}</small>
      </button>
    );
  };
  const noWar = pact ? 'Shartnoma kuchda' : few ? 'Tayyor askar yetarli emas' : look && !look.border ? "Umumiy chegara yo'q" : '';
  const noFleet = look?.fleet ? NOTE[look.fleet] : few ? 'Tayyor askar yetarli emas' : '';
  return (
    <Panel className="card" title={<><Emblem id={id} color={info.color} size={20} /> {info.name}</>} onClose={close}>
      <dl>
        <dt>Holat</dt><dd className={tone}>{rel}</dd>
        <dt>Yer</dt><dd>{((n.cells / client.world!.land) * 100).toFixed(1)}%</dd>
        <dt>Aholi</dt><dd>{short(n.pop)}</dd>
        <dt>Askar</dt><dd>{short(n.ready)}{n.away >= 1 ? ` + ${short(n.away)} yo'lda` : ''}</dd>
        {!!look?.vassals && <><dt>Bo'ysunganlar</dt><dd>{look.vassals} ta</dd></>}
      </dl>
      {bound ? <>
        {vassal && <p className="note">Oltinining {VASSAL.tribute * 100}% ini to'laydi, urushda yoningizda.</p>}
        {!vassal && <button className="danger" onClick={act(() => client.cmd({ t: 'break', to: id }))}><Icon n="sword" size={16} /> Mustaqillik e'lon qilish <small>Bu urush degani</small></button>}
      </> : <>
        {n.lord > 0 && !war && <p className="note">Hujum qilsangiz, hukmdori {client.nations[n.lord].name} ham urushga kiradi.</p>}
        <button className="danger" disabled={!!noWar} onClick={act(() => client.cmd({ t: 'attack', cell, share }))}>
          <Icon n="sword" size={16} /> {war || info.minor ? 'Hujum' : "Urush e'lon qilish"} <small>{noWar || `${short(me.ready * share)} askar, ${odds > 1.6 ? 'ustunlik bizda' : odds > 0.9 ? 'kuchlar teng' : 'xavfli'}`}</small>
        </button>
        <button disabled={!look || !!noFleet} onClick={act(() => client.cmd({ t: 'fleet', cell, share }))}>
          <Icon n="ship" size={16} /> Kema yuborish <small>{noFleet || `${short(me.ready * share)} askar dengizdan`}</small>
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
  const title = <><Emblem id={client.player} color={client.nations[client.player].color} size={20} /> {c.name}{c.capital ? ' (poytaxt)' : ''}</>;
  if (c.ruin) return (
    <Panel className="card town" title={title} onClose={close}>
      <p className="note">Shahar urushda vayron bo'lgan. Tiklansa, yangi qishloqdan boshlanadi.</p>
      <button className="gold" disabled={me.gold < CITY.rebuild} onClick={() => { client.cmd({ t: 'rebuild', cell: c.cell }); close(); }}><Icon n="city" size={18} /> Tiklash <small>{CITY.rebuild} oltin</small></button>
    </Panel>
  );
  return (
    <Panel className="card town" title={title} onClose={close}>
      <div className="stats">
        <span><b>{short(c.pop)}</b><small>Aholi</small></span>
        <span><b className="good">+{(v?.perSec ?? 0).toFixed(1)}</b><small>Savdo, soniyasiga</small></span>
        <span><b>{v ? v.land + v.sea : 0} / {v ? v.landMax + v.seaMax : 1}</b><small>Karvon</small></span>
      </div>
      {f.time - c.hit < 6 && <p className="note bad">Shahar qamalda! Chidami: {short(Math.max(0, c.hold))} askar.</p>}
      <div className="tabs"><button className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>Binolar</button><button className={tab === 'trade' ? 'on' : ''} onClick={() => setTab('trade')}>Savdo</button></div>
      {tab === 'build' ? BUILDINGS.map((b) => {
        const at = c.b[b], busy = at !== undefined && at > f.time, done = at !== undefined && !busy, why = at === undefined ? blocked(c, b) : null;
        return (
          <div key={b} className={`work ${why ? 'off' : ''}`}>
            <Icon n={b} size={30} />
            <span><b>{BUILD_TEXT[b][0]}</b><small>{why === 'small' ? `${short(BUILD[b].pop)} aholi kerak` : BUILD_TEXT[b][1]}{b === 'port' && v && !why && !done ? `. ${v.ports ? `${v.ports} ta portga yo'l bor` : "Hali boshqa port yo'q"}` : ''}</small>
              {busy && <i className="load"><i style={{ width: `${(1 - (at - f.time) / BUILD[b].time) * 100}%` }} /></i>}</span>
            {done ? <em className="good">Tayyor</em> : busy ? <em>{clock(at - f.time)}</em> : why ? <em>{BLOCK_TEXT[why]}</em>
              : <button className="gold" disabled={me.gold < BUILD[b].price} onClick={() => client.cmd({ t: 'build', cell: c.cell, what: b })}><Icon n="gold" size={14} /> {BUILD[b].price}</button>}
          </div>
        );
      }) : v?.routes.length ? v.routes.map((q, i) => (
        <div key={i} className="work">
          <Icon n={q.sea ? 'ship' : 'camel'} size={26} />
          <span><b>{q.name}</b><small>{client.nations[q.owner]?.name}, {q.back ? 'qaytmoqda' : "yo'lda"}</small></span>
          <em className="good">+{q.gold}</em>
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
