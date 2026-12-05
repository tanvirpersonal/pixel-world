import { describe, expect, it } from 'vitest';
import { cragsForTile, hides } from '../../src/world/Crags';

describe('ledge rocks', () => {
  const levelAt = (x: number, y: number) => (x === 5 && y === 5 ? 1 : 0);

  it('surround a raised tile and skip flat ground', () => {
    expect(cragsForTile(5, 5, 16, levelAt)).toHaveLength(5);
    expect(cragsForTile(1, 1, 16, levelAt)).toHaveLength(0);
    expect(cragsForTile(5, 5, 16, () => 1)).toHaveLength(0);
  });

  it('fade only when the player is behind them', () => {
    const rock = { x: 100, y: 100, w: 16, h: 18, level: 1, variant: 0 };
    expect(hides(rock, 100, 94)).toBe(true);
    expect(hides(rock, 100, 108)).toBe(false);
    expect(hides(rock, 140, 94)).toBe(false);
  });
});
