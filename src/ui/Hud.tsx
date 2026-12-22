import { useEffect, useRef, useState } from 'react';
import { TIERS } from '../config';
import { short } from '../render/view';
import type { Client } from '../worker/client';
import { Emblem, Icon, Panel } from './bits';
import { clock, HELP, TIER } from './uz';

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
  if (!f?.wars.length) return null;
  const me = client.nations[client.player];
  return (
    <Panel title={<><Icon n="sword" size={14} /> Urushlar {f.wars.length}</>} className="wars">
      {f.wars.map((w) => {
        const foe = client.nations[w.foe], sum = w.mine + w.theirs || 1;
        return (
          <button key={w.foe} className="war" onClick={() => focus(w.foe)}>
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
            <p><Icon n={o.kind === 'peace' ? 'peace' : 'pact'} size={16} /> {o.kind === 'peace' ? "Sulh. Urush tugaydi, har kim o'z yerida qoladi." : 'Hujum qilmaslik. Ikkala davlat 3 daqiqa hujum qilmaydi.'}</p>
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

export function Bar({ client, share, setShare, building, setBuilding }: {
  client: Client; share: number; setShare: (n: number) => void; building: boolean; setBuilding: (b: boolean) => void;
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
  const boats = f.boats.filter((b) => b.from === client.player && !b.back);
  return (
    <div className="bottom">
      <div className="orders">
        {boats.map((b) => <span key={b.id} className="order"><Icon n="ship" size={13} /> {short(b.troops)} kemada <button onClick={() => client.cmd({ t: 'retreat', id: b.id })} aria-label="Qaytarish">×</button></span>)}
        {attacks.map((a) => (
          <span key={a.id} className="order"><Icon n="sword" size={13} /> {short(a.troops)} · {a.to ? client.nations[a.to].name : "bo'sh yer"}
            <button onClick={() => client.cmd({ t: 'retreat', id: a.id })} aria-label="Askarni qaytarish" title="Askarni qaytarish">×</button></span>
        ))}
        {f.pacts.map((p) => <span key={p.with} className="order pact"><Icon n="pact" size={13} /> {client.nations[p.with].name} bilan tinchlik {clock(p.left)}</span>)}
      </div>
      <Panel className="bar">
        <div className="cell" title="Oltin"><Icon n="gold" /><b>{Math.floor(me.gold)}</b><small className="good">+{me.income.toFixed(1)}</small></div>
        <div className="meter pop" title="Aholi / sig'im">
          <i style={{ width: `${Math.min(100, (me.pop / me.cap) * 100)}%` }} />
          <span><Icon n="people" size={16} /> {short(me.pop)} / {short(me.cap)}</span><em>{me.growth >= 0 ? '+' : '−'}{Math.abs(Math.round(me.growth))}</em>
        </div>
        <div className="cell" title="Tayyor askar"><Icon n="sword" /><b>{short(me.ready)}</b><small>tayyor</small></div>
        <div className="meter force" ref={ref} onPointerDown={drag} onPointerMove={drag} role="slider" tabIndex={0} aria-label="Hujumga ketadigan ulush" aria-valuenow={Math.round(share * 100)} aria-valuemin={5} aria-valuemax={100}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') setShare(Math.min(1, share + 0.05)); if (e.key === 'ArrowLeft') setShare(Math.max(0.05, share - 0.05)); }}>
          <i style={{ width: `${share * 100}%` }} /><u style={{ left: `${share * 100}%` }} />
          <span>{Math.round(share * 100)}% ({short(me.ready * share)})</span><em>{me.away >= 1 ? `${short(me.away)} urushda` : ''}</em>
        </div>
        <button className={`build ${building ? 'on' : ''}`} disabled={me.gold < f.cityPrice && !building} onClick={() => setBuilding(!building)} title="Shahar qurish">
          <Icon n="city" size={26} /><small>{f.cityPrice}</small>
        </button>
      </Panel>
    </div>
  );
}

export function NationCard({ client, id, cell, share, close }: { client: Client; id: number; cell: number; share: number; close: () => void }) {
  const n = client.live[id], info = client.nations[id], f = client.frame, me = client.live[client.player];
  if (!n?.alive || !f || !me) return null;
  const war = f.wars.find((w) => w.foe === id), pact = f.pacts.find((p) => p.with === id);
  const odds = (me.ready * share) / Math.max(1, n.ready + n.pop * 0.035);
  const act = (g: () => void) => () => { g(); close(); };
  return (
    <Panel className="card" title={<><Emblem id={id} color={info.color} size={20} /> {info.name}</>} onClose={close}>
      <dl>
        <dt>Holat</dt><dd>{war ? 'Urushda' : pact ? `Tinchlik ${clock(pact.left)}` : info.minor ? 'Mayda beklik' : 'Betaraf'}</dd>
        <dt>Yer</dt><dd>{((n.cells / client.world!.land) * 100).toFixed(1)}%</dd>
        <dt>Aholi</dt><dd>{short(n.pop)}</dd>
        <dt>Tayyor askar</dt><dd>{short(n.ready)}</dd>
      </dl>
      <button className="danger" disabled={!!pact || me.ready * share < 10} onClick={act(() => client.cmd({ t: 'attack', cell, share }))}>
        <Icon n="sword" size={16} /> {war || info.minor ? 'Hujum' : "Urush e'lon qilish"} <small>{short(me.ready * share)} askar, {odds > 1.6 ? 'ustunlik bizda' : odds > 0.9 ? 'kuchlar teng' : 'xavfli'}</small>
      </button>
      {war && <button onClick={act(() => client.cmd({ t: 'peace', to: id }))}><Icon n="peace" size={16} /> Sulh taklif qilish</button>}
      {!war && !pact && !info.minor && <button onClick={act(() => client.cmd({ t: 'pact', to: id }))}><Icon n="pact" size={16} /> Hujum qilmaslik <small>3 daqiqa</small></button>}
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
