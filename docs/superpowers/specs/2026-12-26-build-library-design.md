# Blockwright: design

Approved in conversation, 2026-12-26. "Blockwright" is a working name (builder's call).

## Intent
A public website that teaches Minecraft players to copy a building into their own world, one step at a time, exterior first and then interior, with blocks animating into place.

## Goals
- 500+ builds across many styles (medieval, steampunk, cyberpunk, modern, brutalist, Japanese, gothic, fantasy, Nordic, desert and more).
- Library with search and filters for style, type, size and difficulty.
- Build page: rotatable 3D model; play, pause, back, next and speed; blocks drop in one by one.
- Step order: foundation, walls, roof, exterior detail, then the roof lifts off for floors, rooms, furniture and lighting.
- Every step: blocks needed, a written instruction, a top-down layer grid.
- Full material list, saved favourites, saved progress, phone support.

## Non-goals
Accounts, a server, user uploads, schematic export.

## Anti-goals
- Copied Pinterest images or Mojang textures. All pictures are renders of the actual build; all textures are original.
- Shells with empty interiors, rooms you cannot walk to, blocks that could not be placed in the game.
- 500 recolours of one house. Near-duplicates are rejected.

## Approaches
1. **Pinterest as inspiration only (picked).** Original builds, own renders, a link to a Pinterest search for the style.
2. Official Pin embeds: credited, but slow, removable, and they would not match the build.
3. The owner's own pictures, modelled by hand: closest match, far fewer builds.

## How
- Static site, ready for Vercel.
- Code generates builds from hand-designed styles x building types; a featured set is checked by eye and tuned.

## Left to the builder
Libraries, visual design, names, file layout.
