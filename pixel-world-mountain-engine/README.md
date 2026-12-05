# Pixel World

A browser-based 2D pixel-art open-world city-building and territory conquest game.

**Status:** playable exploration prototype with Android touch controls and a two-track randomized background music playlist. Open the GitHub Pages game on an Android phone in Chrome. Use the left virtual joystick to move, RUN to sprint, E / HARVEST to gather wood, and + / − to zoom. Desktop keyboard controls remain available.

## Current features
- Seeded procedural world and terrain.
- Five deterministic forest ecologies: temperate, conifer, birchwood, riverside and tropical.
- Cached, camera-culled trees depth-sorted with the player.
- Wind sway, drifting leaf motes and water highlights.
- Face a nearby tree and press E / HARVEST to collect wood; larger trees yield more.
- Responsive full-screen canvas and mobile touch controls with safe-area support.
- Background music randomly selects a track on startup and advances to another random track when the current one ends. Browser autoplay restrictions are handled with a visible tap-to-start control.

## Mountain Engine (separate, not yet in the game)
`src/engines/mountain/` is an independent procedural mountain generator and renderer (seeded ranges, peaks, cliffs, valleys, five elevation zones, resources, water, wildlife and vegetation data). It is not integrated into the playable world. Try the standalone demo with `npm run demo:mountain` (then open `/mountain-demo.html`). See `src/engines/mountain/README.md`.

## Concept
Explore a large world, found settlements, build roads and cities, manage resources and citizens, expand borders, raise an army and conquer rival factions.

## Planned features
Building and roads, economy, NPCs, territory, military, vehicles, save/load, tree collision and regrowth, plus biome-specific soundtrack tracks.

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


## Opening menu
The site opens on a title screen. Choose **New World** to generate a fresh seeded exploration world. Settings and Credits are available from the menu; press **Escape** during play to pause, resume, or return to the title screen. Continue and persistent saving are not available until the SaveSystem is implemented.
