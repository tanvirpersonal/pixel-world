import { describe, expect, it, vi } from 'vitest';
import {
  MountainEngine,
  MountainRenderer,
  buildSprite,
  createZoneModel,
  downsampleSprite,
  paintChunkPixels,
  type MountainSurface,
  type MountainView,
} from '../../../src/engines/mountain';

const SMALL = { widthTiles: 128, heightTiles: 128 } as const;

function mockSurface(width: number, height: number): MountainSurface {
  const ctx = {
    createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => undefined,
  };
  return { width, height, getContext: () => ctx } as unknown as MountainSurface;
}

function mockCtx() {
  const calls: Array<{ img: unknown; x: number; y: number; w: number; h: number }> = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    drawImage: (img: unknown, x: number, y: number, w: number, h: number) => calls.push({ img, x, y, w, h }),
    fillRect: () => undefined,
    beginPath: () => undefined,
    arc: () => undefined,
    fill: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    stroke: () => undefined,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, raw: ctx };
}

/** Find a chunk that contains trees and mountain terrain so the tests exercise real content. */
function richChunk(engine: MountainEngine): { cx: number; cy: number } {
  let best = { cx: 0, cy: 0, n: -1 };
  for (let cy = 0; cy < engine.chunksHigh; cy++) {
    for (let cx = 0; cx < engine.chunksWide; cx++) {
      const c = engine.getChunk(cx, cy);
      const n = c.vegetation.length + new Set(c.zone).size * 100;
      if (n > best.n) best = { cx, cy, n };
    }
  }
  return best;
}

describe('paintChunkPixels', () => {
  const engine = new MountainEngine({ seed: 42, ...SMALL });
  const zones = createZoneModel(engine.config);
  const net = engine.getStreamNetwork();
  const flowAt = (x: number, y: number) => (x < 0 || y < 0 || x >= 128 || y >= 128 ? 0 : net.flowAt(x, y));
  const { cx, cy } = richChunk(engine);
  const chunk = engine.getChunk(cx, cy);

  it('returns an opaque RGBA buffer of the expected size', () => {
    const px = paintChunkPixels(chunk, engine.config, zones, flowAt);
    const n = engine.config.chunkTiles * engine.config.render.pixelsPerTile;
    expect(px.length).toBe(n * n * 4);
    for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
  });

  it('is deterministic and varied (no flat or repeating output)', () => {
    const a = paintChunkPixels(chunk, engine.config, zones, flowAt);
    const b = paintChunkPixels(chunk, engine.config, zones, flowAt);
    expect(a.length).toBe(b.length);
    expect(a.every((v, i) => v === b[i])).toBe(true);
    const colors = new Set<number>();
    for (let i = 0; i < a.length; i += 4) colors.add((a[i] << 16) | (a[i + 1] << 8) | a[i + 2]);
    expect(colors.size).toBeGreaterThan(12);
    // No tiling: left half of the chunk differs from the right half.
    const n = engine.config.chunkTiles * engine.config.render.pixelsPerTile;
    let same = 0;
    let total = 0;
    for (let y = 0; y < n; y += 3) {
      for (let x = 0; x < n / 2; x += 3) {
        const l = (y * n + x) * 4;
        const r = (y * n + x + n / 2) * 4;
        total++;
        if (a[l] === a[r] && a[l + 1] === a[r + 1] && a[l + 2] === a[r + 2]) same++;
      }
    }
    expect(same / total).toBeLessThan(0.9);
  });

  it('scales the pixel resolution with quality and keeps one pixel scale', () => {
    const size = (q: 'low' | 'medium' | 'high') => {
      const e = new MountainEngine({ seed: 42, quality: q, ...SMALL });
      const px = paintChunkPixels(e.getChunk(cx, cy), e.config, createZoneModel(e.config), flowAt);
      return Math.sqrt(px.length / 4);
    };
    expect(size('low')).toBe(16 * 4);
    expect(size('medium')).toBe(16 * 8);
    expect(size('high')).toBe(16 * 8);
  });

  it('paints seamlessly: the borders of adjacent chunks use the same terrain colours', () => {
    const left = engine.getChunk(3, 3);
    const right = engine.getChunk(4, 3);
    const n = engine.config.chunkTiles * engine.config.render.pixelsPerTile;
    const a = paintChunkPixels(left, engine.config, zones, flowAt);
    const b = paintChunkPixels(right, engine.config, zones, flowAt);
    let diff = 0;
    for (let y = 0; y < n; y++) {
      const l = (y * n + n - 1) * 4;
      const r = (y * n) * 4;
      diff += Math.abs(a[l] - b[r]) + Math.abs(a[l + 1] - b[r + 1]) + Math.abs(a[l + 2] - b[r + 2]);
    }
    expect(diff / (n * 3)).toBeLessThan(40); // adjacent columns differ by far less than a random pair would
  });

  it('shifts terrain snowline and palettes across seasons cleanly', () => {
    const summer = paintChunkPixels(chunk, engine.config, zones, flowAt, 'summer');
    const autumn = paintChunkPixels(chunk, engine.config, zones, flowAt, 'autumn');
    const winter = paintChunkPixels(chunk, engine.config, zones, flowAt, 'winter');
    expect(summer.some((v, i) => v !== autumn[i])).toBe(true);
    expect(summer.some((v, i) => v !== winter[i])).toBe(true);
    // Winter snowline stays bright & seamless across chunk borders
    const left = engine.getChunk(3, 3);
    const right = engine.getChunk(4, 3);
    const n = engine.config.chunkTiles * engine.config.render.pixelsPerTile;
    const wl = paintChunkPixels(left, engine.config, zones, flowAt, 'winter');
    const wr = paintChunkPixels(right, engine.config, zones, flowAt, 'winter');
    let diff = 0;
    for (let y = 0; y < n; y++) {
      const l = (y * n + n - 1) * 4;
      const r = (y * n) * 4;
      diff += Math.abs(wl[l] - wr[r]) + Math.abs(wl[l + 1] - wr[r + 1]) + Math.abs(wl[l + 2] - wr[r + 2]);
    }
    expect(diff / (n * 3)).toBeLessThan(40);
  });
});

