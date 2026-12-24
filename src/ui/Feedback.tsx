import { useState } from 'react';
import { createPortal } from 'react-dom';
import { L } from '../lang/lang';
import { ON, track } from '../track/track';
import { Panel, Icon } from './bits';

const moods = (): [number, string][] => [[3, L('Yoqdi', 'Yes')], [2, L("O'rtacha", 'So-so')], [1, L('Yoqmadi', 'No')]];

/** Fikr oynasi: bitta savol va ixtiyoriy matn. Yozilgan matn yuborilmaguncha yo'qolmaydi */
let draft = { mood: 0, text: '' };
export function Feedback({ close }: { close: () => void }) {
  const [q, setQ] = useState(draft), [state, setState] = useState<'' | 'busy' | 'done' | 'fail'>('');
  const set = (p: Partial<typeof draft>) => { draft = { ...q, ...p }; setQ(draft); if (state === 'fail') setState(''); };
  const send = async () => {
    setState('busy');
    const ok = await track.tell(q.mood, q.text.trim());
    if (ok) draft = { mood: 0, text: '' };
    setState(ok ? 'done' : 'fail');
  };
  // Pauza oynasi ichida ochilsa, uning aylanadigan qismida kesilib qolardi, shuning uchun hammasidan ustga chiqadi
  return createPortal(
    <div className="veil front" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <Panel className="modal feedback" title={L('Fikringiz', 'Your feedback')} onClose={close}>
        {state === 'done' ? <><p>{L("Rahmat, fikringiz yetib keldi. O'yinni shunga qarab yaxshilaymiz.", 'Thank you, we got your feedback. It will help us make the game better.')}</p><button className="gold" onClick={close}>{L('Yopish', 'Close')}</button></> : <>
          <p>{L("O'yin sizga yoqdimi?", 'Do you like the game?')}</p>
          <div className="row" role="group" aria-label={L('Baho', 'Rating')}>{moods().map(([n, t]) => <button key={n} className={n === q.mood ? 'on' : ''} aria-pressed={n === q.mood} onClick={() => set({ mood: n })}>{t}</button>)}</div>
          <label>{L("Nima yoqmadi yoki tushunarsiz bo'ldi?", "What didn't you like, or what was unclear?")}<textarea rows={4} maxLength={1500} value={q.text} onChange={(e) => set({ text: e.target.value })} placeholder={L('Yozish shart emas', 'Optional')} /></label>
          {state === 'fail' && <p className="bad" role="alert">{L("Hozir yuborib bo'lmadi. Internetni tekshirib, qayta bosing.", 'Could not send it right now. Check your internet connection and try again.')}</p>}
          <button className="gold" disabled={state === 'busy' || (!q.mood && !q.text.trim())} onClick={send}>{state === 'busy' ? L('Yuborilmoqda…', 'Sending…') : L('Yuborish', 'Send')}</button>
          <small>{L("Ismingiz so'ralmaydi va saqlanmaydi.", 'We never ask for your name or keep it.')}</small>
        </>}
      </Panel>
    </div>,
    document.querySelector('.ui') ?? document.body,
  );
}
/** Fikr oynasini ochadigan tugma */
export function FeedbackButton({ link = false }: { link?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!ON) return null;
  return <><button className={link ? 'link' : ''} onClick={() => setOpen(true)}>{link && <Icon n="book" size={14} />}{L('Fikr yozish', 'Give feedback')}</button>{open && <Feedback close={() => setOpen(false)} />}</>;
}
