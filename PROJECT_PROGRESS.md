# Project Progress

Synced with the source code on 2026-12-05.

## Current phase
Exploration/survival prototype plus the first integrated NPC village-life milestone. The full multi-village economy and civilization simulation is still in progress.

## Implemented
- Infinite seeded chunk world, four seasons, day-night cycle.
- Swimming, diving, oxygen, underwater biomes and resources.
- Mountains: climbing with grip/stamina, mineral mining, summit discovery.
- Land, air and marine wildlife with AI.
- Inventory, crafting, equipment, campfires and cabins.
- Browser-local save (version 1): manual save, autosave on pause, crafting and cabin rest; Continue on the title screen.
- Build mode editor (button or B): hidden player, free camera, road/cabin/campfire placement, erase; free of cost. Coordinate-only HUD.
- NPC life-simulation foundation: six distinct starter citizens, gender and appearance variation, jobs, paired households, family links, daily food/wood/stone production, hunger/energy/health needs, marriage, births, children, house growth, a profession-themed houses, guard combat and civilian fleeing, and automated village barter once a market opens. NPC state is saved with backward-compatible optional save data.
- Title and in-game menus, local map, touch controls.

## Remaining
- Road bridges, road costs, building-to-road links.
- Advanced NPC intelligence and pathfinding; child growth into adulthood; robust family/marriage lifecycle; multiple settlements and inter-village trade; market inventory/prices and player trading.
- Deeper economy, territory, military/invasion, vehicles.
- Cave exploration gameplay (entrances are generated only).
- Tree collision and regrowth (no code found for either).
- Service worker / offline support (a web manifest exists).
- Real Android and desktop playtest.

## Last verification (2026-12-05)
typecheck, 117/117 Vitest tests, 15/15 pixel-trees tests and production build passed at `97ad47a`; its `Validate and Deploy` run succeeded. No gameplay or real-device playtest in this check.

## Road verification
Road tool: typecheck, 124/124 Vitest tests, build, and a headless desktop Chromium check (drag build, erase, reload + Continue) passed. Not tested on a real phone.

## Build mode verification
Build mode: typecheck, 123/123 Vitest tests, 15/15 pixel-trees tests, build, and a headless phone-size Chromium check (road drag, place cabin/campfire, erase, move camera, exit) passed. Tree erase and a real phone were not tested.

## Building engine
`src/engines/building/` draws cabins, campfires and roads with ground blending. Building engine: typecheck, 125/125 Vitest tests, build, and a headless desktop-size Chromium screenshot (cabins, campfire, road, doorstep path) passed. Not tested on a real phone.

## Cabin interiors
Enter a cabin with E at its door. Bed, chest storage, workbench, table, fireplace, atlas shelf, exit. Cabin interiors: typecheck, 128/128 Vitest tests, build, and a headless phone-size Chromium check (enter, walk, open workbench, exit) passed. Bed, chest, table and a real phone were not exercised in the browser.

## NPC milestone verification
The NPC system is now wired into the world update/render loop and optional save state. New automated tests cover citizen variation, family/birth simulation, household persistence and market threshold. Verified at commit `888d870`: `npm test`, `npm run typecheck`, and `npm run build` all passed; GitHub Pages deployment succeeded (Actions run `47525316863`). No live browser or Android visual test has been performed for NPCs.

## Exact next task
Run and fix the NPC typecheck/test/build workflow, then improve pathfinding, real resource gathering, market trading, and child/adult lifecycle.
