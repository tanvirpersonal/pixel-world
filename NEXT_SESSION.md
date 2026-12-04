# NEXT SESSION HANDOVER

## Current visual project
Branch: `visual/isometric-world-engine`

Approved direction:
- Detailed pixel art
- Isometric camera
- Animated water

The visual implementation plan is in `VISUAL_WORLD_ENGINE_PLAN.md`.

## First implementation tasks
1. Add and test isometric projection helpers while retaining logical grid coordinates for simulation.
2. Expand terrain materials: grass, forest floor, dry/wet soil, mud, sand, gravel, rock, shallow water, water and deep water.
3. Build a deterministic cached procedural pixel texture atlas.
4. Implement diamond-tile rendering, terrain transitions and shoreline masks.
5. Add animated water overlays, reflections, ripples and foam.
6. Integrate tree/player depth sorting and verify Android performance.

## Important architecture constraints
- Current renderer is square-tile Cartesian Canvas rendering, not isometric.
- Player, camera and tree renderer currently use Cartesian world coordinates.
- Do not switch only the tile renderer to isometric: player, tree anchors, camera bounds, input direction mapping and depth sorting must be migrated coherently.
- Keep map storage and collision in logical grid coordinates.
- Generate textures outside the hot render loop; cache them and cull off-screen tiles.
- Keep deterministic visuals for a fixed world seed.

## Android status
Touch controls exist in the project, but the Pages deployment and real-device playtest still require verification. Do not claim Android visual performance is validated until tested on a phone.

## Out of scope
Do not begin buildings, roads, economy, NPCs, crafting, territory or combat during the visual foundation phase.
