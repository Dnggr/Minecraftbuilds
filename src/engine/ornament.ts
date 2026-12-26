import { DX, DZ, hash3, opp } from './grid';
import { airOut, bounds, out, plot, roofTop, type Fn } from './outside';
import { k2, nice, ux, uz } from './shell';

/** Bay windows on the upper floors. They run before the window trim, which then leaves these windows alone. */
export const oriels: Fn = (s) => {
  const { p } = s, used = new Set<string>();
  const pick = s.wins.filter((w) => w.v.shape === 'rect' && w.k > 0 && w.f !== 0 && w.trim !== 'none' && w.y0 > s.plane(w.k) + 1)
    .sort((a, b) => a.k - b.k || Math.abs(a.cells[0][0] - a.v.cx) - Math.abs(b.cells[0][0] - b.v.cx));
  let n = 0;
  for (const w of pick) {
    const id = `${w.v.id}/${w.f}`; if (used.has(id) || n >= 6) continue;
    const ox = DX[w.f], oz = DZ[w.f], cols = [...new Set(w.cells.map((c) => k2(c[0], c[2])))], pl = s.plane(w.k);
    const ends = [w.left, w.right].map(([x, z]) => k2(x, z)), all = [...cols, ...ends];
    if (cols.length > 4 || all.some((c) => { for (let y = pl - 1; y <= w.y1 + 2; y++) for (const d of [1, 2]) if (!airOut(s, ux(c) + ox * d, y, uz(c) + oz * d)) return true; return !s.g.has(ux(c), pl, uz(c)); })) continue;
    if (!n) s.begin('detail', 'Hang the bay windows', `Push a bay one block out from the wall around the main upper windows. Hold it up with ${nice(p.trim.stair)} turned upside down, stand ${nice(p.post)} at both ends, glaze the front with ${nice(p.glass)}, and slope ${nice(p.roof.stair)} over the top. Leave the old window opening empty, so the bay is part of the room.`, 'Build the brackets first. Everything else stands on them.');
    used.add(id); n++; w.trim = 'none';
    for (const c of all) { const x = ux(c) + ox, z = uz(c) + oz; s.g.put(x, pl - 1, z, p.trim.stair, opp(w.f), 1); s.g.put(x, pl, z, p.trim.full); }
    for (const c of ends) for (let y = pl + 1; y <= w.y1 + 1; y++) s.g.put(ux(c) + ox, y, uz(c) + oz, p.post);
    for (const c of cols) for (let y = pl + 1; y <= w.y1 + 1; y++) s.g.put(ux(c) + ox, y, uz(c) + oz, y >= w.y0 && y <= w.y1 ? p.glass : p.trim.full);
    for (const c of all) s.g.put(ux(c) + ox, w.y1 + 2, uz(c) + oz, p.roof.stair, opp(w.f));
    for (const [x, y, z] of w.cells) s.g.del(x, y, z);
  }
};

