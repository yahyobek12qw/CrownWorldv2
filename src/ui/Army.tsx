import { useEffect, useState } from 'react';
import { ARMY, POLK, POLKS, TRICK_TIME, type PolkType } from '../config';
import { rankOf, type Lead } from '../sim/army';
import { faceUrl, polkUrl } from '../render/sprites';
import type { Client } from '../worker/client';
import type { ArmyView } from '../worker/protocol';
import { Icon, Panel, Pennant } from './bits';
import { full, short } from './scale';
import { FED_TEXT, POLK_TEXT, RANK, SKILL, TRAIT_TEXT, TRICK_TEXT } from './uz';

/** Nima tanlangan: o'z armiyasi, dushman armiyasi yoki sarkarda yollash oynasi */
export type Pick = { k: 'mine' | 'foe'; id: number } | { k: 'hire' };
const SKILL_ICON = ['sword', 'guard', 'camel', 'keep'];

function Face({ lead, color, size = 40 }: { lead: Lead; color: number; size?: number }) {
  return <img className="face" src={faceUrl(lead.face, color)} width={size} height={size} alt="" draggable={false} />;
}
const Soldier = ({ t, color, h = 30 }: { t: PolkType; color: number; h?: number }) => <img className="trooper" src={polkUrl(t, color)} style={{ height: h }} alt="" draggable={false} />;

/** Armiya hozir nima qilyapti: yozuvi va ohangi */
function doing(client: Client, a: ArmyView): [string, string] {
  if (a.ship) return ['Kemada', ''];
  if (!a.polks.length) return ['Polk kutmoqda', 'warn'];
  if (a.fresh) return ['Jang qilmoqda', 'bad'];
  if (a.order === 'home') return ['Chekinmoqda', ''];
  if (a.fed === 'cut') return ['Qurshovda', 'bad'];
  if (a.order === 'march') {
    const o = client.owner[a.target];
    return [o && o !== a.owner ? `${client.nations[o].name} tomon` : 'Yurishda', ''];
  }
  return [a.men < a.full * 0.95 ? "To'lmoqda" : 'Himoyada', a.men < a.full * 0.95 ? '' : 'good'];
}

export function Armies({ client, pick, setPick, go }: { client: Client; pick: Pick | null; setPick: (p: Pick | null) => void; go: (x: number, y: number) => void }) {
  const [fold, setFold] = useState<boolean | null>(null);
  const f = client.frame, me = client.player;
  if (!f) return null;
  // Telefonda ro'yxat xaritani to'smasin: armiya bo'lsa, yig'ilgan holda turadi
  const list = f.armies.filter((a) => a.owner === me), s = f.staff, open = fold ?? (window.innerWidth > 700 || !list.length);
  return (
    <Panel title={<><Icon n="guard" size={14} /> Armiyalar <small>{s.armies}/{s.armyCap}</small></>} className="armies" open={open} onFold={() => setFold(!open)}>
      {list.map((a) => {
        const [text, tone] = doing(client, a);
        return (
          <button key={a.id} className={`army ${pick?.k === 'mine' && pick.id === a.id ? 'on' : ''}`} onClick={() => { setPick({ k: 'mine', id: a.id }); go(a.x, a.y); }}>
            <Face lead={a.lead} color={client.shade(me)} size={30} />
            <span><b>{a.lead.name}</b><small className={tone}>{text}</small></span>
            <strong>{short(a.men)}</strong>
            <i className="fill"><i style={{ width: `${Math.min(100, (a.men / Math.max(1, a.full)) * 100)}%` }} /></i>
          </button>
        );
      })}
      {s.armies < s.armyCap && <button className={`hirer ${list.length ? '' : 'first'}`} onClick={() => setPick(pick?.k === 'hire' ? null : { k: 'hire' })}>+ Sarkarda yollash</button>}
    </Panel>
  );
}

