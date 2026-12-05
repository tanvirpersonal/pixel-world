import { ROOM_H, ROOM_W, WALL_H, type Furniture } from './Layout';

type Ctx = CanvasRenderingContext2D;
const LINE = '#2a1b16';
const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const framed = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  box(c, LINE, x - 1, y - 1, w + 2, h + 2);
  box(c, color, x, y, w, h);
};

function glow(c: Ctx, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha.toFixed(3)})`);
  g.addColorStop(0.5, `rgba(${rgb},${(alpha * 0.42).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Floor, log walls, windows, light shafts, rug, hearth apron, decor and doorway. `night` is 0 (day) to 1. */
export function paintShell(c: Ctx, night: number, time = 0): void {
  // Outer timber frame & deep cabin drop shadow
  box(c, '#120b08', -7, -7, ROOM_W + 14, ROOM_H + 14);
  box(c, LINE, -5, -5, ROOM_W + 10, ROOM_H + 10);
  box(c, '#5e3b24', -4, -4, ROOM_W + 8, ROOM_H + 8);
  box(c, '#7a4f32', -3, -3, ROOM_W + 6, 1);
  box(c, LINE, -1, -1, ROOM_W + 2, ROOM_H + 2);

  // 1. Rich wooden plank floor with alternating warm oak shades, bevels, knots & grain
  const plankColors = ['#8a603f', '#946845', '#805738', '#9a6e4a'];
  for (let y = WALL_H, row = 0; y < ROOM_H; y += 8, row++) {
    box(c, plankColors[row % plankColors.length], 0, y, ROOM_W, 8);
    // Top bevel highlight & bottom plank groove
    box(c, 'rgba(255,228,186,0.13)', 0, y, ROOM_W, 1);
    box(c, '#5e3d25', 0, y + 7, ROOM_W, 1);

    // Staggered vertical board joints with subtle highlight
    for (let x = (row * 29) % 44; x < ROOM_W; x += 44) {
      box(c, '#563720', x, y, 1, 7);
      box(c, 'rgba(255,228,186,0.09)', x + 1, y + 1, 1, 5);
    }
    // Fine wood grain streaks & occasional wood knot
    for (let gx = (row * 17 + 9) % 38; gx < ROOM_W - 12; gx += 38) {
      box(c, 'rgba(66,40,22,0.28)', gx, y + 3, 7, 1);
      box(c, 'rgba(66,40,22,0.16)', gx + 2, y + 5, 5, 1);
      if ((gx + row) % 3 === 0) {
        box(c, '#54351f', gx + 9, y + 4, 2, 2);
        box(c, '#6e472b', gx + 9, y + 4, 1, 1);
      }
    }
  }

  // 2. Stacked rounded timber log back wall with chinking, roof rafters & baseboard
  for (let y = 0, idx = 0; y < WALL_H; y += 8, idx++) {
    box(c, idx % 2 === 0 ? '#7a4f33' : '#70472c', 0, y, ROOM_W, 8);
    // Rounded log highlight & upper specular ridge
    box(c, '#996945', 0, y + 1, ROOM_W, 2);
    box(c, '#b27d55', 0, y + 1, ROOM_W, 1);
    // Chinking / mortar groove between logs
    box(c, '#3a2215', 0, y + 6, ROOM_W, 2);
    box(c, '#5c493b', 0, y + 6, ROOM_W, 1);
  }

  // Exposed ceiling beam along top edge
  box(c, '#3a2215', 0, 0, ROOM_W, 4);
  box(c, '#694228', 0, 1, ROOM_W, 2);
  for (let rx = 24; rx < ROOM_W; rx += 40) {
    box(c, '#4d2e1b', rx, 0, 4, 5);
    box(c, '#825335', rx + 1, 0, 2, 4);
  }

  // Vertical structural timber posts
  for (const px of [0, 44, 126, ROOM_W - 5]) {
    box(c, '#382014', px, 0, 5, WALL_H);
    box(c, '#6b442b', px + 1, 0, 2, WALL_H);
    box(c, '#855739', px + 1, 4, 1, WALL_H - 7);
  }

  // Wainscoting baseboard molding at wall-to-floor seam
  box(c, '#361f13', 0, WALL_H - 3, ROOM_W, 3);
  box(c, '#8a5a38', 0, WALL_H - 3, ROOM_W, 1);

  // Ambient occlusion shadows under back wall and side walls
  box(c, 'rgba(18,9,5,0.44)', 0, WALL_H, ROOM_W, 4);
  box(c, 'rgba(18,9,5,0.2)', 0, WALL_H + 4, ROOM_W, 4);
  box(c, '#4a2e1f', 0, WALL_H, 4, ROOM_H - WALL_H);
  box(c, '#6b4530', 3, WALL_H, 1, ROOM_H - WALL_H);
  box(c, '#4a2e1f', ROOM_W - 4, WALL_H, 4, ROOM_H - WALL_H);
  box(c, '#6b4530', ROOM_W - 4, WALL_H, 1, ROOM_H - WALL_H);

  // 3. Windows with layered sky/mountains, twinkling stars at night, flower sill & light shafts
  for (const x of [16, 176]) {
    // Sunbeam (day) or moonlight shaft (night) cast onto floor
    const beamColor = night > 0.5 ? '170,205,255' : '255,244,196';
    const beamStrength = night > 0.5 ? 0.09 : (1 - night) * 0.16;
    if (beamStrength > 0.01) {
      const beam = c.createLinearGradient(0, WALL_H, 0, WALL_H + 42);
      beam.addColorStop(0, `rgba(${beamColor},${beamStrength.toFixed(3)})`);
      beam.addColorStop(1, `rgba(${beamColor},0)`);
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(x + 1, WALL_H);
      c.lineTo(x + 19, WALL_H);
      c.lineTo(x + 26, WALL_H + 42);
      c.lineTo(x - 6, WALL_H + 42);
      c.closePath();
      c.fill();
    }

    // Window frame & sky gradient
    framed(c, '#caa06a', x, 10, 20, 20);
    const sky = c.createLinearGradient(0, 12, 0, 28);
    if (night > 0.5) {
      sky.addColorStop(0, '#0f1733');
      sky.addColorStop(1, '#1e2c54');
    } else {
      sky.addColorStop(0, '#6dbbe6');
      sky.addColorStop(1, '#bfe6f7');
    }
    c.fillStyle = sky;
    c.fillRect(x + 2, 12, 16, 16);

    // Distant mountain ridge & pine silhouettes inside pane
    box(c, night > 0.5 ? '#121d38' : '#588296', x + 2, 20, 16, 4);
    box(c, night > 0.5 ? '#0c1324' : '#437352', x + 2, 23, 16, 5);
    box(c, night > 0.5 ? '#0c1324' : '#355e42', x + 5, 20, 4, 4);
    box(c, night > 0.5 ? '#0c1324' : '#355e42', x + 12, 21, 4, 3);

    // Crescent moon & twinkling stars at night, or sunlit cloud & glass glint by day
    if (night > 0.5) {
      box(c, '#f7f2c8', x + 5, 14, 3, 3);
      box(c, '#0f1733', x + 6, 14, 2, 2);
      const twinkle = Math.floor(time * 2 + x) % 2 === 0;
      box(c, twinkle ? '#ffffff' : '#9bb4e8', x + 13, 15, 1, 1);
      box(c, twinkle ? '#9bb4e8' : '#ffffff', x + 15, 18, 1, 1);
    } else {
      box(c, '#ffffff', x + 4, 14, 6, 2);
      box(c, '#eef9ff', x + 5, 13, 4, 1);
      box(c, 'rgba(255,255,255,0.42)', x + 3, 13, 2, 12);
    }

    // Mullion crossbars
    box(c, '#caa06a', x + 9, 12, 2, 16);
    box(c, '#caa06a', x + 2, 19, 16, 2);

    // Window sill with tiny potted sprout
    framed(c, '#b38652', x - 2, 30, 24, 3);
    box(c, '#b85a3a', x + 13, 27, 4, 3);
    box(c, '#59a65f', x + 14, 25, 2, 2);

    // Draped crimson curtains with pleats & gold tiebacks
    framed(c, '#a8423c', x - 3, 9, 5, 22);
    box(c, '#cc5a52', x - 2, 10, 1, 20);
    box(c, '#87302b', x, 10, 1, 20);
    box(c, '#e8c468', x - 3, 21, 5, 2);

    framed(c, '#a8423c', x + 18, 9, 5, 22);
    box(c, '#cc5a52', x + 19, 10, 1, 20);
    box(c, '#87302b', x + 21, 10, 1, 20);
    box(c, '#e8c468', x + 18, 21, 5, 2);
  }

  // 4. Framed mountain sunset painting, hanging herbs & copper skillet on back wall
  framed(c, '#8a5c38', 138, 10, 26, 18);
  box(c, '#d4a359', 139, 11, 24, 16);
  const artSky = c.createLinearGradient(0, 12, 0, 22);
  artSky.addColorStop(0, '#6dbbe6');
  artSky.addColorStop(1, '#f4c07a');
  c.fillStyle = artSky;
  c.fillRect(140, 12, 22, 14);
  box(c, '#6b7d96', 143, 17, 8, 6);
  box(c, '#eef4fa', 146, 15, 3, 2);
  box(c, '#8598b2', 145, 16, 4, 3);
  box(c, '#4b7a56', 140, 21, 22, 5);
  box(c, '#3a6144', 142, 20, 4, 3);
  box(c, '#f4d35e', 156, 14, 3, 3);

  // Wooden peg rail with hanging dried herbs & garlic braid
  box(c, '#4d2e1b', 55, 8, 28, 2);
  for (let i = 0; i < 4; i++) {
    box(c, '#c9a24b', 58 + i * 7, 9, 1, 5);
    box(c, i % 2 ? '#6e9442' : '#b8684c', 56 + i * 7, 14, 5, 6);
    box(c, i % 2 ? '#8cb558' : '#d48266', 57 + i * 7, 15, 2, 4);
  }

  // 5. Cobblestone hearthstone apron in front of fireplace + stacked firewood basket
  framed(c, '#6e6b73', 87, 54, 40, 12);
  for (let hx = 88; hx < 126; hx += 8) {
    box(c, '#85828a', hx, 55, 7, 5);
    box(c, '#76737c', hx + 2, 61, 6, 4);
    box(c, '#57545c', hx + 7, 55, 1, 10);
  }
  box(c, '#57545c', 88, 60, 38, 1);

  // Small firewood rack beside fireplace (x=124..132, y=50..56)
  box(c, '#3a2215', 125, 50, 7, 6);
  box(c, '#8a5736', 126, 51, 5, 2);
  box(c, '#b37d55', 126, 53, 5, 2);

  // 6. Woven patterned cabin rug with fringe tassels & center medallion
  box(c, 'rgba(18,9,5,0.26)', 81, 84, 56, 41);
  for (let fy = 84; fy <= 122; fy += 3) {
    box(c, '#ead7b7', 78, fy, 2, 2);
    box(c, '#ead7b7', 136, fy, 2, 2);
  }
  framed(c, '#8f3b3a', 80, 82, 56, 42);
  box(c, '#d6b877', 83, 85, 50, 36);
  box(c, '#294252', 86, 88, 44, 30);
  box(c, '#8f3b3a', 89, 91, 38, 24);
  for (let i = 0; i < 4; i++) {
    box(c, '#e6c882', 104 - i * 4, 96 + i * 3, 8 + i * 8, 2);
  }
  box(c, '#294252', 105, 100, 6, 6);
  box(c, '#e6c882', 107, 102, 2, 2);

  // 7. Cozy potted fern in front-left corner & iron-bound oak barrel in front-right
  box(c, 'rgba(18,9,5,0.3)', 11, 146, 12, 3);
  framed(c, '#b55638', 12, 139, 10, 8);
  box(c, '#cf6b4c', 11, 138, 12, 2);
  box(c, '#2d6a3e', 9, 133, 16, 5);
  box(c, '#439458', 11, 130, 12, 5);
  box(c, '#63b876', 13, 128, 8, 3);

  box(c, 'rgba(18,9,5,0.3)', 183, 146, 14, 3);
  framed(c, '#7a4b2a', 183, 131, 12, 16);
  box(c, '#99623b', 186, 131, 6, 16);
  box(c, '#b57b4e', 188, 132, 2, 14);
  box(c, '#3d424d', 183, 134, 12, 2);
  box(c, '#3d424d', 183, 142, 12, 2);

  // 8. Doorway threshold, welcome mat & outdoor daylight spill
  if (night < 0.75) {
    const doorGlow = c.createLinearGradient(0, ROOM_H, 0, ROOM_H - 24);
    doorGlow.addColorStop(0, `rgba(255,232,175,${((1 - night) * 0.28).toFixed(3)})`);
    doorGlow.addColorStop(1, 'rgba(255,232,175,0)');
    c.fillStyle = doorGlow;
    c.fillRect(90, ROOM_H - 24, 28, 24);
  }
  box(c, '#1c110d', 92, ROOM_H - 4, 24, 8);
  box(c, '#d9a85c', 93, ROOM_H - 4, 22, 2);
  box(c, '#fff0c2', 95, ROOM_H - 3, 18, 1);
  framed(c, '#b39458', 94, ROOM_H - 12, 20, 6);
  box(c, '#8c6d3b', 96, ROOM_H - 10, 16, 2);
  box(c, '#d4b572', 97, ROOM_H - 10, 14, 1);
}

export function paintFurniture(c: Ctx, f: Furniture, time: number): void {
  const { x, y, w, h } = f;
  if (f.kind === 'door') return;
  box(c, 'rgba(18,9,5,0.34)', x + 2, y + h - 1, w, 4);

  if (f.kind === 'bed') {
    framed(c, '#6a4229', x, y, w, h);
    // Carved headboard posts with highlight caps
    box(c, '#8a5736', x, y, 4, 7);
    box(c, '#b3774e', x + 1, y + 1, 2, 2);
    box(c, '#8a5736', x + w - 4, y, 4, 7);
    box(c, '#b3774e', x + w - 3, y + 1, 2, 2);
    // Crisp linen sheet
    box(c, '#ede6d6', x + 3, y + 5, w - 6, h - 9);
    // Plump pillow with crease shading
    framed(c, '#fffaf0', x + 6, y + 7, w - 12, 9);
    box(c, '#dcd3c0', x + 7, y + 14, w - 14, 2);
    // Quilted indigo-teal blanket with folded trim & patchwork motifs
    box(c, '#3f6f8f', x + 3, y + 20, w - 6, h - 24);
    box(c, '#6c9cb8', x + 3, y + 20, w - 6, 4);
    box(c, '#2d526b', x + 3, y + 24, w - 6, 1);
    for (let i = x + 6; i < x + w - 6; i += 8) {
      box(c, '#d6b877', i, y + 29, 3, 3);
      box(c, '#b84a39', i + 1, y + 30, 1, 1);
      box(c, '#d6b877', i, y + 36, 3, 3);
    }
    // Footboard rail
    box(c, '#54321d', x + 1, y + h - 4, w - 2, 3);
    box(c, '#7a4b2c', x + 2, y + h - 4, w - 4, 1);
  } else if (f.kind === 'bookshelf') {
    framed(c, '#6a4229', x, y - 12, w, h + 12);
    box(c, '#875536', x, y - 12, w, 2);
    box(c, '#2d1a0f', x + 2, y - 10, w - 4, h + 8);
    for (const sy of [y - 9, y + 2, y + 12]) {
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i * 3.3;
        const bh = i % 3 === 0 ? 7 : 8;
        const by = sy + (8 - bh);
        // Leave a small gap on middle shelf for a rolled parchment scroll
        if (sy === y + 2 && i === 6) {
          box(c, '#e8d7b0', bx, sy + 4, 5, 3);
          box(c, '#c44d3c', bx + 2, sy + 4, 1, 3);
          continue;
        }
        box(c, ['#a8423c', '#4f7d5a', '#d6b877', '#486a9a'][(i + sy) & 3], bx, by, 3, bh);
        box(c, 'rgba(255,240,180,0.55)', bx, by + 2, 3, 1);
      }
      box(c, '#4f301d', x, sy + 8, w, 2);
      box(c, '#7a4b2c', x + 1, sy + 8, w - 2, 1);
    }
  } else if (f.kind === 'fireplace') {
    // Stone chimney & brick mortar
    framed(c, '#85828a', x, y - 14, w, h + 14);
    for (let sy = y - 14; sy < y + h; sy += 6) {
      box(c, '#66636c', x, sy, w, 1);
      const offset = (sy / 6) % 2 === 0 ? 6 : 14;
      for (let bx = x + offset; bx < x + w - 3; bx += 14) {
        box(c, '#66636c', bx, sy, 1, 6);
      }
    }
    // Timber mantel with candlestick & trailing ivy
    framed(c, '#a9764c', x - 3, y - 4, w + 6, 4);
    box(c, '#c99463', x - 2, y - 3, w + 4, 1);
    box(c, '#ede6d6', x + 3, y - 8, 2, 4);
    box(c, '#ffd166', x + 3, y - 10 + (Math.floor(time * 6) % 2), 2, 2);
    // Small mantel pot & vine
    box(c, '#b55638', x + w - 8, y - 7, 4, 3);
    box(c, '#439458', x + w - 9, y - 9, 6, 3);
    box(c, '#439458', x + w - 5, y - 6, 2, 4);

    // Firebox, charred logs, animated multi-layer flames & rising sparks
    box(c, '#170d0b', x + 6, y + 4, w - 12, h - 4);
    for (let i = 0; i < w - 16; i += 2) {
      const flame = Math.round(7 + Math.sin(time * 10 + i) * 3);
      box(c, '#e8541f', x + 8 + i, y + h - 2 - flame, 2, flame);
      box(c, '#ffc24a', x + 8 + i, y + h - 2 - Math.max(2, flame - 4), 2, Math.max(2, flame - 4));
      if (i >= 4 && i <= w - 20) {
        box(c, '#fff6b3', x + 8 + i, y + h - 2 - Math.max(1, flame - 7), 2, Math.max(1, flame - 7));
      }
    }
    // Rising hearth sparks
    const sparkY = Math.round((time * 12) % 9);
    box(c, '#ffd166', x + 13, y + h - 7 - sparkY, 1, 1);
    box(c, '#ff9f43', x + 20, y + h - 5 - ((sparkY + 4) % 9), 1, 1);

    box(c, '#5c3b24', x + 7, y + h - 3, w - 14, 3);
    box(c, '#ff6b35', x + 9, y + h - 2, w - 18, 1);
    glow(c, x + w / 2, y + h, 62, '255,150,60', 0.25 + Math.sin(time * 8) * 0.04);
  } else if (f.kind === 'workbench') {
    framed(c, '#a9764c', x, y, w, 8);
    box(c, '#c8945f', x, y, w, 2);
    for (const lx of [x + 2, x + w - 5]) framed(c, '#6a4229', lx, y + 9, 3, h - 9);
    // Cross brace
    box(c, '#573520', x + 5, y + h - 4, w - 10, 2);
    // Blueprint, saw & hammer on bench
    box(c, '#3e6e9c', x + 4, y + 2, 10, 5);
    box(c, '#d8ecff', x + 5, y + 3, 7, 1);
    box(c, '#d8ecff', x + 5, y + 5, 5, 1);
    box(c, '#a7afbd', x + 16, y - 3, 8, 3);
    box(c, '#6a4229', x + 24, y - 2, 4, 2);
    box(c, '#6c7482', x + 27, y - 6, 6, 4);
    box(c, '#6a4229', x + 29, y - 2, 2, 4);
  } else if (f.kind === 'chest') {
    framed(c, '#8a5c38', x, y, w, h);
    box(c, '#b07c4c', x, y, w, 6);
    box(c, '#c99463', x + 1, y + 1, w - 2, 2);
    box(c, LINE, x, y + 6, w, 1);
    for (const bx of [x + 3, x + w - 5]) {
      box(c, '#5a606c', bx, y, 2, h);
      box(c, '#8c94a3', bx, y + 2, 1, 1);
      box(c, '#8c94a3', bx, y + h - 3, 1, 1);
    }
    box(c, '#f0c75e', x + w / 2 - 2, y + 5, 4, 5);
    box(c, '#fff2b2', x + w / 2 - 2, y + 5, 4, 1);
    box(c, '#9c7318', x + w / 2 - 1, y + 7, 2, 2);
  } else {
    // Dining table with cushioned stools, bread loaf, steaming mug & flickering candle
    for (const sx of [x - 9, x + w + 2]) {
      framed(c, '#6a4229', sx, y + 6, 7, 8);
      box(c, '#a8423c', sx + 1, y + 6, 5, 3);
      box(c, '#cf5e57', sx + 2, y + 6, 3, 1);
    }
    framed(c, '#a9764c', x, y, w, h - 6);
    box(c, '#c8945f', x, y, w, 3);
    for (const lx of [x + 3, x + w - 6]) box(c, '#6a4229', lx, y + h - 5, 3, 5);
    // Crimson table runner
    box(c, '#8f3b3a', x + 15, y + 1, 6, h - 8);
    box(c, '#b34c4b', x + 16, y + 1, 4, h - 8);
    // Bread platter, steaming mug & beeswax candle
    framed(c, '#d9a457', x + 5, y + 4, 10, 6);
    box(c, '#f0c880', x + 7, y + 5, 6, 2);
    framed(c, '#a8423c', x + 23, y + 3, 4, 7);
    const steamOff = Math.floor(time * 3) % 2;
    box(c, 'rgba(255,255,255,0.45)', x + 24, y - steamOff, 1, 2);
    box(c, '#fff0a8', x + 31, y + 1 + (Math.floor(time * 7) % 2), 2, 3);
    box(c, '#ede6d6', x + 31, y + 4, 2, 5);
  }
}

/** Evening dimming with warm hanging lantern pool, dust motes and cozy vignette. */
export function paintLight(c: Ctx, night: number, time = 0): void {
  if (night > 0.02) {
    box(c, `rgba(12,10,36,${(night * 0.36).toFixed(2)})`, 0, 0, ROOM_W, ROOM_H);
  }
  const lanternPulse = 0.13 + night * 0.17 + Math.sin(time * 3.5) * 0.015;
  glow(c, ROOM_W / 2, 76, 88, '255,214,140', lanternPulse);

  // Subtle floating dust motes in the warm cabin air
  for (let i = 0; i < 6; i++) {
    const mx = Math.round(32 + ((i * 33 + time * 4) % (ROOM_W - 64)));
    const my = Math.round(58 + ((i * 19 + Math.sin(time * 1.4 + i) * 6) % 72));
    box(c, 'rgba(255,242,200,0.35)', mx, my, 1, 1);
  }
}
