# File Manifest

Status: `[ ]` not started, `[~]` in progress, `[x]` implemented, validated and committed.

## Documentation
- [x] README.md - overview, current features and commands
- [x] PROJECT_ARCHITECTURE.md - technical design
- [x] FILE_MANIFEST.md - this checklist
- [x] PROJECT_PROGRESS.md - milestones and current status
- [x] DEVELOPMENT_LOG.md - history
- [x] NEXT_SESSION.md - handover
- [ ] docs/GAME_DESIGN.md
- [ ] docs/CONTROLS.md
- [ ] docs/TECHNICAL_NOTES.md

## Configuration
- [x] .gitignore
- [x] package.json
- [x] tsconfig.json
- [x] vite.config.ts
- [x] .github/workflows/deploy.yml - pull-request validation and main-branch deployment
- [x] src/vite-env.d.ts
- [x] index.html
- [x] src/styles/main.css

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
- [ ] src/game/GameState.ts
- [ ] src/game/GameLoop.ts
- [ ] src/player/PlayerController.ts
- [ ] src/player/PlayerInventory.ts
- [ ] src/player/PlayerStats.ts
- [ ] src/world/WorldManager.ts
- [ ] src/world/ChunkManager.ts
- [ ] src/world/BiomeGenerator.ts

## Pixel tree engine
- [x] pixel-trees/src/index.js
- [~] pixel-trees/src/canvas.js - wind sway; validation pending
- [~] pixel-trees/src/index.d.ts - wind option types; validation pending
- [x] pixel-trees/test/engine.test.js
- [ ] Automated tests for wind and harvesting

## Tests
- [x] tests/world/WorldGenerator.test.ts
- [x] tests/player/PlayerMovement.test.ts
- [~] npm test, typecheck and production build - run on this branch

## Building and roads
- [ ] src/building/BuildingTypes.ts
- [ ] src/building/BuildingRegistry.ts
- [ ] src/building/BuildingPlacement.ts
- [ ] src/building/BuildingManager.ts
- [ ] src/roads/RoadConnections.ts
- [ ] src/roads/RoadPlacement.ts
- [ ] src/roads/RoadManager.ts
- [ ] src/roads/RoadPathfinding.ts

## Economy and NPCs
- [ ] src/economy/ResourceManager.ts
- [ ] src/economy/EconomyManager.ts
- [ ] src/economy/PopulationManager.ts
- [ ] src/npc/NPC.ts
- [ ] src/npc/NPCManager.ts
- [ ] src/npc/NPCBehavior.ts
- [ ] src/npc/NPCNavigation.ts

## Territory and military
- [ ] src/territory/TerritoryOwnership.ts
- [ ] src/territory/TerritoryManager.ts
- [ ] src/territory/BorderRenderer.ts
- [ ] src/military/Soldier.ts
- [ ] src/military/Army.ts
- [ ] src/military/MilitaryManager.ts
- [ ] src/military/CombatSystem.ts
- [ ] src/military/InvasionSystem.ts

## Vehicles, systems, UI, scenes
- [ ] src/vehicles/VehicleManager.ts
- [ ] src/vehicles/VehicleNavigation.ts
- [ ] src/systems/SaveSystem.ts
- [ ] src/systems/TimeSystem.ts
- [ ] src/systems/WeatherSystem.ts
- [ ] src/ui/HUD.ts
- [ ] src/ui/MainMenu.ts
- [ ] src/ui/BuildMenu.ts
- [ ] src/ui/TerritoryPanel.ts
- [ ] src/ui/MilitaryPanel.ts
- [ ] src/ui/InventoryPanel.ts
- [ ] src/ui/Minimap.ts
- [ ] src/scenes/BootScene.ts
- [ ] src/scenes/MainMenuScene.ts
- [ ] src/scenes/WorldScene.ts
