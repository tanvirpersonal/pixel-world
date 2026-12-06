# Project Progress

## Ground textures and HUD (2026-12-06)
Ground tiles are painted from world pixel coordinates, so neighbouring tiles continue each other's texture (no tile-grid seams, no stamped repeats); turf/soil outlines cross tile borders; forest biomes dither into each other instead of meeting in a straight line; sand rounds off where water touches only at a corner. New HUD (`src/ui/Hud.ts`, `src/styles/ui-polish.css`): day clock, HP and oxygen bars, wood/coins/minerals. The menu button no longer floats over pause/craft/map overlays, and Continue reads "NO SAVE YET" when there is no save. Checks: typecheck, 159/159 Vitest tests, production build. Not seen in a browser or on a real phone; GitHub Actions for these commits not yet checked. Remaining: browser/Android visual check, a public vitals getter on `Game` (the HUD currently reads private fields), integer-friendly zoom and a device-pixel-ratio-aware canvas to stop uneven pixels at fractional zoom.

## Wildlife engine (2026-12-06)
39 species in 8 science groups with food chain, hunger, sleep, breeding/eggs, growth, death and species drops. Details: `src/engines/wildlife/README.md` and `DEVELOPMENT_LOG.md`. Checks: typecheck, 155/155 Vitest tests, build, headless browser load without errors. Not tested on a real phone. Remaining: save wildlife state, animal encyclopedia panel, taming/farming of livestock, drops used in more recipes, redraw the 20 original sprites in the new outlined style.

## Village life (2026-12-05)
Day/night routines (sleep indoors, evening gathering, guard patrol), tile pathfinding around houses, roads laid to new houses, talking and barter with coins, village report panel, visiting village houses. Village life: typecheck, 146/146 Vitest tests, build, and a headless phone-size Chromium check (talk, trade panel, village report, visit a house with residents; no page errors) passed. A full day/night cycle was not watched in the browser; not tested on a real phone.
Remaining: multiple villages, player-driven construction orders, raids/territory, adult job choice for children.

## Directional cabins (2026-12-05)
Real front, back, west and east cabin views (no sprite rotation), TURN button in build mode, village homes share the building engine. Directional cabins: typecheck, 140/140 Vitest tests, 15/15 pixel-trees tests, build, and headless desktop Chromium screenshots (four facings, village) passed with no page errors. Not tested on a real phone.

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
- NPC life-simulation foundation: six distinct starter citizens, gender and appearance variation, jobs, paired households, family links, job-specific work targets, persistent harvestable food/wood/stone nodes, visible resource patches, obstacle-aware movement, hunger/energy/health needs, marriage, births, children, profession-themed houses, guard combat and civilian fleeing, and automated village barter once a market opens. NPC state is saved with backward-compatible optional save data.
- Deterministic starter-village layout generation: a village is planned before forest trees; exactly 1% of seed rolls place its center at the player spawn, otherwise it is offset 13–20 tiles away and shifted to nearby suitable ground. Four job-specialized houses are placed with six-tile center spacing, their door sides face the central street, and continuous road branches connect every entrance. House footprints and road tiles are reserved before forest creation so trees are excluded from those spaces. Generated roads and house door orientation are saved; older NPC saves remain readable.
- Title and in-game menus, local map, touch controls.
- World-space ground textures and a vitals/clock/resource HUD (see the 2026-12-06 section above).

## Remaining
- Road bridges, road costs, building-to-road links.
- Full pathfinding/navigation, child growth into adulthood, robust family/marriage lifecycle, multiple settlements and inter-village trade, market inventory/prices and player trading.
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

## NPC village-life update
NPCs now select job-specific resource targets, travel toward harvest nodes, collect physical food/wood/stone into village stock, and deplete local node stock. Resource nodes are visible in the world and food nodes regenerate once per in-game day. Citizens use a local obstacle-avoidance detour when their direct step is blocked. A test verifies that a woodcutter harvests a nearby node and increases settlement stock. NPC resource stock remains part of the optional saved NPC state.

Verified at commit `4dbe397`: `npm test`, `npm run typecheck`, and `npm run build` passed; GitHub Pages deployment also succeeded (Actions run `47526137212`). No live browser or Android visual test has been performed for the new NPC behaviours.

