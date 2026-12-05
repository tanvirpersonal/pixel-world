import { ROOM_H, ROOM_W, WALL_H, type Furniture } from './Layout';

type Ctx = CanvasRenderingContext2D;
const INK = '#17251d';
const wood = '#68452d';
const lightWood = '#98704a';
const stone = '#626b63';
const grass = '#426746';

const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
};
const frame = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  box(c, INK, x - 1, y - 1, w + 2, h + 2);
  box(c, color, x, y, w, h);
};
const glow = (c: Ctx, x: number, y: number, radius: number, rgb: string, alpha: number): void => {
  const g = c.createRadialGradient(x, y, 1, x, y, radius);
  g.addColorStop(0, `rgba(${rgb},${alpha.toFixed(3)})`);
  g.addColorStop(0.55, `rgba(${rgb},${(alpha * 0.35).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
};

/** Top-down cutaway shelter, using the same forest, soil, stone and timber palette as the overworld. */
export function paintShell(c: Ctx, night: number, time = 0): void {
  // Ground outside the cabin: the interior feels connected to the living world.
  box(c, '#18251d', -8, -8, ROOM_W + 16, ROOM_H + 16);
  box(c, '#314b32', -6, -6, ROOM_W + 12, ROOM_H + 12);
  for (let i = 0; i < 34; i++) {
    const x = (i * 67 + 13) % ROOM_W;
    const y = (i * 37 + 7) % ROOM_H;
    box(c, i % 3 === 0 ? '#58784a' : '#263f2b', x, y, 2 + (i % 3), 1);
  }

  // Thick log foundation and stone footings.
  box(c, '#17241c', -4, -4, ROOM_W + 8, ROOM_H + 8);
  box(c, '#526052', -3, -3, ROOM_W + 6, ROOM_H + 6);
  box(c, '#354638', -2, -2, ROOM_W + 4, ROOM_H + 4);
  for (let x = -1; x < ROOM_W; x += 12) {
    box(c, x % 2 ? '#748071' : '#465449', x, -2, 8, 2);
    box(c, '#27372c', x, ROOM_H, 8, 2);
  }

  // Packed-earth and timber floor, deliberately low contrast like the overworld tiles.
  const planks = ['#806044', '#89694a', '#76563c', '#92704e'];
  for (let y = WALL_H; y < ROOM_H; y += 8) {
    const row = Math.floor((y - WALL_H) / 8);
    box(c, planks[row % planks.length], 0, y, ROOM_W, 8);
    box(c, 'rgba(25,31,23,0.28)', 0, y + 7, ROOM_W, 1);
    for (let x = (row % 2) * 19; x < ROOM_W; x += 38) {
      box(c, '#5c432f', x, y + 1, 1, 6);
      box(c, 'rgba(205,170,119,0.12)', x + 1, y + 2, 1, 4);
    }
    for (let x = (row * 23 + 11) % 47; x < ROOM_W - 8; x += 47) {
      box(c, 'rgba(48,36,25,0.22)', x, y + 3, 5, 1);
    }
  }
  // Small patches of tracked-in soil and moss around the edges.
  box(c, '#52613a', 5, 125, 9, 2);
  box(c, '#52613a', 190, 74, 7, 2);
  box(c, '#3c5837', 30, 151, 13, 2);

  // Back wall: rough stone lower course and horizontal pine logs above.
  for (let y = 0; y < WALL_H; y += 8) {
    const row = Math.floor(y / 8);
    box(c, row % 2 ? '#6d5239' : '#785a3d', 0, y, ROOM_W, 8);
    box(c, '#9a7650', 0, y + 1, ROOM_W, 1);
    box(c, '#493a2c', 0, y + 7, ROOM_W, 1);
    for (let x = (row % 2) * 18; x < ROOM_W; x += 36) {
      box(c, '#563f2d', x, y + 2, 1, 4);
      box(c, '#a17c53', x + 1, y + 2, 1, 3);
    }
  }
  // Roof beam and visible support posts.
  box(c, '#392c22', 0, 0, ROOM_W, 5);
  box(c, '#a17a50', 0, 1, ROOM_W, 1);
  for (const x of [0, 44, 126, ROOM_W - 5]) {
    box(c, '#392a20', x, 0, 5, WALL_H);
    box(c, '#906b46', x + 1, 2, 2, WALL_H - 4);
  }
  // Stone wall returns and a dark shadow where wall meets floor.
  box(c, '#485348', 0, WALL_H - 3, ROOM_W, 3);
  box(c, '#a18a67', 0, WALL_H - 3, ROOM_W, 1);
  box(c, 'rgba(13,22,17,0.38)', 0, WALL_H, ROOM_W, 5);
  box(c, '#4b4031', 0, WALL_H, 3, ROOM_H - WALL_H);
  box(c, '#4b4031', ROOM_W - 3, WALL_H, 3, ROOM_H - WALL_H);

  // Two small windows looking onto the same forest/mountain world as the outdoor map.
  for (const x of [16, 176]) {
    frame(c, '#392b20', x - 1, 9, 22, 23);
    box(c, '#a8895c', x, 10, 20, 21);
    const sky = c.createLinearGradient(0, 11, 0, 29);
    if (night > 0.5) {
      sky.addColorStop(0, '#18243a');
      sky.addColorStop(1, '#344b55');
    } else {
      sky.addColorStop(0, '#78b7d0');
      sky.addColorStop(1, '#b7d6a0');
    }
    c.fillStyle = sky;
    c.fillRect(x + 2, 12, 16, 17);
    box(c, night > 0.5 ? '#354c50' : '#688d59', x + 2, 22, 16, 6);
    box(c, night > 0.5 ? '#263a3d' : '#456b45', x + 3, 19, 5, 8);
    box(c, night > 0.5 ? '#263a3d' : '#456b45', x + 11, 18, 5, 9);
    box(c, night > 0.5 ? '#192a31' : '#344f38', x + 5, 17, 2, 7);
    if (night > 0.5) {
      box(c, '#f3e8b4', x + 5, 14, 3, 3);
      box(c, '#18243a', x + 6, 14, 2, 2);
      box(c, '#e7f1e8', x + 14, 15 + (Math.floor(time * 2) % 2), 1, 1);
    } else {
      box(c, '#f4e5a5', x + 13, 14, 3, 2);
      box(c, 'rgba(255,255,255,0.4)', x + 3, 13, 2, 12);
    }
    box(c, '#60452e', x + 9, 12, 2, 17);
    box(c, '#60452e', x + 2, 20, 16, 2);
    frame(c, '#765638', x - 2, 31, 24, 3);
    box(c, '#426746', x + 13, 27, 4, 4);
    box(c, '#78a95c', x + 14, 25, 2, 3);
    // Daylight/moonlight falling across the floor.
    const beam = c.createLinearGradient(0, WALL_H, 0, WALL_H + 38);
    const tint = night > 0.5 ? '174,204,225' : '241,226,168';
    beam.addColorStop(0, `rgba(${tint},${(night > 0.5 ? 0.07 : (1 - night) * 0.12).toFixed(3)})`);
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(x, WALL_H); c.lineTo(x + 20, WALL_H);
    c.lineTo(x + 29, WALL_H + 38); c.lineTo(x - 8, WALL_H + 38);
    c.closePath(); c.fill();
  }

  // Practical wall storage: tools, rope, herbs and a simple trail map.
  frame(c, '#5b422d', 54, 10, 27, 17);
  box(c, '#c5b68a', 56, 12, 23, 13);
  box(c, '#6c8a69', 57, 19, 21, 5);
  box(c, '#536f83', 60, 15, 8, 5);
  box(c, '#9b8058', 69, 14, 8, 3);
  box(c, '#4a3525', 55, 28, 25, 2);
  for (let i = 0; i < 3; i++) {
    box(c, '#c49b5b', 88 + i * 6, 10, 1, 5);
    box(c, i % 2 ? '#63844c' : '#a77b49', 86 + i * 6, 15, 4, 5);
  }
  // Hearth apron: rough stones rather than polished decorative tile.
  frame(c, '#3e4841', 87, 54, 40, 12);
  for (let x = 88; x < 126; x += 8) {
    box(c, x % 3 ? '#85877a' : '#747c70', x, 55, 7, 5);
    box(c, '#4e5b50', x + 2, 61, 6, 4);
  }
  // Wood pile tucked beside the hearth.
  box(c, '#453324', 126, 50, 7, 6);
  box(c, '#a77b4d', 127, 51, 5, 2);
  box(c, '#755137', 127, 54, 5, 1);

  // Woven green-and-ochre sleeping mat; less ornamental, more survival-camp feel.
  box(c, 'rgba(15,22,17,0.28)', 81, 85, 56, 40);
  frame(c, '#4a3928', 80, 83, 56, 41);
  box(c, '#526c46', 83, 86, 50, 35);
  box(c, '#9b8052', 85, 88, 46, 2);
  box(c, '#9b8052', 85, 117, 46, 2);
  for (let y = 92; y < 116; y += 6) {
    box(c, '#3e5940', 87, y, 42, 2);
    box(c, '#6e8050', 87, y + 2, 42, 1);
  }
  box(c, '#b39a65', 104, 99, 8, 8);
  box(c, '#536d49', 106, 101, 4, 4);

  // A few survival props: fern, water barrel, stacked stones and firewood.
  box(c, 'rgba(13,20,15,0.3)', 10, 147, 15, 3);
  frame(c, '#765038', 12, 139, 11, 8);
  box(c, '#456c3d', 9, 134, 16, 5);
  box(c, '#6e9a50', 12, 130, 10, 5);
  box(c, '#91b765', 15, 128, 5, 3);
  box(c, 'rgba(13,20,15,0.3)', 183, 147, 14, 3);
  frame(c, '#60452e', 183, 132, 12, 15);
  box(c, '#416b78', 185, 135, 8, 8);
  box(c, '#82b6b4', 186, 136, 5, 1);
  box(c, '#44372b', 183, 134, 12, 2);
  box(c, '#44372b', 183, 142, 12, 2);

  // Open doorway threshold with a worn field mat.
  if (night < 0.8) {
    const spill = c.createLinearGradient(0, ROOM_H, 0, ROOM_H - 24);
    spill.addColorStop(0, `rgba(220,225,166,${((1 - night) * 0.22).toFixed(3)})`);
    spill.addColorStop(1, 'rgba(220,225,166,0)');
    c.fillStyle = spill;
    c.fillRect(90, ROOM_H - 24, 28, 24);
  }
  box(c, '#26382a', 92, ROOM_H - 5, 24, 9);
  box(c, '#a58a5a', 93, ROOM_H - 5, 22, 2);
  frame(c, '#6e8050', 94, ROOM_H - 12, 20, 6);
  box(c, '#a58a5a', 97, ROOM_H - 10, 14, 1);
}

/** Compact, readable top-down furniture silhouettes in the overworld's pixel-art palette. */
export function paintFurniture(c: Ctx, f: Furniture, time: number): void {
  const { x, y, w, h } = f;
  if (f.kind === 'door') return;
  box(c, 'rgba(13,19,14,0.32)', x + 2, y + h - 1, w, 4);

  if (f.kind === 'bed') {
    frame(c, '#493426', x, y, w, h);
    box(c, '#8c6846', x + 2, y + 2, w - 4, h - 4);
    box(c, '#d2c9a7', x + 4, y + 5, w - 8, h - 9);
    frame(c, '#d9d0b4', x + 6, y + 7, w - 12, 9);
    box(c, '#aeb8a1', x + 7, y + 14, w - 14, 2);
    box(c, '#476c78', x + 3, y + 20, w - 6, h - 24);
    box(c, '#73969a', x + 3, y + 20, w - 6, 3);
    for (let px = x + 6; px < x + w - 6; px += 8) {
      box(c, '#b8a16a', px, y + 29, 3, 3);
      box(c, '#344e58', px + 1, y + 35, 2, 2);
    }
    box(c, '#3d2d22', x + 1, y + h - 4, w - 2, 3);
    box(c, '#98724d', x + 2, y + h - 4, w - 4, 1);
  } else if (f.kind === 'bookshelf') {
    frame(c, '#493426', x, y - 12, w, h + 12);
    box(c, '#755638', x + 2, y - 10, w - 4, h + 8);
    for (let sy of [y - 9, y + 2, y + 12]) {
      for (let i = 0; i < 8; i++) {
        const bx = x + 3 + i * 3;
        const colors = ['#a45c45', '#55784b', '#b99b61', '#526f86'];
        box(c, colors[(i + Math.floor(sy)) % colors.length], bx, sy + (i % 3 === 0 ? 0 : 1), 2, 6);
        box(c, 'rgba(235,220,175,0.45)', bx, sy + 2, 2, 1);
      }
      box(c, '#392b20', x + 1, sy + 8, w - 2, 2);
    }
  } else if (f.kind === 'fireplace') {
    frame(c, '#39443e', x, y - 14, w, h + 14);
    for (let sy = y - 13; sy < y + h; sy += 6) {
      box(c, '#85877a', x + 1, sy, w - 2, 4);
      for (let bx = x + 5 + ((sy / 6) % 2) * 7; bx < x + w - 3; bx += 14) box(c, '#59665b', bx, sy, 1, 4);
    }
    frame(c, '#62472f', x - 3, y - 4, w + 6, 4);
    box(c, '#171b17', x + 6, y + 4, w - 12, h - 4);
    box(c, '#493426', x + 8, y + h - 5, w - 16, 3);
    const flicker = Math.floor(time * 8);
    for (let i = 0; i < w - 16; i += 3) {
      const flame = 5 + Math.round(Math.sin(time * 9 + i) * 2);
      box(c, '#c44f28', x + 8 + i, y + h - 3 - flame, 2, flame);
      box(c, '#efaa42', x + 8 + i, y + h - 3 - Math.max(2, flame - 3), 2, Math.max(2, flame - 3));
    }
    if (flicker % 3 === 0) box(c, '#ffe09a', x + 16, y + 2, 1, 1);
    glow(c, x + w / 2, y + h, 48, '255,157,74', 0.2 + Math.sin(time * 7) * 0.025);
  } else if (f.kind === 'workbench') {
    frame(c, '#4a3526', x, y, w, 8);
    box(c, '#a47a4e', x + 1, y + 1, w - 2, 2);
    for (const lx of [x + 2, x + w - 5]) frame(c, '#60452e', lx, y + 9, 3, h - 9);
    box(c, '#3e5940', x + 4, y + 2, 10, 5);
    box(c, '#d0c49a', x + 5, y + 3, 7, 1);
    box(c, '#aeb6b3', x + 17, y - 3, 7, 3);
    box(c, '#62472f', x + 24, y - 2, 4, 2);
    box(c, '#aeb6b3', x + 27, y - 6, 6, 4);
    box(c, '#62472f', x + 29, y - 2, 2, 4);
  } else if (f.kind === 'chest') {
    frame(c, '#493426', x, y, w, h);
    box(c, '#8a623e', x + 1, y + 1, w - 2, 5);
    box(c, '#67482f', x + 1, y + 7, w - 2, h - 8);
    box(c, '#a17b4d', x + 2, y + 2, w - 4, 1);
    for (const bx of [x + 3, x + w - 5]) box(c, '#4d5555', bx, y + 1, 2, h - 2);
    box(c, '#d5b65e', x + w / 2 - 2, y + 5, 4, 5);
    box(c, '#f2dfa0', x + w / 2 - 1, y + 6, 2, 1);
  } else {
    // Rough dining table with food and a small lantern.
    for (const sx of [x - 9, x + w + 2]) {
      frame(c, '#493426', sx, y + 6, 7, 8);
      box(c, '#6f8b67', sx + 1, y + 6, 5, 3);
    }
    frame(c, '#4a3526', x, y, w, h - 6);
    box(c, '#a47a4e', x + 1, y + 1, w - 2, 3);
    for (const lx of [x + 3, x + w - 6]) box(c, '#60452e', lx, y + h - 5, 3, 5);
    box(c, '#8a4f38', x + 5, y + 4, 10, 5);
    box(c, '#d8b56d', x + 7, y + 5, 6, 2);
    box(c, '#d5b65e', x + 23, y + 3, 4, 5);
    box(c, '#f3e3a4', x + 24, y + 2 - (Math.floor(time * 5) % 2), 2, 2);
  }
}

/** Day/night tint, firelight and sparse floating dust pixels. */
export function paintLight(c: Ctx, night: number, time = 0): void {
  if (night > 0.02) box(c, `rgba(10,19,32,${(night * 0.3).toFixed(2)})`, 0, 0, ROOM_W, ROOM_H);
  const pulse = 0.08 + night * 0.12 + Math.sin(time * 3) * 0.012;
  glow(c, ROOM_W / 2, 76, 82, '255,206,133', pulse);
  for (let i = 0; i < 5; i++) {
    const x = Math.round(30 + ((i * 39 + time * 3) % (ROOM_W - 60)));
    const y = Math.round(60 + ((i * 17 + Math.sin(time + i) * 5) % 70));
    box(c, 'rgba(235,225,185,0.28)', x, y, 1, 1);
  }
}
