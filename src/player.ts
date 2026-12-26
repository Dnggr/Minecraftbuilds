/** Runs a build forward in time. Knows nothing about the screen, so it can be tested on its own. */
export interface Span { from: number; to: number }
export type Mode = 'idle' | 'step' | 'all';
const LAND = 0.42, READ = 1.1, LEAD = 0.45;

export class Player {
  /** -1 is the overview: everything built, nothing selected. */
  step = -1; mode: Mode = 'idle'; speed = 1; p: number; finished = false;
  private wait = 0; private settle = 1; private stage: 'lead' | 'run' | 'land' | 'read' = 'read';
  onChange?: () => void;
  constructor(public steps: Span[]) { this.p = this.total; }
  get total() { return this.steps[this.steps.length - 1]?.to ?? 0; }
  /** Short steps slow down so each block can be seen; long ones speed up so nobody waits. */
  get rate() { const s = this.steps[this.step]; if (!s) return 30; const n = s.to - s.from; return (n / Math.min(9, Math.max(1.6, n * 0.14))) * this.speed; }
  /** Rate to hand to the viewer. It grows from nothing as a step starts, so blocks that have landed stay down, and shrinks again as the last ones land. */
  get fall() { return this.rate * (1 - this.settle); }
  /** The block being placed right now. */
  get current() { return Math.max(0, Math.min(this.total - 1, Math.ceil(this.p) - 1)); }
  get playing() { return this.mode !== 'idle'; }

  goto(i: number, mode: Mode = 'step') {
    if (i < 0 || !this.steps.length) return this.overview();
    this.step = Math.min(i, this.steps.length - 1); this.finished = false;
    const s = this.steps[this.step];
    this.mode = mode;
    if (mode === 'idle') { this.p = s.to; this.settle = 1; this.stage = 'read'; } else { this.p = s.from; this.settle = 1; this.stage = 'lead'; this.wait = LEAD; }
    this.onChange?.();
  }
  overview(finished = false) { this.step = -1; this.mode = 'idle'; this.p = this.total; this.settle = 1; this.finished = finished; this.onChange?.(); }
  play() {
    if (this.step < 0) return this.goto(0, 'all');
    if (this.stage === 'read' && this.mode === 'idle') { if (this.step >= this.steps.length - 1) return this.goto(0, 'all'); return this.goto(this.step + 1, 'all'); }
    this.mode = 'all'; this.onChange?.();
  }
  pause() { if (this.mode !== 'idle') { this.mode = 'idle'; this.onChange?.(); } }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  next() { if (this.step >= this.steps.length - 1) this.overview(true); else this.goto(this.step + 1); }
  prev() { if (this.step <= 0) this.overview(); else this.goto(this.step - 1); }
  /** Moves time on. Returns true when the picture changed. */
  tick(dt: number): boolean {
    if (this.mode === 'idle' || this.step < 0) {
      // Pausing lets blocks in the air finish falling.
      if (this.settle < 1) { this.settle = Math.min(1, this.settle + dt / LAND); return true; }
      return false;
    }
    const s = this.steps[this.step];
    if (this.stage === 'lead') { this.wait -= dt; if (this.wait <= 0) { this.stage = 'run'; } return false; }
    if (this.stage === 'run') {
      this.settle = Math.max(0, this.settle - dt / LAND);
      this.p = Math.min(s.to, this.p + this.rate * dt);
      if (this.p >= s.to) this.stage = 'land';
      return true;
    }
    if (this.stage === 'land') { this.settle = Math.min(1, this.settle + dt / LAND); if (this.settle >= 1) { this.stage = 'read'; this.wait = READ / Math.max(1, this.speed); if (this.mode === 'step') { this.mode = 'idle'; this.onChange?.(); } } return true; }
    this.wait -= dt;
    if (this.wait <= 0) { if (this.step >= this.steps.length - 1) this.overview(true); else this.goto(this.step + 1, 'all'); return true; }
    return false;
  }
}
/** Turns ?step= into a step index. Anything that is not a number means the overview. */
export function readStep(search: string, count: number): number {
  const v = new URLSearchParams(search).get('step');
  if (v === null || !/^-?\d+$/.test(v.trim())) return -1;
  return Math.min(count, Math.max(1, parseInt(v, 10))) - 1;
}
