# pixel-trees

Procedural pixel-art trees and forests for Pixel World. Plain ES modules, no
dependencies, no build step, TypeScript types included.

**Species:** `oak` `pine` `birch` `palm` `cherry` `apple` `willow` `maple`
**Seasons:** `spring` `summer` `autumn` `winter`
**Sizes:** `sapling` `small` `medium` `large` (about 38, 58, 84, 112 art pixels tall)

## Add it to the game

Copy `src/` into the project (for example as `game/trees/`).

```js
import { createForest, createTreeCache, drawTrees } from './trees/index.js';

const forest = createForest(
  { seed: worldSeed, biome: 'temperate', density: 'dense' },
  { canPlace: (tree) => !world.isWater(tree.x, tree.y) && !world.isPath(tree.x, tree.y) },
);
const cache = createTreeCache();

// each frame, after drawing the terrain
const view = { x: camera.x, y: camera.y, width: canvas.width, height: canvas.height };
const trees = forest.treesVisible(view);
cache.prewarm(forest.treesVisible({
  x: view.x - 128, y: view.y - 128, width: view.width + 256, height: view.height + 256,
}), season, 4);
drawTrees(ctx, trees, {
  cache, season, camera,
  focus: player,                                       // canopies in front of the player fade
  entities: [{ y: player.y, draw: () => drawPlayer() }], // depth-sorted with the trunks
});
```

All coordinates are in **art pixels**. If the game zooms, draw into a
low-resolution canvas (or `ctx.scale` by a whole number) so trees share the
pixel grid of everything else. A medium tree is about 5 tiles tall at 16px
tiles and 2.5 tiles at 32px.

## Single trees and groves

```js
import { generateTree, createGrove } from './trees/index.js';

const tree = generateTree({ species: 'willow', seed: 1234, size: 'large', season: 'autumn' });
// tree.data (RGBA), tree.width, tree.height, tree.anchorX, tree.anchorY
// tree.shadow, tree.litter: ground layers, same anchor convention
// tree.collider: trunk footprint relative to the anchor

const grove = createGrove({ seed: 5, x: 400, y: 300, count: 6, radius: 100, biome: 'orchard' });
```

The anchor is the trunk base: draw at `(x - anchorX, y - anchorY)`. Pass grove
instances to `drawTrees` the same way as forest trees.

For Phaser, Pixi or WebGL, skip `drawTrees` and make textures from `toCanvas(sprite).image`
or from the raw `data`.

## Collision

```js
import { getTreeCollider } from './trees/index.js';
const box = getTreeCollider(instance);   // cheap, no rendering
const solid = { x: instance.x + box.x, y: instance.y + box.y, width: box.width, height: box.height };
```

## Save and load

```js
save.forest = forest.toJSON();                       // seed, settings, felled tree ids
const forest = createForest(save.forest, { canPlace });
forest.remove(tree.id);                              // chopped down
```

- A tree is fully determined by `species`, `size` and `seed`. Season changes its
  dress, never its skeleton.
- `GENERATOR_VERSION` is stored in saves. Bump it if you edit the art code: old
  seeds will then look different, and the engine does not keep old versions.
- `canPlace` only hides trees. Use it for terrain; use `remove` for player actions.
- Planted trees are not part of the forest. Save their `{x, y, species, size, seed}`
  yourself and append them to the list you draw (sorting is handled).

## Forest settings

| Option | Values |
| --- | --- |
| `biome` | `temperate` `conifer` `birchwood` `autumnwood` `orchard` `blossom` `riverside` `tropical` `mixed`, or weights such as `{ oak: 3, pine: 1 }` |
| `density` | `sparse` `normal` `dense` |
| `sizes` | weights, e.g. `{ small: 1, medium: 3, large: 1 }` |
| `variants` | distinct looks per species and size (default 16, `0` = every tree unique) |

## Performance

In Node on the build machine a tree renders in about 1 to 3 ms. Sprites are
cached (600 by default). A season change needs every visible sprite again, so
call `prewarm` for the new season before switching. Raise `maxEntries` if you
use `variants: 0` over large views.

## Limits

- Trees are static: no wind sway or chopping animation.
- Lighting comes from the upper left and is baked in; there is no day/night tint.
- Do not mirror sprites; it would flip the light direction.

## Development

```
npm test                       # determinism, clipping, seams, save/load
node tools/overview.js         # every species in every season
node tools/preview.js 12       # one sheet per season for a seed
node tools/variants.js oak,pine winter
node tools/forest-preview.js   # forest and grove scenes
```

`src/species/` holds proportions and seasonal habits, `src/palettes.js` the
colours, `src/foliage.js` the hand-drawn leaf clumps.
