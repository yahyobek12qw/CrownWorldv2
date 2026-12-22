import { Texture } from 'pixi.js';

/** Barcha rasm shu yerda, kod bilan piksel-piksel chiziladi. Umumiy palitra: */
export const INK = {
  line: '#2a2019', leaf1: '#2f5a34', leaf2: '#45793f', leaf3: '#6a9c4c', pine1: '#24493a', pine2: '#33664b', pine3: '#4f8560',
  bark: '#5a3f28', clay1: '#a9794c', clay2: '#cfa36b', clay3: '#e9cb95', roof1: '#8c5a38', tile1: '#1f7f7c', tile2: '#2fb3a8', tile3: '#8be8d8',
  stone1: '#7d7467', stone2: '#a89d8b', stone3: '#cfc6b2', door: '#4a3222', gold: '#f2c14e', skin: '#d9a679', steel: '#c9d2d6', steel2: '#8d979c',
  soil1: '#8a6a3e', soil2: '#a78549', crop: '#c9b04a', snow: '#f2f4f2', felt: '#e6ddc8', felt2: '#bfae8d', wood: '#7b5434',
};

class Pen {
  readonly c: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  constructor(readonly w: number, readonly h: number) {
    this.c = document.createElement('canvas');
    this.c.width = w;
    this.c.height = h;
    this.g = this.c.getContext('2d')!;
  }
  r(col: string, x: number, y: number, w = 1, h = 1): this { this.g.fillStyle = col; this.g.fillRect(x, y, w, h); return this; }
  /** To'ldirilgan ellips, tekislashsiz */
  e(col: string, cx: number, cy: number, rx: number, ry: number): this {
    for (let y = Math.ceil(-ry); y <= ry; y++) {
      const k = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + 0.3);
      this.r(col, Math.round(cx) - k, Math.round(cy) + y, 2 * k + 1, 1);
    }
    return this;
  }
  /** Shakl atrofiga 1 piksel kontur */
  outline(col = INK.line): this {
    const { w, h, g } = this, d = g.getImageData(0, 0, w, h).data;
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.r(col, x, y);
    return this;
  }
  tex(): Texture {
    const t = Texture.from(this.c);
    t.source.scaleMode = 'nearest';
    return t;
  }
}

function leafy(v: number): Pen {
  const p = new Pen(16, 16);
  p.r(INK.bark, 7, 11, 2, 4);
  p.e(INK.leaf1, 7.5, 7, 5, 4.5).e(INK.leaf2, 7 - v, 6, 4, 3.4).e(INK.leaf3, 6 + v, 4, 2, 1.5);
  p.r(INK.leaf3, 9, 6).r(INK.leaf1, 5, 8, 2).r(INK.leaf1, 9, 9, 2);
  return p.outline('#1f3a26');
}
function pine(): Pen {
  const p = new Pen(16, 16);
  p.r(INK.bark, 7, 13, 2, 2);
  for (const [y, k] of [[1, 0], [2, 1], [3, 1], [4, 2], [5, 1], [6, 2], [7, 3], [8, 4], [9, 2], [10, 4], [11, 5], [12, 5]]) {
    p.r(INK.pine1, 7 - k, y, 2 + 2 * k).r(INK.pine2, 7 - k, y, 1 + k).r(INK.pine3, 7 - k, y);
  }
  return p.outline('#17332a');
}
function palm(): Pen {
  const p = new Pen(16, 16);
  p.r(INK.bark, 8, 6, 1, 9).r(INK.clay1, 7, 9, 1, 6);
  p.r(INK.leaf2, 3, 5, 10).r(INK.leaf3, 4, 4, 8).r(INK.leaf2, 2, 6, 3).r(INK.leaf2, 11, 6, 3).r(INK.leaf1, 2, 7, 1, 2).r(INK.leaf1, 13, 7, 1, 2).r(INK.leaf1, 5, 6, 1, 3).r(INK.leaf1, 10, 6, 1, 3).r(INK.leaf3, 7, 2, 2, 3);
  return p.outline('#1f3a26');
}
function bush(): Pen {
  const p = new Pen(16, 16);
  p.e(INK.leaf1, 7.5, 12, 4, 2.4).e(INK.leaf2, 7, 11, 3, 1.6).r(INK.leaf3, 5, 10, 2);
  return p.outline('#2c4527');
}
function rock(snow: boolean): Pen {
  const p = new Pen(24, 20);
  for (let y = 0; y < 16; y++) {
    const k = Math.round(y * 0.62 + (y % 3 === 0 ? 1 : 0));
    p.r(INK.stone1, 12 - k, y + 2, 2 * k + 1).r(INK.stone2, 12 - k, y + 2, k + 1);
    if (y < (snow ? 9 : 4)) p.r(INK.snow, 12 - k, y + 2, k + 1).r('#c5d0d4', 12, y + 2, Math.max(1, k));
  }
  p.r(INK.stone3, 8, 10, 1, 4).r(INK.stone3, 6, 14, 2, 2).r('#5e574d', 14, 11, 1, 5).r('#5e574d', 17, 14, 1, 3);
  return p.outline('#4a4239');
}

