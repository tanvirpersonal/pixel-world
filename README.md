# Pixel World

A browser-based open-world city-building and territory conquest game, built with TypeScript, Vite and HTML5 Canvas 2D.

**Visual direction:** detailed pixel art, isometric camera, animated water. The current prototype renderer is still orthographic; the isometric visual engine is planned in `VISUAL_WORLD_ENGINE_PLAN.md`.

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

See `VISUAL_WORLD_ENGINE_PLAN.md` for the implementation sequence and architecture constraints.

## Concept
Explore a large world, found settlements, build roads and cities, manage resources and citizens, expand borders, raise an army and conquer rival factions.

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
