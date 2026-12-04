# Pixel World

A browser-based 2D pixel-art open-world city-building and territory conquest game.

**Status:** playable exploration prototype. Walk (WASD or arrows), run (Shift), zoom (mouse wheel) around a generated world with collision.

## Concept
Explore a large world, found settlements, build roads and cities, manage resources and citizens, expand borders, raise an army and conquer rival factions.

## Planned features
Procedural world, player exploration, building and roads, economy, NPCs, territory, military, vehicles, save/load.

## Install and run
Requires Node.js 20+.

```bash
npm install
npm run dev        # development server
npm test           # unit tests
npm run typecheck
npm run build      # production build
```

## Play online (GitHub Pages)
In the repository, set Settings > Pages > Source to **GitHub Actions**. Every push to `main` then builds and deploys the game. Serving the source folder directly does not work (404 for `main.ts`).
