import { useEffect, useRef, useState } from 'react';
import type { Card, Ruler, StoryView } from '../story/types';
import { CHAPTERS, FALLS, fill, GEMS, INTRO, LINES, ROLES, TEMPER_NAME } from '../story/text';
import type { OfferKind } from '../sim/sim';
import type { Client } from '../worker/client';
import { Scene } from './art';
import { Envoy, Icon, Panel } from './bits';

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const full = (r: Ruler) => (r.role ? r.name : `${r.name} ${r.nick}`);
/** O'yindagi bir daqiqa hikoyada bir yil */
const year = (t: number) => `${Math.floor(t / 60) + 1}-yil`;

function Gems({ story }: { story: StoryView }) {
  return <span className="gems">{story.shards.map((q) => <i key={q.gem} className={q.mine ? 'has' : ''} style={{ '--gem': GEMS[q.gem][1] } as React.CSSProperties} title={`${cap(GEMS[q.gem][0])}: ${q.mine ? 'sizda' : 'hali sizda emas'}`} />)}</span>;
}

/** Sahifa pastidagi eslatma: qaysi bob va nima qilish kerak */
export function StoryBar({ client, onOpen }: { client: Client; onOpen: () => void }) {
  const s = client.story;
  if (!s?.cast || !s.chapter) return null;
  return (
    <button className="tale" onClick={onOpen} title="Qissani ochish">
      <small>{s.chapter}-bob</small><b>{CHAPTERS[s.chapter][0]}</b><Gems story={s} /><span>{s.goal}</span>
    </button>
  );
}

