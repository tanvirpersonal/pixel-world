import { RoomSpec } from './Layout';
import { drawRoom } from './Painter';
import { ChestItem, CabinStash } from './Stash';

export interface InteriorState {
  cabinKey: string;
  room: RoomSpec;
  playerX: number;
  playerY: number;
  chestOpen: boolean;
  bannerText: string | null;
  bannerTimer: number;
  time: number;
}

export class InteriorScene {
  private state: InteriorState | null = null;
  private stashes = new Map<string, CabinStash>();

  isActive(): boolean {
    return this.state !== null;
  }

  getState(): InteriorState | null {
    return this.state;
  }

  exportStashes(): Record<string, ChestItem[]> {
    const out: Record<string, ChestItem[]> = {};
    for (const [key, stash] of this.stashes.entries()) {
      out[key] = stash.items.map((i) => ({ ...i }));
    }
    return out;
  }

  importStashes(raw: Record<string, ChestItem[]> | undefined): void {
    this.stashes.clear();
    if (!raw) return;
    for (const [key, items] of Object.entries(raw)) {
      if (Array.isArray(items)) {
        this.stashes.set(key, {
          items: items.map((i) => ({ id: String(i.id), name: String(i.name), count: Number(i.count) || 1 })),
        });
      }
    }
  }

  enter(cabinKey: string, room: RoomSpec): void {
    if (!this.stashes.has(cabinKey)) {
      this.stashes.set(cabinKey, {
        items: [
          { id: 'wood', name: 'Seasoned Logs', count: 6 },
          { id: 'berries', name: 'Wild Berries', count: 4 },
        ],
      });
    }
    this.state = {
      cabinKey,
      room,
      playerX: room.doorX,
      playerY: room.height - 2,
      chestOpen: false,
      bannerText: null,
      bannerTimer: 0,
      time: 0,
    };
  }

  exit(): void {
    this.state = null;
  }

  /** Advance interior simulation. Returns true when player walks out the door. */
  update(dt: number, moveX: number, moveY: number, interactPressed: boolean): boolean {
    const s = this.state;
    if (!s) return false;

    s.time += dt;
    if (s.bannerTimer > 0) {
      s.bannerTimer = Math.max(0, s.bannerTimer - dt);
      if (s.bannerTimer === 0) s.bannerText = null;
    }

    const speed = 4.2;
    const nx = s.playerX + moveX * speed * dt;
    const ny = s.playerY + moveY * speed * dt;

    // Step through the doorway on the bottom edge to return outside
    if (
      ny >= s.room.height - 1.15 &&
      Math.abs(nx - s.room.doorX) < 0.7 &&
      moveY > 0.1
    ) {
      this.exit();
      return true;
    }

    if (this.canStandAt(nx, s.playerY)) s.playerX = nx;
    if (this.canStandAt(s.playerX, ny)) s.playerY = ny;

    if (interactPressed) {
      this.handleInteract();
    }

    return false;
  }

  private canStandAt(x: number, y: number): boolean {
    const s = this.state;
    if (!s) return false;
    const half = 0.28;
    if (x - half < 0 || x + half >= s.room.width) return false;
    if (y - half < 1 || y + half >= s.room.height) return false;

    for (const prop of s.room.props) {
      if (!prop.solid) continue;
      if (
        x + half > prop.x &&
        x - half < prop.x + prop.w &&
        y + half > prop.y &&
        y - half < prop.y + prop.h
      ) {
        return false;
      }
    }
    return true;
  }

