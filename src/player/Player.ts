import { CONFIG } from '../game/GameConfig';
import type { Box } from '../systems/CollisionSystem';
import type { TileMap } from '../world/TileMap';
import { moveBox, normalize } from './PlayerMovement';

export class Player {
  readonly box: Box;
  facing: 'up' | 'down' | 'left' | 'right' = 'down';
  walkTime = 0;

  constructor(x: number, y: number) {
    this.box = { x, y, halfW: 5, halfH: 4 };
  }

  update(map: TileMap, axis: [number, number], running: boolean, dt: number): void {
    const [x, y] = normalize(...axis);
    if (x === 0 && y === 0) { this.walkTime = 0; return; }
    const speed = running ? CONFIG.runSpeed : CONFIG.walkSpeed;
    moveBox(map, this.box, x * speed * dt, y * speed * dt);
    this.walkTime += dt * (running ? 1.6 : 1);
    if (x !== 0) this.facing = x < 0 ? 'left' : 'right';
    else this.facing = y < 0 ? 'up' : 'down';
  }

  /** (box.x, box.y) is the centre of the feet. */
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.box.x), y = Math.round(this.box.y);
    const step = this.walkTime > 0 ? Math.floor(this.walkTime * 8) % 2 : -1;
    const rect = (c: string, dx: number, dy: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x + dx, y + dy, w, h); };
    rect('rgba(0,0,0,0.3)', -5, 2, 10, 3);
    rect('#2b2b45', -4, 0, 3, step === 0 ? 2 : 4);
    rect('#2b2b45', 1, 0, 3, step === 1 ? 2 : 4);
    rect('#c8423b', -5, -7, 10, 7);
    rect('#f0c090', -4, -14, 8, 7);
    rect('#5a3825', -4, -15, 8, this.facing === 'up' ? 7 : 3);
    if (this.facing === 'down') { rect('#222', -2, -11, 1, 2); rect('#222', 1, -11, 1, 2); }
    if (this.facing === 'left') rect('#222', -3, -11, 1, 2);
    if (this.facing === 'right') rect('#222', 2, -11, 1, 2);
  }
}
