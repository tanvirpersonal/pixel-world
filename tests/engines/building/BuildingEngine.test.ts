import { describe, expect, it } from 'vitest';
import { cabinVariant, roadPixel } from '../../../src/engines/building';

describe('building engine', () => {
  it('gives each site a stable cabin variant', () => {
    for (const [x, y] of [[0, 0], [-400, 91], [1234, -77]]) {
      const v = cabinVariant(x, y);
      expect(v).toBe(cabinVariant(x, y));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(4);
    }
  });

  it('fills the centre, opens toward neighbours and fades out on closed sides', () => {
    expect(['bed', 'rut']).toContain(roadPixel(8, 8, 0, 0, 0, 16));
    for (let y = 0; y < 16; y++) expect(roadPixel(15, 8, 0, 0, 2, 16)).not.toBe('none');
    expect(roadPixel(8, -8, 0, 0, 2, 16)).toBe('none');
    expect(roadPixel(-5, -5, -1, -1, 5, 16)).toBe(roadPixel(-5, -5, -1, -1, 5, 16));
  });
});
