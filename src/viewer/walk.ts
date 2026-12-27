import { block } from '../engine/blocks';
import type { Build } from '../engine/generate';
import { DX, DZ, key, type Cell } from '../engine/grid';
import { model } from './shapes';

/** Things you pass through. Doors count, so they never need opening. */
const SOFT = new Set(['carpet', 'plant', 'torch', 'vine', 'sign', 'banner', 'candle', 'ladder', 'door', 'chain', 'water']);
const R = 0.27, TALL = 1.75, EYE = 1.6, STEP = 1.2, SPEED = 6, CLIMB = 5, FALL = 26, E = 1e-4;
type Solid = [number, number, number, number, number, number];
export interface Input { /** Forward is 1, back is -1. */ ahead: number; /** Right is 1, left is -1. */ side: number; turn: number; up: boolean; down: boolean }
export const still = (): Input => ({ ahead: 0, side: 0, turn: 0, up: false, down: false });

/** A person inside the build. Knows nothing about drawing. */
export class Walker {
  x = 0; y = 0; z = 0; /** 0 looks north, away from the front door. Turning right makes it grow. */ yaw = 0; pitch = 0; eye = EYE;
  private vy = 0; private ground = true; private cells = new Map<number, Cell>(); private shapes = new Map<number, Solid[]>();
  constructor(private build: Build) { for (const c of build.cells) this.cells.set(key(c.x, c.y, c.z), c); this.go(-1); }

  private at = (x: number, y: number, z: number) => (Math.abs(x) > 127 || Math.abs(z) > 127 || y < -1 ? undefined : this.cells.get(key(x, y, z)));
  private solids(x: number, y: number, z: number): Solid[] {
    const c = this.at(x, y, z); if (!c) return []; const k = key(x, y, z); let s = this.shapes.get(k);
    if (!s) {
      const { shape } = block(c.b), high = shape === 'fence' || shape === 'wall';
      // Hanging lanterns are out of the way. A lantern on the floor is not.
      s = SOFT.has(shape) || (shape === 'lantern' && c.h) ? [] : model(c, this.at).boxes.map((b): Solid => [x + b.a[0] / 16, y + b.a[1] / 16, z + b.a[2] / 16, x + b.b[0] / 16, high ? y + 1.5 : y + Math.min(16, b.b[1]) / 16, z + b.b[2] / 16]);
      this.shapes.set(k, s);
    }
    return s;
  }
  /** Boxes over or under someone standing at x, z, between two heights. */
  private near(x: number, z: number, y0: number, y1: number): Solid[] {
    const out: Solid[] = [];
    for (let i = Math.floor(x - R); i <= Math.floor(x + R); i++) for (let k = Math.floor(z - R); k <= Math.floor(z + R); k++) for (let j = Math.floor(y0) - 1; j <= Math.floor(y1); j++) for (const s of this.solids(i, j, k)) if (s[0] < x + R - E && s[3] > x - R + E && s[2] < z + R - E && s[5] > z - R + E && s[1] < y1 - E && s[4] > y0 + E) out.push(s);
    return out;
  }
  private fits(x: number, y: number, z: number) { return y >= -E && !this.near(x, z, y, y + TALL).length; }
  /** Beside a ladder at the feet or the chest. */
  get ladder() { const l = (y: number) => { const c = this.at(Math.floor(this.x), Math.floor(y), Math.floor(this.z)); return c?.b === 'ladder' ? c : null; }; return l(this.y + 0.02) ?? l(this.y + 0.9); }

