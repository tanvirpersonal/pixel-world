# Pixel World

A browser-based open-world city-building and territory conquest game, built with TypeScript, Vite and HTML5 Canvas 2D.

**Visual direction:** detailed pixel art, isometric camera, animated water. The current prototype renderer is still orthographic; the isometric visual engine is planned in `VISUAL_WORLD_ENGINE_PLAN.md`.

## Project vision
Pixel World is planned as an autonomous living-world simulation: NPCs can live, work, farm, trade, build settlements, form territories, travel and participate in conflicts as the world evolves.

Read **`WORLD_SIMULATION_ENGINE_PLAN.md`** before implementing new systems. It defines the long-term engine roadmap, module responsibilities, dependencies and mandatory workflow for AI agents and contributors. Build one independent engine at a time; the active task is defined in `NEXT_SESSION.md`.

## Current features
- Seeded procedural world and terrain.
- Five deterministic forest ecologies: temperate, conifer, birchwood, riverside and tropical.
- Cached, camera-culled trees depth-sorted with the player.
- Wind sway and drifting leaf motes.
- Tree harvesting with size-based wood rewards.
- Responsive canvas and mobile touch controls (real-device validation pending).

## Visual engine roadmap
- Isometric diamond-grid projection.
- Detailed grass, soil, mud, sand, gravel and rock materials.
- Cached procedural pixel textures and terrain transitions.
- Shoreline blending, shallow water, reflections and animated water.
- Consistent depth sorting for terrain, trees and player.

See `VISUAL_WORLD_ENGINE_PLAN.md` for the visual implementation sequence and architecture constraints.

## Planned simulation engines
Soil, water/terrain visuals, sea, underwater, resources, NPC, birth/life-cycle, animals, farm, buildings, castle, territory, population, inventory, trade, roads/transport, ships/boats, fishing, combat/death, war and diplomacy. These are roadmap items, not all implemented features.

## Install and run
Requires Node.js 20+.

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

## Android play
Open the deployed GitHub Pages URL in Chrome on Android. Landscape orientation is recommended for the current control layout. Touch controls are shown automatically on touch/coarse-pointer devices. For an app-like full-screen shortcut, use Chrome's menu > Add to Home screen (PWA install metadata and offline caching are not configured yet).

## Deploy
Set repository Settings > Pages > Source to **GitHub Actions**. Pull requests run tests and build validation; pushes to `main` deploy after validation.
