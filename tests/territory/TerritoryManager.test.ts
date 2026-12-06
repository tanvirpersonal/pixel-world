import { describe, expect, it } from 'vitest';
import { PLAYER_OWNER, TerritoryManager } from '../../src/territory/TerritoryManager';
import { OUTPOST_TERRITORY_RADIUS, VILLAGE_TERRITORY_RADIUS } from '../../src/engines/village/VillageNetwork';

const village = (id: string, x: number, y: number, houses = 4) => ({
  id, name: id, centerX: x, centerY: y, houseIds: Array.from({ length: houses }, (_, i) => `h${i}`),
});

describe('TerritoryManager', () => {
  it('gives each village its own land and leaves the rest neutral', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0)]);
    expect(t.ownerAt(10, 10)).toBe('a');
    expect(t.ownerAt(VILLAGE_TERRITORY_RADIUS + 41, 0)).toBeNull();
  });

  it('grows a village claim with its houses but keeps the owner', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0, 2)]);
    t.transfer('village:a', PLAYER_OWNER);
    t.syncVillages([village('a', 0, 0, 8)]);
    const c = t.getClaim('village:a')!;
    expect(c.radius).toBe(VILLAGE_TERRITORY_RADIUS + 80);
    expect(c.owner).toBe(PLAYER_OWNER);
  });

  it('claims neutral land but refuses occupied or repeated claims', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0)]);
    const far = VILLAGE_TERRITORY_RADIUS * 3;
    const ok = t.claimOutpost(far, 0);
    expect(ok.ok).toBe(true);
    expect(t.ownerAt(far + 5, 0)).toBe(PLAYER_OWNER);
    expect(t.claimOutpost(far, 0)).toEqual({ ok: false, reason: 'exists' });
    expect(t.claimOutpost(20, 20)).toEqual({ ok: false, reason: 'occupied' });
  });

  it('transfers a claim on conquest and tracks who owns what', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0), village('b', 1000, 0)]);
    expect(t.transfer('village:b', PLAYER_OWNER)).toBe(true);
    expect(t.transfer('village:b', PLAYER_OWNER)).toBe(false);
    expect(t.transfer('missing', PLAYER_OWNER)).toBe(false);
    expect(t.ownerAt(1000, 0)).toBe(PLAYER_OWNER);
    expect(t.claimsOf(PLAYER_OWNER).map((c) => c.id)).toEqual(['village:b']);
    expect(t.claimsOf('a')).toHaveLength(1);
  });

  it('turns player cabins into outposts and drops them when the cabin is removed', () => {
    const t = new TerritoryManager();
    const far = VILLAGE_TERRITORY_RADIUS * 4;
    t.syncVillages([village('a', 0, 0)]);
    t.syncOutposts([{ kind: 'cabin', x: far, y: 0 }, { kind: 'campfire', x: far * 2, y: 0 }]);
    expect(t.claimsOf(PLAYER_OWNER)).toHaveLength(1);
    expect(t.claimsOf(PLAYER_OWNER)[0].radius).toBe(OUTPOST_TERRITORY_RADIUS);
    t.syncOutposts([]);
    expect(t.claimsOf(PLAYER_OWNER)).toHaveLength(0);
  });

  it('does not create an outpost for a cabin inside another village', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0)]);
    t.syncOutposts([{ kind: 'cabin', x: 30, y: 30 }]);
    expect(t.claimsOf(PLAYER_OWNER)).toHaveLength(0);
  });

  it('finds borders only where ownership changes', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0, 0)]);
    const r = VILLAGE_TERRITORY_RADIUS;
    expect(t.isBorder(0, 0, 8)).toBe(false);
    expect(t.isBorder(r - 2, 0, 8)).toBe(true);
    expect(t.isBorder(r * 2, 0, 8)).toBe(false);
  });

  it('survives a save and load round trip', () => {
    const t = new TerritoryManager();
    t.syncVillages([village('a', 0, 0), village('b', 1000, 0)]);
    t.transfer('village:b', PLAYER_OWNER);
    const copy = new TerritoryManager(JSON.parse(JSON.stringify(t.serialize())));
    expect(copy.serialize()).toEqual(t.serialize());
    expect(copy.ownerAt(1000, 0)).toBe(PLAYER_OWNER);
  });
});
