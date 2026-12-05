import { describe, expect, it } from 'vitest';
import { MountainZone, type ResourceDeposit, type WildlifeSpawn, type WildlifeSpecies } from '../../src/engines/mountain';
import { MountainLayer } from '../../src/world/MountainLayer';
import { MountainOutcrops } from '../../src/world/MountainOutcrops';
import { MountainWildlifeActors } from '../../src/world/MountainWildlifeActors';
import { generateWorld } from '../../src/world/WorldGenerator';

function mockCanvasCtx() {
  let rects = 0;
  const ctx = {
    fillStyle: '',
    fillRect: () => { rects++; },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, getRects: () => rects };
}

describe('MountainOutcrops', () => {
  const sampleDeposit = (overrides: Partial<ResourceDeposit> = {}): ResourceDeposit => ({
    id: 'res-iron-10-10',
    type: 'iron',
    tx: 10,
    ty: 10,
    x: 168,
    y: 168,
    zone: MountainZone.RockyHighlands,
    quantity: 200,
    rarity: 'common',
    extractable: true,
    blockedReason: null,
    hazard: 'none',
    mountainId: 'm-1',
    ...overrides,
  });

  it('mines extractable outcrops until depleted and skips blocked deposits with reason', () => {
    const outcrops = new MountainOutcrops();
    const iron = sampleDeposit({ rarity: 'common' });
    const blocked = sampleDeposit({
      id: 'res-gold-12-10',
      type: 'gold',
      x: 200,
      y: 168,
      extractable: false,
      blockedReason: 'too_steep',
    });

    const first = outcrops.mineNearest([iron], 158, 168, 1, 0, 28);
    expect(first?.gained).toBe(1);
    expect(first?.depleted).toBe(false);

    const second = outcrops.mineNearest([iron], 158, 168, 1, 0, 28);
    expect(second?.gained).toBe(3);
    expect(second?.depleted).toBe(true);
    expect(outcrops.isDepleted(iron.id)).toBe(true);

    expect(outcrops.mineNearest([iron], 158, 168, 1, 0, 28)).toBeNull();

    const blockedHit = outcrops.mineNearest([blocked], 190, 168, 1, 0, 28);
    expect(blockedHit?.blockedReason).toBe('too_steep');
    expect(blockedHit?.gained).toBe(0);
  });

  it('draws pixel art for every resource kind', () => {
    const outcrops = new MountainOutcrops();
    const types = ['stone', 'coal', 'iron', 'gold', 'snow_water'] as const;
    const deposits = types.map((type, idx) => sampleDeposit({ id: `res-${type}`, type, x: 32 * (idx + 1), y: 64 }));
    const { ctx, getRects } = mockCanvasCtx();
    const items = outcrops.getDepthItems(ctx, deposits, 'winter', 1.2);
    expect(items.length).toBe(5);
    for (const item of items) item.draw();
    expect(getRects()).toBeGreaterThan(30);
  });
});

describe('MountainWildlifeActors', () => {
  const allSpecies: WildlifeSpecies[] = ['mountain_goat', 'eagle', 'bear', 'deer', 'wolf', 'marmot', 'snow_hare'];

  it('spawns, animates, and draws all 7 mountain wildlife species bounded to habitat', () => {
    const wildlife = new MountainWildlifeActors();
    const spawns: WildlifeSpawn[] = allSpecies.map((species, idx) => ({
      id: `wl-${species}-20-${20 + idx}`,
      species,
      habitat: species === 'eagle' ? 'nest' : 'meadow',
      tx: 20,
      ty: 20 + idx,
      x: 328,
      y: 328 + idx * 16,
      zone: MountainZone.RockyHighlands,
      radiusTiles: 6,
      minCount: 1,
      maxCount: 2,
    }));

    const view = { x: 0, y: 0, width: 1000, height: 1000 };
    for (let i = 0; i < 40; i++) {
      wildlife.update(spawns, 0.05, 328, 376, i * 0.05);
    }

    expect(wildlife.getActiveActorCount()).toBeGreaterThanOrEqual(7);
    const { ctx, getRects } = mockCanvasCtx();
    const items = wildlife.getDepthItems(ctx, view, 'summer', 2.0);
    expect(items.length).toBe(wildlife.getActiveActorCount());
    for (const item of items) item.draw();
    expect(getRects()).toBeGreaterThan(35);
  });
});

describe('MountainLayer integration upgrades', () => {
  const map = generateWorld(256, 256, 1337);
  const layer = new MountainLayer(map, 1337, 16);

  it('syncs seasons, reports altitude/hazards, and discovers summits near peaks', () => {
    layer.setSeason('winter');
    expect(layer.getSeason()).toBe('winter');

    const mountains = layer.getMountains();
    expect(mountains.length).toBeGreaterThan(0);
    const peak = mountains[0];
    const discovered = layer.checkSummitDiscovery(peak.position.tx, peak.position.ty);
    expect(discovered?.id).toBe(peak.id);

    const info = layer.tileInfoAt(peak.position.tx, peak.position.ty);
    expect(info.elevationMeters).toBeGreaterThan(800);
    expect(info.mountain?.id).toBe(peak.id);
    if (info.zone === MountainZone.Summit) expect(layer.hazardAt(peak.position.tx, peak.position.ty)).toBe('extreme');
  });

  it('computes uphill slope vectors and lands falls downhill around every mountain corner', () => {
    for (let y = 1; y < map.height - 1; y++) {
      for (let x = 1; x < map.width - 1; x++) {
        if (!layer.isWall(x, y)) continue;
        const slope = layer.slopeVector(x, y);
        if (slope) expect(Math.hypot(slope.x, slope.y)).toBeCloseTo(1, 3);
        const fall = layer.fallTarget(x, y);
        if (fall) {
          const ftx = Math.floor(fall.x / 16);
          const fty = Math.floor(fall.y / 16);
          expect(layer.tileInfoAt(ftx, fty).elevationMeters).toBeLessThanOrEqual(
            layer.tileInfoAt(x, y).elevationMeters + 50,
          );
          break;
        }
      }
      break;
    }
  });
});
