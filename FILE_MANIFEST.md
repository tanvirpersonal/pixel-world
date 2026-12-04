# File Manifest

Status: `[ ]` not started, `[~]` in progress, `[x]` implemented and validated.

## Visual world engine
- [x] VISUAL_WORLD_ENGINE_PLAN.md - approved detailed pixel-art/isometric/animated-water implementation plan
- [ ] src/rendering/IsometricProjection.ts - projection and inverse projection helpers
- [ ] tests/rendering/IsometricProjection.test.ts - projection and depth tests
- [ ] src/world/Terrain.ts - expanded terrain/material definitions
- [ ] src/rendering/TerrainTextureAtlas.ts - seeded, cached procedural textures
- [ ] src/rendering/IsometricTerrainRenderer.ts - diamond tiles, transitions and shoreline
- [ ] src/rendering/WaterRenderer.ts - animated water, reflections, ripples and foam
- [ ] Integrate player/tree anchors and depth sorting with isometric projection
- [ ] Android rendering/performance validation

## Documentation
- [x] README.md
- [x] PROJECT_ARCHITECTURE.md
- [x] FILE_MANIFEST.md
- [x] PROJECT_PROGRESS.md
- [x] DEVELOPMENT_LOG.md
- [x] NEXT_SESSION.md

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
- [x] src/game/Game.ts
- [x] src/main.ts

## Pixel tree engine
- [x] pixel-trees/src/index.js
- [x] pixel-trees/src/canvas.js
- [x] pixel-trees/src/index.d.ts
- [x] pixel-trees/test/engine.test.js

## Planned gameplay systems (deferred)
- [ ] Player inventory persistence and SaveSystem
- [ ] Tree collision and regrowth
- [ ] Building and roads
- [ ] Economy and NPCs
- [ ] Territory and military
- [ ] Vehicles, weather and extended UI