/** Small gabled windows that stand on the long slopes of pitched roofs. */
export const dormers: Fn = (s) => {
  const { p } = s; let n = 0;
  for (const v of s.vols) {
    const kind = s.roofKind(v); if (!['gable', 'steep', 'hip', 'mansard'].includes(kind) || v.shape !== 'rect') continue;
    const b = bounds(v, v.S - 1), ridge = Math.max(...v.roofH.values());
    for (const f of kind === 'hip' || kind === 'mansard' ? [2, 1, 3] : v.axis === 1 ? [2, 0] : [1, 3]) {
      const along = f % 2 === 0, a0 = along ? b.x0 : b.z0, L = (along ? b.x1 - b.x0 : b.z1 - b.z0), room = kind === 'hip' ? 6 : 3;
      const m = Math.floor((L - room * 2 + 2) / 6) + 1; if (L < room * 2 || m < 1) continue;
      const mid = a0 + L / 2;
      for (let i = 0; i < m; i++) {
        const at = Math.round(mid + (i - (m - 1) / 2) * 6);
        /** Column at `a` along the slope and `t` blocks back from the wall line. */
        const col = (a: number, t: number): [number, number] => (along ? [at + a, (f === 2 ? b.z1 - t : b.z0 + t)] : [f === 1 ? b.x1 - t : b.x0 + t, at + a]);
        const [fx, fz] = col(0, 1), y0 = roofTop(s, fx, fz);
        if (y0 + 4 > ridge || [-2, -1, 0, 1, 2].some((a) => [0, 1, 2].some((t) => { const [x, z] = col(a, t), h = v.roofH.get(k2(x, z)); return h === undefined || roofTop(s, x, z) !== h; }))) continue;
        if (!n) s.begin('detail', 'Build the dormers', `Stand a small gabled window on the slope at each marked spot: side walls of ${nice(p.trim.full)}, a front of ${nice(p.wall)} with two ${nice(p.glass)} in it, and a roof of ${nice(p.roof.stair)} that runs back until it meets the main roof.`, 'Build one completely, then copy it. The spacing matters more than the size.');
        n++;
        const top = (x: number, z: number) => v.roofH.get(k2(x, z)) ?? -1, put = (a: number, t: number, y: number, m2: string, d = 0, h = 0) => { const [x, z] = col(a, t); if (y > top(x, z)) out(s, x, y, z, m2, d, h); };
        const right = along ? 1 : 2, left = opp(right);
        // Stop where the main roof rises over the little ridge, or the dormer would come out on the far side.
        let deep = 1; while (deep < 9 && top(...col(0, deep)) < y0 + 4) deep++;
        for (let t = 1; t < deep; t++) {
          for (const a of [-1, 1]) for (let y = y0 - 1; y <= y0 + 2; y++) put(a, t, y, t === 1 ? p.wall : p.trim.full);
          if (t === 1) { put(0, 1, y0 + 1, p.glass); put(0, 1, y0 + 2, p.glass); put(0, 1, y0 + 3, p.wall); } else put(0, t, y0 + 3, p.trim.full);
        }
        for (let t = 0; t < deep; t++) { put(-2, t, y0 + 2, p.roof.stair, right); put(2, t, y0 + 2, p.roof.stair, left); put(-1, t, y0 + 3, p.roof.stair, right); put(1, t, y0 + 3, p.roof.stair, left); put(0, t, y0 + 4, p.roof.slab); }
      }
    }
  }
};

/** Flat roofs are used, not left empty: skylights, planters and a pergola. */
export const rooftops: Fn = (s) => {
  const { p } = s, rail = p.wood.fence; let n = 0;
  for (const v of s.vols) {
    if (!['flat', 'terrace'].includes(s.roofKind(v)) || v.shape !== 'rect' || v.open) continue;
    const b = bounds(v, v.S - 1), y = s.plane(v.S) + 1, cx = Math.round((b.x0 + b.x1) / 2), cz = Math.round((b.z0 + b.z1) / 2);
    const free = (x0: number, x1: number, z0: number, z1: number, h: number) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { if (roofTop(s, x, z) !== y - 1) return false; for (let q = 0; q < h; q++) if (!airOut(s, x, y + q, z)) return false; } return true; };
    const i = n++ % 3;
    if (i === 0 && free(cx - 2, cx + 1, cz - 1, cz + 2, 2)) {
      s.begin('detail', `Set the skylight on the ${v.label}`, `Lay a 4 by 4 curb of ${nice(p.trim.full)} on the roof and cover the inside of it with ${nice(p.glassBlock)}, one block higher.`);
      for (let a = -2; a <= 1; a++) for (let c = -1; c <= 2; c++) { const e = a === -2 || a === 1 || c === -1 || c === 2; if (e) s.g.put(cx + a, y, cz + c, p.trim.full); else { s.g.put(cx + a, y, cz + c, p.glassBlock); s.g.put(cx + a, y + 1, cz + c, p.glassBlock); } }
    } else if (i === 1 && free(cx - 2, cx + 2, cz - 1, cz + 2, 4)) {
      s.begin('detail', `Build the pergola on the ${v.label}`, `Stand four posts of ${nice(rail)} three blocks high, join them with ${nice(p.wood.slab)}, and set two ${nice(p.wood.stair)} below as seats. Hang one lantern in the middle.`);
      for (const a of [-2, 2]) for (const c of [-1, 2]) for (let q = 0; q < 3; q++) s.g.put(cx + a, y + q, cz + c, rail);
      for (let a = -2; a <= 2; a++) for (let c = -1; c <= 2; c++) if (a % 2 === 0 || c === -1 || c === 2) s.g.put(cx + a, y + 3, cz + c, p.wood.slab);
      s.g.put(cx - 1, y, cz - 1, p.wood.stair, 0); s.g.put(cx + 1, y, cz - 1, p.wood.stair, 0); s.g.put(cx, y + 2, cz, 'lantern', 0, 1);
    } else {
      const spots: [number, number][] = []; for (let x = b.x0 + 2; x <= b.x1 - 2; x++) for (const z of [b.z0 + 2, b.z1 - 2]) if (free(x, x, z, z, 2)) spots.push([x, z]);
      if (spots.length < 4) continue;
      s.begin('detail', `Plant the roof of the ${v.label}`, `Lay a row of grass blocks along the front and back edge of the roof and plant ${nice(p.flower)}, ferns and small bushes of oak leaves on them.`);
      spots.forEach(([x, z], q) => { s.g.put(x, y, z, 'grass_block'); s.g.put(x, y + 1, z, q % 3 === 0 ? 'oak_leaves' : q % 3 === 1 ? p.flower : 'fern'); });
    }
  }
};

