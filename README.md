# Pixel World

A browser-based 2D pixel-art open-world city-building and territory conquest game.

**Status:** playable exploration prototype. Walk (WASD or arrows), run (Shift), zoom (mouse wheel) around a generated world with collision.

## Current rendering features
- Seeded procedural world and terrain.
- Five deterministic forest ecologies: temperate, conifer, birchwood, riverside and tropical.
- Tree placement is restricted to forest terrain and matching macro-biome regions.
- Cached, camera-culled tree sprites depth-sorted with the player.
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
In the repository, set Settings > Pages > Source to **GitHub Actions**. Every push to `main` builds and deploys the game. The deploy workflow runs project tests, pixel-tree engine tests and the production build before deployment.
