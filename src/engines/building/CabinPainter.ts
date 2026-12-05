import type { Facing } from './Facing';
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

function chimney(c: Ctx, x: number): void {
  // Chimney (behind the roof)
  box(c, OUTLINE, x, 4, 9, 17);
  box(c, '#8b8f9b', x + 1, 5, 7, 16);
  for (let y = 7; y < 20; y += 3) box(c, '#676b78', x + 1 + ((y % 2) * 3), y, 4, 1);
  box(c, '#b4b8c2', x - 1, 3, 11, 3);
}

function footing(c: Ctx, variant: number): void {
  // Stone footing
  box(c, OUTLINE, 7, 40, 42, 7);
  for (let x = 8; x < 48; x += 5) {
    box(c, hash(x, variant) > 0.5 ? '#8d8a86' : '#76736f', x, 41, 4, 5);
    box(c, '#aaa6a0', x, 41, 3, 1);
  }
}

function logWalls(c: Ctx, variant: number): void {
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
}

function frontDoor(c: Ctx): void {
  // Door and doorstep
  box(c, OUTLINE, 23, 28, 11, 18);
  box(c, '#6a4229', 24, 29, 9, 17);
  for (let x = 26; x < 33; x += 3) box(c, '#4c2e1e', x, 30, 1, 16);
  box(c, '#f0c75e', 30, 37, 2, 2);
  box(c, OUTLINE, 20, 45, 17, 4);
  box(c, '#a8a29a', 21, 45, 15, 2);
  box(c, '#7d7871', 21, 47, 15, 1);
}

function frontRoof(c: Ctx, variant: number): void {
  const roof = ROOFS[variant % ROOFS.length];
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
}

function seasonDressing(c: Ctx, variant: number, season: Season, chimneyX: number): void {
  // Season dressing
  if (season === 'winter') {
    for (let x = 17; x < 39; x++) box(c, '#f4f8fb', x, 5, 1, 2 + Math.floor(hash(x, 1, variant) * 3));
    for (let x = 3; x < 53; x++) box(c, '#e4edf3', x, 24, 1, 2 + Math.floor(hash(x, 2, variant) * 2));
    box(c, '#f4f8fb', chimneyX - 1, 2, 11, 2);
  } else {
    for (let i = 0; i < 16; i++) {
      const x = 7 + Math.floor(hash(i, 7, variant) * 15), y = 18 + Math.floor(hash(i, 9, variant) * 7);
      box(c, season === 'autumn' ? '#c9862f' : '#6f9a4a', x, y, 2, 1); // moss or fallen leaves
    }
  }
}

function barrel(c: Ctx, x: number): void {
  box(c, OUTLINE, x, 36, 8, 11);
  box(c, '#8a5c38', x + 1, 37, 6, 9);
  box(c, '#4f545f', x + 1, 39, 6, 1);
  box(c, '#4f545f', x + 1, 43, 6, 1);
}

/** Back wall: no door, one shuttered window and a firewood stack. */
function paintBack(c: Ctx, variant: number, season: Season): void {
  chimney(c, 10);
  footing(c, variant);
  logWalls(c, variant);
  window_(c, 24, 29);
  for (const x of [20, 33]) { box(c, OUTLINE, x, 28, 4, 10); box(c, '#5f7a55', x + 1, 29, 2, 8); }
  frontRoof(c, variant);
  seasonDressing(c, variant, season, 10);
  box(c, OUTLINE, 35, 37, 14, 10);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4 - (row === 0 ? 1 : 0); i++) {
      const x = 36 + i * 3 + (row === 0 ? 2 : 0), y = 38 + row * 3;
      box(c, '#7d5233', x, y, 3, 3);
      box(c, '#d3a56c', x + 1, y + 1, 1, 1);
    }
  }
}

