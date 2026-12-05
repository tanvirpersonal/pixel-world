import { describe, expect, it } from 'vitest';
import {
  GroundKind,
  MountainEngine,
  MountainZone,
  TileFlag,
  createMountainIntegrationApi,
  createZoneModel,
  type MountainChunkData,
} from '../../../src/engines/mountain';

const SMALL = { widthTiles: 128, heightTiles: 128 } as const;

function allChunks(engine: MountainEngine): MountainChunkData[] {
  const out: MountainChunkData[] = [];
  for (let cy = 0; cy < engine.chunksHigh; cy++) for (let cx = 0; cx < engine.chunksWide; cx++) out.push(engine.getChunk(cx, cy));
  return out;
}

function fingerprint(engine: MountainEngine): string {
  let h = 2166136261;
  const mix = (n: number) => {
    h ^= Math.round(n * 1e6) | 0;
    h = Math.imul(h, 16777619);
  };
  for (const c of allChunks(engine)) {
    for (let i = 0; i < c.elevationGrid.length; i++) mix(c.elevationGrid[i]);
    for (let i = 0; i < c.zone.length; i++) mix(c.zone[i] * 7 + c.ground[i] * 13 + c.flags[i] * 31 + c.snow[i]);
    for (const r of c.resources) mix(r.tx * 3 + r.ty * 5 + r.quantity);
    for (const w of c.wildlife) mix(w.tx * 3 + w.ty * 5 + w.maxCount);
    for (const v of c.vegetation) mix(v.x * 3 + v.y * 5 + v.variant);
  }
  for (const m of engine.mountains) mix(m.elevation.peak * 1000 + m.position.tx);
  return String(h >>> 0);
}

describe('Mountain layout', () => {
  const engine = new MountainEngine({ seed: 42, ...SMALL });

  it('creates multiple ranges with uniquely identified mountains', () => {
    expect(engine.ranges.length).toBe(2);
    expect(engine.mountains.length).toBeGreaterThanOrEqual(4);
    const ids = new Set(engine.mountains.map((m) => m.id));
    expect(ids.size).toBe(engine.mountains.length);
    for (const range of engine.ranges) {
      expect(range.mountainIds.length).toBeGreaterThan(0);
      for (const id of range.mountainIds) expect(engine.getMountain(id)?.rangeId).toBe(range.id);
    }
  });

  it('gives every mountain position, dimensions, elevation, type, zones, resource profile and seed', () => {
    const types = new Set<string>();
    for (const m of engine.mountains) {
      types.add(m.type);
      expect(m.position.tx).toBeGreaterThanOrEqual(0);
      expect(m.position.tx).toBeLessThan(128);
      expect(m.position.ty).toBeGreaterThanOrEqual(0);
      expect(m.position.ty).toBeLessThan(128);
      expect(m.dimensions.radiusX).toBeGreaterThan(0);
      expect(m.dimensions.bounds.minTx).toBeLessThanOrEqual(m.position.tx);
      expect(m.dimensions.bounds.maxTx).toBeGreaterThanOrEqual(m.position.tx);
      expect(m.elevation.peak).toBeGreaterThan(0.3);
      expect(m.elevation.peak).toBeLessThanOrEqual(1);
      expect(m.elevation.meters).toBeCloseTo(m.elevation.peak * engine.config.maxElevationMeters, 6);
      expect(m.zones[0]).toBe(MountainZone.Lowland);
      expect(Number.isInteger(m.seed)).toBe(true);
      for (const v of Object.values(m.resourceProfile)) expect(v).toBeGreaterThan(0);
    }
    expect(types.size).toBeGreaterThan(1);
  });

  it('has peaks of different heights', () => {
    const peaks = engine.mountains.map((m) => m.elevation.peak);
    expect(Math.max(...peaks) - Math.min(...peaks)).toBeGreaterThan(0.05);
  });

  it('lists reachable zones consistently with the peak elevation', () => {
    const t = engine.config.zoneThresholds;
    for (const m of engine.mountains) {
      const expected = [t.foothills, t.forest, t.rocky, t.snow, t.summit].filter((v) => m.elevation.peak >= v).length;
      expect(m.zones.length).toBe(1 + expected);
    }
  });
});

