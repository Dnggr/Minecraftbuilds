import { DX, DZ, opp } from './grid';
import { boundary, cornices, curtain, dormers, oriels, plinth, rooftops } from './ornament';
import { airOut, biggest, bounds, flushTop, hang, mainVol, out, plot, roofTop, tallest, winHit, type Fn } from './outside';
import { Shell, k2, nice, ux, uz, type V } from './shell';

/** Everything on the outside after the roof: bays, window trim, dormers, style details, type features, mouldings and the grounds. */
export function exterior(s: Shell) {
  oriels(s);
  windowTrim(s);
  dormers(s);
  for (const e of s.plan.extras) EXTRAS[e]?.(s);
  for (const d of s.style.details) DETAILS[d](s);
  rooftops(s);
  cornices(s);
  plinth(s);
  yard(s);
  if (s.plan.extras.includes('curtain')) curtain(s); else boundary(s);
}

function windowTrim(s: Shell) {
  const { p } = s;
  const wins = s.wins.filter((w) => w.trim !== 'none');
  if (!wins.length) return;
  const t = wins[0].trim;
  const text: Record<string, string> = {
    shutter: `Hang ${nice(p.wood.trapdoor)} on both sides of every window and open them flat against the wall. Add ${nice(p.trim.stair)} upside down under each window as a sill.`,
    box: `Put ${nice(p.wood.trapdoor)} under each window as a flower-box front and an upside-down ${p.trim.stair.replace(/_/g, ' ')} above it.`,
    sill: `Place upside-down ${nice(p.trim.stair)} under every window as a sill, and ${nice(p.trim.slab)} above it.`,
    arch: `Frame the top of each window with ${nice(p.trim.stair)} so it reads as an arch, and put ${nice(p.trim.slab)} in the top half of the space below it as a sill.`,
    hood: `Put a row of ${nice(p.trim.slab)} above each window to throw a shadow on the wall.`,
    grille: `Open ${nice(p.wood.trapdoor)} flat over the lower half of each window as a screen.`,
    fin: `Run a thin upright of ${nice(p.trim.wall ?? p.base.wall ?? p.wood.fence)} down both sides of each window so the glass sits deep in the wall.`,
  };
  s.begin('detail', 'Frame the windows', text[t], t === 'shutter' || t === 'grille' ? 'Place a trapdoor against the wall, then right-click it so it folds flat.' : 'Depth is what makes a flat wall look finished. Do every window before you judge it.');
  if (t === 'arch') s.say((has) => (has(p.trim.stair) ? text.arch : `Put ${nice(p.trim.slab)} over the top of each window as a lintel.`));
  for (const w of wins) {
    const ox = DX[w.f], oz = DZ[w.f], inn = opp(w.f);
    const cols = [...new Set(w.cells.map((c) => k2(c[0], c[2])))];
    const row = (y: number, b: string, f: number, h: number) => cols.forEach((c) => out(s, ux(c) + ox, y, uz(c) + oz, b, f, h));
    const side = (fn: (x: number, z: number) => void) => { fn(w.left[0] + ox, w.left[1] + oz); fn(w.right[0] + ox, w.right[1] + oz); };
    const fin = p.trim.wall ?? p.base.wall ?? p.wood.fence;
    if (t === 'shutter') { side((x, z) => { for (let y = w.y0; y <= w.y1; y++) if (!winHit(s, x - ox, y, z - oz)) out(s, x, y, z, p.wood.trapdoor, w.f, 2); }); row(w.y0 - 1, p.trim.stair, inn, 1); }
    else if (t === 'box') { row(w.y0 - 1, p.wood.trapdoor, w.f, 1); row(w.y1 + 1, p.trim.stair, inn, 1); }
    else if (t === 'sill') { row(w.y0 - 1, p.trim.stair, inn, 1); row(w.y1 + 1, p.trim.slab, 0, 0); }
    else if (t === 'arch') { row(w.y1 + 1, p.trim.stair, inn, 1); row(w.y0 - 1, p.trim.slab, 0, 1); }
    else if (t === 'hood') row(w.y1 + 1, p.trim.slab, 0, 0);
    else if (t === 'grille') row(w.y0, p.wood.trapdoor, w.f, 2);
    else if (t === 'fin') side((x, z) => { for (let y = w.y0 - 1; y <= w.y1 + 1; y++) out(s, x, y, z, fin); });
  }
}

// ---- Style details ----------------------------------------------------

/** A chimney stands against an outside wall and always ends above the roof beside it. */
function chimney(s: Shell, big: boolean): void {
  // Wings take up the best walls, so go down the volumes by size until one has a free stretch.
  for (const v of big ? s.vols : [...s.vols].filter((q) => !q.open && q.windows !== 'glass' && q.shape === 'rect').sort((a, b) => b.w * b.d * b.S - a.w * a.d * a.S)) if (chimneyOn(s, v, big)) return;
}
function chimneyOn(s: Shell, v: V, big: boolean): boolean {
  const { p, g } = s, b = bounds(v, 0);
  const spots: [number, number, number][] = [];
  for (let z = b.z0 + 2; z <= b.z1 - 2; z++) { spots.push([b.x0 - 1, z, 1], [b.x1 + 1, z, 3]); }
  for (let x = b.x0 + 2; x <= b.x1 - 2; x++) spots.push([x, b.z0 - 1, 2]);
  const top = Math.max(...v.roofH.values());
  const ok = spots.filter(([x, z, f]) => {
    for (let y = 0; y <= s.plane(v.S); y++) if (s.within(x, y, z) || winHit(s, x + DX[f], y, z + DZ[f])) return false;
    return s.within(x + DX[f], s.raise + 1, z + DZ[f]);
  });
  if (!ok.length) return false;
  const [x, z] = ok[Math.floor(ok.length / 2)];
  let near = 0; for (let a = -2; a <= 2; a++) for (let b2 = -2; b2 <= 2; b2++) near = Math.max(near, roofTop(s, x + a, z + b2));
  const h = Math.min(top + 1, near + 2), m = big ? p.base2 : p.base.full;
  s.begin('detail', big ? 'Build the forge chimney' : 'Build the chimney', `Stack ${nice(m)} straight up the outside wall to height ${h + 1}, breaking roof blocks in the way. Put a campfire on top for the smoke and close it in with ${nice(p.wood.trapdoor)}.`, 'Swap the block under the campfire for a hay bale if you want the smoke to rise much higher.');
  for (let y = 0; y <= h; y++) g.set(x, y, z, m);
  g.set(x, h + 1, z, 'campfire');
  for (let f = 0; f < 4; f++) { out(s, x + DX[f], h + 1, z + DZ[f], p.wood.trapdoor, f, 2); if (big) { out(s, x + DX[f], 0, z + DZ[f], p.base.stair, opp(f)); } }
  return true;
}

