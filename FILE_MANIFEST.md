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
- [x] src/systems/SaveSystem.ts - browser save and Continue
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
- [x] public/manifest.webmanifest
- [ ] Service worker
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
- [x] npm test, typecheck and production build - passed at 97ad47a

## Planned gameplay systems
- [x] Inventory persistence (SaveSystem)
- [ ] Tree collision and regrowth
- [x] src/roads/RoadManager.ts - road storage and connection masks 
- [x] tests/roads/RoadManager.test.ts
- [x] src/roads/RoadRenderer.ts
- [x] src/roads/RoadPlacement.ts
- [x] tests/roads/RoadPlacement.test.ts
- [~] NPC life simulation: citizen variation, gender, jobs, needs, families, marriage, births, houses, settlement growth, profession-themed homes, automated market barter and guard/flee response
- [ ] Advanced NPC pathfinding, resource collection, child growth, multiple villages and actual trading economy
- [ ] Building system and broader economy
- [ ] Territory and military
- [ ] Vehicles, weather and extended UI

## NPC village-life prototype
- [x] src/engines/village/NpcTypes.ts
- [x] src/engines/village/NpcManager.ts
- [x] src/engines/village/NpcRenderer.ts
- [x] src/engines/village/index.ts
- [x] tests/engines/village/NpcManager.test.ts
- [x] Game.ts integration and optional SaveSystem NPC state
- [ ] Latest CI validation and browser/Android visual test

## Mountain Engine activation
- [x] src/engines/mountain/ (module)
- [x] src/world/MountainLayer.ts
- [x] tests/engines/mountain/
- [x] tests/world/MountainLayer.test.ts
- [x] src/player/Climbing.ts
- [x] tests/player/Climbing.test.ts
- [x] src/world/EdgeBlend.ts
- [x] tests/world/EdgeBlend.test.ts

## Ground textures and HUD (2026-12-06)
- [x] src/world/GroundPalette.ts - season/biome ground palettes (moved out of TerrainTileRenderer.ts)
- [x] src/world/TerrainTileRenderer.ts - world-space ground and sand textures, seamless soil edges, biome dithering
- [x] src/world/LandChunkCache.ts - passes the biome lookup into the chunk bake
- [x] tests/world/GroundSeams.test.ts
- [x] src/ui/Hud.ts - day clock, HP/oxygen bars, wood/coins/minerals
- [x] src/styles/ui-polish.css - HUD styles, pause-overlay fix, panel chrome
- [ ] Browser and Android visual check of ground seams and HUD layout
- [ ] Public vitals getter on Game so the HUD no longer reads private fields

## Other source and test files (present; covered by the build/test run at 97ad47a, not playtested)
- [x] src/engines/water/WaterEngine.ts
- [x] src/engines/water/WaterRenderer.ts
- [x] src/engines/water/WaterTypes.ts
- [x] src/engines/water/index.ts
- [x] src/mobs/MobAI.ts
- [x] src/mobs/MobManager.ts
- [x] src/mobs/MobRenderer.ts
- [x] src/mobs/MobSpawner.ts
- [x] src/mobs/MobTypes.ts
- [x] src/mobs/MobVariants.ts
- [x] src/mobs/index.ts
- [x] src/player/Swimming.ts
- [x] src/systems/Crafting.ts
- [x] src/systems/DisplayMode.ts
- [x] src/systems/TreeAnimationController.ts
- [x] src/vite-env.d.ts
- [x] src/world/MountainOutcrops.ts
- [x] src/world/MountainWildlifeActors.ts
- [x] src/world/Structures.ts
- [x] src/world/TimeCycle.ts
- [x] src/world/TreeParticles.ts
- [x] src/world/WaterLayer.ts
- [x] src/world/WaterResources.ts
- [x] src/world/WaterWildlifeActors.ts
- [x] tests/engines/water/WaterEngine.test.ts
- [x] tests/mobs/MobSystem.test.ts
- [x] tests/player/Player.test.ts
- [x] tests/player/Swimming.test.ts
- [x] tests/systems/ProgressionSystems.test.ts
- [x] tests/systems/TreeAnimationController.test.ts
- [x] tests/world/InfiniteWorld.test.ts
- [x] tests/world/MountainGameplay.test.ts
- [x] tests/world/MountainTiles.test.ts
- [x] tests/world/TerrainTileRenderer.test.ts
- [x] src/building/BuildEditor.ts
- [x] src/engines/building/BuildingEngine.ts
- [x] src/engines/building/CabinPainter.ts
- [x] src/engines/building/RoadPainter.ts
- [x] src/engines/building/Ground.ts
- [x] src/engines/building/Noise.ts
- [x] src/engines/building/index.ts
- [x] src/engines/building/README.md
- [x] tests/engines/building/BuildingEngine.test.ts
- [x] src/engines/interior/InteriorScene.ts
- [x] src/engines/interior/Layout.ts
- [x] src/engines/interior/Painter.ts
- [x] src/engines/interior/Stash.ts
- [x] src/engines/interior/index.ts
- [x] tests/engines/interior/Interior.test.ts
- [x] src/engines/building/Facing.ts
- [x] tests/engines/building/Facing.test.ts
- [x] src/engines/village/Pathfinding.ts
- [x] src/engines/village/Routine.ts
- [x] src/engines/village/Trade.ts
- [x] tests/engines/village/Routine.test.ts
- [x] tests/engines/village/Trade.test.ts

## Wildlife engine (src/engines/wildlife/)
- [x] src/engines/wildlife/types.ts
- [x] src/engines/wildlife/registry.ts
- [x] src/engines/wildlife/ecology.ts
- [x] src/engines/wildlife/brain.ts
- [x] src/engines/wildlife/spawn.ts
- [x] src/engines/wildlife/render.ts
- [x] src/engines/wildlife/index.ts
- [x] src/engines/wildlife/README.md
- [x] src/engines/wildlife/groups/define.ts
- [x] src/engines/wildlife/groups/mammals.ts
- [x] src/engines/wildlife/groups/birds.ts
- [x] src/engines/wildlife/groups/reptiles.ts
- [x] src/engines/wildlife/groups/amphibians.ts
- [x] src/engines/wildlife/groups/fish.ts
- [x] src/engines/wildlife/groups/arthropods.ts
- [x] tests/engines/wildlife/Wildlife.test.ts
