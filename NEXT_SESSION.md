# NEXT SESSION HANDOVER

## Mandatory instructions for Claude and contributors
Before changing code, read:
1. `README.md`
2. `WORLD_SIMULATION_ENGINE_PLAN.md`
3. `PROJECT_ARCHITECTURE.md`
4. `PROJECT_PROGRESS.md`
5. `FILE_MANIFEST.md`
6. This file and the active engine's own README/spec.

Build only the active task below. The long-term engine list is a roadmap, not permission to implement everything at once. Build one independent engine at a time, document it, test it, and update the project trackers. Do not integrate an unfinished standalone engine into the main game.

## Current active task — Soil Texture Engine
Build the standalone TypeScript module in `pixel-soil/` first.

Required materials:
- Dry soil
- Normal soil
- Wet soil
- Mud
- Fertile soil
- Rocky soil

Requirements:
- Detailed natural pixel-art textures, suitable for the approved isometric world style.
- Seamless tileable textures, including all four edges.
- Isometric diamond tile support.
- Deterministic seeded variation.
- Configurable resolution and variation count.
- Texture atlas export and cache.
- Procedural Canvas generation; no external image dependency or online API.
- Generate textures outside the game's per-frame render loop.
- Mobile-friendly and strict TypeScript.
- Unit tests for determinism, seamless edges and material configuration.
- A browser demo that displays all six materials tiled repeatedly.
- Standalone README with API, usage and later integration instructions.

Keep this module visual-only. Do not add farming simulation, water simulation, grass/tree generation, buildings, NPCs, combat or gameplay behavior. Do not modify the main game's renderer or integrate the engine yet.

Suggested structure:
```
pixel-soil/
  src/
    SoilEngine.ts
    SoilGenerator.ts
    SoilMaterials.ts
    SoilPalette.ts
    SoilAtlas.ts
    SeamlessTexture.ts
    types.ts
    index.ts
  tests/
  examples/
  README.md
  package.json
  tsconfig.json
```

After implementation:
1. Run the module's tests, typecheck and demo/build checks.
2. Inspect the output for visible seams, repetition and pixel clarity.
3. Add the module to the repository under `pixel-soil/`.
4. Update root README, architecture, progress, manifest, development log and this handover.
5. Record exact validation results. Do not claim Android integration or performance validation at this stage.

## Long-term project vision
Pixel World is planned as an autonomous living-world simulation. NPCs may eventually be born, age, work, farm, trade, build settlements, form territories, travel and participate in wars. The full engine responsibilities, dependencies and development sequence are in `WORLD_SIMULATION_ENGINE_PLAN.md`.

Planned engine families:
- Environment/resources: Soil, Water/Terrain Visual, Sea, Underwater, Resource.
- Living world: NPC, Birth & Life-Cycle, Animal & Wildlife, Farm.
- Settlements: Building, Castle, Territory, Population.
- Economy/logistics: Inventory, Trade, Roads/Transport, Ship/Boat, Fishing.
- Conflict: Combat & Death (the requested killing system), War, Diplomacy.
- Shared foundations: Entity IDs, World Clock, Event Scheduler, Navigation/Pathfinding, Save/Load.

## Isometric visual direction
- Detailed pixel art.
- Isometric camera and diamond tiles.
- Animated water later, after the soil module and visual foundation steps.

## Important architecture constraints
- Current renderer is square-tile Cartesian Canvas rendering, not isometric.
- Player, camera and tree renderer currently use Cartesian world coordinates.
- Do not switch only the tile renderer to isometric: player, tree anchors, camera bounds, input direction mapping and depth sorting must be migrated coherently.
- Keep map storage and collision in logical grid coordinates.
- Generate textures outside the hot render loop; cache them and cull off-screen tiles.
- Keep deterministic visuals for a fixed world seed.

## Android status
Touch controls exist in the project, but the Pages deployment and real-device playtest still require verification. Do not claim Android visual performance is validated until tested on a phone.
