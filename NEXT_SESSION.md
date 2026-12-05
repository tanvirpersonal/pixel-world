# NEXT SESSION HANDOVER

## Current Phase
Exploration/survival prototype complete enough to start city-building systems.

## Last Completed Task
Road system (`src/roads/`). Road tool: typecheck, 124/124 Vitest tests, build, and a headless desktop Chromium check (drag build, erase, reload + Continue) passed. Not tested on a real phone.

## Last Verified Code Commit
`97ad47a` - typecheck, 117/117 Vitest tests, 15/15 pixel-trees tests and production build passed at `97ad47a`; its `Validate and Deploy` run succeeded. No gameplay or real-device playtest in this check.

## Implemented (do not rebuild)
- Infinite seeded chunk world, four seasons, day-night cycle.
- Swimming, diving, oxygen, underwater biomes and resources.
- Mountains: climbing with grip/stamina, mineral mining, summit discovery.
- Land, air and marine wildlife with AI.
- Inventory, crafting, equipment, campfires and cabins.
- Browser-local save (version 1): manual save, autosave on pause, crafting and cabin rest; Continue on the title screen.
- Road tool: build/erase/save.
- Title and in-game menus, local map, touch controls.

## Next File To Implement
`src/building/BuildingRegistry.ts` (new).

## Next Development Action
Building definitions and costs (house, farm, warehouse) with tests, then placement and save. Reuse `src/world/Structures.ts` where sensible.

## Remaining
- Road bridges, road costs.
- Building system, territory, citizen NPCs, economy, military/invasion, vehicles.
- Cave exploration gameplay (entrances are generated only).
- Tree collision and regrowth (no code found for either).
- Service worker / offline support (a web manifest exists).
- Real Android and desktop playtest.

## Important Technical Decisions
- Mountain engine lives in `src/engines/mountain/`, activated by `src/world/MountainLayer.ts`.
- Lower mountain zones use the game's own soil and trees; the engine draws rock and snow.
- Owner preference: keep the engine's mountain look, no added borders or ledge rocks.
- Detailed roadmap: `DETAILED_DEVELOPMENT_PLAN.md` on branch `2`.

## Workflow
Small steps; verify, commit and push each; never force-push.
