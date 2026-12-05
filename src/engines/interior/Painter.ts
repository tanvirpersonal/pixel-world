import { ROOM_H, ROOM_W, WALL_H, type Furniture } from './Layout';

type Ctx = CanvasRenderingContext2D;
const LINE = '#2a1b16';
const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const framed = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { box(c, LINE, x - 1, y - 1, w + 2, h + 2); box(c, color, x, y, w, h); };

function glow(c: Ctx, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.55, `rgba(${rgb},${(alpha * 0.4).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Floor, log walls, windows, sunlit beams, rug, decor and doorway. `night` is 0 (day) to 1. */
export function paintShell(c: Ctx, night: number): void {
  // Outer timber frame & deep cabin shadow
  box(c, '#160d09', -6, -6, ROOM_W + 12, ROOM_H + 12);
  box(c, LINE, -4, -4, ROOM_W + 8, ROOM_H + 8);
  box(c, '#593822', -3, -3, ROOM_W + 6, ROOM_H + 6);
  box(c, LINE, -1, -1, ROOM_W + 2, ROOM_H + 2);

  // 1. Rich wooden plank floor with alternating plank shades, edge highlights & wood grain
  const plankColors = ['#8c6241', '#956a47', '#82593a', '#9c704c'];
  for (let y = WALL_H, row = 0; y < ROOM_H; y += 8, row++) {
    box(c, plankColors[row % plankColors.length], 0, y, ROOM_W, 8);
    // Subtle top bevel highlight on each plank
    box(c, 'rgba(255,226,184,0.12)', 0, y, ROOM_W, 1);
    // Plank groove shadow
    box(c, '#634129', 0, y + 7, ROOM_W, 1);

    // Staggered vertical board joints & subtle wood grain streaks
    for (let x = (row * 29) % 44; x < ROOM_W; x += 44) {
      box(c, '#5c3c24', x, y, 1, 7);
      box(c, 'rgba(255,226,184,0.1)', x + 1, y + 1, 1, 5);
    }
    for (let gx = (row * 17 + 9) % 38; gx < ROOM_W - 10; gx += 38) {
      box(c, 'rgba(72,44,26,0.28)', gx, y + 3, 7, 1);
      if ((gx + row) % 3 === 0) box(c, '#5c3c24', gx + 9, y + 4, 2, 1);
    }
  }

  // 2. Stacked rounded timber log back wall with chinking, vertical beams & baseboard
  for (let y = 0, idx = 0; y < WALL_H; y += 8, idx++) {
    box(c, idx % 2 === 0 ? '#7c5135' : '#734a2f', 0, y, ROOM_W, 8);
    // Rounded log highlight & upper specular ridge
    box(c, '#9c6c47', 0, y + 1, ROOM_W, 2);
    box(c, '#b37f57', 0, y + 1, ROOM_W, 1);
    // Mortar/chinking groove between logs
    box(c, '#3d2417', 0, y + 6, ROOM_W, 2);
    box(c, '#5e4c3e', 0, y + 6, ROOM_W, 1);
  }

  // Vertical corner & structural wall timber posts
  for (const px of [0, 44, 126, ROOM_W - 5]) {
    box(c, '#3d2417', px, 0, 5, WALL_H);
    box(c, '#6b442b', px + 1, 0, 2, WALL_H);
  }

  // Wainscoting baseboard molding at wall-to-floor seam
  box(c, '#3b2215', 0, WALL_H - 3, ROOM_W, 3);
  box(c, '#8c5c3a', 0, WALL_H - 3, ROOM_W, 1);

  // Ambient occlusion shadows under back wall and side walls
  box(c, 'rgba(20,10,6,0.42)', 0, WALL_H, ROOM_W, 4);
  box(c, 'rgba(20,10,6,0.2)', 0, WALL_H + 4, ROOM_W, 4);
  box(c, '#4e3122', 0, WALL_H, 4, ROOM_H - WALL_H);
  box(c, '#6e4732', 3, WALL_H, 1, ROOM_H - WALL_H);
  box(c, '#4e3122', ROOM_W - 4, WALL_H, 4, ROOM_H - WALL_H);
  box(c, '#6e4732', ROOM_W - 4, WALL_H, 1, ROOM_H - WALL_H);

  // 3. Windows with curtains, distant pine hills, day/night sky & angled sunbeams
  for (const x of [16, 176]) {
    // Sunbeam cast onto floor during daytime
    if (night < 0.7) {
      const beamAlpha = ((1 - night) * 0.14).toFixed(3);
      const beam = c.createLinearGradient(0, WALL_H, 0, WALL_H + 38);
      beam.addColorStop(0, `rgba(255,244,196,${beamAlpha})`);
      beam.addColorStop(1, 'rgba(255,244,196,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(x + 1, WALL_H);
      c.lineTo(x + 19, WALL_H);
      c.lineTo(x + 25, WALL_H + 38);
      c.lineTo(x - 5, WALL_H + 38);
      c.closePath();
      c.fill();
    }

    // Window frame & sill
    framed(c, '#caa06a', x, 10, 20, 20);
    box(c, night > 0.5 ? '#162040' : '#8ecae6', x + 2, 12, 16, 16);
    // Distant pine silhouette inside pane
    box(c, night > 0.5 ? '#0e172a' : '#4a7c59', x + 2, 23, 16, 5);
    box(c, night > 0.5 ? '#0e172a' : '#3b6648', x + 5, 20, 4, 4);
    box(c, night > 0.5 ? '#0e172a' : '#3b6648', x + 12, 21, 4, 3);
    // Moon/stars or sunlit cloud & glass glint
    if (night > 0.5) {
      box(c, '#f4f0d0', x + 5, 14, 2, 2);
      box(c, '#ffffff', x + 13, 16, 1, 1);
    } else {
      box(c, '#ffffff', x + 4, 14, 6, 2);
      box(c, 'rgba(255,255,255,0.45)', x + 3, 13, 2, 12);
    }
    // Mullion crossbars
    box(c, '#caa06a', x + 9, 12, 2, 16);
    box(c, '#caa06a', x + 2, 19, 16, 2);
    // Window sill
    framed(c, '#b38652', x - 2, 30, 24, 3);
    // Draped crimson curtains with gold tiebacks
    framed(c, '#a8423c', x - 3, 9, 5, 22);
    box(c, '#c9564f', x - 2, 10, 1, 20);
    box(c, '#e8c468', x - 3, 21, 5, 2);
    framed(c, '#a8423c', x + 18, 9, 5, 22);
    box(c, '#c9564f', x + 19, 10, 1, 20);
    box(c, '#e8c468', x + 18, 21, 5, 2);
  }

  // 4. Framed mountain landscape painting, wall shelf & hanging dried herbs
  framed(c, '#8a5c38', 138, 10, 26, 18);
  box(c, '#9fd4ee', 140, 12, 22, 14);
  // Mountain peaks & pine foreground in painting
  box(c, '#6b7d96', 143, 17, 8, 6);
  box(c, '#8598b2', 145, 15, 4, 4);
  box(c, '#4b7a56', 140, 21, 22, 5);
  box(c, '#f4d35e', 156, 14, 3, 3);

  // Hanging dried herbs & garlic braid
  for (let i = 0; i < 4; i++) {
    box(c, '#c9a24b', 58 + i * 7, 7, 1, 6);
    box(c, i % 2 ? '#6e9442' : '#b8684c', 56 + i * 7, 13, 5, 6);
    box(c, i % 2 ? '#8cb558' : '#d48266', 57 + i * 7, 14, 2, 4);
  }

  // 5. Woven patterned cabin rug with fringe tassels
  box(c, 'rgba(20,10,6,0.24)', 81, 84, 56, 41);
  // Tassel fringes on left & right edges
  for (let fy = 84; fy <= 122; fy += 3) {
    box(c, '#ead7b7', 78, fy, 2, 2);
    box(c, '#ead7b7', 136, fy, 2, 2);
  }
  framed(c, '#8f3b3a', 80, 82, 56, 42);
  box(c, '#d6b877', 83, 85, 50, 36);
  box(c, '#2b4554', 86, 88, 44, 30);
  box(c, '#8f3b3a', 89, 91, 38, 24);
  for (let i = 0; i < 4; i++) {
    box(c, '#e6c882', 104 - i * 4, 96 + i * 3, 8 + i * 8, 2);
  }

  // 6. Cozy potted fern in the front-left corner & rustic barrel in front-right
  // Potted fern (x=10..22, y=132..148) - clear of spawn & table
  box(c, 'rgba(20,10,6,0.28)', 11, 146, 12, 3);
  framed(c, '#b55638', 12, 139, 10, 8);
  box(c, '#cf6b4c', 11, 138, 12, 2);
  box(c, '#2d6a3e', 9, 133, 16, 5);
  box(c, '#439458', 11, 130, 12, 5);
  box(c, '#63b876', 13, 128, 8, 3);

  // Corner storage barrel (x=182..196, y=130..148) - clear of chest & spawn
  box(c, 'rgba(20,10,6,0.28)', 183, 146, 14, 3);
  framed(c, '#7a4b2a', 183, 131, 12, 16);
  box(c, '#99623b', 186, 131, 6, 16);
  box(c, '#3d424d', 183, 134, 12, 2);
  box(c, '#3d424d', 183, 142, 12, 2);

  // 7. Doorway threshold, welcome mat & outdoor daylight spill
  if (night < 0.75) {
    const doorGlow = c.createLinearGradient(0, ROOM_H, 0, ROOM_H - 22);
    doorGlow.addColorStop(0, `rgba(255,232,175,${((1 - night) * 0.25).toFixed(3)})`);
    doorGlow.addColorStop(1, 'rgba(255,232,175,0)');
    c.fillStyle = doorGlow;
    c.fillRect(90, ROOM_H - 22, 28, 22);
  }
  box(c, '#1c110d', 92, ROOM_H - 4, 24, 8);
  box(c, '#d9a85c', 93, ROOM_H - 4, 22, 2);
  framed(c, '#b39458', 94, ROOM_H - 12, 20, 6);
  box(c, '#8c6d3b', 96, ROOM_H - 10, 16, 2);
}

export function paintFurniture(c: Ctx, f: Furniture, time: number): void {
  const { x, y, w, h } = f;
  if (f.kind === 'door') return;
  box(c, 'rgba(20,10,6,0.32)', x + 2, y + h - 1, w, 4);

  if (f.kind === 'bed') {
    framed(c, '#6a4229', x, y, w, h);
    // Carved headboard posts
    box(c, '#8a5736', x, y, 4, 7);
    box(c, '#8a5736', x + w - 4, y, 4, 7);
    box(c, '#ede6d6', x + 3, y + 5, w - 6, h - 9);
    // Plump pillow with shadow crease
    framed(c, '#fffaf0', x + 6, y + 7, w - 12, 9);
    box(c, '#dcd3c0', x + 7, y + 14, w - 14, 2);
    // Quilted blanket & folded trim
    box(c, '#3f6f8f', x + 3, y + 20, w - 6, h - 24);
    box(c, '#6c9cb8', x + 3, y + 20, w - 6, 4);
    box(c, '#2d526b', x + 3, y + 24, w - 6, 1);
    for (let i = x + 6; i < x + w - 6; i += 8) {
      box(c, '#d6b877', i, y + 29, 3, 3);
      box(c, '#b84a39', i + 1, y + 30, 1, 1);
    }
  } else if (f.kind === 'bookshelf') {
    framed(c, '#6a4229', x, y - 12, w, h + 12);
    box(c, '#875536', x, y - 12, w, 2);
    for (const sy of [y - 9, y + 2, y + 12]) {
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i * 3.4;
        const bh = i % 3 === 0 ? 7 : 8;
        const by = sy + (8 - bh);
        box(c, ['#a8423c', '#4f7d5a', '#d6b877', '#486a9a'][(i + sy) & 3], bx, by, 3, bh);
        // Gold book spine detail
        box(c, 'rgba(255,240,180,0.5)', bx, by + 2, 3, 1);
      }
      box(c, '#3f271a', x, sy + 8, w, 2);
    }
  } else if (f.kind === 'fireplace') {
    // Stone chimney & brick mortar
    framed(c, '#85828a', x, y - 14, w, h + 14);
    for (let sy = y - 14; sy < y + h; sy += 6) {
      box(c, '#66636c', x, sy, w, 1);
      const offset = (sy / 6) % 2 === 0 ? 6 : 14;
      for (let bx = x + offset; bx < x + w - 3; bx += 14) box(c, '#66636c', bx, sy, 1, 6);
    }
    // Timber mantel with decorative candle/jar
    framed(c, '#a9764c', x - 3, y - 4, w + 6, 4);
    box(c, '#c99463', x - 2, y - 3, w + 4, 1);
    box(c, '#ede6d6', x + 3, y - 8, 2, 4);
    box(c, '#ffd166', x + 3, y - 10 + (Math.floor(time * 6) % 2), 2, 2);
    // Firebox & animated flames
    box(c, '#170d0b', x + 6, y + 4, w - 12, h - 4);
    for (let i = 0; i < w - 16; i += 2) {
      const flame = Math.round(7 + Math.sin(time * 10 + i) * 3);
      box(c, '#e8541f', x + 8 + i, y + h - 2 - flame, 2, flame);
      box(c, '#ffc24a', x + 8 + i, y + h - 2 - Math.max(2, flame - 5), 2, Math.max(2, flame - 5));
    }
    box(c, '#5c3b24', x + 7, y + h - 3, w - 14, 3);
    box(c, '#ff6b35', x + 9, y + h - 2, w - 18, 1);
    glow(c, x + w / 2, y + h, 58, '255,150,60', 0.24 + Math.sin(time * 8) * 0.04);
  } else if (f.kind === 'workbench') {
    framed(c, '#a9764c', x, y, w, 8);
    box(c, '#c8945f', x, y, w, 2);
    for (const lx of [x + 2, x + w - 5]) framed(c, '#6a4229', lx, y + 9, 3, h - 9);
    // Cross brace
    box(c, '#573520', x + 5, y + h - 4, w - 10, 2);
    // Saw, hammer & blueprints on bench
    box(c, '#a7afbd', x + 5, y - 3, 10, 3);
    box(c, '#6a4229', x + 15, y - 2, 6, 2);
    box(c, '#6c7482', x + 25, y - 6, 7, 4);
    box(c, '#6a4229', x + 28, y - 2, 2, 4);
  } else if (f.kind === 'chest') {
    framed(c, '#8a5c38', x, y, w, h);
    box(c, '#b07c4c', x, y, w, 6);
    box(c, '#c99463', x + 1, y + 1, w - 2, 2);
    box(c, LINE, x, y + 6, w, 1);
    for (const bx of [x + 3, x + w - 5]) box(c, '#5a606c', bx, y, 2, h);
    box(c, '#f0c75e', x + w / 2 - 2, y + 5, 4, 5);
    box(c, '#9c7318', x + w / 2 - 1, y + 7, 2, 2);
  } else {
    // Dining table with cushioned stools, bread loaf, jam jar & flickering candle
    for (const sx of [x - 9, x + w + 2]) {
      framed(c, '#6a4229', sx, y + 6, 7, 8);
      box(c, '#a8423c', sx + 1, y + 6, 5, 3);
    }
    framed(c, '#a9764c', x, y, w, h - 6);
    box(c, '#c8945f', x, y, w, 3);
    for (const lx of [x + 3, x + w - 6]) box(c, '#6a4229', lx, y + h - 5, 3, 5);
    // Table runner
    box(c, '#8f3b3a', x + 15, y + 1, 6, h - 8);
    // Bread platter, mug & candle
    framed(c, '#d9a457', x + 5, y + 4, 10, 6);
    box(c, '#f0c880', x + 7, y + 5, 6, 2);
    framed(c, '#a8423c', x + 23, y + 3, 4, 7);
    box(c, '#fff0a8', x + 31, y + 1 + (Math.floor(time * 7) % 2), 2, 3);
    box(c, '#ede6d6', x + 31, y + 4, 2, 5);
  }
}

/** Evening dimming with warm hanging lantern pool and fireplace ambience. */
export function paintLight(c: Ctx, night: number): void {
  if (night > 0.02) box(c, `rgba(12,10,36,${(night * 0.36).toFixed(2)})`, 0, 0, ROOM_W, ROOM_H);
  glow(c, ROOM_W / 2, 76, 84, '255,214,140', 0.12 + night * 0.16);
}
