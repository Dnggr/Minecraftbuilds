import { blackGables, brassRotunda, cactusHouse, foldedHands, shellHouse, silentSilos } from './follies';
import { dustNeon, frostForge, lanternTree, ravenConservatory, upturnedShip, walkingTeahouse } from './oddities';
import { crowManor, copperMill, neonTavern, roseManor, skyportInn, stavePagoda } from './perches';
import { blossomCliff, glassKeep, islandVilla, lagoonWorkshop, silentConcrete, sunHacienda } from './harbours';
import { blackPines, clockmaker, neonTea, neonVespers, starAlchemist, stillWater } from './fusions';
import { duneVilla, jungleBunker, lagoonHouse, mossBurrow, palmHouse, wisteriaCottage } from './hybrids';
import { banyanHouse, hundredCubes, lakeVilla, merchantRiad, redBathhouse, waterfallHouse } from './estates';
import { balloonHouse, blackthorn, bootHouse, jarlHall, neonStack, rosewoodHall } from './manors';
import { beetle, boombox, flyingCarpet, grandPiano, silentFace, twinKoi } from './spectacles';
import { plagueDoctor, poseidon, pumpkinManor, royalCake, treeFrog, walrusKing } from './sovereigns';
import { camera, diver, paperCrane, pineapple, ramenBowl, twoWings } from './curios';
import { cauldron, mimic, nightBat, pegasus, scorpion, winterStag } from './prowlers';
import { anubis, brokenCube, crabKing, guitarHotel, luckyCat, medusa } from './icons';
import { carousel, fenrir, gramophone, greatOwl, neonDragon, snowGlobe } from './monarchs';
import { babel, dragonGate, pandora, stoneFlower, tikiKing, whiteSail } from './paragons';
import { arcade, auroraPalace, chess, leviathan, organ, teaParty } from './prodigies';
import { fourKings, hourglass, macaw, pharos, rainbowBridge, storybook } from './marvels';
import { bigEar, crownhold, heavensGate, ironHour, ironLace, zeroArcology } from './colossi';
import type { Rng } from '../grid';
import { Sculptor, type Look } from '../sculpt';
import { dragonKeep, giantHelm, skull } from './beasts';
import { airship, galleon, longship } from './ships';
import { mech, rocket, twist, walker, wheel } from './machines';
import { mushrooms, petalTree, serpentPagoda, skyhold, turtle, volcano } from './nature';
import { cathedral, colosseum, colossus, halo, hanging, sandworm, sphinx } from './monuments';
import { dropship, elephant, harbourShells, locomotive, neonOni, openHand, saucer, skyTrio } from './engines';
import { cobra, genie, greatWave, hydra, kraken, nautilus, nineTails, trojanHorse } from './legends';
import { crookedTower, eaglespire, frostGiant, kingsblade, phoenix, reaper, spider, thunderHammer } from './myths';
import { atlas, chromeKong, hangingGardens, orrery } from './giants';
import { breach, crimsonSpan, gargoyle, titanDam } from './leviathans';
import { moonPalace, shogun, whiteCitadel, worldTree } from './titans';

