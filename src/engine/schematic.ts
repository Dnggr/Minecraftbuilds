import type { Build } from './generate';
import type { Cell } from './grid';
import { stateOf } from './states';

/** Writes a build as a file that Minecraft: Java Edition mods can open. */
export type FileKind = 'litematic' | 'schem';
/** Java Edition 1.21.4. Newer versions update the blocks themselves when they load the file. */
export const DATA_VERSION = 4189;

// NBT, the game's own file format. A value is a tag number and what it holds.
type Tag = [1, number] | [2, number] | [3, number] | [4, bigint] | [7, Uint8Array] | [8, string] | [9, number, Tag[]] | [10, Record<string, Tag>] | [11, number[]] | [12, BigInt64Array];
const text = new TextEncoder();
export function nbt(name: string, root: Record<string, Tag>): Uint8Array<ArrayBuffer> {
  let buf = new Uint8Array(1 << 16), v = new DataView(buf.buffer), at = 0;
  const room = (n: number) => { if (at + n <= buf.length) return; const b = new Uint8Array(Math.max(buf.length * 2, at + n)); b.set(buf); buf = b; v = new DataView(b.buffer); };
  const u8 = (n: number) => { room(1); v.setUint8(at, n); at += 1; }, i16 = (n: number) => { room(2); v.setInt16(at, n); at += 2; }, i32 = (n: number) => { room(4); v.setInt32(at, n); at += 4; }, i64 = (n: bigint) => { room(8); v.setBigInt64(at, n); at += 8; };
  const raw = (b: Uint8Array) => { room(b.length); buf.set(b, at); at += b.length; }, str = (s: string) => { const b = text.encode(s); i16(b.length); raw(b); };
  const put = (t: Tag) => {
    switch (t[0]) {
      case 1: return u8(t[1] & 255);
      case 2: return i16(t[1]);
      case 3: return i32(t[1]);
      case 4: return i64(t[1]);
      case 7: i32(t[1].length); return raw(t[1]);
      case 8: return str(t[1]);
      case 9: u8(t[2].length ? t[1] : 0); i32(t[2].length); return t[2].forEach(put);
      case 10: for (const k in t[1]) { u8(t[1][k][0]); str(k); put(t[1][k]); } return u8(0);
      case 11: i32(t[1].length); return t[1].forEach(i32);
      case 12: i32(t[1].length); return t[1].forEach((n) => i64(n));
    }
  };
  u8(10); str(name); put([10, root]);
  return buf.slice(0, at);
}

/** Every space in the box around a build: a palette of block states, with air first, and one number per space (x fastest, then z, then y). */
export function grid(build: Pick<Build, 'cells'>) {
  const { cells } = build, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], by = new Map<string, Cell>();
  for (const c of cells) { by.set(`${c.x},${c.y},${c.z}`, c); [c.x, c.y, c.z].forEach((n, i) => { lo[i] = Math.min(lo[i], n); hi[i] = Math.max(hi[i], n); }); }
  const [w, h, d] = hi.map((n, i) => n - lo[i] + 1), at = new Uint16Array(w * h * d), palette: [string, Record<string, string>][] = [['air', {}]], seen = new Map<string, number>();
  const get = (x: number, y: number, z: number) => by.get(`${x},${y},${z}`);
  for (const c of cells) { const s = stateOf(c, get), k = nameOf(s); let n = seen.get(k); if (n === undefined) { n = palette.length; seen.set(k, n); palette.push(s); } at[((c.y - lo[1]) * d + c.z - lo[2]) * w + c.x - lo[0]] = n; }
  return { w, h, d, lo, at, palette };
}
export const nameOf = ([id, p]: [string, Record<string, string>]) => { const k = Object.keys(p); return `minecraft:${id}${k.length ? `[${k.map((q) => `${q}=${p[q]}`).join(',')}]` : ''}`; };

/** The file before it is zipped. */
export function schematic(build: Build, name: string, kind: FileKind, now = Date.now()): Uint8Array<ArrayBuffer> {
  const { w, h, d, lo, at, palette } = grid(build);
  if (kind === 'schem') {
    const data: number[] = []; for (let n of at) { while (n > 127) { data.push((n & 127) | 128); n >>= 7; } data.push(n); }
    // You stand in front of the building when you paste it.
    const off = [Math.round(-w / 2), lo[1], -d - 2];
    return nbt('Schematic', {
      Version: [3, 2], DataVersion: [3, DATA_VERSION], Metadata: [10, { Name: [8, name], Author: [8, 'Blockwright'], WEOffsetX: [3, off[0]], WEOffsetY: [3, off[1]], WEOffsetZ: [3, off[2]] }],
      Width: [2, w], Height: [2, h], Length: [2, d], Offset: [11, [0, 0, 0]], PaletteMax: [3, palette.length], Palette: [10, Object.fromEntries(palette.map((s, i) => [nameOf(s), [3, i] as Tag]))], BlockData: [7, Uint8Array.from(data)], BlockEntities: [9, 10, []],
    });
  }
  // Each number takes just enough bits for the palette, and they run on from one 64-bit word into the next.
  const bits = Math.max(2, Math.ceil(Math.log2(palette.length))), long = new BigUint64Array(Math.ceil((at.length * bits) / 64)), B = BigInt(bits);
  for (let i = 0; i < at.length; i++) { if (!at[i]) continue; const p = i * bits, q = Math.floor(p / 64), s = BigInt(p % 64), n = BigInt(at[i]); long[q] |= BigInt.asUintN(64, n << s); if (s + B > 64n) long[q + 1] |= n >> (64n - s); }
  const size = (): Tag => [10, { x: [3, w], y: [3, h], z: [3, d] }];
  return nbt('', {
    MinecraftDataVersion: [3, DATA_VERSION], Version: [3, 6], SubVersion: [3, 1],
    Metadata: [10, { Name: [8, name], Author: [8, 'Blockwright'], Description: [8, ''], RegionCount: [3, 1], TotalVolume: [3, w * h * d], TotalBlocks: [3, build.cells.length], TimeCreated: [4, BigInt(now)], TimeModified: [4, BigInt(now)], EnclosingSize: size() }],
    Regions: [10, { [name]: [10, {
      Position: [10, { x: [3, 0], y: [3, 0], z: [3, 0] }], Size: size(),
      BlockStatePalette: [9, 10, palette.map(([id, p]): Tag => [10, { Name: [8, `minecraft:${id}`], ...(Object.keys(p).length ? { Properties: [10, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [8, v] as Tag]))] as Tag } : {}) }])],
      BlockStates: [12, new BigInt64Array(long.buffer)], TileEntities: [9, 10, []], Entities: [9, 10, []], PendingBlockTicks: [9, 10, []], PendingFluidTicks: [9, 10, []],
    }] }],
  });
}
/** Zip it the way the game expects. */
export const pack = (bytes: Uint8Array<ArrayBuffer>) => new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
