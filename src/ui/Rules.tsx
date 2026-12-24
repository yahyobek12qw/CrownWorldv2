import type { Rule } from '../config';
import { RULE_TEXT } from './uz';

/** 2.0 qoidalari ro'yxati: har birini alohida o'chirib, farqini solishtirish mumkin */
export function Rules({ off, set }: { off: readonly Rule[]; set: (off: Rule[]) => void }) {
  return (
    <div className="rules">
      {RULE_TEXT.map(([group, list]) => <section key={group}><h4>{group}</h4>{list.map(([id, name, text]) => {
        const on = !off.includes(id);
        return <button key={id} role="switch" aria-checked={on} className={on ? 'on' : ''} onClick={() => set(on ? [...off, id] : off.filter((q) => q !== id))}><i /><span><b>{name}</b><small>{text}</small></span></button>;
      })}</section>)}
    </div>
  );
}