const DETAILS: Record<string, Fn> = {
  chimney: (s) => { if (!s.plan.extras.includes('bigchimney')) chimney(s, false); },
  doorlamps(s) {
    const { x, z, y } = s.door, lamp = s.p.lamp.includes('lantern') ? s.p.lamp : 'lantern';
    s.begin('detail', 'Light the front door', `Put ${nice(s.p.trim.stair)} above the door as a small hood.`);
    s.say((has) => (has(s.p.trim.stair) ? `Put ${nice(s.p.trim.stair)} above the door as a small hood.` : 'Light the entrance.') + (has(lamp) ? ` Set one ${nice(s.p.base.wall ?? s.p.wood.fence).replace(/s$/, '')} on the wall beside the door and hang a ${lamp.replace(/_/g, ' ')} under it.` : ''));
    for (let a = -1; a <= 1; a++) if (!s.g.has(x + a, y + 2, z + 1)) s.g.put(x + a, y + 2, z + 1, s.p.trim.stair, 0, 1);
    for (const a of [-2, 2]) if (airOut(s, x + a, y + 2, z + 1) && airOut(s, x + a, y + 1, z + 1)) { s.g.put(x + a, y + 2, z + 1, s.p.trim.slab, 0, 1); s.g.set(x + a, y + 2, z + 1, s.p.base.wall ?? s.p.wood.fence); s.g.put(x + a, y + 1, z + 1, lamp, 0, 1); }
  },
  banners(s) {
    const v = tallest(s), k = Math.min(1, v.S - 1), pl = s.plane(k);
    s.begin('detail', 'Hang the banners', `Hang ${s.p.accent.replace(/_/g, ' ')} banners between the front windows, ${s.H - 2} blocks above the floor line.`);
    let n = 0;
    for (const { f, cells } of s.runs(v, k)) if (f === 2 || f === 1) for (let i = 1; i < cells.length - 1; i++) {
      const x = ux(cells[i]), z = uz(cells[i]), y = pl + s.H - 2;
      if (n < 6 && [y, y - 1].every((q) => s.g.solid(x, q, z) && airOut(s, x + DX[f], q, z + DZ[f])) && (i === 1 || i === cells.length - 2 || i % 4 === 0)) { out(s, x + DX[f], y, z + DZ[f], `${s.p.accent}_wall_banner`, f, 1); n++; }
    }
  },
  hoist(s) {
    const v = biggest(s), b = bounds(v, v.S - 1), x = Math.round(v.cx), y = s.plane(v.S) - 1;
    if (v.shape !== 'rect' || !airOut(s, x, y, b.z1 + 1)) return;
    s.begin('detail', 'Add the hoist beam', `Push a ${s.p.post.replace(/_/g, ' ')} beam out of the front gable.`);
    s.say((has) => `Push a ${s.p.post.replace(/_/g, ' ')} beam out of the front gable${has('chain') ? `, hang an iron chain from the end${has('lantern') ? ' and put a lantern under it' : ''}` : ''}. Merchants lifted goods to the loft with these.`);
    if (out(s, x, y, b.z1 + 1, s.p.post, 2)) { out(s, x, y, b.z1 + 2, s.p.post, 2); if (out(s, x, y - 1, b.z1 + 2, 'chain')) out(s, x, y - 2, b.z1 + 2, 'lantern', 0, 1); }
  },
  pipes(s) {
    const m = s.p.metal, rod = 'lightning_rod';
    s.begin('detail', 'Run the copper pipes', `Run pipes of ${nice(m)} and lightning rods up the walls from the ground to the eaves, with a joint block at each floor.`, 'Copper turns green over time. The waxed kind keeps the colour you see here.');
    let n = 0;
    for (const v of s.vols) for (const { f, cells } of s.runs(v, 0)) for (const i of [1, cells.length - 2]) {
      const c = cells[i]; if (c === undefined || n >= 7) continue;
      const x = ux(c) + DX[f], z = uz(c) + DZ[f];
      const H = s.plane(v.S) - 1;
      let free = !s.lane.has(k2(x, z)); for (let y = 0; y <= H; y++) if (!airOut(s, x, y, z) || winHit(s, ux(c), y, uz(c))) free = false;
      if (!free) continue;
      n++;
      for (let y = 0; y <= H; y++) out(s, x, y, z, y === 0 || y === H || (y - s.raise) % s.H === 0 ? m : rod, 0, 0);
    }
  },
  gear(s) {
    const v = tallest(s), k = v.S - 1, b = bounds(v, k), cx = Math.round(v.cx), y = s.plane(k) + 2, z = b.z1 + 1;
    const cells: [number, number, string][] = [];
    for (let a = -3; a <= 3; a++) for (let q = -3; q <= 3; q++) { const d = Math.hypot(a, q); if (d <= 0.5) cells.push([a, q, 'polished_deepslate']); else if (d > 1.9 && d < 2.9) cells.push([a, q, s.p.metal]); else if ((a === 0 || q === 0) && d <= 3) cells.push([a, q, d > 2.5 ? 'gold_block' : 'chiseled_deepslate']); }
    if (cells.some(([a, q]) => y + q < 0)) return;
    s.begin('detail', 'Mount the great gear', `Build a gear seven blocks wide flat on the front wall: a ring of ${nice(s.p.metal)}, four gold teeth, and a dark hub.`);
    s.say((has) => `Build a gear seven blocks wide flat on the front wall${has(s.p.metal) ? `: a ring of ${nice(s.p.metal)}, gold teeth and a dark hub` : ', with gold teeth and a dark hub'}. Where the building is in the way, leave that part of the gear out.`);
    for (const [a, q, m] of cells) out(s, cx + a, y + q, z, m);
  },
  smokestack(s) {
    const { p } = s;
    for (const v of [...s.vols].filter((q) => !q.open).sort((a, b) => b.w * b.d * b.S - a.w * a.d * a.S)) { const b = bounds(v, 0), h = s.plane(v.S) + 6; for (const [x, z] of [[b.x0 - 2, b.z0 + 1], [b.x1 + 2, b.z0 + 1], [b.x0 + 2, b.z0 - 2], [b.x1 - 2, b.z0 - 2]]) {
      let ok = true;
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let y = 0; y < h; y++) if (s.within(x + a, y, z + c) || (s.g.has(x + a, y, z + c) && y < s.plane(v.S) - 1)) ok = false;
      if (!ok) continue;
      s.begin('detail', 'Raise the smokestack', `Build a plus-shaped stack of ${nice(p.wall)} ${h} blocks tall beside the back wall. Band it with ${nice(p.trim.full)} and light a campfire inside the top.`);
      for (let y = 0; y < h; y++) { const m = y % 5 === 4 || y === h - 1 ? p.trim.full : p.wall; if (y < h - 1) s.g.set(x, y, z, m); for (let f = 0; f < 4; f++) s.g.set(x + DX[f], y, z + DZ[f], m); }
      s.g.set(x, h - 1, z, 'campfire');
      return;
    } }
  },
  tank(s) {
    const { p } = s;
    for (const [x, z] of s.vols.flatMap((v) => { const b = bounds(v, 0); return [[b.x1 + 3, b.z1 - 3], [b.x0 - 3, b.z1 - 3], [b.x1 + 3, b.z0 + 4], [b.x0 - 3, b.z0 + 4]]; })) {
      const cs: [number, number][] = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) cs.push([x + a, z + c]);
      if (cs.some(([a, c]) => [0, 1, 2, 3, 4, 5].some((y) => !airOut(s, a, y, c)) || s.lane.has(k2(a, c)))) continue;
      s.begin('detail', 'Set up the pressure tank', `Stand a 3 by 3 tank of ${nice(p.trim.full)} on four legs, cap it with slabs and put a lightning rod on top as the valve.`);
      for (const [a, c] of cs) { const cor = a !== x && c !== z; if (cor) s.g.put(a, 0, c, p.base.wall ?? p.wood.fence); for (let y = 1; y <= 3; y++) s.g.put(a, y, c, cor ? p.metal : p.trim.full); s.g.put(a, 4, c, p.trim.slab); }
      s.g.put(x, 5, z, 'lightning_rod');
      return;
    }
  },
  neon(s) {
    const v = [...s.vols].filter((q) => q.shape === 'rect').sort((a, b) => b.S - a.S)[0];
    if (!v) return;
    const top = flushTop(s, v), c1 = `${s.p.accent}_stained_glass`;
    s.begin('detail', 'Run the neon strips', `Run a strip of ${nice(c1)} up the front corners and back it with light: put sea lanterns at every floor line.`, 'Coloured glass in front of a light block tints the glow without mods.');
    s.say((has) => (has(c1) ? `Run a strip of ${nice(c1)} up the front corners and back it with light: put sea lanterns at every floor line.` : 'Set sea lanterns at every floor line on the front corners. They light the wall all the way up.'));
    const b = bounds(v, 0);
    for (const x of [b.x0 + 1, b.x1 - 1]) for (let y = 1; y <= top; y++) { if (winHit(s, x, y, b.z1)) continue; out(s, x, y, b.z1 + 1, (y - s.raise) % s.H === 0 ? 'sea_lantern' : c1); }
    for (const z of [b.z0 + 1]) for (let y = 1; y <= top; y++) if (!winHit(s, b.x1, y, z)) out(s, b.x1 + 1, y, z, (y - s.raise) % s.H === 0 ? 'sea_lantern' : c1);
  },
  acunits(s) {
    s.begin('detail', 'Bolt on the air units', 'Hang dispensers on the side walls as air conditioners, with iron bars on top of each as the grille.');
    let n = 0;
    for (const v of s.vols) for (let k = 0; k < v.S; k++) for (const { f, cells } of s.runs(v, k)) {
      if (f === 2 || n >= 9) continue;
      const i = (k * 3 + 2) % cells.length, c = cells[i], y = s.plane(k) + 1;
      const x = ux(c) + DX[f], z = uz(c) + DZ[f];
      if (!s.g.solid(ux(c), y, uz(c)) || !airOut(s, x, y, z) || !airOut(s, x, y + 1, z)) continue;
      if (out(s, x, y, z, 'dispenser', f)) { out(s, x, y + 1, z, 'iron_bars'); n++; }
    }
  },
  antenna(s) {
    const v = tallest(s), x = Math.round(v.cx) + 1, z = Math.round(v.cz) - 1, y = roofTop(s, x, z);
    s.begin('detail', 'Raise the antenna', 'Stack andesite walls six high on the roof, cross them with iron bars, and finish with a redstone block on top.');
    for (let i = 1; i <= 7; i++) out(s, x, y + i, z, i === 7 ? 'redstone_block' : 'andesite_wall');
    for (const [a, i] of [[1, 3], [-1, 3], [1, 5], [-1, 5]]) out(s, x + a, y + i, z, 'iron_bars');
  },
  billboard(s) {
    const v = tallest(s), k = Math.min(1, v.S - 1), b = bounds(v, k), y0 = s.plane(k) + 1, z = b.z1 + 1, x0 = Math.round(v.cx) - 2;
    const pic = s.variant === 0 ? ['.aaa.', 'a.w.a', 'aawaa', 'a.w.a', '.aaa.'] : s.variant === 1 ? ['w...w', '.waw.', '..a..', '.waw.', 'w...w'] : ['aawaa', '..w..', 'wwwww', '..w..', 'aawaa'];
    s.begin('detail', 'Light up the sign', `Build the 5 by 5 sign on the front wall from ${s.p.accent.replace(/_/g, ' ')} concrete and sea lanterns on black concrete. Copy it row by row from the grid.`);
    s.say((has) => `Build the 5 by 5 sign on the front wall from ${[`${s.p.accent}_concrete`, 'sea_lantern', 'black_concrete'].filter(has).map(nice).join(', ')}. Copy it row by row from the grid.`);
    pic.forEach((r, i) => [...r].forEach((ch, a) => out(s, x0 + a, y0 + 4 - i, z, ch === 'a' ? `${s.p.accent}_concrete` : ch === 'w' ? 'sea_lantern' : 'black_concrete')));
  },
  cables(s) {
    s.begin('detail', 'Drop the cables', 'Hang iron chains of different lengths from the roof edge down the side walls.');
    for (const v of s.vols) { const b = bounds(v, v.S - 1), top = s.plane(v.S); for (let i = 1; i < v.d; i += 3) { const z = b.z0 + i, len = 2 + ((i * 7) % 5); for (const x of [b.x0 - 1, b.x1 + 1]) { if (!s.g.has(x === b.x0 - 1 ? b.x0 : b.x1, top, z)) continue; for (let y = top; y > top - len; y--) if (!out(s, x, y, z, 'chain')) break; } } }
  },
  canopy(s) {
    const { x, z } = s.door, y = s.door.y + 3 - 1, m = s.style.id === 'brutalist' ? s.p.trim.full : s.p.trim.slab;
    s.begin('detail', 'Add the entrance canopy', `Push a flat canopy of ${nice(m)} five wide and three deep out over the front door. It hangs from the wall; no posts needed.`);
    for (let d = 1; d <= 3; d++) for (let a = -2; a <= 2; a++) if (!s.within(x + a, y, z + d)) s.g.put(x + a, y + (m === s.p.trim.slab ? 0 : 0), z + d, m, 0, 1);
  },
  balcony(s) { balconies(s, 1); },
  solar(s) {
    const v = biggest(s), b = bounds(v, v.S - 1), pts: [number, number, number][] = [];
    for (let x = b.x0 + 2; x <= b.x1 - 2; x++) for (let z = b.z0 + 2; z <= b.z1 - 2; z++) if ((x - b.x0) % 3 !== 1 && (z - b.z0) % 4 < 2) { const y = roofTop(s, x, z); if (y === s.plane(v.S)) pts.push([x, y + 1, z]); }
    if (pts.length < 4) return;
    s.begin('detail', 'Lay the roof panels', 'Lay the panels on the roof in pairs with blue carpet and leave walking rows between them.');
    for (const [x, y, z] of pts.slice(0, 28)) s.g.put(x, y, z, 'blue_carpet');
  },
  woodscreen(s) {
    const v = biggest(s), b = bounds(v, v.S - 1), f = s.p.wood.fence;
    if (v.shape !== 'rect') return;
    s.begin('detail', 'Add the timber screen', `Stand a row of ${nice(f)} from the ground to the roof line on the right side, one block apart, as a sun screen.`);
    for (let z = b.z0 + 1; z < b.z1; z += 2) { let ok = true; const x = b.x1 + 1; for (let y = 0; y <= s.plane(v.S); y++) if (!airOut(s, x, y, z)) ok = false; if (ok) for (let y = 0; y <= s.plane(v.S); y++) out(s, x, y, z, f); }
  },
  fins(s) {
    const m = s.p.trim.full;
    s.begin('detail', 'Add the concrete fins', `Run full-height uprights of ${nice(m)} up the walls between the windows, one block out from the wall.`, 'Keep the spacing identical on every side. Repetition is the whole look.');
    for (const v of s.vols) for (const { f, cells } of s.runs(v, 0)) { if (v.shape !== 'rect' || v.open) continue; for (const i of s.posts(cells.length, f === 2)) { const x = ux(cells[i]) + DX[f], z = uz(cells[i]) + DZ[f]; const top = flushTop(s, v); let ok = !s.lane.has(k2(x, z)); for (let y = 0; y <= top; y++) if (s.within(x, y, z, v)) ok = false; if (ok) for (let y = 0; y <= top; y++) if (!s.within(x, y, z)) out(s, x, y, z, m); } }
  },
  roofbox(s) {
    const v = biggest(s), y = roofTop(s, Math.round(v.cx), Math.round(v.cz) - 1) + 1, { p } = s;
    if (y - 1 !== s.plane(v.S)) return;
    s.begin('detail', 'Put the plant room on the roof', `Build a 5 by 3 box of ${nice(p.wall2)} on the roof, 3 high, with a vent of iron bars in front.`);
    for (let a = -2; a <= 2; a++) for (let c = -2; c <= 0; c++) for (let h = 0; h < 3; h++) { if (Math.abs(a) < 2 && c === -1 && h < 2) continue; out(s, Math.round(v.cx) + a, y + h, Math.round(v.cz) + c, h === 1 && c === 0 && Math.abs(a) < 2 ? 'iron_bars' : p.wall2); }
  },
  stairtower(s) {
    const v = tallest(s), b = bounds(v, 0), { p } = s, h = s.plane(v.S) + 4, z0 = b.z0 + 1;
    for (const [x, sx] of [[b.x0 - 1, -1], [b.x1 + 1, 1]]) {
      let ok = true;
      for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) for (let y = 0; y < h; y++) if (s.within(x + sx * a, y, z0 + c)) ok = false;
      if (!ok) continue;
      s.begin('detail', 'Build the service tower', `Stand a hollow 3 by 3 shaft of ${nice(p.wall)} against the side wall, ${h} blocks tall, with a slot of glass up the middle.`);
      for (let y = 0; y < h; y++) for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { if (a === 1 && c === 1 && y < h - 1) continue; s.g.set(x + sx * a, y, z0 + c, a === 2 && c === 1 && y > 1 && y < h - 2 ? p.glassBlock : p.wall); }
      return;
    }
  },
  hanglanterns(s) {
    s.begin('detail', 'Hang lanterns from the eaves', 'Hang a lantern under every corner of the lowest eaves.', 'Lanterns under the eaves also stop mobs from spawning by the walls.');
    for (const v of s.vols) { const b = bounds(v, 0); for (const x of [b.x0 - 1, b.x1 + 1]) for (const z of [b.z0 - 1, b.z1 + 1]) for (let y = s.raise + 2; y < s.plane(v.S) + 2; y++) { const a = s.g.get(x, y + 1, z); if (a && !s.g.has(x, y, z) && (a.b.endsWith('stairs') ? a.h === 0 : a.b.endsWith('slab') ? a.h === 0 : s.g.solid(x, y + 1, z))) { out(s, x, y, z, 'lantern', 0, 1); break; } } }
  },
  veranda(s) {
    const v = mainVol(s), b = bounds(v, 0), { p } = s, y = s.raise;
    if (v.shape !== 'rect' || y < 1) return;
    s.begin('detail', 'Build the veranda', `Run a deck of ${nice(p.wood.slab)} two blocks wide along the front at floor height, on ${nice(p.wood.fence)} posts, with a railing on the outer edge.`);
    for (let x = b.x0 - 1; x <= b.x1 + 1; x++) for (let d = 1; d <= 2; d++) {
      const z = b.z1 + d; if (s.within(x, y, z) || s.lane.has(k2(x, z)) || s.g.has(x, y, z)) continue;
      const edge = d === 2 || x === b.x0 - 1 || x === b.x1 + 1;
      if (edge && (x - b.x0) % 3 === 0) for (let q = 0; q < y; q++) out(s, x, q, z, p.wood.fence);
      s.g.put(x, y, z, p.wood.slab, 0, 1);
      if (edge && airOut(s, x, y + 1, z)) s.g.put(x, y + 1, z, p.wood.fence);
    }
  },
  finial(s) {
    s.begin('detail', 'Top the roofs', `Finish the highest point of each roof with ${nice(s.p.metal)} and a lightning rod.`);
    s.say((has) => (has(s.p.metal) ? `Finish the highest point of each roof with ${nice(s.p.metal)} and a lightning rod.` : 'Stand a lightning rod on the highest point of each roof.'));
    for (const v of s.vols) { const x = Math.round(v.cx), z = Math.round(v.cz); if (['flat', 'terrace', 'crenel'].includes(s.roofKind(v))) continue; let y = roofTop(s, x, z); const c = s.g.get(x, y, z)!; if (c.b.endsWith('slab') || !s.g.solid(x, y, z)) s.g.swap(x, y, z, s.p.metal); else { out(s, x, ++y, z, s.p.metal); } out(s, x, y + 1, z, 'lightning_rod'); }
  },
  buttress(s) {
    const { p } = s;
    s.begin('detail', 'Brace the walls with buttresses', `Against every second post, stack ${nice(p.base2)} one block out from the wall, two blocks out at the bottom, and slope each top with a stair.`);
    for (const v of s.vols) { if (v.shape !== 'rect') continue; for (const { f, cells } of s.runs(v, 0)) { s.posts(cells.length, f === 2).forEach((i) => {
      const x = ux(cells[i]), z = uz(cells[i]), top = flushTop(s, v) - 2, mid = s.raise + s.H - 2;
      for (const [d, h] of [[1, top], [2, mid]] as const) { const X = x + DX[f] * d, Z = z + DZ[f] * d; if (s.lane.has(k2(X, Z))) return; for (let y = 0; y <= h; y++) if (!airOut(s, X, y, Z) && s.within(X, y, Z)) return; for (let y = 0; y < h; y++) out(s, X, y, Z, p.base2); out(s, X, h, Z, p.base.stair, opp(f)); }
    }); } }
  },
  pinnacles(s) {
    const { p } = s, w = p.base.wall!;
    s.begin('detail', 'Set the pinnacles', `Put a small spire on each roof corner: one ${p.base2.replace(/_/g, ' ')} block, two ${nice(w)} and a lightning rod.`);
    s.say((has) => `Put a small spire on each roof corner: ${has(p.base2) ? `one ${p.base2.replace(/_/g, ' ')} block, ` : ''}two ${nice(w)} and a lightning rod.`);
    for (const v of s.vols) { if (v.shape !== 'rect') continue; const b = bounds(v, v.S - 1); for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) { const y = roofTop(s, x, z); if (y < s.plane(v.S) || y > s.plane(v.S) + 4) continue; const c = s.g.get(x, y, z)!; if (c.b.endsWith('stairs') || c.b.endsWith('slab')) s.g.swap(x, y, z, p.base2); out(s, x, y + 1, z, w); out(s, x, y + 2, z, w); out(s, x, y + 3, z, 'lightning_rod'); } }
  },
  rosewindow(s) {
    const v = tallest(s), k = v.S - 1, b = bounds(v, k), cx = Math.round(v.cx), y = s.plane(k) + 3;
    if (v.shape !== 'rect' || v.w < 7) return;
    for (let a = -2; a <= 2; a++) for (let q = -2; q <= 2; q++) if (Math.hypot(a, q) <= 2.4 && !airOut(s, cx + a, y + q, b.z1 + 1)) return;
    s.begin('detail', 'Mount the rose window', `Build a round window five blocks wide on the front: a ring of ${nice(s.p.trim.full)} with ${nice(s.p.glassBlock)} inside and a gold centre.`);
    for (let a = -2; a <= 2; a++) for (let q = -2; q <= 2; q++) { const d = Math.hypot(a, q); if (d > 2.4) continue; out(s, cx + a, y + q, b.z1 + 1, d < 0.5 ? 'gold_block' : d > 1.5 ? s.p.trim.full : s.p.glassBlock); }
  },
  crystals(s) {
    s.begin('detail', 'Grow the crystals', 'Let amethyst grow from the roof edges: a block of amethyst with a cluster on top at each spot.');
    for (const v of s.vols) { const b = bounds(v, v.S - 1); let n = 0; for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z0], [b.x0, b.z0], [b.x1, b.z1]]) { const y = roofTop(s, x, z); if (y < s.plane(v.S) - 1 || n >= 2) continue; n++; s.g.set(x, y, z, 'amethyst_block'); out(s, x, y + 1, z, 'amethyst_block'); if (n === 1) out(s, x, y + 2, z, 'amethyst_block'); out(s, x, y + (n === 1 ? 3 : 2), z, 'amethyst_cluster'); } }
  },
  vines(s) {
    s.begin('detail', 'Let the vines grow', 'Let vines run down the side and back walls from the first floor line. Vary the lengths so it looks grown.');
    let n = 0;
    for (const v of s.vols) for (const { f, cells } of s.runs(v, 0)) cells.forEach((c, i) => {
      if (f === 2 || i % 3 !== 1 || n > 40) return;
      const x = ux(c), z = uz(c), X = x + DX[f], Z = z + DZ[f];
      for (let y = s.raise + s.H, q = 0; q < 2 + ((i * 5) % 4); y--, q++) { if (!s.g.solid(x, y, z) || !airOut(s, X, y, Z)) break; out(s, X, y, Z, 'vine', f); n++; }
    });
  },
  dragonheads(s) {
    const { p } = s;
    s.begin('detail', 'Carve the gable heads', `At each end of the ridge, step ${nice(p.trim.stair)} up and outward for the dragon neck and finish with one ${p.trim.slab.replace(/_/g, ' ')} as the tongue.`);
    s.say((has) => `At each end of the ridge, step ${nice(p.trim.stair)} up and outward for the dragon neck${has(p.trim.slab) ? ` and finish with one ${p.trim.slab.replace(/_/g, ' ')} as the tongue` : ''}.`);
    for (const v of s.vols) { if (!['gable', 'steep', 'low'].includes(s.roofKind(v))) continue; const b = bounds(v, v.S - 1); for (const e of [0, 1]) {
      const f = v.axis === 1 ? (e ? 1 : 3) : e ? 2 : 0, x = v.axis === 1 ? (e ? b.x1 + 1 : b.x0 - 1) : Math.round(v.cx), z = v.axis === 1 ? Math.round(v.cz) : e ? b.z1 + 1 : b.z0 - 1;
      const y = roofTop(s, x, z); if (y < s.plane(v.S)) continue;
      s.g.swap(x, y, z, p.trim.full); out(s, x, y + 1, z, p.trim.stair, f); out(s, x + DX[f], y + 1, z + DZ[f], p.trim.full); out(s, x + DX[f], y + 2, z + DZ[f], p.trim.stair, opp(f)); out(s, x + 2 * DX[f], y + 1, z + 2 * DZ[f], p.trim.slab);
    } }
  },
  shields(s) { DETAILS.banners(s); },
  vigas(s) {
    s.begin('detail', 'Push the roof beams through', `Let ${nice(s.p.wood.stripped)} poke one block out of the wall just under each roof line, every second block.`);
    for (const v of s.vols) if (!v.open) for (const { f, cells } of s.runs(v, v.S - 1)) cells.forEach((c, i) => { if (i % 2 === 1 && i < cells.length - 1) out(s, ux(c) + DX[f], s.plane(v.S) - 1, uz(c) + DZ[f], s.p.wood.stripped, f % 2 ? 1 : 2); });
  },
  shadecloth(s) {
    const v = mainVol(s), b = bounds(v, 0), a = `${s.p.accent}_wool`, y = s.raise + 4;
    s.begin('detail', 'Stretch the shade cloth', `Stand ${nice(s.p.wood.fence)} three blocks out from the wall and stretch ${nice(a)} and white wool between them in stripes.`);
    for (const side of [1, -1]) {
      const X = side === 1 ? b.x1 : b.x0; if (v.shape !== 'rect') return;
      const cols: [number, number][] = []; for (let d = 1; d <= 3; d++) for (let z = b.z0 + 1; z <= Math.min(b.z1 - 1, b.z0 + 6); z++) cols.push([X + side * d, z]);
      if (cols.some(([x, z]) => { for (let q = 0; q <= y; q++) if (!airOut(s, x, q, z)) return true; return false; })) continue;
      const zs = cols.map((c) => c[1]), z0 = Math.min(...zs), z1 = Math.max(...zs);
      for (const z of [z0, z1]) for (let q = 0; q < y - 1; q++) out(s, X + side * 3, q, z, s.p.wood.fence);
      for (const [x, z] of cols) out(s, x, Math.abs(x - X) === 3 ? y - 1 : y, z, (z - z0) % 2 ? 'white_wool' : a);
      return;
    }
  },
  windtower(s) {
    const v = biggest(s), b = bounds(v, v.S - 1), { p } = s, x0 = b.x0 + 1, z0 = b.z0 + 1, y0 = s.plane(v.S) + 1;
    if (roofTop(s, x0 + 1, z0 + 1) !== y0 - 1) return;
    s.begin('detail', 'Raise the wind tower', `Build a 3 by 3 tower of ${nice(p.wall)} on the back corner of the roof, 6 high, with open slots of ${nice(p.wood.fence)} near the top.`);
    for (let h = 0; h < 6; h++) for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { if (a === 1 && c === 1 && h < 5) continue; const slot = (h === 3 || h === 4) && (a === 1 || c === 1); s.g.put(x0 + a, y0 + h, z0 + c, h === 5 ? p.trim.slab : slot ? p.wood.fence : p.wall); }
  },
  colonnade(s) {
    const v = mainVol(s), b = bounds(v, 0), { p } = s, H = s.plane(1), zc = b.z1 + 3;
    if (v.shape !== 'rect') return;
    const xs: number[] = []; for (let x = b.x0; x <= b.x1; x += 1) xs.push(x);
    const clear = xs.filter((x) => { for (let d = 1; d <= 3; d++) for (let y = s.raise; y <= H; y++) if (s.within(x, y, b.z1 + d)) return false; return true; });
    if (clear.length < 5) return;
    const x0 = Math.min(...clear), x1 = Math.max(...clear);
    s.begin('detail', 'Stand the columns', `Extend the base three blocks forward and stand quartz columns along its front edge, up to the ring. Close the top with ${nice(p.trim.full)}, then slabs.`, 'Put a stair upside down on each side of a column top to make a capital.');
    for (let x = x0; x <= x1; x++) for (let d = 1; d <= 3; d++) { const z = b.z1 + d; if (s.lane.has(k2(x, z))) { continue; } for (let y = 0; y <= s.raise; y++) s.g.put(x, y, z, y === s.raise ? p.base.full : p.base2); }
    for (let x = x0; x <= x1; x++) for (let d = 1; d <= 3; d++) { const z = b.z1 + d; if (d === 3) s.g.set(x, H, z, p.trim.full); else s.g.put(x, H, z, p.trim.slab, 0, 1); s.g.put(x, H + 1, z, p.trim.slab); }
    for (let i = 0; ; i++) { const l = x0 + i * 3, r = x1 - i * 3; if (l >= r) break; for (const x of [l, r]) { if (Math.abs(x - s.door.x) < 2) continue; for (let y = s.raise + 1; y < H; y++) s.g.put(x, y, zc, y === s.raise + 1 || y === H - 1 ? 'chiseled_quartz_block' : 'quartz_pillar'); } }
  },
};

