import { useEffect, useRef, useState } from 'react';
import type { Card, Ruler, StoryView } from '../story/types';
import { L } from '../lang/lang';
import { ownName, person, place } from '../lang/names';
import { cap, fullName, pick, S } from '../story/tell';
import { fill } from '../story/text';
import type { OfferKind } from '../sim/sim';
import type { Client } from '../worker/client';
import { Scene } from './art';
import { Envoy, Icon, Panel } from './bits';

/** O'yindagi bir daqiqa hikoyada bir yil */
const year = (t: number) => { const n = Math.floor(t / 60) + 1; return L(`${n}-yil`, `Year ${n}`); };
const chapter = (n: number) => L(`${n}-bob`, `Chapter ${n}`);
/** Inglizchada rol o'yinchi tomonidan aytiladi: "Your uncle" */
const role = (r: Ruler) => cap(S.ROLES[r.role!].label);

function Gems({ story }: { story: StoryView }) {
  return <span className="gems">{story.shards.map((q) => <i key={q.gem} className={q.mine ? 'has' : ''} style={{ '--gem': S.GEMS[q.gem][1] } as React.CSSProperties} title={`${cap(S.GEMS[q.gem][0])}: ${q.mine ? L('sizda', 'yours') : L('hali sizda emas', 'not yours yet')}`} />)}</span>;
}

/** Sahifa pastidagi eslatma: qaysi bob va nima qilish kerak */
export function StoryBar({ client, onOpen }: { client: Client; onOpen: () => void }) {
  const s = client.story;
  if (!s?.cast || !s.chapter) return null;
  return (
    <button className="tale" onClick={onOpen} title={L('Qissani ochish', 'Open the tale')}>
      <small>{chapter(s.chapter)}</small><b>{S.CHAPTERS[s.chapter][0]}</b><Gems story={s} /><span>{client.read(s.goal)}</span>
    </button>
  );
}

/** Hukmdor maktubi yoki solnomachi so'zi. O'yinni to'xtatmaydi, o'qib bo'linadigan vaqtdan keyin o'zi yopiladi. */
export function Letter({ client, focus }: { client: Client; focus: (id: number) => void }) {
  const s = client.story, card = s?.card ?? null, over = useRef(false), box = useRef<HTMLDivElement>(null);
  const mute = !!card && !card.hot && client.brief;
  const picks = card?.choice ? S.CHOICES[card.choice].picks : null;
  useEffect(() => {
    if (!card) return;
    if (mute) { client.tell({ a: 'close', id: card.id }); return; }
    over.current = false;
    let left = card.choice ? 60000 : 5000 + (client.read(card.text).length + client.read(card.foot ?? '').length) * 60;
    const t = setInterval(() => {
      // Telefonda diplomatik taklif turganda maktub yashirin kutadi, vaqti ham to'xtaydi
      if (over.current || document.hidden || !client.frame?.speed || !box.current?.offsetParent) return;
      if ((left -= 250) <= 0) { clearInterval(t); client.tell({ a: 'close', id: card.id }); }
    }, 250);
    return () => clearInterval(t);
  }, [client, card?.id, mute]);
  if (!s || !card || mute) return null;
  const r = s.rulers[card.who], n = client.nations[card.who];
  const alive = card.who > 0 && client.live[card.who]?.alive;
  return (
    <Panel className={`letter ${picks ? 'ask' : ''}`} title={<Sender card={card} r={r} nation={n?.name} client={client} scribe={s.old.scribe} onShow={alive ? () => focus(card.who) : undefined} />} onClose={picks ? undefined : () => client.tell({ a: 'close', id: card.id })}>
      <div ref={box} onPointerEnter={() => { over.current = true; }} onPointerLeave={() => { over.current = false; }}>
        {card.scene && <Scene name={card.scene} />}
        {card.title && <h3>{client.read(card.title)}</h3>}
        <p>{client.read(card.text)}</p>
        {card.foot && <small>{client.read(card.foot)}</small>}
        {picks && <div className="picks">{picks.map((t, i) => <button key={t} onClick={() => client.tell({ a: 'pick', id: card.id, n: i })}>{t}</button>)}</div>}
      </div>
    </Panel>
  );
}
function Sender({ card, r, nation, client, scribe, onShow }: { card: Card; r: Ruler | null; nation?: string; client: Client; scribe: string; onShow?: () => void }) {
  if (!r) return <><Icon n="book" size={22} /><span className="by"><b>{L('Mirzo', 'Mirza')} {person(scribe)}</b><small>{L('Solnomachi', 'Chronicler')}</small></span></>;
  const who = <><Envoy client={client} id={card.who} /><span className="by"><b>{fullName(r)}</b><small>{r.role ? `${role(r)}, ${nation}` : L(`${nation} hukmdori`, `Ruler of ${nation}`)}</small></span></>;
  return onShow ? <button className="from" onClick={onShow} title={L("Xaritada ko'rsatish", 'Show on the map')}>{who}</button> : who;
}