/** One-off showpieces. Each is designed by hand and belongs to a style. `words` helps people find it. */
export interface Wonder { style: string; /** A second style, for houses that belong to two. */ mix?: string; name: string; words: string; look?: Look; make: (w: Sculptor) => void }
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
  { style: 'medieval', name: 'Kingsblade', words: 'sword stone excalibur king arthur giant weapon legend rock', look: { turn: 26 }, make: kingsblade },
  { style: 'medieval', name: 'Eaglespire Castle', words: 'castle cliff rock mountain towers bridge waterfall disney neuschwanstein', look: { turn: 24 }, make: eaglespire },
  { style: 'nordic', name: 'Frost Giant', words: 'ice giant monster troll jotunn snow statue club', look: { turn: 22 }, make: frostGiant },
  { style: 'nordic', name: 'Thunder Hammer', words: 'thor mjolnir hammer lightning viking god weapon runes', look: { turn: 30 }, make: thunderHammer },
  { style: 'gothic', name: 'The Reaper', words: 'grim reaper death scythe hood skeleton statue halloween graveyard', look: { turn: 22 }, make: reaper },
  { style: 'gothic', name: 'Widow\'s Web', words: 'spider giant web monster arachnid lair halloween', look: { turn: 18 }, make: spider },
  { style: 'fantasy', name: 'Ember Phoenix', words: 'phoenix bird fire wings feathers monster nest', look: { turn: 20 }, make: phoenix },
  { style: 'fantasy', name: 'Crooked Spire', words: 'wizard tower magic witch crooked leaning hat crystals', look: { turn: 22 }, make: crookedTower },
  { style: 'steampunk', name: 'Clockwork Elephant', words: 'elephant animal machine gears copper palace howdah giant', look: { turn: 34 }, make: elephant },
  { style: 'steampunk', name: 'Iron Colossus Express', words: 'train steam locomotive engine railway smoke wheels', look: { turn: 48 }, make: locomotive },
  { style: 'cyberpunk', name: 'Neon Oni', words: 'demon mask oni japanese club horns face monster', look: { turn: 18 }, make: neonOni },
  { style: 'cyberpunk', name: 'Night Heron', words: 'spaceship dropship ship space aircraft flying hover star wars', look: { turn: 40, rise: 0.12 }, make: dropship },
  { style: 'modern', name: 'Harbour Shells', words: 'sydney opera house concert hall sails water landmark', look: { ground: 'water', turn: 58 }, make: harbourShells },
  { style: 'modern', name: 'Skypark Trio', words: 'marina bay sands singapore hotel skyscraper towers pool ship roof', look: { turn: 24 }, make: skyTrio },
  { style: 'brutalist', name: 'The Open Hand', words: 'hand fingers statue globe glass ball concrete giant sculpture', look: { turn: 18 }, make: openHand },
  { style: 'brutalist', name: 'Red Star Saucer', words: 'ufo saucer soviet monument buzludzha star tower round concrete', look: { turn: 26 }, make: saucer },
  { style: 'japanese', name: 'The Great Wave', words: 'wave sea ocean hokusai kanagawa tsunami water boats fuji', look: { ground: 'water', turn: 20 }, make: greatWave },
  { style: 'japanese', name: 'Nine-Tailed Fox', words: 'kitsune fox tails spirit shrine animal giant statue torii', look: { turn: 18, rise: 0.34 }, make: nineTails },
  { style: 'desert', name: 'Cobra Throne', words: 'snake cobra serpent egypt egyptian temple hood giant', look: { turn: 20 }, make: cobra },
  { style: 'desert', name: 'Genie of the Lamp', words: 'genie djinn aladdin lamp arabian magic smoke giant', look: { turn: 18 }, make: genie },
  { style: 'classical', name: 'Trojan Horse', words: 'troy horse wooden greek war animal giant gate', look: { turn: 44 }, make: trojanHorse },
  { style: 'classical', name: 'Hydra\'s Temple', words: 'hydra dragon heads monster greek myth hercules ruin temple', look: { turn: 14 }, make: hydra },
  { style: 'tropical', name: 'Kraken\'s Wreck', words: 'kraken octopus squid tentacles monster ship wreck pirate sea', look: { ground: 'water', turn: 18 }, make: kraken },
  { style: 'tropical', name: 'Nautilus Palace', words: 'shell nautilus snail spiral sea coral reef beach', look: { ground: 'water', turn: 14 }, make: nautilus },
  { style: 'medieval', name: 'The White Citadel', words: 'city castle rings tiers mountain minas tirith gondor tower huge capital', look: { turn: 24, rise: 0.3 }, make: whiteCitadel },
  { style: 'nordic', name: 'The World Tree', words: 'yggdrasil ash tree giant nine worlds norse odin treehouse branches', look: { turn: 16, rise: 0.12 }, make: worldTree },
  { style: 'fantasy', name: 'Crescent Moon Palace', words: 'moon castle crescent stars cloud princess fairy night sky', look: { turn: 14, rise: 0.16 }, make: moonPalace },
  { style: 'japanese', name: 'The Last Shogun', words: 'samurai warrior armour katana sword helmet giant statue general', look: { turn: 20 }, make: shogun },
  { style: 'desert', name: 'The Hanging Gardens', words: 'babylon ziggurat terraces garden plants waterfall ancient wonder pyramid stairs', look: { turn: 30, rise: 0.36 }, make: hangingGardens },
  { style: 'classical', name: 'Atlas', words: 'titan globe world earth sphere kneeling giant statue greek planet', look: { turn: 26, rise: 0.14 }, make: atlas },
  { style: 'steampunk', name: 'The Grand Orrery', words: 'planets solar system sun saturn space observatory astronomy gears machine', look: { turn: 20, rise: 0.2 }, make: orrery },
  { style: 'cyberpunk', name: 'Chrome Kong', words: 'king kong gorilla ape monkey robot skyscraper giant monster neon', look: { turn: 24, rise: 0.12 }, make: chromeKong },
  { style: 'modern', name: 'Crimson Span', words: 'golden gate suspension bridge san francisco road cars sea landmark', look: { ground: 'water', turn: 34, rise: 0.22 }, make: crimsonSpan },
  { style: 'brutalist', name: 'Titan Dam', words: 'dam hoover hydroelectric lake river waterfall concrete power gorge', look: { turn: 18, rise: 0.36 }, make: titanDam },
  { style: 'tropical', name: 'The Breach', words: 'whale humpback jumping sea ocean animal giant splash boat', look: { ground: 'water', turn: 22, rise: 0.14 }, make: breach },
  { style: 'gothic', name: 'The Gargoyle', words: 'gargoyle demon wings horns monster stone tower statue halloween', look: { turn: 24, rise: 0.08 }, make: gargoyle },
  { style: 'medieval', name: 'The Crownhold', words: 'crown king queen royal gold jewels velvet cushion throne', look: { turn: 24, rise: 0.3 }, make: crownhold },
  { style: 'steampunk', name: 'The Iron Hour', words: 'clock tower big ben london gears time bell steam', look: { turn: 28, rise: 0.12 }, make: ironHour },
  { style: 'cyberpunk', name: 'Zero Arcology', words: 'pyramid megacity blade runner city hologram koi neon flying cars', look: { turn: 30, rise: 0.2 }, make: zeroArcology },
  { style: 'modern', name: 'Iron Lace Tower', words: 'eiffel tower paris france lattice landmark iron', look: { turn: 30, rise: 0.12 }, make: ironLace },
  { style: 'brutalist', name: 'The Big Ear', words: 'radio telescope dish satellite antenna space observatory concrete', look: { turn: 34, rise: 0.16 }, make: bigEar },
  { style: 'japanese', name: "Heaven's Gate", words: 'torii shrine gate itsukushima miyajima sea pagoda waterfall sky village', look: { ground: 'water', turn: 20, rise: 0.12 }, make: heavensGate },
  { style: 'gothic', name: 'Hourglass of Sorrow', words: 'hourglass sand time glass clock cursed village halloween', look: { turn: 22, rise: 0.12 }, make: hourglass },
  { style: 'fantasy', name: 'The Storybook', words: 'book fairy tale pop up castle dragon story page princess', look: { turn: 20, rise: 0.3 }, make: storybook },
  { style: 'nordic', name: 'The Rainbow Bridge', words: 'bifrost valhalla asgard odin thor rainbow hall mountain gods', look: { turn: 14, rise: 0.12 }, make: rainbowBridge },
  { style: 'desert', name: 'Temple of Four Kings', words: 'abu simbel egypt pharaoh petra statues cliff temple ramses', look: { turn: 18, rise: 0.16 }, make: fourKings },
  { style: 'classical', name: 'The Great Lighthouse', words: 'pharos alexandria lighthouse wonder harbour ships light sea greek', look: { ground: 'water', turn: 26, rise: 0.18 }, make: pharos },
  { style: 'tropical', name: 'The Scarlet Macaw', words: 'parrot bird macaw wings feathers jungle animal ara', look: { turn: 16, rise: 0.08 }, make: macaw },
  { style: 'medieval', name: 'The King\'s Gambit', words: 'chess board king queen knight rook bishop pawn game', look: { turn: 28, rise: 0.42 }, make: chess },
  { style: 'gothic', name: 'The Midnight Organ', words: 'pipe organ music piano keys phantom opera notes', look: { turn: 20, rise: 0.2 }, make: organ },
  { style: 'fantasy', name: 'The Mad Tea Party', words: 'teapot tea cup alice wonderland hatter cake', look: { turn: 18, rise: 0.26 }, make: teaParty },
  { style: 'nordic', name: 'The Aurora Palace', words: 'ice palace crystal frozen queen northern lights aurora snow', look: { turn: 18, rise: 0.14, dusk: true, sky: '#1b2450' }, make: auroraPalace },
  { style: 'steampunk', name: 'The Brass Leviathan', words: 'submarine nautilus squid nemo boat sea copper', look: { ground: 'water', turn: 32, rise: 0.26 }, make: leviathan },
  { style: 'cyberpunk', name: 'Insert Coin', words: 'arcade machine game retro invaders pixel joystick', look: { turn: 26, rise: 0.16 }, make: arcade },
  { style: 'modern', name: 'The White Sail', words: 'burj al arab dubai hotel sail island skyscraper beach', look: { ground: 'water', turn: 38, rise: 0.16 }, make: whiteSail },
  { style: 'brutalist', name: 'The Stone Flower', words: 'flower monument petals concrete memorial jasenovac spomenik', look: { turn: 20, rise: 0.2 }, make: stoneFlower },
  { style: 'japanese', name: 'The Dragon Gate', words: 'koi carp fish waterfall pond shrine jump', look: { ground: 'water', turn: 16, rise: 0.14 }, make: dragonGate },
  { style: 'desert', name: 'The Tower of Babel', words: 'babel babylon spiral tower ruin bible unfinished', look: { turn: 30, rise: 0.22 }, make: babel },
  { style: 'classical', name: 'Pandora\'s Jar', words: 'pandora box amphora vase greek pottery ghosts smoke', look: { turn: 18, rise: 0.12 }, make: pandora },
  { style: 'tropical', name: 'The Tiki King', words: 'tiki idol mask totem moai hawaii fire face', look: { turn: 22, rise: 0.12 }, make: tikiKing },
  { style: 'medieval', name: 'The Great Owl', words: 'owl bird wizard castle keep feathers eyes', look: { turn: 24, rise: 0.12 }, make: greatOwl },
  { style: 'gothic', name: 'The Haunted Carousel', words: 'carousel merry go round horses fair ghost circus', look: { turn: 14, rise: 0.12 }, make: carousel },
  { style: 'fantasy', name: 'The Snow Globe', words: 'snow globe glass ball castle winter christmas gift', look: { turn: 18, rise: 0.12 }, make: snowGlobe },
  { style: 'nordic', name: 'Fenrir\'s Moon', words: 'wolf fenrir moon howl chain runes snow', look: { turn: 12, rise: 0.08, dusk: true, sky: '#1b2450' }, make: fenrir },
  { style: 'steampunk', name: 'The Brass Gramophone', words: 'gramophone record player music horn jazz notes', look: { turn: 30, rise: 0.16 }, make: gramophone },
  { style: 'cyberpunk', name: 'The Neon Dragon', words: 'dragon tower skyscraper chinese neon coil pearl', look: { turn: 24, rise: 0.12 }, make: neonDragon },
  { style: 'modern', name: 'The Guitar Hotel', words: 'guitar hotel casino hard rock music pool', look: { turn: 24, rise: 0.12 }, make: guitarHotel },
  { style: 'brutalist', name: 'The Broken Cube', words: 'cube corner balance crack concrete cables', look: { turn: 26, rise: 0.12 }, make: brokenCube },
  { style: 'japanese', name: 'The Lucky Cat', words: 'maneki neko cat waving coin luck shrine bell', look: { turn: 18, rise: 0.1 }, make: luckyCat },
  { style: 'desert', name: 'The Judgement of Anubis', words: 'anubis jackal god egypt scales heart feather throne', look: { turn: 28, rise: 0.14 }, make: anubis },
  { style: 'classical', name: 'Medusa\'s Garden', words: 'medusa gorgon snakes head statue greek stone', look: { turn: 18, rise: 0.12 }, make: medusa },
  { style: 'tropical', name: 'The Crab King', words: 'crab sandcastle beach claws bucket parasol', look: { turn: 20, rise: 0.24 }, make: crabKing },
  { style: 'medieval', name: 'The Mimic', words: 'mimic treasure chest monster teeth tongue gold', look: { turn: 24, rise: 0.22 }, make: mimic },
  { style: 'gothic', name: 'The Night Bat', words: 'bat vampire dracula wings tower fangs graveyard', look: { turn: 16, rise: 0.08 }, make: nightBat },
  { style: 'fantasy', name: 'The Witch\'s Cauldron', words: 'witch cauldron potion hat brew magic halloween', look: { turn: 22, rise: 0.2 }, make: cauldron },
  { style: 'nordic', name: 'The Winter Stag', words: 'stag deer elk antlers forest snow reindeer', look: { ground: 'snow_block', turn: 46, rise: 0.12 }, make: winterStag },
  { style: 'steampunk', name: 'The Diver\'s Helm', words: 'diver diving helmet sea reef coral copper', look: { ground: 'sand', turn: 22, rise: 0.16 }, make: diver },
  { style: 'cyberpunk', name: 'The Last Ramen Bar', words: 'ramen noodles bowl chopsticks food neon egg', look: { turn: 3, rise: 0.24 }, make: ramenBowl },
  { style: 'modern', name: 'The Big Shot', words: 'camera photo lens picture film studio', look: { turn: 26, rise: 0.16 }, make: camera },
  { style: 'brutalist', name: 'The Broken Wings', words: 'monument spomenik memorial wings concrete folded', look: { turn: 20, rise: 0.12 }, make: twoWings },
  { style: 'japanese', name: 'The Paper Crane', words: 'origami crane paper bird fold gift box', look: { turn: 30, rise: 0.14 }, make: paperCrane },
  { style: 'desert', name: 'The Scorpion King', words: 'scorpion sting claws palace dome black gold', look: { turn: 32, rise: 0.24 }, make: scorpion },
  { style: 'classical', name: 'Pegasus Rising', words: 'pegasus winged horse temple greek marble', look: { turn: 14, rise: 0.1 }, make: pegasus },
  { style: 'tropical', name: 'Pineapple Palace', words: 'pineapple fruit beach sunglasses juice holiday', look: { turn: 18, rise: 0.12 }, make: pineapple },
  { style: 'medieval', name: 'The Plague Doctor', words: 'plague doctor mask beak hat raven potion staff', look: { turn: 30, rise: 0.12 }, make: plagueDoctor },
  { style: 'gothic', name: 'Pumpkin Manor', words: 'pumpkin halloween jack haunted house manor grin', look: { turn: 16, rise: 0.12 }, make: pumpkinManor },
  { style: 'fantasy', name: 'The Royal Cake', words: 'cake birthday candles sweets candy party castle', look: { turn: 30, rise: 0.24 }, make: royalCake },
  { style: 'nordic', name: 'The Walrus King', words: 'walrus tusks ice crown seal arctic cape', look: { ground: 'snow_block', turn: 26, rise: 0.16 }, make: walrusKing },
  { style: 'steampunk', name: 'The Clockwork Beetle', words: 'beetle insect scarab wings gears horn copper', look: { turn: 34, rise: 0.26 }, make: beetle },
  { style: 'cyberpunk', name: 'The Boombox', words: 'boombox radio music speaker stereo dance club', look: { turn: 20, rise: 0.2 }, make: boombox },
  { style: 'modern', name: 'The Grand Piano', words: 'piano music concert hall keys notes', look: { turn: 34, rise: 0.26 }, make: grandPiano },
  { style: 'brutalist', name: 'The Silent Face', words: 'face head statue concrete broken tear monument', look: { turn: -16, rise: 0.08 }, make: silentFace },
  { style: 'japanese', name: 'The Twin Koi', words: 'koi fish carp pond pagoda yin yang', look: { turn: 24, rise: 0.2 }, make: twinKoi },
  { style: 'desert', name: 'The Flying Carpet', words: 'carpet aladdin palace dome storm magic sultan', look: { turn: 26, rise: 0.22 }, make: flyingCarpet },
  { style: 'classical', name: 'Poseidon Rising', words: 'poseidon neptune sea god trident waves dolphins', look: { ground: 'water', turn: 16, rise: 0.12 }, make: poseidon },
  { style: 'tropical', name: 'The Tree Frog', words: 'frog red eyes jungle rainforest leaf toad', look: { turn: 26, rise: 0.2 }, make: treeFrog },
  { style: 'medieval', name: 'Rosewood Hall', words: 'house manor mansion timber tudor estate roses garden', look: { turn: 24, rise: 0.3 }, make: rosewoodHall },
  { style: 'gothic', name: 'Blackthorn Mansion', words: 'house mansion victorian haunted tower porch', look: { turn: 26, rise: 0.2 }, make: blackthorn },
  { style: 'fantasy', name: 'The Old Boot House', words: 'house boot shoe giant fairy tale thatched', look: { turn: 34, rise: 0.16 }, make: bootHouse },
  { style: 'nordic', name: 'The Hall of the Jarl', words: 'house longhouse viking mead hall dragon log', look: { turn: 34, rise: 0.24 }, make: jarlHall },
  { style: 'steampunk', name: 'The Balloon House', words: 'house balloons flying copper propeller anchor', look: { ground: 'grass_block', turn: 24, rise: 0.1 }, make: balloonHouse },
  { style: 'cyberpunk', name: 'The Neon Stack', words: 'house stacked homes tower neon street penthouse', look: { turn: 28, rise: 0.14 }, make: neonStack },
  { style: 'modern', name: 'The Waterfall House', words: 'house villa mansion cliff pool river luxury glass', look: { turn: 28, rise: 0.24 }, make: waterfallHouse },
  { style: 'brutalist', name: 'The Hundred Cubes', words: 'house flats terrace concrete habitat gardens cubes', look: { turn: 30, rise: 0.26 }, make: hundredCubes },
  { style: 'japanese', name: 'The Red Bathhouse', words: 'house bathhouse onsen ryokan inn bridge steam lanterns', look: { turn: 24, rise: 0.22 }, make: redBathhouse },
  { style: 'desert', name: 'The Merchant Riad', words: 'house riad courtyard palace wind tower dome market', look: { turn: 28, rise: 0.42 }, make: merchantRiad },
  { style: 'classical', name: 'The Lake Villa', words: 'house villa rotunda dome columns palladian mansion lake', look: { turn: 32, rise: 0.3 }, make: lakeVilla },
  { style: 'tropical', name: 'The Banyan House', words: 'treehouse tree house jungle huts bridges lagoon', look: { turn: 20, rise: 0.12 }, make: banyanHouse },
  { style: 'medieval', mix: 'steampunk', name: 'The Clockmaker House', words: 'house mixed timber clock tower gears copper steam workshop', look: { turn: 24, rise: 0.2 }, make: clockmaker },
  { style: 'gothic', mix: 'cyberpunk', name: 'Neon Vespers', words: 'house mixed chapel vampire rose window bat night spires', look: { turn: 24, rise: 0.14 }, make: neonVespers },
  { style: 'fantasy', mix: 'medieval', name: 'The Wisteria Cottage', words: 'house mixed cottage flowers purple timber crooked tower garden', look: { turn: 22, rise: 0.22 }, make: wisteriaCottage },
  { style: 'nordic', mix: 'fantasy', name: 'The Moss Burrow', words: 'house mixed hobbit hill round door grass mushrooms burrow', look: { turn: 20, rise: 0.18 }, make: mossBurrow },
  { style: 'steampunk', mix: 'gothic', name: 'The Star Alchemist', words: 'house mixed observatory telescope dome alchemy potion crystal', look: { turn: 26, rise: 0.16 }, make: starAlchemist },
  { style: 'cyberpunk', mix: 'japanese', name: 'The Neon Tea House', words: 'house mixed tea koi hologram cherry street signs pagoda', look: { turn: -20, rise: 0.18 }, make: neonTea },
  { style: 'modern', mix: 'nordic', name: 'The Black Pines Cabin', words: 'house mixed a-frame cabin snow ski glass chalet lake', look: { turn: 24, rise: 0.18 }, make: blackPines },
  { style: 'brutalist', mix: 'tropical', name: 'The Jungle Bunker', words: 'house mixed concrete discs overgrown tree vines ruin', look: { turn: 22, rise: 0.16 }, make: jungleBunker },
  { style: 'japanese', mix: 'modern', name: 'The Still Water House', words: 'house mixed zen pond moon gate glass garden minimalist', look: { turn: -24, rise: 0.26 }, make: stillWater },
  { style: 'desert', mix: 'modern', name: 'The Dune Villa', words: 'house mixed organic shell curves pool sails sand oasis', look: { turn: 20, rise: 0.24 }, make: duneVilla },
  { style: 'classical', mix: 'tropical', name: 'The Palm House', words: 'house mixed glasshouse conservatory botanical dome jungle', look: { turn: 26, rise: 0.24 }, make: palmHouse },
  { style: 'tropical', mix: 'japanese', name: 'The Lagoon House', words: 'house mixed overwater bungalow torii gate straw roof bridge', look: { turn: 22, rise: 0.24 }, make: lagoonHouse },
  { style: 'medieval', mix: 'steampunk', name: 'The Copper Mill', words: 'house mixed watermill windmill river crag wheel gears', look: { turn: 28, rise: 0.2 }, make: copperMill },
  { style: 'gothic', mix: 'medieval', name: 'The Crow Manor', words: 'house mixed victorian autumn ivy mansion orange tower', look: { turn: 24, rise: 0.16 }, make: crowManor },
  { style: 'fantasy', mix: 'classical', name: 'The Rose Manor', words: 'house mixed pink victorian greenhouse roses palace turret', look: { turn: 20, rise: 0.2 }, make: roseManor },
  { style: 'nordic', mix: 'japanese', name: 'The Stave Pagoda', words: 'house mixed stave viking temple dragon heads torii snow', look: { turn: 28, rise: 0.18 }, make: stavePagoda },
  { style: 'steampunk', mix: 'fantasy', name: 'The Skyport Inn', words: 'house mixed airship balloon tall crooked inn mushrooms', look: { turn: 26, rise: 0.14 }, make: skyportInn },
  { style: 'cyberpunk', mix: 'medieval', name: 'The Neon Tavern', words: 'house mixed pub beer mug timber street signs old town', look: { turn: 26, rise: 0.18 }, make: neonTavern },
  { style: 'modern', mix: 'medieval', name: 'The Glass Keep', words: 'house mixed castle ruin glass boxes pool roof garden', look: { turn: 24, rise: 0.22 }, make: glassKeep },
  { style: 'brutalist', mix: 'japanese', name: 'The Silent Concrete House', words: 'house mixed concrete circle mirror pool cherry zen', look: { turn: 24, rise: 0.24 }, make: silentConcrete },
  { style: 'japanese', mix: 'fantasy', name: 'The Blossom Cliff House', words: 'house mixed cliff stilts waterfall cherry pink', look: { turn: 22, rise: 0.12 }, make: blossomCliff },
  { style: 'desert', mix: 'classical', name: 'The Sun Hacienda', words: 'house mixed spanish mediterranean courtyard arches sunflowers bell', look: { turn: 28, rise: 0.34 }, make: sunHacienda },
  { style: 'classical', mix: 'fantasy', name: 'The Island Villa', words: 'house mixed mediterranean island sea rock stairs italian', look: { turn: 28, rise: 0.14 }, make: islandVilla },
  { style: 'tropical', mix: 'steampunk', name: 'The Lagoon Workshop', words: 'house mixed submarine boat house paddle wheel copper jungle', look: { turn: 26, rise: 0.2 }, make: lagoonWorkshop },
  { style: 'medieval', mix: 'nordic', name: 'The Upturned Ship', words: 'house mixed ship roof boat harbour longhouse dragon', look: { turn: 28, rise: 0.2 }, make: upturnedShip },
  { style: 'gothic', mix: 'classical', name: 'The Raven Conservatory', words: 'house mixed victorian greenhouse glasshouse mansion roses ravens', look: { turn: 24, rise: 0.22 }, make: ravenConservatory },
  { style: 'fantasy', mix: 'japanese', name: 'The Lantern Tree House', words: 'house mixed treehouse giant tree red maple lamps shrine', look: { turn: 22, rise: 0.14 }, make: lanternTree },
  { style: 'nordic', mix: 'steampunk', name: 'The Frost Forge', words: 'house mixed furnace longhouse snow gears hammer blacksmith', look: { turn: -24, rise: 0.18 }, make: frostForge },
  { style: 'steampunk', mix: 'japanese', name: 'The Walking Tea House', words: 'house mixed walker legs moving castle pagoda copper tea', look: { turn: 26, rise: 0.12 }, make: walkingTeahouse },
  { style: 'cyberpunk', mix: 'desert', name: 'The Dust Neon House', words: 'house mixed containers boxes neon signs market dish desert', look: { turn: 26, rise: 0.16, ground: 'sand' }, make: dustNeon },
  { style: 'modern', mix: 'gothic', name: 'The Black Gables', words: 'house mixed black glass a-frame pointed pool minimalist', look: { turn: 20, rise: 0.16 }, make: blackGables },
  { style: 'brutalist', mix: 'gothic', name: 'The Silo House', words: 'house mixed concrete silos overgrown arches factory loft', look: { turn: 26, rise: 0.2 }, make: silentSilos },
  { style: 'japanese', mix: 'nordic', name: 'The Folded Hands Farm', words: 'house mixed farmhouse steep thatched roof snow hot spring winter', look: { turn: 26, rise: 0.16, ground: 'snow_block' }, make: foldedHands },
  { style: 'desert', mix: 'fantasy', name: 'The Cactus House', words: 'house mixed giant cactus flower pot flags oasis round', look: { turn: 22, rise: 0.14 }, make: cactusHouse },
  { style: 'classical', mix: 'steampunk', name: 'The Brass Rotunda', words: 'house mixed rotunda orrery planets dome gears columns clock', look: { turn: 16, rise: 0.2 }, make: brassRotunda },
  { style: 'tropical', mix: 'fantasy', name: 'The Shell House', words: 'house mixed seashell conch pearl coral beach mermaid lagoon', look: { turn: 18, rise: 0.18 }, make: shellHouse },
];
export const wondersOf = (style: string) => WONDERS.filter((q) => q.style === style);
export function buildWonder(style: string, v: number, r: Rng) {
  const q = wondersOf(style)[v]; if (!q) throw new Error(`No wonder ${v} in ${style}`);
  const w = new Sculptor(style, q.name, r, q.look ?? {});
  q.make(w); w.finish();
  return { crumbs: w.crumbs, s: w.s, rooms: w.rooms, look: w.look };
}