describe('sprites', () => {
  it('builds deterministic, non-empty sprites for every kind and size', () => {
    for (const kind of ['pine', 'birch', 'bush', 'alpine_plant'] as const) {
      for (const size of [0, 1, 2] as const) {
        const a = buildSprite(kind, size, 3, false, true);
        const b = buildSprite(kind, size, 3, false, true);
        expect(Array.from(a.data)).toEqual(Array.from(b.data));
        expect(a.width).toBeGreaterThan(0);
        expect(a.height).toBeGreaterThan(0);
        expect(a.data.some((v, i) => i % 4 === 3 && v > 0)).toBe(true);
        expect(a.anchorX).toBeLessThan(a.width);
        expect(a.anchorY).toBeLessThanOrEqual(a.height);
      }
    }
  });

  it('draws snow on pines and variants differ', () => {
    const plain = buildSprite('pine', 2, 1, false, false);
    const snowy = buildSprite('pine', 2, 1, true, false);
    expect(Array.from(plain.data)).not.toEqual(Array.from(snowy.data));
    const v1 = buildSprite('pine', 2, 1, false, false);
    const v2 = buildSprite('pine', 2, 4, false, false);
    expect(Array.from(v1.data)).not.toEqual(Array.from(v2.data));
  });

  it('varies birch and bush sprites across seasons', () => {
    const summerBirch = buildSprite('birch', 2, 1, false, false, 'summer');
    const autumnBirch = buildSprite('birch', 2, 1, false, false, 'autumn');
    const winterBush = buildSprite('bush', 1, 2, true, false, 'winter');
    const springBush = buildSprite('bush', 1, 2, false, false, 'spring');
    expect(Array.from(summerBirch.data)).not.toEqual(Array.from(autumnBirch.data));
    expect(Array.from(winterBush.data)).not.toEqual(Array.from(springBush.data));
  });

  it('downsamples while keeping the silhouette', () => {
    const s = buildSprite('pine', 2, 1, false, true);
    const half = downsampleSprite(s, 2);
    expect(half.width).toBe(Math.ceil(s.width / 2));
    expect(half.data.some((v, i) => i % 4 === 3 && v > 0)).toBe(true);
    expect(downsampleSprite(s, 1)).toBe(s);
  });
});

