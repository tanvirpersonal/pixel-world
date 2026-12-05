# File Manifest

Status: `[ ]` not started, `[~]` in progress, `[x]` implemented, validated and committed.

## Documentation
- [x] README.md
- [x] PROJECT_ARCHITECTURE.md
- [x] FILE_MANIFEST.md
- [x] PROJECT_PROGRESS.md
- [x] DEVELOPMENT_LOG.md
- [x] NEXT_SESSION.md
- [x] music/README.md - active soundtrack inventory and future music roadmap

## Opening and menu
- [x] index.html - title screen, main menu, settings, credits and pause overlay
- [x] src/main.ts - menu navigation and game lifecycle wiring
- [x] src/game/Game.ts - explicit start/pause/resume lifecycle
- [ ] Continue and persistent SaveSystem (not implemented)
- [ ] Verify menu and pause layouts on desktop and Android

## Audio
- [x] src/audio/MusicController.ts - random playlist, next-track transition and autoplay fallback
- [x] music/tracks/opening-theme.mp3
- [x] music/tracks/path-beyond-the-canopy.mp3
- [ ] Runtime playback and transition verification on desktop and Android Chrome

## Android mobile support
- [x] index.html - mobile viewport and touch-control markup
- [~] src/styles/main.css - responsive canvas and touch HUD; real-device layout test pending
- [~] src/systems/InputManager.ts - virtual joystick, run, harvest and zoom; real-device test pending
- [ ] PWA manifest and service worker
- [ ] Real Android device playtest

## Core gameplay
- [x] src/game/GameConfig.ts
- [x] src/world/Terrain.ts
- [x] src/world/TileMap.ts
- [x] src/world/WorldGenerator.ts
- [x] src/systems/CollisionSystem.ts
- [x] src/player/PlayerMovement.ts
- [x] src/player/Player.ts
- [x] src/camera/CameraController.ts
- [x] src/game/Game.ts - biome-aware forests and tree harvesting
- [x] src/main.ts

## Pixel tree engine
- [x] pixel-trees/src/index.js
- [x] pixel-trees/src/canvas.js
- [x] pixel-trees/src/index.d.ts
- [x] pixel-trees/test/engine.test.js

## Tests and build
- [x] tests/world/WorldGenerator.test.ts
- [x] tests/player/PlayerMovement.test.ts
- [~] npm test, typecheck and production build - run after the playlist update

## Planned gameplay systems
- [ ] Player inventory persistence and SaveSystem
- [ ] Tree collision and regrowth
- [ ] Building and roads
- [ ] Economy and NPCs
- [ ] Territory and military
- [ ] Vehicles, weather and extended UI

## Mountain Engine (independent; not integrated into the game)
- [x] src/engines/mountain/README.md
- [x] src/engines/mountain/index.ts - public API
- [x] src/engines/mountain/MountainTypes.ts, MountainConfig.ts, MountainNoise.ts
- [x] src/engines/mountain/MountainElevation.ts, MountainGenerator.ts, MountainZones.ts
- [x] src/engines/mountain/MountainTerrain.ts, MountainResources.ts, MountainWater.ts, MountainWildlife.ts, MountainVegetation.ts
- [x] src/engines/mountain/MountainChunk.ts, MountainContext.ts, MountainEngine.ts, MountainIntegration.ts (inactive adapter)
- [x] src/engines/mountain/MountainPainter.ts, MountainSprites.ts, MountainRenderer.ts
- [x] src/engines/mountain/demo/main.ts, mountain-demo.html, vite.mountain-demo.config.ts - standalone demo (`npm run demo:mountain`)
- [x] tests/engines/mountain/config.test.ts, generation.test.ts, render.test.ts - 58 tests
- [ ] GitHub Actions run for the Mountain Engine commit confirmed green
- [ ] Mountain Engine performance and layout verified on a real Android device
- [ ] Mountain Engine integration into the game (intentionally not started)
