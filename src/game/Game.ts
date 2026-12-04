import { CameraController } from '../camera/CameraController';
import { Player } from '../player/Player';
import { InputManager } from '../systems/InputManager';
import { TreeAnimationController } from '../systems/TreeAnimationController';
import {
  MountainCache,
  collect3DMountains,
  drawFoothillTile,
  drawMountainGroundTile,
} from '../world/MountainSystem';
import { TERRAIN, Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';
import { TreeParticles } from '../world/TreeParticles';
import { findSpawn, generateWorld, hash2, isMountainTerrain } from '../world/WorldGenerator';
import { createForest, createTreeCache, drawTrees } from '../../pixel-trees/src/index.js';
import type { Biome, Forest, Season, TreeAnimationType, TreeInstance } from '../../pixel-trees/src/index.js';
import { CONFIG } from './GameConfig';

const T = CONFIG.tileSize;
const FOREST_BIOMES: Biome[] = [
  'temperate',
  'conifer',
  'birchwood',
  'autumnwood',
  'orchard',
  'blossom',
  'riverside',
  'tropical',
];
const BIOME_REGION_TILES = 18;

export interface TreeHudState {
  animationType: TreeAnimationType;
  animationLabel: string;
  season: Season;
  seasonLabel: string;
}

export class Game {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: TileMap;
  private readonly forests: Forest[];
  private readonly alpineForest: Forest;
  private readonly mountainCache = new MountainCache();
  private readonly seed: number;
  private readonly treeCache = createTreeCache({ maxEntries: 640 });
  private readonly input = new InputManager(window);
  private readonly player: Player;
  private readonly camera: CameraController;
  private readonly treeAnim = new TreeAnimationController();
  private readonly particles = new TreeParticles();
  private wood = 0;
  private last = 0;
  private running = false;
  private lastPlayerX = 0;
  private lastPlayerY = 0;
  private onTreeHudChange?: (state: TreeHudState) => void;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly status: HTMLElement,
    seed: number = CONFIG.seed,
    onTreeHudChange?: (state: TreeHudState) => void,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported by this browser');
    this.ctx = ctx;
    this.seed = seed;
    this.onTreeHudChange = onTreeHudChange;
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

    this.alpineForest = createForest(
      { seed: this.seed + 99991, biome: 'conifer', density: 'normal', variants: 6 },
      {
        canPlace: (tree) => {
          const tx = Math.floor(tree.x / T), ty = Math.floor(tree.y / T);
          return this.map.get(tx, ty) === Terrain.Foothills && hash2(tx, ty, this.seed + 404) > 0.35;
        },
      },
    );

    const spawn = findSpawn(this.map);
    this.player = new Player((spawn.x + 0.5) * T, (spawn.y + 0.5) * T);
    this.lastPlayerX = this.player.box.x;
    this.lastPlayerY = this.player.box.y;
    this.camera = new CameraController(this.player.box.x, this.player.box.y);
    this.notifyHud();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.notifyHud();
    requestAnimationFrame(this.frame);
  }

  pause(): void {
    this.running = false;
  }

  resume(): void {
    this.start();
  }

  cycleAnimationType(): TreeAnimationType {
    const next = this.treeAnim.cycleAnimationType();
    this.notifyHud();
    return next;
  }

  cycleSeason(): Season {
    const next = this.treeAnim.cycleSeason();
    this.notifyHud();
    return next;
  }

  getTreeHudState(): TreeHudState {
    return {
      animationType: this.treeAnim.type,
      animationLabel: this.treeAnim.typeLabel,
      season: this.treeAnim.currentSeason,
      seasonLabel: this.treeAnim.seasonLabel,
    };
  }

  private notifyHud(): void {
    this.onTreeHudChange?.(this.getTreeHudState());
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    if (this.canvas.width !== window.innerWidth || this.canvas.height !== window.innerHeight) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    if (this.input.consumePressed('KeyT')) this.cycleAnimationType();
    if (this.input.consumePressed('KeyQ')) this.cycleSeason();

    this.player.update(this.map, this.input.axis(), this.input.down('ShiftLeft', 'ShiftRight'), dt);
    this.camera.zoomBy(this.input.takeWheel());
    this.camera.update(this.player.box.x, this.player.box.y, this.canvas.width, this.canvas.height, this.map.width * T, this.map.height * T, dt);
    this.treeAnim.update(dt);
    this.render(dt);
    requestAnimationFrame(this.frame);
  };

  /** Large deterministic regions give each forest a distinct ecological identity. */
  private biomeAt(tileX: number, tileY: number): Biome {
    const gx = Math.floor(tileX / BIOME_REGION_TILES);
    const gy = Math.floor(tileY / BIOME_REGION_TILES);
    const roll = hash2(gx, gy, this.seed + 505);
    const index = Math.min(FOREST_BIOMES.length - 1, Math.floor(roll * FOREST_BIOMES.length));
    return FOREST_BIOMES[index];
  }

  private nearPeak(tx: number, ty: number): boolean {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (this.map.get(tx + dx, ty + dy) === Terrain.Peak) return true;
      }
    }
    return false;
  }

  private visibleTrees(view: { x: number; y: number; width: number; height: number }): TreeInstance[] {
    const regular = this.forests.flatMap((forest) => forest.treesVisible(view));
    const alpine = this.alpineForest.treesVisible(view).map((tree) => {
      const tx = Math.floor(tree.x / T), ty = Math.floor(tree.y / T);
      return this.nearPeak(tx, ty) ? { ...tree, season: 'winter' as Season } : tree;
    });
    return [...regular, ...alpine];
  }

  private rustleNearbyTrees(trees: TreeInstance[]): void {
    const moveDx = this.player.box.x - this.lastPlayerX;
    const moveDy = this.player.box.y - this.lastPlayerY;
    this.lastPlayerX = this.player.box.x;
    this.lastPlayerY = this.player.box.y;
    const speed = Math.hypot(moveDx, moveDy);
    if (speed < 0.08 || this.treeAnim.type === 'still') return;

    const dirX = Math.abs(moveDx) > 0.05 ? moveDx : (this.player.facing === 'left' ? -1 : 1);
    for (const tree of trees) {
      const dx = tree.x - this.player.box.x;
      const dy = tree.y - this.player.box.y;
      if (Math.abs(dx) > 18 || dy < -6 || dy > 16) continue;
      if (Math.hypot(dx, dy) <= 18) {
        if (this.treeAnim.brushTree(tree.id, dirX, Math.min(1.5, speed * 0.5))) {
          this.particles.burst(tree, tree.season ?? this.treeAnim.currentSeason, 4, 12);
        }
      }
    }
  }

  private harvestFacingTree(trees: TreeInstance[]): void {
    if (!this.input.consumePressed('KeyE')) return;
    this.player.triggerHarvest();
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
    if (this.map.get(tx, ty) === Terrain.Foothills) {
      this.alpineForest.remove(target.id);
    } else {
      const biome = this.biomeAt(tx, ty);
      const forest = this.forests[FOREST_BIOMES.indexOf(biome)];
      forest?.remove(target.id);
    }
    const awayDir = target.x - this.player.box.x || (fx || 1);
    this.treeAnim.startFelling(target, awayDir);
    this.particles.burst(target, target.season ?? this.treeAnim.currentSeason, 14, 16);
    this.wood += target.size === 'large' ? 4 : target.size === 'medium' ? 3 : 1;
  }

  private render(dt: number): void {
    const { ctx, canvas, camera } = this;
    const z = camera.zoom;
    const time = this.treeAnim.time;
    const season = this.treeAnim.currentSeason;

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
      for (let x = x0; x <= x1; x++) this.drawTile(x, y, time, season);
    }

    const standingTrees = this.visibleTrees(view);
    this.rustleNearbyTrees(standingTrees);
    this.harvestFacingTree(standingTrees);

    const fellingTrees = this.treeAnim.getFellingTrees();
    const renderTrees = fellingTrees.length > 0 ? [...standingTrees, ...fellingTrees] : standingTrees;
    this.treeCache.prewarm(renderTrees, season, 4);

    this.particles.update(
      standingTrees,
      season,
      this.treeAnim.type,
      time,
      this.treeAnim.strength,
      this.treeAnim.angle,
      dt,
    );

    const mountains3D = collect3DMountains(
      ctx,
      this.map,
      this.mountainCache,
      x0,
      y0,
      x1,
      Math.min(this.map.height - 1, y1 + 1),
      this.seed,
      season,
      time,
    );

    drawTrees(ctx, renderTrees, {
      cache: this.treeCache,
      season,
      camera: { x: 0, y: 0 },
      focus: { x: this.player.box.x, y: this.player.box.y },
      windTime: time,
      windStrength: this.treeAnim.strength,
      animationType: this.treeAnim.type,
      previousAnimationType: this.treeAnim.previousType,
      animationBlend: this.treeAnim.blend,
      windAngle: this.treeAnim.angle,
      interactions: this.treeAnim.getInteractions(),
      entities: [
        { y: this.player.box.y, draw: () => this.player.draw(ctx) },
        ...mountains3D,
      ],
    });
    this.particles.draw(ctx);

    const tx = Math.floor(this.player.box.x / T), ty = Math.floor(this.player.box.y / T);
    const terrain = this.map.get(tx, ty);
    const biomeLabel = terrain === Terrain.Forest ? ` · ${this.biomeAt(tx, ty)}` : '';
    const text = `${TERRAIN[terrain].name}${biomeLabel} (${tx}, ${ty})  |  Wood: ${this.wood}  |  E: harvest`;
    if (this.status.textContent !== text) this.status.textContent = text;
  }

  private drawTile(x: number, y: number, time: number, season: Season): void {
    const t = this.map.get(x, y), info = TERRAIN[t], ctx = this.ctx;
    if (t === Terrain.Foothills) { drawFoothillTile(ctx, x, y, this.seed, season); return; }
    if (isMountainTerrain(t)) { drawMountainGroundTile(ctx, this.map, x, y, season); return; }

    const px = x * T, py = y * T;
    let groundColor = info.color;
    if (season === 'autumn' && (t === Terrain.Grass || t === Terrain.Forest)) {
      groundColor = t === Terrain.Forest ? '#46612d' : '#658a40';
    } else if (season === 'winter' && (t === Terrain.Grass || t === Terrain.Forest)) {
      groundColor = t === Terrain.Forest ? '#9db0b8' : '#c6d5dd';
    }
    ctx.fillStyle = groundColor;
    ctx.fillRect(px, py, T + 0.5, T + 0.5);
    ctx.fillStyle = info.detail;
    const a = Math.floor(hash2(x, y, 7) * 10), b = Math.floor(hash2(x, y, 8) * 10);
    if (t === Terrain.Water || t === Terrain.DeepWater) {
      const drift = Math.floor((time * 4 + a) % 10);
      ctx.fillRect(px + drift, py + 2 + b, 5, 1);
    } else if (t === Terrain.Forest) {
      ctx.fillStyle = season === 'winter' ? '#b3c5cf' : season === 'autumn' ? '#5c4d27' : '#315d2c';
      const shimmer = Math.floor((Math.sin(time * 1.4 + a) + 1) * 1.5);
      ctx.fillRect(px + 2 + (a % 5), py + 3 + shimmer, 1, 1);
    } else {
      if (season === 'winter' && t === Terrain.Grass) ctx.fillStyle = '#dae7ef';
      ctx.fillRect(px + a + 2, py + b + 2, 1, 2);
      ctx.fillRect(px + b + 3, py + ((a * 3) % 12) + 1, 1, 1);
    }
  }
}
