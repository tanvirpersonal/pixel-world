# File Manifest

Status: `[ ]` not started, `[~]` in progress, `[x]` implemented, validated and committed.

## Documentation
- [x] README.md
- [x] PROJECT_ARCHITECTURE.md
- [x] FILE_MANIFEST.md
- [x] PROJECT_PROGRESS.md
- [x] DEVELOPMENT_LOG.md
- [x] NEXT_SESSION.md

## Core gameplay (Phase A)
- [x] src/game/GameConfig.ts
- [x] src/world/Terrain.ts
- [x] src/world/TileMap.ts
- [x] src/world/WorldGenerator.ts
- [x] src/systems/CollisionSystem.ts
- [x] src/systems/InputManager.ts - one-shot key press tracking
- [x] src/player/PlayerMovement.ts
- [x] src/player/Player.ts
- [x] src/camera/CameraController.ts
- [~] src/game/Game.ts - biome-aware forests and tree harvesting; validation pending
- [x] src/main.ts
- [ ] src/player/PlayerInventory.ts - planned extraction/persistence
- [ ] src/game/GameState.ts
- [ ] src/game/GameLoop.ts
- [ ] src/world/ChunkManager.ts
- [ ] src/world/BiomeGenerator.ts

## Pixel tree engine
- [x] pixel-trees/src/index.js
- [~] pixel-trees/src/canvas.js - wind sway; validation pending
- [~] pixel-trees/src/index.d.ts - wind option types; validation pending
- [x] pixel-trees/test/engine.test.js
- [ ] Automated tests for wind and harvesting

## Tests and build
- [x] tests/world/WorldGenerator.test.ts
- [x] tests/player/PlayerMovement.test.ts
- [~] npm test, typecheck and production build - run on this branch

## Future systems
- [ ] Building and roads
- [ ] Economy and NPCs
- [ ] Territory and military
- [ ] Vehicles, save/load, weather and UI