function house(p: Pen, x: number, y: number, w: number, h: number, dome = false): void {
  p.r(INK.clay2, x, y, w, h).r(INK.clay1, x + w - 2, y, 2, h).r(INK.clay3, x, y, w, 1).r(INK.door, x + (w >> 1) - 1, y + h - 3, 2, 3);
  if (dome) { p.e(INK.tile1, x + (w >> 1), y - 1, w / 2 - 1, 2.6).e(INK.tile2, x + (w >> 1) - 1, y - 1, w / 2 - 2, 2).r(INK.tile3, x + (w >> 1) - 2, y - 2); p.r(INK.clay3, x, y, w, 1); }
}
function minaret(p: Pen, x: number, y: number, h: number): void {
  p.r(INK.clay2, x, y, 3, h).r(INK.clay1, x + 2, y, 1, h).r(INK.tile2, x, y + 3, 3).r(INK.tile2, x, y + 8, 3).r(INK.clay3, x - 1, y + 1, 5).r(INK.tile2, x, y - 2, 3, 3).r(INK.tile3, x, y - 2).r(INK.gold, x + 1, y - 4, 1, 2);
}
function field(p: Pen, x: number, y: number, w: number, h: number, crop: boolean): void {
  p.r(INK.soil1, x, y, w, h);
  for (let i = 0; i < h; i += 2) p.r(crop ? INK.crop : INK.soil2, x, y + i, w);
}

