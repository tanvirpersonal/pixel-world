import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateTree, getTreeCollider, createForest, createGrove, createTreeCache,
  computeTreeMotion, sampleWindField, TREE_ANIMATION_TYPES,
  SPECIES_NAMES, SEASONS, SIZES,
} from '../src/index.js';

const SEEDS = [1, 2, 3, 99, 12345, 'player-planted', ...Array.from({ length: 20 }, (_, i) => i + 500)];
function* everyTree(seeds = SEEDS) {
  for (const species of SPECIES_NAMES) {
    for (const size of Object.keys(SIZES)) {
      for (const season of SEASONS) {
        for (const seed of seeds) yield { species, size, season, seed };
      }
    }
  }
}
const label = (d) => `${d.species}/${d.size}/${d.season}/${d.seed}`;
const bytes = (s) => Buffer.from(s.data.buffer).toString('base64');

test('same descriptor gives identical pixels, even after other trees are made', () => {
  for (const species of SPECIES_NAMES) {
    for (const season of SEASONS) {
      const d = { species, season, seed: 42 };
      const first = generateTree(d);
      generateTree({ ...d, seed: 43 });
      const again = generateTree(d);
      assert.equal(bytes(first), bytes(again), label(d));
      assert.equal(bytes(first.shadow), bytes(again.shadow));
      assert.equal(bytes(first.litter), bytes(again.litter));
    }
  }
});

test('different seeds give different trees', () => {
  for (const species of SPECIES_NAMES) {
    const looks = new Set();
    for (let seed = 0; seed < 25; seed++) looks.add(bytes(generateTree({ species, seed })));
    assert.equal(looks.size, 25, species);
  }
});

test('footprint is stable across seasons and matches the cheap query', () => {
  for (const species of SPECIES_NAMES) {
    for (const season of SEASONS) {
      const d = { species, seed: 8 };
      assert.deepEqual(generateTree({ ...d, season }).collider, getTreeCollider(d));
    }
  }
});

test('every combination renders a sound sprite: opaque, unclipped, grounded', () => {
  for (const d of everyTree()) {
    const t = generateTree(d);
    assert.ok(t.width > 8 && t.height > 15, `${label(d)} is too small: ${t.width}x${t.height}`);
    assert.ok(t.anchorX > 0 && t.anchorX < t.width, `${label(d)} anchor x`);
    assert.ok(t.anchorY > t.height * 0.7 && t.anchorY < t.height, `${label(d)} anchor y`);
    assert.equal(t.clipped, 0, `${label(d)} ran off the work buffer`);
    for (let i = 3; i < t.data.length; i += 4) {
      if (t.data[i] !== 0 && t.data[i] !== 255) assert.fail(`${label(d)} has soft alpha`);
    }
  }
});

test('no large pieces float free of the tree', () => {
  let worst = 0;
  let worstName = '';
  for (const d of everyTree([1, 2, 3])) {
    const { width: w, height: h, data } = generateTree(d);
    const seen = new Uint8Array(w * h);
    const sizes = [];
    for (let start = 0; start < w * h; start++) {
      if (seen[start] || !data[start * 4 + 3]) continue;
      let n = 0;
      const stack = [start];
      seen[start] = 1;
      while (stack.length) {
        const i = stack.pop();
        n++;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = (i % w) + dx;
            const y = Math.floor(i / w) + dy;
            const j = y * w + x;
            if (x < 0 || y < 0 || x >= w || y >= h || seen[j] || !data[j * 4 + 3]) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
      }
      sizes.push(n);
    }
    sizes.sort((a, b) => b - a);
    const loose = sizes.slice(1).reduce((a, b) => a + b, 0) / sizes.reduce((a, b) => a + b, 0);
    if (loose > worst) { worst = loose; worstName = label(d); }
  }
  assert.ok(worst < 0.05, `${worstName}: ${(worst * 100).toFixed(1)}% of pixels detached`);
});

test('bad input is rejected', () => {
  assert.throws(() => generateTree({ species: 'cactus' }), RangeError);
  assert.throws(() => generateTree({ species: 'toString' }), RangeError);
  assert.throws(() => generateTree({ season: 'monsoon' }), RangeError);
  assert.throws(() => generateTree({ size: 'huge' }), RangeError);
  assert.throws(() => createForest({ biome: 'moon' }), RangeError);
  assert.throws(() => createForest({ biome: { oka: 1 } }), RangeError);
  assert.throws(() => createForest({ biome: { oak: 0 } }), RangeError);
});

const ids = (trees) => trees.map((t) => `${t.id}:${t.species}:${t.size}:${t.seed}`).sort();

test('forest chunks join without seams, in any query order', () => {
  const options = { seed: 7, density: 'dense', biome: 'mixed' };
  const whole = createForest(options).treesIn(-512, -512, 1024, 1024);
  const forest = createForest(options);
  const pieces = [];
  for (let y = 256; y >= -512; y -= 256) {
    for (let x = 256; x >= -512; x -= 256) pieces.push(...forest.treesIn(x, y, 256, 256));
  }
  assert.ok(whole.length > 200);
  assert.deepEqual(ids(pieces), ids(whole));
});

