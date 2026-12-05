# Mountain Engine

Independent, deterministic, procedural mountain generator and renderer for Pixel World.

**Status:** implemented and validated locally (typecheck, 76 root unit tests incl. 58 for this engine, production build, demo build). **Not integrated into the game** and not active: nothing under `src/game`, `src/world` or `src/main.ts` imports it. The existing `src/world/MountainSystem.ts` (the game's current mountain tiles) is untouched and unrelated.

## Coordinates and units
Same as the game: top-down grid, +x east, +y south, 1 tile = `tileSize` (16) world pixels. No projection. Elevation is normalized to `0..1` (`maxElevationMeters` converts to metres, default 4200). Slopes are normalized elevation change per tile.

## Architecture
Simulation data is separate from rendering. Only `MountainRenderer` touches canvas.

| File | Responsibility |
| --- | --- |
| `MountainTypes.ts` | All public data types, `MountainZone`, `GroundKind`, `TileFlag` |
| `MountainConfig.ts` | Config, defaults, validation (`MountainConfigError`), quality presets |
| `MountainNoise.ts` | Seeded hash / value noise / fbm / ridged noise / PRNG |
| `MountainElevation.ts` | Continuous elevation field (pure function of seed and position) |
| `MountainGenerator.ts` | Ranges, spines, peaks, mountain descriptors |
| `MountainZones.ts` | Five zones, jittered borders, snow cover, shared by data and painter |
| `MountainTerrain.ts` | Per-chunk terrain grid: slope, zone, ground, flags, walkability; caves |
| `MountainResources.ts` | Resource deposit placement (data only) |
| `MountainWater.ts` | World-level stream network: sources, downhill streams, waterfalls |
| `MountainWildlife.ts` | Wildlife spawn/habitat data (no animal logic) |
| `MountainVegetation.ts` | Pine, birch, bush, alpine plant instances |
| `MountainChunk.ts` | Assembles one chunk from the modules above |
| `MountainEngine.ts` | Facade: layout, lazy LRU chunk cache, queries, summaries |
| `MountainPainter.ts` | Pure RGBA terrain painter (no canvas) |
| `MountainSprites.ts` | Procedural pixel-art vegetation sprites (no canvas) |
| `MountainRenderer.ts` | Canvas renderer: chunk surfaces, culling, budgeted preparation, depth items, markers |
| `MountainIntegration.ts` | Future adapter (inactive, `active: false`) |
| `index.ts` | Public API |
| `demo/main.ts` + `/mountain-demo.html` | Standalone demo |

Tests live in `tests/engines/mountain/` (the project convention) rather than inside the module.

## Public API
```ts
import { MountainEngine, MountainRenderer } from './engines/mountain';

const engine = MountainEngine.create({ seed: 42, quality: 'medium' });

engine.mountains;                 // Mountain[]  id, rangeId, seed, type, position, dimensions, elevation, zones, resourceProfile
engine.ranges;                    // MountainRange[]
engine.tileAt(tx, ty);            // MountainTile | null  (zone, ground, flags, slope, snow, walkable, streamFlow, mountainId)
engine.getChunk(cx, cy);          // MountainChunkData (lazy, cached, LRU-bounded)
engine.resourcesIn(rect, 'iron'); // ResourceDeposit[]
engine.wildlifeIn(rect);          // WildlifeSpawn[]
engine.waterSourcesIn(rect);      // WaterSource[]  spring | snowmelt | waterfall
engine.cavesIn(rect);             // CaveEntrance[]
engine.vegetationIn(rect);        // VegetationInstance[]
engine.summarizeMountain(id);     // zone tile counts, resource counts, caves, water sources

const renderer = new MountainRenderer(engine);
// each frame: paint what is missing under a time budget, then draw only what is ready
renderer.prepare(view, 6);        // view = { x, y, width, height } in world pixels
renderer.draw(ctx, view);         // terrain + depth-sorted vegetation; never generates
renderer.getDepthItems(ctx, view) // { y, draw }[] to merge with game entities and sort
renderer.drawMarkers(ctx, view, { resources: true, water: true, caves: true, wildlife: false });
```
Invalid or missing configuration throws `MountainConfigError` (with `.issues`, listing every problem).

## Generation algorithm
1. **Layout** (`MountainGenerator`): from the seed, place `rangeCount` ranges at least 0.4 x world size apart. Each range has a meandering 9-point spine with a height profile and a half-width. Along each spine, 3-6 peaks are placed with a skewed height distribution, a type (`alpine`, `jagged`, `massif`, `rounded`), an elliptical footprint, rotation and profile exponent (sharper for jagged, broader for massif).
2. **Elevation** (`MountainElevation`): `e0 = 1 - prod(1 - c_i)` over ridge-spine contributions and peak contributions (union, so peaks merge into connected ranges). Then ridged noise adds irregular ridges and valleys, hill noise adds foothills, patchy stepped terraces are blended into the mid elevations, and values above 0.86 are softly compressed so summits keep relief. The result is a pure function of position, so any chunk can be generated alone and seams match.
3. **Zones** (`MountainZones`): elevation plus low-frequency noise jitter is compared with the thresholds, so borders are irregular rather than contour lines. Snow cover rises with elevation (patchy noise at the edge) and steep rock sheds snow.
4. **Terrain grid** (`MountainTerrain`): per chunk, a 2-tile elevation apron gives slope, curvature and saddle detection. Flags: ridge, cliff, valley, mountain pass (saddle), terrace, snow patch, rocky path (thin level-set trails of smooth noise, faded into fragments), stream. Ground kind is classified from zone, slope, snow, noise and flags. Cave entrances sit on cliffs facing downhill.
5. **Water** (`MountainWater`): springs (forest-to-rocky band, gentle slope) and snowmelt sources (lower snow zone) are chosen on a 16-tile grid, then traced downhill by steepest descent with meander noise. Flow accumulates where streams merge (width classes 1-3). Waterfall sources are marked where a stream crosses cliff-steep ground. Built once, globally, so streams cross chunk borders.
6. **Features** per chunk: resources (8x8-tile cells, one candidate per type per cell), wildlife (16x16 cells), vegetation (one plant per tile at most). All driven by hashes of tile/cell coordinates plus terrain rules.
7. **Rendering** (`MountainPainter`): per pixel, bilinear elevation and gradient, NW hillshade, ambient occlusion in concavities, quantized 4-tone ramps with ordered (Bayer) plus hash dithering, ground transitions by dithered thresholds, strata, tufts, flowers and pebbles at high quality, metaball streams. Trees are procedural sprites drawn depth-sorted by base y.

## Terrain zones
| Zone | Default elevation start | Content |
| --- | --- | --- |
| 0 Lowland | 0 | Base plains (not one of the five mountain zones) |
| 1 Foothills | 0.07 | Meadow grass, flowers, bushes, scattered pine and birch, rocky patches, trails, streams |
| 2 Forest Mountain | 0.30 | Dense pine, birch lower down, rocky ground, deer/bear/wolf habitat |
| 3 Rocky Highlands | 0.52 | Rock, scree, cliffs, caves, stone/iron/coal/gold, passes, sparse vegetation, goats, marmots |
| 4 Snow Mountain | 0.73 | Snow cover, snow-covered pines, frozen rock, icy paths, snowmelt sources, snow water |
| 5 Summit | 0.88 | Heavy snow, sharp rock, rare resources, hazard `extreme`, eagles, minimal vegetation |

Borders are jittered by up to `zoneJitter` (default 0.025).

## Resources
`stone`, `iron`, `gold`, `coal`, `snow_water`. Each `ResourceDeposit` has `id`, `type`, tile and pixel position, `zone`, `quantity`, `rarity` (`common | uncommon | rare | epic`), `extractable`, `blockedReason` (`too_steep | submerged | null`), `hazard` (`none | cold | extreme`) and the owning `mountainId`. Each mountain has a `resourceProfile` multiplier per type (some are iron-rich, some gold-poor, and so on). Placement and data only: there is no mining gameplay.

## Configuration (`MountainConfigInput`)
`seed` (required, number or string), `widthTiles`/`heightTiles` (default 256, multiples of `chunkTiles`), `tileSize` (16), `chunkTiles` (16, multiple of 16), `rangeCount` (2), `peaksPerRange` ([3, 6]), `maxElevationMeters` (4200), `zoneThresholds`, `zoneJitter`, `slope` (`steep` 0.04, `cliff` 0.06, `walkable` 0.052), `quality`, `resourceDensity`, `waterDensity`, `wildlifeDensity`, `vegetationDensity`, `maxCachedChunks` (96).

Quality presets: `low` = 4 art pixels per tile (half-resolution sprites, no AO or fine detail); `medium` = 8, ambient occlusion and tree shadows; `high` = 8 plus strata, tufts, flowers and pebbles. Terrain and sprites always share one art-pixel size per quality, so the pixel scale stays consistent. `maxCachedChunks` should exceed the number of chunks visible at the lowest zoom; otherwise `prepare()` reports `pending` chunks instead of thrashing.

## Standalone demo
```bash
npm run demo:mountain          # dev server on port 3100, open /mountain-demo.html
npm run build:mountain-demo    # static build into dist-mountain-demo/ (git-ignored)
```
Seed field with Regenerate/Random, quality selector, jump to either range or the tallest peak, marker toggles (resources, water, caves, wildlife), drag/WASD/arrow panning, wheel/pinch/+- zoom, tile inspector, legend. It does not replace the game and is not part of `npm run build`.

## Tests (`tests/engines/mountain/`)
- `config.test.ts` (6): missing/invalid configuration, seed handling, chunk geometry, thresholds.
- `generation.test.ts` (35): layout and mountain fields, determinism, different seeds, stability across repeated calls/cache clears/order, elevation range, zone assignment and ordering, all five zones present, chunk boundaries and seams, LRU bound, resource constraints and eligibility, water network consistency, wildlife and vegetation rules, caves, terrain features, walkability, summaries, inactive integration adapter.
- `render.test.ts` (17): painter determinism, variation and seam continuity, quality scales, sprites, renderer chunk culling, caching, time budget, priority, eviction, no generation during draw, depth sorting, markers.

Run: `npm test`, `npm run typecheck`, `npm run build`.

## Performance (measured in a desktop Node sandbox, not on Android)
About 25 ms to create a world and stream network, about 1 ms to generate a chunk, and about 11 ms to paint a 16x16-tile chunk at `medium`/`high` (the `low` figure measured was inflated by JIT warm-up, so it is not meaningful). A 256x256 world (256 chunks) generates in roughly 0.25 s total. Painting is the main cost; it runs only inside `prepare()` under a time budget.

## Known limitations
- Android/mobile performance and real-device layout are **not verified**. `prepare()` always builds at least one chunk per call, so a slow device may drop a frame when a new chunk enters view; use `quality: 'low'`, a larger `prefetchMargin`, or a smaller per-frame budget. Moving painting to a worker is a possible later step.
- The world has fixed bounds (`widthTiles` x `heightTiles`); it is not infinite.
- Trails are noise level-sets, not routed paths between places; they are fragments and are not guaranteed to connect passes.
- Streams are traced by steepest descent on the elevation field; they do not carve the terrain and may end in basins. They are thin (1-3 tiles) and there are no lakes.
- Resource extraction eligibility uses only the deposit's own tile (slope, water); it does not check for a walkable neighbour across chunk borders.
- No cast shadows (hillshade and ambient occlusion only); no seasons or weather; wildlife is spawn data only.
- Visual quality was reviewed from screenshots and a headless-browser run only.

## Future integration steps (not started)
1. Decide where mountain tiles live in the game map (offset or world region) and document any shared interface before changing `Terrain`/`TileMap`.
2. Build a host adapter with `createMountainIntegrationApi(engine, offset)` (walkability, tile queries, resource/wildlife/water queries).
3. Call `renderer.prepare()` from the game's update step, `getDepthItems()` for depth sorting with the player, and keep `draw()` in the render step.
4. Wire collision to `walkable`; keep the engine behind a feature flag until verified on Android.
5. Build mining, animals and water gameplay as separate systems that consume the data.
