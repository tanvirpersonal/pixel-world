# pixel-trees

Procedural pixel-art trees and forests for Pixel World. Plain ES modules, no dependencies, no build step, TypeScript types included.

**Species:** oak, pine, birch, palm, cherry, apple, willow, maple  
**Seasons:** spring, summer, autumn, winter  
**Sizes:** sapling, small, medium, large

## Rendering and wind
Use `createForest`, `createTreeCache` and `drawTrees` as before. The renderer accepts optional `windTime` and `windStrength` values. Wind is deterministic per tree and applies a tiny rotation around the trunk-base anchor; it does not invalidate cached sprite textures.

```js
drawTrees(ctx, trees, {
  cache,
  season: 'summer',
  windTime: elapsedSeconds,
  windStrength: 0.8,
});
```

Set `windStrength` from 0 to 1. Omit it for a static forest.

## Forest settings
Biomes include temperate, conifer, birchwood, autumnwood, orchard, blossom, riverside, tropical and mixed. Density supports sparse, normal and dense. Use `canPlace(tree)` to filter placement to terrain or a world-defined biome region.

## Save and load
`forest.toJSON()` stores seed, settings and removed tree IDs. Recreate the forest with those settings to preserve harvested clearings. The game still needs to persist its wood inventory alongside forest data.

## Development
`npm test` runs deterministic generation, clipping, seam, save/load and cache tests.
