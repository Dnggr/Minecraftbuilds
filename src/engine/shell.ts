import { block } from './blocks';
import { DX, DZ, Grid, Rng, hash3, key, opp } from './grid';
import type { Plan, Vol } from './plans';
import type { Palette, RoofKind, Style, WallCtx, WinTrim } from './styles';

export type Phase = 'foundation' | 'walls' | 'roof' | 'detail' | 'floors' | 'rooms' | 'furniture' | 'lighting';
export const PHASES: Phase[] = ['foundation', 'walls', 'roof', 'detail', 'floors', 'rooms', 'furniture', 'lighting'];
export interface StepInfo { phase: Phase; title: string; text: string; tip?: string; cut: number | null; /** Writes the text once the step's blocks are final, since later steps may replace some. */ say?: (has: (id: string) => boolean) => string }

export const k2 = (x: number, z: number) => (z + 128) * 256 + (x + 128);
export const ux = (k: number) => (k & 255) - 128;
export const uz = (k: number) => (k >> 8) - 128;
type Mask = Set<number>;

export interface Win { v: V; k: number; f: number; cells: [number, number, number][]; left: [number, number]; right: [number, number]; y0: number; y1: number; trim: WinTrim }
export interface V extends Vol { id: number; prio: number; mask: Mask[]; inner: Mask[]; region: Mask[]; roofH: Map<number, number>; cx: number; cz: number }
interface Emit { x: number; y: number; z: number; b: string; f: number; h: number }

