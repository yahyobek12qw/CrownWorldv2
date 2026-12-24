import { Component, type ReactNode } from 'react';
import { Panel } from './bits';

/** Ekran chizilayotganda xato chiqsa, bo'sh sahifa o'rnida sababi va qayta ochish tugmasi turadi */
export class Crash extends Component<{ children: ReactNode }, { why: string }> {
  state = { why: '' };
  static getDerivedStateFromError(e: unknown) { return { why: String((e as Error)?.message ?? e) || "noma'lum xato" }; }
  componentDidCatch(e: unknown): void { window.reportError?.(e); }
  render(): ReactNode {
    if (!this.state.why) return this.props.children;
    return <div className="app"><div className="veil"><Panel className="modal" title="O'yin to'xtab qoldi">
      <p>Kutilmagan xato chiqdi. O'yin har 45 soniyada saqlanadi: sahifani qayta ochib, "Davom etish" ni bosing.</p>
      <p className="note">{this.state.why.slice(0, 200)}</p>
      <button className="gold" onClick={() => location.reload()}>Qayta ochish</button>
    </Panel></div></div>;
  }
}
