import { useSyncExternalStore } from 'react';
import { sound } from '../sound/sound';
import { Icon } from './bits';

const useLevels = () => useSyncExternalStore(sound.subscribe, sound.snapshot);

/** Bir bosishda hamma ovozni o'chiradi yoki yoqadi */
export function MuteButton({ text = false }: { text?: boolean }) {
  const { off } = useLevels();
  return <button className={text ? 'link' : 'hush'} onClick={() => sound.toggle()} aria-pressed={off} title={`${off ? 'Ovozni yoqish' : "Ovozni o'chirish"} (M)`} aria-label={off ? 'Ovozni yoqish' : "Ovozni o'chirish"}><Icon n={off ? 'mute' : 'sound'} size={text ? 15 : 17} />{text && (off ? " Ovoz o'chiq" : ' Ovoz yoniq')}</button>;
}

/** Pauza oynasidagi balandliklar. Surilsa, o'chirilgan ovoz ham yoqiladi */
export function Volume() {
  const v = useLevels();
  return (
    <div className="volume">
      {([['music', 'Musiqa'], ['effects', 'Tovushlar']] as const).map(([k, t]) => (
        <label key={k}>{t}<input type="range" min={0} max={1} step={0.05} value={v.off ? 0 : v[k]} style={{ '--v': `${(v.off ? 0 : v[k]) * 100}%` } as React.CSSProperties}
          onChange={(e) => sound.set(v.off ? { music: 0, effects: 0, off: false, [k]: +e.target.value } : { [k]: +e.target.value })} onPointerUp={() => { if (k === 'effects') sound.play('offer'); }} /></label>
      ))}
    </div>
  );
}
