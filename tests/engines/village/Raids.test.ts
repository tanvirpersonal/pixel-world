import { describe, expect, it } from 'vitest';
import { RAID_TIMEOUT, shouldRaid, spawnRaid, stepRaid } from '../../../src/engines/village/Raids';
import type { NpcCitizen } from '../../../src/engines/village/NpcTypes';

const citizen = (id: string, job: NpcCitizen['job'], x: number, y: number): NpcCitizen => ({
  id, name: id, gender: 'male', age: 30, appearance: { skin: '', hair: '', shirt: '', trousers: '', hairStyle: 0, accessory: 0 },
  traits: ['kind', 'kind'], job, x, y, homeId: null, spouseId: null, parentIds: [], childIds: [], hunger: 10, energy: 80,
  health: 100, action: 'idle', facing: 1, targetX: x, targetY: y, workTimer: 0, lastBirthDay: -99, alive: true,
});

describe('village raids', () => {
  it('never raids early or back to back', () => {
    const c = [citizen('a', 'farmer', 0, 0)];
    for (let d = 0; d < 4; d++) expect(shouldRaid(1, d, -99, c)).toBe(false);
    for (let d = 5; d < 7; d++) expect(shouldRaid(1, d, 4, c)).toBe(false);
  });
  it('is deterministic and eventually happens', () => {
    const c = [citizen('a', 'farmer', 0, 0)];
    const days = Array.from({ length: 40 }, (_, i) => i + 4).filter((d) => shouldRaid(9, d, -99, c));
    expect(days.length).toBeGreaterThan(0);
    expect(days).toEqual(Array.from({ length: 40 }, (_, i) => i + 4).filter((d) => shouldRaid(9, d, -99, c)));
  });
  it('guards defeat a small raid', () => {
    const guards = [citizen('g1', 'guard', 0, 0), citizen('g2', 'guard', 6, 0), citizen('g3', 'guard', -6, 0)];
    const raid = spawnRaid(3, 4, 0, 0, guards);
    let outcome = null;
    for (let t = 0; t < RAID_TIMEOUT * 10 && !outcome; t++) outcome = stepRaid(raid, 0.1, guards, () => false);
    expect(outcome).toBe('won');
    expect(guards.some((g) => g.alive)).toBe(true);
  });
  it('undefended villagers can be hurt, but those indoors are safe', () => {
    const farmer = citizen('f', 'farmer', 0, 0);
    const raid = spawnRaid(3, 4, 0, 0, [farmer]);
    for (let t = 0; t < 1200; t++) stepRaid(raid, 0.1, [farmer], () => true);
    expect(farmer.health).toBe(100);
    for (let t = 0; t < 1200; t++) stepRaid(raid, 0.1, [farmer], () => false);
    expect(farmer.health).toBeLessThan(100);
  });
  it('ends as lost when the timeout passes', () => {
    const farmer = citizen('f', 'farmer', 0, 0);
    const raid = spawnRaid(3, 4, 0, 0, [farmer]);
    expect(stepRaid(raid, RAID_TIMEOUT + 1, [farmer], () => true)).toBe('lost');
  });
});
