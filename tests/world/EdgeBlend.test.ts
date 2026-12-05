import { describe, expect, it } from 'vitest';
import { spillsFor } from '../../src/world/EdgeBlend';

describe('ground transitions', () => {
  const rankAt = (x: number) => (x < 0 ? -1 : x < 5 ? 0 : 2);

  it('spills only from the higher block into the lower one, inside the tile', () => {
    const spills = spillsFor(4, 3, 16, rankAt);
    expect(spills.length).toBeGreaterThan(0);
    for (const s of spills) {
      expect(s.nx).toBe(5);
      for (const [x, y, w, h] of s.rects) {
        expect(x >= 0 && y >= 0 && x + w <= 16 && y + h <= 16).toBe(true);
      }
    }
    expect(spillsFor(5, 3, 16, rankAt)).toHaveLength(0);
  });

  it('is irregular and leaves water alone', () => {
    const widths = new Set(spillsFor(4, 3, 16, rankAt)[0].rects.map((r) => r[2]));
    expect(widths.size).toBeGreaterThan(1);
    expect(spillsFor(-1, 3, 16, rankAt)).toHaveLength(0);
  });
});
