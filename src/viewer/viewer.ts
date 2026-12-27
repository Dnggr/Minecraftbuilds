import { least, most } from '../engine/grid';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { block } from '../engine/blocks';
import type { Build } from '../engine/generate';
import { styleById } from '../engine/styles';
import { buildMeshes, textureArray, uniforms } from './mesh';
import { Walker, still } from './walk';
import { TEX_INDEX, averageColour } from './textures';

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export interface ViewOpts { still?: boolean; reducedMotion?: boolean; spin?: boolean; /** Keep the whole plot in view, not just the building. */ whole?: boolean }

export class Viewer {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(32, 1, 0.5, 600);
  private ctl: OrbitControls; private u = uniforms(); private parts: { dispose(): void }[] = [];
  private raf = 0; private dirty = true; private last = 0; private sun: THREE.DirectionalLight; private dead = false;
  private move: { t: number; d: number; from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3] } | null = null;
  private lift = { from: 0, to: 0, t: 1 };
  private ro?: ResizeObserver; private shownStep = -1; private roofOff = false;
  /** Set when the person has moved the camera, so steps stop moving it for them. */
  held = false;
  onFrame?: (dt: number) => void;
  /** Turns the camera around the build by itself, in radians a second. */
  orbit = 0;
  /** Keep to the clock even where frames are slow, rather than playing in slow motion. */
  onTime = false;
  /** Set while someone walks through the build. */
  walker: Walker | null = null; readonly input = still(); onRoom?: (room: number) => void; private inRoom = -2;

  constructor(private canvas: HTMLCanvasElement, public build: Build, private opts: ViewOpts = {}) {
    const st = styleById(build.id.style), dusk = build.dusk ?? !!st.dusk;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: !!opts.still, powerPreference: 'high-performance' });
    this.r.setPixelRatio(opts.still ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.r.toneMapping = THREE.NoToneMapping;
    this.scene.background = new THREE.Color(build.sky ?? st.sky);
    this.scene.fog = null;
    const { min, max } = build, cx = (min[0] + max[0] + 1) / 2, cz = (min[2] + max[2] + 1) / 2, rad = Math.hypot(max[0] - min[0], max[2] - min[2], max[1]) / 2 + 6;
    this.scene.add(new THREE.HemisphereLight(dusk ? '#a9a2e6' : '#eaf4ff', dusk ? '#4a3a63' : '#a08f78', dusk ? 1.55 : 1.9));
    const sun = new THREE.DirectionalLight(dusk ? '#c3b4ff' : '#fff1d6', dusk ? 1.25 : 2.3);
    sun.position.set(cx + rad * 0.75, rad * 1.5, cz + rad * 1.1); sun.target.position.set(cx, max[1] / 3, cz);
    sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048);
    Object.assign(s.camera, { left: -rad * 1.15, right: rad * 1.15, top: rad * 1.15, bottom: -rad * 1.15, near: 1, far: rad * 4 });
    s.bias = -0.0006; s.normalBias = 0.05;
    this.sun = sun;
    this.scene.add(sun, sun.target);
    this.u.uGlow.value = dusk ? 0.95 : 0.34;
    const m = buildMeshes(build, this.u);
    this.parts.push(m); this.scene.add(...m.meshes);
    this.addGround(build.ground);
    this.ctl = new OrbitControls(this.cam, canvas);
    Object.assign(this.ctl, { enableDamping: !opts.still, dampingFactor: 0.09, maxPolarAngle: Math.PI * 0.495, minDistance: 5, maxDistance: rad * 7, enablePan: true, zoomSpeed: 0.8 });
    this.ctl.addEventListener('change', () => { this.dirty = true; });
    this.ctl.addEventListener('start', () => { this.held = true; this.move = null; });
    if (!opts.still) { canvas.addEventListener('pointerdown', this.pressed); canvas.addEventListener('pointermove', this.drag); canvas.addEventListener('pointerup', this.lifted); canvas.addEventListener('pointercancel', this.lifted); }
    this.u.uP.value = build.cells.length + 999;
    this.resize();
    const [p, t] = this.pose(null); this.cam.position.copy(p); this.ctl.target.copy(t); this.ctl.update();
    if (!opts.still) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement ?? canvas); this.raf = requestAnimationFrame(this.tick); }
  }

  private addGround(id: string) {
    const { min, max } = this.build, pad = 5, x0 = min[0] - pad, z0 = min[2] - pad, w = max[0] - min[0] + 1 + pad * 2, d = max[2] - min[2] + 1 + pad * 2;
    const b = block(id), mk = (key: string, rx: number, ry: number) => {
      const src = textureArray().image.data as unknown as Uint8Array, i = TEX_INDEX[key] * 1024;
      const t = new THREE.DataTexture(new Uint8Array(src.slice(i, i + 1024)), 16, 16); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = true; t.anisotropy = 4; t.needsUpdate = true;
      return new THREE.MeshLambertMaterial({ map: t });
    };
    const side = mk(b.side, w, 1), side2 = mk(b.side, d, 1), top = mk(b.top, w, d);
    const g = new THREE.BoxGeometry(w, 1, d), mats = [side2, side2, top, top, side, side], mesh = new THREE.Mesh(g, mats);
    mesh.position.set(x0 + w / 2, -0.5, z0 + d / 2); mesh.receiveShadow = true;
    const under = ['grass_block', 'podzol', 'snow_block'].includes(id) ? 'dirt' : b.side;
    const m2 = [mk(under, d, 1), mk(under, d, 1), mk(under, w, d), mk(under, w, d), mk(under, w, 1), mk(under, w, 1)], low = new THREE.Mesh(g, m2);
    low.position.set(x0 + w / 2, -1.5, z0 + d / 2);
    this.scene.add(mesh, low);
    this.parts.push({ dispose() { g.dispose(); for (const m of [...mats, ...m2]) { m.map?.dispose(); m.dispose(); } } });
  }

  /** Camera position and target that show the whole build, or the inside while a floor is being furnished. */
  private pose(step: number | null): [THREE.Vector3, THREE.Vector3] {
    const { max, steps, cells } = this.build, st = step === null ? null : steps[step];
    const [x0, z0, x1, z1] = this.build.core;
    let lo = [x0, 0, z0], hi = [x1 + 1, max[1] + 1, z1 + 2], el = this.build.rise ?? (this.build.id.type === 'wonder' ? 0.2 : 0.4), az = this.build.turn === undefined ? 0.62 : (this.build.turn * Math.PI) / 180, k = 1;
    if (st && st.cut !== null) {
      const cs = cells.slice(st.from, st.to);
      lo = [least(cs.map((c) => c.x)), least(cs.map((c) => c.y)), least(cs.map((c) => c.z))]; hi = [most(cs.map((c) => c.x)) + 1, most(cs.map((c) => c.y)), most(cs.map((c) => c.z)) + 1];
      hi[1] = Math.min(hi[1], st.cut); lo[1] = Math.min(lo[1], hi[1]);
      const grow = Math.max(0, 11 - (hi[0] - lo[0]), 11 - (hi[2] - lo[2])) / 2; lo[0] -= grow; hi[0] += grow; lo[2] -= grow; hi[2] += grow;
      el = 0.98; az = 0.42; k = 0.98;
    } else if (st && !this.opts.whole) {
      // Follow the work up: the frame grows as the building does, and opens to the whole plot for walls, paths and gardens.
      hi[1] = Math.min(max[1], cells.slice(0, st.to).reduce((a, c) => Math.max(a, c.y), 0)) + 2;
      if (st.phase === 'foundation') { hi[1] = 4; el = 0.62; }
    }
    const mine = st && st.cut === null ? cells.slice(st.from, st.to) : [];
    const plot = this.opts.whole || mine.filter((c) => c.x < x0 - 2 || c.x > x1 + 2 || c.z < z0 - 2 || c.z > z1 + 3).length > mine.length / 3;
    const t = new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    // Fit the eight corners of the box into the view, whatever its shape.
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right);
    const tv = Math.tan((this.cam.fov * Math.PI) / 360), th = tv * this.cam.aspect; let dist = 6;
    for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).sub(t), z = v.dot(dir); dist = Math.max(dist, z + Math.abs(v.dot(right)) / th, z + Math.abs(v.dot(up)) / tv); }
    if (st && st.cut !== null) return [t.clone().addScaledVector(dir, dist * 1.07 * k), t];
    // A box is a poor guess for a building with spires, so close in on the blocks themselves: find where they land on screen, centre that, and move to where it just fits.
    const far = plot ? 99 : 1, pts = (st && !this.opts.whole ? cells.slice(0, st.to) : cells).filter((c) => c.x >= x0 - far && c.x <= x1 + far && c.z >= z0 - far && c.z <= z1 + far + 1 && c.y < hi[1]).map((c) => new THREE.Vector3(c.x + 0.5, c.y + 0.5, c.z + 0.5)), v = new THREE.Vector3();
    for (let i = 0; i < 6 && pts.length; i++) {
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
      for (const q of pts) { v.subVectors(q, t); const z = Math.max(1, dist - v.dot(dir)), x = v.dot(right) / z, y = v.dot(up) / z; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
      t.addScaledVector(right, ((a + b) / 2) * dist); t.y += (((c + d) / 2) * dist) / Math.cos(el);
      dist *= Math.max((b - a) / 2 / th, (d - c) / 2 / tv);
    }
    return [t.clone().addScaledVector(dir, dist * 1.08), t];
  }

  resize() {
    const p = this.canvas.parentElement; const w = this.opts.still ? this.canvas.width : p?.clientWidth || 300, h = this.opts.still ? this.canvas.height : p?.clientHeight || 300;
    if (!w || !h) return;
    this.r.setSize(w, h, !this.opts.still); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.dirty = true;
    if (!this.held && this.ctl) this.snap();
  }
  private snap() { const [p, t] = this.pose(this.shownStep < 0 ? null : this.shownStep); this.cam.position.copy(p); this.ctl.target.copy(t); this.ctl.update(); }

  /** Progress in blocks. Fractions keep a block in mid-fall. */
  setProgress(p: number, blocksPerSecond = 30) {
    const reduce = this.opts.reducedMotion;
    this.u.uFall.value = reduce ? 0.001 : Math.max(1, blocksPerSecond * 0.42);
    this.u.uP.value = p; this.dirty = true; this.r.shadowMap.needsUpdate = true;
  }
  /** Everything, landed. */
  finish() { this.u.uP.value = this.build.cells.length + 9999; this.dirty = true; this.r.shadowMap.needsUpdate = true; }

  /** Which step is on screen: moves the camera and lifts the roof when the work is inside. */
  setStep(i: number | null, now = false) {
    const n = i ?? -1; if (n === this.shownStep) return;
    this.shownStep = n;
    this.applyCut();
    if (now) { this.u.uLift.value = this.lift.to; this.lift.t = 1; this.snap(); return; }
    if (!this.held) this.glide(...this.pose(i));
  }
  setRoofOff(on: boolean) { this.roofOff = on; this.applyCut(); }
  private applyCut() {
    const st = this.build.steps[this.shownStep];
    // Chains that hang from a ceiling we have lifted off would float, so they go with it.
    let cut = st?.cut ?? null, from = this.shownStep + (st?.phase === 'lighting' ? 1 : 0);
    if (cut === null && this.roofOff) { const rooms = this.build.steps.filter((s) => s.cut !== null); cut = most(rooms.map((s) => s.cut!)); from = 1e6; }
    if (cut === null) this.lift = { from: this.u.uLift.value, to: 0, t: 0 };
    else {
      const was = this.u.uCut.value, down = this.u.uLift.value;
      this.u.uCut.value = cut; this.u.uCutStep.value = from;
      if (was !== cut || down < 1) this.lift = { from: was === cut ? down : was < 900 && down === 1 && cut > was ? 1 : 0, to: 1, t: 0 };
    }
    if (this.opts.still || this.opts.reducedMotion) { this.u.uLift.value = this.lift.to; this.lift.t = 1; }
    this.dirty = true; this.r.shadowMap.needsUpdate = true;
  }
  /** Go inside on foot, starting at the front path. */
  enter() {
    this.held = true; this.move = null; this.roofOff = false; this.lift = { from: 0, to: 0, t: 1 }; this.u.uLift.value = 0; this.u.uCut.value = 999;
    Object.assign(this.input, still()); this.walker = new Walker(this.build); this.inRoom = -2; this.ctl.enabled = false;
    this.cam.fov = 72; this.cam.near = 0.05; this.cam.updateProjectionMatrix(); this.finish();
  }
  leave() {
    if (!this.walker) return;
    this.walker = null; this.ctl.enabled = true; this.cam.fov = 32; this.cam.near = 0.5; this.cam.updateProjectionMatrix();
    this.held = false; this.snap(); this.dirty = true;
  }
  goTo(room: number) { this.walker?.go(room); this.dirty = true; }
  private stroll(dt: number) {
    const w = this.walker!; if (w.step(dt, this.input)) this.dirty = true;
    if (w.room !== this.inRoom) { this.inRoom = w.room; this.onRoom?.(w.room); }
    if (!this.dirty) return;
    this.cam.position.set(w.x, w.y + w.eye, w.z); const c = Math.cos(w.pitch); this.cam.lookAt(w.x + Math.sin(w.yaw) * c, w.y + w.eye + Math.sin(w.pitch), w.z - Math.cos(w.yaw) * c);
  }
  private drag = (e: PointerEvent) => {
    const w = this.walker; if (!w || !(e.buttons & 1) || !e.isPrimary && e.pointerType === 'mouse') return;
    const was = this.points.get(e.pointerId); this.points.set(e.pointerId, [e.clientX, e.clientY]); if (!was) return;
    const k = e.pointerType === 'touch' ? 0.007 : 0.005; w.look((was[0] - e.clientX) * k, (e.clientY - was[1]) * k); this.dirty = true;
  };
  private points = new Map<number, [number, number]>();
  private lifted = (e: PointerEvent) => { this.points.delete(e.pointerId); };
  private pressed = (e: PointerEvent) => { if (this.walker) { this.points.set(e.pointerId, [e.clientX, e.clientY]); this.canvas.setPointerCapture(e.pointerId); } };
  resetView() { this.held = false; this.glide(...this.pose(this.shownStep < 0 ? null : this.shownStep)); }
  /** Starting place for a full turn: the best view, a step further back so nothing leaves the frame on the way round. */
  stepBack() { const [p, t] = this.pose(null); this.held = false; this.move = null; this.cam.position.copy(p.sub(t).multiplyScalar(1.16).add(t)); this.ctl.target.copy(t); this.ctl.update(); this.dirty = true; }
  zoom(k: number) { this.held = true; const t = this.ctl.target, p = t.clone().add(this.cam.position.clone().sub(t).multiplyScalar(k)); this.glide(p, t.clone(), 0.25); }
  turn(a: number) { this.held = true; const t = this.ctl.target; this.glide(this.cam.position.clone().sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(t), t.clone(), 0.35); }
  private glide(p: THREE.Vector3, t: THREE.Vector3, d = 1.1) {
    if (this.opts.still || this.opts.reducedMotion) { this.cam.position.copy(p); this.ctl.target.copy(t); this.ctl.update(); this.dirty = true; return; }
    this.move = { t: 0, d, from: [this.cam.position.clone(), this.ctl.target.clone()], to: [p, t] };
  }

  private tick = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(this.onTime ? 0.5 : 0.05, (now - (this.last || now)) / 1000); this.last = now;
    this.onFrame?.(dt);
    if (this.walker) { this.stroll(dt); if (this.dirty) { this.dirty = false; this.r.render(this.scene, this.cam); } return; }
    if (this.move) {
      const m = this.move; m.t = Math.min(1, m.t + dt / m.d); const k = ease(m.t);
      // Swing around the target rather than cutting through the building.
      const t = m.from[1].clone().lerp(m.to[1], k), a = new THREE.Spherical().setFromVector3(m.from[0].clone().sub(m.from[1])), b = new THREE.Spherical().setFromVector3(m.to[0].clone().sub(m.to[1]));
      let dth = b.theta - a.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI;
      this.cam.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * k, a.phi + (b.phi - a.phi) * k, a.theta + dth * k)).add(t);
      this.ctl.target.copy(t); this.dirty = true; if (m.t >= 1) this.move = null;
    } else if ((this.opts.spin || this.orbit) && !this.held) { const t = this.ctl.target; this.cam.position.sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * (this.orbit || 0.12)).add(t); this.dirty = true; }
    if (this.lift.t < 1) { this.lift.t = Math.min(1, this.lift.t + dt / 0.7); this.u.uLift.value = this.lift.from + (this.lift.to - this.lift.from) * ease(this.lift.t); if (this.lift.t >= 1 && this.lift.to === 0) this.u.uCut.value = 999; this.dirty = true; this.r.shadowMap.needsUpdate = true; }
    this.ctl.update();
    if (this.dirty) { this.dirty = false; this.r.render(this.scene, this.cam); }
  };
  /** The picture as a live video. Older browsers cannot do this. */
  stream(): MediaStream | null { return this.canvas.captureStream?.(30) ?? null; }
  renderNow() { this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam); }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.ctl.dispose(); this.parts.forEach((p) => p.dispose()); this.sun.dispose(); this.r.dispose();
    if (this.opts.still) return;
    this.r.forceContextLoss();
  }
}
export { averageColour };
