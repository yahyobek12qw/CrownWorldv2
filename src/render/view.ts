import {
  Application, BitmapFontManager, BitmapText, BufferImageSource, Container, Geometry, Graphics, Mesh, Shader, Sprite, TextStyle, type Texture,
} from 'pixi.js';
import { T } from '../config';
import type { City } from '../sim/sim';
import { coastDistance, filled } from '../sim/worldgen';
import type { Client } from '../worker/client';
import type { ArmyView, AttackView, Frame, TraderView } from '../worker/protocol';
import { short, uiScale } from '../ui/scale';
import { fragment, vertex } from './shader';
import { Art, TOWN } from './sprites';

const CHUNK = 32;
const NAME_FONT = 'Marcellus', LABEL_FONT = 'Atkinson Hyperlegible Next';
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
interface Squad { men: Man[]; label: BitmapText; color: number; ours: boolean; seen: number; cx: number; cy: number }
interface NameTag { box: Container; letters: BitmapText[]; wide: number[]; half: number; bow: number; tb: number; tl: number; len: number; pop: BitmapText; x: number; y: number; a: number; size: number; tx: number; ty: number; ta: number; ts: number; fresh: boolean; seen: number }
interface Host { box: Container; men: Sprite[]; sig: string; flag: Sprite; fight: Sprite; count: BitmapText; name: BitmapText; a: ArmyView; x: number; y: number; seen: number; face: number }
interface Fx { o: Container; t: number; life: number; kind: 'ring' | 'text' | 'cross'; x: number; y: number }
interface CityPic {
  box: Container; land: Sprite | null; landSig: string; hamlet: Sprite; rim: Sprite; ring: Sprite; core: Sprite; flag: Container; cloth: Sprite; label: BitmapText; count: BitmapText;
  siege: Sprite; pier: Sprite | null; bridge: Sprite | null; c: City; x: number; y: number;
}
interface Walker { s: Sprite; x: number; y: number; tx: number; ty: number; seen: number; sea: boolean; owner: number }
export interface TapInfo { cell: number; x: number; y: number; right: boolean }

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
  private unitLayer = new Container();
  private ringLayer = new Graphics();
  private routeLayer = new Graphics();
  private armyLayer = new Container();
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
  private boats = new Map<number, { s: Sprite; label: BitmapText; x: number; y: number; tx: number; ty: number; seen: number }>();
  private cities = new Map<number, CityPic>();
  private walkers = new Map<number, Walker>();
  private marks: Sprite[] = [];
  private posts = new Map<number, { s: Sprite; label: BitmapText }>();
  private hosts = new Map<number, Host>();
  private rings: { s: Sprite; label: BitmapText }[] = [];
  /** Tanlangan armiya: atrofida halqa chiziladi */
  selected = 0;
  private flash = 0;
  /** Tanlangan shaharning savdo yo'llari (roads ro'yxatidagi raqamlar) */
  trail: number[] = [];
  private crown: Sprite | null = null;
  /** Sichqoncha ostidagi davlat: yeri yoritiladi */
  hover = 0;
  /** Menyu ochiq: xarita yaqindan ko'rinib, sekin siljiydi. left = menyu ustuni eni, pikselda */
  menu: { left: number } | null = null;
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
  ready = false;
  /** Oyna kattaligi: 1 = 1280 x 720 */
  unit = 1;
  private dead = false;

  constructor(private client: Client) {}

  async init(host: HTMLElement): Promise<void> {
    await Promise.all([document.fonts.load(`400 48px "${NAME_FONT}"`), document.fonts.load(`700 24px "${LABEL_FONT}"`)]);
    // Mayda yozuv tiniq chiqishi uchun atlas ekran pikselida chiziladi
    BitmapFontManager.defaultOptions.resolution = Math.min(4, (window.devicePixelRatio || 1) * uiScale());
    await this.app.init({
      resizeTo: host, preference: 'webgl', antialias: false, background: '#818476', roundPixels: false,
      resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, powerPreference: 'high-performance',
    });
    if (this.dead) { this.app.destroy(true); return; }
    host.appendChild(this.app.canvas);
    this.art = new Art();
    this.root.addChild(this.roadLayer, this.townLayer, this.nature, this.ringLayer, this.seaLayer, this.walkLayer, this.cityLayer, this.unitLayer, this.nameLayer, this.cityText, this.routeLayer, this.markLayer, this.armyLayer, this.fxLayer);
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
    for (const m of [this.squads, this.boats, this.cities, this.names, this.walkers, this.posts, this.hosts]) m.clear();
    for (const l of [this.townLayer, this.cityLayer, this.unitLayer, this.nameLayer, this.cityText, this.fxLayer, this.walkLayer, this.markLayer, this.armyLayer]) l.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.fx = [];
    this.marks = [];
    this.rings = [];
    this.crown = null;
    this.selected = 0;
    this.ringLayer.clear();
    this.routeLayer.clear();
    this.roadLayer.clear();
    this.seaLayer.clear();
    this.hover = 0;
    this.pick = null;
    this.relSig = '';
  }

  fit(now = false): void {
    this.goal = { x: this.w / 2, y: this.h / 2, z: Math.max(this.minZoom() * 1.02, (this.app.screen.height / this.h) * 0.62) };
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
        v = { s, label, x: b.x, y: b.y, tx: b.x, ty: b.y, seen: 0 };
        this.boats.set(b.id, v);
      }
      v.seen = this.stamp;
      v.tx = b.x + 0.5;
      v.ty = b.y + 0.5;
      if (Math.abs(b.tx - b.x) > 0.5) v.s.scale.x = Math.abs(v.s.scale.x) * (b.tx < b.x ? -1 : 1);
      v.label.text = b.from === this.client.player ? short(b.troops) : '';
    }
    for (const [id, v] of this.boats) if (v.seen !== this.stamp) { v.s.destroy(); v.label.destroy(); this.boats.delete(id); }
    if (this.recolor) { this.recolor = false; if (this.client.cities.length) this.setCities(); }
    this.setMarks(f);
    this.setArmies(f);
    this.setTraders(f.traders);
    if (f.roads) this.setRoads();
    this.setSeaLines(f);
    if (f.cities) this.setCities();
    if (f.labels) this.setNames();
    for (const e of f.events) {
      if (e.k === 'battle' && (e.from === this.client.player || e.to === this.client.player)) {
        const gone = e.from === this.client.player ? e.killed : e.lost;
        if (gone > 0) this.floatText(e.cell, `${short(gone)} dushman yengildi`, 0xffffff);
        this.addFx(new Sprite({ texture: this.art.cross, anchor: 0.5 }), e.cell, 5, 'cross', 0);
      } else if (e.k === 'trade') this.coin(e.cell, e.gold);
    }
  }

  /** Ikki umumiy uslub: Pixi har uslub uchun bitta shrift atlasi yasaydi */
  private ink = new TextStyle({ fontFamily: NAME_FONT, fontSize: NAME, fill: 0xffffff });
  private outlined = new TextStyle({ fontFamily: LABEL_FONT, fontWeight: '700', fontSize: LABEL, fill: 0xffffff, stroke: { color: 0x14100c, width: 3, join: 'round' } });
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
      q = { men: [], label, color, ours: false, seen: 0, cx: 0, cy: 0 };
      this.squads.set(a.id, q);
    }
    q.seen = this.stamp;
    q.color = color;
    q.ours = a.from === this.client.player || a.to === this.client.player;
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
    for (const m of q.men) { const p = nearest(m.x, m.y); m.tx = p.x; m.ty = p.y; }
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
    q.label.tint = a.from === this.client.player ? 0xffffff : 0xf0a596;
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

  /** Armiyalar: bayroq, soni va yaqindan har polkning bitta askari. O'zimizniki doim, dushmanniki urush paytida ko'rinadi. */
  private setArmies(f: Frame): void {
    for (const a of f.armies) {
      const color = this.client.shade(a.owner);
      let v = this.hosts.get(a.id);
      if (!v) {
        const flag = new Sprite(this.art.banner(color)), fight = new Sprite({ texture: this.art.swords, anchor: 0.5 });
        flag.anchor.set(0.16, 0.97);
        v = { box: new Container(), men: [], sig: '', flag, fight, count: this.text(0xffffff), name: this.text(0xffffff), a, x: a.x, y: a.y, seen: 0, face: 1 };
        this.armyLayer.addChild(v.box, flag, fight, v.count, v.name);
        this.hosts.set(a.id, v);
      }
      v.seen = this.stamp;
      const next = a.route && a.route.length > 1 ? (a.route[Math.min(a.route.length - 1, 2)] % this.w) - a.x : 0;
      if (Math.abs(next) > 1) v.face = next < 0 ? -1 : 1;
      v.a = a;
      v.flag.texture = a.ship ? this.art.boat(color) : this.art.banner(color);
      const sig = `${color}|${a.ship}|${a.polks.map((p) => p.t).join()}`;
      if (sig !== v.sig) {
        v.sig = sig;
        v.box.removeChildren().forEach((c) => c.destroy());
        v.men = (a.ship ? [] : a.polks).map((p) => { const s = new Sprite(this.art.trooper(color, p.t)[0]); s.anchor.set(0.5, 0.9); v!.box.addChild(s); return s; });
      }
      v.count.text = a.polks.length ? short(a.men) : "bo'sh";
      v.count.tint = a.fed === 'cut' ? 0xff8d78 : a.fed === 'low' ? 0xffcf7a : 0xffffff;
      const name = a.owner === this.client.player ? a.lead.name : '';
      if (v.name.text !== name) v.name.text = name;
    }
    for (const [id, v] of this.hosts) if (v.seen !== this.stamp) { for (const o of [v.box, v.flag, v.fight, v.count, v.name]) o.destroy({ children: true }); this.hosts.delete(id); }
    const g = this.ringLayer.clear();
    for (const r of f.rings) {
      const mine = r.owner === this.client.player;
      for (let i = 0; i < r.rows.length; i += 3) g.rect(r.rows[i + 1], r.rows[i], r.rows[i + 2] - r.rows[i + 1], 1);
      g.fill({ color: mine ? 0x7a1410 : 0xffd36b, alpha: 0.34 });
    }
    f.rings.forEach((r, i) => {
      let v = this.rings[i];
      if (!v) { v = { s: new Sprite({ texture: this.art.chain, anchor: 0.5 }), label: this.text(0xffffff) }; this.markLayer.addChild(v.s, v.label); this.rings.push(v); }
      v.s.visible = v.label.visible = true;
      v.label.text = `${Math.ceil(r.left)}s`;
      v.label.tint = r.owner === this.client.player ? 0xff9c88 : 0xffe2a0;
    });
    for (let i = f.rings.length; i < this.rings.length; i++) this.rings[i].s.visible = this.rings[i].label.visible = false;
  }

  /** Bosilgan nuqtadagi armiya (ekran pikselida) */
  armyAt(x: number, y: number): ArmyView | null {
    let best: ArmyView | null = null, bd = 1;
    for (const v of this.hosts.values()) {
      const sx = (v.x - this.cam.x) * this.cam.z + this.app.screen.width / 2, sy = (v.y - this.cam.y) * this.cam.z + this.app.screen.height / 2 - 12 * this.unit, d = Math.hypot(sx - x, sy - y) / ((v.a.owner === this.client.player ? 24 : 16) * this.unit);
      if (d < bd) { bd = d; best = v.a; }
    }
    return best;
  }

  private updateArmies(z: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 6), Z = this.near, px = this.unit / z, g = this.routeLayer.clear(), flip = Math.floor(this.time * 5) % 2, close = Z > 6;
    for (const v of this.hosts.values()) {
      const a = v.a, mine = a.owner === this.client.player, on = a.id === this.selected, moving = Math.hypot(a.x - v.x, a.y - v.y) > 0.05;
      v.x += (a.x - v.x) * k;
      v.y += (a.y - v.y) * k;
      const s = (Z < 2.4 ? 0.85 : 1.1) * px;
      v.flag.scale.set(s);
      v.flag.anchor.set(a.ship ? 0.5 : 0.16, a.ship ? 0.8 : 0.97);
      // Shahar ustida turgan armiya pastroq va o'ngroqqa suriladi: shahar nomi ochiq qolsin
      const town = !a.ship && !close && a.order === 'hold' && this.client.cities.some((c) => Math.abs((c.cell % this.w) - v.x) < 3 && Math.abs(Math.floor(c.cell / this.w) - v.y) < 3), ox = town ? 11 * px : 0, oy = town ? 30 * px : 0;
      v.flag.position.set(v.x + ox, v.y + oy);
      // Yaqindan polklar bayroq oldida ikki qator bo'lib turadi
      const q = Math.max(1.35 / 18, 1.35 * px), step = 15 * q;
      v.box.visible = close;
      v.men.forEach((m, i) => {
        const row = i % 2, col = Math.floor(i / 2), n = Math.ceil(v.men.length / 2);
        m.texture = this.art.trooper(this.client.shade(a.owner), a.polks[i]?.t ?? 'spear')[moving || a.fresh ? (flip + i) % 2 : 0];
        m.position.set(v.x + (col - (n - 1) / 2) * step + row * step * 0.4, v.y + (15 + row * 11) * q - (moving && (flip + i) % 2 ? 1 * q : 0));
        m.scale.set(v.face * q, q);
      });
      v.count.position.set(v.x + ox + (town ? 8 * px : 0), v.y + oy + (close && v.men.length ? (v.men.length > 1 ? 29 : 18) * q + 9 * px : 8 * px));
      v.count.scale.set((12.5 / LABEL) * px);
      v.name.visible = mine && (Z > 5 || on) && v.name.text !== '';
      v.name.position.set(v.count.x, v.count.y + 12.5 * px);
      v.name.scale.set((11 / LABEL) * px);
      v.fight.visible = a.fresh && a.foe !== 0;
      v.fight.position.set(v.x + 13 * px, v.y - (37 + 2 * Math.sin(this.time * 8)) * px);
      v.fight.scale.set(px);
      if (a.route && a.route.length > 1) {
        // Yo'l: uzuq chiziq va uchida mil
        const p = bend([{ x: v.x, y: v.y }, ...a.route.slice(1).map((c) => ({ x: (c % this.w) + 0.5, y: Math.floor(c / this.w) + 0.5 }))]), color = mine ? (a.order === 'home' ? 0xd9d2bf : 0xffe39a) : 0xff6a50, dash = 9 * px;
        for (const [width, tint, alpha] of [[5, 0x1a120a, 0.55], [2.6, color, 1]] as const) {
          let run = -(this.time * 14 * px) % (dash * 1.7);
          for (let i = 0; i + 1 < p.length; i++) {
            const dx = p[i + 1].x - p[i].x, dy = p[i + 1].y - p[i].y, L = Math.hypot(dx, dy) || 1e-6;
            for (; run < L; run += dash * 1.7) { const t0 = Math.max(0, run) / L, t1 = Math.min(L, run + dash) / L; if (t1 > t0) g.moveTo(p[i].x + dx * t0, p[i].y + dy * t0).lineTo(p[i].x + dx * t1, p[i].y + dy * t1); }
            run -= L;
          }
          g.stroke({ width: width * px, color: tint, alpha, cap: 'round' });
        }
        const e = p[p.length - 1], b = p[Math.max(0, p.length - 4)], t = Math.atan2(e.y - b.y, e.x - b.x), r = 9 * px;
        g.poly([e.x + Math.cos(t) * r, e.y + Math.sin(t) * r, e.x + Math.cos(t + 2.4) * r, e.y + Math.sin(t + 2.4) * r, e.x + Math.cos(t - 2.4) * r, e.y + Math.sin(t - 2.4) * r]).fill(color).stroke({ width: 1.4 * px, color: 0x1a120a });
      }
      if (on) {
        g.circle(v.x, v.y, 12).fill({ color: 0xffe39a, alpha: 0.1 }).circle(v.x, v.y, 12).stroke({ width: 1.8 * px, color: 0xffe39a, alpha: 0.9 });
      }
    }
    for (const r of this.rings) if (r.s.visible) {
      r.s.scale.set((1.05 + 0.08 * Math.sin(this.time * 5)) * px);
      // Bo'lak ichidagi armiya bayrog'ini to'smasin: zanjir chaproqda turadi
      const c = this.rings.indexOf(r), at = this.client.frame?.rings[c]?.cell ?? 0;
      r.s.position.set((at % this.w) + 0.5 - 24 * px, Math.floor(at / this.w) + 0.5 - 14 * px);
      r.label.position.set(r.s.x, r.s.y + 17 * px);
      r.label.scale.set((12 / LABEL) * px);
    }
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
      const pop = c.ruin ? 'xaroba' : short(c.pop);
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
        const box = new Container(), pop = this.text(0x0d0a07, this.sum);
        // Har harf alohida: nom yerning egilishiga qarab yoy bo'ylab yoziladi
        const letters = [...nations[l.n].name.toUpperCase()].map((ch) => { const t = this.text(0x0d0a07, this.ink); t.text = ch; return t; });
        const wide = letters.map((t) => (t.text === ' ' ? 0.3 : t.width / NAME));
        box.addChild(...letters, pop);
        this.nameLayer.addChild(box);
        v = { box, letters, wide, half: 0, bow: 0, tb: 0, tl: 0, len: 0, pop, x: l.x, y: l.y, a: l.angle, size: 0, tx: 0, ty: 0, ta: 0, ts: 0, fresh: true, seen: 0 };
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
      v.pop.text = short(live[l.n].pop);
      if (v.fresh) { v.fresh = false; v.x = l.x; v.y = l.y; v.a = l.angle; v.size = v.ts; v.bow = v.tb; v.len = v.tl; }
    }
    for (const [id, v] of this.names) if (v.seen !== seen) { v.box.destroy({ children: true }); this.names.delete(id); }
  }
  private leader = 0;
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
    box.addChild(new Graphics().roundRect(-w / 2, -10, w, 20, 5).fill({ color: 0x15110d, alpha: 0.92 }), c, t);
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
    const near = this.client.cities.filter((c) => Math.abs((c.cell % w) - (cx + 0.5) * CHUNK) < 32 && Math.abs(Math.floor(c.cell / w) - (cy + 0.5) * CHUNK) < 32);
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
      g.x = (c % this.w) + 45 * Math.cos(a) - this.menu.left / 2 / z;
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
    this.updateArmies(z, dt);
    this.updateNames(z, dt);
    this.updateFx(z, dt);
  }

  private updateCities(z: number): void {
    const Z = this.near, U = this.unit, close = Z > CLOSE, now = this.client.frame?.time ?? 0;
    const lordOf = (id: number) => (this.client.demo ? 0 : this.client.live[id]?.lord || -1);
    const war = new Set(this.client.frame?.wars.map((w) => w.foe)), sw = this.app.screen.width / 2 / z + 8, sh = this.app.screen.height / 2 / z + 8;
    let made = 0;
    this.townLayer.visible = close;
    const boxes: number[][] = [], idle = this.client.demo;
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
      q.label.position.set(q.cx, q.cy - (tiny ? 13 : 24) * px);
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
      v.pop.position.set(0, v.bow * 0.1 + v.size * 0.52 + small * 0.3);
      v.pop.alpha = 0.72;
      v.pop.visible = px > 15 && (!dull || z / U > 3.4);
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
    let moved = 0, downAt = 0, pinch = 0;
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // Telefonda brauzer bosishdan keyin yana "click" yuboradi: u endi ochilgan oynadagi tugmaga tushib qolmasin
    on(el, 'touchend', (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    on(el, 'contextmenu', (e: MouseEvent) => e.preventDefault());
    on(el, 'pointerdown', (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      at.set(e.pointerId, pos(e));
      if (at.size === 1) { moved = 0; downAt = performance.now(); } else { moved = 99; pinch = 0; }
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    on(el, 'pointermove', (e: PointerEvent) => {
      const p = pos(e), q = at.get(e.pointerId);
      if (!q) { this.onHover(this.toCell(p.x, p.y), p.x, p.y); return; }
      if (at.size === 1) {
        moved += Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
        if (moved > 6) {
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
      const long = performance.now() - downAt > 450; // barmoqni bosib turish = o'ng tugma
      if (solo && moved <= 6) { const cell = this.toCell(p.x, p.y); if (cell >= 0) this.onTap({ cell, x: p.x, y: p.y, right: e.button === 2 || (e.pointerType === 'touch' && long) }); }
    });
    on(el, 'pointercancel', (e: PointerEvent) => { at.delete(e.pointerId); });
    on(el, 'pointerleave', () => this.onHover(-1, 0, 0));
    on(el, 'wheel', (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      this.zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0014)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    on(window, 'keydown', (e: KeyboardEvent) => { if (!(e.target instanceof HTMLInputElement) && !e.ctrlKey && !e.metaKey) this.keys.add(e.key.toLowerCase()); });
    on(window, 'keyup', (e: KeyboardEvent) => { this.keys.delete(e.key.toLowerCase()); });
    on(window, 'blur', () => this.keys.clear());
  }
}

/** Shahar gardishi: davlat rangining to'q ko'rinishi */
const dark = (c: number): number => ((((c >> 16) & 255) * 0.42) << 16) | ((((c >> 8) & 255) * 0.42) << 8) | ((c & 255) * 0.42);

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
