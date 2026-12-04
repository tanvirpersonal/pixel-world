# Project Architecture

## Stack
TypeScript, Vite, HTML5 Canvas 2D, Vitest. The game loop and world simulation are custom; the procedural tree renderer is a local ES-module package.

## Modules
- `src/game` - config, state, loop, orchestration
- `src/world` - terrain definitions, tile map, seeded generation
- `src/rendering` - isometric projection, terrain atlas, terrain and water renderers
- `src/player`, `src/camera` - player entity, movement, camera
- `src/systems` - input, collision, saving, time
- `pixel-trees/` - deterministic pixel-art tree species, biome forests, sprite cache, wind-aware canvas renderer
- `src/building`, `src/roads`, `src/territory`, `src/economy`, `src/npc`, `src/military`, `src/vehicles` - later phases
- `src/ui` - HUD and menus (DOM over the canvas)
- `tests/` - unit tests for pure logic

## Design rules
- Simulation logic is pure and testable; DOM and canvas access stay in the game, input and UI layers.
- World generation and forest placement are deterministic from a seed, so saves store the seed plus changes.
- Logical map coordinates remain grid-based; rendering projection is a separate concern.
- Terrain material visuals are separate from walkability/collision properties.
- Generated textures must be deterministic and cached; do not generate texture noise in the per-frame tile loop.
- Visible terrain and animated overlays are camera-culled.
- Tree removal is recorded by the owning forest; harvesting rewards wood according to tree size.

## Rendering
The current renderer is Cartesian square-tile Canvas rendering. The approved next renderer is isometric diamond-tile rendering.

For tile width `W`, tile height `H`, and grid coordinate `(x, y)`:
- `screenX = originX + (x - y) * W / 2`
- `screenY = originY + (x + y) * H / 2`

The projection layer must provide inverse screen-to-grid mapping and a shared depth key. Terrain, player and tree anchors must use one projection and consistent back-to-front ordering. Keep simulation and collision in logical grid/world coordinates.

Terrain rendering will use a deterministic cached procedural pixel atlas, neighbor-aware material transitions and shoreline masks. Water animation will be a lightweight time-based overlay limited to visible water tiles. Static texture layers remain cached.

## Data flow
Input -> systems update logical world state -> projection maps world objects to screen -> renderers draw terrain, trees and player -> HUD reflects state.
