import { describe, expect, it } from 'vitest';
import { borderDots } from '../../src/territory/BorderRenderer';
import { PLAYER_OWNER, TerritoryManager } from '../../src/territory/TerritoryManager';
import { VILLAGE_TERRITORY_RADIUS } from '../../src/engines/village/VillageNetwork';

const village = (id: string, x: number, y: number) => ({ id, name: id, centerX: x, centerY: y, houseIds: [] as string[] });
const bigView = { x: -2000, y: -2000, width: 4000, height: 4000 };

describe('borderDots', () => {
  it('draws a full ring around a lone village', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0)]);
    const dots = borderDots(t, bigView);
    const expected = (2 * Math.PI * VILLAGE_TERRITORY_RADIUS) / 6;
    expect(dots.length).toBeGreaterThan(expected * 0.95);
    expect(dots.every((d) => d.owner === 'a')).toBe(true);
    for (const d of dots) expect(Math.hypot(d.x, d.y)).toBeCloseTo(VILLAGE_TERRITORY_RADIUS, 0);
  });

  it('only returns dots inside the view', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0)]);
    const view = { x: VILLAGE_TERRITORY_RADIUS - 20, y: -30, width: 60, height: 60 };
    const dots = borderDots(t, view);
    expect(dots.length).toBeGreaterThan(0);
    for (const d of dots) {
      expect(d.x).toBeGreaterThanOrEqual(view.x - 4);
      expect(d.x).toBeLessThanOrEqual(view.x + view.width + 4);
    }
    expect(borderDots(t, { x: 5000, y: 5000, width: 100, height: 100 })).toHaveLength(0);
  });

  it('hides edges buried inside another claim of the same owner', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0)]);
    t.transfer('village:a', PLAYER_OWNER);
    const alone = borderDots(t, bigView).length;
    t.claimOutpost(VILLAGE_TERRITORY_RADIUS * 3, 0);
    const outpost = t.getClaims().find((c) => c.kind === 'outpost')!;
    t.transfer(outpost.id, PLAYER_OWNER);
    // Move a second same-owner claim so it overlaps the village edge.
    t.syncVillages([village('a', 0, 0), village('b', VILLAGE_TERRITORY_RADIUS, 0)]);
    t.transfer('village:b', PLAYER_OWNER);
    const merged = borderDots(t, bigView).length;
    const twoSeparate = alone * 2 + borderDots(new TerritoryManager([outpost]), bigView).length;
    expect(merged).toBeLessThan(twoSeparate);
  });

  it('shows a frontier between different owners', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0), village('b', VILLAGE_TERRITORY_RADIUS * 1.5, 0)]);
    const dots = borderDots(t, bigView);
    expect(dots.some((d) => d.owner === 'a')).toBe(true);
    expect(dots.some((d) => d.owner === 'b')).toBe(true);
  });
});
