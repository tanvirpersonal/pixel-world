# Project Architecture

## Stack
TypeScript, Vite, HTML5 Canvas 2D, Vitest. The game loop and world simulation are custom; the procedural tree renderer is a local ES-module package.

## Modules
- `src/game` - config, state, loop, orchestration
- `src/world` - terrain definitions, tile map, seeded generation
- `src/player`, `src/camera` - player entity, movement, camera
- `src/systems` - input, collision, saving, time
- `src/audio` - background music playlist and playback controls; isolated from simulation/render loop
- `src/ui` (DOM in `index.html` + `src/main.ts`) - title screen, main menu, settings, credits and pause overlays; gameplay starts only after an explicit New World action
- `music/tracks` - bundled background music assets
- `pixel-trees/` - deterministic pixel-art tree species, biome forests, sprite cache, wind-aware canvas renderer
- `src/engines/mountain` - independent procedural Mountain Engine (deterministic elevation, five zones, resources, water, wildlife and vegetation data, chunked cached renderer). **Not integrated into the game**; see its README. Standalone demo: `mountain-demo.html`.
- `src/building`, `src/roads`, `src/territory`, `src/economy`, `src/npc`, `src/military`, `src/vehicles` - later phases
- `src/ui` - HUD and menus (DOM over the canvas)
- `tests/` - unit tests for pure logic

## Design rules
- Simulation logic is pure and testable; DOM and canvas access stay in the game, input and UI layers.
- World generation and forest placement are deterministic from a seed, so saves store the seed plus changes.
- World units are pixels; tiles are 16 px.
- Five deterministic macro-biomes select distinct forest generators; each generator only places trees on matching forest terrain.
- Tree removal is recorded by the owning forest; harvesting rewards wood according to tree size.
- Music playback is event-driven and must never run inside the world update/render loop.
- The music controller selects a random first track per page load and advances to a random different track when playback ends.

## Rendering
Draw only tiles and trees inside the camera view. Tree sprites are cached and depth-sorted with the player so the player can correctly pass in front of or behind trees. Visible tree sprites are prewarmed with a small time budget. A low-amplitude deterministic wind rotates each tree sprite around its trunk base; drifting leaf motes and water highlights add ambient motion.

## Mountain Engine (independent, inactive)
`src/engines/mountain` keeps simulation data (`MountainEngine`, chunk generation) separate from rendering (`MountainPainter`, `MountainSprites`, `MountainRenderer`). It uses the game's top-down 16 px tile coordinates, imports nothing from the game, and is imported by nothing in the game. Generation is a pure function of the seed and tile position, so chunks are generated lazily, cached (LRU) and seamless. Painting runs only in `MountainRenderer.prepare()` under a time budget, never in `draw()`. A future host adapter (`MountainIntegration.ts`, `active: false`) is documented but not wired. It is distinct from the game's current `src/world/MountainSystem.ts`, which is unchanged.

## Data flow
Input -> systems update state -> renderer reads state -> HUD reflects state. Audio playback runs independently from this frame loop.
