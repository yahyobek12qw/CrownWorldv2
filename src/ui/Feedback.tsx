import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ON, track } from '../track/track';
import { Panel, Icon } from './bits';

const MOOD: [number, string][] = [[3, 'Yoqdi'], [2, "O'rtacha"], [1, 'Yoqmadi']];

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
      <Panel className="modal feedback" title="Fikringiz" onClose={close}>
        {state === 'done' ? <><p>Rahmat, fikringiz yetib keldi. O'yinni shunga qarab yaxshilaymiz.</p><button className="gold" onClick={close}>Yopish</button></> : <>
          <p>O'yin sizga yoqdimi?</p>
          <div className="row" role="group" aria-label="Baho">{MOOD.map(([n, t]) => <button key={n} className={n === q.mood ? 'on' : ''} aria-pressed={n === q.mood} onClick={() => set({ mood: n })}>{t}</button>)}</div>
          <label>Nima yoqmadi yoki tushunarsiz bo'ldi?<textarea rows={4} maxLength={1500} value={q.text} onChange={(e) => set({ text: e.target.value })} placeholder="Yozish shart emas" /></label>
          {state === 'fail' && <p className="bad" role="alert">Hozir yuborib bo'lmadi. Internetni tekshirib, qayta bosing.</p>}
          <button className="gold" disabled={state === 'busy' || (!q.mood && !q.text.trim())} onClick={send}>{state === 'busy' ? 'Yuborilmoqda…' : 'Yuborish'}</button>
          <small>Ismingiz so'ralmaydi va saqlanmaydi.</small>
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
  return <><button className={link ? 'link' : ''} onClick={() => setOpen(true)}>{link && <Icon n="book" size={14} />}Fikr yozish</button>{open && <Feedback close={() => setOpen(false)} />}</>;
}
