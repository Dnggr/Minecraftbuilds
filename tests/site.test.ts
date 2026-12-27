import { generate, plain } from '../src/engine/generate';
import { facesOf } from '../src/viewer/faces';
import { describe, expect, it } from 'vitest';
import { IDEAS } from '../src/data/ideas';
import { CATALOG } from '../src/engine/catalog';
import { STYLES } from '../src/engine/styles';
import { Player, readStep } from '../src/player';
import { BLANK, find, readQuery, writeQuery } from '../src/search';
import { parse } from '../src/store';

describe('stored data', () => {
  it('starts clean from nothing, junk, or the wrong shape', () => {
    for (const raw of [null, '', '{oops', '42', 'null', '[]', '{"saved":"x","step":[],"got":7,"speed":99}']) expect(parse(raw)).toEqual({ saved: [], step: {}, got: {}, speed: 1, cheap: false });
  });
  it('keeps the good parts of a damaged record', () => {
    expect(parse('{"saved":["a",3,"a"],"step":{"a":4,"b":-1,"c":"x"},"got":{"a":["stone",null]},"speed":2}')).toEqual({ saved: ['a'], step: { a: 4 }, got: { a: ['stone'] }, speed: 2, cheap: false });
  });
});
describe('step in the address', () => {
  it('stays within the build', () => {
    expect(readStep('?step=3', 10)).toBe(2); expect(readStep('?step=999', 10)).toBe(9); expect(readStep('?step=0', 10)).toBe(0); expect(readStep('?step=-4', 10)).toBe(0);
    for (const s of ['', '?step=', '?step=abc', '?step=2.5', '?step=NaN']) expect(readStep(s, 10)).toBe(-1);
  });
});
describe('search', () => {
  it('finds everything with no filters, each build once', () => { const l = find(BLANK); expect(l.length).toBe(CATALOG.length); expect(new Set(l.map((m) => m.slug)).size).toBe(l.length); });
  it('opens with a mix of styles', () => expect(new Set(find(BLANK).slice(0, 12).map((m) => m.style)).size).toBe(12));
  it('understands the words people use', () => {
    expect(find({ ...BLANK, q: 'viking' }).every((m) => m.style === 'nordic' || m.mix === 'nordic')).toBe(true); expect(find({ ...BLANK, q: 'church' }).every((m) => m.type === 'temple' || m.slug === 'gothic-cathedral-of-spires')).toBe(true);
    const punk = (s?: string) => s === 'steampunk' || s === 'cyberpunk'; expect(find({ ...BLANK, q: 'punk' }).map((m) => m.slug).sort()).toEqual(CATALOG.filter((m) => punk(m.style) || punk(m.mix)).map((m) => m.slug).sort()); expect(find({ ...BLANK, q: 'brutalism' }).length).toBe(62);
    for (const [q, slug] of [['dragon', 'medieval-dragonfall-keep'], ['pirate ship', 'medieval-crimson-galleon'], ['robot', 'cyberpunk-titan-mech'], ['volcano', 'tropical-mount-ember'], ['egypt', 'desert-golden-sphinx'], ['octopus', 'tropical-krakens-wreck'], ['thor', 'nordic-thunder-hammer'], ['wizard', 'fantasy-crooked-spire'], ['train', 'steampunk-iron-colossus-express'], ['kitsune', 'japanese-nine-tailed-fox']]) expect(find({ ...BLANK, q }).map((m) => m.slug), q).toContain(slug);
    expect(find({ ...BLANK, q: 'Medieval TAVERN' }).length).toBe(4);
  });
  it('survives odd input', () => { expect(find({ ...BLANK, q: 'zzqx' })).toEqual([]); expect(find({ ...BLANK, q: '  (*[ ' }).length).toBe(CATALOG.length); });
  it('ignores filters that do not exist', () => expect(readQuery('?style=klingon&type=tavern&size=9')).toEqual({ ...BLANK, type: 'tavern' }));
  it('round trips through the address', () => { const q = { ...BLANK, q: 'oak & stone', style: 'gothic', sort: 'big' }; expect(readQuery(writeQuery(q).split('?')[1])).toEqual(q); });
  it('sorts', () => { const l = find({ ...BLANK, sort: 'small' }).map((m) => m.blocks); expect(l).toEqual([...l].sort((a, b) => a - b)); });
});
describe('catalog', () => {
  it('lists a mixed house under both of its styles', () => {
    const mixed = CATALOG.filter((m) => m.mix); expect(mixed.length).toBe(36); expect(find({ ...BLANK, style: 'mixed' }).map((m) => m.slug).sort()).toEqual(mixed.map((m) => m.slug).sort()); expect(new Set(mixed.map((m) => m.style)).size).toBe(12);
    for (const m of mixed) { expect(m.mix).not.toBe(m.style); expect(STYLES.some((s) => s.id === m.mix), m.slug).toBe(true); for (const style of [m.style, m.mix!]) expect(find({ ...BLANK, style }), m.slug).toContain(m); }
    for (const [slug, l] of Object.entries(IDEAS)) { expect(mixed.some((m) => m.slug === slug), slug).toBe(true); for (const [site, , by, url] of l) { expect(by.length).toBeGreaterThan(0); expect(url).toMatch(site === 'YouTube' ? /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/ : /^https:\/\/www\.pinterest\.com\/pin\/\d+\/$/); } }
    expect(find({ ...BLANK, q: 'medieval steampunk' }).map((m) => m.slug)).toContain('medieval-the-clockmaker-house');
  });
  it('has fourteen wonders in every style, all of them big', () => {
    const l = CATALOG.filter((m) => m.type === 'wonder'), n: Record<string, number> = {}; for (const m of l) n[m.style] = (n[m.style] ?? 0) + 1;
    expect(Object.values(n)).toEqual(Array(12).fill(14)); for (const m of l) { expect(m.blocks, m.slug).toBeGreaterThan(4500); expect(m.rooms, m.slug).toBeGreaterThanOrEqual(3); expect(m.steps, m.slug).toBeGreaterThanOrEqual(20); }
  });
  it('has no simple buildings', () => { for (const m of CATALOG) if (m.type !== 'wonder') { expect(m.blocks, m.slug).toBeGreaterThan(2500); expect(m.rooms, m.slug).toBeGreaterThanOrEqual(7); expect(m.steps, m.slug).toBeGreaterThanOrEqual(30); } });
});
describe('worker', () => {
  it('can send a build to the page', () => { for (const k of ['wonder', 'castle']) { const m = CATALOG.find((x) => x.type === k)!, b = generate({ style: m.style, type: m.type, v: m.v, seed: m.seed }), c = structuredClone({ ...plain(b), faces: facesOf(b) }); expect(c.materials.reduce((n, q) => n + q[1], 0)).toBe(m.blocks); expect(c.steps.length).toBe(m.steps); expect(c.faces.solid.p.length / 12).toBe(c.faces.solid.i.length / 6); } });
});
describe('player', () => {
  it('runs the time-lapse over the outside only, in about 27 seconds', () => {
    const p = new Player([{ from: 0, to: 6000, cut: null }, { from: 6000, to: 9000, cut: null }, { from: 9000, to: 9900, cut: 5 }]); let steps = 0, top = 0; p.onChange = () => { if (p.step >= 0) steps++; };
    p.lapse(); expect([p.p, p.playing, p.step]).toEqual([0, true, -1]); for (let i = 0; i < 26 * 60; i++) { p.tick(1 / 60); top = Math.max(top, p.p); } expect([p.landed, top]).toEqual([true, 9000]);
    for (let i = 0; i < 2 * 60; i++) p.tick(1 / 60); expect([p.playing, p.p, p.finished, steps]).toEqual([false, 9900, false, 0]);
    p.lapse(); p.tick(1); p.toggle(); expect([p.playing, p.p]).toEqual([false, 9900]);
  });
  const steps = [{ from: 0, to: 40 }, { from: 40, to: 41 }, { from: 41, to: 400 }], run = (p: Player, secs: number) => { for (let i = 0; i < secs * 60; i++) p.tick(1 / 60); };
  it('starts on the finished building', () => { const p = new Player(steps); expect([p.step, p.p, p.playing]).toEqual([-1, 400, false]); });
  it('plays the whole build and stops', () => { const p = new Player(steps); p.play(); expect(p.step).toBe(0); run(p, 30); expect([p.step, p.finished, p.playing]).toEqual([-1, true, false]); });
  it('plays one step and stops with every block landed', () => { const p = new Player(steps); p.goto(0); run(p, 10); expect([p.step, p.p, p.playing, p.fall]).toEqual([0, 40, false, 0]); });
  it('never lifts a landed block back into the air', () => {
    // Height of a block depends on (p - order) / fall time: that ratio may only grow.
    const p = new Player(steps); p.goto(2, 'step'); let was = 0;
    for (let i = 0; i < 900; i++) { p.tick(1 / 60); const age = Math.min(1, (p.p - 60) / Math.max(1, p.fall * 0.42)); if (p.p > 60) { expect(age).toBeGreaterThanOrEqual(was - 0.02); was = age; } }
    expect(was).toBe(1);
  });
  it('pauses and carries on from the same block', () => { const p = new Player(steps); p.goto(2, 'all'); run(p, 3); p.pause(); const at = p.p; run(p, 2); expect(p.p).toBe(at); p.play(); run(p, 0.5); expect(p.p).toBeGreaterThan(at); expect(p.step).toBe(2); });
  it('goes past either end safely', () => { const p = new Player(steps); p.prev(); expect(p.step).toBe(-1); p.goto(99); expect(p.step).toBe(2); p.next(); expect([p.step, p.finished]).toEqual([-1, true]); });
});