  /** Move to a room by its number, or to the path outside with -1. */
  go(room: number) {
    const { tour } = this.build, [x, y, z] = tour.rooms[room]?.at ?? tour.start;
    this.x = x + 0.5; this.z = z + 0.5; this.y = Math.max(0, y); this.vy = 0; this.pitch = 0; this.eye = EYE; this.yaw = 0;
    // Path stones and thresholds can be higher than the ground.
    for (let i = 0; i < 24 && !this.fits(this.x, this.y, this.z); i++) this.y += 0.25;
    if (!tour.rooms[room]) return;
    // Look down the longest open line.
    let far = -1; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; let d = 0; while (d < 40 && !this.near(this.x + Math.sin(a) * d, this.z - Math.cos(a) * d, this.y + 1.2, this.y + 1.7).length) d += 0.5; if (d > far) { far = d; this.yaw = a; } }
  }
  /** The room you stand in, or -1. */
  get room() { const c = (Math.floor(this.z) + 128) * 256 + Math.floor(this.x) + 128; let best = -1;
    // A gallery can hang inside a tall hall. Then you are in the higher of the two.
    this.build.tour.rooms.forEach((r, i, all) => { if (this.y > r.y - 0.6 && this.y < r.top && r.cells.includes(c) && (best < 0 || r.y > all[best].y)) best = i; });
    return best; }
  look(right: number, up: number) { this.yaw += right; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + up)); }

  /** Returns whether anything changed. */
  step(dt: number, k: Input): boolean {
    const was = [this.x, this.y, this.z, this.yaw, this.eye];
    this.yaw += k.turn * 2.2 * dt;
    // Short moves, so nobody slips through a thin pane on a slow computer.
    const n = Math.max(1, Math.ceil(dt / 0.016)); for (let i = 0; i < n; i++) this.move(dt / n, k);
    this.eye += (EYE - this.eye) * Math.min(1, dt * 14); if (Math.abs(this.eye - EYE) < 0.002) this.eye = EYE;
    return [this.x, this.y, this.z, this.yaw, this.eye].some((v, i) => v !== was[i]);
  }
  private move(dt: number, k: Input) {
    const on = this.ladder, len = Math.max(1, Math.hypot(k.ahead, k.side)), s = Math.sin(this.yaw), c = Math.cos(this.yaw), d = (SPEED * dt) / len;
    const { min, max } = this.build, blocked = [(s * k.ahead + c * k.side) * d, (s * k.side - c * k.ahead) * d].map((v, i) => {
      if (!v) return false;
      const X = Math.max(min[0] - 4, Math.min(max[0] + 5, i ? this.x : this.x + v)), Z = Math.max(min[2] - 4, Math.min(max[2] + 5, i ? this.z + v : this.z));
      if (this.fits(X, this.y, Z)) { this.x = X; this.z = Z; return false; }
      if (!this.ground && !on) return true;
      // Walk up anything one block high.
      const tops = this.near(X, Z, this.y, this.y + TALL).map((b) => b[4]).filter((t) => t <= this.y + STEP).sort((a, b) => a - b);
      for (const t of tops) if (this.fits(X, t, Z) && this.fits(this.x, t, this.z)) { this.eye -= t - this.y; this.x = X; this.z = Z; this.y = t; this.vy = 0; return false; }
      return true;
    }).some(Boolean);
    if (on) {
      // Walking into the ladder climbs it, or goes down while looking down.
      const into = blocked && k.ahead > 0 && -DX[on.f] * s + DZ[on.f] * c > 0.5, up = k.up || (into && this.pitch > -0.6), down = k.down || (into && this.pitch <= -0.6);
      this.vy = up ? CLIMB : down ? -CLIMB : 0;
    } else if (k.up && this.ground) this.vy = 8.6; else this.vy -= FALL * dt;
    this.vy = Math.max(-40, this.vy); const dy = this.vy * dt; this.ground = false;
    if (dy > 0) { const top = Math.min(...this.near(this.x, this.z, this.y + TALL, this.y + TALL + dy).map((b) => b[1]), 1e9); this.y = Math.min(this.y + dy, Math.max(this.y, top - TALL)); if (top < 1e9) this.vy = 0; }
    else {
      const floor = Math.max(0, ...this.near(this.x, this.z, this.y + dy - 0.02, this.y).map((b) => b[4]).filter((t) => t <= this.y + 0.02));
      if (this.y + dy <= floor + E) { this.y = floor; this.vy = 0; this.ground = true; } else this.y += dy;
      if (on && !this.vy) this.ground = true;
    }
  }
}