/** Shahar: 1 qishloq, 2 shaharcha, 3 shahar, 4 buyuk shahar */
function city(level: number, walls: boolean): Pen {
  const p = new Pen(64, 48);
  field(p, 3, 30, 10, 7, true);
  field(p, 50, 14, 10, 6, false);
  if (level > 1) { field(p, 48, 33, 11, 7, true); field(p, 5, 13, 9, 6, false); }
  const q = new Pen(64, 48);
  if (walls) {
    // Orqa devor
    q.r(INK.stone2, 15, 14, 34, 4).r(INK.stone3, 15, 13, 34, 1);
    for (let x = 15; x < 49; x += 3) q.r(INK.stone3, x, 12, 2, 1);
  }
  if (level >= 3) { house(q, 18, 17, 8, 6); house(q, 38, 17, 8, 6, true); }
  if (level === 4) { minaret(q, 26, 5, 17); minaret(q, 36, 5, 17); }
  if (level >= 2) {
    // Bosh bino: feruza gumbaz
    q.r(INK.clay2, 28, 16, 9, 10).r(INK.clay1, 35, 16, 2, 10).r(INK.clay3, 28, 16, 9, 1).r(INK.door, 31, 21, 3, 5).r(INK.tile2, 30, 19, 5, 1);
    q.e(INK.tile1, 32, 13, 4, 3.6).e(INK.tile2, 31, 13, 3, 3).r(INK.tile3, 29, 11, 2, 2).r(INK.gold, 32, 7, 1, 3);
  }
  house(q, 20, 25, 8, 6);
  house(q, 31, level > 1 ? 28 : 21, 9, 7, level === 1);
  if (level >= 2) { house(q, 40, 25, 7, 6); if (level === 2) minaret(q, 42, 11, 13); }
  if (level === 1) house(q, 24, 33, 6, 5);
  if (level >= 3) house(q, 22, 31, 6, 5, true);
  if (level >= 3 && !walls) { house(q, 14, 30, 7, 6); house(q, 45, 31, 7, 6, true); house(q, 33, 37, 8, 5); }
  if (walls) {
    q.r(INK.stone2, 14, 37, 36, 5).r(INK.stone1, 14, 41, 36, 1).r(INK.stone3, 14, 36, 36, 1);
    for (let x = 14; x < 50; x += 3) q.r(INK.stone3, x, 35, 2, 1);
    for (const x of [12, 47]) { q.r(INK.stone2, x, 31, 5, 12).r(INK.stone3, x, 30, 5, 1).r(INK.stone1, x + 4, 31, 1, 12); q.r(INK.stone2, x, 12, 5, 8).r(INK.stone3, x, 11, 5, 1).r(INK.stone1, x + 4, 12, 1, 8); }
    q.r(INK.stone3, 28, 33, 9, 10).r(INK.tile2, 29, 34, 7, 1).r(INK.door, 30, 37, 5, 6);
  }
  q.outline();
  p.g.drawImage(q.c, 0, 0);
  return p;
}

/** Xaroba: qulagan devor va gumbaz */
function ruin(): Pen {
  const p = new Pen(64, 48), q = new Pen(64, 48);
  p.e('#6f6350', 32, 31, 19, 8).e('#7d705a', 31, 30, 14, 5);
  q.r(INK.stone2, 20, 19, 4, 13).r(INK.stone1, 23, 19, 1, 13).r(INK.stone3, 20, 18, 2, 1).r(INK.stone2, 24, 25, 7, 7).r(INK.stone1, 24, 31, 7, 1).r(INK.stone3, 26, 24, 2, 1);
  q.r(INK.clay1, 34, 22, 10, 11).r(INK.door, 37, 27, 4, 6).r(INK.tile1, 34, 20, 4, 3).r(INK.tile2, 34, 20, 2, 1).r(INK.clay2, 34, 23, 3, 10).r(INK.stone2, 46, 28, 3, 5).r(INK.stone1, 15, 31, 4, 3).r(INK.stone2, 28, 35, 5, 2);
  q.outline();
  p.g.drawImage(q.c, 0, 0);
  return p;
}
/** Karvon: yukli tuya, sarbon davlat rangida */
function camel(color: number, step: number): Pen {
  const p = new Pen(20, 18), a = css(color), b = dim(color, 0.68);
  p.r('#b98a52', 4, 8, 10, 4).r('#d3a56a', 4, 7, 9, 2).r('#d3a56a', 6, 5, 3, 3).r('#b98a52', 14, 5, 2, 6).r('#d3a56a', 14, 3, 4, 2).r('#b98a52', 17, 4, 1, 1);
  p.r('#8d6538', 5 - step, 12, 1, 4).r('#8d6538', 7 + step, 12, 1, 4).r('#8d6538', 11 - step, 12, 1, 4).r('#8d6538', 13 + step, 12, 1, 4);
  p.r(a, 9, 5, 4, 5).r(b, 9, 9, 4, 1).r(INK.gold, 9, 7, 4, 1);
  return p.outline();
}
/** Nishon bayrog'i: buyruq berilgan joy */
function banner(): Pen {
  const p = new Pen(16, 22);
  p.r(INK.bark, 3, 1, 2, 19).r(INK.gold, 3, 0, 2, 1).r('#c9352a', 5, 2, 9, 7).r('#e35a45', 5, 2, 9, 2).r('#8f2019', 5, 8, 9, 1).r('#c9352a', 5, 9, 4, 1);
  return p.outline();
}
function alarm(): Pen {
  const p = new Pen(15, 15);
  p.e('#8f2019', 7, 7, 5.6, 5.6).e('#d23b2c', 7, 7, 4.6, 4.6).r('#fff3d6', 6, 3, 2, 5).r('#fff3d6', 6, 10, 2, 2);
  return p.outline();
}
function crown(): Pen {
  const p = new Pen(15, 11);
  p.r(INK.gold, 2, 6, 11, 3).r('#b87f22', 2, 8, 11, 1).r(INK.gold, 2, 3, 2, 3).r(INK.gold, 11, 3, 2, 3).r(INK.gold, 6, 2, 3, 4).r(INK.gold, 4, 5, 7, 1).r('#fff0b8', 2, 6, 11, 1).r(INK.tile2, 7, 7).r('#c9352a', 4, 7).r('#c9352a', 10, 7);
  return p.outline();
}
function pier(): Pen {
  const p = new Pen(20, 14);
  p.r(INK.wood, 1, 5, 18, 3).r(INK.clay1, 1, 5, 18, 1).r(INK.bark, 3, 8, 2, 4).r(INK.bark, 9, 8, 2, 4).r(INK.bark, 15, 8, 2, 4).r(INK.clay2, 4, 2, 3, 3).r(INK.clay1, 13, 3, 3, 2);
  return p.outline();
}
function bridge(): Pen {
  const p = new Pen(24, 14);
  p.r(INK.stone2, 1, 5, 22, 4).r(INK.stone3, 1, 4, 22, 1).r(INK.stone2, 4, 3, 16, 2).r(INK.stone3, 4, 2, 16, 1);
  for (const x of [2, 9, 16]) p.r(INK.stone1, x, 9, 3, 4);
  return p.outline();
}

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
function dim(c: number, k: number): string {
  return `rgb(${((c >> 16) * k) | 0},${(((c >> 8) & 255) * k) | 0},${((c & 255) * k) | 0})`;
}

