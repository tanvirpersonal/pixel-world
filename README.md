# Pixel World

**Pixel World** is a browser-based, top-down pixel-art exploration and survival game built with TypeScript, Vite and the HTML Canvas 2D API. Explore a seed-generated world that continues in every direction, travel through forests and alpine mountain ranges, swim and dive into the ocean, gather resources, meet wildlife, craft equipment, build small shelters and discover new places.

> **Project status:** Active playable prototype. The current game includes infinite procedural terrain, exploration, harvesting/mining, mountain climbing, swimming and diving, wildlife interactions, crafting, campfire/cabin building, a day-night cycle and browser-based save/continue. The larger city-building, settlement, economy, faction and conquest systems remain future development goals.

- **Play:** https://tanvirpersonal.github.io/pixel-world/
- **Repository:** https://github.com/tanvirpersonal/pixel-world
- **Primary branch:** `main`
- **Development roadmap:** [DETAILED_DEVELOPMENT_PLAN.md on branch `2`](https://github.com/tanvirpersonal/pixel-world/blob/2/DETAILED_DEVELOPMENT_PLAN.md)

---

## At a glance

| Area | Current implementation |
| --- | --- |
| World | Seeded, infinite, chunk-generated world with positive and negative coordinates |
| Terrain | Grass, forest, sand, water, deep water, foothills, mountain rock and alpine peaks |
| Forests | Eight forest/tree biome styles, seasonal sprites and animated wind |
| Mountains | Procedural ranges, six elevation zones, slopes, cliffs, snow, streams and passes |
| Ocean | Shore, lagoon, open sea and abyssal sea; five underwater biomes |
| Player | Walking, running, jumping, climbing, swimming, diving, health and oxygen |
| Gathering | Wood harvesting, mineral mining and underwater resource collection |
| Wildlife | Land, air and marine creatures with AI and player interactions |
| Progression | Inventory, recipes, equipment, campfires, cabins and rest |
| Exploration | Local world map, summit discovery and underwater discovery |
| World time | Dawn, day, dusk and night; four selectable seasons |
| HUD | Day clock, season, HP and oxygen bars, wood, coins and minerals |
| Persistence | Versioned browser-local save, manual save, pause autosave and Continue |
| Platforms | Desktop keyboard/mouse and touch-oriented mobile controls |

## Explore the world

### Procedural terrain and infinite chunks

World terrain is generated deterministically from a world seed. The world streams in 16 × 16 tile chunks as the player explores, including chunks at negative coordinates. Chunk caches are bounded so exploring farther does not require keeping every visited chunk in memory. The same seed recreates the same base terrain; player changes are stored separately in the save.

The main terrain types are:

- **Grassland and forest** — walkable land and natural resource areas.
- **Sand and shore** — transitions between land and water.
- **Water and deep water** — surface swimming and underwater exploration.
- **Foothills, mountain rock and alpine peaks** — increasingly steep and hazardous highlands.

Terrain edges use irregular, noise-driven transitions rather than perfectly straight tile borders. Visible terrain and tree rendering use camera-aware chunk preparation and caching.

Ground textures (grass, forest floor, exposed soil, sand) are painted from world pixel coordinates, so neighbouring tiles continue each other's detail with no visible tile grid, soil outlines carry across tile borders, neighbouring forest biomes blend into each other, and sand rounds off where water touches only at a corner.

### Forests and trees

The forest system selects from eight tree/forest styles:

- Temperate
- Conifer
- Birchwood
- Autumnwood
- Orchard
- Blossom
- Riverside
- Tropical

Trees are placed deterministically and only on matching forest terrain. Visible trees are cached, culled to the camera view and depth-sorted with the player and other world objects. Wind, leaf particles, tree brushing and felling animations add movement to the forest.

Four seasons are available: **Spring, Summer, Autumn and Winter**. Tree animation can be cycled through Species, Breeze, Gusts, Storm, Ripple, Classic and Still modes.

### Mountains and climbing

The procedural Mountain Engine creates connected ranges, peaks, ridges, valleys, passes and varied slopes. Its six elevation zones are:

1. Lowland
2. Foothills
3. Forest Mountain
4. Rocky Highlands
5. Snow Mountain
6. Summit

Mountain types include alpine, jagged, massif and rounded forms. The renderer adds terrain shading, rock and snow surfaces, mountain vegetation, streams and waterfalls. Snow coverage changes with the selected season.

The player can climb steep slopes and cliff faces directly. Climbing uses grip/stamina, directional movement and fall risk. Cold and extreme-altitude areas increase grip drain; a crafted wool cloak reduces that drain. Reaching a summit triggers a discovery banner.

The engine also generates cave entrances, resource deposits and wildlife habitat data. Mineral deposits that are reachable in the active game can be mined; cave exploration gameplay is not yet a complete system.

### Water and underwater exploration

The water engine models shore distance, water depth, surface regions and underwater terrain. Surface regions include:

- Shore
- Lagoon
- Open Sea
- Abyssal Sea

Underwater biomes include:

- Sandy Seabed
- Coral Reef
- Kelp Forest
- Sunken Ruins
- Deep Trench

The player can swim on the surface, dive, move underwater and return to the surface. Oxygen drains while submerged, faster while swimming quickly, and the player automatically surfaces when oxygen runs out. Oxygen can recover at the surface and near underwater oxygen sources. A crafted Coral Snorkel reduces underwater oxygen drain.

Marine resources include pearls, coral shards, sea salt, kelp and sunken relics. Underwater discoveries are announced when new areas such as Sunken Ruins and Deep Trench are found.

## Wildlife and interactions

The wildlife system includes land, air and aquatic creature families, with multiple visual variants. Current species families include foxes, rabbits, otters, deer, boars, mountain goats, marmots, wolves, bears, lynxes, birds, butterflies, fish, sharks, sheep, tigers, elephants, giraffes, rhinoceroses and snakes. Marine creatures include clownfish, blue tangs, sea turtles, jellyfish, manta rays and crabs.

Creatures use behaviors such as idle, patrol, graze, curiosity, follow, warning, hunting, chasing, attacking and fleeing. Predators can threaten the player or other wildlife; some creatures are friendly or neutral.

Depending on the creature, the player can **pet**, **soothe** or **strike** nearby wildlife using the interaction key. Interactions can produce drops such as berries, wool and hide. A defeated or aggressive creature may retaliate, so keep an eye on health.

## Survival, gathering and crafting

### Player survival

- Health is represented by HP and can regenerate outside combat.
- A heads-up display at the top of the screen shows the day, time of day and season, an HP bar, an oxygen bar (while underwater or below full), and wood, coin and mineral counts.
- Taking damage can trigger knockback and a temporary invulnerability window.
- Cold and extreme-cold mountain zones create environmental hazards.
- Climbing consumes grip; exhausted grip or a slip can cause a fall.
- Underwater exploration consumes oxygen and requires surfacing before it runs out.
- Campfires provide warmth and light; resting in a cabin advances time to dawn and restores health.

### Gatherable resources

| Source | Resources |
| --- | --- |
| Forests | Wood |
| Mountains | Stone, coal, iron, gold and snow water/ice |
| Ocean floor | Pearl, coral shard, sea salt, kelp and sunken relic |
| Wildlife | Drops such as berries, wool and hide |

Resource availability depends on location, terrain, depth, slope and interaction range. Some mountain deposits are too steep or submerged to extract from the current position.

### Crafting recipes

The Craft menu currently contains:

| Recipe | Purpose |
| --- | --- |
| Trail Ration | Restore 35 HP |
| Seaweed Tonic | Restore 40 HP and 35% oxygen |
| Campfire | Build a nearby warmth source with night lighting and improved healing |
| Cabin | Build a shelter; rest beside it until dawn and heal |
| Iron Explorer Kit | Increase strike damage and resource yield |
| Coral Snorkel | Reduce underwater oxygen drain |
| Alpine Wool Cloak | Reduce cold-related climbing grip drain |
| Golden Compass | Reveal summit and ruin markers on the map |

Crafting consumes the required inventory resources. Campfires and cabins are placed near the player, with placement restricted while swimming or climbing.

## Day, night and discovery

An in-game day lasts four real-time minutes. The lighting transitions through dawn, morning/afternoon, sunset and night. Night adds a darker ambient overlay, fireflies and warm light halos around built structures.

The local World Map is centered on the player and shows nearby terrain, the player's position, discovered or compass-revealed summits, and built campfires/cabins. The Golden Compass reveals additional summit and ruin information. The map is a nearby-area view, not a full-world atlas.

## Controls

### Desktop

| Action | Control |
| --- | --- |
| Move | W A S D or Arrow keys |
| Run / fast swim | Hold Shift |
| Jump | Space |
| Dive / surface | F |
| Interact, harvest, mine or use nearby creature action | E |
| Open / close Craft | C |
| Open / close World Map | M |
| Change tree animation | T |
| Change season | Q |
| Zoom | Mouse wheel |
| Pause / resume | Escape |

### Touch devices

Touch controls appear automatically on touch/coarse-pointer devices:

- **Left virtual joystick** — movement
- **RUN** — hold to run
- **JUMP** — jump on land
- **DIVE** — dive or surface while in water
- **HARVEST / E** — context-sensitive nearby interaction
- **+ / −** — zoom

On supported mobile browsers, the game requests fullscreen landscape mode when a new world starts. Browser and device restrictions may prevent fullscreen or orientation locking. Landscape is recommended for the current touch layout.

## Menus, audio and saving

The title screen offers **New World**, **Continue**, **Settings** and **Credits**. New World creates a new random seed. Continue is enabled when a valid local save is available; without one it reads "NO SAVE YET".

Background music currently includes:

- Opening Theme
- Path Beyond the Canopy

The playlist selects a random opening track and chooses another track when playback ends, avoiding immediate repeats. Music starts automatically where the browser permits it. If autoplay is blocked, tap the music control to start playback. The default volume is 35%.

World progress is stored in the browser's local storage using a versioned save format. The save includes the world seed, player position and status, time, season, tree animation setting, inventory, gear, structures, discoveries and felled-tree IDs. Progress is saved when using the manual Save action, when pausing, after crafting and after resting at a cabin.

**Save limitation:** saves are local to the browser/device and are not synced to an account or cloud. Clearing browser site data can remove the save. The current save format is version 1.

## Roads

Tap **BUILD MODE** (or press **B**) to open the editor: the player is hidden, and the tools are Move, Road, Cabin, Fire and Erase (structures, roads, trees). The HUD shows only tile coordinates. Roads can be laid on clear grass, sand and forest floor, and are saved with the world. Roads are currently free.

## Cabin interiors

Stand at a cabin door and press **E** to go inside: sleep in the bed, store items in the chest, craft at the workbench, eat at the table, warm up by the fire, read the atlas shelf, and press E at the door to leave. All cabins share one chest.

## Village life

Villagers work by day, meet in the evening and sleep at home at night. Stand near one and press **E** to talk, trade wood and coins, or buy a meal. Press **E** at a village door to visit. The menu has a **Village** report.

## Technology

- **Language:** TypeScript
- **Build/dev server:** Vite
- **Rendering:** HTML Canvas 2D, pixel-art rendering
- **Simulation:** Custom game loop and world systems
- **Procedural world:** Seeded noise/hash-based terrain and chunk generation
- **Tree package:** Local `pixel-trees/` ES module for tree generation, sprites and animation
- **Testing:** Vitest, plus the `pixel-trees` package's Node test suite
- **Hosting:** GitHub Pages through GitHub Actions

The game does not use a full game engine framework. World simulation, rendering, input, audio and UI are separated into project modules so gameplay systems can be tested and extended independently.

## Project structure

```text
pixel-world/
├── .github/workflows/       # Validate, build and deploy GitHub Pages
├── music/tracks/            # Bundled background music
├── pixel-trees/             # Procedural pixel-art tree package
├── public/                  # Web app assets and manifest
├── src/
│   ├── audio/               # Background music controller
│   ├── camera/              # Camera follow and zoom
│   ├── engines/
│   │   ├── mountain/        # Procedural mountain engine
│   │   └── water/           # Water, ocean and underwater engine
│   ├── game/                # Game loop and configuration
│   ├── mobs/                # Wildlife types, AI, spawning and rendering
│   ├── player/              # Player, movement, climbing and swimming
│   ├── systems/             # Input, crafting, saving and tree animation
│   ├── styles/              # Responsive interface styling (main.css, ui-polish.css)
│   ├── ui/                  # HUD: day clock, vitals and resource counters
│   └── world/               # Terrain, chunks, ground textures, structures, time and world layers
├── tests/                   # Unit and system tests
├── index.html               # Title screen and game UI
├── package.json
└── README.md
```

## Run locally

**Requirements:** Node.js 22 recommended (the GitHub Actions workflow uses Node.js 22) and npm.

```bash
git clone https://github.com/tanvirpersonal/pixel-world.git
cd pixel-world
npm ci
npm run dev
```

Vite prints the local development URL. Open it in a modern desktop or mobile browser.

### Validation commands

```bash
npm test
npm run typecheck
npm run build
```

- `npm test` runs the root Vitest tests and the `pixel-trees` package tests.
- `npm run typecheck` checks TypeScript without emitting files.
- `npm run build` runs the TypeScript check and creates the production build in `dist/`.

## Deployment

The repository is configured to deploy from **main** using GitHub Actions.

1. Open the repository's **Settings → Pages**.
2. Set the source to **GitHub Actions**.
3. Push or merge a change into `main`.
4. The **Validate and Deploy** workflow runs install, tests, typecheck and production build.
5. After validation succeeds, the deploy job publishes `dist/` to GitHub Pages.

A successful build does not replace real browser testing. Check the workflow's validation and deployment jobs, then test the live game on desktop and an actual Android device after gameplay or UI changes.

## Current limitations and next milestones

The project is an expanding exploration/survival prototype, not yet the full city-building and territory-conquest game described by its long-term concept.

### Implemented foundations

- Infinite seeded terrain and bounded chunk caching.
- Forest, mountain and water generation/rendering.
- Player movement, climbing, swimming, diving and survival stats.
- Wildlife simulation and contextual interactions.
- Resource gathering, crafting, equipment and basic structures.
- Day/night cycle, seasonal visuals, discovery and local map.
- Browser-local save/continue and responsive touch controls.

### Still planned or requiring further work

- Full settlement/city building with a broader structure catalogue.
- Roads, bridges and settlement connectivity.
- Citizens, jobs, population needs and settlement simulation.
- Farming, production chains, markets, trade and a deeper economy.
- Territory borders, rival factions, diplomacy and conquest.
- Military units, defenses and larger combat systems.
- Vehicles and expanded transportation.
- Full cave exploration and deeper mountain resource gameplay.
- Cloud save/synchronization, account-based progression and robust save migration.
- PWA offline caching and install experience.
- More soundtrack tracks and biome-/situation-aware adaptive music.
- Comprehensive live-browser and real-device performance testing.
- A real-browser and Android check of the ground textures and HUD layout; smoother pixels at fractional zoom.

For the detailed phased roadmap and acceptance criteria, see [DETAILED_DEVELOPMENT_PLAN.md](https://github.com/tanvirpersonal/pixel-world/blob/2/DETAILED_DEVELOPMENT_PLAN.md).

## Development notes

The repository also contains supporting engineering notes:

- [Project architecture](PROJECT_ARCHITECTURE.md)
- [Project progress](PROJECT_PROGRESS.md)
- [Development log](DEVELOPMENT_LOG.md)
- [File manifest](FILE_MANIFEST.md)
- [Next-session handover](NEXT_SESSION.md)
- [Mountain Engine documentation](src/engines/mountain/README.md)
- [Music and soundtrack notes](music/README.md)
- [Pixel Trees documentation](pixel-trees/README.md)

When updating these documents, keep them aligned with the actual source code and tests. If a feature exists only as generated data, a placeholder or a future integration contract, describe it as such rather than as finished gameplay.
