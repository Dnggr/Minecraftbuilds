import { ball, blend, box, curve, cyl, minus, noise, patches, rough, sculptRing, tube, union, hash3, frame, patchOf, type P3, type Sculptor } from '../sculpt';
import { breath, dragonHead, hide, plates, wing, gate, path, lampPost, type Hide } from './parts';

/** A round keep in ruins with a red dragon wound around it, wings open, breathing fire. */
export function dragonKeep(w: Sculptor) {
  const stone = patches(4, ['stone_bricks', 5], ['cracked_stone_bricks', 2], ['mossy_stone_bricks', 2], ['cobblestone', 2]), R = 8;
  const H: Hide = { a: 'red_concrete', b: 'nether_wart_block', belly: 'orange_terracotta', spike: 'polished_blackstone', eye: 'ochre_froglight', tooth: 'quartz_block', tongue: 'red_concrete' };
  const at = (deg: number, r: number, y: number, rad: number) => [Math.cos((deg * Math.PI) / 180) * r, y, Math.sin((deg * Math.PI) / 180) * r, rad];
  const body = [at(118, 21, 0.4, 0.8), at(150, 17, 1, 1.2), at(200, 13.8, 2.6, 1.8), at(250, 11.8, 5.4, 2.3), at(300, 11.6, 8.6, 2.7), at(350, 11.8, 11.8, 3), at(40, 11.9, 15, 3.2), at(90, 11.9, 18.2, 3.3), at(140, 11.9, 21.4, 3.3), at(190, 11.6, 24.6, 3.4), at(232, 9, 28, 3.7), [0, 30.6, -4, 4.4], [1, 33.5, 1, 4], [1, 38.5, 4.4, 3], [0.4, 43.5, 5, 2.5], [1.6, 47.5, 8, 2.3]];
  w.start(0, 27);
  gate(w, 0, 0, R, 1, 3, 2);
  w.step('foundation', 'Set out the ring of the keep', 'Mark the middle first. Lay the ring of the wall around it and leave the three-wide gap for the gate on the front side.', () => { w.skin(cyl(0, 0, -1, 0, R + 1), stone, { side: true }); }, { tip: 'Everything is measured from the middle block, so leave a marker on it until the floor goes in.' });
  const rim = (x: number, z: number) => 26 + Math.round(noise(x / 4, 3, z / 4) * 5 - (z > 3 ? 3 : 0));
  w.step('walls', 'Raise the round wall', 'Build the ring up layer by layer. Mix the cracked and mossy pieces in loose patches, never in rows.', () => {
    for (let y = 1; y <= 31; y++) sculptRing(R, (x, z) => { if (y <= rim(x, z)) w.set(x, y, z, y % 6 === 5 && y < 24 ? 'polished_andesite' : stone(x, y, z)); });
    for (let y = 0; y <= 24; y++) sculptRing(R - 0.6, (x, z) => { w.put(x, y, z, stone(x, y, z)); });
    for (const [a, y] of [[0, 2], [60, 8], [120, 8], [180, 8], [0, 14], [60, 14], [180, 14], [240, 2], [300, 14], [120, 2], [100, 20], [40, 20], [330, 20], [250, 20]]) for (let i = 0; i < 2; i++) for (const r of [R, R - 0.6]) { const [x, , z] = at(a, r, 0, 0); if (w.g.has(Math.round(x), y + i, Math.round(z))) w.set(x, y + i, z, 'red_stained_glass'); }
  }, { more: 'Carry on with the ring. Leave the window openings where the grid shows glass.' });
  w.step('walls', 'Buttress the foot of the wall', 'Six stepped buttresses keep the wall standing. Each one loses a block of depth as it climbs.', () => {
    for (const a of [20, 60, 122, 180, 240, 300]) for (let i = 0; i < 3; i++) { const [x, , z] = at(a, R + 1 + i, 0, 0); w.box(Math.round(x), 0, Math.round(z), Math.round(x), 9 - i * 3, Math.round(z), stone, false); }
    for (const x of [-2, 2]) w.box(x, 0, R + 1, x, 4, R + 1, 'chiseled_stone_bricks'); w.box(-2, 4, R + 1, 2, 5, R + 1, 'polished_andesite');
  });
  w.step('roof', 'Close the top of the keep', 'Fill the ring at this height with a solid deck. It has to carry the dragon.', () => w.skin(cyl(0, 0, 23, 23, R - 1), stone, { solid: true }));
  w.step('roof', 'Build the broken battlements', 'Raise uneven teeth on the wall top, high at the back and broken down at the front. A few loose blocks lie on the deck.', () => { sculptRing(R, (x, z, t) => { if (Math.floor(t * 24) % 2 === 0) w.box(x, rim(x, z) + 1, z, x, rim(x, z) + 2, z, stone); }); for (const [x, z] of [[4, 5], [-5, 3], [5, -1]]) w.box(x, 24, z, x + 1, 24, z, stone); });
  const c = curve(body, 6);
  w.step('detail', 'Wind the tail and body around the keep', 'Start with the tip of the tail on the ground and follow the coil up around the wall. The body gets thicker all the way to the top. Keep the pale scales underneath.', () => w.skin(tube(body), hide(c, H)), { more: 'Follow the coil around to the next side. It climbs three blocks on every quarter turn.', tip: 'Turn on the layer grid and copy one layer at a time. Curves look wrong up close and right from ten blocks away.' });
  w.step('detail', 'Plant the claws', 'Two forelegs reach from the chest over the battlements and grip the wall. Two hind legs hold on lower down.', () => {
    for (const s of [1, -1]) { w.skin(tube([[3 * s, 31, 0, 2.2], [7 * s, 30, 4, 1.7], [6 * s, 27, 8, 1.3], [5 * s, 23, 9.4, 1.1]]), H.a); for (const q of [-1.4, 0, 1.4]) w.line([5 * s + q, 22.4, 9.6], [5 * s + q, 20.6, 9.8], H.spike); }
    for (const a of [330, 215]) { const p = at(a, 13, a > 300 ? 11 : 24, 0), q = at(a - 22, 12, a > 300 ? 8 : 20, 0), e = at(a - 26, 9.6, a > 300 ? 4 : 15.5, 0); w.skin(tube([[p[0], p[1], p[2], 2.2], [q[0] * 1.2, q[1] + 2, q[2] * 1.2, 1.7], [e[0], e[1], e[2], 1.1]]), H.a); }
  });
  w.step('detail', 'Shape the head', 'Build the skull, then the long upper jaw, then the lower jaw hanging open below it. Set the teeth, the glowing eyes and the horns last.', () => { dragonHead(w, [2.6, 49, 10.6], 24, -12, 1.35, H, 1.1); });
  w.step('detail', 'Add the plates along the spine', 'Dark plates stand along the outer side of the coil and up the back of the neck, one every few blocks.', () => plates(w, c, H.spike, (p, i) => (i > 66 ? [0, 0.4, -1] : [p[0], 6, p[2]]), 3, 4, 1));
  const skin = (x: number, y: number, z: number) => (hash3(x, y, z) < 0.16 ? 'red_wool' : noise(x / 5, y / 5, z / 5) < 0.45 ? 'black_wool' : 'red_terracotta');
  for (const s of [1, -1]) w.step('detail', s > 0 ? 'Open the right wing' : 'Open the left wing', 'Build the arm out from the shoulder first, then the long finger bones. Stretch the thin skin between them, sagging a little from tip to tip.', () => wing(w, [[3 * s, 34, -3], [13 * s, 43, -7], [20 * s, 51, -5], [35 * s, 49, 1], [36 * s, 37, 4], [29 * s, 27, 2], [18 * s, 22, -3], [4 * s, 29, -7]], skin, H.a));
  w.step('detail', 'Breathe fire', 'Glowing blocks run down the middle of the flame. Coloured glass wraps around them and thins out toward the end.', () => { const L = frame([2.6, 49, 10.6], 24, -26); breath(w, L(7, -3, 0), L(25, -5, 0), 4.6, ['shroomlight', 'yellow_stained_glass', 'orange_stained_glass']); });
  w.step('detail', 'Heap up the hoard', 'Pile gold against the wall where the tail curls around it. Drop chests and gems into the heap.', () => { w.skin(rough(ball(-14, -1, 9, 5, 3.4, 4), 0.6, 2), (x, y, z) => (hash3(x, y, z) < 0.12 ? 'amethyst_block' : hash3(z, y, x) < 0.1 ? 'honeycomb_block' : 'gold_block')); for (const [x, z] of [[-11, 13], [-17, 12], [-15, 14]]) w.put(x, 0, z, ['chest', 2]); });
  w.step('detail', 'Scatter the ruins and lay the path', 'A broken wall and fallen stones show where the castle once stood. The path leads between them to the gate.', () => {
    path(w, [[0, 27], [1, 20], [0, 10]], 1, (x, y, z) => (hash3(x, y, z) < 0.3 ? 'gravel' : hash3(x, y, z) < 0.6 ? 'cobblestone' : 'dirt_path'));
    for (let x = 10; x < 25; x++) { const h = Math.round(1 + noise(x / 3, 1, 5) * 7 - (x - 10) / 5); w.box(x, 0, 15, x, h, 15, (a, b, d) => (a > 14 && a < 18 && b < 4 ? null : stone(a, b, d))); } w.box(14, 4, 15, 18, 4, 15, 'polished_andesite');
    for (let i = 0; i < 16; i++) { const x = w.r.int(-22, 24), z = w.r.int(14, 25); if (Math.abs(x) > 3) w.put(x, 0, z, stone(x, i, z)); }
    for (const x of [-3, 3]) for (const z of [15, 23]) lampPost(w, x, z, 0, 3, 'cobblestone_wall', 'lantern');
  });
  w.fitOut([
    { name: 'gatehouse', kind: 'hall', y: 0, h: 5, at: [0, 0], floor: 'stone_bricks' }, { name: 'armory', kind: 'armory', y: 6, h: 5, at: [0, 0] },
    { name: 'library', kind: 'library', y: 12, h: 5, at: [0, 0] }, { name: 'dragon keeper\'s room', kind: 'master', y: 18, h: 5, at: [0, 0] },
  ], [[0, 1], [1, 2], [2, 3]]);
}