function balconies(s: Shell, max: number) {
  const { p } = s, rail = s.style.modern ? 'glass_pane' : p.wood.fence;
  s.begin('detail', max > 1 ? 'Add the balconies' : 'Add a balcony', `Under the upper front windows, push a floor of ${nice(p.trim.slab)} two blocks out and fence it with ${nice(rail)}.`);
  let n = 0;
  for (const v of s.vols) for (let k = 1; k < v.S; k++) {
    for (const w of s.wins.filter((q) => q.v === v && q.k === k && (q.f === 2 || (max > 1 && q.f === 1)))) {
      if (n >= max * 4 && max === 1) return;
      const y = s.plane(k), ox = DX[w.f], oz = DZ[w.f], ax = w.f % 2 === 0 ? 1 : 0, az = 1 - ax;
      const xs = w.cells.map((c) => c[0]), zs = w.cells.map((c) => c[2]);
      const L = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)), mx = Math.min(...xs), mz = Math.min(...zs);
      const cs: [number, number, boolean][] = [];
      for (let i = -1; i <= L + 1; i++) for (let d = 1; d <= 2; d++) cs.push([mx + ax * i + ox * d, mz + az * i + oz * d, d === 2 || i === -1 || i === L + 1]);
      if (cs.some(([x, z]) => !airOut(s, x, y + 1, z) || s.within(x, y, z)) || cs.every(([x, z]) => !airOut(s, x, y, z))) continue; // no balcony where the eaves already run
      for (const [x, z, e] of cs) { s.g.put(x, y, z, p.trim.slab, 0, 1); if (e) s.g.put(x, y + 1, z, rail); }
      n++;
    }
  }
}

