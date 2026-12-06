import { describe, expect, it } from 'vitest';
import { chooseCareer, wantedWorkers } from '../../../src/engines/village/Careers';
import type { NpcCitizen } from '../../../src/engines/village/NpcTypes';

const person = (id: string, job: NpcCitizen['job'], age: number, traits: NpcCitizen['traits'] = ['kind', 'kind'], parentIds: string[] = []): NpcCitizen => ({
  id, name: id, gender: 'male', age, appearance: { skin: '', hair: '', shirt: '', trousers: '', hairStyle: 0, accessory: 0 },
  traits, job, x: 0, y: 0, homeId: null, spouseId: null, parentIds, childIds: [], hunger: 0, energy: 50,
  health: 100, action: 'idle', facing: 1, targetX: 0, targetY: 0, workTimer: 0, lastBirthDay: -99, alive: true,
});

describe('careers', () => {
  it('always returns a valid job, deterministically', () => {
    const all = [person('npc-1', 'farmer', 30), person('npc-9', 'farmer', 16, ['strong', 'brave'])];
    const a = chooseCareer(all[1], all, 5);
    expect(a).toBe(chooseCareer(all[1], all, 5));
  });
  it('fills a missing guard post for a brave, strong teenager', () => {
    const adults = [person('npc-1', 'farmer', 30), person('npc-2', 'farmer', 31), person('npc-3', 'woodcutter', 29), person('npc-4', 'trader', 33), person('npc-5', 'hunter', 35), person('npc-6', 'builder', 36)];
    const teen = person('npc-20', 'farmer', 16, ['strong', 'brave']);
    expect(chooseCareer(teen, [...adults, teen], 2)).toBe('guard');
  });
  it('wants at least one worker per job', () => {
    expect(wantedWorkers('guard', 2)).toBe(1);
  });
});