/** A moulding at every floor line, and brackets under the eaves. */
export const cornices: Fn = (s) => {
  // Lit floor bands are the point of a cyberpunk facade, so nothing may cover them.
  if (s.style.id === 'cyberpunk') return;
  const { p } = s, plain = !!s.style.modern;
  s.begin('detail', 'Run the mouldings', plain ? `Run ${nice(p.trim.slab)} around the outside at every floor line, in the top half of the space, so each storey throws a thin shadow.` : `Run ${nice(p.trim.stair)} upside down around the outside at every floor line. Under the roof, set one at every second block as a bracket.`, 'This is one block of depth, and it does more for a wall than any change of material.');
  for (const v of s.vols) {
    if (v.open || v.windows === 'glass') continue;
    for (let k = 1; k <= v.S; k++) {
      if (k < v.S && v.grow[k] !== v.grow[k - 1]) continue;
      const y = s.plane(k), eaves = k === v.S && !['flat', 'terrace', 'crenel'].includes(s.roofKind(v)), m = v.mask[k - 1];
      for (const c of m) { if (v.inner[k - 1].has(c)) continue; for (let f = 0; f < 4; f++) {
        const x = ux(c) + DX[f], z = uz(c) + DZ[f]; if (m.has(k2(x, z)) || !s.g.solid(ux(c), y, uz(c))) continue;
        if (eaves && (x + z) % 2 !== 0) continue;
        if (plain) out(s, x, y, z, p.trim.slab, 0, 1); else out(s, x, y, z, p.trim.stair, opp(f), 1);
      } }
    }
  }
};

/** Steps the foot of every wall out by one block. */
export const plinth: Fn = (s) => {
  if (s.style.stilts) return;
  const { p } = s, slab = !!s.style.modern, m = slab ? p.base.slab : p.base.stair;
  s.begin('detail', 'Step out the foot of the walls', slab ? `Lay ${nice(m)} on the ground along the foot of every wall.` : `Set ${nice(m)} on the ground along the foot of every wall, with the tall side against the wall.`);
  for (const v of s.vols) { if (v.open) continue; for (const c of v.mask[0]) { if (v.inner[0].has(c)) continue; for (let f = 0; f < 4; f++) { const x = ux(c) + DX[f], z = uz(c) + DZ[f]; if (!s.within(x, s.raise + 1, z)) out(s, x, 0, z, m, slab ? 0 : opp(f)); } } }
};

