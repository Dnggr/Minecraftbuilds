# Blockwright

A library of 744 Minecraft buildings in 12 styles that teaches each one step by step: foundation, walls, roof and outside detail, then the roof lifts off for floors, rooms, furniture and lighting. None of them is a small box: every build joins several wings or towers and stands in its own grounds, with 7 to 29 furnished rooms. On top of those, 168 one-off wonders, fourteen per style, are sculpted by hand: thirty-six houses that each mix two styles (a timber mill with copper roofs and a wind wheel, a copper tea house on four walking legs, a home inside a giant potted cactus) and show up under both, twelve great houses from a timber hall to a treehouse village, a haunted manor on a grinning pumpkin, a grand piano with a concert hall inside, a palace on a flying carpet, a pineapple in sunglasses, a hungry treasure chest, a scorpion with a palace on its back, a lucky cat that waves at the valley, an owl on a keep, a castle in a snow globe, two giant carp that leap up a waterfall, a teapot with six rooms, an arcade machine, a chess game between towers, a pop-up storybook with a castle, a city in seven rings, a palace on a crescent moon, a leaping whale, a dam with a lake behind it, a dragon on a ruined keep, a giant mech and more, all hollow and furnished. The largest has about 107,000 blocks. You can walk through any build at eye height, from the front path up every ladder. A time-lapse builds the whole outside in 25 seconds and can be saved as a video. Blocks drop into place in a 3D view you can turn, and every step lists its blocks and shows a top-down grid for each layer. Every build can be made in survival mode: its page says which dimensions its blocks come from, how many chests they fill and how to get the harder blocks, and one button swaps gold, quartz and other costly blocks for cheap ones. Any build can also be saved as a Litematica (`.litematic`) or WorldEdit (`.schem`) file.

## Run it

```sh
npm install
npm run dev        # work on it
npm run build      # type-check, bundle, and write one HTML page per build into dist/
npm test           # checks every build, plus search, playback and storage
npm run test:site  # uses the built site in a browser (needs Playwright)
```

## Deploy

The site is static: no server, database or accounts. `vercel.json` is set up, so importing the repository into Vercel is enough. For another host, serve `dist/` with clean addresses (`/builds` serves `builds.html`) and `404.html` for unknown pages.

Set `SITE_URL` (for example `https://example.com`) at build time to get absolute share links, canonical tags, a sitemap and robots.txt. On Vercel the production address is used when it is not set.

## How it works

| Folder | What is in it |
| --- | --- |
| `src/engine` | Turns a style, a building type, a variant and a seed into an ordered list of blocks. The same input always gives the same building. |
| `src/viewer` | Draws the textures and the 3D view, and moves the person who walks through it (`walk.ts`). |
| `src/ui` | The pages. |
| `src/data/catalog.json` | Name, seed and facts for every build. Buildings are generated in the browser, not downloaded. |
| `src/engine/schematic.ts`, `states.ts` | Write a build as a Litematica or WorldEdit file with the exact state of every block (Java 1.21.4). |
| `public/renders` | Pictures of the actual builds, made by `npm run render`. |

After changing anything in `src/engine`, run `npm run catalog`, then `npm run render`, then `npm test`. `npm run catalog` tries another seed for any build that breaks one of the rules below, so expect a few names to change. To see a whole style at once: `node scripts/sheet.mjs out.png gothic all`.

To add a style, add an entry to `STYLES` in `src/engine/styles.ts`, pick a featured build for it in `src/engine/catalog.ts`, and run the three commands above.

## What the tests hold every build to

- Every block can be placed when the guide asks for it, against something already standing.
- A player can walk from the front path into every room on every floor.
- In a sample of builds, the walker on the page really gets from the path to every room.
- No floor block indoors is dark, and every room has furniture.
- Every block state exists in the game (Java 1.21.4), nothing that falls hangs in the air, and every chest can open.
- Every block can be had in survival mode, and the cheap version of a build keeps the same shape and light.
- The written instruction for a step names only blocks that step really uses.
- No two builds of the same style are near copies.

## Credits

Buildings and textures are original. Pinterest is only linked for inspiration; no pictures were copied from it. The list of block states used by the tests comes from [minecraft-data](https://github.com/PrismarineJS/minecraft-data) (MIT).

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