/** A skull the size of a castle, with the way in between its teeth. */
export function skull(w: Sculptor) {
  const bone = patches(5, ['bone_block', 5], ['calcite', 3], ['diorite', 1], ['white_terracotta', 1]), dark = patches(3, ['polished_blackstone_bricks', 4], ['blackstone', 3], ['deepslate_bricks', 2]);
  const eye = (s: number) => ball(6.4 * s, 20.4, 14.5, 5, 4.6, 8), nose = union(tube([[-2, 13.4, 17.8, 2.6], [-0.9, 18, 16.4, 1.7]]), tube([[2, 13.4, 17.8, 2.6], [0.9, 18, 16.4, 1.7]]));
  const brain = blend(5, ball(0, 23, -2, 16, 14.5, 17), ball(0, 14, 7, 10, 8, 9)), cheek = blend(3, tube([[-13, 15, 6, 2.4], [-10, 13.5, 13, 2.6], [-4, 10, 15.5, 2.4], [4, 10, 15.5, 2.4], [10, 13.5, 13, 2.6], [13, 15, 6, 2.4]]), tube([[-11, 24.5, 10.5, 2], [-6, 25.6, 15, 2], [0, 24, 16, 1.8], [6, 25.6, 15, 2], [11, 24.5, 10.5, 2]]));
  const jaw = tube([[-12, 12, 2, 2], [-12.4, 4, 5, 2.5], [-8, 1.8, 14, 2.6], [0, 1.4, 17, 2.7], [8, 1.8, 14, 2.6], [12.4, 4, 5, 2.5], [12, 12, 2, 2]]);
  const full = blend(2.5, brain, cheek), head = minus(full, eye(1), eye(-1), nose, box(-30, -5, -30, 30, 7.4, 30));
  w.start(0, 31);
  w.hole(-1, 0, 12, 1, 3, 22); w.hole(-1, 0, 6, 1, 3, 10);
  w.step('foundation', 'Lay the dark base', 'A rough round platform, level with the ground, carries the whole skull. Mark its middle line from front to back before anything else.', () => w.flat(-1, patchOf(0, -1, 19, 2), dark), { tip: 'The skull is the same on both sides of the middle line. Build one half, then mirror it.' });
  w.step('walls', 'Build the neck walls', 'A round wall stands on the base and holds up the skull. It makes the ground floor. Leave the opening at the front.', () => { w.skin(minus(cyl(0, -3, 0, 8, 11.5, 12.5), box(-9, -3, -40, -9, -2, 9)), dark, { side: true }); for (const a of [-60, -20, 20, 60, 100, 140, 180, 220]) { const x = Math.sin((a * Math.PI) / 180) * 12.6, z = -3 + Math.cos((a * Math.PI) / 180) * 12.6; if (z < 8) w.box(x, 0, z, x, 8, z, 'chiseled_deepslate'); } });
  w.step('walls', 'Curve the lower jaw', 'The jaw is one long bow. It starts high at each ear, drops to the ground and meets at the chin.', () => w.skin(jaw, bone), { more: 'Keep both sides of the bow level with each other.' });
  w.step('walls', 'Raise the skull', 'Start at the upper jaw and widen out into the cheeks. Leave the eye sockets, the nose and the inside empty.', () => w.skin(head, bone), { more: 'Follow the outline up. The sockets close again above the eyes and then the forehead rounds over.', tip: 'Stand back after every few layers and look at it from the front.' });
  w.step('roof', 'Line the eye sockets', 'Close the back of each socket with dark blocks, set one block deeper than the bone around it. A red ring with a light in the middle makes the eye. Line the nose the same way.', () => {
    w.skin(union(tube([[-2, 13.4, 17.8, 3.7], [-0.9, 18, 16.4, 2.8]]), tube([[2, 13.4, 17.8, 3.7], [0.9, 18, 16.4, 2.8]])), (x, y, z) => (full.at(x, y, z) < -0.9 ? 'polished_blackstone' : null));
    for (const s of [1, -1]) w.skin(ball(6.4 * s, 20.4, 14.5, 6, 5.6, 9), (x, y, z) => (full.at(x, y, z) > -0.9 ? null : Math.hypot(x - 6.4 * s, y - 20.4) < 1.9 ? 'shroomlight' : Math.hypot(x - 6.4 * s, y - 20.4) < 2.9 ? 'red_concrete' : 'polished_blackstone'));
  });
  const crownTop = (x: number, z: number) => { for (let y = 45; y > 8; y--) if (w.g.has(x, y, z)) return y; return 8; };
  w.step('roof', 'Crown it with spires', 'Seven thin towers stand in a ring on the skull. The front one is the tallest.', () => {
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, x = Math.round(Math.sin(a) * 9), z = Math.round(-2 + Math.cos(a) * 9), h = i ? 7 + (i % 2) * 3 : 13, y0 = 32; w.skin(cyl(x, z, y0, y0 + h, 1.6), dark, { solid: true }); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.box(x + p, crownTop(x + p, z + q) - 2, z + q, x + p, y0, z + q, dark, false); w.skin(cyl(x, z, y0 + h + 1, y0 + h + 6, 2.2, 0), 'deepslate_tiles', { solid: true }); w.set(x, y0 + h + 7, z, 'lightning_rod'); for (const [p, q] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) w.set(x + p, y0 + h - 2, z + q, 'shroomlight'); }
    sculptRing(9, (x, z, t) => { const y = crownTop(x, z - 2); w.box(x, y + 1, z - 2, x, 34 + (Math.floor(t * 42) % 2), z - 2, dark); });
  });
  w.step('detail', 'Set the teeth', 'Hang the upper teeth from the jaw and stand the lower ones on the chin. The three in the middle are missing: that gap is the gate.', () => {
    for (let i = -4; i <= 4; i++) { if (Math.abs(i) < 1) continue; const x = i * 2.1, z = 17 - x * x * 0.045; w.box(x, 5, z, x + (i > 0 ? 0 : 0), 8, z, 'quartz_block', false); w.box(x, 5, z - 1, x, 8, z - 1, 'quartz_block', false); if (Math.abs(i) > 1) w.box(x, 3, z, x, 4, z, 'smooth_quartz', false); }
  });
  w.step('detail', 'Crack the bone', 'Run three thin cracks down from the crown. Swap single blocks for dark ones.', () => { for (const [x0, s] of [[5, 1], [-8, -1], [12, 1]]) { let x = x0; for (let y = 35; y > 26; y--) { x += w.r.int(-1, 1); for (let z = 20; z > 0; z--) if (w.g.has(x, y, z)) { w.set(x, y, z, 'polished_blackstone'); break; } } void s; } });
  w.step('detail', 'Grow the thorns', 'Black roots twist out of the ground around the skull and lean in over it.', () => { for (const [a, h, l] of [[40, 15, 1], [75, 20, -1], [140, 24, 1], [215, 22, -1], [285, 18, 1], [325, 12, -1]]) { const q = (a * Math.PI) / 180, p = (r: number, y: number, k: number, t = 0) => [Math.sin(q + t) * r, y, Math.cos(q + t) * r, k]; w.skin(tube([p(27, -1, 2, 0), p(26, h * 0.4, 1.5, 0.12 * l), p(22, h * 0.8, 1, 0.3 * l), p(17, h, 0.5, 0.42 * l)]), dark); } }, { more: 'Let each root get thinner as it bends inward.' });
  w.step('detail', 'Lay the red road', 'A straight road with fires on both sides runs through the teeth and up to the door.', () => { path(w, [[0, 32], [0, 9]], 1, (x) => (x === 0 ? 'red_nether_bricks' : 'polished_blackstone')); for (const x of [-4, 4]) for (const z of [23, 28]) { w.box(x, 0, z, x, 1, z, 'polished_blackstone_wall'); w.set(x, 2, z, 'polished_blackstone'); w.set(x, 3, z, 'campfire'); } });
  w.fitOut([
    { name: 'gate hall', kind: 'hall', y: 0, h: 6, at: [0, -3], floor: 'polished_blackstone' }, { name: 'throne room', kind: 'throne', y: 11, h: 6, at: [0, -3], floor: 'red_nether_bricks' },
    { name: 'library', kind: 'library', y: 18, h: 5, at: [0, -6] }, { name: 'ritual room', kind: 'lab', y: 24, h: 5, at: [0, -4], floor: 'polished_blackstone' }, { name: 'crow\'s loft', kind: 'study', y: 30, h: 5, at: [0, -2] },
  ], [[0, 1], [1, 2], [2, 3], [3, 4]]);
}

