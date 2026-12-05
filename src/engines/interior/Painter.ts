import { ROOM_H, ROOM_W, WALL_H, type Furniture } from './Layout';

type Ctx = CanvasRenderingContext2D;
const LINE = '#2a1b16';
const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const framed = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { box(c, LINE, x - 1, y - 1, w + 2, h + 2); box(c, color, x, y, w, h); };

function glow(c: Ctx, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Floor, log walls, window, rug and doorway. `night` is 0 (day) to 1. */
export function paintShell(c: Ctx, night: number): void {
  box(c, LINE, -4, -4, ROOM_W + 8, ROOM_H + 8);
  for (let y = WALL_H, row = 0; y < ROOM_H; y += 8, row++) {
    box(c, row % 2 ? '#8c6241' : '#956a47', 0, y, ROOM_W, 8);
    box(c, '#6d4a31', 0, y + 7, ROOM_W, 1);
    for (let x = (row * 23) % 41; x < ROOM_W; x += 41) box(c, '#6d4a31', x, y, 1, 7);
  }
  for (let y = 0; y < WALL_H; y += 8) {
    box(c, '#7c5135', 0, y, ROOM_W, 8);
    box(c, '#9c6c47', 0, y + 1, ROOM_W, 2);
    box(c, '#4e3122', 0, y + 6, ROOM_W, 2);
  }
  box(c, 'rgba(25,12,8,0.35)', 0, WALL_H, ROOM_W, 5);
  box(c, '#4e3122', 0, WALL_H, 4, ROOM_H - WALL_H);
  box(c, '#4e3122', ROOM_W - 4, WALL_H, 4, ROOM_H - WALL_H);

  // Window with curtains; sky follows the time of day
  for (const x of [16, 176]) {
    framed(c, '#caa06a', x, 10, 20, 20);
    box(c, night > 0.5 ? '#1b2748' : '#9fd4ee', x + 2, 12, 16, 16);
    box(c, night > 0.5 ? '#f4f0d0' : '#ffffff', x + 5, 15, night > 0.5 ? 2 : 6, 2);
    box(c, '#caa06a', x + 9, 12, 2, 16);
    box(c, '#a8423c', x - 3, 9, 5, 22);
    box(c, '#a8423c', x + 18, 9, 5, 22);
  }
  // Framed painting and hanging herbs
  framed(c, '#5f8f6a', 140, 12, 22, 14);
  box(c, '#9fd4ee', 140, 12, 22, 6);
  box(c, '#e8d27a', 156, 14, 3, 3);
  for (let i = 0; i < 4; i++) { box(c, '#c9a24b', 58 + i * 7, 8, 1, 6); box(c, i % 2 ? '#7a9a4a' : '#b06a52', 56 + i * 7, 14, 5, 6); }
  // Rug
  framed(c, '#8f3b3a', 80, 82, 56, 42);
  box(c, '#d6b877', 83, 85, 50, 36);
  box(c, '#8f3b3a', 86, 88, 44, 30);
  for (let i = 0; i < 4; i++) box(c, '#d6b877', 103 - i * 4, 94 + i * 3, 10 + i * 8, 2);
  // Doorway and mat
  box(c, '#1c110d', 92, ROOM_H - 4, 24, 8);
  box(c, '#b39458', 94, ROOM_H - 11, 20, 6);
}

export function paintFurniture(c: Ctx, f: Furniture, time: number): void {
  const { x, y, w, h } = f;
  if (f.kind === 'door') return;
  box(c, 'rgba(20,10,6,0.28)', x + 2, y + h - 1, w, 4);
  if (f.kind === 'bed') {
    framed(c, '#6a4229', x, y, w, h);
    box(c, '#ede6d6', x + 3, y + 5, w - 6, h - 9);
    framed(c, '#fffaf0', x + 7, y + 7, w - 14, 9);
    box(c, '#3f6f8f', x + 3, y + 20, w - 6, h - 24);
    box(c, '#6c9cb8', x + 3, y + 20, w - 6, 4);
    for (let i = x + 6; i < x + w - 6; i += 8) box(c, '#d6b877', i, y + 29, 3, 3);
  } else if (f.kind === 'bookshelf') {
    framed(c, '#6a4229', x, y - 12, w, h + 12);
    for (const sy of [y - 9, y + 2, y + 12]) {
      for (let i = 0; i < 8; i++) box(c, ['#a8423c', '#4f7d5a', '#d6b877', '#486a9a'][(i + sy) & 3], x + 2 + i * 3.4, sy + (i % 3 === 0 ? 1 : 0), 3, 8);
      box(c, '#3f271a', x, sy + 8, w, 2);
    }
  } else if (f.kind === 'fireplace') {
    framed(c, '#85828a', x, y - 14, w, h + 14);
    for (let sy = y - 14; sy < y + h; sy += 6) box(c, '#66636c', x, sy, w, 1);
    framed(c, '#a9764c', x - 3, y - 4, w + 6, 4);
    box(c, '#170d0b', x + 6, y + 4, w - 12, h - 4);
    for (let i = 0; i < w - 16; i += 2) {
      const flame = Math.round(7 + Math.sin(time * 10 + i) * 3);
      box(c, '#e8541f', x + 8 + i, y + h - 2 - flame, 2, flame);
      box(c, '#ffc24a', x + 8 + i, y + h - 2 - Math.max(2, flame - 5), 2, Math.max(2, flame - 5));
    }
    box(c, '#5c3b24', x + 7, y + h - 3, w - 14, 3);
    glow(c, x + w / 2, y + h, 52, '255,150,60', 0.2 + Math.sin(time * 8) * 0.03);
  } else if (f.kind === 'workbench') {
    framed(c, '#a9764c', x, y, w, 8);
    box(c, '#c8945f', x, y, w, 2);
    for (const lx of [x + 2, x + w - 5]) framed(c, '#6a4229', lx, y + 9, 3, h - 9);
    box(c, '#a7afbd', x + 5, y - 3, 10, 3); box(c, '#6a4229', x + 15, y - 2, 6, 2);
    box(c, '#6c7482', x + 25, y - 6, 7, 4); box(c, '#6a4229', x + 28, y - 2, 2, 4);
  } else if (f.kind === 'chest') {
    framed(c, '#8a5c38', x, y, w, h);
    box(c, '#b07c4c', x, y, w, 6);
    box(c, LINE, x, y + 6, w, 1);
    for (const bx of [x + 3, x + w - 5]) box(c, '#5a606c', bx, y, 2, h);
    box(c, '#f0c75e', x + w / 2 - 2, y + 5, 4, 5);
  } else {
    for (const sx of [x - 9, x + w + 2]) { framed(c, '#6a4229', sx, y + 6, 7, 8); box(c, '#a9764c', sx, y + 6, 7, 3); }
    framed(c, '#a9764c', x, y, w, h - 6);
    box(c, '#c8945f', x, y, w, 3);
    for (const lx of [x + 3, x + w - 6]) box(c, '#6a4229', lx, y + h - 5, 3, 5);
    framed(c, '#d9a457', x + 6, y + 4, 11, 6);
    box(c, '#f0c880', x + 8, y + 5, 7, 2);
    framed(c, '#a8423c', x + 23, y + 3, 4, 7);
    box(c, '#fff0a8', x + 31, y + 1 + (Math.floor(time * 7) % 2), 2, 3); box(c, '#ede6d6', x + 31, y + 4, 2, 5);
  }
}

/** Evening dimming with a hanging lantern pool of light. */
export function paintLight(c: Ctx, night: number): void {
  if (night > 0.02) box(c, `rgba(12,10,36,${(night * 0.34).toFixed(2)})`, 0, 0, ROOM_W, ROOM_H);
  glow(c, ROOM_W / 2, 76, 78, '255,214,140', 0.1 + night * 0.14);
}
