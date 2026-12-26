# Blockwright Implementation Plan

> **For agentic workers:** execute with superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** A static site with 500+ generated, walkable, step-by-step Minecraft builds.

**Architecture:** A pure TypeScript engine turns a build id into blocks grouped in ordered steps, identically in Node and the browser, so no build data is downloaded. One merged mesh with a per-block order attribute animates on the GPU. Thumbnails are rendered from the same viewer by headless Chromium.

**Tech Stack:** TypeScript, Vite, Preact, three.js, Vitest, Playwright (preinstalled).

**Spec:** docs/superpowers/specs/2026-12-26-build-library-design.md

## Global Constraints
- At least 500 builds. Real block ids only. No Mojang art, no Pinterest images.
- Phase order: foundation, walls, roof, detail, floors, rooms, furniture, lighting.
- Not-affiliated notice in the footer.

## Review Focus
1. Unknown build slug: a useful not-found page, not a crash.
2. Corrupt or blocked localStorage: site still works.
3. Out-of-range or non-numeric `?step=`: clamped.
4. Search with no results: says so and offers a reset.
5. No WebGL: the written steps and layer grids still work.

## Tasks

### Task 1: Block registry and grid
Files: `src/engine/blocks.ts`, `src/engine/grid.ts`. Test: `tests/engine.test.ts`.
Produces: `block(id): BlockDef` (throws on unknown ids), `Grid.set/get`, `Cell {x,y,z,b,f,h,step}`.
- [ ] Test: unknown id throws; a later `set` moves the cell to the later step.
- [ ] Implement; commit.

### Task 2: Generator
Files: `src/engine/{styles,types,massing,shell,roof,exterior,interior,steps,generate,catalog}.ts`.
Produces: `CATALOG: BuildMeta[]`, `generate(slug): Build`, `Build {meta, cells, steps, size, materials}`.
- [ ] Tests over the whole catalog: >= 500 unique slugs and names; phases in order; every block supported when placed; attachments have their support; every storey and room reachable from the front door; no dark interior floor; same slug gives same build; no two builds in a style and type are near-duplicates.
- [ ] Implement; commit.

### Task 3: Viewer
Files: `src/viewer/{textures,shapes,mesh,viewer}.ts`.
Produces: `new Viewer(canvas, build)`, `.setProgress(n)`, `.setCut(y|null)`, `.dispose()`.
- [ ] Implement; check by screenshot; commit.

### Task 4: Site
Files: `src/ui/*`, `src/store.ts`, `index.html`. Tests: `tests/store.test.ts`, `tests/site.e2e.mjs`.
- [ ] Tests: Review Focus 1 to 5; filters; play to the end; favourites and progress survive a reload; phone width has no sideways scroll.
- [ ] Implement; commit.

### Task 5: Renders, static pages, review
Files: `scripts/render.mjs`, `scripts/prerender.mjs`, `vercel.json`, `README.md`.
- [ ] Render every build; inspect contact sheets for each style; tune.
- [ ] One HTML page per build with its own title, description and picture.
- [ ] Independent review of the branch; fix findings; push.
