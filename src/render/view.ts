import {
  Application, BitmapFontManager, BitmapText, BufferImageSource, Container, Geometry, Graphics, GraphicsContext, Mesh, Shader, Sprite, TextStyle, type Texture,
} from 'pixi.js';
import { T } from '../config';
import type { City } from '../sim/sim';
import { coastDistance, filled } from '../sim/worldgen';
import type { Client } from '../worker/client';
import type { AttackView, Frame, TraderView } from '../worker/protocol';
import type { Site } from '../sim/sites';
import { short, uiScale } from '../ui/scale';
import { L } from '../lang/lang';
import { T as TEXT } from '../ui/words';
import { numberAt, numberSpot, type Spot } from './namespot';
import { fragment, vertex } from './shader';
import { Art, PLACE, TOWN } from './sprites';

const CHUNK = 32;
const NAME_FONT = 'Aref Ruqaa', LABEL_FONT = 'Alegreya Sans';
/** Xaritadagi yozuv siyohi va oq yozuv atrofidagi hoshiya */
const INK = 0x1d2350, RING = 0x2a2348;
const NAME = 96, LABEL = 12; // shrift atlasidagi o'lcham
const TREE = 1 / 16; // yaqinda 1 katak = 16 rasm pikseli
/** Shu yaqinlikdan shahar belgi emas, haqiqiy uylar bilan chiziladi */
const CLOSE = 7.5;
const cellHash = (c: number, k: number): number => {
  let h = Math.imul(c ^ (k * 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

interface Man { s: Sprite; x: number; y: number; tx: number; ty: number; kind: number }
interface Squad { men: Man[]; label: BitmapText; color: number; ours: boolean; seen: number; cx: number; cy: number; lx: number; ly: number; /** o'yinchining hali qaytarilmagan qo'shini */ out: boolean }
interface NameTag { box: Container; letters: BitmapText[]; wide: number[]; half: number; bow: number; tb: number; tl: number; len: number; pop: BitmapText; folk: Graphics; spot: Spot | null; nx: number; ny: number; x: number; y: number; a: number; size: number; tx: number; ty: number; ta: number; ts: number; fresh: boolean; seen: number }
interface Fx { o: Container; t: number; life: number; kind: 'ring' | 'text' | 'cross'; x: number; y: number }
interface CityPic {
  box: Container; land: Sprite | null; landSig: string; hamlet: Sprite; rim: Sprite; ring: Sprite; core: Sprite; flag: Container; cloth: Sprite; label: BitmapText; count: BitmapText;
  siege: Sprite; pier: Sprite | null; bridge: Sprite | null; c: City; x: number; y: number;
}
interface SitePic { medal: Sprite; land: Sprite; name: BitmapText; gain: BitmapText; q: Site; x: number; y: number }
interface Walker { s: Sprite; x: number; y: number; tx: number; ty: number; seen: number; sea: boolean; owner: number }
export interface TapInfo { cell: number; x: number; y: number; right: boolean }
/** Tortilayotgan strelka. army: burilayotgan qo'shin (0: yangi qo'shin), from: boshlanish katagi, x va y: barmoq ekranda */
export interface Pull { army: number; from: number; x: number; y: number }
/** Strelka hozir qo'yib yuborilsa nima bo'ladi. cell < 0: hech narsa */
export interface PullAim { cell: number; text: string; tone: number }
/** Strelka tortsa bo'ladigan joyda sichqoncha ko'rinishi */
const PULL_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><path d="M4 24 17 11M9.5 6.5 22 6l-.5 12.5z" fill="#fff6dc" stroke="#1d2350" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M4 24 17 11M9.5 6.5 22 6l-.5 12.5z" fill="#fff6dc" stroke="#fff6dc" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>')}") 6 22, crosshair`;
/** Barmoq shuncha vaqt qimirlamay tursa, surish xaritani emas, strelkani tortadi */
const HOLD = 220;

/** Brauzer WebGL bermadi: xarita chizib bo'lmaydi, o'yinchiga sababi aytiladi */
export class NoWebgl extends Error {}
function webgl(): boolean {
  try {
    const c = document.createElement('canvas'), g = c.getContext('webgl2') ?? c.getContext('webgl');
    g?.getExtension('WEBGL_lose_context')?.loseContext(); // sinov uchun ochilgani xarita uchun joy band qilib turmasin
    return !!g;
  } catch { return false; }
}

export class MapView {
  readonly app = new Application();
  private root = new Container();
  private nature = new Container();
  private roadLayer = new Graphics();
  private seaLayer = new Graphics();
  private walkLayer = new Container();
  private markLayer = new Container();
  private townLayer = new Container();
  private cityLayer = new Container();
  private siteLayer = new Container();
  private arrowLayer = new Graphics();
  private unitLayer = new Container();
  private nameLayer = new Container();
  private cityText = new Container();
  private fxLayer = new Container();
  private art!: Art;
  private mesh: Mesh<Geometry, Shader> | null = null;
  private ownerSrc: BufferImageSource | null = null;
  private palSrc: BufferImageSource | null = null;
  private pal = new Uint8Array(256 * 2 * 4);
  private ownerDirty = false;
  private w = 0;
  private h = 0;
  private chunks = new Map<number, Container>();
  private squads = new Map<number, Squad>();
  private boats = new Map<number, { s: Sprite; label: BitmapText; x: number; y: number; tx: number; ty: number; seen: number; out: boolean }>();
  /** Xaritadagi "qaytarish" belgilari: o'yinchi yuborgan qo'shin va kemalar soni yonida turadi */
  private backs: { id: number; x: number; y: number }[] = [];
  private cities = new Map<number, CityPic>();
  private walkers = new Map<number, Walker>();
  private sites = new Map<number, SitePic>();
  private marks: Sprite[] = [];
  private posts = new Map<number, { s: Sprite; label: BitmapText }>();
  private flash = 0;
  /** Tanlangan shaharning savdo yo'llari (roads ro'yxatidagi raqamlar) */
  trail: number[] = [];
  private crown: Sprite | null = null;
  /** Sichqoncha ostidagi davlat: yeri yoritiladi */
  hover = 0;
  /** Menyu ochiq: xarita yaqindan ko'rinib, sekin siljiydi */
  menu = false;
  private drift = 0;
  private stage = 0;
  /** Menyu orqasida ko'rsatiladigan joy: atrofida quruqlik eng ko'p davlat */
  private busiest(): number {
    const { terrain, starts } = this.client.world!, { w, h } = this;
    const land = (c: number) => {
      let n = 0;
      for (let y = -80; y <= 80; y += 10) for (let x = -120; x <= 120; x += 10) {
        const X = (c % w) + x, Y = Math.floor(c / w) + y;
        if (X >= 0 && Y >= 0 && X < w && Y < h && terrain[Y * w + X]) n++;
      }
      return n;
    };
    let best = starts[0] ?? 0, top = -1;
    for (const c of starts) { const n = land(c); if (n > top) { top = n; best = c; } }
    return best;
  }

  /** Tanlash paytida ko'rsatiladigan kataklar: markaz va radius */
  pick: { cell: number; r: number; own: boolean } | null = null;
  private names = new Map<number, NameTag>();
  private fx: Fx[] = [];
  private stamp = 0;
  private time = 0;

  // Kamera: markaz (katakda) va masshtab (1 katak = nechta piksel)
  cam = { x: 0, y: 0, z: 1 };
  private goal = { x: 0, y: 0, z: 1 };
  private keys = new Set<string>();
  onTap: (t: TapInfo) => void = () => {};
  onHover: (cell: number, x: number, y: number) => void = () => {};
  /** Shu nuqtadan strelka tortsa bo'ladimi. hold: joyida bosib turilgan, ya'ni surish emasligi aniq */
  onGrab: (x: number, y: number, hold: boolean) => { army: number; from: number } | null = () => null;
  onAim: (p: Pull) => PullAim = () => ({ cell: -1, text: '', tone: 0 });
  onLoose: (p: Pull) => void = () => {};
  /** Strelka tortila boshladi yoki tugadi (qo'yib yuborildi, bekor bo'ldi) */
  onPull: (on: boolean) => void = () => {};
  private pulled = false;
  private pull: Pull | null = null;
  /** Bosilgan joydan tortilishi mumkin bo'lgan strelka: surish boshlanguncha kutib turadi */
  private grab: { army: number; from: number } | null = null;
  private pullText: BitmapText | null = null;
  get pulling(): boolean { return !!this.pull; }
  /** Strelka bekor qilinadi, buyruq ketmaydi */
  drop(): void { this.pull = this.grab = null; }
  ready = false;
  /** Oyna kattaligi: 1 = 1280 x 720 */
  unit = 1;
  private dead = false;

  constructor(private client: Client) {}

  async init(host: HTMLElement): Promise<void> {
    if (!webgl()) throw new NoWebgl();
    await Promise.all([document.fonts.load(`400 48px "${NAME_FONT}"`), document.fonts.load(`700 24px "${LABEL_FONT}"`)]);
    // Mayda yozuv tiniq chiqishi uchun atlas ekran pikselida chiziladi
    BitmapFontManager.defaultOptions.resolution = Math.min(4, (window.devicePixelRatio || 1) * uiScale());
    await this.app.init({
      resizeTo: host, preference: 'webgl', antialias: false, background: '#f8e8dc', roundPixels: false,
      resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, powerPreference: 'high-performance',
    });
    if (this.dead) { this.app.destroy(true); return; }
    host.appendChild(this.app.canvas);
    // Xarita ramkasi menyuda va o'yinda har xil: o'lchami o'zgarsa, surat ham shunga moslanadi
    const frame = new ResizeObserver(() => { this.app.resize(); if (!this.menu && !this.client.frame?.started) this.fit(); });
    frame.observe(host);
    this.off.push(() => frame.disconnect());
    this.art = new Art();
    this.root.addChild(this.roadLayer, this.townLayer, this.nature, this.seaLayer, this.walkLayer, this.siteLayer, this.cityLayer, this.arrowLayer, this.unitLayer, this.nameLayer, this.cityText, this.markLayer, this.fxLayer);
    this.app.stage.addChild(this.root);
    this.app.stage.eventMode = 'none';
    this.controls(this.app.canvas);
    this.app.ticker.add((t) => this.tick(Math.min(0.1, t.deltaMS / 1000)));
    this.ready = true;
    if (this.client.world) this.setWorld();
    if (this.client.opt) this.begin();
  }

  destroy(): void {
    this.dead = true;
    if (!this.ready) return;
    this.off.forEach((f) => f());
    this.app.destroy(true, { children: true });
  }

  // ---------- Dunyo ----------

  setWorld(): void {
    const wd = this.client.world;
    if (!wd || !this.ready) return;
    const same = this.w === wd.w && this.h === wd.h;
    this.clear();
    const { w, h } = wd;
    this.w = w;
    this.h = h;
    const dist = coastDistance(filled(wd.terrain, w, h), w, h);
    const px = new Uint8Array(w * h * 2);
    for (let i = 0; i < w * h; i++) { px[i * 2] = wd.terrain[i] * 16; px[i * 2 + 1] = dist[i]; }
    const src = (resource: Uint8Array, width: number, height: number, format: 'rgba8unorm' | 'rg8unorm' | 'r8unorm', scaleMode: 'nearest' | 'linear' = 'nearest') =>
      new BufferImageSource({ resource, width, height, format, scaleMode, alphaMode: 'no-premultiply-alpha', autoGenerateMipmaps: false });
    this.ownerSrc = src(this.client.owner, w, h, 'r8unorm');
    this.pal.fill(0);
    this.palSrc = src(this.pal, 256, 2, 'rgba8unorm');
    const P = 900;
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([-P, -P, w + P, -P, w + P, h + P, -P, h + P]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    const shader = Shader.from({
      gl: { vertex, fragment },
      resources: {
        uTerrain: src(px, w, h, 'rg8unorm'), uRelief: src(wd.relief, w, h, 'rg8unorm', 'linear'), uOwner: this.ownerSrc, uPalette: this.palSrc,
        map: {
          uSize: { value: new Float32Array([w, h]), type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' }, uUnit: { value: 1, type: 'f32' },
          uTime: { value: 0, type: 'f32' }, uPlay: { value: 0, type: 'f32' },
          uHover: { value: 0, type: 'f32' }, uPick: { value: new Float32Array(4), type: 'vec4<f32>' }, uFlash: { value: 0, type: 'f32' }, uRelate: { value: 0, type: 'f32' },
        },
      },
    });
    this.mesh = new Mesh({ geometry, shader });
    this.root.addChildAt(this.mesh, 0);
    if (!same) this.fit(true);
    this.drift = 0;
    this.stage = this.busiest();
  }

  private clear(): void {
    this.mesh?.destroy();
    this.mesh = null;
    this.dropNature();
    this.wipe();
  }

  private wipe(): void {
    for (const m of [this.squads, this.boats, this.cities, this.names, this.walkers, this.posts, this.sites]) m.clear();
    for (const l of [this.townLayer, this.siteLayer, this.cityLayer, this.unitLayer, this.nameLayer, this.cityText, this.fxLayer, this.walkLayer, this.markLayer]) l.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.fx = [];
    this.marks = [];
    this.crown = null;
    this.drop();
    this.pullText = null;
    this.arrowLayer.clear();
    this.roadLayer.clear();
    this.seaLayer.clear();
    this.hover = 0;
    this.pick = null;
    this.relSig = '';
  }

  /** Butun dunyo. Tor ekranga sig'masa, x ustuni o'rtaga olinadi */
  fit(now = false, x = this.w / 2): void {
    const z = Math.max(this.minZoom() * 1.02, (this.app.screen.height / this.h) * 0.62), half = this.app.screen.width / 2 / z;
    this.goal = { x: half * 2 >= this.w ? this.w / 2 : Math.max(half, Math.min(this.w - half, x)), y: this.h / 2, z };
    if (now) this.cam = { ...this.goal };
  }
  private minZoom(): number { return Math.min(this.app.screen.width / this.w, this.app.screen.height / this.h) * 0.92; }
  /** z: 1280 x 720 oynadagi masshtab, katta oynada shunga mos kattalashadi */
  focus(cell: number, z = 4.2): void { this.goal = { x: cell % this.w, y: Math.floor(cell / this.w), z: z * this.unit }; }
  /** Butun yerimizni ekranga sig'diradi va bir necha marta yoritadi */
  home(): void {
    const { owner, player } = this.client, { w, h } = this;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (owner[y * w + x] === player) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
    if (x1 < x0) return;
    const s = this.app.screen;
    this.goal = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(5 * this.unit, (s.width * 0.6) / (x1 - x0 + 20), (s.height * 0.62) / (y1 - y0 + 20)) };
    this.flash = 2.4;
  }
  /** Ekranda ko'rinayotgan to'rtburchak, katakda */
  window(): [number, number, number, number] {
    const s = this.app.screen, { x, y, z } = this.cam;
    return [x - s.width / 2 / z, y - s.height / 2 / z, s.width / z, s.height / z];
  }
  jump(x: number, y: number): void { this.goal = { ...this.goal, x, y }; }
  get near(): number { return this.cam.z / this.unit; }

  begin(): void {
    if (!this.ownerSrc) return;
    this.wipe();
    this.ownerSrc.resource = this.client.owner;
    this.ownerDirty = true;
    this.paint();
    if (this.client.frame) this.apply(this.client.frame);
  }

  private relSig = '';
  private recolor = false;
  private paint(): void {
    const { nations, player, frame, live } = this.client;
    const lord = (id: number) => live[id]?.lord ?? 0;
    const c = this.client, plain = !c.colorful && !c.demo && !!frame?.started;
    const sig = `${plain}|${nations.map((n) => c.relation(n.id)[0]).join('')}|${live.map((n) => n.lord || '').join()}`;
    if (sig === this.relSig && this.pal[player * 4 + 3]) return;
    this.relSig = sig;
    this.recolor = true;
    for (const n of nations) {
      const l = lord(n.id), k = l ? nations[l].color : n.color, shade = c.shade(n.id);
      // Rangli ko'rinishda bo'ysungan davlat hukmdorining ochroq rangida
      const mix = (sh: number) => { const a = (n.color >> sh) & 255, b = (k >> sh) & 255; return plain ? (shade >> sh) & 255 : l ? Math.round((a * 0.4 + b * 0.6) * 0.84 + 36) : a; };
      this.pal.set([mix(16), mix(8), mix(0), 255], n.id * 4);
      const r = c.relation(n.id), rel = r === 'me' ? 1 : r === 'foe' ? 2 : r === 'none' ? 0 : 3;
      this.pal.set([n.id ? rel : 0, n.minor && !l && !rel ? 255 : 0, 0, 255], (256 + n.id) * 4);
    }
    this.palSrc?.update();
  }

  // ---------- Yangi kadr ----------

  apply(f: Frame): void {
    if (!this.ownerSrc) return;
    if (f.cells.length) this.ownerDirty = true;
    this.paint();
    this.stamp++;
    for (const a of f.attacks) this.squad(a);
    for (const [id, q] of this.squads) if (q.seen !== this.stamp) {
      for (const m of q.men) m.s.destroy();
      q.label.destroy();
      this.squads.delete(id);
    }
    for (const b of f.boats) {
      let v = this.boats.get(b.id);
      if (!v) {
        const s = new Sprite(this.art.boat(this.client.shade(b.from)));
        s.anchor.set(0.5, 0.8);
        const label = this.text(0xffffff);
        this.unitLayer.addChild(s);
        this.nameLayer.addChild(label);
        v = { s, label, x: b.x, y: b.y, tx: b.x, ty: b.y, seen: 0, out: false };
        this.boats.set(b.id, v);
      }
      v.seen = this.stamp;
      v.tx = b.x + 0.5;
      v.ty = b.y + 0.5;
      if (Math.abs(b.tx - b.x) > 0.5) v.s.scale.x = Math.abs(v.s.scale.x) * (b.tx < b.x ? -1 : 1);
      v.label.text = b.from === this.client.player ? short(b.troops) : '';
      v.label.alpha = b.back ? 0.65 : 1;
      v.out = b.from === this.client.player && !b.back;
    }
    for (const [id, v] of this.boats) if (v.seen !== this.stamp) { v.s.destroy(); v.label.destroy(); this.boats.delete(id); }
    if (this.recolor) { this.recolor = false; if (this.client.cities.length) this.setCities(); }
    this.setMarks(f);
    this.setTraders(f.traders);
    this.setSites(f.sites);
    if (f.roads) this.setRoads();
    this.setSeaLines(f);
    if (f.cities) this.setCities();
    if (f.labels) this.setNames();
    for (const e of f.events) {
      if (e.k === 'battle' && (e.from === this.client.player || e.to === this.client.player)) {
        const gone = e.from === this.client.player ? e.killed : e.lost;
        if (gone > 0) this.floatText(e.cell, L(`${short(gone)} dushman yengildi`, `${short(gone)} ${gone < 1.5 ? 'enemy' : 'enemies'} defeated`), 0xffffff);
        this.addFx(new Sprite({ texture: this.art.cross, anchor: 0.5 }), e.cell, 5, 'cross', 0);
      } else if (e.k === 'trade') this.coin(e.cell, e.gold);
    }
  }

  /** Ikki umumiy uslub: Pixi har uslub uchun bitta shrift atlasi yasaydi */
  private ink = new TextStyle({ fontFamily: NAME_FONT, fontSize: NAME, fill: 0xffffff });
  private outlined = new TextStyle({ fontFamily: LABEL_FONT, fontWeight: '700', fontSize: LABEL * 1.14, letterSpacing: 0.35, fill: 0xffffff, stroke: { color: RING, width: 3, join: 'round' } });
  private sum = new TextStyle({ fontFamily: LABEL_FONT, fontWeight: '700', fontSize: 40, fill: 0xffffff });
  private text(tint: number, style = this.outlined): BitmapText {
    const t = new BitmapText({ text: '', style });
    t.anchor.set(0.5);
    t.tint = tint;
    return t;
  }

  private squad(a: AttackView): void {
    const color = this.client.shade(a.from);
    let q = this.squads.get(a.id);
    if (!q) {
      const label = this.text(0xffffff);
      this.nameLayer.addChild(label);
      q = { men: [], label, color, ours: false, seen: 0, cx: 0, cy: 0, lx: -1, ly: 0, out: false };
      this.squads.set(a.id, q);
    }
    q.seen = this.stamp;
    q.color = color;
    q.ours = a.from === this.client.player || a.to === this.client.player;
    q.out = a.from === this.client.player && !a.home;
    q.label.alpha = a.home ? 0.65 : 1;
    if (!a.pts.length) return;
    const mine = a.from === this.client.player || a.to === this.client.player;
    const want = Math.max(2, Math.min(mine ? 32 : 14, Math.ceil(Math.sqrt(a.troops) / 4), a.pts.length));
    while (q.men.length > want) q.men.pop()!.s.destroy();
    const free = a.pts.map((c) => ({ x: (c % this.w) + 0.5, y: Math.floor(c / this.w) + 0.5, used: false }));
    // Har askar o'ziga eng yaqin nuqtaga boradi, shunda front silliq siljiydi
    const nearest = (x: number, y: number) => {
      let best = free[0], bd = 1e12;
      for (const p of free) {
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) + (p.used ? 1e6 : 0);
        if (d < bd) { bd = d; best = p; }
      }
      best.used = true;
      return best;
    };
    // Yo'ldagi karvonda har kim o'z o'rnida yuradi, frontda esa eng yaqin nuqtaga boradi
    q.men.forEach((m, i) => { const p = a.walk === undefined ? nearest(m.x, m.y) : free[Math.min(i, free.length - 1)]; p.used = true; m.tx = p.x; m.ty = p.y; });
    while (q.men.length < want) {
      const p = free.find((k) => !k.used) ?? free[0];
      p.used = true;
      const kind = q.men.length % 5 === 4 ? 2 : q.men.length % 3 === 1 ? 1 : 0;
      const s = new Sprite(this.art.soldier(color, kind)[0]);
      s.anchor.set(0.5, 0.9);
      this.unitLayer.addChild(s);
      q.men.push({ s, x: p.x, y: p.y, tx: p.x, ty: p.y, kind });
    }
    let sx = 0, sy = 0;
    for (const m of q.men) { sx += m.tx; sy += m.ty; }
    // Belgi front markaziga eng yaqin askarning tepasida turadi
    let bd = 1e12;
    for (const m of q.men) {
      const d = (m.tx - sx / q.men.length) ** 2 + (m.ty - sy / q.men.length) ** 2;
      if (d < bd) { bd = d; q.cx = m.tx; q.cy = m.ty; }
    }
    q.label.text = mine ? short(a.troops) : '';
    q.label.tint = a.from === this.client.player ? (a.cut ? 0xffd24d : 0xffffff) : 0xf0a596;
  }

  /** Nishonlar, oq bayroqlar va bizga hujum bo'layotgan joy belgilari */
  private setMarks(f: Frame): void {
    const me = this.client.player;
    let i = 0;
    const put = (tex: Texture, x: number, y: number, pole = false) => {
      let s = this.marks[i++];
      if (!s) { s = new Sprite(); this.markLayer.addChild(s); this.marks.push(s); }
      s.texture = tex;
      s.anchor.set(pole ? 0.16 : 0.5, pole ? 0.96 : 0.5);
      s.position.set(x + 0.5, y + 0.5);
      s.visible = true;
    };
    for (const a of f.attacks) {
      if (a.home) continue;
      if (a.from === me) put(this.art.target, a.tx, a.ty);
      else if (a.to === me && a.troops > 20) put(this.art.alarm, a.x, a.y);
    }
    for (const p of f.plots) put(this.art.alarm, p.cell % this.w, Math.floor(p.cell / this.w));
    for (const o of f.offers) if (o.kind === 'submit') {
      const l = this.client.labels.find((q) => q.n === o.from);
      if (l) put(this.art.white, l.x, l.y - 3, true);
    }
    for (; i < this.marks.length; i++) this.marks[i].visible = false;
    const live = new Set(f.posts.map((p) => p.id));
    for (const p of f.posts) {
      let v = this.posts.get(p.id);
      if (!v) {
        v = { s: new Sprite({ texture: this.art.post, anchor: 0.5 }), label: this.text(0xffffff) };
        this.markLayer.addChild(v.s, v.label);
        this.posts.set(p.id, v);
      }
      v.s.position.set((p.cell % this.w) + 0.5, Math.floor(p.cell / this.w) + 0.5);
      v.label.text = short(p.troops);
    }
    for (const [id, v] of this.posts) if (!live.has(id)) { v.s.destroy(); v.label.destroy(); this.posts.delete(id); }
  }

  private setTraders(list: TraderView[]): void {
    for (const t of list) {
      let v = this.walkers.get(t.id);
      if (!v) {
        const s = new Sprite(t.sea ? this.art.boat(this.client.shade(t.owner)) : this.art.cart(this.client.shade(t.owner))[0]);
        s.anchor.set(0.5, 0.85);
        this.walkLayer.addChild(s);
        v = { s, x: t.x, y: t.y, tx: t.x, ty: t.y, seen: 0, sea: t.sea, owner: t.owner };
        this.walkers.set(t.id, v);
      }
      v.seen = this.stamp;
      v.tx = t.x;
      v.ty = t.y;
      if (Math.abs(t.dx) > 0.5) v.s.scale.x = Math.abs(v.s.scale.x) * (t.dx < 0 ? -1 : 1);
    }
    for (const [id, v] of this.walkers) if (v.seen !== this.stamp) { v.s.destroy(); this.walkers.delete(id); }
  }

  /** Karvon yo'llari: yaqinda tosh yotqizilgan so'qmoq, uzoqda ingichka chiziq */
  private roadNear: boolean | null = null;
  private setRoads(): void {
    const near = this.near > CLOSE - 1, g = this.roadLayer.clear();
    this.roadNear = near;
    const lines = this.client.roads.filter((r) => !r.sea).map((r) => bend(points(r.path)));
    const draw = (p: { x: number; y: number }[]) => p.forEach((q, i) => { if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
    if (!lines.length) return;
    if (!near) { lines.forEach(draw); g.stroke({ width: 0.22, color: 0x6b4a34, alpha: 0.42, join: 'round' }); return; }
    lines.forEach(draw);
    g.stroke({ width: 0.52, color: 0x938a5c, alpha: 0.7, join: 'round', cap: 'round' });
    for (const p of lines) for (let i = 0, run = 0; i + 1 < p.length; i++) {
      const dx = p[i + 1].x - p[i].x, dy = p[i + 1].y - p[i].y, L = Math.hypot(dx, dy) || 1;
      for (; run < L; run += 0.62) { const k = run / L; g.moveTo(p[i].x + dx * k, p[i].y + dy * k).lineTo(p[i].x + dx * Math.min(1, k + 0.36 / L), p[i].y + dy * Math.min(1, k + 0.36 / L)); }
      run -= L;
    }
    g.stroke({ width: 0.36, color: 0xaf9f74, alpha: 0.9 });
  }

  private setSeaLines(f: Frame): void {
    const g = this.seaLayer.clear(), w = this.w, px = this.unit / this.cam.z;
    const draw = (p: number[]) => p.forEach((c, i) => { const x = (c % w) + 0.5, y = Math.floor(c / w) + 0.5; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    let n = 0;
    for (const r of this.client.roads) if (r.mine) { bend(points(r.path)).forEach((q, i) => { if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); n++; }
    if (n) g.stroke({ width: 0.9 * px, color: 0xe6ecf0, alpha: 0.3 });
    n = 0;
    for (const i of this.trail) { const r = this.client.roads[i]; if (r) { bend(points(r.path)).forEach((q, k) => { if (k) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); n++; } }
    if (n) g.stroke({ width: 4 * px, color: 0x2a1f12, alpha: 0.75, join: 'round', cap: 'round' });
    for (const i of n ? this.trail : []) { const r = this.client.roads[i]; if (r) bend(points(r.path)).forEach((q, k) => { if (k) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); }
    if (n) g.stroke({ width: 1.8 * px, color: 0xfff6dc, join: 'round', cap: 'round' });
    n = 0;
    for (const b of f.boats) if (b.route && b.route.length > 1) { draw(b.route); n++; }
    if (n) g.stroke({ width: 1.6 * px, color: 0xffffff, alpha: 0.85 });
  }

  private setCities(): void {
    let fresh = false;
    for (const c of this.client.cities) {
      let v = this.cities.get(c.cell);
      if (!v) {
        fresh = true;
        const box = new Container(), flag = new Container(), cloth = new Sprite(this.art.flag), siege = new Sprite(this.art.swords);
        const pic = (tex: Texture) => { const q = new Sprite(tex); q.anchor.set(0.5); return q; };
        const hamlet = pic(this.art.hamlets[c.cell % 3]), rim = pic(this.art.dots.rim), ring = pic(this.art.dots.face), core = pic(this.art.dots.core);
        siege.anchor.set(0.5);
        flag.addChild(cloth, new Sprite(this.art.pole));
        const label = this.text(0xffffff), count = this.text(0xffffff);
        box.addChild(hamlet, rim, ring, core, flag);
        this.cityLayer.addChild(box);
        this.cityText.addChild(label, count, siege);
        v = { box, land: null, landSig: '', hamlet, rim, ring, core, flag, cloth, label, count, siege, pier: null, bridge: null, c, x: (c.cell % this.w) + 0.5, y: Math.floor(c.cell / this.w) + 0.5 };
        this.cities.set(c.cell, v);
      }
      v.c = c;
      v.cloth.tint = this.client.shade(c.owner);
      v.rim.tint = dark(this.client.shade(c.owner));
      if (v.label.text !== c.name) v.label.text = c.name;
      const pop = c.ruin ? L('xaroba', 'ruins') : short(c.pop);
      if (v.count.text !== pop) v.count.text = pop;
      const now = this.client.frame?.time ?? 0;
      const extra = (at: number | undefined, cell: number, old: Sprite | null, tex: Texture): Sprite | null => {
        const on = at !== undefined && at <= now && cell >= 0;
        if (on && !old) {
          const s = new Sprite(tex);
          s.anchor.set(0.5);
          s.position.set((cell % this.w) + 0.5, Math.floor(cell / this.w) + 0.5);
          s.scale.set(TREE);
          this.townLayer.addChild(s);
          return s;
        }
        if (!on && old) old.destroy();
        return on ? old : null;
      };
      v.pier = extra(c.b.port, c.sea, v.pier, this.art.pier);
      v.bridge = extra(c.b.bridge, c.river, v.bridge, this.art.bridge);
    }
    if (fresh) this.dropNature();
  }

  /** Noyob joylar: uzoqda medal, yaqinda haqiqiy rasm */
  private setSites(list: Site[]): void {
    if (this.client.demo) return;
    for (const q of list) {
      let v = this.sites.get(q.cell);
      if (!v) {
        const x = (q.cell % this.w) + 0.5, y = Math.floor(q.cell / this.w) + 0.5;
        v = { medal: new Sprite({ texture: this.art.medals[q.kind][0], anchor: 0.5 }), land: new Sprite({ texture: this.art.place(q.kind), anchor: 0.5 }), name: this.text(0xfff6e4), gain: this.text(0xd6ffb8), q, x, y };
        v.medal.position.set(x, y);
        v.land.position.set(x, y);
        v.land.scale.set(TREE);
        this.townLayer.addChild(v.land);
        this.siteLayer.addChild(v.medal);
        this.cityText.addChild(v.name, v.gain);
        this.sites.set(q.cell, v);
        this.dropNature();
      }
      const [name, gain] = TEXT.SITE_TEXT[q.kind];
      if (v.name.text !== name) { v.name.text = name; v.gain.text = gain; }
      v.q = q;
      v.medal.texture = this.art.medals[q.kind][q.owner && q.owner === this.client.player ? 1 : 0];
    }
  }

  /** Joylarni chizadi va yozuvi egallagan to'rtburchaklarni qaytaradi: shahar yozuvi ustiga tushmasin */
  private updateSites(z: number, close: boolean): number[][] {
    const Z = this.near, U = this.unit, px = U / z, boxes: number[][] = [], picking = !this.client.frame?.started;
    for (const v of this.sites.values()) {
      const mine = v.q.owner > 0 && v.q.owner === this.client.player, big = v.q.kind === 'wonder' ? 1.25 : 1;
      const size = (Z < 2.4 && !picking ? 0.72 : 1) * big, half = close ? PLACE / 32 : 14 * size * px;
      v.land.visible = close;
      v.medal.visible = !close;
      v.medal.scale.set(size * px * (mine ? 1 + 0.03 * Math.sin(this.time * 2.4) : 1));
      v.name.visible = picking || Z > 2.8;
      v.gain.visible = picking || Z > 3.4;
      const top = v.y + half + 6 * px, k = ((picking ? 10.5 : 11.5) / LABEL) * px;
      v.name.scale.set(k);
      v.gain.scale.set(k * 0.95);
      v.name.position.set(v.x, top);
      v.gain.position.set(v.x, top + 12 * px);
      const wide = v.name.visible ? Math.max(v.name.width, v.gain.width) / 2 : half;
      boxes.push([v.x - Math.max(half, wide), v.y - half, v.x + Math.max(half, wide), v.name.visible ? top + 18 * px : v.y + half]);
    }
    return boxes;
  }

  private setNames(): void {
    const count = new Map<number, number>();
    const { labels, nations, live } = this.client;
    const seen = ++this.nameStamp;
    let top = 0;
    for (const n of live) if (n.alive && !nations[n.id].minor && n.cells > (live[top]?.cells ?? 0)) top = n.id;
    this.leader = top;
    for (const l of labels) {
      // Yeri bo'linib ketgan davlatning har bo'lagida o'z yozuvi bor
      if (count.has(l.n) && !this.client.colorful && !['me', 'foe'].includes(this.client.relation(l.n))) continue;
      const part = count.get(l.n) ?? 0, key = l.n + part * 1000;
      count.set(l.n, part + 1);
      let v = this.names.get(key);
      if (!v) {
        const box = new Container(), pop = this.text(INK, this.sum), folk = new Graphics(this.folk);
        // Har harf alohida: nom yerning egilishiga qarab yoy bo'ylab yoziladi
        const letters = [...nations[l.n].name].map((ch) => { const t = this.text(INK, this.ink); t.text = ch; return t; });
        const wide = letters.map((t) => (t.text === ' ' ? 0.3 : t.width / NAME));
        box.addChild(...letters, pop, folk);
        this.nameLayer.addChild(box);
        v = { box, letters, wide, half: 0, bow: 0, tb: 0, tl: 0, len: 0, pop, folk, spot: null, nx: 0, ny: 0, x: l.x, y: l.y, a: l.angle, size: 0, tx: 0, ty: 0, ta: 0, ts: 0, fresh: true, seen: 0 };
        this.names.set(key, v);
      }
      v.seen = seen;
      const wide = v.wide.reduce((a, b) => a + b, 0); // 1 birlik balandlikdagi eni
      v.tx = l.x;
      v.ty = l.y;
      v.ta = l.angle;
      v.tb = l.bow;
      v.ts = Math.min((l.len * 0.86) / wide, l.thick * 0.62);
      v.tl = Math.min(l.len * 0.8, wide * v.ts * 2.3);
      // Son faqat eng katta bo'lakda va faqat o'z yerida: begona yerda tursa, o'sha davlatniki deb o'qiladi
      v.pop.text = part ? '' : short(live[l.n].pop);
      const shape = { x: l.x, y: l.y, a: l.angle, size: v.ts, bow: v.tb, half: Math.max(wide * v.ts, v.tl) / 2 };
      v.spot = part ? null : numberSpot(this.client.owner, this.w, this.h, l.n, shape, v.pop.width / v.pop.scale.x / 40 + 0.9, v.spot);
      if (v.fresh) { v.fresh = false; v.x = l.x; v.y = l.y; v.a = l.angle; v.size = v.ts; v.bow = v.tb; v.len = v.tl; [v.nx, v.ny] = v.spot ? numberAt(shape, v.spot, v.ts * 0.4) : [0, 0]; }
    }
    for (const [id, v] of this.names) if (v.seen !== seen) { v.box.destroy({ children: true }); this.names.delete(id); }
  }
  private leader = 0;

  /** Til almashdi: xaritadagi hamma nom va yozuv yangi tilda qayta teriladi */
  relang(): void {
    const f = this.client.frame;
    if (!f || !this.client.nations.length) return;
    for (const v of this.names.values()) v.box.destroy({ children: true });
    this.names.clear();
    this.setSites(f.sites);
    this.setCities();
    this.setNames();
  }
  private folk = new GraphicsContext().circle(-0.3, -0.17, 0.17).moveTo(-0.6, 0.36).arc(-0.3, 0.36, 0.3, Math.PI, 0).closePath().fill(INK);
  private nameStamp = 0;

  // ---------- Effektlar ----------

  ring(cell: number, color: number): void {
    for (let i = 0; i < 10; i++) {
      const s = new Sprite(this.art.spark);
      s.anchor.set(0.5);
      s.tint = color;
      this.addFx(s, cell, 0.55, 'ring', (i / 10) * Math.PI * 2);
    }
  }
  floatText(cell: number, text: string, tint: number): void {
    const t = this.text(tint);
    t.text = text;
    this.addFx(t, cell, 2.2, 'text', 0);
  }
  /** Karvon keltirgan oltin: tangali qora yorliq */
  private coin(cell: number, gold: number): void {
    const box = new Container(), t = this.text(0xffe2a0), c = new Sprite({ texture: this.art.coin, anchor: 0.5 });
    t.text = `+${gold}`;
    const w = t.width + 26;
    t.x = 8;
    c.x = -t.width / 2 - 1;
    box.addChild(new Graphics().roundRect(-w / 2, -10, w, 20, 5).fill({ color: INK, alpha: 0.92 }), c, t);
    this.addFx(box, cell, 2.6, 'text', 0);
  }
  private addFx(o: Container, cell: number, life: number, kind: Fx['kind'], a: number): void {
    o.rotation = 0;
    (o as Container & { dir: number }).dir = a;
    this.fxLayer.addChild(o);
    this.fx.push({ o, t: 0, life, kind, x: (cell % this.w) + 0.5, y: Math.floor(cell / this.w) + 0.5 });
  }

  // ---------- Tabiat: faqat ko'rinayotgan bo'laklar ----------

  private dropNature(): void {
    for (const c of this.chunks.values()) c.destroy({ children: true });
    this.chunks.clear();
  }

  private chunk(cx: number, cy: number): Container {
    const box = new Container({ isRenderGroup: false });
    const wd = this.client.world!, t = wd.terrain, { w, h } = this;
    const near = [...this.client.cities, ...(this.client.frame?.sites ?? [])].filter((c) => Math.abs((c.cell % w) - (cx + 0.5) * CHUNK) < 32 && Math.abs(Math.floor(c.cell / w) - (cy + 0.5) * CHUNK) < 32);
    const put = (tex: Texture, x: number, y: number) => {
      const s = new Sprite(tex);
      s.anchor.set(0.5, 0.8);
      s.position.set(x, y);
      s.scale.set(TREE);
      s.zIndex = y;
      box.addChild(s);
    };
    const wood = (c: number) => t[c] === T.FOREST;
    for (let y = cy * CHUNK; y < Math.min(h, (cy + 1) * CHUNK); y++) for (let x = cx * CHUNK; x < Math.min(w, (cx + 1) * CHUNK); x++) {
      const c = y * w + x, k = t[c];
      if (!k || k === T.RIVER) continue;
      const a = cellHash(c, 1), v = cellHash(c, 4);
      const thick = k === T.FOREST && x > 1 && y > 1 && x < w - 2 && y < h - 2 && wood(c - 1) && wood(c + 1) && wood(c - w) && wood(c + w);
      const p = k === T.FOREST ? (thick ? 0.52 : 0.42) : k === T.SWAMP ? 0.14 : k === T.GRASS ? 0.022 : k === T.STEPPE ? 0.012 : k === T.DESERT ? 0.004 : 0.05;
      if (a > p) continue;
      if (near.some((q) => Math.abs((q.cell % w) - x) < 5 && Math.abs(Math.floor(q.cell / w) - y) < 4.5)) continue;
      const jx = x + 0.2 + cellHash(c, 2) * 0.6, jy = y + 0.3 + cellHash(c, 3) * 0.6, pick = <X,>(l: X[]) => l[Math.floor(v * l.length)];
      if (k === T.MOUNTAIN || k === T.SNOW) put(k === T.SNOW ? this.art.rocks[2] : this.art.rocks[v > 0.5 ? 1 : 0], jx, jy);
      else if (k === T.FOREST) put(thick && a < 0.19 ? pick(this.art.grove) : v > 0.88 ? pick(this.art.teal) : pick(this.art.small), jx, jy);
      else put(k === T.GRASS && v < 0.35 ? this.art.small[c % 4] : pick(this.art.lone), jx, jy);
    }
    box.children.sort((a, b) => a.y - b.y);
    return box;
  }

  private updateNature(): void {
    const z = this.cam.z, Z = this.near, show = Z > 6.5;
    this.nature.visible = show;
    if (!show) return;
    this.nature.alpha = Math.min(1, (Z - 6.5) / 1.5);
    const s = this.app.screen;
    const x0 = Math.max(0, Math.floor((this.cam.x - s.width / 2 / z - 2) / CHUNK)), x1 = Math.min(Math.ceil(this.w / CHUNK) - 1, Math.floor((this.cam.x + s.width / 2 / z + 2) / CHUNK));
    const y0 = Math.max(0, Math.floor((this.cam.y - s.height / 2 / z - 2) / CHUNK)), y1 = Math.min(Math.ceil(this.h / CHUNK) - 1, Math.floor((this.cam.y + s.height / 2 / z + 3) / CHUNK));
    let made = 0;
    for (const [k, c] of this.chunks) {
      const cx = k % 1000, cy = Math.floor(k / 1000);
      c.visible = cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
      if (!c.visible && this.chunks.size > 90) { c.destroy({ children: true }); this.chunks.delete(k); }
    }
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const k = cy * 1000 + cx;
      if (this.chunks.has(k) || made > 2) continue;
      made++;
      const c = this.chunk(cx, cy);
      c.zIndex = cy;
      this.chunks.set(k, c);
      this.nature.addChild(c);
      this.nature.sortableChildren = true;
    }
  }

  // ---------- Har kadr ----------

  private tick(dt: number): void {
    if (!this.mesh) return;
    this.time += dt;
    const g = this.goal, s = this.app.screen;
    this.unit = uiScale();
    const pan = (420 * dt) / this.cam.z;
    if (this.keys.has('a') || this.keys.has('arrowleft')) g.x -= pan;
    if (this.keys.has('d') || this.keys.has('arrowright')) g.x += pan;
    if (this.keys.has('w') || this.keys.has('arrowup')) g.y -= pan;
    if (this.keys.has('s') || this.keys.has('arrowdown')) g.y += pan;
    if (this.menu) {
      const a = (this.drift += dt * 0.012), z = 3.15 * this.unit;
      this.goal.z = z;
      g.z = z;
      const c = this.stage;
      g.x = (c % this.w) + 45 * Math.cos(a);
      g.y = Math.floor(c / this.w) + 30 * Math.sin(a * 1.3) + 14;
      if (this.drift <= dt * 0.013) this.cam = { ...g };
    }
    g.z = Math.max(this.minZoom(), Math.min(26 * this.unit, g.z));
    g.x = Math.max(0, Math.min(this.w, g.x));
    g.y = Math.max(0, Math.min(this.h, g.y));
    const k = 1 - Math.exp(-dt * 14);
    this.cam.z *= Math.pow(g.z / this.cam.z, k);
    this.cam.x += (g.x - this.cam.x) * k;
    this.cam.y += (g.y - this.cam.y) * k;
    const z = this.cam.z;
    this.root.scale.set(z);
    this.root.position.set(s.width / 2 - this.cam.x * z, s.height / 2 - this.cam.y * z);
    const u = this.mesh.shader!.resources.map.uniforms;
    u.uScale = z;
    u.uUnit = this.unit;
    u.uTime = this.time;
    u.uPlay = this.client.frame?.started || this.client.demo ? 1 : 0;
    u.uHover = this.hover;
    this.flash = Math.max(0, this.flash - dt);
    u.uFlash = this.flash > 0 ? 0.55 * Math.abs(Math.sin(this.flash * 4)) : 0;
    u.uRelate = !this.client.colorful && !this.client.demo && this.client.frame?.started ? 1 : 0;
    const pk = this.pick;
    u.uPick.set(pk ? [pk.cell % this.w, Math.floor(pk.cell / this.w), pk.r, pk.own ? 2 : 1] : [0, 0, 0, 0]);
    if (this.ownerDirty) { this.ownerDirty = false; this.ownerSrc!.update(); }
    this.updateNature();
    // Boshqa o'yin yuklanayotganda davlatlar ro'yxati bir lahza bo'sh turadi
    if (!this.client.nations.length) return;
    this.updateCities(z);
    this.updateUnits(z, dt);
    this.updateNames(z, dt);
    this.updateArrows(z);
    this.updateFx(z, dt);
  }

  /** Qo'shin va kema soni yonidagi × belgisi: bosilsa, askar uyga qaytadi */
  private updateBacks(px: number): void {
    const g = this.arrowLayer;
    this.backs = [];
    const put = (id: number, t: BitmapText) => {
      if (!t.text) return;
      const x = t.x + t.width / 2 + 11 * px, y = t.y, r = 3.1 * px;
      this.backs.push({ id, x, y });
      g.circle(x, y, 8 * px).fill(0xfff6dc).stroke({ width: 1.6 * px, color: INK });
      g.moveTo(x - r, y - r).lineTo(x + r, y + r).moveTo(x + r, y - r).lineTo(x - r, y + r).stroke({ width: 2 * px, color: 0xb3382b, cap: 'round' });
    };
    for (const [id, q] of this.squads) if (q.out) put(id, q.label);
    for (const [id, b] of this.boats) if (b.out) put(id, b.label);
  }

  /** Ekrandagi shu nuqtada qaysi qo'shin yoki kemaning × belgisi turibdi, 0: yo'q */
  backAt(sx: number, sy: number): number {
    const s = this.app.screen, z = this.cam.z, touch = matchMedia('(pointer: coarse)').matches;
    let best = 0, bd = (touch ? 22 : 12) * this.unit;
    for (const b of this.backs) {
      const d = Math.hypot((b.x - this.cam.x) * z + s.width / 2 - sx, (b.y - this.cam.y) * z + s.height / 2 - sy);
      if (d < bd) { bd = d; best = b.id; }
    }
    return best;
  }

  /** Yurishlarning yo'nalishi va hozir tortilayotgan strelka */
  private updateArrows(z: number): void {
    const g = this.arrowLayer.clear(), f = this.client.frame, me = this.client.player, px = this.unit / z, p = this.pull;
    if (this.pulled !== !!p) { this.pulled = !!p; this.onPull(this.pulled); }
    this.backs = [];
    if (this.client.demo || !f?.started) return;
    const color = this.client.shade(me);
    let i = 0;
    for (const a of f.attacks) {
      if (a.home) continue;
      // Burilayotgan qo'shin strelka tortilguncha ham siljiydi
      if (p?.army === a.id) p.from = Math.floor(a.y) * this.w + Math.floor(a.x);
      const mine = a.from === me;
      if (!mine && !(a.to === me && a.troops > 20)) continue;
      const m = this.marks[i++];
      if (!mine) continue;
      // Yaqin nishonga strelka sig'maydi, o'rnida doira turadi. Nishon olib bo'lingach, ikkisi ham kerak emas
      const ahead = this.client.owner[a.ty * this.w + a.tx] !== me && p?.army !== a.id, long = Math.hypot(a.tx - a.x, a.ty - a.y) > 30 * px;
      if (m) m.visible = ahead && !long;
      if (ahead && long) arrow(g, a.x + 0.5, a.y + 0.5, a.tx + 0.5, a.ty + 0.5, px * 0.85, color, 0.9);
    }
    if (this.pullText) this.pullText.visible = !!p;
    if (!p) { if (!this.pick) this.updateBacks(px); return; }
    // Strelka ekran chetiga taqalsa, xarita o'sha tomonga suriladi
    const s = this.app.screen, edge = 34 * this.unit, to = this.onAim(p), w = this.w, x0 = (p.from % w) + 0.5, y0 = Math.floor(p.from / w) + 0.5;
    const push = (v: number, max: number) => (v < edge ? v - edge : v > max - edge ? v - max + edge : 0) / edge;
    if (Math.hypot((x0 - this.cam.x) * z + s.width / 2 - p.x, (y0 - this.cam.y) * z + s.height / 2 - p.y) > 60 * this.unit) {
      this.goal.x += (push(p.x, s.width) * 7) / z;
      this.goal.y += (push(p.y, s.height) * 7) / z;
    }
    const fx = (p.x - s.width / 2) / z + this.cam.x, fy = (p.y - s.height / 2) / z + this.cam.y, ok = to.cell >= 0;
    const x1 = ok ? (to.cell % w) + 0.5 : fx, y1 = ok ? Math.floor(to.cell / w) + 0.5 : fy;
    g.circle(x0, y0, 7 * px).stroke({ width: 5 * px, color: INK, alpha: 0.85 }).circle(x0, y0, 7 * px).stroke({ width: 2.4 * px, color: 0xfff6dc });
    arrow(g, x0, y0, x1, y1, px * 1.15, to.tone || color, ok ? 1 : 0.6);
    this.pullText ??= this.markLayer.addChild(this.text(0xffffff));
    const t = this.pullText;
    if (t.text !== to.text) t.text = to.text;
    t.visible = true;
    t.scale.set((13.5 / LABEL) * px);
    // Yozuv barmoq ostida qolmasin va ekrandan chiqib ketmasin
    const half = t.width / 2, up = p.y > 90 * this.unit ? -1 : 1, x = Math.max(this.cam.x - s.width / 2 / z + half + 6 * px, Math.min(this.cam.x + s.width / 2 / z - half - 6 * px, fx));
    t.position.set(x, fy + up * 44 * px);
  }

  private updateCities(z: number): void {
    const Z = this.near, U = this.unit, close = Z > CLOSE, now = this.client.frame?.time ?? 0;
    const lordOf = (id: number) => (this.client.demo ? 0 : this.client.live[id]?.lord || -1);
    const war = new Set(this.client.frame?.wars.map((w) => w.foe)), sw = this.app.screen.width / 2 / z + 8, sh = this.app.screen.height / 2 / z + 8;
    let made = 0;
    this.townLayer.visible = close;
    const boxes = this.updateSites(z, close), idle = this.client.demo;
    const rank = (c: City) => (c.owner === this.client.player ? 0 : war.has(c.owner) ? 1 : lordOf(c.owner) === this.client.player ? 2 : 3) * 2 + (c.capital ? 0 : 1);
    for (const v of [...this.cities.values()].sort((a, b) => rank(a.c) - rank(b.c) || b.c.pop - a.c.pop)) {
      const c = v.c, siege = !c.ruin && now - c.hit < 6, foe = war.has(c.owner), inView = Math.abs(v.x - this.cam.x) < sw && Math.abs(v.y - this.cam.y) < sh;
      v.box.visible = v.label.visible = v.count.visible = v.siege.visible = false;
      if (v.land) v.land.visible = inView;
      if (!inView || (!this.client.demo && !this.client.frame?.started && !close)) continue;
      // Uzoqdan faqat o'z shaharlarimiz va muhim poytaxtlar, yaqinlashgan sari qolganlari ham chiqadi
      const mine = c.owner === this.client.player, near = rank(c) < 6;
      if (!idle && !siege && !close && (c.ruin ? Z < 4.6 : Z < 2.8 ? !mine && !(near && c.capital) : Z < 5 && !near && !c.capital)) continue;
      const walls = c.b.walls !== undefined && c.b.walls <= now;
      if (close && made < 2) {
        const sig = `${c.level}${walls}${c.ruin}${c.capital}`;
        if (sig !== v.landSig) { made++; v.landSig = sig; this.buildTown(v, walls); }
      }
      const star = c.capital ? 1 : 0, big = c.level > 1 || c.capital;
      v.box.visible = true;
      v.box.position.set(v.x, v.y);
      v.box.scale.set(U / z);
      v.hamlet.visible = v.rim.visible = v.ring.visible = v.core.visible = !close;
      const ally = lordOf(c.owner) === this.client.player;
      v.flag.visible = close && !c.ruin;
      let high: number; // yozuv belgidan qancha tepada
      if (close) {
        const k = (z / U) * TREE;
        v.flag.scale.set(Math.max(1, k));
        v.flag.position.set(-3 * k, -22 * k - 8);
        high = (c.ruin ? 14 : 20 + c.level * 6 + (walls ? 8 : 0)) * k + 24;
      } else {
        const m = big ? this.art.marks[star] : this.art.dots, size = (star ? 0.44 : big ? 0.40 : 0.32) * (Z < 3 ? 0.9 : 1) + (c.level > 2 ? 0.05 : 0);
        v.rim.texture = m.rim;
        v.ring.texture = ally ? m.hollow : m.face;
        v.core.texture = m.core;
        v.rim.visible = !ally;
        v.rim.scale.set(size);
        v.rim.alpha = c.ruin ? 0.5 : 1;
        v.ring.tint = ally ? 0xffffff : c.ruin ? 0xcfc4aa : 0xfff8e6;
        v.ring.scale.set(size);
        v.core.scale.set(size);
        v.ring.alpha = c.ruin ? 0.5 : 1;
        v.core.visible = !c.ruin && (siege || foe);
        v.core.tint = siege && Math.sin(this.time * 9) > 0 ? 0xffb070 : 0xc22f2f;
        v.hamlet.visible = big && !c.ruin && Z > 3;
        v.hamlet.scale.set(0.9 + c.level * 0.12);
        high = 23 + (star ? 2 : 0) + (big ? 1.5 : 0);
      }
      const at = v.y - (high * U) / z, show = siege || (mine ? Z > 2.8 || c.capital : near ? Z > 2.8 : Z > 4.6) || idle;
      v.siege.texture = siege || foe || !ally ? this.art.swords : this.art.hut;
      if (!show) { v.siege.visible = siege; v.siege.position.set(v.x, v.y - (16 * U) / z); v.siege.scale.set(U / z); continue; }
      const wide = (v.label.width * ((Z < 3 ? 10.5 : 11.5) * U)) / LABEL / z / (v.label.scale.x || 1) / 2 + (3 * U) / z, tall = (13 * U) / z;
      const box = [v.x - wide, at - tall * 0.6, v.x + wide, at + tall * 1.6];
      if (!close && !siege && (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]) || ((!mine || Z < 3.4) && this.underName(v.x, at)))) continue;
      boxes.push(box);
      const size = ((Z < 3 ? 10.5 : 11.5) * U) / LABEL / z;
      v.label.visible = true;
      v.count.visible = mine || siege || Z > 5 || idle;
      v.label.position.set(v.x, at);
      v.count.position.set(v.x, at + (12.5 * U) / z);
      v.label.scale.set(size);
      v.count.scale.set(size);
      v.label.tint = siege || foe ? 0xf2a59b : c.ruin ? 0xcfc6b0 : ally ? 0xf3cf7c : 0xffffff;
      v.siege.visible = siege || foe || (ally && !c.ruin);
      v.siege.scale.set((0.72 * U) / z);
      v.siege.position.set(v.x - v.label.width / 2 - (7 * U) / z, at);
    }
    for (const v of this.cities.values()) for (const q of [v.pier, v.bridge]) if (q) q.visible = close;
  }

  private buildTown(v: CityPic, walls: boolean): void {
    v.land?.destroy({ texture: true, textureSource: true });
    const { c } = v, t = this.client.world!.terrain, w = this.w, cx = c.cell % w, cy = Math.floor(c.cell / w);
    const ok = (dx: number, dy: number) => { const x = cx + dx, y = cy + dy, k = x < 0 || y < 0 || x >= w || y >= this.h ? 0 : t[y * w + x]; return k !== T.SEA && k !== T.RIVER; };
    v.land = new Sprite(this.art.town(c.cell, Math.max(1, c.level), walls, c.capital || walls || c.level > 2, c.ruin, ok));
    v.land.anchor.set(0.5);
    v.land.position.set(v.x, v.y);
    v.land.scale.set(TREE * (TOWN / v.land.texture.width));
    this.townLayer.addChildAt(v.land, 0);
  }

  /** Shahar yozuvi biror davlat nomining ustiga tushib qoladimi */
  private underName(x: number, y: number): boolean {
    for (const v of this.names.values()) {
      if (!v.box.visible || v.box.alpha < 0.3) continue;
      const dx = x - v.x, dy = y - v.y, c = Math.cos(v.a), s = Math.sin(v.a), lx = Math.abs(dx * c + dy * s);
      const ly = -dx * s + dy * c - v.bow * Math.min(1.6, (lx / (v.half * 0.9 || 1)) ** 2);
      if (lx < v.half + v.size * 0.4 && Math.abs(ly) < v.size * 0.8) return true;
    }
    return false;
  }

  private updateUnits(z: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 5);
    const Z = this.near, U = this.unit, px = U / z, tiny = Z < 11;
    // Uzoqda askar juda mayda rasm bilan chiziladi, yaqinda to'liq
    const size = tiny ? px * (Z < 3 ? 0.8 : 1) : Math.max(1.15 / 18, px * 0.9);
    const flip = Math.floor(this.time * 5) % 2;
    for (const q of this.squads.values()) {
      for (let i = 0; i < q.men.length; i++) {
        const m = q.men[i], dx = m.tx - m.x, dy = m.ty - m.y;
        m.x += dx * k;
        m.y += dy * k;
        const moving = dx * dx + dy * dy > 0.02;
        m.s.texture = tiny ? this.art.mini(q.color, m.kind) : this.art.soldier(q.color, m.kind)[moving ? (flip + i) % 2 : 0];
        m.s.position.set(m.x, m.y - (moving && (flip + i) % 2 ? 0.7 * px : 0));
        m.s.scale.set(Math.abs(dx) > 0.05 && dx < 0 ? -size : size, size);
        m.s.visible = q.ours ? Z > 2.6 || i % 3 === 0 : Z > 4;
      }
      q.label.visible = q.label.text !== '';
      // Front siljiganda son sakramaydi: yonidagi belgini bosish oson bo'lsin
      if (q.lx < 0) { q.lx = q.cx; q.ly = q.cy; }
      q.lx += (q.cx - q.lx) * k;
      q.ly += (q.cy - q.ly) * k;
      q.label.position.set(q.lx, q.ly - (tiny ? 13 : 24) * px);
      q.label.scale.set((12.5 / LABEL) * px);
    }
    const flip2 = Math.floor(this.time * 4) % 2, near = Z > 3;
    if (this.roadNear !== null && this.roadNear !== Z > CLOSE - 1) this.setRoads();
    this.roadLayer.visible = Z > 5;
    for (const v of this.walkers.values()) {
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      v.s.visible = v.owner === this.client.player ? near : Z > 7;
      if (!v.s.visible) continue;
      const q = v.sea ? Math.max(1.3 / 26, 0.62 * px) : Math.max(1.05 / 22, 0.55 * px);
      if (!v.sea) v.s.texture = this.art.cart(this.client.shade(v.owner))[flip2];
      v.s.scale.set(v.s.scale.x < 0 ? -q : q, q);
      v.s.position.set(v.x, v.y);
    }
    for (const v of this.posts.values()) {
      v.s.scale.set((Z < 3 ? 0.8 : 1.05) * px);
      v.label.position.set(v.s.x, v.s.y + 18 * px);
      v.label.scale.set((11.5 / LABEL) * px);
      v.label.visible = Z > 2.4;
    }
    for (const m of this.marks) if (m.visible) {
      const bad = m.texture === this.art.alarm;
      m.scale.set((bad ? 1 + 0.15 * Math.sin(this.time * 7) : m.texture === this.art.target ? 0.5 : 1) * px);
    }
    for (const b of this.boats.values()) {
      b.x += (b.tx - b.x) * k;
      b.y += (b.ty - b.y) * k;
      const bs = Math.max(1.6 / 26, 0.85 * px);
      b.s.scale.set(b.s.scale.x < 0 ? -bs : bs, bs);
      b.s.position.set(b.x, b.y + Math.sin(this.time * 3 + b.tx) * 0.7 * px);
      b.label.position.set(b.x, b.y - bs * 26);
      b.label.scale.set((12.5 / LABEL) * px);
    }
  }

  private updateNames(z: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 3), U = this.unit;
    this.crown ??= this.markLayer.addChild(new Sprite({ texture: this.art.crown, anchor: { x: 0.5, y: 1 } }));
    this.crown.visible = false;
    for (const [key, v] of this.names) {
      const id = key % 1000, bond = this.client.relation(id), dull = bond === 'none' && !this.client.demo && !!this.client.frame?.started;
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      v.a += (v.ta - v.a) * k;
      v.size += (v.ts - v.size) * k;
      v.bow += (v.tb - v.bow) * k;
      v.len += (v.tl - v.len) * k;
      const px = (v.size * z) / U;
      v.box.visible = px > (dull ? (this.client.nations[id].minor ? 13 : 9) : 5);
      if (!v.box.visible) continue;
      v.box.position.set(v.x, v.y);
      v.box.rotation = v.a;
      const n = v.letters.length, solid = v.wide.reduce((a, b) => a + b, 0) * v.size, gap = n > 1 ? Math.max(0, v.len - solid) / (n - 1) : 0;
      v.half = (solid + gap * (n - 1)) / 2;
      let x = -v.half;
      for (let i = 0; i < n; i++) {
        const t = v.letters[i], w = v.wide[i] * v.size, cx = x + w / 2, q = v.half ? cx / v.half : 0;
        t.position.set(cx, v.bow * q * q);
        t.rotation = Math.atan((2 * v.bow * q) / (v.half || 1));
        t.scale.set(v.size / NAME);
        x += w + gap;
      }
      const small = Math.min(v.size * 0.4, (24 * U) / z);
      v.pop.scale.set(small / 40);
      v.pop.visible = v.folk.visible = !!v.spot && px > 15 && (!dull || z / U > 3.4);
      if (v.spot) {
        // Odam belgisi: bu son aholi, qo'shin emas
        const [nx, ny] = numberAt(v, v.spot, small), wide = v.pop.width, turn = Math.atan((2 * v.bow * v.spot.q) / (v.half || 1)), side = wide / 2 + small * 0.12;
        v.nx += (nx - v.nx) * k;
        v.ny += (ny - v.ny) * k;
        v.pop.position.set(v.nx + small * 0.4 * Math.cos(turn), v.ny + small * 0.4 * Math.sin(turn));
        v.folk.position.set(v.pop.x - side * Math.cos(turn), v.pop.y - side * Math.sin(turn));
        v.pop.rotation = v.folk.rotation = turn;
        v.folk.scale.set(small);
        v.pop.alpha = v.folk.alpha = 0.72;
      }
      v.box.alpha = px > 130 ? Math.max(0.16 * Math.max(0, Math.min(1, (13 - z / U) / 4)), 0.92 - (px - 130) / 170) : Math.min(0.92, (px - 4) / 4);
      if (dull) v.box.alpha *= 0.72;
      if (key === this.leader && px > 10) {
        const s = (Math.max(0.7, Math.min(1.5, px / 40)) * U) / z;
        this.crown.visible = true;
        this.crown.scale.set(s);
        this.crown.alpha = Math.max(0.3, v.box.alpha);
        this.crown.position.set(v.x + Math.sin(v.a) * v.size * 0.55, v.y - Math.cos(v.a) * v.size * 0.55);
      }
    }
  }

  private updateFx(z: number, dt: number): void {
    this.fx = this.fx.filter((e) => {
      e.t += dt;
      const p = e.t / e.life;
      if (p >= 1) { e.o.destroy(); return false; }
      if (e.kind === 'ring') {
        const d = ((4 + 22 * p) * this.unit) / z, a = (e.o as Container & { dir: number }).dir;
        e.o.position.set(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d);
        e.o.scale.set(((1 - p) * 0.8 * this.unit) / z);
      } else if (e.kind === 'cross') {
        e.o.position.set(e.x, e.y);
        e.o.scale.set((0.5 * this.unit) / z);
      } else {
        e.o.position.set(e.x, e.y - ((24 + 22 * p) * this.unit) / z);
        e.o.scale.set(((12.5 / LABEL) * this.unit) / z);
      }
      e.o.alpha = Math.min(1, (1 - p) * 2);
      return true;
    });
  }

  // ---------- Sichqoncha va barmoq ----------

  private off: (() => void)[] = [];
  toCell(sx: number, sy: number): number {
    const x = Math.floor((sx - this.app.screen.width / 2) / this.cam.z + this.cam.x);
    const y = Math.floor((sy - this.app.screen.height / 2) / this.cam.z + this.cam.y);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x;
  }
  toScreen(cell: number): { x: number; y: number } {
    return {
      x: ((cell % this.w) + 0.5 - this.cam.x) * this.cam.z + this.app.screen.width / 2,
      y: (Math.floor(cell / this.w) + 0.5 - this.cam.y) * this.cam.z + this.app.screen.height / 2,
    };
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    const g = this.goal, z = Math.max(this.minZoom(), Math.min(26 * this.unit, g.z * factor));
    const ox = sx - this.app.screen.width / 2, oy = sy - this.app.screen.height / 2;
    g.x += ox / g.z - ox / z;
    g.y += oy / g.z - oy / z;
    g.z = z;
  }

  private controls(el: HTMLCanvasElement): void {
    el.style.touchAction = 'none';
    const on = <K extends string>(t: EventTarget, k: K, f: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.off.push(() => t.removeEventListener(k, f as EventListener));
    };
    const at = new Map<number, { x: number; y: number }>();
    let moved = 0, downAt = 0, pinch = 0, hold = 0;
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // Telefonda brauzer bosishdan keyin yana "click" yuboradi: u endi ochilgan oynadagi tugmaga tushib qolmasin
    on(el, 'touchend', (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    on(el, 'contextmenu', (e: MouseEvent) => e.preventDefault());
    on(el, 'pointerdown', (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      at.set(e.pointerId, pos(e));
      clearTimeout(hold);
      this.drop();
      if (at.size === 1) {
        moved = 0;
        downAt = performance.now();
        const p = pos(e), touch = e.pointerType === 'touch';
        if (e.button === 0) {
          // Sichqoncha bilan chegaradan darrov tortiladi. Barmoq bilan surish xaritaniki, shuning uchun avval bosib turiladi
          if (!touch) this.grab = this.onGrab(p.x, p.y, false);
          hold = window.setTimeout(() => {
            if (at.size !== 1 || moved > 6 || this.pull) return;
            this.grab = this.onGrab(p.x, p.y, true);
            if (!this.grab) return;
            if (touch) navigator.vibrate?.(15);
            this.pull = { ...this.grab, x: p.x, y: p.y };
          }, HOLD);
        }
      } else { moved = 99; pinch = 0; }
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    on(el, 'pointermove', (e: PointerEvent) => {
      const p = pos(e), q = at.get(e.pointerId);
      if (!q) {
        this.onHover(this.toCell(p.x, p.y), p.x, p.y);
        if (e.pointerType !== 'touch') el.style.cursor = this.backAt(p.x, p.y) ? 'pointer' : this.onGrab(p.x, p.y, false) ? PULL_CURSOR : '';
        return;
      }
      if (at.size === 1) {
        moved += Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
        if (moved > 6 && this.grab) this.pull = { ...(this.pull ?? this.grab), x: p.x, y: p.y };
        else if (moved > 6) {
          this.goal.x -= (p.x - q.x) / this.cam.z;
          this.goal.y -= (p.y - q.y) / this.cam.z;
          this.cam.x -= (p.x - q.x) / this.cam.z;
          this.cam.y -= (p.y - q.y) / this.cam.z;
        }
      }
      at.set(e.pointerId, p);
      if (at.size === 2) {
        const [a, b] = [...at.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoomAt(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = d;
      }
    });
    on(el, 'pointerup', (e: PointerEvent) => {
      const p = pos(e), solo = at.size === 1 && at.has(e.pointerId);
      at.delete(e.pointerId);
      clearTimeout(hold);
      const pull = this.pull;
      this.drop();
      if (solo && pull && moved > 6) { this.onLoose({ ...pull, x: p.x, y: p.y }); return; }
      const long = performance.now() - downAt > 450; // barmoqni bosib turish = o'ng tugma
      if (solo && moved <= 6) { const cell = this.toCell(p.x, p.y); if (cell >= 0) this.onTap({ cell, x: p.x, y: p.y, right: e.button === 2 || (e.pointerType === 'touch' && long) }); }
    });
    on(el, 'pointercancel', (e: PointerEvent) => { at.delete(e.pointerId); clearTimeout(hold); this.drop(); });
    on(el, 'pointerleave', () => this.onHover(-1, 0, 0));
    on(el, 'wheel', (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      this.zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0014)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    on(window, 'keydown', (e: KeyboardEvent) => { if (!(e.target as Element).matches?.('input, textarea') && !e.ctrlKey && !e.metaKey) this.keys.add(e.key.toLowerCase()); });
    on(window, 'keyup', (e: KeyboardEvent) => { this.keys.delete(e.key.toLowerCase()); });
    on(window, 'blur', () => this.keys.clear());
  }
}

/** Shahar gardishi: davlat rangining to'q ko'rinishi */
const dark = (c: number): number => ((((c >> 16) & 255) * 0.42) << 16) | ((((c >> 8) & 255) * 0.42) << 8) | ((c & 255) * 0.42);

/** Uchi keng, dumi ingichka egik strelka. px: bitta ekran pikseli katakda */
function arrow(g: Graphics, x0: number, y0: number, x1: number, y1: number, px: number, color: number, alpha: number): void {
  const L = Math.hypot(x1 - x0, y1 - y0);
  if (L < 9 * px) return;
  // Egilish doim yuqoriga: strelka qaysi tomonga tortilsa ham bir xil ko'rinadi
  const side = x1 >= x0 ? 1 : -1, cx = (x0 + x1) / 2 + ((y1 - y0) * 0.12 * side), cy = (y0 + y1) / 2 - ((x1 - x0) * 0.12 * side);
  const head = Math.min(19 * px, L * 0.55), wide = head * 0.56, stop = 1 - (head * 0.82) / L, left: number[] = [], right: number[] = [];
  const at = (t: number) => {
    const u = 1 - t, dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy), d = Math.hypot(dx, dy) || 1;
    return { x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1, nx: -dy / d, ny: dx / d };
  };
  for (let i = 0; i <= 14; i++) {
    const t = (i / 14) * stop, p = at(t), half = Math.min(wide * 0.5, (1.2 + 3.8 * (i / 14)) * px);
    left.push(p.x + p.nx * half, p.y + p.ny * half);
    right.unshift(p.x - p.nx * half, p.y - p.ny * half);
  }
  const b = at(Math.max(0, 1 - head / L));
  const shape = [...left, b.x + b.nx * wide, b.y + b.ny * wide, x1, y1, b.x - b.nx * wide, b.y - b.ny * wide, ...right];
  g.poly(shape).stroke({ width: 5.5 * px, color: INK, alpha: 0.85 * alpha, join: 'round' });
  g.poly(shape).stroke({ width: 2.6 * px, color: 0xfff6dc, alpha, join: 'round' });
  g.poly(shape).fill({ color, alpha });
}

const points = (p: number[]): { x: number; y: number }[] => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], y: p[i * 2 + 1] }));

/** Siniq chiziqni silliqlaydi (Chaikin, ikki marta) */
function bend(p: { x: number; y: number }[]): { x: number; y: number }[] {
  for (let k = 0; k < 2 && p.length > 2; k++) {
    const q = [p[0]];
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1];
      q.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