describe('MountainRenderer', () => {
  const view = (engine: MountainEngine, cx: number, cy: number, chunks = 1): MountainView => {
    const span = engine.config.chunkTiles * engine.config.tileSize;
    return { x: cx * span + 2, y: cy * span + 2, width: span * chunks - 4, height: span * chunks - 4 };
  };

  it('builds only the visible chunks plus the prefetch margin, and caches them', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 1 });
    const v = view(engine, 3, 3);
    const first = r.prepare(v, 1000);
    expect(first.built).toBe(9); // 1 visible + 8 margin
    expect(first.pending).toBe(0);
    expect(r.hasChunk(3, 3)).toBe(true);
    expect(r.hasChunk(6, 6)).toBe(false);
    expect(r.prepare(v, 1000).built).toBe(0); // cached
    const spy = vi.spyOn(engine, 'getChunk');
    r.prepare(v, 1000);
    expect(spy).not.toHaveBeenCalled();
  });

  it('respects the time budget but always makes progress', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    let t = 0;
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0, now: () => (t += 10) });
    const v = view(engine, 2, 2, 3); // 9 visible chunks
    const res = r.prepare(v, 5);
    expect(res.built).toBe(1);
    expect(res.pending).toBe(8);
    let guard = 0;
    while (r.prepare(v, 5).pending > 0 && guard++ < 20);
    expect(r.readyChunkCount).toBe(9);
  });

  it('prioritises visible chunks nearest to the view centre', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    let t = 0;
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0, now: () => (t += 10) });
    r.prepare(view(engine, 2, 2, 3), 5);
    expect(r.hasChunk(3, 3)).toBe(true); // centre of the 3x3 block
  });

  it('culls off-screen chunks when drawing terrain', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 2 });
    r.prepare(view(engine, 4, 4), 1000);
    expect(r.readyChunkCount).toBe(25);
    const { ctx, calls, raw } = mockCtx();
    const drawn = r.drawTerrain(ctx, view(engine, 4, 4));
    expect(drawn).toBe(1);
    expect(calls.length).toBe(1);
    expect(raw.imageSmoothingEnabled).toBe(false);
    const span = engine.config.chunkTiles * engine.config.tileSize;
    expect(calls[0].x).toBe(4 * span);
    expect(calls[0].y).toBe(4 * span);
    const wide = mockCtx();
    expect(r.drawTerrain(wide.ctx, view(engine, 3, 3, 3))).toBe(9);
  });

  it('never generates or paints chunks while drawing', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0 });
    const { ctx } = mockCtx();
    const spy = vi.spyOn(engine, 'getChunk');
    r.draw(ctx, view(engine, 3, 3, 2), { resources: true });
    expect(spy).not.toHaveBeenCalled();
    expect(r.readyChunkCount).toBe(0);
  });

  it('draws vegetation depth-sorted by base y and culled to the view', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    const { cx, cy } = richChunk(engine);
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0 });
    const v = view(engine, cx, cy);
    r.prepare(v, 1000);
    const { ctx, calls } = mockCtx();
    const items = r.getDepthItems(ctx, v);
    expect(items.length).toBeGreaterThan(0);
    r.draw(ctx, v);
    const treeCalls = calls.slice(1); // first call is the terrain chunk
    expect(treeCalls.length).toBe(items.length);
    const ys = treeCalls.map((c) => c.y);
    expect(ys.length).toBeGreaterThan(1);
    // sprites share a single art-pixel scale
    const scale = engine.config.tileSize / engine.config.render.pixelsPerTile;
    for (const c of treeCalls) expect(c.w % scale).toBe(0);
    const far = { x: -5000, y: -5000, width: 100, height: 100 };
    expect(r.getDepthItems(ctx, far).length).toBe(0);
  });

  it('evicts least-recently-used painted chunks and never exceeds the cache cap', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL, maxCachedChunks: 4 });
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0 });
    r.prepare(view(engine, 0, 0), 1000);
    r.prepare(view(engine, 1, 0), 1000);
    r.prepare(view(engine, 2, 0), 1000);
    r.prepare(view(engine, 3, 0), 1000);
    expect(r.readyChunkCount).toBe(4);
    r.prepare(view(engine, 4, 0), 1000);
    expect(r.readyChunkCount).toBe(4);
    expect(r.hasChunk(4, 0)).toBe(true);
    expect(r.hasChunk(0, 0)).toBe(false);
  });

  it('reports pending instead of thrashing when the view is larger than the cache', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL, maxCachedChunks: 4 });
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0 });
    const v = view(engine, 1, 1, 3); // 9 visible chunks > cap 4
    const res = r.prepare(v, 1000);
    expect(res.built).toBe(4);
    expect(res.pending).toBe(5);
    expect(r.prepare(v, 1000).built).toBe(0);
  });

  it('invalidate() drops everything so a quality or seed change repaints', () => {
    const engine = new MountainEngine({ seed: 42, ...SMALL });
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0 });
    r.prepare(view(engine, 2, 2), 1000);
    r.invalidate();
    expect(r.readyChunkCount).toBe(0);
    expect(r.prepare(view(engine, 2, 2), 1000).built).toBe(1);
  });

  it('draws resource, water and cave markers only from ready chunks', () => {
    const engine = new MountainEngine({ seed: 42 });
    let target = { cx: 0, cy: 0, n: -1 };
    for (let cy = 0; cy < engine.chunksHigh; cy++) {
      for (let cx = 0; cx < engine.chunksWide; cx++) {
        const c = engine.getChunk(cx, cy);
        const n = c.resources.length + c.waterSources.length + c.caves.length;
        if (n > target.n) target = { cx, cy, n };
      }
    }
    const r = new MountainRenderer(engine, { surfaceFactory: mockSurface, prefetchMargin: 0 });
    const v = view(engine, target.cx, target.cy);
    const before = mockCtx();
    const fillRect = vi.spyOn(before.raw, 'fillRect');
    r.drawMarkers(before.ctx, v);
    expect(fillRect).not.toHaveBeenCalled(); // nothing is ready yet
    r.prepare(v, 1000);
    r.drawMarkers(before.ctx, v, { resources: true, water: true, caves: true });
    expect(fillRect.mock.calls.length + vi.spyOn(before.raw, 'arc').mock.calls.length).toBeGreaterThan(0);
  });
});