/** Askar: kiyimi davlat rangida. kind: 0 nayzachi, 1 kamonchi, 2 otliq */
function soldier(color: number, kind: number, step: number): Pen {
  const p = new Pen(20, 20);
  const a = css(color), b = dim(color, 0.68);
  if (kind === 2) {
    const l = step ? 1 : 0;
    p.r('#6b4a30', 4, 10, 10, 4).r('#8a6340', 4, 10, 9, 2).r('#6b4a30', 13, 7, 3, 5).r('#8a6340', 14, 7, 3, 2).r(INK.line, 12, 7, 1, 3);
    p.r('#4d3421', 5 - l, 14, 1, 4).r('#4d3421', 7 + l, 14, 1, 4).r('#4d3421', 11 - l, 14, 1, 4).r('#4d3421', 13 + l, 14, 1, 4).r('#4d3421', 3, 10, 1, 4);
    p.r(a, 8, 5, 4, 6).r(b, 8, 9, 4, 2).r(INK.skin, 9, 3, 3, 2).r(INK.steel, 8, 1, 4, 2).r(INK.gold, 10, 0);
    p.r(INK.wood, 14, 1, 1, 9).r(INK.steel, 14, 0, 1, 2).r(b, 15, 2, 3, 2);
  } else {
    p.r(INK.door, 7 - step, 14, 2, 4).r(INK.door, 10 + step, 14, 2, 4);
    p.r(a, 6, 8, 7, 6).r(b, 6, 12, 7, 2).r(b, 11, 8, 2, 5).r(INK.gold, 6, 11, 7, 1);
    p.r(INK.skin, 8, 5, 4, 3).r(INK.steel, 7, 3, 5, 2).r(INK.steel2, 11, 3, 1, 2).r(INK.steel, 9, 1, 1, 2);
    if (kind === 0) p.r(INK.wood, 15, 3, 1, 14).r(INK.steel, 15, 1, 1, 3).r(INK.steel2, 14, 3).r(INK.wood, 2, 9, 4, 5).r(a, 3, 10, 2, 3);
    else p.r(INK.wood, 15, 6, 1, 7).r(INK.wood, 14, 5).r(INK.wood, 14, 13).r(INK.felt, 13, 6, 1, 7).r(INK.skin, 13, 9, 2, 1).r(INK.wood, 4, 7, 2, 5).r(INK.felt, 4, 6, 2, 1);
  }
  return p.outline();
}
function boat(color: number): Pen {
  const p = new Pen(28, 26);
  p.r(INK.wood, 3, 17, 22, 3).r(INK.bark, 5, 20, 18, 2).r(INK.clay1, 3, 16, 22, 1).r(INK.wood, 2, 14, 2, 3).r(INK.wood, 24, 13, 2, 4);
  p.r(INK.bark, 13, 2, 1, 14).r(INK.felt, 6, 4, 15, 9).r(INK.felt2, 6, 11, 15, 2).r(css(color), 11, 4, 5, 9).r(css(color), 13, 1, 4, 2);
  return p.outline();
}
function flag(): Pen {
  const p = new Pen(12, 16);
  p.r('#ffffff', 2, 1, 8, 5).r('#cfcfcf', 2, 5, 8, 1).r('#ffffff', 9, 2, 1, 2);
  return p;
}
function pole(): Pen { const p = new Pen(12, 16); p.r(INK.bark, 1, 0, 1, 15).r(INK.gold, 1, 0); return p; }
function dot(capital: boolean): Pen {
  const p = new Pen(11, 11);
  if (capital) p.r('#fff4cf', 5, 1, 1, 9).r('#fff4cf', 1, 5, 9, 1).r('#fff4cf', 3, 3, 5, 5).r(INK.gold, 4, 4, 3, 3);
  else p.e('#fff4cf', 5, 5, 2, 2).r(INK.clay1, 5, 5);
  return p.outline();
}
function smoke(): Pen { const p = new Pen(12, 12); p.e('#fff3d6', 6, 6, 4, 4).e('#f2c14e', 6, 6, 2.6, 2.6).e('#d9622b', 6, 6, 1.4, 1.4); return p; }
function swords(): Pen {
  const p = new Pen(15, 15);
  for (let i = 0; i < 9; i++) p.r(INK.steel, 3 + i, 2 + i, 2, 1).r(INK.steel, 11 - i, 2 + i, 2, 1);
  p.r(INK.gold, 9, 11, 3, 1).r(INK.gold, 4, 11, 3, 1).r(INK.wood, 11, 12, 2, 2).r(INK.wood, 3, 12, 2, 2);
  return p.outline();
}

