# NEXT SESSION HANDOVER

## Status check (2026-12-07)
Verified at `3e80243`: typecheck, 189/189 Vitest tests (36 files), 15/15 pixel-trees tests, production build (with PWA service worker) and `npm ci` on a fresh clone all pass. Not watched in a real browser session or on a phone.
Already done, do not rebuild: terrain painting (`src/world/TerrainEdits.ts`, used by `BuildEditor.ts`, saved in `SaveSystem.ts`), PWA/offline support (`vite-plugin-pwa` in `vite.config.ts`, generated `sw.js`), village network, raids, careers.
Done: `src/territory/TerritoryManager.ts` (claims with owners, claim neutral land, conquest transfer, border query, serialize; 8 tests). Wired into `Game.ts` (synced each frame from villages and cabins, saved as optional `territory`, minimap borders coloured by owner); typecheck, 197/197 tests, build and a headless Chromium load plus save check passed (no page errors). Caravans, raid warning and raiders on the minimap already exist, do not rebuild. Borders are drawn in the world view (`BorderRenderer.ts`, 201/201 tests, headless Chromium screenshot showed the dotted village border, no page errors; not checked on a real phone). Next: the military module (`src/military/`): recruit soldiers, barracks, move troops, attack a village, and on success call `TerritoryManager.transfer`. Also still missing: a way for the player to claim neutral land other than building a cabin.
Lockfile note: keep `package-lock.json` in sync after adding dependencies (`npm install`, then commit it), or `npm ci` fails.

## Village network, raids, careers (2026-12-06)
Done: `VillageNetwork` (home village plus a neighbour about 70 tiles away; each village has its own people, houses, economy and raids; extra villages are saved under `extraVillages`), raids (`Raids.ts`, from day 4, guards and brave villagers fight, loot on loss, coins on win), careers at age 16 (`Careers.ts`). Typecheck, 174 Vitest tests, build and a headless load with no page errors passed. Not watched over several game days, not tested on a real phone. Next: trade caravans between villages, a raid warning on the HUD, raiders visible on the minimap, territory ownership.

## Village engine update (2026-12-06)
Done: village engine in `src/engines/village/`, villager popups and bubbles, trade, visiting houses with profession-specific interiors (`src/engines/interior/Trades.ts`), visible work tools and particles per job (`NpcRenderer.ts`). Typecheck, tests and build pass. Not watched in a real browser session or on a phone. Next: multiple villages, raids and defense, children choosing jobs.

## Wildlife engine (2026-12-06)
Done: `src/engines/wildlife/` (see its README). `MobManager` runs it. Do not rebuild species, ecology or drops. Wildlife births, deaths, remains and eggs are saved (`persist.ts`, own localStorage key, commit 37a734a, 156/156 tests); do not rebuild. Next: an animal encyclopedia panel grouped by science group, livestock taming and farming, and more recipes from drops. Verify births and deaths in a real browser session over several in-game days.

## Village life (2026-12-05)
Day/night routines (sleep indoors, evening gathering, guard patrol), tile pathfinding around houses, roads laid to new houses, talking and barter with coins, village report panel, visiting village houses. Village life: typecheck, 146/146 Vitest tests, build, and a headless phone-size Chromium check (talk, trade panel, village report, visit a house with residents; no page errors) passed. A full day/night cycle was not watched in the browser; not tested on a real phone.
Remaining: multiple villages, player-driven construction orders, raids/territory, adult job choice for children.

## Latest (2026-12-05)
Directional cabins: typecheck, 140/140 Vitest tests, 15/15 pixel-trees tests, build, and headless desktop Chromium screenshots (four facings, village) passed with no page errors. Not tested on a real phone. Cabin art lives in `src/engines/building/CabinPainter.ts`; never rotate sprites, paint a view per facing. Village houses are not enterable yet.

## Current Phase
Exploration/survival prototype complete enough to start city-building systems.

## Last Completed Task
Cabin interiors: typecheck, 128/128 Vitest tests, build, and a headless phone-size Chromium check (enter, walk, open workbench, exit) passed. Bed, chest, table and a real phone were not exercised in the browser. Code: `src/engines/interior/`.

Earlier: Building engine: typecheck, 125/125 Vitest tests, build, and a headless desktop-size Chromium screenshot (cabins, campfire, road, doorstep path) passed. Not tested on a real phone. New building types belong in `src/engines/building/`.

Earlier: Build mode: typecheck, 123/123 Vitest tests, 15/15 pixel-trees tests, build, and a headless phone-size Chromium check (road drag, place cabin/campfire, erase, move camera, exit) passed. Tree erase and a real phone were not tested.

## Last Verified Code Commit
`97ad47a` - typecheck, 117/117 Vitest tests, 15/15 pixel-trees tests and production build passed at `97ad47a`; its `Validate and Deploy` run succeeded. No gameplay or real-device playtest in this check.

## Implemented (do not rebuild)
- Infinite seeded chunk world, four seasons, day-night cycle.
- Swimming, diving, oxygen, underwater biomes and resources.
- Mountains: climbing with grip/stamina, mineral mining, summit discovery.
- Land, air and marine wildlife with AI.
- Inventory, crafting, equipment, campfires and cabins.
- Browser-local save (version 1): manual save, autosave on pause, crafting and cabin rest; Continue on the title screen.
- Build mode editor (button or B): hidden player, free camera, road/cabin/campfire placement, erase; free of cost. Coordinate-only HUD.
- Title and in-game menus, local map, touch controls.

## Next File To Implement
`src/military/Soldier.ts` (new). See the Status check above.

## Next Development Action
Territory ownership. Owner preference: HUD shows coordinates only.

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


## NPC system handover
- New module: `src/engines/village/`. Read `PROJECT_PROGRESS.md` and the NPC section in `DEVELOPMENT_LOG.md` first.
- Current implemented slice: six seed-generated citizens, two initial married households plus two unpaired adults, distinct pixel-art clothing/hair/accessories, six job roles, needs, daily resource stock changes, family links, marriage, births, profession-themed homes, market stall at six houses with automated resource barter, guard/brave combat and civilian flee response.
- NPC state is saved under optional `npcs` in save version 1; older saves should still load.
- Tests: `tests/engines/village/NpcManager.test.ts`.
- Not complete: proper pathfinding, real per-task harvesting/animations, adult lifecycle from child, multiple villages, market inventory/player-facing transactions, combat balance and NPC HUD/social interactions.
- Validation currently passed at commit `888d870`: tests, typecheck, build and Pages deploy succeeded (Actions run `47525316863`). Continue with advanced NPC pathfinding and gameplay depth. Do not claim browser/Android visual validation until actually performed.

## Update 2026-12-06
Village code now lives in `src/engines/village/`. Villager popups/bubbles done (`Chatter.ts`). Next: profession-specific work visuals and profession-specific interiors for village houses (visitor rooms currently reuse the player cabin interior).