/** Gable end with the door and porch on the east side. West is this view mirrored. */
function paintSide(c: Ctx, variant: number, season: Season): void {
  const roof = ROOFS[variant % ROOFS.length];
  chimney(c, 11);
  box(c, OUTLINE, 7, 40, 38, 7);
  for (let x = 8; x < 44; x += 5) { box(c, hash(x, variant) > 0.5 ? '#8d8a86' : '#76736f', x, 41, 4, 5); box(c, '#aaa6a0', x, 41, 3, 1); }
  box(c, OUTLINE, 8, 24, 36, 17);
  for (let y = 25; y < 41; y += 4) {
    box(c, '#8a5a38', 9, y, 34, 3);
    box(c, '#a97449', 9, y, 34, 1);
    box(c, '#653f28', 9, y + 2, 34, 1);
    box(c, OUTLINE, 6, y - 1, 4, 5); box(c, '#c8945f', 7, y, 2, 2);
  }
  // Plank gable under two shingled slopes
  for (let y = 7; y < 26; y++) {
    const half = Math.round((y - 6) * 0.95);
    for (let x = 26 - half; x < 26 + half; x++) box(c, x % 5 === 0 ? '#6c442b' : '#9d6b44', x, y, 1, 1);
  }
  for (let y = 4; y < 29; y++) {
    const half = Math.round((y - 3) * 0.95);
    for (const x of [26 - half - 4, 26 + half - 2]) {
      box(c, OUTLINE, x - 1, y, 8, 1);
      box(c, y % 3 === 0 ? roof[2] : x < 26 ? roof[0] : roof[1], x, y, 6, 1);
    }
  }
  box(c, OUTLINE, 22, 3, 8, 4); box(c, roof[0], 23, 4, 6, 2);
  window_(c, 22, 15);
  window_(c, 13, 29);
  // Side porch: awning, post, door seen at an angle and a step reaching outward
  box(c, OUTLINE, 34, 28, 9, 18); box(c, '#6a4229', 35, 29, 7, 17);
  box(c, '#4c2e1e', 38, 30, 1, 16); box(c, '#f0c75e', 36, 38, 2, 2);
  box(c, OUTLINE, 43, 28, 12, 18); box(c, 'rgba(35,20,16,0.55)', 43, 29, 11, 17);
  box(c, '#6a4229', 44, 30, 4, 16); box(c, '#8a5c38', 52, 29, 2, 17);
  for (let i = 0; i < 6; i++) { box(c, OUTLINE, 41, 23 + i, 15, 1); box(c, i % 3 === 2 ? roof[2] : roof[1], 42, 23 + i, 13 + (i >> 2), 1); }
  box(c, OUTLINE, 42, 45, 14, 4); box(c, '#a8a29a', 43, 45, 13, 2); box(c, '#7d7871', 43, 47, 13, 1);
  if (season === 'winter') {
    for (let y = 4; y < 27; y += 2) { const half = Math.round((y - 3) * 0.95); box(c, '#f4f8fb', 26 - half - 4, y, 4, 2); box(c, '#e4edf3', 26 + half, y, 4, 2); }
    box(c, '#f4f8fb', 10, 2, 11, 2); box(c, '#f4f8fb', 42, 22, 13, 2);
  }
  barrel(c, 1);
}

/** Paints a log cabin as seen from the south, with its door on the given side. */
export function paintCabin(c: Ctx, variant: number, season: Season, facing: Facing = 0): void {
  if (facing === 2) {
    paintBack(c, variant, season);
  } else if (facing === 1 || facing === 3) {
    c.save();
    if (facing === 1) { c.translate(CABIN_W, 0); c.scale(-1, 1); }
    paintSide(c, variant, season);
    c.restore();
  } else {
    chimney(c, 37);
    footing(c, variant);
    logWalls(c, variant);
    frontDoor(c);
    window_(c, 12, 29);
    window_(c, 37, 29);
    frontRoof(c, variant);
    seasonDressing(c, variant, season, 37);
    barrel(c, 48);
  }
}

const sprites = new Map<string, HTMLCanvasElement>();

/** Cached sprite shared by player-built cabins and village houses. */
export function cabinSprite(variant: number, season: Season, facing: Facing): HTMLCanvasElement {
  const key = `${variant}:${season}:${facing}`;
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = CABIN_W; canvas.height = CABIN_H;
    paintCabin(canvas.getContext('2d')!, variant, season, facing);
    sprites.set(key, canvas);
  }
  return canvas;
}

/** Left edge of the chimney within the sprite, for smoke. */
export const chimneyOffset = (facing: Facing): number => (facing === 0 ? 40 : facing === 2 ? 13 : facing === 3 ? 14 : CABIN_W - 18);
