# Pixel World

A browser-based 2D pixel-art open-world city-building and territory conquest game.

**Status:** playable exploration prototype. Walk (WASD or arrows), run (Shift), zoom (mouse wheel) around a generated world with collision.

## Current rendering features
- Seeded procedural world and terrain.
- Local `pixel-trees/` engine for deterministic pixel-art tree species and biome forests.
- Five forest ecologies: temperate, conifer, birchwood, riverside and tropical.
- Trees are placed only on forest terrain and matching biome regions, sprite-cached, camera-culled and depth-sorted with the player.
- Gentle deterministic wind sway, drifting leaf motes and water highlights.
- Press **E** while facing a nearby tree to harvest wood; larger trees yield more.

## Concept
Explore a large world, found settlements, build roads and cities, manage resources and citizens, expand borders, raise an army and conquer rival factions.

## Planned features
Procedural world, player exploration, building and roads, economy, NPCs, territory, military, vehicles, save/load.

## Install and run
Requires Node.js 20+.

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

## Play online (GitHub Pages)
In the repository, set Settings > Pages > Source to **GitHub Actions**. Every push to `main` then builds and deploys the game. Pull requests run tests and build validation but do not deploy.