## Exact next task
Implement proper tile pathfinding and child-to-adult life stages, then add multiple settlements with actual inter-village trade and a player-facing market interface.


## Starter village generation update (2026-12-05)
Added `src/engines/village/VillageGenerator.ts` and integrated it into NPC initialization. The layout is deterministic by world seed. The spawn-point roll is 1%; on the other 99%, the village is offset from the player and searched onto nearby dry, walkable ground. Four profession-themed house sites are placed first with six-tile center spacing. A continuous central road and short branches are then generated to each road-facing entrance; some doors face north and others south. The generated road tiles are loaded into the normal RoadManager, and building/road clearance tiles are reserved before forest creation so trees do not spawn over the village.

Tests cover the 1% spawn rule, house spacing, door-to-road adjacency, non-overlap, and deterministic output. GitHub Actions run [47527297419](https://github.com/tanvirpersonal/pixel-world/actions/runs/47527297419) passed `npm test`, `npm run typecheck`, and `npm run build`. No browser screenshot, gameplay, or real-device visual test has been performed for this village update.


## NPC house art integration (2026-12-05)
NPC village houses now reuse the same `paintCabin` sprite painter as player Build Mode cabins instead of the separate small flat-color house illustration. Profession-specific cabin variants and small sign accents distinguish farmer, woodcutter, hunter, builder, guard and trader homes while keeping the same pixel-art architecture. This intentionally reuses the existing four Build Mode cabin roof variants; it does not add unrelated house models. Visual browser verification is pending.


## NPC Player-controller integration (2026-12-05)
Each living NPC now has a runtime `Player` controller. The AI selects a destination and direction, while the shared `Player.update()` handles movement speed/animation state, collision and wall sliding, mountain climbing, water entry, surface swimming, deep-water diving, oxygen drain and automatic surfacing. NPC rendering now calls the same `Player.draw()` implementation, so land, surface-swim and underwater poses match the player instead of the previous simplified NPC sprite. Runtime controllers are rebuilt from saved citizen positions and are not added to save data. NPCs dive when crossing deep water and have the same oxygen/surfacing behaviour; this is not a separate drowning-death mechanic because the player controller itself auto-surfaces when oxygen runs out. Validation and visual testing are pending.


## House orientation and shared NPC character palette (2026-12-05)
- Village starter layout now places four houses around a central crossroad: north, east, south and west. Every house entrance faces the nearest road branch; the branch stops outside the footprint, so road tiles do not cut through buildings.
- NPC cabin sprites reuse the Build Mode cabin painter and rotate to match their generated door side.
- Build Mode cabin placement now supports four orientations with **R** (south → west → north → east). The selected quarter-turn is saved with the structure and the cabin doorstep path rotates with the house. This rotation control is only active while Build Mode is open and the Cabin tool is selected.
- NPCs retain the same Player controller, skeleton, movement and swim/diving animation. Their Player palette is customized per citizen from the saved skin, hair, shirt and trouser colors, rather than rendering a separate NPC body.
- Added tests for all four door directions, road-to-entrance adjacency, house spacing, footprint clearance and deterministic generation.
- Validation is pending after these commits. No browser screenshot or real-device playtest has yet been performed.


### CI correction
- The first validation run failed only in the new village road-clearance test: the test treated the rendered house anchor Y as the footprint tile Y, but the generator intentionally stores the house sprite's bottom anchor one tile below the footprint origin.
- Corrected the test to subtract that one-tile anchor offset before checking road/footprint overlap. Production code was not changed for this test-only coordinate mismatch.
- Re-run validation after commit `2e3fa55`; build/deploy remains unverified until Actions completes.

### TypeScript unused-variable correction
- GitHub Actions reported TS6199 at `src/engines/village/VillageGenerator.ts`: the road-branch loop declared `hx` and `hy` but never used them.
- Removed only that unused declaration; the corridor endpoints and generated road layout are unchanged. Fix committed as `ae5c7d4`.
- Validation for this commit is pending; do not treat the fix as build-verified until the corresponding Actions run completes.
