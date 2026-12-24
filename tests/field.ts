import type { Rule } from '../src/config';
import { Sim, type SimOptions } from '../src/sim/sim';
import { generateWorld } from '../src/sim/worldgen';

export const opt: SimOptions = { seed: 'sinov', size: 'S', type: 'continent', difficulty: 1, name: 'Men', color: 0xffffff };
export const world = generateWorld(opt.seed, opt.size);

/** Yarim-yarim bo'lingan sun'iy maydon: ikki davlat yuzma-yuz */
export function duel(mine: number, theirs: number, off: Rule[] = []) {
  const s = new Sim({ ...world, terrain: world.terrain.slice(), sea: world.sea.slice() }, { ...structuredClone(opt), off });
  const [a, b] = [s.s.nations[2], s.s.nations[3]];
  for (const n of s.s.nations) { n.nextThink = 1e9; }
  s.terrain.fill(1);
  s.world.sea.fill(0);
  for (const n of s.s.nations) if (n.id > 3) n.alive = false;
  s.s.cities = [];
  s.s.sites = [];
  const own = s as unknown as { fort: Uint8Array; core: Map<number, unknown> };
  own.fort.fill(0);
  own.core.clear();
  s.s.owner.fill(0);
  for (const n of [a, b]) { n.cells = 0; n.fert = 0; n.pop = 1e5; }
  for (let y = 100; y < 200; y++) for (let x = 200; x < 400; x++) {
    const n = x < 300 ? a : b;
    s.s.owner[y * s.w + x] = n.id; n.cells++; n.fert++;
  }
  s.census();
  a.ready = mine; b.ready = theirs;
  return { s, a, b };
}
