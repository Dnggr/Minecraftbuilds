import type { Rng } from '../grid';
import { Sculptor, type Look } from '../sculpt';
import { dragonKeep, giantHelm, skull } from './beasts';
import { airship, galleon, longship } from './ships';
import { mech, rocket, twist, walker, wheel } from './machines';
import { mushrooms, petalTree, serpentPagoda, skyhold, turtle, volcano } from './nature';
import { cathedral, colosseum, colossus, halo, hanging, sandworm, sphinx } from './monuments';

/** One-off showpieces. Each is designed by hand and belongs to a style. `words` helps people find it. */
export interface Wonder { style: string; name: string; words: string; look?: Look; make: (w: Sculptor) => void }
export const WONDERS: Wonder[] = [
  { style: 'medieval', name: 'Dragonfall Keep', words: 'dragon monster fire wings ruin tower', make: dragonKeep },
  { style: 'gothic', name: 'Skullgate', words: 'skull bones skeleton lair evil fortress', make: skull },
  { style: 'nordic', name: 'Giant\'s Helm', words: 'helmet horns giant viking hall snow', look: { ground: 'snow_block' }, make: giantHelm },
  { style: 'medieval', name: 'Crimson Galleon', words: 'pirate ship boat sail sea war warship', look: { ground: 'water', turn: 42 }, make: galleon },
  { style: 'nordic', name: 'Raven Longship', words: 'viking ship boat dragon sail sea', look: { ground: 'water', turn: 46 }, make: longship },
  { style: 'steampunk', name: 'Copper Zeppelin', words: 'airship balloon blimp flying ship sky', look: { turn: 28 }, make: airship },
  { style: 'steampunk', name: 'Walking Foundry', words: 'walker robot mech moving castle legs machine smoke gears', look: { turn: 28 }, make: walker },
  { style: 'cyberpunk', name: 'Titan Mech', words: 'robot giant mecha gundam sword machine statue', look: { turn: 25 }, make: mech },
  { style: 'cyberpunk', name: 'Neon Wheel', words: 'ferris wheel fair theme park ride market', look: { turn: 24 }, make: wheel },
  { style: 'modern', name: 'Lift-off', words: 'rocket space launch ship nasa tower fire', look: { turn: 25 }, make: rocket },
  { style: 'modern', name: 'Helix Tower', words: 'twisting skyscraper spiral glass high rise', look: { turn: 30 }, make: twist },
  { style: 'japanese', name: 'Thousand Petal Tree', words: 'cherry blossom sakura tree house treehouse giant shrine', look: { turn: 28 }, make: petalTree },
  { style: 'japanese', name: 'Jade Dragon Pagoda', words: 'dragon serpent pagoda temple tower coil', look: { turn: 28 }, make: serpentPagoda },
  { style: 'fantasy', name: 'Skyhold', words: 'floating island flying castle sky waterfall', look: { turn: 30 }, make: skyhold },
  { style: 'fantasy', name: 'Glowcap Village', words: 'mushroom giant fairy village glow treehouse', look: { turn: 20 }, make: mushrooms },
  { style: 'tropical', name: 'Mount Ember', words: 'volcano lava eruption villain lair secret base island', look: { ground: 'water', turn: 20 }, make: volcano },
  { style: 'tropical', name: 'Turtle Isle', words: 'turtle giant animal sea island village', look: { ground: 'water', turn: 36 }, make: turtle },
  { style: 'brutalist', name: 'The Halo', words: 'ring circle round concrete torus megastructure', look: { turn: 24 }, make: halo },
  { style: 'brutalist', name: 'Hanging Ziggurat', words: 'inverted upside down pyramid concrete megastructure', look: { turn: 33 }, make: hanging },
  { style: 'desert', name: 'Golden Sphinx', words: 'sphinx egypt egyptian lion pharaoh statue temple tomb', look: { turn: 26 }, make: sphinx },
  { style: 'desert', name: 'Sandworm', words: 'worm monster dune desert beast ruins', look: { ground: 'sand', turn: 14 }, make: sandworm },
  { style: 'gothic', name: 'Cathedral of Spires', words: 'cathedral church rose window buttress notre dame', look: { turn: 34 }, make: cathedral },
  { style: 'classical', name: 'Harbour Colossus', words: 'colossus statue giant rhodes liberty bronze torch', look: { ground: 'water', turn: 20 }, make: colossus },
  { style: 'classical', name: 'Broken Colosseum', words: 'colosseum coliseum arena rome roman stadium amphitheatre gladiator', look: { turn: -28, rise: 0.52 }, make: colosseum },
];
export const wondersOf = (style: string) => WONDERS.filter((q) => q.style === style);
export function buildWonder(style: string, v: number, r: Rng) {
  const q = wondersOf(style)[v]; if (!q) throw new Error(`No wonder ${v} in ${style}`);
  const w = new Sculptor(style, q.name, r, q.look ?? {});
  q.make(w); w.finish();
  return { crumbs: w.crumbs, s: w.s, rooms: w.rooms, look: w.look };
}