/** The castle's outer wall: a walk along the top, four corner towers and an open gate on the path. */
export const curtain: Fn = (s) => {
  const { p } = s, b = plot(s), gx = s.door.x, H = 6, stone = (x: number, y: number, z: number) => (hash3(x, y, z) < 0.3 ? p.base2 : p.base.full);
  const put = (x: number, y: number, z: number, m: string, f = 0, h = 0) => s.g.put(x, y, z, m, f, h);
  s.begin('detail', 'Raise the outer wall', `Build a wall of ${nice(p.base.full)} and ${nice(p.base2)} around the whole plot, ${H} blocks high. Leave a gap five blocks wide where the path leaves.`, 'Mark the four corners first. They are also the corners of the wall towers.');
  s.say((has) => `Build a wall of ${[p.base.full, p.base2].filter(has).map(nice).join(' and ')} around the whole plot, ${H} blocks high. Leave a gap five blocks wide where the path leaves.`);
  const ring: [number, number, number][] = [];
  for (let x = b.x0; x <= b.x1; x++) { ring.push([x, b.z0, 0]); if (Math.abs(x - gx) > 2) ring.push([x, b.z1, 2]); }
  for (let z = b.z0 + 1; z < b.z1; z++) ring.push([b.x0, z, 3], [b.x1, z, 1]);
  for (const [x, z] of ring) for (let y = 0; y < H; y++) put(x, y, z, stone(x, y, z));
  s.begin('detail', 'Lay the wall walk', `Hang ${nice(p.wood.slab)} along the inside of the outer wall, in the top half of the space five blocks up, two blocks wide. Then set ${nice(p.base.full)} on every second block of the wall as battlements.`);
  for (const [x, z, f] of ring) for (const d of [1, 2]) { const X = x - DX[f] * d, Z = z - DZ[f] * d; if (X > b.x0 && X < b.x1 && Z > b.z0 && Z < b.z1) put(X, H - 2, Z, p.wood.slab, 0, 1); }
  for (const [x, z] of ring) if ((x + z) % 2 === 0) put(x, H, z, p.base.full);
  s.begin('detail', 'Build the wall towers', `At each corner, and on both sides of the gate, build a hollow tower five blocks wide and ${H + 3} high from ${nice(p.base2)}. Floor the top with ${nice(p.wood.planks)}, ring it with ${nice(p.base.full)} and light it with one lantern.`);
  for (const [cx, cz] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1], [gx - 5, b.z1], [gx + 5, b.z1]]) {
    for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) {
      const e = Math.max(Math.abs(a), Math.abs(c)) === 2, cor = Math.abs(a) + Math.abs(c) === 4;
      if (cor) continue;
      if (e) { for (let y = 0; y < H + 3; y++) put(cx + a, y, cz + c, y > 2 && y < H + 1 && (a === 0 || c === 0) && y % 3 !== 2 ? 'iron_bars' : p.base2); put(cx + a, H + 3, cz + c, p.base.full); if ((a + c) % 2 === 0) put(cx + a, H + 4, cz + c, p.base.slab); }
      else put(cx + a, H + 2, cz + c, p.wood.planks);
    }
    put(cx, H + 3, cz, 'lantern');
  }
  s.begin('detail', 'Close the gate arch', `Bridge the gap between the two gate towers with ${nice(p.base2)}, starting five blocks up, and hang iron bars below as a raised portcullis.`);
  for (let a = -2; a <= 2; a++) { for (let y = H - 1; y <= H + 1; y++) put(gx + a, y, b.z1, p.base2); put(gx + a, H - 2, b.z1, 'iron_bars'); }
};

/** A low wall, fence or hedge around every other plot, with piers and a gate. */
export const boundary: Fn = (s) => {
  const { p } = s, b = plot(s), gx = s.door.x, hedge = s.style.modern && s.style.id !== 'cyberpunk', rural = ['barn', 'mill', 'smithy', 'cottage'].includes(s.type) && !s.style.modern;
  const low = p.base.full, top = hedge ? 'oak_leaves' : rural ? p.wood.fence : p.base.wall ?? p.wood.fence, pier = p.base2;
  s.begin('detail', rural ? 'Fence the plot' : hedge ? 'Plant the hedge around the plot' : 'Wall the plot', `Go around the whole plot with ${rural ? `two rows of ${nice(top)}, one on the other` : `one row of ${nice(low)} and ${nice(top)} on top`}. Stand a pier of ${nice(pier)} three blocks high at every sixth block and put a lantern on every second pier. Leave the path open and make the two gate piers one block higher.`);
  const ring: [number, number][] = [];
  for (let x = b.x0; x <= b.x1; x++) { ring.push([x, b.z0]); if (Math.abs(x - gx) > 1) ring.push([x, b.z1]); }
  for (let z = b.z0 + 1; z < b.z1; z++) ring.push([b.x0, z], [b.x1, z]);
  let n = 0;
  for (const [x, z] of ring) {
    const gate = z === b.z1 && Math.abs(x - gx) === 2, corner = (x === b.x0 || x === b.x1) && (z === b.z0 || z === b.z1), post = gate || corner || ((z === b.z0 || z === b.z1) && Math.abs(x - gx) > 4 ? (x - b.x0) % 6 === 0 && b.x1 - x > 3 : x === b.x0 || x === b.x1 ? (z - b.z0) % 6 === 0 && b.z1 - z > 3 : false);
    if (post) { const h = gate ? 4 : 3; for (let y = 0; y < h; y++) s.g.put(x, y, z, pier); if (gate || corner || n++ % 2 === 0) s.g.put(x, h, z, 'lantern'); else s.g.put(x, h, z, p.base.slab); }
    else { s.g.put(x, 0, z, rural ? top : low); s.g.put(x, 1, z, top); }
  }
};
