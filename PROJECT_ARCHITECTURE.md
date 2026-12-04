# Project Architecture

## Stack
TypeScript, Vite, HTML5 Canvas 2D, Vitest. The game loop and world simulation are custom; the procedural tree renderer is a local ES-module package.

## Modules
- `src/game` - config, state, loop, orchestration
- `src/world` - terrain definitions, tile map, seeded generation
- `src/player`, `src/camera` - player entity, movement, camera
- `src/systems` - input, collision, saving, time
- `pixel-trees/` - deterministic pixel-art tree species, biome forests, sprite cache, wind-aware canvas renderer
- `src/building`, `src/roads`, `src/territory`, `src/economy`, `src/npc`, `src/military`, `src/vehicles` - later phases
- `src/ui` - HUD and menus (DOM over the canvas)
- `tests/` - unit tests for pure logic

## Design rules
- Simulation logic is pure and testable; DOM and canvas access stay in the game, input and UI layers.
- World generation and forest placement are deterministic from a seed, so saves store the seed plus changes.
- World units are pixels; tiles are 16 px.
- Five deterministic macro-biomes select distinct forest generators; each generator only places trees on matching forest terrain.
- Tree removal is recorded by the owning forest; harvesting rewards wood according to tree size.

## Rendering
Draw only tiles and trees inside the camera view. Tree sprites are cached and depth-sorted with the player so the player can correctly pass in front of or behind trees. Visible tree sprites are prewarmed with a small time budget. A low-amplitude deterministic wind rotates each tree sprite around its trunk base; drifting leaf motes and water highlights add ambient motion.

## Data flow
Input -> systems update state -> renderer reads state -> HUD reflects state.
