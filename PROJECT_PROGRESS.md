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
- Road tool (B or menu): drag to build/erase dirt roads with auto connections, saved with the world.
- Title and in-game menus, local map, touch controls.

## Remaining
- Road bridges, road costs, building-to-road links.
- Building system, territory, citizen NPCs, economy, military/invasion, vehicles.
- Cave exploration gameplay (entrances are generated only).
- Tree collision and regrowth (no code found for either).
- Service worker / offline support (a web manifest exists).
- Real Android and desktop playtest.

## Last verification (2026-12-05)
typecheck, 117/117 Vitest tests, 15/15 pixel-trees tests and production build passed at `97ad47a`; its `Validate and Deploy` run succeeded. No gameplay or real-device playtest in this check.

## Road verification
Road tool: typecheck, 124/124 Vitest tests, build, and a headless desktop Chromium check (drag build, erase, reload + Continue) passed. Not tested on a real phone.

## Exact next task
Building system first step: a building registry (house, farm, warehouse) with wood/stone costs and tile placement, with tests.