export const ORD = ['ground', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
export const nice = (id: string) => {
  let n = block(id).name.toLowerCase();
  if (n.startsWith('block of ')) return n.replace('block of ', '') + ' blocks';
  if (/(planks|bricks|tiles|stairs|leaves|glass|wool|logs?)$/.test(n)) return n.replace(/log$/, 'logs');
  if (/(concrete|terracotta|andesite|diorite|granite|deepslate|sandstone|quartz|calcite|basalt|stone|cobblestone|tuff|blackstone|mud|prismarine|copper)$/.test(n)) return n;
  return /s$/.test(n) ? n : n + 's';
};

const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export class Shell {
  g = new Grid();
  steps: StepInfo[] = [];
  vols: V[] = [];
  wins: Win[] = [];
  winAt = new Set<number>();
  door = { x: 0, z: 0, y: 0 };
  /** Exterior cells that must stay clear so the player can reach the door. */
  lane = new Set<number>();
  p: Palette; H: number; raise: number;
  /** Castles, churches and lighthouses stay stone all the way up, even where houses would switch to timber. */
  masonry: boolean;
  /** What the plot is made of. Wonders may stand in water or on sand. */
  ground: string;
  /** Highest block, where a build is taller than its storeys. */
  high = 0;

  constructor(public style: Style, public plan: Plan, public variant: number, public r: Rng, public type: string) {
    this.masonry = ['medieval', 'fantasy'].includes(style.id) && ['castle', 'temple', 'lighthouse', 'tower'].includes(type) && !(type === 'tower' && variant === 0);
    this.ground = style.ground;
    this.p = style.palettes[variant % 3];
    this.H = plan.H; this.raise = plan.raise;
    this.vols = plan.vols.map((v, id) => ({ ...v, id, prio: 0, mask: [], inner: [], region: [], roofH: new Map(), cx: v.x + (v.w - 1) / 2, cz: v.z + (v.d - 1) / 2 }));
    [...this.vols].sort((a, b) => b.S - a.S || a.id - b.id).forEach((v, i) => { v.prio = i; });
    for (const v of this.vols) for (let k = 0; k < v.S; k++) { const m = this.outline(v, v.grow[k]); v.mask.push(m); v.inner.push(this.inside(m)); }
    for (const v of this.vols) for (let k = 0; k < v.S; k++) {
      const s = new Set(v.inner[k]);
      for (const u of this.vols) if (u.prio < v.prio && k < u.S) for (const c of u.mask[k]) s.delete(c);
      v.region.push(s);
    }
    const dv = this.vols[plan.door];
    this.door = { x: Math.round(dv.cx), z: Math.max(...[...dv.mask[0]].filter((c) => ux(c) === Math.round(dv.cx)).map(uz)), y: this.raise + 1 };
    for (let i = 1; i <= this.raise + 7; i++) for (let a = -1; a <= 1; a++) this.lane.add(k2(this.door.x + a, this.door.z + i));
  }

  /** Head room over stairs and ladders. Nothing may hang here. */
  readonly air = new Set<number>();
  /** Lets the step in hand word itself from the blocks it ends up with. */
  say(f: (has: (id: string) => boolean) => string) { this.steps[this.steps.length - 1].say = f; }
  begin(phase: Phase, titleText: string, text: string, tip?: string, cut: number | null = null) {
    this.steps.push({ phase, title: titleText, text, tip, cut });
    this.g.step = this.steps.length - 1;
  }
  plane(k: number) { return this.raise + k * this.H; }

  outline(v: Vol, g: number): Mask {
    const m: Mask = new Set();
    const cx = v.x + (v.w - 1) / 2, cz = v.z + (v.d - 1) / 2, rx = (v.w - 1) / 2 + g, rz = (v.d - 1) / 2 + g;
    for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) for (let z = Math.ceil(cz - rz); z <= cz + rz; z++) {
      const ax = Math.abs(x - cx), az = Math.abs(z - cz);
      if (v.shape === 'round' && Math.hypot(ax, az) > rx + 0.4) continue;
      if (v.shape === 'oct' && ax + az > rx * 1.5 + 0.1) continue;
      m.add(k2(x, z));
    }
    return m;
  }
  inside(m: Mask): Mask {
    const s: Mask = new Set();
    for (const c of m) if (m.has(c + 1) && m.has(c - 1) && m.has(c + 256) && m.has(c - 256)) s.add(c);
    return s;
  }
  /** Is this spot within any building volume at that height? */
  within(x: number, y: number, z: number, except?: V) {
    const yr = y - this.raise;
    if (yr < 0) return false;
    return this.vols.some((u) => u !== except && yr <= u.S * this.H && u.mask[Math.max(0, Math.min(u.S - 1, Math.floor((yr - 1) / this.H)))].has(k2(x, z)));
  }
  footprint(margin = 0) {
    const s: Mask = new Set();
    for (const v of this.vols) for (let k = 0; k < v.S; k++) for (const c of v.mask[k]) for (let a = -margin; a <= margin; a++) for (let b = -margin; b <= margin; b++) s.add(k2(ux(c) + a, uz(c) + b));
    return s;
  }
  /** A wall of this volume that a higher-ranked volume has not swallowed. */
  wallOwned(v: V, k: number, c: number) {
    return v.mask[k].has(c) && !v.inner[k].has(c) && !this.vols.some((u) => u.prio < v.prio && k < u.S && u.inner[k].has(c));
  }

  // ---- Foundation -----------------------------------------------------
  foundation() {
    const { p, g, raise } = this;
    const all = new Set(this.vols.flatMap((v) => [...v.mask[0]]));
    const w = Math.max(...[...all].map(ux)) - Math.min(...[...all].map(ux)) + 1, d = Math.max(...[...all].map(uz)) - Math.min(...[...all].map(uz)) + 1;
    const stilt = this.style.stilts;
    const size = `The whole outline is ${w} blocks wide and ${d} blocks deep.`;
    if (raise > 0) {
      this.begin('foundation', stilt ? 'Set the stilts' : 'Lay the base ring',
        stilt ? `Clear flat ground and stand ${nice(this.p.base2)} ${raise} blocks tall at each marked spot. ${size}` : `Clear flat ground and build the outer ring ${raise} ${raise === 1 ? 'block' : 'blocks'} high in ${nice(p.base2)}. ${size}`,
        'Check the outline with the layer grid before you go higher. Mistakes here cost the most later.');
      for (const v of this.vols) for (const c of v.mask[0]) {
        const x = ux(c), z = uz(c), edge = !v.inner[0].has(c);
        const post = edge && ((x - v.x) % 4 === 0 || x === v.x + v.w - 1) && ((z - v.z) % 4 === 0 || z === v.z + v.d - 1);
        if (stilt ? post || (!edge && (x - v.x) % 4 === 0 && (z - v.z) % 4 === 0) : edge) for (let y = 0; y < raise; y++) g.put(x, y, z, p.base2);
      }
    }
    this.begin('foundation', raise > 0 ? 'Cover it with a floor' : 'Lay the foundation',
      `${raise > 0 ? `Lay the floor on top, at height ${raise + 1}.` : `Clear flat ground. ${size}`} Use ${nice(p.base.full)} for the edge and ${nice(p.floor)} inside.`,
      raise > 0 ? undefined : 'Stand at the front and mark the four outer corners first, then fill the edges between them.');
    this.say((has) => `${raise > 0 ? `Lay the floor on top, at height ${raise + 1}.` : `Clear flat ground. ${size}`} Use ${nice(p.base.full)} for the edge and ${[p.floor, p.floor2].filter(has).slice(0, has(p.floor) ? 1 : 2).map(nice).join(' and ')} inside.`);
    for (const v of [...this.vols].sort((a, b) => a.prio - b.prio)) for (const c of v.mask[0]) {
      const x = ux(c), z = uz(c);
      if (v.inner[0].has(c)) { if (v.region[0].has(c)) g.set(x, raise, z, v.windows === 'glass' ? p.floor2 : (x - v.x === 1 || z - v.z === 1 || x === v.x + v.w - 2 || z === v.z + v.d - 2) && v.w > 9 ? p.floor2 : p.floor); }
      else g.put(x, raise, z, hash3(x, 0, z) < 0.25 ? p.base2 : p.base.full);
    }
    const dx = this.door.x, dz = this.door.z;
    for (let i = 1; i <= raise + 1; i++) {
      const y = raise + 1 - i;
      for (let a = -1; a <= 1; a++) { for (let yy = 0; yy < y; yy++) g.put(dx + a, yy, dz + i, p.base.full); g.set(dx + a, y, dz + i, p.base.stair, 0, 0); }
    }
  }

  // ---- Walls ----------------------------------------------------------
  /** Straight stretches of wall: side f, cells in order from left to right. */
  runs(v: V, k: number): { f: number; cells: number[] }[] {
    const out: { f: number; cells: number[] }[] = [];
    const m = v.mask[k], xs = [...m].map(ux), zs = [...m].map(uz);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let f = 0; f < 4; f++) {
      const cells = [...m].filter((c) => (f === 0 ? uz(c) === z0 : f === 2 ? uz(c) === z1 : f === 1 ? ux(c) === x1 : ux(c) === x0)).sort((a, b) => a - b);
      out.push({ f, cells });
    }
    return out;
  }
  posts(len: number, forceOdd: boolean) {
    let m = Math.max(1, Math.round((len - 1) / this.style.bay));
    if (forceOdd && m % 2 === 0) m = len / (m - 1) > 7 ? m + 1 : m - 1;
    return Array.from({ length: m + 1 }, (_, i) => { const e = (i * (len - 1)) / m; return e <= (len - 1) / 2 ? Math.floor(e) : Math.ceil(e); });
  }
  /** Lamp rooms are glazed all round, whatever the rest of the tower does. */
  private glazed(v: V, k: number) { return v.windows === 'glass' || v.rooms[k]?.[0] === 'lamproom'; }
  private planWindows(v: V, k: number) {
    if (this.glazed(v, k) || v.windows === 'none' || v.open) return;
    const { H, style } = this, pl = this.plane(k);
    for (const { f, cells } of this.runs(v, k)) {
      const front = f === 2;
      const isDoor = k === 0 && v.id === this.plan.door && front;
      const spots: { c: number; w: number; h: number; sill: number }[] = [];
      const fit = (iw: number, want: number) => { let w = Math.min(want, iw); if ((iw - w) % 2) w = w + 1 <= iw && w < want + 1 ? w + 1 : w - 1; return Math.max(w, iw % 2 ? 1 : 2); };
      let { w, h, sill } = style.win;
      h = Math.min(h, H - 1 - sill + (sill === 1 ? 0 : 0));
      if (v.windows === 'slit') { w = 1; h = 2; sill = 2; }
      if (v.windows === 'shopfront' && k === 0 && front) { w = 9; h = 3; sill = 1; }
      if (v.shape === 'rect') {
        const ps = this.posts(cells.length, front);
        for (let i = 0; i + 1 < ps.length; i++) { const iw = ps[i + 1] - ps[i] - 1; if (iw > 0) spots.push({ c: (ps[i] + ps[i + 1]) / 2, w: fit(iw, w), h, sill }); }
      } else spots.push({ c: (cells.length - 1) / 2, w: fit(cells.length > 3 ? cells.length - 2 : 1, Math.min(w, 3)), h, sill });
      for (const s of spots) {
        const from = Math.round(s.c - (s.w - 1) / 2), idx = Array.from({ length: s.w }, (_, i) => from + i);
        const cs = idx.map((i) => cells[i]);
        if (cs.some((c) => c === undefined)) continue;
        if (isDoor && cs.some((c) => Math.abs(ux(c) - this.door.x) <= 1)) continue;
        const y0 = pl + s.sill, y1 = y0 + s.h - 1;
        const ok = cs.every((c) => {
          const x = ux(c), z = uz(c), ox = x + DX[f], oz = z + DZ[f], ix = x - DX[f], iz = z - DZ[f];
          if (!this.wallOwned(v, k, c) || !v.region[k].has(k2(ix, iz))) return false;
          return ![y0, y1].some((y) => this.within(ox, y, oz, v)) && !this.vols.some((u) => u !== v && u.S <= k + 1 && (u.roofH.get(k2(ox, oz)) ?? -99) >= y0 && (u.S <= k));
        });
        if (!ok) continue;
        const before = cells[from - 1], after = cells[from + s.w];
        if (before === undefined || after === undefined) continue;
        const win: Win = { v, k, f, cells: [], left: [ux(before), uz(before)], right: [ux(after), uz(after)], y0, y1, trim: v.windows === 'slit' ? 'none' : style.win.trim[this.variant % 3] };
        for (const c of cs) for (let y = y0; y <= y1; y++) { win.cells.push([ux(c), y, uz(c)]); this.winAt.add(y * 65536 + c); }
        this.wins.push(win);
      }
    }
  }

  walls() {
    const { g, p, H, style } = this;
    const maxS = Math.max(...this.vols.map((v) => v.S));
    for (const v of this.vols) this.planRoof(v);
    for (const v of this.vols) for (let k = 0; k < v.S; k++) this.planWindows(v, k);
    const byPrio = [...this.vols].sort((a, b) => a.prio - b.prio);
    for (let k = 0; k < maxS; k++) {
      const pl = this.plane(k);
      const frame: Emit[] = [], infill: Emit[] = [], ring: Emit[] = [];
      const seen = new Set<number>();
      const glassy: string[] = [];
      for (const v of byPrio) {
        if (k >= v.S) continue;
        const isPost = new Set<number>(), axis = new Map<number, 1 | 2>(), idx = new Map<number, [number, number]>(), corner = new Set<number>();
        if (v.shape === 'rect') for (const { f, cells } of this.runs(v, k)) {
          const ps = this.posts(cells.length, f === 2);
          cells.forEach((c, i) => { axis.set(c, f % 2 === 0 ? 1 : 2); idx.set(c, [i, cells.length]); if (ps.includes(i)) isPost.add(c); if (i === 0 || i === cells.length - 1) corner.add(c); });
        } else {
          const per = [...v.mask[k]].filter((c) => !v.inner[k].has(c)).sort((a, b) => Math.atan2(uz(a) - v.cz, ux(a) - v.cx) - Math.atan2(uz(b) - v.cz, ux(b) - v.cx));
          per.forEach((c, i) => { axis.set(c, Math.abs(uz(c) - v.cz) >= Math.abs(ux(c) - v.cx) ? 1 : 2); idx.set(c, [i, per.length]); });
          if (v.open || this.glazed(v, k)) per.forEach((c, i) => { if (i % 4 === 0) isPost.add(c); });
        }
        for (const c of v.mask[k]) {
          if (v.inner[k].has(c) || !this.wallOwned(v, k, c)) continue;
          const x = ux(c), z = uz(c), [u, len] = idx.get(c)!;
          const ctx = (vv: number): WallCtx => ({ u, v: vv, len, k: this.masonry ? 0 : k, S: v.S, H, corner: corner.has(c), axis: axis.get(c)!, r: hash3(x, pl + vv, z), p, y: pl + vv });
          for (let vv = 1; vv < H; vv++) {
            const y = pl + vv, kk = y * 65536 + c;
            if (seen.has(kk)) continue;
            seen.add(kk);
            if (this.winAt.has(kk)) { const b = v.windows === 'slit' ? 'iron_bars' : p.glass; infill.push({ x, y, z, b, f: 0, h: 0 }); if (!glassy.includes(b)) glassy.push(b); continue; }
            const post = isPost.has(c);
            if (v.open && !post) continue;
            if (this.glazed(v, k) && !post && vv > 1) { infill.push({ x, y, z, b: p.glassBlock, f: 0, h: 0 }); continue; }
            const o = post ? style.frame(ctx(vv)) : style.infill(ctx(vv));
            const e = typeof o === 'string' ? { b: o, f: 0 } : { b: o[0], f: o[1] };
            (post ? frame : infill).push({ x, y, z, ...e, h: 0 });
          }
        }
        // The ring on top of this storey, plus anything the next storey hangs out over.
        const up = v.mask[k + 1], top = pl + H;
        const cells = new Set([...v.mask[k]].filter((c) => !v.inner[k].has(c)));
        if (up) { for (const c of up) if (!v.mask[k].has(c) || !v.inner[k + 1].has(c)) cells.add(c); }
        // A deep setback leaves the next storey's walls standing on this one's ceiling, so that part of the ceiling goes in now.
        if (up && v.grow[k] - v.grow[k + 1] > 1) for (const c of v.inner[k]) if (!v.inner[k + 1].has(c)) (up.has(c) ? cells.add(c) : ring.push({ x: ux(c), y: top, z: uz(c), b: p.floor2, f: 0, h: 0 }));
        for (const c of cells) {
          const x = ux(c), z = uz(c), kk = top * 65536 + c;
          if (seen.has(kk) || this.vols.some((u) => u.prio < v.prio && ((k < u.S && u.inner[k].has(c) && !(up?.has(c) && !v.inner[k + 1].has(c))) || (k + 1 < u.S && u.mask[k + 1].has(c))))) continue;
          seen.add(kk);
          const i = idx.get(c) ?? [Math.abs(x + z), 9];
          const o = this.masonry ? p.base2 : style.ring({ u: i[0], v: H, len: i[1], k, S: v.S, H, corner: corner.has(c), axis: axis.get(c) ?? (Math.abs(uz(c) - v.cz) / v.d >= Math.abs(ux(c) - v.cx) / v.w ? 1 : 2), r: hash3(x, top, z), p, y: top });
          ring.push(typeof o === 'string' ? { x, y: top, z, b: o, f: 0, h: 0 } : { x, y: top, z, b: o[0], f: o[1], h: 0 });
        }
      }
      if (k === 0) this.cutDoor(frame, infill);
      const st = `${ORD[k]} floor`;
      const main = (l: Emit[]) => { const n = new Map<string, number>(); for (const e of l) n.set(e.b, (n.get(e.b) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map((e) => e[0]); };
      if (frame.length) {
        this.begin('walls', k === 0 ? 'Raise the corner posts' : `Raise the ${st} posts`,
          `Build every post ${H - 1} blocks tall in ${main(frame).slice(0, 2).map(nice).join(' and ')}. The gaps between posts set where the windows go.`,
          k === 0 ? 'Count the gap between two posts and compare it with the grid before you stack them.' : undefined);
        for (const e of frame) g.put(e.x, e.y, e.z, e.b, e.f, e.h);
      }
      const solid = main(infill).filter((b) => block(b).shape === 'cube');
      const jet = this.vols.some((v) => v.mask[k + 1] && v.grow[k + 1] > v.grow[k]);
      const pane = glassy[0];
      const rings = main(ring), words = (has: (id: string) => boolean) => {
        const some = (l: string[]) => l.filter(has);
        const cubes = some(solid), fill = cubes.length ? cubes.slice(0, 2) : main(infill).filter((b) => has(b) && b !== pane).slice(0, 1);
        return `Fill between the posts${fill.length ? ` with ${fill.map(nice).join(' and ')}` : ''}, ${H - 1} blocks high.` +
        (pane && has(pane) ? ` Put ${nice(pane)} in the window openings, starting ${this.wins.find((w) => w.k === k)!.y0 - pl} blocks above the floor.` : '') +
        (k === 0 ? ' Leave the front door gap open, and any inner doorways the grid shows.' : '') +
        ` Finish with a ring of ${nice(some(rings)[0] ?? rings[0] ?? p.trim.full)} on top.` + (jet ? ' Let the ring stick out where the floor above is wider.' : '');
      };
      this.begin('walls', `Fill in the ${st} walls`, words(() => true),
        k === 0 ? 'If two block types share a wall, scatter them by hand. An even pattern looks printed on.' : undefined);
      this.say(words);
      for (const e of [...infill, ...ring]) g.put(e.x, e.y, e.z, e.b, e.f, e.h);
      if (k === 0) this.placeDoor();
    }
  }
  private cutDoor(...lists: Emit[][]) {
    const { x, z, y } = this.door;
    for (const l of lists) for (let i = l.length - 1; i >= 0; i--) if (l[i].x === x && l[i].z === z && l[i].y < y + 2) l.splice(i, 1);
  }
  private placeDoor() {
    const { x, z, y } = this.door, dr = this.p.wood.door;
    this.g.set(x, y, z, dr, 2, 0); this.g.set(x, y + 1, z, dr, 2, 1);
  }

  /** Blocks nothing holds up yet: no chain of touching blocks leads from them to the ground. */
  private loose(only?: Phase[]) {
    const cells = only ? new Map([...this.g.cells].filter(([, c]) => only.includes(this.steps[c.step].phase))) : this.g.cells, held = new Set<number>(), todo: number[] = [];
    for (const [k, c] of cells) if (c.y <= 0) { held.add(k); todo.push(k); }
    while (todo.length) { const c = cells.get(todo.pop()!)!; for (const [a, b, e] of SIX) { const k = key(c.x + a, c.y + b, c.z + e); if (cells.has(k) && !held.has(k)) { held.add(k); todo.push(k); } } }
    return { held, list: [...cells].filter(([k]) => !held.has(k)).map(([, c]) => c) };
  }
  /** Rows of a roof and corners of a tower can meet only edge to edge, which nobody can build. Fill the gap beside them. */
  private tie(b: string, h: number) {
    const { g } = this;
    for (let n = 0; n < 6; n++) {
      const { held, list } = this.loose();
      let added = 0;
      for (const c of list) {
        for (let f = 0; f < 4; f++) {
          const x = c.x + DX[f], z = c.z + DZ[f];
          if (g.has(x, c.y, z) || (c.y < this.raise + 4 && this.lane.has(k2(x, z)))) continue;
          if (!SIX.some(([p, q, r]) => held.has(key(x + p, c.y + q, z + r)))) continue;
          const was = g.step; g.step = c.step; g.put(x, c.y, z, b, 0, h); g.step = was; added++;
        }
      }
      if (!added) return;
    }
  }

  /** Inner doorways can leave a tower corner standing on nothing until the roof is on. Lay the floor block beside it with the walls. */
  footings() {
    const { g } = this;
    for (let n = 0; n < 12; n++) {
      const { held, list } = this.loose(['foundation', 'walls']);
      let added = 0;
      for (const c of list) for (let f = 0; f < 4; f++) {
        const q = g.get(c.x + DX[f], c.y, c.z + DZ[f]);
        if (!q || !['floors', 'roof'].includes(this.steps[q.step].phase) || !block(q.b).solid || !SIX.some(([a, b, e]) => held.has(key(q.x + a, q.y + b, q.z + e)))) continue;
        q.step = c.step; added++; break;
      }
      if (!added) return;
    }
  }

  // ---- Roofs ----------------------------------------------------------
  roofParts = new Map<V, { kind: RoofKind; emits: Emit[]; low: Map<number, number>; flat: boolean }>();
  /** The roof a volume ends up with. Wide steep roofs become plain gables. */
  roofKind(v: V) { return this.roofParts.get(v)!.kind; }
  private planRoof(v: V) {
    const { p } = this, S = v.S, base = this.plane(S), g0 = v.grow[S - 1];
    const emits: Emit[] = [], low = new Map<number, number>();
    const m = v.mask[S - 1], xs = [...m].map(ux), zs = [...m].map(uz);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    let kind = v.roof;
    const half = (v.axis === 1 ? z1 - z0 : x1 - x0) / 2, minHalf = Math.min(x1 - x0, z1 - z0) / 2;
    if (kind === 'steep' && half > 5) kind = 'gable';
    const flatKind = kind === 'flat' || kind === 'terrace' || kind === 'crenel';
    const over = flatKind || kind.startsWith('glass') || kind === 'dome' ? 0 : v.over ?? Math.max(1, Math.min(this.style.over, minHalf < 4 ? 1 : 2));
    const ext = this.outline(v, g0 + over);
    const put = (x: number, y: number, z: number, b: string, f = 0, h = 0) => { emits.push({ x, y, z, b, f, h }); const c = k2(x, z); low.set(c, Math.min(low.get(c) ?? 999, y)); v.roofH.set(c, Math.max(v.roofH.get(c) ?? -99, y)); };
    const R = p.roof, T = p.trim;
    const cx = v.cx, cz = v.cz;

    if (flatKind) {
      for (const c of m) {
        const x = ux(c), z = uz(c), edge = !v.inner[S - 1].has(c);
        if (!edge) put(x, base, z, kind === 'terrace' ? p.floor2 : R.full);
        else if (kind === 'flat') put(x, base + 1, z, R.slab);
        else if (kind === 'crenel') { put(x, base + 1, z, this.masonry ? p.base.full : p.wall); if ((x + z) % 2 === 0) put(x, base + 2, z, T.slab); }
        else put(x, base + 1, z, this.style.modern ? 'glass_pane' : p.base.wall ?? p.wood.fence);
      }
    } else if (['gable', 'steep', 'low'].includes(kind) || ((kind === 'hip' || kind === 'pagoda' || kind === 'spire' || kind === 'mansard') && v.shape === 'rect')) {
      const gable = ['gable', 'steep', 'low'].includes(kind);
      const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over;
      const steep = kind === 'steep' || (kind === 'spire' && minHalf <= 5) || kind === 'mansard';
      const tm = Math.floor((gable ? (v.axis === 1 ? Z1 - Z0 : X1 - X0) : Math.min(X1 - X0, Z1 - Z0)) / 2);
      for (const c of ext) {
        const x = ux(c), z = uz(c);
        const d = [z - Z0, X1 - x, Z1 - z, x - X0]; // distance from north, east, south, west edges
        const sides = gable ? (v.axis === 1 ? [0, 2] : [3, 1]) : [0, 2, 3, 1];
        let s = sides[0];
        for (const q of sides) if (d[q] < d[s]) s = q;
        const t = d[s], q = t - over, up = opp(s);
        const verge = gable && (v.axis === 1 ? x === X0 || x === X1 : z === Z0 || z === Z1);
        const M = verge ? T : R;
        const ridge = t === tm;
        // Rings only touch at their edges. One hidden block per ring at the back gives the next ring something to hold on to.
        const rib = !gable && s === 0 && x === Math.round(cx) && q >= 1;
        if (kind === 'mansard' && q >= 3) { put(x, base + 6, z, R.full); continue; }
        if (kind === 'low') { put(x, base + 1 + Math.floor(q / 2), z, M.slab, 0, ((q % 2) + 2) % 2); continue; }
        if (kind === 'pagoda') {
          const e = q + 2;
          if (e <= 0) put(x, base, z, R.slab, 0, 0);
          else if (e === 1) put(x, base, z, R.slab, 0, 1);
          else if (ridge) put(x, base + e - 1, z, T.slab, 0, 0);
          else put(x, base + e - 1, z, R.stair, up);
          if (rib) put(x, base + e - 2, z, R.full);
          if (t === 0 && (d[0] === 0 || d[2] === 0) && (d[1] === 0 || d[3] === 0)) put(x, base + 1, z, T.slab);
          continue;
        }
        if (steep) {
          const y = base + 1 + 2 * q;
          if (rib) put(x, y - 1, z, R.full);
          if (q < 0) { put(x, y, z, M.stair, up, 1); put(x, y + 1, z, M.stair, up); }
          else if (ridge) { put(x, y, z, M.full); put(x, y + 1, z, T.slab); }
          else { put(x, y, z, M.full); put(x, y + 1, z, M.stair, up); }
        } else {
          if (rib) put(x, base + q, z, R.full);
          if (ridge) put(x, base + 1 + q, z, T.slab); else put(x, base + 1 + q, z, M.stair, up);
        }
      }
    } else if (kind === 'shed') {
      // Rises away from the open side: toward the main building, or to the back.
      const mainV = this.vols[0];
      const dir = v.id === 0 ? 0 : Math.abs(mainV.cx - v.cx) > Math.abs(mainV.cz - v.cz) ? (mainV.cx > v.cx ? 1 : 3) : mainV.cz > v.cz ? 2 : 0;
      for (const c of ext) {
        const x = ux(c), z = uz(c), t = dir === 0 ? z1 + over - z : dir === 2 ? z - z0 + over : dir === 1 ? x - x0 + over : x1 + over - x;
        const q = t - over;
        put(x, base + 1 + Math.floor(q / 2), z, R.slab, 0, ((q % 2) + 2) % 2);
      }
    } else if (kind === 'sawtooth') {
      for (const c of ext) {
        const x = ux(c), z = uz(c), a = v.axis === 1 ? x - x0 : z - z0, L = v.axis === 1 ? x1 - x0 : z1 - z0;
        const i = ((a % 4) + 4) % 4, f = v.axis === 1 ? 1 : 2, last = a === L || i === 3;
        if (a < 0 || a > L) { put(x, base + 1, z, T.slab); continue; }
        put(x, base + 1 + i, z, i === 3 || a === L ? R.full : R.stair, f);
        if (last) for (let y = 0; y < i; y++) put(x, base + 1 + y, z, p.glassBlock);
      }
    } else {
      // Shells of revolution and glass roofs: a height for every column, filled down so there are no gaps.
      const rx = (x1 - x0) / 2 + over, rz = (z1 - z0) / 2 + over, rad = Math.min(rx, rz);
      const hAt = (x: number, z: number): number => {
        if (!ext.has(k2(x, z))) return -1;
        const ax = Math.abs(x - cx), az = Math.abs(z - cz);
        if (kind === 'barrel' || kind === 'glassbarrel') { const a = v.axis === 1 ? az / (rz + 0.35) : ax / (rx + 0.35), r = v.axis === 1 ? rz : rx; return Math.round(Math.sqrt(Math.max(0, 1 - a * a)) * r * 0.85); }
        if (kind === 'glassgable') return v.axis === 1 ? rz - az : rx - ax;
        const d = v.shape === 'rect' ? Math.pow(Math.pow(ax / (rx + 0.3), 2.6) + Math.pow(az / (rz + 0.3), 2.6), 1 / 2.6) : Math.hypot(ax, az) / (rad + 0.4);
        if (kind === 'dome' || kind === 'glassdome') return d > 1 ? 0 : Math.round(Math.sqrt(1 - d * d) * rad * (v.shape === 'rect' ? 0.85 : 1));
        return Math.max(0, Math.floor((1 - d) * (rad + 0.4) * (kind === 'spire' ? 2.3 : 1.25)));
      };
      const domeish = kind === 'dome' || kind === 'glassdome';
      const glass = kind.startsWith('glass');
      for (const c of ext) {
        const x = ux(c), z = uz(c), h = hAt(x, z);
        const off = domeish || glass ? 0 : over > 0 ? 0 : 1;
        const lowN = Math.min(hAt(x + 1, z), hAt(x - 1, z), hAt(x, z + 1), hAt(x, z - 1));
        const from = Math.min(h, Math.max(lowN + (kind === 'barrel' || kind === 'glassbarrel' || kind === 'glassgable' ? 1 : 0), 0));
        const dom = Math.abs(x - cx) > Math.abs(z - cz) ? (x > cx ? 3 : 1) : z > cz ? 0 : 2;
        const rib = glass && ((v.axis === 1 ? x - x0 : z - z0) % 4 === 0);
        const edge = !v.inner[S - 1].has(c);
        for (let y = from; y <= h; y++) {
          const yy = base + y + off;
          if (yy === base && edge && m.has(c)) continue;
          if (glass) { put(x, yy, z, rib ? T.full : p.glassBlock); continue; }
          const slope = y === h && y > 0 && hAt(x + DX[dom], z + DZ[dom]) > h;
          put(x, yy, z, slope ? R.stair : y === 0 && domeish ? p.floor2 : R.full, slope ? dom : 0);
        }
      }
      const peak = Math.max(...emits.map((e) => e.y));
      if (!glass && v.shape !== 'rect') put(Math.round(cx), peak + 1, Math.round(cz), p.base.wall ?? p.wood.fence);
    }
    this.roofParts.set(v, { kind, emits, low, flat: flatKind });
  }

  /** True when another volume already fills that spot, so this roof has to stop there. */
  private roofBlocked(v: V, x: number, y: number, z: number) {
    const c = k2(x, z), yr = y - this.raise;
    for (const u of this.vols) {
      if (u === v) continue;
      if (yr <= u.S * this.H) { const k = Math.max(0, Math.min(u.S - 1, Math.floor((yr - 1) / this.H))); if (yr > 0 && u.mask[k].has(c)) return true; }
      else if (u.mask[u.S - 1].has(c)) { const h = u.roofH.get(c) ?? -99; if (y < h || (y === h && u.prio < v.prio)) return true; }
    }
    return false;
  }

  roofs() {
    const { g, p } = this;
    for (const v of [...this.vols].sort((a, b) => a.S - b.S || a.id - b.id)) {
      const { kind, emits, low, flat } = this.roofParts.get(v)!;
      const many = this.vols.length > 1;
      const kinds: Record<string, string> = {
        gable: `Lay ${nice(p.roof.stair)} in rows from both long sides, going up one block and in one block each row, until they meet at the ridge. Edge the two ends with ${nice(p.trim.stair)}.`,
        steep: `This roof is steep: each row is a full block with a stair on top, so it climbs two blocks for every block inward. Edge the ends with ${nice(p.trim.stair)}.`,
        low: `Use ${nice(p.roof.slab)}. Alternate bottom slabs and top slabs so the roof rises half a block per row.`,
        hip: `Lay ${nice(p.roof.stair)} around all four sides, one block up and one block in per ring, until the rings close at the top.`,
        pagoda: `Start with two flat rings of ${nice(p.roof.slab)} for the wide eaves, then climb with ${nice(p.roof.stair)} on all four sides. Raise each corner with one slab for the upward curl.`,
        flat: `Fill the top level with ${nice(p.roof.full)}, then run a low edge of ${nice(p.roof.slab)} around it.`,
        terrace: `Fill the top level with ${nice(p.floor2)} and fence the edge so you can use it as a terrace.`,
        crenel: `Fill the top level with ${nice(p.roof.full)}, add a full ring of ${nice(this.masonry ? p.base.full : p.wall)}, then a slab on every second block for the battlements.`,
        dome: `Work one height at a time. Each ring of ${nice(p.roof.full)} is a little smaller than the one below; use stairs where the grid shows a slope.`,
        cone: `Stack shrinking rings of ${nice(p.roof.full)}, with stairs on the sloped spots, up to a single block.`,
        spire: `Stack shrinking rings two blocks at a time in ${nice(p.roof.full)}, with a stair capping each one, up to the point.`,
        shed: `Use ${nice(p.roof.slab)} and raise each row by half a block so the whole roof leans one way.`,
        barrel: `Build the arch at one end first with ${nice(p.roof.full)} and stairs, then repeat it along the length.`,
        mansard: `Climb steeply for the first rows with a full block and a stair, then close the top flat with ${nice(p.roof.full)}.`,
        sawtooth: `Build repeating ramps of ${nice(p.roof.stair)}, four blocks long, and glaze the upright side of each with ${nice(p.glassBlock)}.`,
        glassgable: `Build a pitched roof from ${nice(p.glassBlock)}, with a rib of ${nice(p.trim.full)} every fourth row.`,
        glassbarrel: `Build an arched roof from ${nice(p.glassBlock)}, with a rib of ${nice(p.trim.full)} every fourth row.`,
        glassdome: `Build the dome one height at a time from ${nice(p.glassBlock)}, with ribs of ${nice(p.trim.full)}.`,
      };
      const stairs = emits.some((e) => block(e.b).shape === 'stairs');
      const hidden = !emits.some((e) => !this.roofBlocked(v, e.x, e.y, e.z) && !g.has(e.x, e.y, e.z));
      this.begin('roof', hidden ? `Edge the ledges of the ${v.label}` : many ? `Roof the ${v.label}` : 'Build the roof', hidden ? 'The storey above covers this part, so it needs no roof of its own. Finish the ledge where the wall steps back with a row of slabs or posts.' : kinds[kind],
        stairs ? 'To place a stair upside down, click the upper half of the block next to it.' : 'Sneak while you place edge blocks so you do not fall off.');
      // Close the wall up to the underside of the roof.
      if (!flat) {
        const base = this.plane(v.S);
        for (const c of v.mask[v.S - 1]) {
          if (v.inner[v.S - 1].has(c)) continue;
          const x = ux(c), z = uz(c), top = low.get(c) ?? 0;
          for (let y = base + 1; y < top; y++) {
            if (this.roofBlocked(v, x, y, z)) continue;
            const axis: 1 | 2 = v.shape === 'rect' && (x === v.x - v.grow[v.S - 1] || x === v.x + v.w - 1 + v.grow[v.S - 1]) ? 2 : 1;
            if (v.windows === 'glass') { g.put(x, y, z, p.glassBlock); continue; }
            const mid = axis === 1 ? x === Math.round(v.cx) : z === Math.round(v.cz);
            if (mid && y - base >= 2 && y - base <= 3 && top - base > 5 && v.shape === 'rect') { g.put(x, y, z, p.glass); this.winAt.add(y * 65536 + c); continue; }
            const o = this.style.infill({ u: axis === 1 ? x - v.x : z - v.z, v: 2, len: 9, k: this.masonry ? 0 : 1, S: v.S, H: this.H, corner: false, axis, r: hash3(x, y, z), p, y });
            if (typeof o === 'string') g.put(x, y, z, o); else g.put(x, y, z, o[0], o[1]);
          }
        }
      }
      for (const e of emits) {
        if (this.roofBlocked(v, e.x, e.y, e.z)) continue;
        if (e.y < this.raise + 4 && this.lane.has(k2(e.x, e.z))) continue; // head room on the front steps
        if (v.roof === 'crenel' && e.y === this.plane(v.S) + 2 && !g.has(e.x, e.y - 1, e.z)) continue;
        g.put(e.x, e.y, e.z, e.b, e.f, e.h);
      }
      this.setbacks(v);
    }
    this.tie(p.roof.slab, 1);
  }
  /** Eaves and terraces where an upper storey is narrower than the one below. */
  private setbacks(v: V) {
    const { g, p } = this;
    for (let k = 1; k < v.S; k++) {
      const lowM = v.mask[k - 1], up = v.mask[k], y = this.plane(k), step = v.grow[k - 1] - v.grow[k];
      if (this.style.skirt && v.shape === 'rect') {
        const e1 = this.outline(v, v.grow[k - 1] + 1), e2 = this.outline(v, v.grow[k - 1] + 2);
        const free = (x: number, yy: number, z: number) => !this.within(x, yy, z, v) && !this.within(x, yy + 1, z, v) && !this.vols.some((u) => u !== v && u.mask[u.S - 1].has(k2(x, z)) && (u.roofH.get(k2(x, z)) ?? -9) > yy);
        for (const c of e2) { if (up.has(c)) continue; const x = ux(c), z = uz(c);
          if (!e1.has(c)) { if (free(x, y, z)) g.put(x, y, z, p.roof.slab, 0, 0); }
          else if (!lowM.has(c)) { if (free(x, y, z)) g.put(x, y, z, p.roof.slab, 0, 1); }
          else if (step === 1 && free(x, y + 1, z)) { const f = x < v.x - v.grow[k] ? 1 : x > v.x + v.w - 1 + v.grow[k] ? 3 : z < v.z - v.grow[k] ? 2 : 0; g.put(x, y + 1, z, p.roof.stair, f); }
        }
        continue;
      }
      if (step <= 0) continue;
      for (const c of lowM) {
        if (up.has(c)) continue;
        const x = ux(c), z = uz(c);
        if (this.vols.some((u) => u !== v && k < u.S && u.mask[k].has(c))) continue;
        if (v.inner[k - 1].has(c)) g.put(x, y, z, p.floor2);
        else if (step === 1) g.put(x, y + 1, z, p.trim.slab);
        else g.put(x, y + 1, z, this.style.modern ? 'glass_pane' : p.base.wall ?? p.wood.fence);
      }
    }
  }
}