const Skills = ({ lead }: { lead: Lead }) => (
  <div className="skills">{lead.s.map((v, i) => <span key={i}><Icon n={SKILL_ICON[i]} size={13} /><b>{v}</b><small>{SKILL[i]}</small></span>)}</div>
);
/** Fazilatlar: bosilsa, ma'nosi ochiladi */
function Traits({ lead, trick }: { lead: Lead; trick?: boolean }) {
  const [show, setShow] = useState('');
  const all: [string, string, string][] = [...lead.traits.map((t): [string, string, string] => [t, ...TRAIT_TEXT[t]]), ...(trick ? [[lead.trick, ...TRICK_TEXT[lead.trick]] as [string, string, string]] : [])];
  const now = all.find((q) => q[0] === show);
  return <>
    <div className="traits">{all.map(([k, name, text], i) => <button key={k} className={`${show === k ? 'on' : ''} ${i >= lead.traits.length ? 'trick' : ''}`} title={text} onClick={() => setShow(show === k ? '' : k)}>{name}</button>)}</div>
    {now && <p className="note">{now[2]}</p>}
  </>;
}

export function HireCard({ client, close }: { client: Client; close: () => void }) {
  const f = client.frame, me = client.live[client.player];
  if (!f || !me) return null;
  return (
    <Panel className="card staff" title={<b>Sarkarda yollash</b>} onClose={close}>
      {f.staff.court.map(({ lead, price }, i) => (
        <div key={lead.name + i} className="cand">
          <Face lead={lead} color={client.shade(client.player)} size={44} />
          <b>{lead.name}</b>
          <button className="gold" disabled={me.gold < price} onClick={() => client.cmd({ t: 'army', lead: i, city: -1 })}><Icon n="gold" size={11} /> {price}</button>
          <Skills lead={lead} />
          <Traits lead={lead} trick />
        </div>
      ))}
    </Panel>
  );
}

const Stars = ({ xp }: { xp: number }) => <em className="stars" title={RANK[rankOf(xp)]}>{'★'.repeat(rankOf(xp))}</em>;

