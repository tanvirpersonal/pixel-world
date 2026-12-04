# File Manifest

Status: `[ ]` not started, `[~]` in progress, `[x]` implemented and validated.

## Project plans and instructions
- [x] WORLD_SIMULATION_ENGINE_PLAN.md - long-term engine roadmap, boundaries, dependencies and mandatory AI/contributor workflow
- [x] VISUAL_WORLD_ENGINE_PLAN.md - detailed pixel-art/isometric/animated-water implementation plan
- [x] README.md
- [x] PROJECT_ARCHITECTURE.md
- [x] FILE_MANIFEST.md
- [x] PROJECT_PROGRESS.md
- [x] DEVELOPMENT_LOG.md
- [x] NEXT_SESSION.md

## Immediate next engine — Soil Texture Engine
- [ ] pixel-soil/src/SoilEngine.ts
- [ ] pixel-soil/src/SoilGenerator.ts
- [ ] pixel-soil/src/SoilMaterials.ts
- [ ] pixel-soil/src/SoilPalette.ts
- [ ] pixel-soil/src/SoilAtlas.ts
- [ ] pixel-soil/src/SeamlessTexture.ts
- [ ] pixel-soil/src/types.ts
- [ ] pixel-soil/src/index.ts
- [ ] pixel-soil/tests/
- [ ] pixel-soil/examples/
- [ ] pixel-soil/README.md
- [ ] pixel-soil/package.json
- [ ] pixel-soil/tsconfig.json

## Visual world engine
- [ ] src/rendering/IsometricProjection.ts - projection and inverse projection helpers
- [ ] tests/rendering/IsometricProjection.test.ts - projection and depth tests
- [ ] src/world/Terrain.ts - expanded terrain/material definitions
- [ ] src/rendering/TerrainTextureAtlas.ts - seeded, cached procedural textures
- [ ] src/rendering/IsometricTerrainRenderer.ts - diamond tiles, transitions and shoreline
- [ ] src/rendering/WaterRenderer.ts - animated water, reflections, ripples and foam
- [ ] Integrate player/tree anchors and depth sorting with isometric projection
- [ ] Android rendering/performance validation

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

## Planned simulation engines — not implemented
- [ ] Environment/resources: Water/Terrain Visual, Sea, Underwater, Resource
- [ ] Living world: NPC, Birth & Life-Cycle, Animal & Wildlife, Farm
- [ ] Settlements: Building, Castle, Territory, Population
- [ ] Economy/logistics: Inventory, Trade, Road & Transport, Ship & Boat, Fishing
- [ ] Conflict: Combat & Death, War, Diplomacy
- [ ] Shared foundations: Entity IDs, World Clock, Event Scheduler, Navigation/Pathfinding, Save/Load
