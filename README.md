# Pixel World

A browser-based 2D pixel-art open-world city-building and territory conquest game.

**Status:** playable exploration prototype. Walk (WASD or arrows), run (Shift), zoom (mouse wheel) around a generated world with collision.

## Current rendering features
- Seeded procedural world and terrain.
- Local `pixel-trees/` engine for deterministic pixel-art tree species and biome forests.
- Forest trees are placed against generated forest terrain, sprite-cached, camera-culled and depth-sorted with the player.
- Subtle ambient pixel motion: drifting leaf motes and water highlights.

## Concept
Explore a large world, found settlements, build roads and cities, manage resources and citizens, expand borders, raise an army and conquer rival factions.

## Planned features
Procedural world, player exploration, building and roads, economy, NPCs, territory, military, vehicles, save/load.

## Install and run
Requires Node.js 20+.

```bash
npm install
npm run dev        # development server
npm test           # project and pixel-trees tests
npm run typecheck
npm run build      # production build
```

## Play online (GitHub Pages)
In the repository, set Settings > Pages > Source to **GitHub Actions**. Every push to `main` then builds and deploys the game. The deploy workflow runs the project Vitest suite from tests/, the pixel-trees Node test suite, and the production build before deployment.