export class Art {
  trees = [leafy(0).tex(), leafy(1).tex(), pine().tex(), palm().tex(), bush().tex()];
  rocks = [rock(false).tex(), rock(true).tex()];
  cities = [1, 2, 3, 4].map((l) => city(l, false).tex());
  walled = [1, 2, 3, 4].map((l) => city(l, true).tex());
  ruin = ruin().tex();
  banner = banner().tex();
  alarm = alarm().tex();
  crown = crown().tex();
  pier = pier().tex();
  bridge = bridge().tex();
  flag = flag().tex();
  pole = pole().tex();
  dots = [dot(false).tex(), dot(true).tex()];
  spark = smoke().tex();
  swords = swords().tex();
  private men = new Map<string, Texture[]>();
  soldier(color: number, kind: number): Texture[] {
    const key = `${color}/${kind}`;
    let t = this.men.get(key);
    if (!t) { t = [soldier(color, kind, 0).tex(), soldier(color, kind, 1).tex()]; this.men.set(key, t); }
    return t;
  }
  camel(color: number): Texture[] {
    const key = `c${color}`;
    let t = this.men.get(key);
    if (!t) { t = [camel(color, 0).tex(), camel(color, 1).tex()]; this.men.set(key, t); }
    return t;
  }
  boat(color: number): Texture {
    const key = `b${color}`;
    let t = this.men.get(key);
    if (!t) { t = [boat(color).tex()]; this.men.set(key, t); }
    return t[0];
  }
}
