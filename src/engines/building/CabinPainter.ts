import { hash } from './Noise';
import type { Season } from './Ground';

/** Sprite size; the anchor (door sill centre) sits at (CABIN_AX, CABIN_AY). */
export const CABIN_W = 56;
export const CABIN_H = 52;
export const CABIN_AX = 28;
export const CABIN_AY = 46;
export const CABIN_VARIANTS = 4;

const ROOFS = [
  ['#c8684c', '#a94e3b', '#833a31'],
  ['#6f8f8a', '#55716f', '#3d5356'],
  ['#c19a52', '#a07b3c', '#765a2f'],
  ['#8f6f8c', '#725670', '#523d54'],
] as const;
const OUTLINE = '#2a1d1a';

type Ctx = CanvasRenderingContext2D;
const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };

function window_(c: Ctx, x: number, y: number): void {
  box(c, OUTLINE, x - 1, y - 1, 10, 10);
  box(c, '#caa06a', x, y, 8, 8);
  box(c, '#ffd677', x + 1, y + 1, 6, 6);
  box(c, '#fff0b8', x + 1, y + 1, 3, 2);
  box(c, '#7a5434', x + 4, y + 1, 1, 6);
  box(c, '#7a5434', x + 1, y + 4, 6, 1);
  // Flower box
  box(c, '#5d3d27', x - 1, y + 9, 10, 3);
  for (let i = 0; i < 4; i++) {
    box(c, '#4f8a3a', x + i * 2, y + 8, 2, 1);
    box(c, i % 2 ? '#f2d15c' : '#e57a86', x + i * 2, y + 7, 1, 1);
  }
}

/** Paints a log cabin with a stone footing, shingled gable roof and chimney. */
export function paintCabin(c: Ctx, variant: number, season: Season): void {
  const roof = ROOFS[variant % ROOFS.length];

  // Chimney (behind the roof)
  box(c, OUTLINE, 37, 4, 9, 17);
  box(c, '#8b8f9b', 38, 5, 7, 16);
  for (let y = 7; y < 20; y += 3) box(c, '#676b78', 38 + ((y % 2) * 3), y, 4, 1);
  box(c, '#b4b8c2', 36, 3, 11, 3);

  // Stone footing
  box(c, OUTLINE, 7, 40, 42, 7);
  for (let x = 8; x < 48; x += 5) {
    box(c, hash(x, variant) > 0.5 ? '#8d8a86' : '#76736f', x, 41, 4, 5);
    box(c, '#aaa6a0', x, 41, 3, 1);
  }

  // Log walls with lit tops, shaded undersides and notched corners
  box(c, OUTLINE, 8, 22, 40, 19);
  for (let y = 23; y < 41; y += 4) {
    box(c, '#93613c', 9, y, 38, 3);
    box(c, '#b37c4e', 9, y, 38, 1);
    box(c, '#6c442b', 9, y + 2, 38, 1);
    for (let x = 12; x < 45; x += 7) if (hash(x, y, variant) > 0.45) box(c, '#7a4d30', x, y + 1, 3, 1);
    for (const x of [6, 46]) {
      box(c, OUTLINE, x, y - 1, 4, 5);
      box(c, '#c8945f', x + 1, y, 2, 2);
    }
  }
  box(c, 'rgba(30,16,14,0.45)', 9, 23, 38, 3); // eave shadow

  // Door and doorstep
  box(c, OUTLINE, 23, 28, 11, 18);
  box(c, '#6a4229', 24, 29, 9, 17);
  for (let x = 26; x < 33; x += 3) box(c, '#4c2e1e', x, 30, 1, 16);
  box(c, '#f0c75e', 30, 37, 2, 2);
  box(c, OUTLINE, 20, 45, 17, 4);
  box(c, '#a8a29a', 21, 45, 15, 2);
  box(c, '#7d7871', 21, 47, 15, 1);

  window_(c, 12, 29);
  window_(c, 37, 29);

  // Roof: rows of staggered shingles, narrowing toward the ridge
  for (let row = 0; row < 18; row++) {
    const y = 25 - row;
    const inset = Math.round(row * 0.78);
    const x0 = 3 + inset, x1 = 53 - inset;
    box(c, OUTLINE, x0 - 1, y, x1 - x0 + 2, 1);
    for (let x = x0; x < x1; x++) {
      const course = Math.floor(row / 3);
      const seam = row % 3 === 0 || (x + course * 3) % 6 === 0;
      const tone = seam ? 2 : hash(Math.floor((x + course * 3) / 6), course, variant) > 0.55 ? 0 : 1;
      box(c, roof[tone], x, y, 1, 1);
    }
    box(c, 'rgba(255,240,210,0.16)', x0, y, Math.max(0, 28 - x0), 1); // light from the left
  }
  box(c, OUTLINE, 16, 6, 24, 3);
  box(c, roof[0], 17, 7, 22, 1);
  box(c, OUTLINE, 2, 26, 52, 2);

  // Season dressing
  if (season === 'winter') {
    for (let x = 17; x < 39; x++) box(c, '#f4f8fb', x, 5, 1, 2 + Math.floor(hash(x, 1, variant) * 3));
    for (let x = 3; x < 53; x++) box(c, '#e4edf3', x, 24, 1, 2 + Math.floor(hash(x, 2, variant) * 2));
    box(c, '#f4f8fb', 36, 2, 11, 2);
  } else {
    for (let i = 0; i < 16; i++) {
      const x = 7 + Math.floor(hash(i, 7, variant) * 15), y = 18 + Math.floor(hash(i, 9, variant) * 7);
      box(c, season === 'autumn' ? '#c9862f' : '#6f9a4a', x, y, 2, 1); // moss or fallen leaves
    }
  }

  // Barrel beside the wall
  box(c, OUTLINE, 48, 36, 8, 11);
  box(c, '#8a5c38', 49, 37, 6, 9);
  box(c, '#4f545f', 49, 39, 6, 1);
  box(c, '#4f545f', 49, 43, 6, 1);
}
