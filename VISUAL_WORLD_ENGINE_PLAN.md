# Isometric World Visual Engine Plan

## Approved visual direction
- Art direction: detailed pixel art with natural, layered terrain textures.
- Camera: isometric diamond-grid projection.
- Water: animated surface with reflections, shoreline foam and shallow-water transitions.
- Scope: visual world foundation first; no buildings, economy, inventory or combat work in this phase.

## Current baseline audit
- The project uses TypeScript, Vite and HTML5 Canvas 2D.
- World data is a deterministic tile grid in `src/world/TileMap.ts`.
- Terrain currently has six types: deep water, water, sand, grass, forest and mountain.
- `src/game/Game.ts` draws square 16px tiles directly in world coordinates.
- Camera, player movement and tree rendering currently use the same Cartesian pixel coordinate space.
- The tree package draws and depth-sorts entities using its existing world-space assumptions.
- There is no dedicated terrain texture atlas, terrain material renderer, shoreline mask system or isometric projection module yet.

## Architecture decision
Keep simulation and map storage in logical grid coordinates. Add a dedicated render projection layer rather than rewriting the map data into screen coordinates.

For a tile grid with tile width `W` and tile height `H`:
- `screenX = originX + (tileX - tileY) * W / 2`
- `screenY = originY + (tileX + tileY) * H / 2`

All renderable world objects must use the same projection and depth key. Player movement and collision remain in logical world space; input-to-world direction mapping and camera transforms must be handled explicitly so screen-up remains visually intuitive.

## Implementation phases

### Phase 0 — Rendering contract and tests
- Add shared isometric projection helpers: grid/world-to-screen, screen-to-grid, tile diamond bounds and depth key.
- Define a single tile-size configuration for diamond width/height.
- Add deterministic unit tests for projection round-trips, adjacent-tile placement and depth ordering.
- Keep existing orthographic renderer available behind a temporary development switch until parity is checked.

### Phase 1 — Terrain material foundation
- Expand terrain/material definitions to include grass, forest floor, dry soil, wet soil, mud, sand, gravel, rock, shallow water, water and deep water.
- Separate walkability/collision properties from visual material properties.
- Build a small procedural pixel texture atlas using seeded canvas generation; avoid per-frame random drawing.
- Add deterministic tile variation, edge wear, speckles, grass tufts, pebbles and soil patches.
- Cache generated textures by material + variation + scale. Use nearest-neighbour rendering to preserve crisp pixels.

### Phase 2 — Isometric terrain renderer
- Render diamond tiles in stable back-to-front order.
- Add neighbor-aware edge masks and transition overlays for grass/soil/sand/rock boundaries.
- Add shoreline detection from neighboring water tiles; draw shallow-water bands, wet banks and foam edges.
- Keep camera culling based on the projected viewport and avoid drawing off-screen tiles.
- Integrate trees and the player into one consistent isometric depth ordering. Audit tree sprite anchors and collision footprints before enabling the new renderer by default.

### Phase 3 — Animated water
- Use deterministic, time-based animation independent of frame rate.
- Add subtle two-layer flow patterns, moving highlights, occasional ripples and shoreline foam.
- Add shallow/deep color variation and reflection streaks.
- Limit animated work to visible water tiles; cache static water base textures and draw only lightweight animated overlays.
- Respect reduced-motion preferences and provide a low-effects mode for mobile performance.

### Phase 4 — Biome visual polish
- Create coherent palettes and material blends for temperate grassland, conifer forest, birchwood, riverside and tropical zones.
- Add damp soil near water, exposed roots, leaf litter, moss, stones and small ground details.
- Tune contrast and tile scale so the player and harvestable trees remain readable.

### Phase 5 — Performance and acceptance
- Profile on desktop and Android-class hardware.
- Ensure texture generation happens off the hot render path.
- Cache atlas entries and cull by camera; avoid per-tile allocation in the frame loop.
- Verify no seams at tile boundaries, deterministic output for a fixed seed, correct player/tree occlusion, and stable 60fps target where device capability allows.
- Keep mobile quality settings configurable.

## Initial implementation order
1. Projection math + unit tests.
2. Material model and deterministic procedural texture atlas.
3. Isometric terrain + shoreline renderer.
4. Water animation overlays.
5. Tree/player depth integration and Android performance tuning.

## Out of scope until the visual foundation is stable
Buildings, roads, crafting, inventory, NPCs, territory, combat and economy.

## Completion checklist
- [ ] Isometric projection helpers and tests.
- [ ] Expanded terrain material definitions.
- [ ] Cached procedural terrain atlas.
- [ ] Isometric diamond tile renderer.
- [ ] Terrain transitions and shoreline masks.
- [ ] Animated water overlays.
- [ ] Tree/player depth integration.
- [ ] Android visual and performance validation.
