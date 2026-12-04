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
- Planned independent engines: `pixel-soil/`, plus future environment, NPC, farm, building, territory, economy, transport, combat and diplomacy modules. See `WORLD_SIMULATION_ENGINE_PLAN.md`.
- `src/ui` - HUD and menus (DOM over the canvas)
- `tests/` - unit tests for pure logic

## Engine architecture rules
- Build one independent engine at a time. The current task is stated in `NEXT_SESSION.md`; do not implement future roadmap systems without approval.
- Keep simulation logic separate from rendering and presentation. A visual engine must not own gameplay rules; a simulation engine must not depend on Canvas or DOM.
- Give each engine a documented public TypeScript API, strict types, explicit dependencies, tests and a standalone demo where practical.
- Cross-engine communication must use stable typed interfaces and events. Do not reach into another engine's private implementation.
- Use shared entity IDs, logical world coordinates, simulation clock, deterministic random seeds, event contracts and versioned persistence as these foundations are introduced.
- Individual NPC life-cycle state belongs to the Birth & Life-Cycle system; settlement-level aggregates belong to Population. Combat resolves damage and emits death events; it does not maintain a second life-cycle model.
- Territory owns land-control state. Buildings/castles reference ownership rather than maintaining competing territory data.
- Trade and inventory must update resources through explicit transactions; avoid silently changing another engine's data.
- Record real test/typecheck/build outcomes. Never mark unverified work as complete.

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

For the complete planned living-world engine set, responsibilities, dependencies and development sequence, read `WORLD_SIMULATION_ENGINE_PLAN.md`.