test('density levels are ordered', () => {
  const count = (density) => createForest({ seed: 3, density }).treesIn(0, 0, 2000, 2000).length;
  assert.ok(count('sparse') < count('normal') && count('normal') < count('dense'));
});

test('save and load restores the same forest, including felled trees', () => {
  const forest = createForest({ seed: 21, biome: 'temperate' });
  const [first] = forest.treesIn(0, 0, 800, 800);
  forest.remove(first.id);
  const loaded = createForest(JSON.parse(JSON.stringify(forest.toJSON())));
  assert.deepEqual(loaded.treesIn(0, 0, 800, 800), forest.treesIn(0, 0, 800, 800));
  assert.ok(!loaded.treesIn(0, 0, 800, 800).some((t) => t.id === first.id));
});

test('canPlace only hides trees, it never creates or moves them', () => {
  const all = ids(createForest({ seed: 4 }).treesIn(0, 0, 800, 800));
  const some = createForest({ seed: 4 }, { canPlace: (t) => t.x < 400 }).treesIn(0, 0, 800, 800);
  assert.ok(some.length && some.every((t) => t.x < 400));
  assert.deepEqual(ids(some), all.filter((id) => ids(some).includes(id)));
});

test('variant pool bounds the number of distinct sprites', () => {
  const trees = createForest({ seed: 2, biome: { oak: 1 }, variants: 4 }).treesIn(0, 0, 3000, 3000);
  assert.ok(new Set(trees.map((t) => `${t.size}${t.seed}`)).size <= 16);
});

test('groves are deterministic and respect count and terrain', () => {
  const options = { seed: 9, x: 100, y: 100, count: 6, radius: 100 };
  assert.deepEqual(createGrove(options), createGrove(options));
  assert.equal(createGrove(options).length, 6);
  assert.ok(createGrove(options, { canPlace: (t) => t.y > 100 }).every((t) => t.y > 100));
});

test('sprites fit inside the camera margin used by treesVisible', () => {
  for (const d of everyTree()) {
    const t = generateTree(d);
    for (const s of [t, t.shadow, t.litter]) {
      assert.ok(s.anchorX <= 110 && s.width - s.anchorX <= 110, `${label(d)} too wide`);
      assert.ok(s.anchorY <= 180, `${label(d)} too tall`);
    }
    assert.ok(t.height - t.anchorY <= 16, `${label(d)} hangs too low`);
  }
});

// A stand-in for <canvas>, enough to exercise the cache outside a browser.
const fakeSurface = (width, height) => ({
  getContext: () => ({
    createImageData: () => ({ data: new Uint8ClampedArray(width * height * 4) }),
    putImageData() {},
  }),
});

test('prewarm finishes even when more trees are wanted than the cache holds', () => {
  const cache = createTreeCache({ maxEntries: 5, createSurface: fakeSurface });
  const trees = Array.from({ length: 12 }, (_, seed) => ({ species: 'oak', size: 'sapling', seed }));
  let calls = 0;
  while (cache.prewarm(trees, 'summer', 0) > 0) assert.ok(++calls < 20, 'prewarm never finished');
  assert.equal(cache.size, 5);
});

test('tree animation keeps trunk roots anchored and differentiates species & modes', () => {
  for (const species of SPECIES_NAMES) {
    for (const animationType of TREE_ANIMATION_TYPES) {
      const motion = computeTreeMotion(
        { x: 120, y: 80, species, size: 'medium', seed: 11 },
        { windTime: 2.3, windStrength: 0.9, animationType },
      );
      assert.equal(motion.evalBandOffset(0), 0, `${species}/${animationType} base must stay rooted`);
    }
  }

  const willowMotion = computeTreeMotion(
    { x: 64, y: 64, species: 'willow', size: 'large', seed: 7 },
    { windTime: 1.8, windStrength: 1, animationType: 'species' },
  );
  assert.equal(willowMotion.curtainSplit, true);
  assert.notEqual(willowMotion.evalCurtainOffset(0.25, -1), 0);

  const stillMotion = computeTreeMotion(
    { x: 64, y: 64, species: 'oak', size: 'medium', seed: 1 },
    { windTime: 2.0, windStrength: 1, animationType: 'still' },
  );
  assert.equal(stillMotion.mode, 'still');

  const classicMotion = computeTreeMotion(
    { x: 64, y: 64, species: 'oak', size: 'medium', seed: 1 },
    { windTime: 2.0, windStrength: 1, animationType: 'classic' },
  );
  assert.equal(classicMotion.mode, 'classic');

  const blended = computeTreeMotion(
    { x: 64, y: 64, species: 'palm', size: 'large', seed: 5 },
    { windTime: 2.0, windStrength: 1, animationType: 'storm', previousAnimationType: 'still', animationBlend: 0.5 },
  );
  assert.equal(blended.mode, 'bands');
  assert.ok(Math.abs(blended.evalBandOffset(1)) > 0);

  const wind = sampleWindField(100, 50, 1.5, 0.8);
  assert.ok(Number.isFinite(wind.force) && wind.gust >= 0 && wind.gust <= 1);
});