export function ArmyCard({ client, id, close }: { client: Client; id: number; close: () => void }) {
  const narrow = window.innerWidth <= 700;
  const [open, setOpen] = useState(!narrow);
  const [adding, setAdding] = useState(false);
  const [slot, setSlot] = useState(-1);
  const [sure, setSure] = useState(false);
  const f = client.frame, me = client.live[client.player], a = f?.armies.find((q) => q.id === id), bare = !a?.polks.length;
  useEffect(() => { setAdding(bare); setSlot(-1); setSure(false); if (bare) setOpen(true); }, [id, bare]);
  if (!f || !me || !a) return null;
  const color = client.shade(client.player), s = f.staff, [text, tone] = doing(client, a), cmd = client.cmd.bind(client), L = a.lead;
  const why = s.polks >= s.polkCap ? "Polklar soni to'ldi: yangi shahar yana 2 ta polk beradi" : !a.town || a.fresh ? "Polk faqat o'z shahringiz yaqinida tuziladi" : me.ready < s.size * ARMY.fresh ? 'Tayyor askar yetarli emas' : '';
  const chosen = a.polks[slot];
  return (
    <Panel className="card staff mine" title={<><Pennant color={color} w={12} h={17} /> <b>{L.name}</b><small className={open ? '' : 'warn'}>{open ? `${L.lvl}-daraja` : 'Boradigan joyni bosing'}</small></>} onClose={close} open={open} onFold={() => setOpen(!open)}>
      <div className="who">
        <Face lead={L} color={color} size={52} />
        <span><b className={tone}>{text}</b><small className={a.fed === 'cut' ? 'bad' : a.fed === 'ok' ? '' : 'warn'}>{FED_TEXT[a.fed]}</small></span>
        <strong>{short(a.men)}{a.men < a.full * 0.98 && <small> / {short(a.full)}</small>}</strong>
      </div>
      {!adding && <><Skills lead={L} /><Traits lead={L} /></>}
      <div className="slots">
        {a.polks.map((p, i) => (
          <button key={i} className={slot === i ? 'on' : ''} onClick={() => { setSlot(slot === i ? -1 : i); setAdding(false); }} title={`${POLK_TEXT[p.t][0]}: ${full(p.n)}`}>
            <Soldier t={p.t} color={color} /><Stars xp={p.xp} /><i className="fill"><i style={{ width: `${Math.min(100, (p.n / s.size) * 100)}%` }} /></i>
          </button>
        ))}
        {a.polks.length < ARMY.polks && <button className={`plus ${adding ? 'on' : ''}`} onClick={() => { setAdding(!adding); setSlot(-1); }} aria-label="Polk qo'shish" title="Polk qo'shish">+</button>}
      </div>
      {chosen && <div className="polk one"><span><b>{POLK_TEXT[chosen.t][0]}, {full(chosen.n)}</b><small>{RANK[rankOf(chosen.xp)]}. {POLK_TEXT[chosen.t][1]}</small></span><button onClick={() => { cmd({ t: 'dismiss', id, i: slot }); setSlot(-1); }}>Tarqatish</button></div>}
      {adding && <div className="picker">
        <p className={`note ${why ? 'bad' : ''}`}>{why || `Yangi polk ${short(s.size)} askargacha to'ladi. Polklar ${s.polks}/${s.polkCap}`}</p>
        {POLKS.map((t) => {
          const gone = t === 'guard' && a.polks.some((p) => p.t === 'guard');
          return <button key={t} className="polk" disabled={!!why || gone || me.gold < s.prices[t]} onClick={() => cmd({ t: 'polk', id, what: t })}>
            <Soldier t={t} color={color} h={26} /><span><b>{POLK_TEXT[t][0]}</b><small>{POLK_TEXT[t][1]}</small></span><em><Icon n="gold" size={10} /> {s.prices[t]}</em>
          </button>;
        })}
      </div>}
      {!bare && !adding && <button className={`trickb ${a.active > 0 ? 'on' : ''}`} disabled={a.wait > 0} onClick={() => cmd({ t: 'trick', id })} title={TRICK_TEXT[L.trick][1]}>
        <b>{TRICK_TEXT[L.trick][0]}</b><small>{a.active > 0 ? `yana ${Math.ceil(a.active)} soniya` : a.wait > 0 ? `${Math.ceil(a.wait)} soniyadan keyin` : TRICK_TEXT[L.trick][1]}</small>
        {a.active > 0 && <i style={{ width: `${(a.active / TRICK_TIME[L.trick]) * 100}%` }} />}
      </button>}
      {!adding && <div className="acts">
        {a.order === 'march' && <button onClick={() => cmd({ t: 'halt', id })}>To'xtash</button>}
        <button disabled={a.order === 'home'} onClick={() => cmd({ t: 'home', id })}>Shaharga</button>
        <button className={sure ? 'bad' : ''} onClick={() => { if (sure) { cmd({ t: 'disband', id }); close(); } else setSure(true); }}>{sure ? 'Rostdan tarqatasizmi?' : 'Tarqatish'}</button>
      </div>}
      {!bare && <p className="hint">Xaritadan joyni bosing, armiya o'sha yerga boradi</p>}
    </Panel>
  );
}

/** Dushman armiyasi: tarkibi va unga qarshi eng qulay polklar */
export function FoeCard({ client, id, close }: { client: Client; id: number; close: () => void }) {
  const a = client.frame?.armies.find((q) => q.id === id);
  if (!a) return null;
  const color = client.shade(a.owner), sum = new Map<PolkType, { n: number; k: number }>();
  for (const p of a.polks) { const q = sum.get(p.t) ?? { n: 0, k: 0 }; sum.set(p.t, { n: q.n + p.n, k: q.k + 1 }); }
  const score = (t: PolkType) => a.polks.reduce((q, p) => q + (POLK[t].beats.includes(p.t) ? p.n : 0) - (POLK[p.t].beats.includes(t) ? p.n * 0.7 : 0), 0);
  const best = POLKS.filter((t) => score(t) > 0).sort((x, y) => score(y) - score(x)).slice(0, 2);
  return (
    <Panel className="card staff foe" title={<><Pennant color={color} w={12} h={17} /> <b>{client.nations[a.owner].name}</b><small className="bad">Dushman armiyasi</small></>} onClose={close}>
      <div className="who"><Face lead={a.lead} color={color} size={52} /><span><b>{a.lead.name}</b><small>{a.lead.lvl}-daraja, {TRICK_TEXT[a.lead.trick][0].toLowerCase()}</small></span><strong>{short(a.men)}</strong></div>
      <div className="ranks2">{[...sum].map(([t, q]) => <span key={t}><Soldier t={t} color={color} h={26} /><b>{POLK_TEXT[t][0]}</b><small>{short(q.n)}</small></span>)}</div>
      {best.length > 0 && <p className="note">Unga qarshi yaxshi: <b className="good">{best.map((t) => POLK_TEXT[t][0].toLowerCase()).join(', ')}</b></p>}
      {a.fed === 'cut' && <p className="note">Ta'minoti uzilgan: vaqt o'tgan sari askari kamayadi.</p>}
    </Panel>
  );
}
