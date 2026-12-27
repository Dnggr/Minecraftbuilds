// Two rooms that run into each other through a notch in the wall are one open space. This finds the narrowest place between them.
const X = (c: number) => c & 255, Z = (c: number) => c >> 8, NEAR = [1, -1, 256, -256];

/** The squares to leave open between `a` and `b`: the fewest that keep them apart. Every way between the two uses one of them (Menger's theorem). */
export function narrowest(cells: Set<number>, a: number, b: number): Set<number> {
  const all = [...cells], id = new Map(all.map((c, i) => [c, i])), n = all.length, near = (c: number, o: number) => Math.hypot(X(c) - X(o), Z(c) - Z(o)) < 2.6;
  // Each square is two points, in (i) and out (i + n), with room for one path between them.
  const to: number[] = [], cap: number[] = [], out: number[][] = Array.from({ length: n * 2 }, () => []);
  const arc = (p: number, q: number, k: number) => { out[p].push(to.length); to.push(q); cap.push(k); out[q].push(to.length); to.push(p); cap.push(0); };
  for (const [i, c] of all.entries()) { arc(i, i + n, near(c, a) || near(c, b) ? 1e6 : 1); for (const o of NEAR) { const j = id.get(c + o); if (j !== undefined) arc(i + n, j, 1e6); } }
  const s = id.get(a)!, t = id.get(b)! + n; let from = new Int32Array(0);
  for (let paths = 0; paths < 200; paths++) {
    from = new Int32Array(n * 2).fill(-1); from[s] = -2; const todo = [s];
    for (let i = 0; i < todo.length && from[t] === -1; i++) for (const e of out[todo[i]]) if (cap[e] > 0 && from[to[e]] === -1) { from[to[e]] = e; todo.push(to[e]); }
    if (from[t] === -1) return new Set(all.filter((_c, i) => from[i] !== -1 && from[i + n] === -1));
    for (let p = t; p !== s;) { const e = from[p]; cap[e]--; cap[e ^ 1]++; p = to[e ^ 1]; }
  }
  return new Set();
}
const beyond = (cells: Set<number>, cut: Set<number>, start: number) => { const far = new Set([start]), todo = [start]; while (todo.length) { const c = todo.pop()!; for (const o of NEAR) if (cells.has(c + o) && !cut.has(c + o) && !far.has(c + o)) { far.add(c + o); todo.push(c + o); } } return far; };
/** The squares that are just as far from one room's start as from the other's. */
function halfway(cells: Set<number>, a: number, b: number): Set<number> {
  const side = new Map([[a, 0], [b, 1]]), todo = [a, b];
  for (const c of todo) for (const o of NEAR) if (cells.has(c + o) && !side.has(c + o)) { side.set(c + o, side.get(c)!); todo.push(c + o); }
  return new Set(todo.filter((c) => c !== a && side.get(c) === 0 && NEAR.some((o) => side.get(c + o) === 1)));
}
/** Give every room its own part of the space. `rooms` are the squares of each room, `at` where each one starts. Returns the open squares between them. */
export function part(rooms: Set<number>[], at: number[]): Set<number> {
  const gaps = new Set<number>();
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    if (!rooms[i].has(at[j]) || at[i] === at[j]) continue;
    let cut = narrowest(rooms[i], at[i], at[j]), far = beyond(rooms[i], cut, at[j]);
    // No narrow place at all: the rooms are fully open to each other, so part them halfway.
    if (!cut.size || (cut.size > 9 && Math.min(far.size, rooms[i].size - far.size) < 60)) { cut = halfway(rooms[i], at[i], at[j]); far = beyond(rooms[i], cut, at[j]); }
    const rest = new Set([...rooms[i]].filter((c) => !far.has(c)));
    // Other rooms in the same space go to the side they start on, and are parted from it in their turn.
    for (let k = i; k < rooms.length; k++) if (k === i || k === j || rooms[k].has(at[i])) rooms[k] = new Set(k === i ? rest : k === j || far.has(at[k]) ? far : rest);
    for (const c of cut) gaps.add(c);
  }
  return gaps;
}
