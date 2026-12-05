# pixel-trees

Procedural pixel-art trees and forests for Pixel World. Plain ES modules, no dependencies, no build step, TypeScript types included.

**Species:** `oak` `pine` `birch` `palm` `cherry` `apple` `willow` `maple`  
**Seasons:** `spring` `summer` `autumn` `winter`  
**Sizes:** `sapling` `small` `medium` `large` (about 38, 58, 84, 112 art pixels tall)

## Add it to the game

```js
import { createForest, createTreeCache, drawTrees } from './trees/index.js';

const forest = createForest(
  { seed: worldSeed, biome: 'temperate', density: 'dense' },
  { canPlace: (tree) => !world.isWater(tree.x, tree.y) && !world.isPath(tree.x, tree.y) },
);
const cache = createTreeCache();
const trees = forest.treesVisible(view);
drawTrees(ctx, trees, {
  cache, season: 'summer', camera,
  focus: player,
  entities: [{ y: player.y, draw: () => drawPlayer() }],
  windTime: elapsedSeconds,
  windStrength: 0.8,
});
```

All coordinates are in art pixels. The anchor is the trunk base. A medium tree is about five 16px tiles tall.

## Wind rendering
`drawTrees` accepts optional `windTime` and `windStrength` values. Wind applies a subtle deterministic rotation around each trunk-base anchor without invalidating cached sprite textures. Strength is clamped from 0 to 1; omit it for a static forest.

## Single trees and groves
Use `generateTree({ species: 'willow', seed: 1234, size: 'large', season: 'autumn' })` for a single sprite or `createGrove({ seed: 5, x: 400, y: 300, count: 6, radius: 100, biome: 'orchard' })` for a cluster.

## Collision
`getTreeCollider(instance)` returns the trunk footprint relative to the tree anchor. The game has not yet connected this collider to player movement.

## Save and load
`forest.toJSON()` stores seed, settings and felled tree IDs. Recreate the forest with those settings to preserve harvested clearings. The game still needs to persist its wood inventory alongside forest data.

## Forest settings
Biomes: temperate, conifer, birchwood, autumnwood, orchard, blossom, riverside, tropical and mixed. Density: sparse, normal, dense. Sizes can be weighted; `variants: 0` makes each tree unique.

## Performance
Sprites are cached (600 entries by default). Prewarm visible sprites with a small time budget before rendering large or newly changed forests.

## Limits
- Wind is a subtle whole-sprite sway, not a branch-by-branch animation.
- Lighting is baked from the upper left; there is no day/night tint.
- Do not mirror sprites; it flips the light direction.

## Development
`npm test` covers deterministic generation, clipping, seams, save/load and cache behavior. Preview tools are in `tools/`.
