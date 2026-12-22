import {
  Application, BitmapText, BufferImageSource, Container, Geometry, Graphics, Mesh, Shader, Sprite, TextStyle, type Texture,
} from 'pixi.js';
import { T } from '../config';
import type { City } from '../sim/sim';
import { coastDistance } from '../sim/worldgen';
import type { Client } from '../worker/client';
import type { AttackView, Frame, TraderView } from '../worker/protocol';
import { fragment, vertex } from './shader';
import { Art } from './sprites';

const CHUNK = 32;
const FONT = 'Jersey 15';
export const short = (n: number): string => {
  n = Math.max(0, Math.round(n));
  if (n < 1000) return String(n);
  if (n < 10000) return (Math.floor(n / 100) / 10).toFixed(1) + ' ming';
  if (n < 1e6) return Math.floor(n / 1000) + ' ming';
  return (n / 1e6).toFixed(2) + ' mln';
};
const cellHash = (c: number, k: number): number => {
  let h = Math.imul(c ^ (k * 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

interface Man { s: Sprite; x: number; y: number; tx: number; ty: number; kind: number }
interface Squad { men: Man[]; label: BitmapText; color: number; seen: number; cx: number; cy: number }
interface NameTag { box: Container; letters: BitmapText[]; wide: number[]; half: number; bow: number; tb: number; tl: number; len: number; pop: BitmapText; x: number; y: number; a: number; size: number; tx: number; ty: number; ta: number; ts: number; fresh: boolean; seen: number }
interface Fx { o: Container; t: number; life: number; kind: 'ring' | 'text' | 'spark'; x: number; y: number }
interface CityPic {
  box: Container; pic: Sprite; flag: Container; cloth: Sprite; label: BitmapText; siege: Sprite; pier: Sprite | null; bridge: Sprite | null;
  c: City; x: number; y: number;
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
  private cityLayer = new Container();
  private unitLayer = new Container();
  private nameLayer = new Container();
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
  private crown: Sprite | null = null;
  /** Sichqoncha ostidagi davlat: yeri yoritiladi */
  hover = 0;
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
  private dead = false;

  constructor(private client: Client) {}

  async init(host: HTMLElement): Promise<void> {
    await document.fonts.load(`400 48px "${FONT}"`);
    await this.app.init({
      resizeTo: host, preference: 'webgl', antialias: false, background: '#7d8886', roundPixels: false,
      resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, powerPreference: 'high-performance',
    });
    if (this.dead) { this.app.destroy(true); return; }
    host.appendChild(this.app.canvas);
    this.art = new Art();
    this.root.addChild(this.roadLayer, this.nature, this.seaLayer, this.walkLayer, this.cityLayer, this.unitLayer, this.nameLayer, this.markLayer, this.fxLayer);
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
    const dist = coastDistance(wd.terrain, w, h);
    const px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, H = wd.height;
      // Yorug'lik chap yuqoridan
      const at = (ok: boolean, j: number) => (ok && wd.terrain[j] !== T.RIVER ? H[j] : H[i]);
      const l = at(x > 0, i - 1), u = at(y > 0, i - w), r = at(x < w - 1, i + 1), d = at(y < h - 1, i + w);
      const land = wd.terrain[i] > 0;
      const s = wd.terrain[i] === T.RIVER ? 0 : land ? Math.max(-1, Math.min(1, (r - l + (d - u)) * 0.022)) : (H[i] - 60) / 120;
      px[i * 4] = wd.terrain[i] * 16;
      px[i * 4 + 1] = dist[i];
      px[i * 4 + 2] = Math.max(0, Math.min(255, Math.round((s * 0.5 + 0.5) * 255)));
      px[i * 4 + 3] = 255;
    }
    const src = (resource: Uint8Array, width: number, height: number, format: 'rgba8unorm' | 'r8unorm') =>
      new BufferImageSource({ resource, width, height, format, scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha', autoGenerateMipmaps: false });
    this.ownerSrc = src(this.client.owner, w, h, 'r8unorm');
    this.pal.fill(0);
    this.palSrc = src(this.pal, 256, 2, 'rgba8unorm');
    const P = 700;
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([-P, -P, w + P, -P, w + P, h + P, -P, h + P]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    const shader = Shader.from({
      gl: { vertex, fragment },
      resources: {
        uTerrain: src(px, w, h, 'rgba8unorm'), uOwner: this.ownerSrc, uPalette: this.palSrc,
        map: {
          uSize: { value: new Float32Array([w, h]), type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' },
          uTime: { value: 0, type: 'f32' }, uPlay: { value: 0, type: 'f32' },
          uHover: { value: 0, type: 'f32' }, uPick: { value: new Float32Array(4), type: 'vec4<f32>' }, uPickColor: { value: new Float32Array(3), type: 'vec3<f32>' },
        },
      },
    });
    this.mesh = new Mesh({ geometry, shader });
    this.root.addChildAt(this.mesh, 0);
    if (!same) this.fit(true);
  }

  private clear(): void {
    this.mesh?.destroy();
    this.mesh = null;
    this.dropNature();
    this.wipe();
  }

  private wipe(): void {
    for (const m of [this.squads, this.boats, this.cities, this.names, this.walkers]) m.clear();
    for (const l of [this.cityLayer, this.unitLayer, this.nameLayer, this.fxLayer, this.walkLayer, this.markLayer]) l.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.fx = [];
    this.marks = [];
    this.crown = null;
    this.roadLayer.clear();
    this.seaLayer.clear();
    this.hover = 0;
    this.pick = null;
    this.relSig = '';
  }

  fit(now = false): void {
    this.goal = { x: this.w / 2, y: this.h / 2, z: this.minZoom() * 1.02 };
    if (now) this.cam = { ...this.goal };
  }
  private minZoom(): number { return Math.min(this.app.screen.width / this.w, this.app.screen.height / this.h) * 0.92; }
  focus(cell: number, z = 7): void { this.goal = { x: cell % this.w, y: Math.floor(cell / this.w), z }; }

  begin(): void {
    if (!this.ownerSrc) return;
    this.wipe();
    this.ownerSrc.resource = this.client.owner;
    this.ownerDirty = true;
    this.paint();
    if (this.client.frame) this.apply(this.client.frame);
    const me = this.client.nations[this.client.player].color;
    this.pickColor.set([(me >> 16) / 255, ((me >> 8) & 255) / 255, (me & 255) / 255]);
  }

  private pickColor = new Float32Array(3);
  private relSig = '';
  private paint(): void {
    const { nations, player, frame, live } = this.client;
    const lord = (id: number) => live[id]?.lord ?? 0;
    const war = new Set(frame?.wars.map((w) => w.foe)), pact = new Set(frame?.pacts.map((p) => p.with));
    const sig = [...war].join() + '|' + [...pact].join() + '|' + nations.length + '|' + live.map((n) => n.lord || '').join();
    if (sig === this.relSig && this.pal[player * 4 + 3]) return;
    this.relSig = sig;
    for (const n of nations) {
      const l = lord(n.id), k = l ? nations[l].color : n.color;
      // Bo'ysungan davlat hukmdorining ochroq rangida
      const mix = (sh: number) => { const a = (n.color >> sh) & 255, b = (k >> sh) & 255; return l ? Math.round((a * 0.3 + b * 0.7) * 0.8 + 51) : a; };
      this.pal.set([mix(16), mix(8), mix(0), 255], n.id * 4);
      const rel = n.id === player ? 1 : war.has(n.id) ? 2 : pact.has(n.id) || (l && l === player) || lord(player) === n.id ? 3 : 0;
      this.pal.set([n.id ? rel : 0, n.minor && !l ? 255 : 0, 0, 255], (256 + n.id) * 4);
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
        const s = new Sprite(this.art.boat(this.client.nations[b.from].color));
        s.anchor.set(0.5, 0.8);
        const label = this.text(20, 0xfff6dc);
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
    this.setMarks(f);
    this.setTraders(f.traders);
    if (f.roads) this.setRoads();
    this.setSeaLines(f);
    if (f.cities) this.setCities();
    if (f.labels) this.setNames();
    for (const e of f.events) {
      if (e.k === 'battle' && (e.from === this.client.player || e.to === this.client.player)) {
        const gone = e.from === this.client.player ? e.killed : e.lost;
        if (gone > 0) this.floatText(e.cell, `${short(gone)} dushman yengildi`, 0xfff0c2);
      } else if (e.k === 'trade') this.floatText(e.cell, `+${e.gold} oltin`, 0xffd873);
    }
  }

  /** Ikki umumiy uslub: Pixi har uslub uchun bitta shrift atlasi yasaydi */
  private ink = new TextStyle({ fontFamily: FONT, fontSize: 48, fill: 0xffffff, letterSpacing: 1 });
  private outlined = new TextStyle({ fontFamily: FONT, fontSize: 48, fill: 0xffffff, letterSpacing: 1, stroke: { color: 0x1a120b, width: 7 } });
  private text(size: number, tint: number, shadow = true): BitmapText {
    const t = new BitmapText({ text: '', style: shadow ? this.outlined : this.ink });
    t.anchor.set(0.5);
    t.tint = tint;
    t.scale.set(size / 48);
    return t;
  }

  private squad(a: AttackView): void {
    const color = this.client.nations[a.from].color;
    let q = this.squads.get(a.id);
    if (!q) {
      const label = this.text(18, 0xfff6dc);
      this.nameLayer.addChild(label);
      q = { men: [], label, color, seen: 0, cx: 0, cy: 0 };
      this.squads.set(a.id, q);
    }
    q.seen = this.stamp;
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
    q.label.tint = a.from === this.client.player ? 0xfff6dc : 0xff9b7a;
  }

  /** Nishon bayroqlari va bizga hujum bo'layotgan joy belgilari */
  private setMarks(f: Frame): void {
    const me = this.client.player;
    let i = 0;
    const put = (tex: Texture, x: number, y: number, bad: boolean) => {
      let s = this.marks[i++];
      if (!s) { s = new Sprite(); this.markLayer.addChild(s); this.marks.push(s); }
      s.texture = tex;
      s.anchor.set(bad ? 0.5 : 0.25, bad ? 0.5 : 0.95);
      s.position.set(x + 0.5, y + 0.5);
      s.visible = true;
    };
    for (const a of f.attacks) {
      if (a.home) continue;
      if (a.from === me) put(this.art.banner, a.tx, a.ty, false);
      else if (a.to === me && a.troops > 20) put(this.art.alarm, a.x, a.y, true);
    }
    for (; i < this.marks.length; i++) this.marks[i].visible = false;
  }

  private setTraders(list: TraderView[]): void {
    for (const t of list) {
      let v = this.walkers.get(t.id);
      if (!v) {
        const s = new Sprite(t.sea ? this.art.boat(this.client.nations[t.owner].color) : this.art.camel(this.client.nations[t.owner].color)[0]);
        s.anchor.set(0.5, 0.85);
        this.walkLayer.addChild(s);
        v = { s, x: t.x, y: t.y, tx: t.x, ty: t.y, seen: 0, sea: t.sea, owner: t.owner };
        this.walkers.set(t.id, v);
      }
      v.seen = this.stamp;
      v.tx = t.x + 0.5;
      v.ty = t.y + 0.5;
      if (Math.abs(t.dx) > 0.5) v.s.scale.x = Math.abs(v.s.scale.x) * (t.dx < 0 ? -1 : 1);
    }
    for (const [id, v] of this.walkers) if (v.seen !== this.stamp) { v.s.destroy(); this.walkers.delete(id); }
  }

  /** Karvon yo'llari: to'q qirrali tuproq so'qmoq */
  private setRoads(): void {
    const g = this.roadLayer.clear(), w = this.w;
    for (const [width, color] of [[0.95, 0x6b5233], [0.5, 0xc7a469]] as const) {
      for (const r of this.client.roads) {
        if (r.sea) continue;
        r.path.forEach((c, i) => { const x = (c % w) + 0.5, y = Math.floor(c / w) + 0.5; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      }
      g.stroke({ width, color, alpha: 0.85, join: 'round', cap: 'round' });
    }
  }

  private setSeaLines(f: Frame): void {
    const g = this.seaLayer.clear(), w = this.w, px = 1 / this.cam.z;
    const draw = (p: number[]) => p.forEach((c, i) => { const x = (c % w) + 0.5, y = Math.floor(c / w) + 0.5; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    let n = 0;
    for (const r of this.client.roads) if (r.mine) { draw(r.path); n++; }
    if (n) g.stroke({ width: 1.3 * px, color: 0xf4ecd4, alpha: 0.45 });
    n = 0;
    for (const b of f.boats) if (b.route && b.route.length > 1) { draw(b.route); n++; }
    if (n) g.stroke({ width: 2 * px, color: 0xffffff, alpha: 0.9 });
  }

  private setCities(): void {
    let fresh = false;
    for (const c of this.client.cities) {
      let v = this.cities.get(c.cell);
      if (!v) {
        fresh = true;
        const box = new Container(), pic = new Sprite(this.art.cities[0]), flag = new Container(), cloth = new Sprite(this.art.flag), siege = new Sprite(this.art.swords);
        pic.anchor.set(0.5, 0.6);
        siege.anchor.set(0.5);
        flag.addChild(cloth, new Sprite(this.art.pole));
        const label = this.text(16, 0xfff8e4);
        box.addChild(pic, flag, siege);
        this.cityLayer.addChild(box);
        this.nameLayer.addChildAt(label, 0);
        v = { box, pic, flag, cloth, label, siege, pier: null, bridge: null, c, x: (c.cell % this.w) + 0.5, y: Math.floor(c.cell / this.w) + 0.5 };
        this.cities.set(c.cell, v);
      }
      v.c = c;
      v.cloth.tint = this.client.nations[c.owner].color;
      const text = c.ruin ? 'xaroba' : `${c.name} ${short(c.pop)}`;
      if (v.label.text !== text) v.label.text = text;
      const now = this.client.frame?.time ?? 0;
      const extra = (at: number | undefined, cell: number, old: Sprite | null, tex: Texture): Sprite | null => {
        const on = at !== undefined && at <= now && cell >= 0;
        if (on && !old) {
          const s = new Sprite(tex);
          s.anchor.set(0.5);
          s.position.set((cell % this.w) + 0.5, Math.floor(cell / this.w) + 0.5);
          s.scale.set(3.4 / tex.width);
          this.cityLayer.addChildAt(s, 0);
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
    const { labels, nations, live, player } = this.client;
    const seen = ++this.nameStamp;
    let top = 0;
    for (const n of live) if (n.alive && !nations[n.id].minor && n.cells > (live[top]?.cells ?? 0)) top = n.id;
    this.leader = top;
    for (const l of labels) {
      let v = this.names.get(l.n);
      if (!v) {
        const box = new Container(), pop = this.text(24, 0x17110b, false);
        // Har harf alohida: nom yerning egilishiga qarab yoy bo'ylab yoziladi
        const letters = [...nations[l.n].name.toUpperCase()].map((ch) => { const t = this.text(48, l.n === player ? 0x2b1503 : 0x17110b, false); t.text = ch; return t; });
        const wide = letters.map((t) => (t.text === ' ' ? 0.3 : t.width / 48));
        box.addChild(...letters, pop);
        this.nameLayer.addChild(box);
        v = { box, letters, wide, half: 0, bow: 0, tb: 0, tl: 0, len: 0, pop, x: l.x, y: l.y, a: l.angle, size: 0, tx: 0, ty: 0, ta: 0, ts: 0, fresh: true, seen: 0 };
        this.names.set(l.n, v);
      }
      v.seen = seen;
      const wide = v.wide.reduce((a, b) => a + b, 0); // 1 birlik balandlikdagi eni
      v.tx = l.x;
      v.ty = l.y;
      v.ta = l.angle;
      v.tb = l.bow;
      v.ts = Math.min((l.len * 0.8) / wide, l.thick * 0.6);
      v.tl = Math.min(l.len * 0.8, wide * v.ts * 1.7);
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
    const t = this.text(20, tint);
    t.text = text;
    this.addFx(t, cell, 2.2, 'text', 0);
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
    const put = (tex: Texture, x: number, y: number, size: number) => {
      const s = new Sprite(tex);
      s.anchor.set(0.5, 0.92);
      s.position.set(x, y);
      s.scale.set(size / 16);
      box.addChild(s);
    };
    for (let y = cy * CHUNK; y < Math.min(h, (cy + 1) * CHUNK); y++) for (let x = cx * CHUNK; x < Math.min(w, (cx + 1) * CHUNK); x++) {
      const c = y * w + x, k = t[c];
      if (!k || k === T.RIVER) continue;
      const a = cellHash(c, 1);
      const p = k === T.FOREST ? 0.8 : k === T.SWAMP ? 0.2 : k === T.GRASS ? 0.05 : k === T.STEPPE ? 0.025 : k === T.DESERT ? 0.008 : 0.07;
      if (a > p) continue;
      if (near.some((q) => Math.abs((q.cell % w) - x) < 6.5 && Math.abs(Math.floor(q.cell / w) - y) < 5)) continue;
      const jx = x + 0.2 + cellHash(c, 2) * 0.6, jy = y + 0.4 + cellHash(c, 3) * 0.6, v = cellHash(c, 4);
      if (k === T.MOUNTAIN || k === T.SNOW) put(this.art.rocks[k === T.SNOW ? 1 : 0], jx, jy, 1.7 + v * 1.3);
      else if (k === T.DESERT) put(this.art.trees[3], jx, jy, 2);
      else if (k === T.STEPPE) put(this.art.trees[4], jx, jy, 1.5);
      else {
        const cold = y / h + (v - 0.5) * 0.3 < 0.4;
        put(this.art.trees[cold ? 2 : v > 0.85 ? 4 : v > 0.45 ? 1 : 0], jx, jy, 1.7 + v * 0.7);
      }
    }
    return box;
  }

  private updateNature(): void {
    const z = this.cam.z, show = z > 5.5;
    this.nature.visible = show;
    if (!show) return;
    this.nature.alpha = Math.min(1, (z - 5.5) / 1.5);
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
    const pan = (420 * dt) / this.cam.z;
    if (this.keys.has('a') || this.keys.has('arrowleft')) g.x -= pan;
    if (this.keys.has('d') || this.keys.has('arrowright')) g.x += pan;
    if (this.keys.has('w') || this.keys.has('arrowup')) g.y -= pan;
    if (this.keys.has('s') || this.keys.has('arrowdown')) g.y += pan;
    g.z = Math.max(this.minZoom(), Math.min(30, g.z));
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
    u.uTime = this.time;
    u.uPlay = this.client.frame?.started ? 1 : 0;
    u.uHover = this.hover;
    const pk = this.pick;
    u.uPick.set(pk ? [pk.cell % this.w, Math.floor(pk.cell / this.w), pk.r, pk.own ? 2 : 1] : [0, 0, 0, 0]);
    u.uPickColor = this.pickColor;
    if (this.ownerDirty) { this.ownerDirty = false; this.ownerSrc!.update(); }
    this.updateNature();
    this.updateCities(z);
    this.updateUnits(z, dt);
    this.updateNames(z, dt);
    this.updateFx(z, dt);
  }

  private updateCities(z: number): void {
    const far = z < 2.6, now = this.client.frame?.time ?? 0;
    for (const v of this.cities.values()) {
      const c = v.c, lv = c.level - 1, siege = !c.ruin && now - c.hit < 6;
      const walls = c.b.walls !== undefined && c.b.walls <= now;
      v.pic.texture = c.ruin ? this.art.ruin : far ? this.art.dots[c.capital ? 1 : 0] : (walls ? this.art.walled : this.art.cities)[lv];
      v.box.visible = !c.ruin || !far;
      v.pic.anchor.set(0.5, far ? 0.5 : 0.6);
      const width = far ? (c.capital ? 14 : 9) : Math.max((9 + lv * 1.6) * z, 32 + lv * 6);
      v.box.position.set(v.x, v.y);
      v.box.scale.set(1 / z);
      v.pic.scale.set(width / (far ? 11 : 64));
      v.pic.tint = siege && Math.sin(this.time * 9) > 0.3 ? 0xffb39c : 0xffffff;
      v.siege.visible = siege;
      v.siege.scale.set(1.5 + 0.2 * Math.sin(this.time * 6));
      v.siege.position.set(width * 0.42, -width * 0.3);
      v.flag.visible = !far && !c.ruin;
      const fs = Math.max(0.9, width / 60);
      v.flag.scale.set(fs);
      v.flag.position.set(-6 * fs, -width * 0.42 - 12 * fs);
      v.cloth.scale.x = 1 + 0.06 * Math.sin(this.time * 5 + v.x);
      const at = v.y + (width * 0.33 + 9) / z;
      v.label.visible = (z > 3.4 || (!c.ruin && (c.capital || siege) && z > 1.9)) && !this.underName(c.owner, v.x, at);
      v.label.position.set(v.x, at);
      v.label.tint = siege ? 0xff9b7a : c.ruin ? 0xcdbf9f : 0xfff8e4;
      v.label.scale.set((c.capital ? 20 : 17) / 48 / z);
      for (const s of [v.pier, v.bridge]) if (s) s.visible = z > 3.4;
    }
  }

  /** Shahar yozuvi davlat nomining ustiga tushib qoladimi */
  private underName(owner: number, x: number, y: number): boolean {
    const v = this.names.get(owner);
    if (!v || !v.box.visible || v.box.alpha < 0.4) return false;
    const dx = x - v.x, dy = y - v.y, c = Math.cos(v.a), s = Math.sin(v.a);
    const lx = Math.abs(dx * c + dy * s), ly = -dx * s + dy * c - v.bow * Math.min(1.6, (lx / (v.half * 0.9 || 1)) ** 2);
    return lx < v.half + v.size * 0.6 && ly > -v.size * 0.8 && ly < v.size * 1.1;
  }

  private updateUnits(z: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 5);
    const size = Math.max(1.9 * z, z < 2.6 ? 9 : 15) / 20 / z;
    const flip = Math.floor(this.time * 5) % 2;
    for (const q of this.squads.values()) {
      for (let i = 0; i < q.men.length; i++) {
        const m = q.men[i], dx = m.tx - m.x, dy = m.ty - m.y;
        m.x += dx * k;
        m.y += dy * k;
        const moving = dx * dx + dy * dy > 0.02;
        m.s.texture = this.art.soldier(q.color, m.kind)[moving ? (flip + i) % 2 : 0];
        m.s.position.set(m.x, m.y - (moving && (flip + i) % 2 ? 0.8 / z : 0));
        m.s.scale.set(Math.abs(dx) > 0.05 && dx < 0 ? -size : size, size);
        m.s.visible = z > 2.6 || i % 4 === 0;
      }
      q.label.visible = q.label.text !== '';
      q.label.position.set(q.cx, q.cy - 1.4 * size * 20 - 6 / z);
      q.label.scale.set(21 / 48 / z);
    }
    const flip2 = Math.floor(this.time * 4) % 2, near = z > 3.2;
    this.roadLayer.visible = near;
    this.roadLayer.alpha = Math.min(1, (z - 3.2) / 1.2);
    for (const v of this.walkers.values()) {
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      v.s.visible = near || (v.sea && v.owner === this.client.player && z > 1.6);
      if (!v.s.visible) continue;
      const q = Math.max(v.sea ? 2.2 * z : 1.7 * z, v.sea ? 15 : 13) / (v.sea ? 28 : 20) / z;
      if (!v.sea) v.s.texture = this.art.camel(this.client.nations[v.owner].color)[flip2];
      v.s.scale.set(v.s.scale.x < 0 ? -q : q, q);
      v.s.position.set(v.x, v.y);
    }
    for (const m of this.marks) if (m.visible) {
      const bad = m.texture === this.art.alarm;
      m.scale.set((bad ? 1.6 + 0.25 * Math.sin(this.time * 7) : 1.5) / z);
    }
    for (const b of this.boats.values()) {
      b.x += (b.tx - b.x) * k;
      b.y += (b.ty - b.y) * k;
      const bs = Math.max(3 * z, 20) / 28 / z;
      b.s.scale.set(b.s.scale.x < 0 ? -bs : bs, bs);
      b.s.position.set(b.x, b.y + (Math.sin(this.time * 3 + b.tx) * 1) / z);
      b.label.position.set(b.x, b.y - bs * 24);
      b.label.scale.set(19 / 48 / z);
    }
  }

  private updateNames(z: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 3);
    this.crown ??= this.markLayer.addChild(new Sprite({ texture: this.art.crown, anchor: { x: 0.5, y: 1 } }));
    this.crown.visible = false;
    for (const [id, v] of this.names) {
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      v.a += (v.ta - v.a) * k;
      v.size += (v.ts - v.size) * k;
      v.bow += (v.tb - v.bow) * k;
      v.len += (v.tl - v.len) * k;
      const px = v.size * z;
      v.box.visible = px > 6;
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
        t.scale.set(v.size / 48);
        x += w + gap;
      }
      v.pop.scale.set((v.size * 0.42) / 48);
      v.pop.position.set(0, v.size * 0.66);
      v.pop.visible = px > 17;
      v.box.alpha = px > 110 ? Math.max(0.14, 0.85 - (px - 110) / 160) : Math.min(0.85, (px - 5) / 5);
      if (id === this.leader && px > 10) {
        const s = Math.max(1, Math.min(2, px / 26)) / z;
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
        const d = (6 + 30 * p) / z, a = (e.o as Container & { dir: number }).dir;
        e.o.position.set(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d);
        e.o.scale.set(((1 - p) * 0.9) / z);
      } else {
        e.o.position.set(e.x, e.y - (26 + 26 * p) / z);
        e.o.scale.set(21 / 48 / z);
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
    const g = this.goal, z = Math.max(this.minZoom(), Math.min(30, g.z * factor));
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
