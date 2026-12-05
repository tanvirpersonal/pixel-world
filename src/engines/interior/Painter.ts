import { InteriorProp, RoomSpec } from './Layout';

export interface PaintContext {
  ctx: CanvasRenderingContext2D;
  originX: number;
  originY: number;
  tileSize: number;
  time: number;
  chestOpen: boolean;
}

export function drawRoom(p: PaintContext, room: RoomSpec): void {
  const { ctx, originX, originY, tileSize: ts, time } = p;
  const roomW = room.width * ts;
  const roomH = room.height * ts;

  // Deep atmospheric cabin backdrop with subtle radial warmth
  ctx.fillStyle = '#0e0b09';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Outer timber frame & soft drop shadow around cabin footprint
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(originX - 8, originY - 6, roomW + 16, roomH + 18);
  ctx.fillStyle = '#24150d';
  ctx.fillRect(originX - 5, originY - 5, roomW + 10, roomH + 10);
  ctx.strokeStyle = '#4e321e';
  ctx.lineWidth = 2;
  ctx.strokeRect(originX - 4, originY - 4, roomW + 8, roomH + 8);

  // 1. Rich wooden plank floor with staggered joints, wood grain & edge bevels
  for (let y = 1; y < room.height; y++) {
    for (let x = 0; x < room.width; x++) {
      const px = originX + x * ts;
      const py = originY + y * ts;
      const plankVariant = (x * 7 + y * 13) % 4;
      const tones = ['#734728', '#6b4123', '#7a4c2b', '#633b1f'];
      ctx.fillStyle = tones[plankVariant];
      ctx.fillRect(px, py, ts, ts);

      // Horizontal plank grooves (2 planks per tile)
      const half = Math.floor(ts / 2);
      ctx.fillStyle = '#3d2210';
      ctx.fillRect(px, py, ts, 1);
      ctx.fillRect(px, py + half, ts, 1);

      // Subtle top highlight on each plank for 3D bevel
      ctx.fillStyle = 'rgba(255, 214, 165, 0.08)';
      ctx.fillRect(px, py + 1, ts, 1);
      ctx.fillRect(px, py + half + 1, ts, 1);

      // Staggered vertical board seams
      const seamX1 = ((x * 19 + y * 11) % (ts - 4)) + 2;
      const seamX2 = ((x * 23 + y * 17) % (ts - 4)) + 2;
      ctx.fillStyle = '#472814';
      ctx.fillRect(px + seamX1, py + 1, 1, half - 1);
      ctx.fillRect(px + seamX2, py + half + 1, 1, ts - half - 1);

      // Fine wood grain streaks & occasional knot
      ctx.fillStyle = 'rgba(42, 22, 10, 0.28)';
      ctx.fillRect(px + 3, py + 4, Math.floor(ts * 0.45), 1);
      ctx.fillRect(px + Math.floor(ts * 0.35), py + half + 5, Math.floor(ts * 0.4), 1);
      if ((x + y) % 5 === 0) {
        ctx.fillStyle = '#4a2914';
        ctx.fillRect(px + Math.floor(ts * 0.6), py + 3, 2, 2);
      }
    }
  }

  // Soft ambient occlusion shadow cast onto the floor by the back & side walls
  const northAO = ctx.createLinearGradient(0, originY + ts, 0, originY + ts * 1.65);
  northAO.addColorStop(0, 'rgba(18, 9, 4, 0.48)');
  northAO.addColorStop(1, 'rgba(18, 9, 4, 0)');
  ctx.fillStyle = northAO;
  ctx.fillRect(originX, originY + ts, roomW, ts * 0.65);

  const westAO = ctx.createLinearGradient(originX, 0, originX + ts * 0.45, 0);
  westAO.addColorStop(0, 'rgba(18, 9, 4, 0.35)');
  westAO.addColorStop(1, 'rgba(18, 9, 4, 0)');
  ctx.fillStyle = westAO;
  ctx.fillRect(originX, originY + ts, ts * 0.45, roomH - ts);

  const eastAO = ctx.createLinearGradient(originX + roomW, 0, originX + roomW - ts * 0.45, 0);
  eastAO.addColorStop(0, 'rgba(18, 9, 4, 0.35)');
  eastAO.addColorStop(1, 'rgba(18, 9, 4, 0)');
  ctx.fillStyle = eastAO;
  ctx.fillRect(originX + roomW - ts * 0.45, originY + ts, ts * 0.45, roomH - ts);

  // 2. Back log wall (row 0) with rounded horizontal logs, chinking, vertical beams & baseboard
  for (let x = 0; x < room.width; x++) {
    const px = originX + x * ts;
    const py = originY;

    // Wall base
    ctx.fillStyle = '#3b2314';
    ctx.fillRect(px, py, ts, ts);

    // Three stacked rounded timber logs per wall tile
    const logH = Math.floor((ts - 4) / 3);
    for (let i = 0; i < 3; i++) {
      const ly = py + i * logH;
      ctx.fillStyle = i % 2 === 0 ? '#54331d' : '#4c2d19';
      ctx.fillRect(px, ly, ts, logH - 1);
      // Top highlight on each log
      ctx.fillStyle = '#6e4529';
      ctx.fillRect(px, ly, ts, 2);
      // Mortar/chinking line between logs
      ctx.fillStyle = '#26150b';
      ctx.fillRect(px, ly + logH - 1, ts, 1);
    }

    // Wooden wainscoting / baseboard trim along bottom of back wall
    ctx.fillStyle = '#2d190d';
    ctx.fillRect(px, py + ts - 4, ts, 4);
    ctx.fillStyle = '#633d23';
    ctx.fillRect(px, py + ts - 4, ts, 1);

    // Vertical support timber posts every 3 tiles and on corners
    if (x === 0 || x === room.width - 1 || x % 3 === 0) {
      ctx.fillStyle = '#2b180c';
      ctx.fillRect(px, py, 3, ts);
      ctx.fillStyle = '#5c3820';
      ctx.fillRect(px + 1, py, 1, ts);
    }
  }

  // 3. Doorway exit threshold on bottom edge with welcome mat & daylight spill
  const doorPx = originX + room.doorX * ts;
  const doorPy = originY + (room.height - 1) * ts;

  // Warm outdoor light spill on floor inside doorway
  const doorGlow = ctx.createLinearGradient(0, doorPy + ts, 0, doorPy - ts * 0.5);
  doorGlow.addColorStop(0, 'rgba(255, 224, 155, 0.34)');
  doorGlow.addColorStop(1, 'rgba(255, 224, 155, 0)');
  ctx.fillStyle = doorGlow;
  ctx.fillRect(doorPx - 4, doorPy - ts * 0.5, ts + 8, ts * 1.5);

  // Coir welcome mat just inside the door
  ctx.fillStyle = '#8c6239';
  ctx.fillRect(doorPx + 3, doorPy + Math.floor(ts * 0.45), ts - 6, Math.floor(ts * 0.36));
  ctx.strokeStyle = '#54381d';
  ctx.lineWidth = 1;
  ctx.strokeRect(doorPx + 3.5, doorPy + Math.floor(ts * 0.45) + 0.5, ts - 7, Math.floor(ts * 0.36) - 1);

  // Threshold sill & door jamb posts
  ctx.fillStyle = '#d4a359';
  ctx.fillRect(doorPx + 2, doorPy + ts - 5, ts - 4, 5);
  ctx.fillStyle = '#fff0c2';
  ctx.fillRect(doorPx + 4, doorPy + ts - 2, ts - 8, 2);
  ctx.fillStyle = '#3b2212';
  ctx.fillRect(doorPx, doorPy + ts - 7, 3, 7);
  ctx.fillRect(doorPx + ts - 3, doorPy + ts - 7, 3, 7);

  // 4. Draw props in layered order: floor rugs & windows first, then solid furniture
  for (const prop of room.props) {
    if (prop.kind === 'rug' || prop.kind === 'window') {
      drawProp(p, prop);
    }
  }
  for (const prop of room.props) {
    if (prop.kind !== 'rug' && prop.kind !== 'window') {
      drawProp(p, prop);
    }
  }

  // 5. Dynamic multi-source warm lighting (hearth fire + bedside lantern)
  const flicker = 0.9 + 0.1 * Math.sin(time * 9.5) + 0.04 * Math.cos(time * 15.2);
  for (const prop of room.props) {
    if (prop.kind === 'hearth') {
      const cx = originX + (prop.x + 0.5) * ts;
      const cy = originY + (prop.y + 0.65) * ts;
      const radius = ts * 3.8 * flicker;
      const grad = ctx.createRadialGradient(cx, cy, ts * 0.15, cx, cy, radius);
      grad.addColorStop(0, 'rgba(255, 195, 95, 0.36)');
      grad.addColorStop(0.45, 'rgba(255, 130, 45, 0.14)');
      grad.addColorStop(1, 'rgba(255, 110, 30, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(originX, originY, roomW, roomH);
    } else if (prop.kind === 'lamp') {
      const lx = originX + (prop.x + 0.5) * ts;
      const ly = originY + (prop.y + 0.5) * ts;
      const lRad = ts * 2.2 * (0.96 + 0.04 * Math.sin(time * 6));
      const lGrad = ctx.createRadialGradient(lx, ly, 2, lx, ly, lRad);
      lGrad.addColorStop(0, 'rgba(255, 225, 135, 0.28)');
      lGrad.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = lGrad;
      ctx.fillRect(originX, originY, roomW, roomH);
    }
  }

  // 6. Subtle cozy corner vignette inside room boundaries
  const vig = ctx.createRadialGradient(
    originX + roomW * 0.5,
    originY + roomH * 0.5,
    Math.min(roomW, roomH) * 0.32,
    originX + roomW * 0.5,
    originY + roomH * 0.5,
    Math.max(roomW, roomH) * 0.72,
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(10, 5, 2, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(originX, originY, roomW, roomH);
}

function drawContactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(15, 7, 2, 0.34)';
  ctx.fillRect(x + 2, y + h - 2, w - 3, 4);
}

function drawProp(p: PaintContext, prop: InteriorProp): void {
  const { ctx, originX, originY, tileSize: ts, time, chestOpen } = p;
  const px = originX + prop.x * ts;
  const py = originY + prop.y * ts;
  const pw = prop.w * ts;
  const ph = prop.h * ts;

  switch (prop.kind) {
    case 'rug': {
      // Woven crimson & gold patterned cabin rug with fringe tassels
      ctx.fillStyle = 'rgba(20, 10, 4, 0.25)';
      ctx.fillRect(px + 4, py + 5, pw - 6, ph - 6);

      ctx.fillStyle = '#7c2424';
      ctx.fillRect(px + 3, py + 4, pw - 6, ph - 8);

      // Gold geometric border
      ctx.strokeStyle = '#d4a24c';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 6, py + 7, pw - 12, ph - 14);

      // Inner navy/teal medallion
      ctx.fillStyle = '#243b4a';
      ctx.fillRect(px + 10, py + 11, pw - 20, ph - 22);
      ctx.strokeStyle = '#e6c27a';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 10.5, py + 11.5, pw - 21, ph - 23);

      // Center diamond motif
      const cx = px + pw / 2;
      const cy = py + ph / 2;
      ctx.fillStyle = '#c84b31';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx + 10, cy);
      ctx.lineTo(cx, cy + 8);
      ctx.lineTo(cx - 10, cy);
      ctx.closePath();
      ctx.fill();

      // Tassel fringes on top and bottom edges
      ctx.fillStyle = '#e8d5b5';
      for (let fx = px + 5; fx < px + pw - 5; fx += 4) {
        ctx.fillRect(fx, py + 2, 2, 2);
        ctx.fillRect(fx, py + ph - 4, 2, 2);
      }
      break;
    }

    case 'window': {
      // Recessed cabin window on back wall with sky gradient, mullions & sunbeam shaft
      const wx = px + 5;
      const wy = py + 4;
      const ww = pw - 10;
      const wh = ph - 10;

      // Exterior daylight pane
      const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
      sky.addColorStop(0, '#7cc6fe');
      sky.addColorStop(1, '#cdeaff');
      ctx.fillStyle = sky;
      ctx.fillRect(wx, wy, ww, wh);

      // Distant pine silhouette inside window glass
      ctx.fillStyle = '#3b6e52';
      ctx.beginPath();
      ctx.moveTo(wx + 3, wy + wh);
      ctx.lineTo(wx + Math.floor(ww * 0.35), wy + Math.floor(wh * 0.45));
      ctx.lineTo(wx + Math.floor(ww * 0.7), wy + wh);
      ctx.fill();

      // Specular glass reflection streak
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(wx + 2, wy + 2, 2, wh - 5);

      // Wooden frame & cross mullions
      ctx.strokeStyle = '#2d180c';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = '#3d2212';
      ctx.fillRect(wx + Math.floor(ww / 2) - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + Math.floor(wh / 2) - 1, ww, 2);

      // Window sill
      ctx.fillStyle = '#7a4d2b';
      ctx.fillRect(wx - 2, wy + wh, ww + 4, 3);

      // Soft angled sunbeam projected onto the wooden floor below
      const beam = ctx.createLinearGradient(0, py + ts, 0, py + ts * 2.5);
      beam.addColorStop(0, 'rgba(215, 240, 255, 0.2)');
      beam.addColorStop(1, 'rgba(215, 240, 255, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(wx, py + ts);
      ctx.lineTo(wx + ww, py + ts);
      ctx.lineTo(wx + ww + 8, py + ts * 2.4);
      ctx.lineTo(wx - 4, py + ts * 2.4);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'bed': {
      drawContactShadow(ctx, px + 2, py + 2, pw - 4, ph - 4);
      // Carved oak bed frame
      ctx.fillStyle = '#4e2c16';
      ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      ctx.strokeStyle = '#2a1509';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 2.5, py + 2.5, pw - 5, ph - 5);

      // Headboard with corner posts
      ctx.fillStyle = '#6b3e21';
      ctx.fillRect(px + 2, py + 2, pw - 4, 8);
      ctx.fillStyle = '#87512e';
      ctx.fillRect(px + 2, py + 2, 4, 9);
      ctx.fillRect(px + pw - 6, py + 2, 4, 9);

      // Crisp white sheet & quilted crimson blanket
      ctx.fillStyle = '#f2ece1';
      ctx.fillRect(px + 5, py + 10, pw - 10, ph - 15);
      ctx.fillStyle = '#a83232';
      ctx.fillRect(px + 5, py + Math.floor(ph * 0.36), pw - 10, ph - Math.floor(ph * 0.36) - 5);

      // Blanket fold trim & subtle quilt stitching
      ctx.fillStyle = '#d98a6c';
      ctx.fillRect(px + 5, py + Math.floor(ph * 0.36), pw - 10, 4);
      ctx.fillStyle = 'rgba(60, 15, 15, 0.25)';
      ctx.fillRect(px + Math.floor(pw / 2), py + Math.floor(ph * 0.42), 1, ph - Math.floor(ph * 0.42) - 6);

      // Twin plump pillows with shading
      const pillowW = Math.floor((pw - 16) / 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 7, py + 11, pillowW, 9);
      ctx.fillRect(px + pw - 7 - pillowW, py + 11, pillowW, 9);
      ctx.fillStyle = '#d6cfc2';
      ctx.fillRect(px + 7, py + 18, pillowW, 2);
      ctx.fillRect(px + pw - 7 - pillowW, py + 18, pillowW, 2);

      // Footboard rail
      ctx.fillStyle = '#5c341b';
      ctx.fillRect(px + 2, py + ph - 6, pw - 4, 4);
      break;
    }

    case 'lamp': {
      drawContactShadow(ctx, px + 4, py + 4, pw - 8, ph - 6);
      // Small wooden nightstand
      ctx.fillStyle = '#5c351c';
      ctx.fillRect(px + 5, py + 8, pw - 10, ph - 10);
      ctx.fillStyle = '#7c4a29';
      ctx.fillRect(px + 4, py + 7, pw - 8, 4);

      // Brass lantern base & glowing glass globe
      const cx = px + Math.floor(pw / 2);
      const cy = py + 11;
      ctx.fillStyle = '#8c6239';
      ctx.fillRect(cx - 4, cy + 3, 8, 3);
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
      // Lantern cap
      ctx.fillStyle = '#3b2818';
      ctx.fillRect(cx - 4, cy - 5, 8, 2);
      break;
    }

    case 'hearth': {
      drawContactShadow(ctx, px + 1, py + 2, pw - 2, ph - 2);
      // Cobblestone chimney breast & mantel
      ctx.fillStyle = '#4e5259';
      ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);

      // Stone brick mortar lines
      ctx.fillStyle = '#35383d';
      ctx.fillRect(px + 1, py + 7, pw - 2, 1);
      ctx.fillRect(px + 1, py + 14, pw - 2, 1);
      ctx.fillRect(px + Math.floor(pw * 0.45), py + 1, 1, 6);
      ctx.fillRect(px + Math.floor(pw * 0.7), py + 7, 1, 7);

      // Timber mantel shelf
      ctx.fillStyle = '#5c341a';
      ctx.fillRect(px, py + 4, pw, 3);
      ctx.fillStyle = '#854f2b';
      ctx.fillRect(px, py + 4, pw, 1);

      // Recessed dark firebox
      ctx.fillStyle = '#171210';
      ctx.fillRect(px + 5, py + 10, pw - 10, ph - 11);

      // Charred logs & glowing embers
      ctx.fillStyle = '#3a2012';
      ctx.fillRect(px + 7, py + ph - 5, pw - 14, 3);
      ctx.fillStyle = '#ff4d1a';
      ctx.fillRect(px + 8, py + ph - 4, pw - 16, 2);

      // Animated multi-layered flame tongues
      const f = Math.sin(time * 12) * 2;
      const f2 = Math.cos(time * 16) * 1.5;
      ctx.fillStyle = '#ff6b1a';
      ctx.fillRect(px + 7, py + 13 - f * 0.5, pw - 14, ph - 17 + f * 0.5);
      ctx.fillStyle = '#ffbe2e';
      ctx.fillRect(px + 9, py + 15 - f2 * 0.5, pw - 18, ph - 20 + f2 * 0.5);
      ctx.fillStyle = '#fff6b3';
      ctx.fillRect(px + 12, py + 18, pw - 24, ph - 24);
      break;
    }

    case 'bookshelf': {
      drawContactShadow(ctx, px + 2, py + 2, pw - 4, ph - 2);
      // Dark walnut bookcase
      ctx.fillStyle = '#472814';
      ctx.fillRect(px + 2, py + 1, pw - 4, ph - 2);
      ctx.fillStyle = '#291509';
      ctx.fillRect(px + 4, py + 3, pw - 8, ph - 6);

      // Two shelves of colorful leather-bound books
      const bookColors = ['#b83b3b', '#3b73b8', '#459656', '#d49b35', '#87489e', '#c96236'];
      for (let shelf = 0; shelf < 2; shelf++) {
        const sy = py + 4 + shelf * Math.floor((ph - 8) / 2);
        const sh = Math.floor((ph - 10) / 2);
        let bx = px + 5;
        let idx = shelf * 3;
        while (bx < px + pw - 7) {
          const bw = 3 + (idx % 2);
          ctx.fillStyle = bookColors[idx % bookColors.length];
          ctx.fillRect(bx, sy + (idx % 2), bw, sh - (idx % 2));
          // Gold spine band
          ctx.fillStyle = 'rgba(255, 230, 150, 0.45)';
          ctx.fillRect(bx, sy + 2, bw, 1);
          bx += bw + 1;
          idx++;
        }
        // Wooden shelf divider
        ctx.fillStyle = '#63391e';
        ctx.fillRect(px + 3, sy + sh, pw - 6, 2);
      }
      break;
    }

    case 'table': {
      drawContactShadow(ctx, px + 3, py + 5, pw - 6, ph - 6);
      // Turned wooden table legs
      ctx.fillStyle = '#3b2110';
      ctx.fillRect(px + 5, py + ph - 7, 4, 6);
      ctx.fillRect(px + pw - 9, py + ph - 7, 4, 6);

      // Thick bevelled oak tabletop
      ctx.fillStyle = '#6b3e1f';
      ctx.fillRect(px + 3, py + 4, pw - 6, ph - 9);
      ctx.fillStyle = '#8f562e';
      ctx.fillRect(px + 4, py + 5, pw - 8, ph - 12);

      // Plank seams on tabletop
      ctx.fillStyle = '#543017';
      ctx.fillRect(px + 4, py + Math.floor(ph * 0.45), pw - 8, 1);

      // Table runner & ceramic mug/plate detail
      ctx.fillStyle = '#c94a38';
      ctx.fillRect(px + Math.floor(pw * 0.42), py + 5, Math.floor(pw * 0.16), ph - 11);
      ctx.fillStyle = '#ebe3d5';
      ctx.fillRect(px + 8, py + 9, 5, 5);
      ctx.fillStyle = '#d4a359';
      ctx.fillRect(px + pw - 13, py + 12, 4, 4);
      break;
    }

    case 'chair': {
      drawContactShadow(ctx, px + 6, py + 7, pw - 12, ph - 10);
      // High backrest & cushioned seat
      ctx.fillStyle = '#4e2c16';
      ctx.fillRect(px + 7, py + 4, pw - 14, 5);
      ctx.fillStyle = '#754424';
      ctx.fillRect(px + 6, py + 9, pw - 12, ph - 15);
      ctx.fillStyle = '#a84432';
      ctx.fillRect(px + 8, py + 10, pw - 16, ph - 18);
      break;
    }

    case 'chest': {
      drawContactShadow(ctx, px + 3, py + 5, pw - 6, ph - 6);
      // Iron-banded treasure chest
      ctx.fillStyle = '#5c3318';
      ctx.fillRect(px + 3, py + 6, pw - 6, ph - 8);
      ctx.fillStyle = '#7d4723';
      ctx.fillRect(px + 4, py + 7, pw - 8, Math.floor((ph - 10) / 2));

      // Dark iron reinforcement straps
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(px + 4, py + 6, 3, ph - 8);
      ctx.fillRect(px + pw - 7, py + 6, 3, ph - 8);

      // Brass clasp & lockplate
      ctx.fillStyle = chestOpen ? '#78e08f' : '#f5c542';
      ctx.fillRect(px + Math.floor(pw / 2) - 2, py + Math.floor(ph / 2) - 1, 4, 5);
      ctx.fillStyle = '#9e7614';
      ctx.fillRect(px + Math.floor(pw / 2) - 1, py + Math.floor(ph / 2) + 1, 2, 2);

      // Open lid state showing interior glow
      if (chestOpen) {
        ctx.fillStyle = '#261408';
        ctx.fillRect(px + 4, py + 4, pw - 8, 5);
        ctx.fillStyle = '#ffeaa7';
        ctx.fillRect(px + 6, py + 7, pw - 12, 2);
      }
      break;
    }

    case 'plant': {
      drawContactShadow(ctx, px + 6, py + 6, pw - 12, ph - 8);
      // Terracotta pot
      ctx.fillStyle = '#b55233';
      ctx.fillRect(px + 8, py + ph - 11, pw - 16, 8);
      ctx.fillStyle = '#cf6644';
      ctx.fillRect(px + 7, py + ph - 12, pw - 14, 3);

      // Lush layered green foliage
      const cx = px + Math.floor(pw / 2);
      const cy = py + ph - 15;
      ctx.fillStyle = '#2d6a3e';
      ctx.fillRect(cx - 7, cy - 3, 14, 6);
      ctx.fillStyle = '#3e8e52';
      ctx.fillRect(cx - 5, cy - 6, 10, 6);
      ctx.fillStyle = '#5bb36b';
      ctx.fillRect(cx - 3, cy - 8, 6, 4);
      break;
    }

    case 'barrel': {
      drawContactShadow(ctx, px + 5, py + 5, pw - 10, ph - 7);
      // Oak storage barrel with iron hoops
      ctx.fillStyle = '#6b4022';
      ctx.fillRect(px + 6, py + 5, pw - 12, ph - 8);
      ctx.fillStyle = '#87532e';
      ctx.fillRect(px + 8, py + 5, pw - 16, ph - 8);
      // Iron hoops
      ctx.fillStyle = '#333840';
      ctx.fillRect(px + 6, py + 8, pw - 12, 2);
      ctx.fillRect(px + 6, py + ph - 7, pw - 12, 2);
      // Barrel lid rim
      ctx.fillStyle = '#4a2a14';
      ctx.fillRect(px + 7, py + 5, pw - 14, 2);
      break;
    }
  }
}