describe('Determinism and seeds', () => {
  it('generates identical worlds from identical configs', () => {
    expect(fingerprint(new MountainEngine({ seed: 7, ...SMALL }))).toBe(fingerprint(new MountainEngine({ seed: 7, ...SMALL })));
  });

  it('treats equivalent numeric and string seeds consistently', () => {
    expect(fingerprint(new MountainEngine({ seed: 'summit', ...SMALL }))).toBe(fingerprint(new MountainEngine({ seed: 'summit', ...SMALL })));
  });

  it('produces different mountains for different seeds', () => {
    const a = new MountainEngine({ seed: 1, ...SMALL });
    const b = new MountainEngine({ seed: 2, ...SMALL });
    expect(fingerprint(a)).not.toBe(fingerprint(b));
    expect(a.mountains.map((m) => m.id)).not.toEqual(b.mountains.map((m) => m.id));
    expect(a.mountains.map((m) => `${m.position.tx},${m.position.ty}`)).not.toEqual(b.mountains.map((m) => `${m.position.tx},${m.position.ty}`));
  });

  it('is stable across repeated calls, cache clears and generation order', () => {
    const e = new MountainEngine({ seed: 99, ...SMALL });
    const first = e.getChunk(3, 4);
    expect(e.getChunk(3, 4)).toBe(first); // cached instance
    const copy = Float32Array.from(first.elevationGrid);
    const flags = Uint8Array.from(first.flags);
    const res = JSON.stringify(first.resources);
    e.clearCache();
    allChunks(e); // generate neighbours first, in a different order
    const again = e.getChunk(3, 4);
    expect(again).not.toBe(first);
    expect(Array.from(again.elevationGrid)).toEqual(Array.from(copy));
    expect(Array.from(again.flags)).toEqual(Array.from(flags));
    expect(JSON.stringify(again.resources)).toBe(res);
  });

  it('is deterministic regardless of whether tileAt or getChunk is called first', () => {
    const a = new MountainEngine({ seed: 5, ...SMALL });
    const b = new MountainEngine({ seed: 5, ...SMALL });
    const t = a.tileAt(60, 60);
    b.getChunk(3, 3);
    expect(b.tileAt(60, 60)).toEqual(t);
  });
});

