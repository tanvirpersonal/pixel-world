import { CameraController } from '../camera/CameraController';
import { Player } from '../player/Player';
import { InputManager } from '../systems/InputManager';
import { TERRAIN, Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';
import { findSpawn, generateWorld, hash2 } from '../world/WorldGenerator';
import { CONFIG } from './GameConfig';

const T = CONFIG.tileSize;

export class Game {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: TileMap = generateWorld(CONFIG.mapWidth, CONFIG.mapHeight, CONFIG.seed);
  private readonly input = new InputManager(window);
  private readonly player: Player;
  private readonly camera: CameraController;
  private last = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly status: HTMLElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported by this browser');
    this.ctx = ctx;
    const spawn = findSpawn(this.map);
    this.player = new Player((spawn.x + 0.5) * T, (spawn.y + 0.5) * T);
    this.camera = new CameraController(this.player.box.x, this.player.box.y);
  }

  start(): void {
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    if (this.canvas.width !== window.innerWidth || this.canvas.height !== window.innerHeight) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
    this.player.update(this.map, this.input.axis(), this.input.down('ShiftLeft', 'ShiftRight'), dt);
    this.camera.zoomBy(this.input.takeWheel());
    this.camera.update(this.player.box.x, this.player.box.y, this.canvas.width, this.canvas.height, this.map.width * T, this.map.height * T, dt);
    this.render(now / 1000);
    requestAnimationFrame(this.frame);
  };

  private render(time: number): void {
    const { ctx, canvas, camera } = this;
    const z = camera.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(z, 0, 0, z, Math.round(canvas.width / 2 - camera.x * z), Math.round(canvas.height / 2 - camera.y * z));
    const hw = canvas.width / z / 2, hh = canvas.height / z / 2;
    const x0 = Math.max(0, Math.floor((camera.x - hw) / T) - 1), x1 = Math.min(this.map.width - 1, Math.ceil((camera.x + hw) / T) + 1);
    const y0 = Math.max(0, Math.floor((camera.y - hh) / T) - 1), y1 = Math.min(this.map.height - 1, Math.ceil((camera.y + hh) / T) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.drawTile(x, y, time);
    this.player.draw(ctx);
    const tx = Math.floor(this.player.box.x / T), ty = Math.floor(this.player.box.y / T);
    const text = `${TERRAIN[this.map.get(tx, ty)].name} (${tx}, ${ty})`;
    if (this.status.textContent !== text) this.status.textContent = text;
  }

  private drawTile(x: number, y: number, time: number): void {
    const t = this.map.get(x, y), info = TERRAIN[t], ctx = this.ctx;
    const px = x * T, py = y * T;
    ctx.fillStyle = info.color;
    ctx.fillRect(px, py, T + 0.5, T + 0.5);
    ctx.fillStyle = info.detail;
    const a = Math.floor(hash2(x, y, 7) * 10), b = Math.floor(hash2(x, y, 8) * 10);
    if (t === Terrain.Water || t === Terrain.DeepWater) {
      const drift = Math.floor((time * 4 + a) % 10);
      ctx.fillRect(px + drift, py + 2 + b, 5, 1);
    } else if (t === Terrain.Forest) {
      ctx.fillStyle = '#5a3825'; ctx.fillRect(px + 7, py + 10, 2, 4);
      ctx.fillStyle = info.detail; ctx.fillRect(px + 3, py + 6, 10, 5); ctx.fillRect(px + 5, py + 2, 6, 4);
    } else if (t === Terrain.Mountain) {
      ctx.fillStyle = '#55535b'; ctx.fillRect(px + 2, py + 10, 12, 4); ctx.fillRect(px + 4, py + 6, 8, 4);
      ctx.fillStyle = info.detail; ctx.fillRect(px + 6, py + 3, 4, 3);
    } else {
      ctx.fillRect(px + a + 2, py + b + 2, 1, 2);
      ctx.fillRect(px + b + 3, py + ((a * 3) % 12) + 1, 1, 1);
    }
  }
}
