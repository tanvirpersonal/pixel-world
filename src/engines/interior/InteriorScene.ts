import { blocked, FURNITURE, nearestFurniture, ROOM_H, ROOM_W, SPAWN, type Furniture } from './Layout';
import { paintFurniture, paintLight, paintShell } from './Painter';

const SPEED = 62;

/** One visit inside a cabin: the player's room position and the room renderer. */
export class InteriorScene {
  x: number = SPAWN.x;
  y: number = SPAWN.y;

  move(ax: number, ay: number, dt: number): void {
    const len = Math.max(1, Math.hypot(ax, ay));
    const nx = this.x + (ax / len) * SPEED * dt;
    if (!blocked(nx, this.y)) this.x = nx;
    const ny = this.y + (ay / len) * SPEED * dt;
    if (!blocked(this.x, ny)) this.y = ny;
  }

  target(): Furniture | null {
    return nearestFurniture(this.x, this.y);
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, night: number, drawPlayer: (x: number, y: number) => void): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0a10';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    const scale = Math.max(1, Math.min(width / (ROOM_W + 16), height / (ROOM_H + 16)));
    ctx.setTransform(scale, 0, 0, scale, Math.round((width - ROOM_W * scale) / 2), Math.round((height - ROOM_H * scale) / 2));
    paintShell(ctx, night);
    const items = [
      ...FURNITURE.map((f) => ({ y: f.y + f.h, draw: () => paintFurniture(ctx, f, time) })),
      { y: this.y, draw: () => drawPlayer(this.x, this.y) },
    ].sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
    paintLight(ctx, night);
    const near = this.target();
    if (near) {
      ctx.font = '7px ui-monospace, monospace';
      ctx.textAlign = 'center';
      const lx = near.x + near.w / 2, ly = near.kind === 'door' ? near.y - 12 : near.y - 16;
      const w = ctx.measureText(near.label).width + 8;
      ctx.fillStyle = 'rgba(14,18,32,0.92)';
      ctx.fillRect(lx - w / 2 - 1, ly - 8, w + 2, 12);
      ctx.fillStyle = '#d4a359';
      ctx.fillRect(lx - w / 2 - 1, ly - 8, w + 2, 1);
      ctx.fillStyle = '#ffe7a8';
      ctx.fillText(near.label, lx, ly + 1);
    }
  }
}
