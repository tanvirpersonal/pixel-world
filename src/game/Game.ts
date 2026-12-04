import { CameraController } from '../camera/CameraController';
import { Player } from '../player/Player';
import { InputManager } from '../systems/InputManager';
import { TERRAIN, Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';
import { findSpawn, generateWorld, hash2 } from '../world/WorldGenerator';
import { createForest, createTreeCache, drawTrees } from '../../pixel-trees/src/index.js';
import type { Biome, Forest, TreeInstance } from '../../pixel-trees/src/index.js';
import { CONFIG } from './GameConfig';

const T = CONFIG.tileSize;
const TREE_SEASON = 'summer' as const;
const FOREST_BIOMES: Biome[] = ['temperate', 'conifer', 'birchwood', 'riverside', 'tropical'];
const BIOME_REGION_TILES = 20;

export class Game {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: TileMap;
  private readonly forests: Forest[];
  private readonly seed: number;
  private readonly treeCache = createTreeCache({ maxEntries: 512 });
  private readonly input = new InputManager(window);
  private readonly player: Player;
  private readonly camera: CameraController;
  private wood = 0;
  private last = 0;
  private running = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly status: HTMLElement, seed: number = CONFIG.seed) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported by this browser');
    this.ctx = ctx;
    this.seed = seed;
    this.map = generateWorld(CONFIG.mapWidth, CONFIG.mapHeight, this.seed);
    this.forests = FOREST_BIOMES.map((biome, index) =>
      createForest(
        { seed: this.seed + (index + 1) * 7919, biome, density: 'normal', variants: 8 },
        {
          canPlace: (tree) => {
            const tx = Math.floor(tree.x / T), ty = Math.floor(tree.y / T);
            return this.map.get(tx, ty) === Terrain.Forest && this.biomeAt(tx, ty) === biome;
          },
        },
      ),
    );
    const spawn = findSpawn(this.map);
    this.player = new Player((spawn.x + 0.5) * T, (spawn.y + 0.5) * T);
    this.camera = new CameraController(this.player.box.x, this.player.box.y);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    requestAnimationFrame(this.frame);
  }

  pause(): void {
    this.running = false;
  }

  resume(): void {
    this.start();
  }

  private frame = (now: number): void => {
    if (!this.running) return;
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

  /** Large deterministic regions give each forest a distinct ecological identity. */
  private biomeAt(tileX: number, tileY: number): Biome {
    const gx = Math.floor(tileX / BIOME_REGION_TILES);
    const gy = Math.floor(tileY / BIOME_REGION_TILES);
    const roll = hash2(gx, gy, this.seed + 505);
    if (roll < 0.18) return 'conifer';
    if (roll < 0.38) return 'birchwood';
    if (roll < 0.57) return 'riverside';
    if (roll < 0.76) return 'tropical';
    return 'temperate';
  }

  private visibleTrees(view: { x: number; y: number; width: number; height: number }): TreeInstance[] {
    return this.forests.flatMap((forest) => forest.treesVisible(view));
  }

  private harvestFacingTree(trees: TreeInstance[]): void {
    if (!this.input.consumePressed('KeyE')) return;
    const facing = this.player.facing;
    const fx = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    const fy = facing === 'up' ? -1 : facing === 'down' ? 1 : 0;
    let target: TreeInstance | undefined;
    let best = 34;
    for (const tree of trees) {
      const dx = tree.x - this.player.box.x;
      const dy = tree.y - this.player.box.y;
      const distance = Math.hypot(dx, dy);
      if (distance > best || dx * fx + dy * fy < 0) continue;
      best = distance;
      target = tree;
    }
    if (!target) return;
    const tx = Math.floor(target.x / T), ty = Math.floor(target.y / T);
    const biome = this.biomeAt(tx, ty);
    const forest = this.forests[FOREST_BIOMES.indexOf(biome)];
    forest?.remove(target.id);
    this.wood += target.size === 'large' ? 4 : target.size === 'medium' ? 3 : 1;
  }

  private render(time: number): void {
    const { ctx, canvas, camera } = this;
    const z = camera.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(z, 0, 0, z, Math.round(canvas.width / 2 - camera.x * z), Math.round(canvas.height / 2 - camera.y * z));
    const hw = canvas.width / z / 2, hh = canvas.height / z / 2;
    const view = { x: camera.x - hw, y: camera.y - hh, width: hw * 2, height: hh * 2 };
    const x0 = Math.max(0, Math.floor(view.x / T) - 1), x1 = Math.min(this.map.width - 1, Math.ceil((view.x + view.width) / T) + 1);
    const y0 = Math.max(0, Math.floor(view.y / T) - 1), y1 = Math.min(this.map.height - 1, Math.ceil((view.y + view.height) / T) + 1);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) this.drawTile(x, y, time);
    }

    const trees = this.visibleTrees(view);
    this.harvestFacingTree(trees);
    this.treeCache.prewarm(trees, TREE_SEASON, 2);
    drawTrees(ctx, trees, {
      cache: this.treeCache,
      season: TREE_SEASON,
      camera: { x: 0, y: 0 },
      focus: { x: this.player.box.x, y: this.player.box.y },
      windTime: time,
      windStrength: 1,
      entities: [{ y: this.player.box.y, draw: () => this.player.draw(ctx) }],
    });
    this.drawTreeMotes(trees, time);

    const tx = Math.floor(this.player.box.x / T), ty = Math.floor(this.player.box.y / T);
    const text = `${TERRAIN[this.map.get(tx, ty)].name} (${tx}, ${ty})  |  Wood: ${this.wood}  |  E: harvest`;
    if (this.status.textContent !== text) this.status.textContent = text;
  }

  /** Tiny deterministic leaf pixels drift around the crowns to keep the forest alive. */
  private drawTreeMotes(trees: TreeInstance[], time: number): void {
    const ctx = this.ctx;
    for (const tree of trees) {
      const chance = hash2(tree.x, tree.y, 91);
      if (chance > 0.18) continue;
      const phase = hash2(tree.x, tree.y, 92) * Math.PI * 2;
      const x = Math.round(tree.x + Math.sin(time * 0.75 + phase) * 10);
      const y = Math.round(tree.y - 27 + Math.cos(time * 0.9 + phase) * 4);
      ctx.fillStyle = chance > 0.09 ? '#c6d978' : '#e3c879';
      ctx.fillRect(x, y, 2, 1);
    }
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
      ctx.fillStyle = '#315d2c';
      const shimmer = Math.floor((Math.sin(time * 1.4 + a) + 1) * 1.5);
      ctx.fillRect(px + 2 + (a % 5), py + 3 + shimmer, 1, 1);
    } else if (t === Terrain.Mountain) {
      ctx.fillStyle = '#55535b'; ctx.fillRect(px + 2, py + 10, 12, 4); ctx.fillRect(px + 4, py + 6, 8, 4);
      ctx.fillStyle = info.detail; ctx.fillRect(px + 6, py + 3, 4, 3);
    } else {
      ctx.fillRect(px + a + 2, py + b + 2, 1, 2);
      ctx.fillRect(px + b + 3, py + ((a * 3) % 12) + 1, 1, 1);
    }
  }
}