/** Hukmdor maktubi yoki solnomachi so'zi. O'yinni to'xtatmaydi, o'qib bo'linadigan vaqtdan keyin o'zi yopiladi. */
export function Letter({ client, focus }: { client: Client; focus: (id: number) => void }) {
  const s = client.story, card = s?.card ?? null, over = useRef(false), box = useRef<HTMLDivElement>(null);
  const mute = !!card && !card.hot && client.brief;
  useEffect(() => {
    if (!card) return;
    if (mute) { client.tell({ a: 'close', id: card.id }); return; }
    over.current = false;
    let left = card.picks ? 60000 : 5000 + (card.text.length + (card.foot?.length ?? 0)) * 60;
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
    <Panel className={`letter ${card.picks ? 'ask' : ''}`} title={<Sender card={card} r={r} nation={n?.name} client={client} scribe={s.old.scribe} onShow={alive ? () => focus(card.who) : undefined} />} onClose={card.picks ? undefined : () => client.tell({ a: 'close', id: card.id })}>
      <div ref={box} onPointerEnter={() => { over.current = true; }} onPointerLeave={() => { over.current = false; }}>
        {card.scene && <Scene name={card.scene} />}
        {card.title && <h3>{card.title}</h3>}
        <p>{card.text}</p>
        {card.foot && <small>{card.foot}</small>}
        {card.picks && <div className="picks">{card.picks.map((t, i) => <button key={t} onClick={() => client.tell({ a: 'pick', id: card.id, n: i })}>{t}</button>)}</div>}
      </div>
    </Panel>
  );
}
function Sender({ card, r, nation, client, scribe, onShow }: { card: Card; r: Ruler | null; nation?: string; client: Client; scribe: string; onShow?: () => void }) {
  if (!r) return <><Icon n="book" size={22} /><span className="by"><b>Mirzo {scribe}</b><small>Solnomachi</small></span></>;
  const who = <><Envoy client={client} id={card.who} /><span className="by"><b>{full(r)}</b><small>{r.role ? `${cap(ROLES[r.role].label)}, ${nation}` : `${nation} hukmdori`}</small></span></>;
  return onShow ? <button className="from" onClick={onShow} title="Xaritada ko'rsatish">{who}</button> : who;
}

/** Davlat oynasidagi bir qator: u yerda kim o'tiribdi */
export function RulerLine({ client, id }: { client: Client; id: number }) {
  const s = client.story, r = s?.rulers[id];
  if (!s || !r) return null;
  const gem = s.shards.filter((q) => q.at === id), bond = s.traitor === id ? 'xoin' : s.bond[id] === 'friend' ? 'qadrdon' : s.bond[id] === 'foe' ? 'ashaddiy dushman' : '';
  return (
    <div className="throne">
      <span><b>{full(r)}</b><small>{[r.role && cap(ROLES[r.role].label), TEMPER_NAME[r.temper].toLowerCase(), bond].filter(Boolean).join(', ')}</small></span>
      {gem.map((q) => <i key={q.gem} className="gem has" style={{ '--gem': GEMS[q.gem][1] } as React.CSSProperties} title={`Tojning ${GEMS[q.gem][0]} toshli bo'lagi shu yerda`} />)}
    </div>
  );
}

const ASK = { peace: 'askPeace', pact: 'askPact', submit: 'askSubmit', demand: 'askDemand' } as const;
/** Taklif bilan birga aytilgan gap */
export function quote(client: Client, from: number, kind: OfferKind, id: number): string {
  // Ittifoqqa chaqiriqning o'z matni bor
  const r = client.story?.rulers[from], l = r && kind !== 'league' && LINES[r.temper][ASK[kind]];
  return l ? `“${l[id % l.length]}”` : '';
}

/** O'yin boshidagi kirish so'zi */
export function Prologue({ client }: { client: Client }) {
  const s = client.story;
  if (!s || s.intro || s.cast) return null;
  const f = FALLS[s.old.fall], v = { old: s.old.father, seat: s.old.seat, me: client.opt?.name ?? '' };
  return (
    <div className="veil"><Panel className="modal prologue">
      <Scene name="fall" />
      <h2>Parchalangan saltanat</h2>
      <p>{fill(`${INTRO.open} ${f.night}`, v)}</p>
      <p>{INTRO.break} {fill(INTRO.four, { four: f.four })}</p>
      <p>{fill(INTRO.you, v)}</p>
      <p className="aim"><Icon n="crown" size={16} /> {INTRO.goal}</p>
      <button className="gold" onClick={() => client.tell({ a: 'intro' })}>Joy tanlash</button>
    </Panel></div>
  );
}

/** Qissa oynasi: bob, guvohlar va solnoma */
export function StoryBook({ client, close }: { client: Client; close: () => void }) {
  const [tab, setTab] = useState<'who' | 'log'>('who');
  const [sure, setSure] = useState(0);
  const s = client.story;
  if (!s) return null;
  const mayBlame = !s.known && !s.guessed && !s.end;
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <Panel className="modal book" title={<><Icon n="book" size={16} /> Qissa</>} onClose={close}>
        <div className="now"><span><small>{s.chapter}-bob</small><b>{CHAPTERS[s.chapter][0]}</b></span><Gems story={s} /><p>{s.goal}</p></div>
        <div className="tabs"><button className={tab === 'who' ? 'on' : ''} onClick={() => setTab('who')}>Guvohlar</button><button className={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>Solnoma</button></div>
        {tab === 'who' ? <>
          <p className="note">{s.known ? "Xoin aniqlandi." : `Ulardan biri ${FALLS[s.old.fall].crime}. ${mayBlame ? "Bir marta o'zingiz ayblashingiz mumkin yoki dalillarni kuting." : 'Endi faqat dalillar hal qiladi.'}`}</p>
          {s.key.map((id) => {
            const r = s.rulers[id]!, w = s.words[id], bad = s.traitor === id, pure = s.cleared.includes(id) || (!!s.known && !bad);
            return (
              <div key={id} className="work witness">
                <Envoy client={client} id={id} />
                <span><b>{r.name}</b><small>{cap(ROLES[r.role!].label)}, {client.nations[id].name}</small>{w && <small className="word">{s.rulers[w.who]!.name}ni {w.blame ? 'ayblaydi' : 'oqlaydi'}</small>}</span>
                <span className="mark">{bad ? <em className="bad">Xoin</em> : pure ? <em className="good">Begunoh</em> : mayBlame ? (sure === id
                  ? <button className="danger" onClick={() => { client.tell({ a: 'accuse', who: id }); setSure(0); }}>Aniqmi?</button> : <button onClick={() => setSure(id)}>Ayblash</button>) : <em>Gumonda</em>}
                  {s.fate[id] && <small>{s.fate[id]}</small>}</span>
              </div>
            );
          })}
        </> : <ol className="log">{s.log.slice().reverse().map((l, i) => <li key={s.log.length - i}><small>{year(l.t)}</small><span>{l.text}</span></li>)}</ol>}
      </Panel>
    </div>
  );
}

/** Yakun oynasidagi hikoya */
export function Epilogue({ client }: { client: Client }) {
  const e = client.story?.end;
  return e ? <div className="epilogue">{e.lines.map((l) => <p key={l}>{l}</p>)}</div> : null;
}