/** Davlat oynasidagi bir qator: u yerda kim o'tiribdi */
export function RulerLine({ client, id }: { client: Client; id: number }) {
  const s = client.story, r = s?.rulers[id];
  if (!s || !r) return null;
  const gem = s.shards.filter((q) => q.at === id), bond = s.traitor === id ? L('xoin', 'traitor') : s.bond[id] === 'friend' ? L('qadrdon', 'close friend') : s.bond[id] === 'foe' ? L('ashaddiy dushman', 'sworn enemy') : '';
  return (
    <div className="throne">
      <span><b>{fullName(r)}</b><small>{[r.role && role(r), S.TEMPER_NAME[r.temper].toLowerCase(), bond].filter(Boolean).join(', ')}</small></span>
      {gem.map((q) => <i key={q.gem} className="gem has" style={{ '--gem': S.GEMS[q.gem][1] } as React.CSSProperties} title={L(`Tojning ${S.GEMS[q.gem][0]} toshli bo'lagi shu yerda`, `The ${S.GEMS[q.gem][0]} piece of the crown is here`)} />)}
    </div>
  );
}

const ASK = { peace: 'askPeace', pact: 'askPact', submit: 'askSubmit', demand: 'askDemand' } as const;
/** Taklif bilan birga aytilgan gap */
export function quote(client: Client, from: number, kind: OfferKind, id: number): string {
  // Ittifoqqa chaqiriqning o'z matni bor
  const r = client.story?.rulers[from], l = r && kind !== 'league' && S.LINES[r.temper][ASK[kind]];
  return l ? `“${l[id % l.length]}”` : '';
}

/** O'yin boshidagi kirish so'zi */
export function Prologue({ client }: { client: Client }) {
  const s = client.story;
  if (!s || s.intro || s.cast) return null;
  const f = S.FALLS[s.old.fall], v = { old: person(s.old.father), seat: place(s.old.seat), me: ownName(client.opt?.name ?? '') };
  return (
    <div className="veil"><Panel className="modal prologue">
      <Scene name="fall" />
      <h2>{L('Parchalangan saltanat', 'The Shattered Sultanate')}</h2>
      <p>{fill(`${S.INTRO.open} ${f.night}`, v)}</p>
      <p>{S.INTRO.break} {fill(S.INTRO.four, { four: f.four })}</p>
      <p>{fill(S.INTRO.you, v)}</p>
      <p className="aim"><Icon n="crown" size={16} /> {S.INTRO.goal}</p>
      <button className="gold" onClick={() => client.tell({ a: 'intro' })}>{L('Joy tanlash', 'Choose your land')}</button>
    </Panel></div>
  );
}

const accuses = (name: string, blame: boolean) => (blame ? L(`${name}ni ayblaydi`, `Accuses ${person(name)}`) : L(`${name}ni oqlaydi`, `Vouches for ${person(name)}`));
/** Qissa oynasi: bob, guvohlar va solnoma */
export function StoryBook({ client, close }: { client: Client; close: () => void }) {
  const [tab, setTab] = useState<'who' | 'log'>('who');
  const [sure, setSure] = useState(0);
  const s = client.story;
  if (!s) return null;
  const mayBlame = !s.known && !s.guessed && !s.end;
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <Panel className="modal book" title={<><Icon n="book" size={16} /> {L('Qissa', 'The tale')}</>} onClose={close}>
        <div className="now"><span><small>{chapter(s.chapter)}</small><b>{S.CHAPTERS[s.chapter][0]}</b></span><Gems story={s} /><p>{client.read(s.goal)}</p></div>
        <div className="tabs"><button className={tab === 'who' ? 'on' : ''} onClick={() => setTab('who')}>{L('Guvohlar', 'Witnesses')}</button><button className={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>{L('Solnoma', 'Chronicle')}</button></div>
        {tab === 'who' ? <>
          <p className="note">{s.known ? L('Xoin aniqlandi.', 'The traitor is known.') : `${L('Ulardan biri', 'One of them')} ${S.FALLS[s.old.fall].crime}. ${mayBlame ? L("Bir marta o'zingiz ayblashingiz mumkin yoki dalillarni kuting.", 'You may accuse someone yourself, but only once. Or wait for proof.') : L('Endi faqat dalillar hal qiladi.', 'Now only proof can settle it.')}`}</p>
          {s.key.map((id) => {
            const r = s.rulers[id]!, w = s.words[id], bad = s.traitor === id, pure = s.cleared.includes(id) || (!!s.known && !bad);
            return (
              <div key={id} className="work witness">
                <Envoy client={client} id={id} />
                <span><b>{person(r.name)}</b><small>{role(r)}, {client.nations[id].name}</small>{w && <small className="word">{accuses(s.rulers[w.who]!.name, w.blame)}</small>}</span>
                <span className="mark">{bad ? <em className="bad">{L('Xoin', 'Traitor')}</em> : pure ? <em className="good">{L('Begunoh', 'Innocent')}</em> : mayBlame ? (sure === id
                  ? <button className="danger" onClick={() => { client.tell({ a: 'accuse', who: id }); setSure(0); }}>{L('Aniqmi?', 'Sure?')}</button> : <button onClick={() => setSure(id)}>{L('Ayblash', 'Accuse')}</button>) : <em>{L('Gumonda', 'Suspect')}</em>}
                  {s.fate[id] && <small>{pick(`FATE.${s.fate[id]}`)}</small>}</span>
              </div>
            );
          })}
        </> : <ol className="log">{s.log.slice().reverse().map((l, i) => <li key={s.log.length - i}><small>{year(l.t)}</small><span>{client.read(l.text)}</span></li>)}</ol>}
      </Panel>
    </div>
  );
}

/** Yakun oynasidagi hikoya */
export function Epilogue({ client }: { client: Client }) {
  const e = client.story?.end;
  return e ? <div className="epilogue">{e.lines.map((l, i) => <p key={i}>{client.read(l)}</p>)}</div> : null;
}
