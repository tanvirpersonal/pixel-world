# File Manifest

Status: `[ ]` not started, `[~]` in progress, `[x]` implemented, validated and committed.

## Documentation
- [x] README.md - overview and commands
- [ ] PROJECT_ARCHITECTURE.md - technical design
- [ ] FILE_MANIFEST.md - this checklist
- [ ] PROJECT_PROGRESS.md - milestones
- [ ] DEVELOPMENT_LOG.md - history
- [ ] NEXT_SESSION.md - handover
- [ ] docs/GAME_DESIGN.md
- [ ] docs/CONTROLS.md
- [ ] docs/TECHNICAL_NOTES.md

## Configuration
- [ ] .gitignore
- [ ] package.json
- [ ] tsconfig.json
- [ ] vite.config.ts
- [ ] index.html
- [ ] src/styles/main.css

## Core gameplay (Phase A)
- [ ] src/game/GameConfig.ts
- [ ] src/world/Terrain.ts
- [ ] src/world/TileMap.ts
- [ ] src/world/WorldGenerator.ts
- [ ] src/systems/CollisionSystem.ts
- [ ] src/systems/InputManager.ts
- [ ] src/player/PlayerMovement.ts
- [ ] src/player/Player.ts
- [ ] src/camera/CameraController.ts
- [ ] src/game/Game.ts
- [ ] src/main.ts
- [ ] src/game/GameState.ts
- [ ] src/game/GameLoop.ts
- [ ] src/player/PlayerController.ts
- [ ] src/player/PlayerInventory.ts
- [ ] src/player/PlayerStats.ts
- [ ] src/world/WorldManager.ts
- [ ] src/world/ChunkManager.ts
- [ ] src/world/BiomeGenerator.ts

## Tests
- [ ] tests/world/WorldGenerator.test.ts
- [ ] tests/player/PlayerMovement.test.ts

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