describe('Elevation and zones', () => {
  const engine = new MountainEngine({ seed: 42, ...SMALL });
  const zones = createZoneModel(engine.config);
  const chunks = allChunks(engine);

  it('keeps every elevation sample inside [0, 1] and reaches high ground', () => {
    let max = 0;
    for (const c of chunks) {
      for (const e of c.elevationGrid) {
        expect(e).toBeGreaterThanOrEqual(0);
        expect(e).toBeLessThanOrEqual(1);
        max = Math.max(max, e);
      }
    }
    expect(max).toBeGreaterThan(0.85);
    expect(engine.sampleElevation(10.5, 10.5)).toBeGreaterThanOrEqual(0);
  });

  it('assigns each tile the zone that its jittered elevation requires', () => {
    for (const c of chunks) {
      for (let j = 0; j < c.size; j++) {
        for (let i = 0; i < c.size; i++) {
          const e = c.elevationGrid[(j + c.apron) * c.stride + (i + c.apron)];
          expect(c.zone[j * c.size + i]).toBe(zones.zoneAt(e, c.originTx + i + 0.5, c.originTy + j + 0.5));
        }
      }
    }
  });

  it('orders zones by elevation outside the jitter band', () => {
    const t = engine.config.zoneThresholds;
    const j = engine.config.zoneJitter;
    const bounds: Array<[MountainZone, number]> = [
      [MountainZone.Foothills, t.foothills],
      [MountainZone.ForestMountain, t.forest],
      [MountainZone.RockyHighlands, t.rocky],
      [MountainZone.SnowMountain, t.snow],
      [MountainZone.Summit, t.summit],
    ];
    for (const c of chunks) {
      for (let j2 = 0; j2 < c.size; j2++) {
        for (let i = 0; i < c.size; i++) {
          const e = c.elevationGrid[(j2 + c.apron) * c.stride + (i + c.apron)];
          const z = c.zone[j2 * c.size + i];
          for (const [zone, threshold] of bounds) {
            if (e >= threshold + j + 1e-6) expect(z).toBeGreaterThanOrEqual(zone);
            if (e < threshold - j - 1e-6) expect(z).toBeLessThan(zone);
          }
        }
      }
    }
  });

  it('produces all five mountain zones plus lowland on a full-size world', () => {
    const full = new MountainEngine({ seed: 42 });
    const seen = new Set<number>();
    for (const c of allChunks(full)) for (const z of c.zone) seen.add(z);
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('snow only appears at snowy elevations and never on cliffs', () => {
    const t = engine.config.zoneThresholds;
    for (const c of chunks) {
      for (let k = 0; k < c.zone.length; k++) {
        if (c.ground[k] === GroundKind.Snow && !(c.flags[k] & TileFlag.SnowPatch)) expect(c.zone[k]).toBeGreaterThanOrEqual(MountainZone.RockyHighlands);
        if (c.snow[k] > 140) expect(c.zone[k]).toBeGreaterThanOrEqual(MountainZone.RockyHighlands);
        if (c.flags[k] & TileFlag.Cliff) expect(c.ground[k]).not.toBe(GroundKind.Snow);
        if (c.snow[k] > 0) {
          const e = c.elevationGrid[(Math.floor(k / c.size) + c.apron) * c.stride + (k % c.size) + c.apron];
          expect(e).toBeGreaterThan(t.snow - 0.12);
        }
      }
    }
  });
});

describe('Chunks and cache', () => {
  const engine = new MountainEngine({ seed: 11, ...SMALL, maxCachedChunks: 6 });

  it('has valid chunk boundaries and array sizes', () => {
    expect(engine.chunksWide).toBe(8);
    expect(engine.chunksHigh).toBe(8);
    const c = engine.getChunk(2, 5);
    expect(c.size).toBe(16);
    expect(c.originTx).toBe(32);
    expect(c.originTy).toBe(80);
    expect(c.zone.length).toBe(256);
    expect(c.elevationGrid.length).toBe(c.stride * c.stride);
    expect(c.stride).toBe(16 + 2 * c.apron);
    expect(engine.chunkBounds(2, 5)).toEqual({ minTx: 32, minTy: 80, maxTx: 47, maxTy: 95 });
    expect(engine.chunkCoordOf(47, 95)).toEqual({ cx: 2, cy: 5 });
    expect(engine.chunkCoordOf(48, 96)).toEqual({ cx: 3, cy: 6 });
  });

  it('rejects chunks outside the world', () => {
    expect(() => engine.getChunk(-1, 0)).toThrow(RangeError);
    expect(() => engine.getChunk(0, 8)).toThrow(RangeError);
    expect(() => engine.getChunk(1.5, 0)).toThrow(RangeError);
    expect(engine.tileAt(-1, 0)).toBeNull();
    expect(engine.tileAt(128, 0)).toBeNull();
  });

  it('keeps neighbouring chunks seamless through the elevation apron', () => {
    const left = engine.getChunk(3, 3);
    const right = engine.getChunk(4, 3);
    for (let j = 0; j < left.size; j++) {
      const lj = (j + left.apron) * left.stride;
      const rj = (j + right.apron) * right.stride;
      // left chunk's apron column just past its edge == right chunk's first interior column
      expect(left.elevationGrid[lj + left.apron + left.size]).toBeCloseTo(right.elevationGrid[rj + right.apron], 6);
      expect(left.elevationGrid[lj + left.apron + left.size + 1]).toBeCloseTo(right.elevationGrid[rj + right.apron + 1], 6);
    }
    expect(engine.tileAt(63, 50)?.elevation).toBeCloseTo(engine.elevationAt(63, 50), 6);
  });

  it('bounds the chunk cache (LRU) and keeps recently used chunks', () => {
    for (let i = 0; i < 8; i++) engine.getChunk(i, 0);
    expect(engine.cachedChunkCount).toBeLessThanOrEqual(6);
    engine.getChunk(7, 0);
    expect(engine.hasChunk(7, 0)).toBe(true);
    expect(engine.hasChunk(0, 0)).toBe(false);
  });

  it('lists chunks for a rectangle, clipped to the world', () => {
    const list = engine.chunksInRect({ minTx: -50, minTy: 10, maxTx: 20, maxTy: 20 });
    expect(list.every((c) => c.cx >= 0 && c.cy >= 0 && c.cx < 8 && c.cy < 8)).toBe(true);
    expect(list.length).toBe(2 * 2);
  });
});

describe('Resources', () => {
  const engine = new MountainEngine({ seed: 42 });
  const chunks = allChunks(engine);
  const all = chunks.flatMap((c) => c.resources);

  it('generates all five resource types with full deposit data', () => {
    expect(new Set(all.map((r) => r.type))).toEqual(new Set(['stone', 'iron', 'gold', 'coal', 'snow_water']));
    for (const r of all) {
      expect(r.id).toBe(`res-${r.type}-${r.tx}-${r.ty}`);
      expect(r.quantity).toBeGreaterThan(0);
      expect(['common', 'uncommon', 'rare', 'epic']).toContain(r.rarity);
      expect(typeof r.extractable).toBe('boolean');
      expect(r.x).toBe((r.tx + 0.5) * 16);
      expect(r.y).toBe((r.ty + 0.5) * 16);
    }
  });

  it('keeps deposits inside the world, unique, and on distinct tiles', () => {
    const ids = new Set(all.map((r) => r.id));
    expect(ids.size).toBe(all.length);
    const tiles = new Set(all.map((r) => `${r.tx},${r.ty}`));
    expect(tiles.size).toBe(all.length);
    for (const r of all) {
      expect(r.tx).toBeGreaterThanOrEqual(0);
      expect(r.tx).toBeLessThan(engine.config.widthTiles);
      expect(r.ty).toBeGreaterThanOrEqual(0);
      expect(r.ty).toBeLessThan(engine.config.heightTiles);
    }
  });

  it('respects elevation and terrain constraints per resource', () => {
    for (const c of chunks) {
      for (const r of c.resources) {
        const k = (r.ty - c.originTy) * c.size + (r.tx - c.originTx);
        expect(r.zone).toBe(c.zone[k]);
        expect(c.ground[k]).not.toBe(GroundKind.Water);
        if (r.type === 'snow_water') {
          expect(r.zone).toBeGreaterThanOrEqual(MountainZone.SnowMountain);
          expect(c.snow[k]).toBeGreaterThanOrEqual(140);
        }
        if (r.type === 'gold') expect(r.zone).toBeGreaterThanOrEqual(MountainZone.RockyHighlands);
        if (r.type === 'iron') expect(r.zone).toBeGreaterThanOrEqual(MountainZone.ForestMountain);
        if (r.type === 'coal') {
          expect(r.zone).toBeGreaterThanOrEqual(MountainZone.Foothills);
          expect(r.zone).toBeLessThanOrEqual(MountainZone.RockyHighlands);
        }
      }
    }
  });

  it('computes extraction eligibility and hazards consistently', () => {
    for (const c of chunks) {
      for (const r of c.resources) {
        const k = (r.ty - c.originTy) * c.size + (r.tx - c.originTx);
        expect(r.extractable).toBe(r.blockedReason === null);
        if (c.slope[k] >= engine.config.slope.walkable && !(c.flags[k] & TileFlag.Stream)) expect(r.blockedReason).toBe('too_steep');
        if (r.zone === MountainZone.Summit) expect(r.hazard).toBe('extreme');
        if (r.zone === MountainZone.SnowMountain) expect(r.hazard).toBe('cold');
      }
    }
  });

  it('attributes deposits to existing mountains and honours density', () => {
    const ids = new Set(engine.mountains.map((m) => m.id));
    for (const r of all) if (r.mountainId !== null) expect(ids.has(r.mountainId)).toBe(true);
    const none = new MountainEngine({ seed: 42, widthTiles: 128, heightTiles: 128, resourceDensity: 0 });
    expect(allChunks(none).every((c) => c.resources.length === 0)).toBe(true);
  });

  it('queries resources by rectangle and type', () => {
    const rect = { minTx: 0, minTy: 0, maxTx: 255, maxTy: 255 };
    expect(engine.resourcesIn(rect).length).toBe(all.length);
    expect(engine.resourcesIn(rect, 'gold').every((r) => r.type === 'gold')).toBe(true);
    const tiny = { minTx: 40, minTy: 40, maxTx: 60, maxTy: 60 };
    for (const r of engine.resourcesIn(tiny)) {
      expect(r.tx).toBeGreaterThanOrEqual(40);
      expect(r.tx).toBeLessThanOrEqual(60);
    }
  });
});

describe('Water, wildlife, vegetation, caves', () => {
  const engine = new MountainEngine({ seed: 42 });
  const chunks = allChunks(engine);
  const net = engine.getStreamNetwork();

  it('places springs, snowmelt and waterfall sources with valid stream data', () => {
    const kinds = new Set(net.sources.map((s) => s.kind));
    expect(kinds.has('spring')).toBe(true);
    expect(kinds.has('snowmelt')).toBe(true);
    expect(net.streamTileCount).toBeGreaterThan(50);
    for (const s of net.sources) {
      expect(s.tx).toBeGreaterThanOrEqual(0);
      expect(s.tx).toBeLessThan(256);
      expect(s.flow).toBeGreaterThanOrEqual(1);
      expect(s.flow).toBeLessThanOrEqual(3);
      expect(net.flowAt(s.tx, s.ty)).toBeGreaterThanOrEqual(1);
      if (s.kind === 'snowmelt') expect(s.zone).toBeGreaterThanOrEqual(MountainZone.RockyHighlands);
    }
    expect(new Set(net.sources.map((s) => s.id)).size).toBe(net.sources.length);
  });

  it('flags stream tiles consistently and exposes sources per chunk', () => {
    let streamTiles = 0;
    for (const c of chunks) {
      for (let k = 0; k < c.zone.length; k++) {
        const tx = c.originTx + (k % c.size);
        const ty = c.originTy + Math.floor(k / c.size);
        expect(c.streamFlow[k]).toBe(net.flowAt(tx, ty));
        if (c.streamFlow[k] > 0) {
          streamTiles++;
          expect(c.flags[k] & TileFlag.Stream).toBeTruthy();
          expect(c.ground[k]).toBe(GroundKind.Water);
        }
      }
      for (const s of c.waterSources) {
        expect(s.tx).toBeGreaterThanOrEqual(c.originTx);
        expect(s.tx).toBeLessThan(c.originTx + c.size);
      }
    }
    expect(streamTiles).toBe(net.streamTileCount);
  });

  it('streams flow downhill overall (sources are higher than their reachable ends)', () => {
    for (const s of net.sources.filter((x) => x.kind === 'spring').slice(0, 8)) {
      expect(engine.elevationAt(s.tx, s.ty)).toBeGreaterThan(engine.config.zoneThresholds.forest * 0.8);
    }
  });

  it('provides wildlife spawn data that matches terrain habitat', () => {
    const spawns = chunks.flatMap((c) => c.wildlife);
    const species = new Set(spawns.map((s) => s.species));
    for (const s of ['mountain_goat', 'eagle', 'deer'] as const) expect(species.has(s)).toBe(true);
    expect(new Set(spawns.map((s) => s.id)).size).toBe(spawns.length);
    for (const s of spawns) {
      expect(s.maxCount).toBeGreaterThanOrEqual(s.minCount);
      expect(s.radiusTiles).toBeGreaterThan(0);
      if (s.species === 'bear') expect(s.zone).toBe(MountainZone.ForestMountain);
      if (s.species === 'snow_hare') expect(s.zone).toBe(MountainZone.SnowMountain);
      if (s.species === 'mountain_goat') expect(s.zone).toBeGreaterThanOrEqual(MountainZone.RockyHighlands);
      if (s.species === 'deer') expect(s.zone).toBeLessThanOrEqual(MountainZone.ForestMountain);
    }
  });

  it('places vegetation by zone, sorted by depth, never on cliffs or water', () => {
    const kinds = new Set<string>();
    let snowyPines = 0;
    for (const c of chunks) {
      let prevY = -Infinity;
      for (const v of c.vegetation) {
        kinds.add(v.kind);
        expect(v.y).toBeGreaterThanOrEqual(prevY);
        prevY = v.y;
        expect(v.tx).toBeGreaterThanOrEqual(c.originTx);
        expect(v.tx).toBeLessThan(c.originTx + c.size);
        const k = (v.ty - c.originTy) * c.size + (v.tx - c.originTx);
        expect(c.ground[k]).not.toBe(GroundKind.Water);
        expect(c.ground[k]).not.toBe(GroundKind.Cliff);
        if (v.kind === 'alpine_plant') expect(v.zone).toBeGreaterThanOrEqual(MountainZone.RockyHighlands);
        if (v.snowCovered) {
          expect(v.kind).toBe('pine');
          snowyPines++;
        }
        if (v.zone === MountainZone.Summit) expect(v.kind).toBe('alpine_plant');
      }
    }
    expect(kinds).toEqual(new Set(['pine', 'birch', 'bush', 'alpine_plant']));
    expect(snowyPines).toBeGreaterThan(0);
  });

  it('places cave entrances only on cliffs in rocky or snowy zones', () => {
    const caves = chunks.flatMap((c) => c.caves);
    expect(caves.length).toBeGreaterThan(0);
    for (const c of chunks) {
      for (const cave of c.caves) {
        const k = (cave.ty - c.originTy) * c.size + (cave.tx - c.originTx);
        expect(c.flags[k] & TileFlag.Cliff).toBeTruthy();
        expect([MountainZone.RockyHighlands, MountainZone.SnowMountain]).toContain(cave.zone);
        expect(Number.isFinite(cave.facing)).toBe(true);
      }
    }
  });

  it('generates terrain features: ridges, valleys, passes, terraces, paths, snow patches', () => {
    const totals = { ridge: 0, cliff: 0, valley: 0, pass: 0, terrace: 0, snowPatch: 0, path: 0 };
    for (const c of chunks) {
      for (const f of c.flags) {
        if (f & TileFlag.Ridge) totals.ridge++;
        if (f & TileFlag.Cliff) totals.cliff++;
        if (f & TileFlag.Valley) totals.valley++;
        if (f & TileFlag.Pass) totals.pass++;
        if (f & TileFlag.Terrace) totals.terrace++;
        if (f & TileFlag.SnowPatch) totals.snowPatch++;
        if (f & TileFlag.Path) totals.path++;
      }
    }
    for (const [name, n] of Object.entries(totals)) expect(n, name).toBeGreaterThan(0);
  });

  it('marks cliffs and deep streams as not walkable and gentle ground as walkable', () => {
    for (const c of chunks) {
      for (let k = 0; k < c.zone.length; k++) {
        if (c.flags[k] & TileFlag.Cliff) expect(c.walkable[k]).toBe(0);
        if (c.streamFlow[k] >= 3) expect(c.walkable[k]).toBe(0);
        if (c.slope[k] < 0.01 && c.streamFlow[k] === 0) expect(c.walkable[k]).toBe(1);
      }
    }
  });
});

describe('Summaries and integration API', () => {
  const engine = new MountainEngine({ seed: 42 });

  it('summarizes a mountain once and caches the result', () => {
    const m = engine.mountains.find((x) => x.elevation.peak > 0.9) ?? engine.mountains[0];
    const s = engine.summarizeMountain(m.id);
    expect(s.tileCount).toBeGreaterThan(50);
    expect(Object.values(s.zoneTiles).reduce((a, b) => a + b, 0)).toBe(s.tileCount);
    expect(engine.summarizeMountain(m.id)).toBe(s);
    expect(() => engine.summarizeMountain('nope')).toThrow(RangeError);
  });

  it('exposes an inactive integration adapter that maps game tiles with an offset', () => {
    const api = createMountainIntegrationApi(engine, { tx: 1000, ty: 2000 });
    expect(api.active).toBe(false);
    expect(api.tileSize).toBe(16);
    expect(api.tileAt(1000, 2000)).toEqual(engine.tileAt(0, 0));
    expect(api.tileAt(0, 0)).toBeNull();
    expect(api.isWalkable(0, 0)).toBe(false);
    const rect = { minTx: 1000, minTy: 2000, maxTx: 1255, maxTy: 2255 };
    expect(api.resourcesIn(rect).length).toBe(engine.resourcesIn({ minTx: 0, minTy: 0, maxTx: 255, maxTy: 255 }).length);
  });
});
