import { Component, type ReactNode } from 'react';
import { L } from '../lang/lang';
import { Panel } from './bits';

/** Ekran chizilayotganda xato chiqsa, bo'sh sahifa o'rnida sababi va qayta ochish tugmasi turadi */
export class Crash extends Component<{ children: ReactNode }, { why: string }> {
  state = { why: '' };
  static getDerivedStateFromError(e: unknown) { return { why: String((e as Error)?.message ?? e) || L("noma'lum xato", 'unknown error') }; }
  componentDidCatch(e: unknown): void { window.reportError?.(e); }
  render(): ReactNode {
    if (!this.state.why) return this.props.children;
    return <div className="app"><div className="veil"><Panel className="modal" title={L("O'yin to'xtab qoldi", 'The game has stopped')}>
      <p>{L("Kutilmagan xato chiqdi. O'yin har 45 soniyada saqlanadi: sahifani qayta ochib, “Davom etish” ni bosing.", 'Something went wrong. The game saves every 45 seconds: reload the page and tap “Continue”.')}</p>
      <p className="note">{this.state.why.slice(0, 200)}</p>
      <button className="gold" onClick={() => location.reload()}>{L('Qayta ochish', 'Reload')}</button>
    </Panel></div></div>;
  }
}
