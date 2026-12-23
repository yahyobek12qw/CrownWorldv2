import type { MUSIC } from './sheet';

export type Phrase = Exclude<keyof typeof MUSIC, 'bed' | 'drums'>;

/** Kuy maqomdagidek quriladi: past pardadan boshlanadi (daromad), avjga chiqadi va qaytib tushadi (furovard) */
const CALM: Phrase[][] = [['daromad', 'miyon', 'avj', 'furovard'], ['ney1', 'ney2'], ['daromad', 'furovard'], ['ney2', 'miyon'], ['miyon', 'avj', 'furovard'], ['ney1']];
const WAR: Phrase[][] = [['avj', 'furovard'], ['miyon', 'avj'], ['daromad', 'avj', 'furovard']];

/** Musiqa tartibi. O'yin uzoq davom etadi, shuning uchun bandlar aralash keladi va orasida faqat fon ohangi qoladi */
export class Score {
  private queue: (Phrase | null)[] = [...CALM[0], null, null];
  private last = 0;
  private war = false;

  /** Navbatdagi sakkiz o'lchovda nima chalinadi. null: faqat fon */
  next(war: boolean, random: () => number = Math.random): Phrase | null {
    if (war !== this.war) { this.war = war; this.queue = []; this.last = -1; }
    if (!this.queue.length) {
      const all = war ? WAR : CALM;
      let n = Math.floor(random() * all.length);
      if (n === this.last) n = (n + 1) % all.length;
      this.last = n;
      this.queue = [...all[n], ...Array<null>(war ? 1 : 1 + Math.floor(random() * 2)).fill(null)];
    }
    return this.queue.shift()!;
  }
}
