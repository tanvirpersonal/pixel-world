# Project Progress

Synced with the source code on 2026-12-05.

## Current phase
Exploration/survival prototype is playable in code; city-building and conquest systems are not started.

## Implemented
- Infinite seeded chunk world, four seasons, day-night cycle.
- Swimming, diving, oxygen, underwater biomes and resources.
- Mountains: climbing with grip/stamina, mineral mining, summit discovery.
- Land, air and marine wildlife with AI.
- Inventory, crafting, equipment, campfires and cabins.
- Browser-local save (version 1): manual save, autosave on pause, crafting and cabin rest; Continue on the title screen.
- Title and in-game menus, local map, touch controls.

## Remaining
- Roads, building system, territory, citizen NPCs, economy, military/invasion, vehicles.
- Cave exploration gameplay (entrances are generated only).
- Tree collision and regrowth (no code found for either).
- Service worker / offline support (a web manifest exists).
- Real Android and desktop playtest.

## Last verification (2026-12-05)
typecheck, 117/117 Vitest tests, 15/15 pixel-trees tests and production build passed at `97ad47a`; its `Validate and Deploy` run succeeded. No gameplay or real-device playtest in this check.

## Exact next task
`src/roads/RoadManager.ts` is done and tested but not wired in. Next: `src/roads/RoadRenderer.ts`, then placement controls and save.