  private handleInteract(): void {
    const s = this.state;
    if (!s) return;

    for (const prop of s.room.props) {
      if (!prop.interactive) continue;
      const cx = prop.x + prop.w * 0.5;
      const cy = prop.y + prop.h * 0.5;
      if (Math.hypot(s.playerX - cx, s.playerY - cy) > 1.6) continue;

      if (prop.interactive === 'chest') {
        s.chestOpen = !s.chestOpen;
        const stash = this.stashes.get(s.cabinKey);
        const summary =
          stash && stash.items.length > 0
            ? stash.items.map((i) => `${i.name} x${i.count}`).join(', ')
            : 'Empty chest';
        s.bannerText = s.chestOpen ? `Chest: ${summary}` : 'Closed chest';
        s.bannerTimer = 3.5;
        return;
      }
      if (prop.interactive === 'hearth') {
        s.bannerText = 'The hearth fire warms the cabin.';
        s.bannerTimer = 2.5;
        return;
      }
      if (prop.interactive === 'bed') {
        s.bannerText = 'A sturdy wooden bed with wool blankets.';
        s.bannerTimer = 2.5;
        return;
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const s = this.state;
    if (!s) return;

    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const ts = Math.max(24, Math.floor(Math.min((w * 0.86) / s.room.width, (h * 0.82) / s.room.height)));
    const originX = Math.floor((w - s.room.width * ts) / 2);
    const originY = Math.floor((h - s.room.height * ts) / 2);

    drawRoom(
      {
        ctx,
        originX,
        originY,
        tileSize: ts,
        time: s.time,
        chestOpen: s.chestOpen,
      },
      s.room,
    );

    // Draw player inside cabin with grounded shadow and pixel-art shading
    const px = Math.floor(originX + s.playerX * ts);
    const py = Math.floor(originY + s.playerY * ts);
    const r = Math.max(6, Math.floor(ts * 0.28));

    // Grounded contact shadow (rect-based for mock canvas compatibility)
    ctx.fillStyle = 'rgba(12, 6, 2, 0.45)';
    ctx.fillRect(px - r - 1, py + r - 3, (r + 1) * 2, 4);

    // Boots
    ctx.fillStyle = '#3b2212';
    ctx.fillRect(px - r + 2, py + r - 4, Math.floor(r * 0.7), 4);
    ctx.fillRect(px + 1, py + r - 4, Math.floor(r * 0.7), 4);

    // Tunic & shaded vest
    ctx.fillStyle = '#3a7bd5';
    ctx.fillRect(px - r + 1, py - r + 4, (r - 1) * 2, r * 2 - 7);
    ctx.fillStyle = '#285699';
    ctx.fillRect(px - r + 1, py - r + 4, 3, r * 2 - 7);

    // Head & hair highlight
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(px - r + 3, py - r - 2, (r - 3) * 2, r);
    ctx.fillStyle = '#4a2c18';
    ctx.fillRect(px - r + 3, py - r - 3, (r - 3) * 2, 3);

    // Subtle proximity interaction prompt pill above player
    const nearProp = this.getNearbyInteractive();
    if (nearProp) {
      const label =
        nearProp === 'chest'
          ? '[E] Chest'
          : nearProp === 'hearth'
            ? '[E] Warmth'
            : '[E] Bed';
      ctx.font = 'bold 11px monospace';
      const tw = typeof ctx.measureText === 'function' ? ctx.measureText(label).width : label.length * 7;
      const pillW = tw + 12;
      const pillH = 18;
      const pillX = Math.floor(px - pillW / 2);
      const pillY = py - r - 24;
      ctx.fillStyle = 'rgba(16, 12, 9, 0.85)';
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 1;
      ctx.strokeRect(pillX + 0.5, pillY + 0.5, pillW - 1, pillH - 1);
      ctx.fillStyle = '#ffe8b3';
      ctx.textAlign = 'center';
      ctx.fillText(label, px, pillY + 13);
    }

    // Styled wooden/parchment interaction banner
    if (s.bannerText) {
      const bw = Math.min(w - 32, 460);
      const bx = Math.floor((w - bw) / 2);
      const by = originY + s.room.height * ts + 14;
      ctx.fillStyle = 'rgba(22, 14, 9, 0.92)';
      ctx.fillRect(bx, by, bw, 32);
      ctx.strokeStyle = '#c8964e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 31);
      ctx.fillStyle = '#fff3d6';
      ctx.font = '13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(s.bannerText, w / 2, by + 20);
    }
  }

  private getNearbyInteractive(): 'chest' | 'hearth' | 'bed' | null {
    const s = this.state;
    if (!s) return null;
    for (const prop of s.room.props) {
      if (!prop.interactive) continue;
      const cx = prop.x + prop.w * 0.5;
      const cy = prop.y + prop.h * 0.5;
      if (Math.hypot(s.playerX - cx, s.playerY - cy) <= 1.6) {
        return prop.interactive;
      }
    }
    return null;
  }
}