/** A giant's lost helmet, half sunk in the snow, now a feast hall. */
export function giantHelm(w: Sculptor) {
  const steel = patches(5, ['polished_deepslate', 4], ['deepslate_tiles', 2], ['polished_basalt', 1]), gold = 'waxed_copper_block', dome = blend(2, ball(0, 8, 0, 16, 18, 16), cyl(0, 0, -1, 8, 16, 16));
  const eye = (s: number) => tube([[3.8 * s, 9.6, 16, 2.6], [6.8 * s, 10.4, 14.8, 2.9], [10.4 * s, 9.6, 12.2, 2]]);
  w.start(0, 30); w.hole(-1, 0, 13, 1, 3, 19);
  w.step('foundation', 'Clear the snow and lay the rim', 'Mark a circle 33 blocks across. The rim of the helmet goes one block into the ground.', () => w.skin(cyl(0, 0, -1, 0, 16.6), 'polished_blackstone_bricks', { side: true }), { tip: 'Count sixteen blocks out from the middle in all four directions and join them up.' });
  w.step('walls', 'Raise the iron bowl', 'The sides go straight up at first. Leave the two eye openings and the gap for the door.', () => w.skin(minus(dome, eye(1), eye(-1)), steel, { from: 1, to: 14 }), { more: 'Keep going round. The wall starts to lean in from here on.' });
  w.step('roof', 'Close the dome', 'Each ring is a little smaller than the last. The top closes with one flat disc.', () => w.skin(dome, steel, { from: 15 }), { more: 'Smaller rings again. Fill the last one completely.' });
  w.step('detail', 'Rivet the bands', 'One copper band runs around the brow and one goes over the top from front to back. Gold rivets sit along both edges.', () => {
    w.skin(both2(cyl(0, 0, 13, 16, 17), (x, y, z) => 15.6 - Math.hypot(x, z)), (x, y, z) => ((x * 3 + z * 5 + y) % 7 === 0 ? 'gold_block' : gold));
    w.skin(both2(blend(2, ball(0, 8, 0, 17.2, 19.2, 17.2), cyl(0, 0, 0, 8, 17.2)), (x, y) => Math.max(Math.abs(x) - 1.6, 14 - y)), (x, y, z) => (Math.abs(x) > 1 && (y + z) % 3 === 0 ? 'gold_block' : gold));
  });
  w.step('detail', 'Fit the nose guard and brow', 'The guard hangs from the band between the eyes and ends above the door. Two heavy brows frame the eyes.', () => { w.skin(tube([[0, 17, 17, 1.8], [0, 9, 18.6, 1.8], [0, 5.6, 18.4, 1.3]]), gold); for (const s of [1, -1]) { w.skin(tube([[1.5 * s, 13.2, 17.5, 1.2], [6 * s, 13.6, 16.4, 1.4], [11.5 * s, 11.6, 12.6, 1]]), gold); w.skin(tube([[2.5 * s, 6.8, 17, 0.8], [6.6 * s, 7, 15.6, 0.8], [11.4 * s, 8, 12, 0.7]]), gold); } });
  w.step('detail', 'Light the eyes', 'Set glass deep inside the openings with lamps behind it. From outside the helmet looks alive.', () => { for (const s of [1, -1]) w.skin(both2(eye(s), (x, y, z) => Math.abs(Math.hypot(x, z) - 14.4) - 0.8), (x, y, z) => (hash3(x, y, z) < 0.62 ? 'sea_lantern' : 'light_blue_stained_glass'), { solid: true }); });
  for (const s of [1, -1]) w.step('detail', s > 0 ? 'Curve the right horn' : 'Curve the left horn', 'Copper sockets hold the horns. Each horn sweeps out, then up, and thins to a point.', () => { const h = [[14.5 * s, 14, 0, 4.2], [22 * s, 14.5, 1, 3.7], [28.5 * s, 19, 3, 3.1], [31 * s, 27, 5, 2.4], [29.5 * s, 35, 7, 1.6], [26 * s, 41, 8, 0.6]]; w.skin(tube([[13.5 * s, 14, 0, 5], [17.5 * s, 14, 0.2, 4.7]]), (x, y, z) => ((y + z) % 4 === 0 ? 'gold_block' : gold)); const c = curve(h, 6); w.skin(tube(h), (x, y, z) => { const i = c.reduce((b, p, k) => (Math.hypot(p[0] - x, p[1] - y, p[2] - z) < Math.hypot(c[b][0] - x, c[b][1] - y, c[b][2] - z) ? k : b), 0); return i > 25 ? 'polished_blackstone' : i % 6 === 0 ? 'dripstone_block' : i % 2 ? 'bone_block' : 'white_terracotta'; }); }, { more: 'Keep the bend smooth. It leans a little further forward on every layer.' });
  w.step('detail', 'Heap the snowdrifts', 'Pile snow against the helmet, deeper at the back. Leave the door clear.', () => { for (const [x, z, r, h] of [[-15, -9, 8, 5], [13, -12, 9, 6], [0, -18, 9, 7], [-18, 5, 6, 3], [18, 4, 5, 3], [-9, 17, 4, 2], [10, 17, 5, 2.4]]) w.skin(rough(ball(x, -1, z, r, h, r), 0.7, 3), (a, b, c) => ((a > -4 && a < 4 && c > 12) || dome.at(a, b, c) < 0 ? null : hash3(a, b, c) < 0.07 ? 'packed_ice' : 'snow_block')); });
  w.step('detail', 'Leave the giant\'s sword and path', 'A broken blade stands in the snow beside the hall. Torches line the way to the door.', () => {
    w.skin(both2(tube([[22, -1, 17, 2.1], [20, 24, 14, 1.9]]), (x, y, z) => Math.abs(z - 17 + y * 0.12) - 0.9), (x, y) => (y > 20 ? 'light_gray_concrete' : (x * 2 + y) % 9 === 0 ? 'packed_ice' : 'iron_block'), { solid: true });
    w.line([15, 25, 14], [25, 26, 14], gold); w.line([15, 26, 14], [25, 27, 14], gold); w.skin(tube([[20, 26, 14, 1.2], [19.4, 33, 13, 1.1]]), 'stripped_dark_oak_log', { solid: true }); w.skin(ball(19.2, 35, 13, 1.8), 'gold_block');
    path(w, [[0, 30], [0, 15]], 1, (x, y, z) => (hash3(x, y, z) < 0.4 ? 'cobblestone' : 'gravel')); for (const x of [-3, 3]) for (const z of [20, 25, 30]) lampPost(w, x, z, 0, 2, 'spruce_fence', 'lantern');
  });
  w.fitOut([
    { name: 'feast hall', kind: 'dining', y: 0, h: 7, at: [0, 0], floor: 'polished_andesite' }, { name: 'mead loft', kind: 'bar', y: 8, h: 6, at: [0, 0] }, { name: 'warriors\' bunks', kind: 'barracks', y: 15, h: 5, at: [0, 0] }, { name: 'chief\'s den', kind: 'map', y: 21, h: 4, at: [0, 0] },
  ], [[0, 1], [1, 2], [2, 3]]);
}
const both2 = (f: ReturnType<typeof ball>, g: (x: number, y: number, z: number) => number) => ({ lo: f.lo, hi: f.hi, at: (x: number, y: number, z: number) => Math.max(f.at(x, y, z), g(x, y, z)) });
export type { P3 };
