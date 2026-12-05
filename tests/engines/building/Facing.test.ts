import { describe, expect, it } from 'vitest';
import { doorOf, facingOf, FACING_NAMES } from '../../../src/engines/building';
import { doorToward } from '../../../src/engines/village/NpcManager';
import { StructureManager } from '../../../src/world/Structures';

describe('cabin facing', () => {
  it('turns new village houses toward the village centre', () => {
    expect([doorToward(50, 5), doorToward(-50, 5), doorToward(5, 50), doorToward(5, -50)]).toEqual(['east', 'west', 'south', 'north']);
  });

  it('maps door sides to views', () => {
    FACING_NAMES.forEach((side, i) => expect(facingOf(side)).toBe(i));
    expect(facingOf(undefined)).toBe(0);
  });

  it('finds the door on the side the cabin faces', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const homes = new StructureManager();
      const home = homes.place('cabin', 100, 100, rotation);
      const door = doorOf(home);
      expect(homes.findNearestRestable(door.x + door.dx * 8, door.y + door.dy * 8, 28)).toBe(home);
      expect(homes.findNearestRestable(100 - door.dx * 60, 100 - 20 - door.dy * 60, 28)).toBeNull();
    }
  });
});
