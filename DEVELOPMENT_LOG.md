# Development Log

## Mountain Engine activated (2026-12-05)
- Engine copied to `src/engines/mountain/`, tests to `tests/engines/mountain/`.
- `src/world/MountainLayer.ts` activates it: engine zones set mountain terrain and walkability; engine renders ground and vegetation.
- Removed the unused `src/world/MountainSystem.ts` and the duplicate upload folder.
- Verified: typecheck, tests, build, one headless desktop screenshot. Not verified on Android or the live site.
- Lower mountain zones use the game's own soil and trees; the engine draws only rock and snow.
- Climbing happens directly on the engine mountain: steep tiles and the soil rim are climbed slowly with a four-direction pose, with a random chance to slip and fall. Owner preference: keep the engine's mountain look, no added borders or rocks.
- Ground transitions (`src/world/EdgeBlend.ts`): grass creeps over dirt, dirt over sand, soil over mountain rock, as ragged texture spills.
- Pending: season support on mountains, mining/wildlife/cave gameplay.

- 2026-12-05: Audit - the GitHub repository was empty (no commits). Chose TypeScript + Vite + Canvas 2D.
- 2026-12-05: README added
- 2026-12-05: Architecture documented
- 2026-12-05: File manifest planned
- 2026-12-05: Progress tracking added
- 2026-12-05: Development log started
- 2026-12-05: Session handover added
- 2026-12-05: gitignore added
- 2026-12-05: package.json and lockfile added; dependencies installed
- 2026-12-05: Strict TypeScript config added
- 2026-12-05: Game configuration added
- 2026-12-05: Terrain types added
- 2026-12-05: Tile map with bounds handling added
- 2026-12-05: Seeded world generator added; tests pass
- 2026-12-05: Collision system added
- 2026-12-05: Collision-aware movement added; tests pass
- 2026-12-05: Keyboard and wheel input added
- 2026-12-05: Player entity with procedural sprite and walk animation added
- 2026-12-05: Camera follow, bounds and smooth zoom added
- 2026-12-05: Stylesheet added
- 2026-12-05: Game loop and tile renderer added; build and browser test pass
- 2026-12-05: Entry point added
- 2026-12-05: CSS type declaration added
- 2026-12-05: index.html added; game is playable
- 2026-12-05: Vite config with relative base added
- 2026-12-05: README updated
- 2026-12-05: Progress updated
- 2026-12-05: Session handover updated
- 2026-12-05: Added GitHub Pages deploy workflow to fix 404 for main.ts when source was served directly (deployment not yet confirmed)
- 2026-12-05: Integrated the local pixel-trees engine into Game.ts: seeded mixed-biome forests are placed only on forest terrain, tree sprites are cached and depth-sorted with the player, and ambient leaf pixels add subtle motion.
- 2026-12-05: Updated the root test script so `npm test` runs the main Vitest suite and the `pixel-trees` package tests.
- 2026-12-05: GitHub Actions exposed a test-runner collision: root Vitest auto-discovered pixel-trees/test/engine.test.js (Node's built-in node:test suite) and failed with 'No test suite found'. Restricted root Vitest to tests/ and runs pixel-trees tests separately.
- 2026-12-05: Added five deterministic macro-biomes, deterministic wind sway, E-key tree harvesting and size-based wood rewards on tree-ecosystem-upgrade.
- 2026-12-05: Merged the tree ecosystem upgrade into main after pull-request validation.
- 2026-12-05: Started Android-first usability pass on branch `android-touch-controls`.
- 2026-12-05: Added mobile viewport metadata, full-screen responsive canvas and safe-area-aware layout.
- 2026-12-05: Added virtual joystick, hold-to-run, E/HARVEST action and touch zoom controls.
- 2026-12-05: Retained keyboard and mouse controls for desktop.
- 2026-12-05: Added Android play instructions. PR #3 opened; CI and real-device testing pending.
- 2026-12-05: PR #3 merged to main as c1867b4. Tests, typecheck and production build passed; Pages deploy failed because deploy-pages could not resolve the uploaded artifact.
- 2026-12-05: Retried deployment; GitHub then reported multiple artifacts named github-pages in the same workflow run.
- 2026-12-05: Fixed Pages artifact ambiguity by naming artifacts with github.run_id and github.run_attempt and passing the exact same name to deploy-pages. Commit: 3ca644d. Fresh deployment validation pending verification.
- 2026-12-05: Merged PR #5 to main as 9f57cce. Organized the opening soundtrack under music/tracks and added startup playback with an autoplay fallback.
- 2026-12-05: Added Path Beyond the Canopy to music/tracks and changed startup music to choose a random track on each page load, then play a random next track at each track end without immediate repeats. Browser autoplay and live-site playback still require verification.

- 2026-12-05: Added a title screen and main-menu flow. Opening the site now shows the menu instead of starting gameplay; New World creates a fresh random world seed and starts exploration.
- 2026-12-05: Added Settings and Credits panels, Escape-to-pause, Resume and Main Menu return. Continue and Save remain clearly disabled/unavailable until a real SaveSystem exists.
- 2026-12-05: Commits after b20abff added seasons, underwater exploration, infinite world, wildlife, crafting, structures, browser save/Continue and the in-game menu (through 97ad47a).
- 2026-12-05: Verification: typecheck, 117/117 Vitest tests, 15/15 pixel-trees tests and production build passed at `97ad47a`; its `Validate and Deploy` run succeeded. No gameplay or real-device playtest in this check.
- 2026-12-05: Synced progress, manifest and handover docs with the source code.
- 2026-12-05: Added RoadManager (sparse road tiles, 4-bit connection mask, serialise/load) with tests; typecheck, tests and build passed.
- 2026-12-05: Wired roads into the game (renderer, drag placement/erase, optional `roads` save field). Road tool: typecheck, 124/124 Vitest tests, build, and a headless desktop Chromium check (drag build, erase, reload + Continue) passed. Not tested on a real phone.
- 2026-12-05: Replaced the road tool toggle with a Build Mode editor and reduced the HUD to coordinates. Build mode: typecheck, 123/123 Vitest tests, 15/15 pixel-trees tests, build, and a headless phone-size Chromium check (road drag, place cabin/campfire, erase, move camera, exit) passed. Tree erase and a real phone were not tested.
- 2026-12-05: Moved structure and road art into a new building engine with terrain blending. Building engine: typecheck, 125/125 Vitest tests, build, and a headless desktop-size Chromium screenshot (cabins, campfire, road, doorstep path) passed. Not tested on a real phone.
- 2026-12-05: Added enterable cabin interiors with shared chest storage. Cabin interiors: typecheck, 128/128 Vitest tests, build, and a headless phone-size Chromium check (enter, walk, open workbench, exit) passed. Bed, chest, table and a real phone were not exercised in the browser.


## NPC village-life foundation (2026-12-05)
- Added `src/npc/`: varied citizen identities and pixel-art appearance, gender, age, traits, jobs, needs, households, spouse/parent/child links, houses, settlements and market state.
- Wired NPC simulation and depth-sorted rendering into `Game.ts`; hostile wildlife can trigger guard/brave citizen defence or civilian fleeing.
- Added daily job/resource output, marriage pairing, baby generation, profession-themed house styles, house growth, and a market that opens once a settlement reaches six houses. Traders automatically barter surplus food/wood/stone and track trade count/coins.
- Added optional NPC save data without changing save version 1, preserving older save compatibility.
- Added `tests/npc/NpcManager.test.ts` for variation, family/birth, persistence and market threshold.
- Important scope boundary: this is the first NPC prototype, not the complete civilization request. Advanced pathfinding, fully simulated resource collection, child-to-adult progression, multiple villages, player-facing market transactions/trading UI and extensive survival/combat balancing remain pending.
- Validation/browser status: GitHub Actions must be checked for the latest commit; no NPC browser screenshot or real-device playtest has been performed.

- 2026-12-05: NPC milestone validation passed at `888d870`: root Vitest suite (including NPC tests), pixel-trees tests, strict TypeScript typecheck and production build all passed; GitHub Pages deploy succeeded in Actions run `47525316863`. Visual gameplay and real-device behaviour remain unverified.
- 2026-12-05: Replaced rotated cabin sprites with painted directional views; village houses get ground blending and season dressing; redrew village resource nodes; new houses face the centre. Directional cabins: typecheck, 140/140 Vitest tests, 15/15 pixel-trees tests, build, and headless desktop Chromium screenshots (four facings, village) passed with no page errors. Not tested on a real phone.
- 2026-12-05: Added village routines, pathfinding, conversation/trade, village report and house visits. Village life: typecheck, 146/146 Vitest tests, build, and a headless phone-size Chromium check (talk, trade panel, village report, visit a house with residents; no page errors) passed. A full day/night cycle was not watched in the browser; not tested on a real phone.
- 2026-12-06: Wildlife engine (`src/engines/wildlife/`). 39 species in 8 science groups (mammal, bird, reptile, amphibian, fish, insect, arachnid, crustacean): the 20 existing animals plus 19 new (lion, zebra, squirrel, hedgehog, bat, owl, eagle, duck, crocodile, turtle, lizard, frog, salamander, salmon, pufferfish, bee, grasshopper, spider, crab). Food chain per species, hunger, sleep by activity hours, breeding (live birth or eggs), young that grow up, starvation and old-age death, scavenging, unique abilities (pack hunting, zig-zag, spines, shell, puffing, camouflage, ambush, defending young, swarm sting, food caches, dazzle stripes, toxin). Kills leave remains with species-related drops (E collects one item at a time); new cooking recipes use Raw Meat, Raw Fish and Honey. Hold Run + E to hunt a calm animal. Checks: typecheck, 155/155 Vitest tests, 15/15 pixel-trees tests, build, headless Chromium load (no page errors), a sprite sheet of every species viewed, and two simulated 12-minute ecosystem runs (population stayed 97-112, births and deaths both occurred, ~0.6 ms per frame). Not tested on a real phone; the live GitHub Actions run was not checked from this session.
- Known limits: births, deaths and remains are not saved; animals far from the player are forgotten and respawn from the seed; the 20 original species still use their old sprites and player-reaction AI; no in-game animal encyclopedia UI yet.

## Ground texture and HUD upgrade (2026-12-06)
- Ground tiles (`src/world/TerrainTileRenderer.ts`) are now painted from world pixel coordinates instead of tile-local ones, so neighbouring tiles continue each other's texture and identical-looking tiles are no longer stamped across meadows. Turf/soil edge shading reads a one-pixel apron from neighbouring tiles, so outlines no longer break at tile borders.
- Neighbouring forest biomes dither into each other over 3 px at tile borders (`biomeAt` is passed from `LandChunkCache`), replacing the straight palette seam. Sand touching water only at a diagonal now rounds off at that corner. Slow world-wide patchiness varies large meadows.
- Palettes moved to `src/world/GroundPalette.ts`. Soil-corner results are cached per map; steady-state bake is about 0.02 ms per tile in Node.
- Added `src/ui/Hud.ts` (day clock, HP and oxygen bars, wood/coins/minerals) and `src/styles/ui-polish.css`. The menu button is hidden while an overlay pauses the game; Continue reads "NO SAVE YET" instead of "COMING SOON" when there is no save. The HUD reads Game's private vitals through one narrow typed view; a proper public getter on `Game` is a cleaner follow-up.
- Added `tests/world/GroundSeams.test.ts`. Verified before the wildlife merge: typecheck, 159/159 Vitest tests and production build. Not seen in a browser or on a real phone; GitHub Actions for these commits not yet checked.