// ---- Type features ------------------------------------------------------
const EXTRAS: Record<string, Fn> = {
  porch(s) {
    const { x, z } = s.door, { p } = s, y = s.raise + 4, w = 3;
    const cols: [number, number][] = []; for (let a = -w; a <= w; a++) for (let d = 1; d <= 3; d++) cols.push([x + a, z + d]);
    if (cols.some(([a, c]) => s.within(a, y, c) || s.within(a, 1, c))) return;
    s.begin('detail', 'Build the front porch', `Stand two posts of ${nice(p.post)} three blocks out from the front wall and roof the porch with ${nice(p.roof.slab)}, edged in ${nice(p.trim.slab)}.`);
    for (const a of [-w, w]) for (const d of [3]) for (let q = 0; q < y; q++) s.g.put(x + a, q, z + d, q <= s.raise ? p.base.full : p.post);
    for (const [a, c] of cols) s.g.put(a, y, c, Math.abs(a - x) === w || c === z + 3 ? p.trim.slab : p.roof.slab, 0, 0);
    for (const a of [-w, w]) s.g.set(x + a, y, z + 3, p.trim.full);
    hang(s, x, y - 1, z + 2);
  },
  awning(s) {
    const v = mainVol(s), b = bounds(v, 0), y = s.raise + 4, a = `${s.p.accent}_wool`;
    s.begin('detail', 'Stretch the awning', `Hang a striped awning over the shop window: ${nice(a)} and white wool, two rows deep.`);
    for (let x = b.x0; x <= b.x1; x++) { const m = (x - b.x0) % 2 ? 'white_wool' : a; for (const [d, q] of [[1, y], [2, y]]) { if (!s.within(x, q, b.z1 + d) && !(d === 2 && q < s.door.y + 2)) s.g.put(x, q, b.z1 + d, m); } }
  },
  signboard(s) {
    const v = mainVol(s), b = bounds(v, 0), sg = ['oak', 'spruce', 'dark_oak', 'birch', 'warped', 'cherry', 'jungle', 'acacia', 'crimson', 'mangrove'].find((w) => s.p.wood.planks.startsWith(w)) ?? 'oak';
    s.begin('detail', 'Put up the sign', 'Set the display by the entrance.');
    s.say((has) => `${has(`${sg}_wall_sign`) ? 'Hang a sign beside the entrance and write the name of the place on it. ' : ''}${[has('barrel') && 'a barrel', has('pumpkin') && 'a pumpkin'].filter(Boolean).join(' and ').replace(/^a/, 'Set a')}${has('barrel') || has('pumpkin') ? ' in front of the window as a display.' : ''}`);
    for (const a of [-2, 2]) { const x = s.door.x + a, y = s.door.y + 1; if (s.g.solid(x, y, b.z1) && airOut(s, x, y, b.z1 + 1)) out(s, x, y, b.z1 + 1, `${sg}_wall_sign`, 2); }
    // A barrel display by the door.
    for (const [x, m] of [[s.door.x + 3, 'barrel'], [s.door.x - 3, 'pumpkin']] as const) out(s, x, 0, b.z1 + 2, m);
  },
  bigchimney: (s) => chimney(s, true),
  bell(s) {
    const v = tallest(s), k = v.S - 1, x = Math.round(v.cx), z = Math.round(v.cz), y = s.plane(k) + s.H - 1;
    const a = s.g.get(x, y + 1, z);
    s.begin('detail', 'Mark the holy place', `Set ${nice(s.p.metal)} above the entrance, where everyone who walks in passes under it.`);
    const f = bounds(mainVol(s), 0), yy = s.door.y + 3;
    if (!winHit(s, s.door.x, yy, f.z1)) { if (airOut(s, s.door.x, yy, f.z1 + 1)) s.g.put(s.door.x, yy, f.z1 + 1, s.p.metal); }
    if (a) void a;
  },
  gate(s) {
    const { x, z } = s.door, { p } = s, h = s.raise + 7;
    const ok = (a: number, d: number) => !s.within(x + a, 1, z + d);
    if (![[-3, 1], [3, 1], [-3, 4], [3, 4]].every(([a, d]) => ok(a, d))) return;
    s.begin('detail', 'Build the gatehouse arch', `In front of the door, build two piers of ${nice(p.base2)} and join them ${h - 2} blocks up. Hang a portcullis of iron bars under the arch and top it with battlements.`);
    for (const d of [3, 4]) for (let a = -3; a <= 3; a++) for (let y = 0; y <= h; y++) {
      const pier = Math.abs(a) >= 2, arch = y >= h - 2;
      if (!pier && !arch) { if (d === 3 && y === h - 3) s.g.put(x + a, y, z + d, 'iron_bars'); continue; }
      if (y === h) { if (a % 2 !== 0) s.g.put(x + a, y, z + d, p.trim.slab); continue; }
      if (Math.abs(a) === 2 && y < h - 2 && y >= 0) { if (y === h - 3) s.g.put(x + a, y, z + d, p.base.stair, a > 0 ? 1 : 3, 1); else if (y > s.raise + 1) continue; else continue; } else s.g.put(x + a, y, z + d, p.base2);
    }
  },
  // Bands are part of the wall, so they change what the wall steps ask for instead of adding a step that rebuilds it.
  stripes(s) {
    const v = s.vols[0], a = `${s.p.accent}_concrete`, plain = new Set([s.p.wall, s.p.wall2, s.p.base2, s.p.base.full]);
    for (let k = 1; k < v.S - 1; k += 2) {
      let at = -1;
      for (const c of v.mask[k]) {
        if (v.inner[k].has(c)) continue;
        for (let y = s.plane(k) + 1; y < s.plane(k + 1); y++) { const q = s.g.get(ux(c), y, uz(c)); if (q && plain.has(q.b) && s.steps[q.step].title.startsWith('Fill')) { at = q.step; s.g.swap(ux(c), y, uz(c), a); } }
      }
      const st = s.steps[at], say = st?.say;
      if (say) st.say = (has) => `${say(has)} Build the tower wall on this floor in ${nice(a)}, so it can be told apart from far away.`;
    }
  },
  balconies: (s) => balconies(s, 3),
  sails(s) {
    const v = s.vols[0], x = Math.round(v.cx), y = s.plane(v.S) - 1, z = bounds(v, v.S - 1).z1, { p } = s, arm = Math.min(9, y - 3);
    s.begin('detail', 'Mount the sails', `Push an axle of ${nice(p.wood.log)} two blocks out of the front wall. Build four arms of ${nice(p.wood.fence)} from it, ${arm} blocks long, with white wool along one side of each.`, 'Start at the hub and work outward so every block has something to attach to.');
    s.g.put(x, y, z + 1, p.wood.log, 2); s.g.put(x, y, z + 2, p.wood.log, 2); s.g.put(x, y, z + 3, p.wood.log, 2);
    for (const [dx, dy, sx, sy] of [[0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0], [-1, 0, 0, 1]]) for (let i = 1; i <= arm; i++) {
      const X = x + dx * i, Y = y + dy * i; if (Y < 3 && s.lane.has(k2(X, z + 3))) continue;
      s.g.put(X, Y, z + 3, p.wood.fence); if (i > 1) for (let q = 1; q <= 2; q++) s.g.put(X + sx * q, Y + sy * q, z + 3, i % 3 === 0 && q === 2 ? p.wood.fence : 'white_wool');
    }
  },
  wheel(s) {
    const v = s.vols[0], b = bounds(v, 0), { p } = s, z = Math.round(v.cz), y = 4;
    for (const x of [b.x1 + 2, b.x0 - 2]) {
      const cs: [number, number, string][] = [];
      for (let a = -4; a <= 4; a++) for (let q = -4; q <= 4; q++) { const d = Math.hypot(a, q); if (d < 0.6) cs.push([a, q, p.wood.log]); else if (d > 3.1 && d < 4.5) cs.push([a, q, p.wood.planks]); else if ((a === 0 || q === 0) && d < 3.5) cs.push([a, q, p.wood.fence]); }
      if (cs.some(([a, q]) => !airOut(s, x, y + q, z + a)) || !cs.every(([a]) => !s.within(x > 0 ? x + 1 : x - 1, 1, z + a))) continue;
      s.begin('detail', 'Build the wheel', `Build a wheel nine blocks across, two blocks out from the side wall. Rim of ${nice(p.wood.planks)}, spokes of ${nice(p.wood.fence)}, joined to the wall by one log axle.`);
      const ax = x > 0 ? x - 1 : x + 1;
      s.g.put(ax, y, z, p.wood.log, 1);
      for (const [a, q, m] of cs) s.g.put(x, y + q, z + a, m, m === p.wood.log ? 1 : 0);
      return;
    }
  },
  field(s) {
    const b = bounds(s.vols[0], 0), fp = s.footprint(1), z0 = b.z1 + 4, w = 7;
    for (const x0 of [b.x0 - 6, b.x1]) {
      const cs: [number, number][] = []; for (let a = 0; a < w; a++) for (let c = 0; c < 6; c++) cs.push([x0 + a, z0 + c]);
      if (cs.some(([x, z]) => fp.has(k2(x, z)) || s.lane.has(k2(x, z)) || s.g.has(x, 0, z))) continue;
      s.begin('detail', 'Plant the field', `Dig out a ${w} by 6 patch, fill it with dirt and till it with a hoe, and run one row of water through the middle. Plant wheat, carrots and beetroots, and fence it.`, 'One water block keeps farmland wet for four blocks in every direction.');
      for (const [x, z] of cs) { const e = x === x0 || x === x0 + w - 1 || z === z0 || z === z0 + 5; if (e) { s.g.put(x, 0, z, s.p.wood.fence); continue; } if (x === x0 + 3) { s.g.set(x, -1, z, 'water'); continue; } s.g.set(x, -1, z, 'farmland'); s.g.put(x, 0, z, z % 3 === 0 ? 'carrots' : z % 3 === 1 ? 'wheat' : 'beetroots'); }
      return;
    }
  },
  dock(s) {
    const { x, z } = s.door;
    s.begin('detail', 'Stack the loading area', 'Stack barrels, crates and hay by the entrance, two high at most, so there is room to walk around them.');
    for (const [a, d, y, b] of [[4, 2, 0, 'barrel'], [5, 2, 0, 'barrel'], [4, 2, 1, 'barrel'], [5, 3, 0, 'hay_block'], [-4, 2, 0, 'hay_block'], [-5, 2, 0, 'barrel'], [-5, 2, 1, 'hay_block'], [-4, 3, 0, 'chest']] as const) if (y === 0 || s.g.has(x + a, 0, z + d)) out(s, x + a, y, z + d, b, 2);
  },
};

