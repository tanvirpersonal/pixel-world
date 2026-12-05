import { describe, expect, it } from 'vitest';
import { MountainConfigError, MountainEngine, resolveMountainConfig } from '../../../src/engines/mountain';

function issuesOf(input: unknown): readonly string[] {
  try {
    resolveMountainConfig(input as never);
  } catch (e) {
    expect(e).toBeInstanceOf(MountainConfigError);
    return (e as MountainConfigError).issues;
  }
  throw new Error('expected configuration to be rejected');
}

describe('Mountain config validation', () => {
  it('rejects missing configuration', () => {
    expect(issuesOf(undefined)[0]).toMatch(/required/);
    expect(issuesOf(null)[0]).toMatch(/required/);
    expect(() => new MountainEngine(undefined as never)).toThrow(MountainConfigError);
  });

  it('requires a seed', () => {
    expect(issuesOf({}).join(' ')).toMatch(/seed is required/);
    expect(issuesOf({ seed: Number.NaN }).join(' ')).toMatch(/seed/);
    expect(issuesOf({ seed: '' }).join(' ')).toMatch(/seed/);
  });

  it('fills defaults and accepts numeric and string seeds', () => {
    const a = resolveMountainConfig({ seed: 5 });
    expect(a.widthTiles).toBe(256);
    expect(a.tileSize).toBe(16);
    expect(a.chunkTiles).toBe(16);
    expect(a.quality).toBe('medium');
    expect(a.render.pixelsPerTile).toBe(8);
    expect(resolveMountainConfig({ seed: 'alpha' }).seed).toBe(resolveMountainConfig({ seed: 'alpha' }).seed);
    expect(resolveMountainConfig({ seed: 'alpha' }).seed).not.toBe(resolveMountainConfig({ seed: 'beta' }).seed);
  });

  it('rejects invalid dimensions and chunk geometry', () => {
    expect(issuesOf({ seed: 1, widthTiles: 10 }).join(' ')).toMatch(/widthTiles/);
    expect(issuesOf({ seed: 1, heightTiles: 100.5 }).join(' ')).toMatch(/heightTiles/);
    expect(issuesOf({ seed: 1, chunkTiles: 20 }).join(' ')).toMatch(/multiple of 16/);
    expect(issuesOf({ seed: 1, widthTiles: 250 }).join(' ')).toMatch(/multiple of chunkTiles/);
    expect(issuesOf({ seed: 1, tileSize: 0 }).join(' ')).toMatch(/tileSize/);
  });

  it('rejects invalid zone thresholds, slopes, quality and densities', () => {
    expect(issuesOf({ seed: 1, zoneThresholds: { forest: 0.05 } }).join(' ')).toMatch(/ascending/);
    expect(issuesOf({ seed: 1, zoneThresholds: { summit: 1.2 } }).join(' ')).toMatch(/inside \(0, 1\)/);
    expect(issuesOf({ seed: 1, slope: { steep: 0.1, cliff: 0.05 } }).join(' ')).toMatch(/slope thresholds/);
    expect(issuesOf({ seed: 1, quality: 'ultra' }).join(' ')).toMatch(/quality/);
    expect(issuesOf({ seed: 1, resourceDensity: -1 }).join(' ')).toMatch(/resourceDensity/);
    expect(issuesOf({ seed: 1, peaksPerRange: [5, 2] }).join(' ')).toMatch(/peaksPerRange/);
    expect(issuesOf({ seed: 1, rangeCount: 0 }).join(' ')).toMatch(/rangeCount/);
  });

  it('reports every problem at once', () => {
    const issues = issuesOf({ widthTiles: 1, rangeCount: 99, quality: 'x' });
    expect(issues.length).toBeGreaterThanOrEqual(4);
  });
});
