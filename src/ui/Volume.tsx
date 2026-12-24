import { useSyncExternalStore } from 'react';
import { L } from '../lang/lang';
import { sound } from '../sound/sound';
import { Icon } from './bits';

const useLevels = () => useSyncExternalStore(sound.subscribe, sound.snapshot);

/** Bir bosishda hamma ovozni o'chiradi yoki yoqadi */
export function MuteButton({ text = false }: { text?: boolean }) {
  const { off } = useLevels(), does = off ? L('Ovozni yoqish', 'Turn sound on') : L("Ovozni o'chirish", 'Turn sound off');
  return <button className={text ? 'link' : 'hush'} onClick={() => sound.toggle()} aria-pressed={off} title={`${does} (M)`} aria-label={does}><Icon n={off ? 'mute' : 'sound'} size={text ? 15 : 17} />{text && (off ? L(" Ovoz o'chiq", ' Sound is off') : L(' Ovoz yoniq', ' Sound is on'))}</button>;
}

/** Pauza oynasidagi balandliklar. Surilsa, o'chirilgan ovoz ham yoqiladi */
export function Volume() {
  const v = useLevels();
  return (
    <div className="volume">
      {([['music', L('Musiqa', 'Music')], ['effects', L('Tovushlar', 'Sounds')]] as const).map(([k, t]) => (
        <label key={k}>{t}<input type="range" min={0} max={1} step={0.05} value={v.off ? 0 : v[k]} style={{ '--v': `${(v.off ? 0 : v[k]) * 100}%` } as React.CSSProperties}
          onChange={(e) => sound.set(v.off ? { music: 0, effects: 0, off: false, [k]: +e.target.value } : { [k]: +e.target.value })} onPointerUp={() => { if (k === 'effects') sound.play('offer'); }} /></label>
      ))}
    </div>
  );
}