// ---- Yard ---------------------------------------------------------------
function yard(s: Shell) {
  const { p, r } = s, names = s.style.yard;
  const fp = s.footprint(2), lot = plot(s), big = s.plan.extras.includes('curtain') ? 3 : 0;
  // Everything keeps two blocks clear of the wall around the plot, and off the path that leads to its gate.
  const X0 = lot.x0 + 2 + big, X1 = lot.x1 - 2 - big, Z0 = lot.z0 + 2 + big, Z1 = lot.z1 - 2 - big;
  for (let z = s.door.z + 1; z <= lot.z1 + 1; z++) for (let a = -1; a <= 1; a++) s.lane.add(k2(s.door.x + a, z));
  const dirt = s.style.ground;
  const soil = ['grass_block', 'podzol', 'coarse_dirt'].includes(dirt) ? dirt : 'grass_block';
  const taken = new Set<number>();
  const free = (x: number, z: number, h = 1) => { if (fp.has(k2(x, z)) || s.lane.has(k2(x, z)) || taken.has(k2(x, z))) return false; for (let y = 0; y < h; y++) if (s.g.has(x, y, z)) return false; return !s.g.has(x, -1, z); };
  const spot = (w: number, d: number, h: number, front: boolean): [number, number] | null => {
    const c: [number, number][] = [];
    for (let x = X0; x <= X1 - w + 1; x++) for (let z = Z0; z <= Z1 - d + 1; z++) if (!front || z + d > Z1 - 12) c.push([x, z]);
    for (const [x, z] of r.shuffle(c)) { let ok = true; for (let a = 0; a < w && ok; a++) for (let b = 0; b < d && ok; b++) if (!free(x + a, z + b, h)) ok = false; if (ok) { for (let a = -1; a <= w; a++) for (let b = -1; b <= d; b++) taken.add(k2(x + a, z + b)); return [x, z]; } }
    return null;
  };
  const plant = (x: number, z: number, b: string) => { s.g.set(x, -1, z, soil); s.g.put(x, 0, z, b); };
  // The large pieces go first, while there is still room for them.
  const pick = [...new Set(['path', 'gazebo', 'parterre', ...names, 'lampposts', 'benches'])].filter((n) => n !== 'lampposts' || !names.includes('neonposts'));
  const F: Record<string, () => void> = {
    path() {
      const m = s.style.modern ? 'smooth_stone_slab' : 'dirt_path';
      const mm = m === 'dirt_path' ? 'dirt_path' : p.base.full;
      const { x, z } = s.door;
      const how = dirt === 'grass_block' || dirt === 'coarse_dirt' ? 'Use a shovel on the ground to turn it into path, and lay dirt first wherever something else is in the way.' : 'Dig the strip out one block deep, lay dirt in it, then use a shovel on the dirt to turn it into path.';
      s.begin('detail', 'Lay the path', mm === 'dirt_path' ? `Lead a path three blocks wide from the door to the edge of the plot. ${how} Swap in some gravel and cobblestone.` : `Swap the ground in front of the door for ${nice(mm)} to make a path three blocks wide, all the way to the edge of the plot.`);
      for (let q = z + s.raise + 2, d = s.raise + 2; q <= lot.z1 + 1; q++, d++) for (let a = -1; a <= 1; a++) { const h = (x + a * 7 + d * 13 + 97) % 5; s.g.set(x + a, -1, q, mm === 'dirt_path' ? (h === 0 ? 'gravel' : h === 1 ? 'cobblestone' : mm) : h === 0 ? p.base2 : mm); }
    },
    tree() { tree(p.wood.log === 'warped_stem' || p.wood.log === 'crimson_stem' ? 'oak_log' : p.wood.log, p.wood.log.includes('stem') ? 'oak_leaves' : p.wood.leaves, 5, 2, 'Plant the trees', 'Grow each tree from a sapling with bone meal, or build it by hand to control its shape.'); },
    cherry() { tree('cherry_log', 'cherry_leaves', 5, 3, 'Plant the cherry trees', 'Build each cherry tree by hand: trunk first, then the wide flat crown one layer at a time.'); },
    spruce() { conifer(); },
    deadtree() { const q = spot(3, 3, 7, true); if (!q) return; const [x, z] = [q[0] + 1, q[1] + 1]; s.begin('detail', 'Raise the dead tree', 'Stack a bare dark oak trunk and give it three crooked branches. No leaves.'); for (let y = 0; y < 6; y++) s.g.put(x, y, z, 'dark_oak_log'); s.g.put(x + 1, 3, z, 'dark_oak_log', 1); s.g.put(x + 1, 4, z, 'dark_oak_fence'); s.g.put(x - 1, 5, z, 'dark_oak_log', 1); s.g.put(x - 1, 6, z, 'dark_oak_fence'); s.g.put(x, 4, z + 1, 'dark_oak_log', 2); },
    palm() {
      for (let i = 0; i < 3; i++) {
      const q = spot(5, 5, 9, i < 2); if (!q) return; const [x, z] = [q[0] + 2, q[1] + 2];
      if (!i) s.begin('detail', 'Plant the palms', 'Stack a jungle log trunk seven blocks tall, then build the crown as a cross of leaves that droops one block at the tips.');
      for (let y = 0; y < 7; y++) s.g.put(x, y, z, 'jungle_log'); s.g.put(x, 7, z, 'jungle_leaves');
      for (let f = 0; f < 4; f++) { s.g.put(x + DX[f], 7, z + DZ[f], 'jungle_leaves'); s.g.put(x + 2 * DX[f], 7, z + 2 * DZ[f], 'jungle_leaves'); s.g.put(x + 2 * DX[f], 6, z + 2 * DZ[f], 'jungle_leaves'); }
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.g.put(x + a, 7, z + b, 'jungle_leaves');
      }
    },
    barrels() { const q = spot(3, 2, 2, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Stack barrels outside', 'Stack four barrels with a lantern on top. A small mess makes a place look lived in.'); for (const [a, b, y] of [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 0, 1]]) s.g.put(x + a, y, z + b, 'barrel'); s.g.put(x, 1, z, 'lantern'); },
    crates() { const q = spot(3, 3, 2, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Stack the crates', 'Stack crates from barrels, a chest and a stripped log, and leave the top uneven.'); s.g.put(x, 0, z, 'barrel'); s.g.put(x + 1, 0, z, p.wood.stripped, 1); s.g.put(x, 1, z, 'chest', 2); s.g.put(x, 0, z + 1, 'chest', 1); s.g.put(x + 2, 0, z, 'barrel'); },
    flowers() { let n = 0; s.begin('detail', 'Plant the flowers', `Scatter ${nice(p.flower)}, ferns and short grass near the walls. Three kinds look better than ten.`); s.say((has) => `Scatter ${[p.flower, 'fern', 'short_grass'].filter(has).map(nice).join(', ')} near the walls. A few kinds look better than ten.`); for (let i = 0; i < 260 && n < 44; i++) { const x = r.int(X0, X1), z = r.int(Z0, Z1); if (!free(x, z)) continue; plant(x, z, n % 3 === 0 ? 'fern' : n % 3 === 1 ? p.flower : 'short_grass'); n++; } },
gazebo() {
      const q = spot(7, 7, 7, false); if (!q) return; const [x, z] = [q[0] + 3, q[1] + 3], md = !!s.style.modern;
      s.begin('detail', md ? 'Build the garden pavilion' : 'Build the gazebo', `On a floor of ${nice(p.base.full)} five blocks wide, stand four posts of ${nice(p.post)} three blocks high. ${md ? `Lay a flat roof of ${nice(p.trim.full)} over them, seven blocks wide, with a rim of ${nice(p.trim.slab)}` : `Roof it with shrinking rings of ${nice(p.roof.stair)} and cap the top with ${nice(p.roof.full)}`}. Set ${nice(p.wood.stair)} inside as seats and hang a lantern from the middle.`);
      for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) s.g.set(x + a, -1, z + c, p.base.full);
      for (const a of [-2, 2]) for (const c of [-2, 2]) for (let y = 0; y < 3; y++) s.g.put(x + a, y, z + c, p.post);
      for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) {
        const m = Math.max(Math.abs(a), Math.abs(c)), f = Math.abs(a) > Math.abs(c) ? (a > 0 ? 3 : 1) : c > 0 ? 0 : 2;
        if (md) s.g.put(x + a, 3, z + c, m === 3 ? p.trim.slab : p.trim.full);
        else if (m > 0) { s.g.put(x + a, 6 - m, z + c, p.roof.stair, f); if (m < 3) s.g.put(x + a, 5 - m, z + c, p.roof.full); }
      }
      if (!md) { s.g.put(x, 5, z, p.roof.full); s.g.put(x, 6, z, p.roof.slab); }
      for (const a of [-1, 0, 1]) s.g.put(x + a, 0, z - 2, p.wood.stair, 0);
      s.g.put(x - 2, 0, z, p.wood.stair, 3); s.g.put(x + 2, 0, z, p.wood.stair, 1);
      if (md) s.g.put(x, 2, z, 'lantern', 0, 1); else { s.g.put(x, 4, z, p.roof.full); s.g.put(x, 3, z, 'lantern', 0, 1); }
    },
    parterre() {
      const q = spot(9, 7, 3, false) ?? spot(7, 7, 3, false); if (!q) return; const [x, z] = q, w = fits(q, 9, 7) ? 9 : 7, cx = w >> 1, bush = p.wood.leaves;
      s.begin('detail', 'Lay out the formal garden', `Mark a bed ${w} blocks wide and 7 deep. Line its edge with ${nice(bush)}, leave a cross of gravel paths through the middle, fill the four corners with ${nice(p.flower)} and ferns, and stand ${nice(p.metal)} on ${nice(p.base.full)} where the paths meet.`, 'Lay the gravel cross first. It divides the bed into four equal parts.');
      for (let a = 0; a < w; a++) for (let c = 0; c < 7; c++) {
        const e = a === 0 || a === w - 1 || c === 0 || c === 6;
        if (a === cx && c === 3) { s.g.put(x + a, 0, z + c, p.base.full); s.g.put(x + a, 1, z + c, p.metal); continue; }
        if (a === cx || c === 3) { s.g.set(x + a, -1, z + c, 'gravel'); continue; }
        if (e) { s.g.put(x + a, 0, z + c, bush); if ((a === 0 || a === w - 1) && (c === 0 || c === 6)) s.g.put(x + a, 1, z + c, bush); } else plant(x + a, z + c, (a + c) % 2 ? p.flower : 'fern');
      }
    },
    benches() {
      const wood = p.wood; let n = 0;
      for (let i = 0; i < 3; i++) { const q = spot(5, 2, 3, i < 2); if (!q) break; const [x, z] = q; if (!n++) s.begin('detail', 'Set out the benches', `Place three ${nice(wood.stair)} in a row as a bench, close each end with an open ${wood.trapdoor.replace(/_/g, ' ')}, and stand a lantern on a ${nice(p.base.full)} pillar beside it.`); for (let a = 1; a <= 3; a++) s.g.put(x + a, 0, z, wood.stair, 0); s.g.put(x, 0, z, wood.trapdoor, 3, 2); s.g.put(x + 4, 0, z, p.base.full); s.g.put(x + 4, 1, z, 'lantern'); }
    },
    well() { const q = spot(3, 3, 5, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Dig the well', `Dig a one-block hole for water, ring it with ${nice(p.base.full)}, and hold a small slab roof over it with four fence posts.`); s.g.set(x + 1, -1, z + 1, 'water'); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { if (a !== 1 || b !== 1) s.g.put(x + a, 0, z + b, p.base.full); if (a !== 1 && b !== 1) { s.g.put(x + a, 1, z + b, p.wood.fence); s.g.put(x + a, 2, z + b, p.wood.fence); } s.g.put(x + a, 3, z + b, p.roof.slab); } s.g.put(x + 1, 2, z + 1, 'lantern', 0, 1); },
    lampposts() {
      const { x, z } = s.door, w = p.base.wall ?? p.wood.fence, lamp = p.lamp.includes('lantern') ? p.lamp : 'lantern'; let n = 0;
      for (let Z = z + s.raise + 5; Z < lot.z1 - 1; Z += 5) for (const a of [-3, 3]) {
        if (!free(x + a, Z, 5)) continue;
        if (!n++) s.begin('detail', 'Set the lamp posts', `Stand posts of ${nice(w)} four blocks high along both sides of the path, five blocks apart. Give each a short arm of ${nice(p.wood.fence)} and hang a ${lamp.replace(/_/g, ' ')} from it.`);
        for (let y = 0; y < 4; y++) s.g.put(x + a, y, Z, w);
        const i = a > 0 ? -1 : 1; s.g.put(x + a + i, 3, Z, p.wood.fence); s.g.put(x + a + i, 2, Z, lamp, 0, 1); taken.add(k2(x + a, Z));
      }
    },
    neonposts() { s.begin('detail', 'Set the light posts', `Stand three-high posts of ${s.p.accent.replace(/_/g, ' ')} glass on sea lanterns along the path.`); const { x, z } = s.door; for (const a of [-2, 2]) for (const d of [2, 5]) { const X = x + a, Z = z + s.raise + d + 1; if (!free(X, Z, 3)) continue; s.g.put(X, 0, Z, 'sea_lantern'); s.g.put(X, 1, Z, `${p.accent}_stained_glass`); s.g.put(X, 2, Z, `${p.accent}_stained_glass`); } },
    planters() { for (let i = 0; i < 2; i++) { const q = spot(5, 2, 3, true); if (!q) return; const [x, z] = q; if (i === 0) s.begin('detail', 'Build the planters', `Close both ends of a raised bed with ${nice(p.base.full)}, fill them with grass blocks and plant ${nice(p.flower)} and small bushes.`); for (let a = 0; a < 5; a++) for (let b = 0; b < 2; b++) { if (a === 0 || a === 4) { s.g.put(x + a, 0, z + b, p.base.full); continue; } s.g.put(x + a, 0, z + b, 'grass_block'); s.g.put(x + a, 1, z + b, (a + b) % 2 ? p.flower : 'oak_leaves'); } } },
    pool() { const q = spot(8, 5, 2, true) ?? spot(5, 5, 2, true); if (!q) return; const w = 5 + (fits(q, 8, 5) ? 3 : 0); const [x, z] = q; s.begin('detail', 'Dig the pool', `Dig a pool one block deep, edge it with ${nice(p.base.full)}, fill it with water and set two loungers beside it.`, 'Place water in two opposite corners first and the rest fills without currents.'); for (let a = 0; a < w; a++) for (let b = 0; b < 5; b++) { const e = a === 0 || a === w - 1 || b === 0 || b === 4; s.g.set(x + a, -1, z + b, e ? p.base.full : 'water'); } s.g.put(x + 1, 0, z, 'white_carpet'); s.g.put(x + 3, 0, z, 'white_carpet'); },
    pond() { const q = spot(6, 5, 2, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Dig the pond', 'Dig a rounded pond one block deep, line the edge with mossy cobblestone, set one mossy cobblestone slab on the rim and stand a lantern beside it.'); for (let a = 0; a < 6; a++) for (let b = 0; b < 5; b++) { const d = Math.hypot((a - 2.5) / 3, (b - 2) / 2.5); if (d > 1.05) continue; const e = Math.max(Math.hypot((a - 1.5) / 3, (b - 2) / 2.5), Math.hypot((a - 3.5) / 3, (b - 2) / 2.5), Math.hypot((a - 2.5) / 3, (b - 1) / 2.5), Math.hypot((a - 2.5) / 3, (b - 3) / 2.5)) > 1.05; s.g.set(x + a, -1, z + b, e ? 'mossy_cobblestone' : 'water'); } s.g.put(x + 1, 0, z + 1, 'mossy_cobblestone_slab'); s.g.put(x, 0, z, 'lantern'); },
    stonelantern() { s.begin('detail', 'Set the stone lanterns', 'On each side of the steps, stack a cobblestone wall, a chiseled stone brick and a lantern.'); const { x, z } = s.door; for (const a of [-3, 3]) { const Z = z + s.raise + 5, X = x + a; if (!free(X, Z, 4)) continue; s.g.put(X, 0, Z, 'cobblestone_wall'); s.g.put(X, 1, Z, 'chiseled_stone_bricks'); s.g.put(X, 2, Z, 'lantern'); taken.add(k2(X, Z)); } },
    torii() { const { x, z } = s.door, Z = z + s.raise + 7; if (![-3, 3].every((a) => free(x + a, Z, 5))) return; const w = 'mangrove'; s.begin('detail', 'Raise the gate', 'Stand two red posts at the end of the path, five high. Join them with one beam, then a longer beam on top that curls up at the ends.'); for (const a of [-3, 3]) for (let y = 0; y < 5; y++) s.g.put(x + a, y, Z, y === 0 ? 'polished_blackstone' : `stripped_${w}_log`); for (let a = -2; a <= 2; a++) s.g.put(x + a, 4, Z, `${w}_planks`); for (let a = -4; a <= 4; a++) s.g.put(x + a, 5, Z, `${w}_planks`); s.g.put(x - 5, 5, Z, `${w}_stairs`, 3, 1); s.g.put(x + 5, 5, Z, `${w}_stairs`, 1, 1); for (let a = -5; a <= 5; a++) s.g.put(x + a, 6, Z, 'dark_oak_slab'); },
    bamboo() { const q = spot(5, 2, 5, false); if (!q) return; const [x, z] = q; s.begin('detail', 'Plant the bamboo', 'Plant bamboo in a loose double row and cut it to different heights.'); for (let a = 0; a < 5; a++) for (let b = 0; b < 2; b++) if ((a + b) % 2 === 0) { s.g.set(x + a, -1, z + b, soil); for (let y = 0; y < 3 + ((a * 3) % 3); y++) s.g.put(x + a, y, z + b, 'bamboo'); } },
    graves() { const q = spot(7, 4, 2, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Set the gravestones', 'Set six stones in two rows with coarse dirt in front of each. Tilt the look by mixing walls, slabs and stairs.'); for (let i = 0; i < 6; i++) { const X = x + (i % 3) * 3, Z = z + (i > 2 ? 2 : 0); s.g.put(X, 0, Z, i % 3 === 0 ? 'cobblestone_wall' : i % 3 === 1 ? 'stone_brick_stairs' : 'chiseled_stone_bricks', 0); s.g.set(X, -1, Z + 1, 'coarse_dirt'); } },
    mushroom() { const q = spot(5, 5, 6, true); if (!q) return; const [x, z] = [q[0] + 2, q[1] + 2]; s.begin('detail', 'Grow the giant mushroom', 'Stack a stem four high. Cap it with a 5 by 5 red top without corners, then hang one more ring of cap blocks under the edge.', 'Bone meal on a red mushroom in the dark grows one for you.'); for (let y = 0; y < 4; y++) s.g.put(x, y, z, 'mushroom_stem'); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (Math.abs(a) + Math.abs(b) === 4) continue; if (Math.max(Math.abs(a), Math.abs(b)) === 2) s.g.put(x + a, 3, z + b, 'red_mushroom_block'); s.g.put(x + a, 4, z + b, 'red_mushroom_block'); } s.g.put(x, 3, z + 1, 'shroomlight'); },
    crystalpatch() { const q = spot(4, 4, 4, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Grow the crystal patch', 'Cluster blocks of amethyst at three heights and cap each with an amethyst cluster.'); for (const [a, b, h] of [[1, 1, 3], [2, 1, 2], [1, 2, 1], [0, 1, 1], [2, 2, 1]]) { for (let y = 0; y < h; y++) s.g.put(x + a, y, z + b, 'amethyst_block'); s.g.put(x + a, h, z + b, 'amethyst_cluster'); } },
    firepit() { const q = spot(5, 5, 2, true); if (!q) return; const [x, z] = [q[0] + 2, q[1] + 2]; s.begin('detail', 'Build the fire pit', 'Put a campfire in the middle, ring it with slabs, and place stairs on four sides as seats.'); s.g.put(x, 0, z, 'campfire'); for (let f = 0; f < 4; f++) s.g.put(x + 2 * DX[f], 0, z + 2 * DZ[f], p.wood.stair, f); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.g.put(x + a, 0, z + b, 'cobblestone_slab'); },
    woodpile() { const q = spot(4, 2, 3, false); if (!q) return; const [x, z] = q; s.begin('detail', 'Stack the firewood', 'Lay spruce logs on their side in a stack, three on the bottom, two above, one on top.'); for (const [a, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [0, 2]]) for (let b = 0; b < 2; b++) s.g.put(x + a, y, z + b, 'spruce_log', 2); },
    cactuspots() { s.begin('detail', 'Set out cactus pots', `Put potted cactus on ${nice(p.base.full)} by the entrance.`); const { x, z } = s.door; for (const a of [-3, 3]) { const X = x + a, Z = z + s.raise + 4; if (!free(X, Z, 2)) continue; s.g.put(X, 0, Z, p.base.full); s.g.put(X, 1, Z, 'potted_cactus'); taken.add(k2(X, Z)); } },
    fountain() { const q = spot(5, 5, 4, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Build the fountain', `Ring a 5 by 5 basin with ${nice(p.trim.full)}, stand a column in the middle and fill the basin with water.`); for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const e = a % 4 === 0 || b % 4 === 0; if (e) s.g.put(x + a, 0, z + b, p.trim.full); else if (a === 2 && b === 2) { for (let y = 0; y < 3; y++) s.g.put(x + a, y, z + b, 'quartz_pillar'); s.g.put(x + a, 3, z + b, 'gold_block'); } else s.g.put(x + a, 0, z + b, 'water'); } },
    statue() { const q = spot(3, 3, 6, true); if (!q) return; const [x, z] = [q[0] + 1, q[1] + 1]; s.begin('detail', 'Raise the statue', 'On a 3 by 3 slab base, stack a small figure: one block for the legs, a chiseled quartz block for the body, stairs for the arms and a gold head.'); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s.g.put(x + a, 0, z + b, a || b ? p.trim.slab : p.trim.full); s.g.put(x, 1, z, p.trim.full); s.g.put(x, 2, z, 'chiseled_quartz_block'); s.g.put(x - 1, 2, z, p.trim.stair, 1, 1); s.g.put(x + 1, 2, z, p.trim.stair, 3, 1); s.g.put(x, 3, z, 'gold_block'); },
    monolith() { const q = spot(3, 3, 7, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Stand the monolith', `Stack a slab of ${nice(p.wall)} three wide, one deep and seven high, with one block missing near the top.`); for (let a = 0; a < 3; a++) for (let y = 0; y < 7; y++) if (!(a === 1 && y === 5)) s.g.put(x + a, y, z + 1, p.wall); },
    boatdock() { const q = spot(3, 5, 3, true); if (!q) return; const [x, z] = q; s.begin('detail', 'Lay the boardwalk', `Lay ${nice(p.wood.slab)} three wide on the ground, with fence posts at the corners and a lantern on two of them.`); for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) if (a % 2 || b % 4) s.g.put(x + a, 0, z + b, p.wood.slab); for (const a of [0, 2]) for (const b of [0, 4]) { s.g.put(x + a, 0, z + b, p.wood.fence); s.g.put(x + a, 1, z + b, b ? 'lantern' : p.wood.fence); } },
  };
  /** A found spot is already marked as taken, so ask the grid itself how much room there is. */
  function fits(q: [number, number], w: number, d: number) { for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) if (q[0] + a > X1 || q[1] + b > Z1 || (fp.has(k2(q[0] + a, q[1] + b)) || s.lane.has(k2(q[0] + a, q[1] + b)) || s.g.has(q[0] + a, 0, q[1] + b) || s.g.has(q[0] + a, -1, q[1] + b))) return false; return true; }
  function tree(log: string, leaf: string, h: number, rad: number, t: string, txt: string) {
    for (let i = 0; i < 3; i++) {
    const w = rad * 2 + 1, q = spot(w, w, h + 3, i < 2); if (!q) return; const x = q[0] + rad, z = q[1] + rad;
    if (!i) s.begin('detail', t, txt);
    for (let y = 0; y < h; y++) s.g.put(x, y, z, log);
    for (let y = h - 2; y <= h + 1; y++) { const R = y === h + 1 ? rad - 1 : rad; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (Math.hypot(a, b) <= R + (y === h - 1 ? 0.45 : 0.1)) s.g.put(x + a, y, z + b, leaf); }
    }
  }
  function conifer() {
    for (let i = 0; i < 4; i++) {
    const q = spot(5, 5, 10, i < 2); if (!q) return; const x = q[0] + 2, z = q[1] + 2;
    if (!i) s.begin('detail', 'Plant the spruces', 'Stack each trunk eight high, then ring it with leaves that alternate wide and narrow up to a point.');
    for (let y = 0; y < 8; y++) s.g.put(x, y, z, 'spruce_log');
    for (let y = 2; y <= 8; y++) { const R = y >= 8 ? 0 : y % 2 === 0 ? (y < 6 ? 2 : 1) : 1; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (Math.abs(a) + Math.abs(b) <= R + (R > 1 ? 1 : 0)) s.g.put(x + a, y, z + b, 'spruce_leaves'); }
    s.g.put(x, 9, z, 'spruce_leaves');
    }
  }
  for (const n of pick) F[n]();
}
