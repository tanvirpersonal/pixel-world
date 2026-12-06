# NEXT SESSION HANDOVER

## Ground textures and HUD (2026-12-06)
Done: ground tiles are painted from world pixel coordinates (`src/world/TerrainTileRenderer.ts`, palettes in `src/world/GroundPalette.ts`), so tiles are seamless; turf/soil outlines read a one-pixel apron from neighbours; forest biomes dither into each other (`LandChunkCache` passes `biomeAt`); sand rounds off at diagonal water corners. New HUD in `src/ui/Hud.ts` with `src/styles/ui-polish.css` (day clock, HP/oxygen bars, wood/coins/minerals). Menu button hides while an overlay pauses the game; Continue says "NO SAVE YET" without a save. Tests: `tests/world/GroundSeams.test.ts`. Typecheck, 159/159 Vitest tests and production build passed on the latest `main`; GitHub Actions for these commits was not checked, and nothing was seen in a browser or on a real phone.
Next: (1) look at the ground and HUD in a real browser and on Android, and fix whatever still looks wrong; (2) add a public vitals getter on `Game` so `Hud.ts` stops reading private fields; (3) fractional zoom and fractional screen scale still make pixels uneven; the fix is an integer-friendly zoom and a device-pixel-ratio-aware canvas, both in `Game.ts`/`CameraController.ts`; (4) owner preference from earlier: the HUD showed coordinates only, so confirm the new HUD is wanted before building more on it. Do not move ground detail back to tile-local coordinates.

## Wildlife engine (2026-12-06)
Done: `src/engines/wildlife/` (see its README). `MobManager` runs it. Do not rebuild species, ecology or drops. Next: save wildlife populations in the save file (optional field, keep old saves loading), an animal encyclopedia panel grouped by science group, livestock taming and farming, and more recipes from drops. Verify births and deaths in a real browser session over several in-game days.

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
`src/world/TerrainEdits.ts` (new).

## Next Development Action
Saved terrain overrides painted from build mode (`src/building/BuildEditor.ts`); invalidate land chunk cache. Owner preference: HUD shows coordinates only.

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
