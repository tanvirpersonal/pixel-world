# Project Architecture

## Stack
TypeScript, Vite, HTML5 Canvas 2D, Vitest. No game engine and no runtime dependencies.

## Modules
- `src/game` - config, state, loop, orchestration
- `src/world` - terrain definitions, tile map, seeded generation
- `src/player`, `src/camera` - player entity, movement, camera
- `src/systems` - input, collision, saving, time
- `src/building`, `src/roads`, `src/territory`, `src/economy`, `src/npc`, `src/military`, `src/vehicles` - later phases
- `src/ui` - HUD and menus (DOM over the canvas)
- `tests/` - unit tests for pure logic

## Design rules
- Simulation logic is pure and testable; DOM and canvas access stay in the game, input and UI layers.
- World generation is deterministic from a seed, so saves store the seed plus changes.
- World units are pixels; tiles are 16 px.

## Rendering
Draw only tiles inside the camera view. Art is original and generated procedurally in code. Chunk caching is added if profiling shows a need.

## Data flow
Input -> systems update state -> renderer reads state -> HUD reflects state.
