import { CameraController } from '../camera/CameraController';
import { MountainZone, type Mountain, type ResourceType } from '../engines/mountain';
import { UnderwaterBiome, type SeaResourceType } from '../engines/water';
import { LOW_GRIP_THRESHOLD, MAX_GRIP } from '../player/Climbing';
import { Player } from '../player/Player';
import { LOW_OXYGEN_THRESHOLD } from '../player/Swimming';
import { InputManager } from '../systems/InputManager';
import { TreeAnimationController } from '../systems/TreeAnimationController';
import { spillsFor } from '../world/EdgeBlend';
import { MountainLayer } from '../world/MountainLayer';
import { TERRAIN, Terrain } from '../world/Terrain';
import { TerrainTileRenderer } from '../world/TerrainTileRenderer';
import type { TileMap } from '../world/TileMap';
import { TreeParticles } from '../world/TreeParticles';
import { WaterLayer } from '../world/WaterLayer';
import { findSpawn, generateWorld, hash2 } from '../world/WorldGenerator';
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

const RESOURCE_LABELS: Record<ResourceType, string> = {
  stone: 'Stone',
  coal: 'Coal',
  iron: 'Iron',
  gold: 'Gold',
  snow_water: 'Ice',
};

const SEA_RESOURCE_LABELS: Record<SeaResourceType, string> = {
  pearl: 'Pearl',
  coral_shard: 'Coral',
  sea_salt: 'Salt',
  kelp: 'Kelp',
  sunken_relic: 'Relic',
};

const MOUNTAIN_TITLES: Record<Mountain['type'], string> = {
  alpine: 'Alpine Peak',
  jagged: 'Jagged Spire',
  massif: 'Massif Ridge',
  rounded: 'High Crest',
};

export interface TreeHudState {
  animationType: TreeAnimationType;
  animationLabel: string;
  season: Season;
  seasonLabel: string;
  underwater: boolean;
}

export class Game {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: TileMap;
  private readonly forests: Forest[];
  private readonly mountains: MountainLayer;
  private readonly water: WaterLayer;
  private readonly tileRenderer = new TerrainTileRenderer();
  private readonly seed: number;
  private readonly treeCache = createTreeCache({ maxEntries: 640 });
  private readonly input = new InputManager(window);
  private readonly player: Player;
  private readonly camera: CameraController;
  private readonly treeAnim = new TreeAnimationController();
  private readonly particles = new TreeParticles();
  private readonly discoveredSummits = new Set<string>();
  private readonly discoveredUnderwater = new Set<string>();
  private readonly minerals: Record<ResourceType, number> = {
    stone: 0,
    coal: 0,
    iron: 0,
    gold: 0,
    snow_water: 0,
  };
  private readonly seaResources: Record<SeaResourceType, number> = {
    pearl: 0,
    coral_shard: 0,
    sea_salt: 0,
    kelp: 0,
    sunken_relic: 0,
  };
  private wood = 0;
  private last = 0;
  private running = false;
  private lastPlayerX = 0;
  private lastPlayerY = 0;
  private feedbackText = '';
  private feedbackTimer = 0;
  private summitTimer = 0;
  private diveToggleRequested = false;
  private lastUnderwaterState = false;
  private readonly summitToast: HTMLElement | null;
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
    this.summitToast = typeof document !== 'undefined' ? document.getElementById('summit-toast') : null;
    this.map = generateWorld(CONFIG.mapWidth, CONFIG.mapHeight, this.seed);
    this.mountains = new MountainLayer(this.map, this.seed, T);
    this.mountains.setSeason(this.treeAnim.currentSeason);
    this.water = new WaterLayer(this.map, this.seed, T);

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

    const spawn = findSpawn(this.map, (x, y) => !this.mountains.owns(x, y));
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
    this.mountains.setSeason(next);
    this.notifyHud();
    return next;
  }

  requestDiveToggle(): void {
    this.diveToggleRequested = true;
  }

  getTreeHudState(): TreeHudState {
    return {
      animationType: this.treeAnim.type,
      animationLabel: this.treeAnim.typeLabel,
      season: this.treeAnim.currentSeason,
      seasonLabel: this.treeAnim.seasonLabel,
      underwater: this.player?.underwater ?? false,
    };
  }

  private notifyHud(): void {
    this.onTreeHudChange?.(this.getTreeHudState());
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== viewW || this.canvas.height !== viewH) {
      this.canvas.width = viewW;
      this.canvas.height = viewH;
    }

    if (this.input.consumePressed('KeyT')) this.cycleAnimationType();
    if (this.input.consumePressed('KeyQ')) this.cycleSeason();
    if (this.feedbackTimer > 0) this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    if (this.summitTimer > 0) {
      this.summitTimer = Math.max(0, this.summitTimer - dt);
      if (this.summitTimer === 0 && this.summitToast) this.summitToast.hidden = true;
    }

    const divePressed = this.input.consumePressed('KeyF') || this.diveToggleRequested;
    this.diveToggleRequested = false;

    this.player.update(
      this.map,
      this.input.axis(),
      this.input.down('ShiftLeft', 'ShiftRight'),
      dt,
      this.mountains,
      Math.random,
      this.input.consumePressed('Space'),
      this.water,
      divePressed,
    );
    if (this.player.autoSurfacedOutOfBreath) {
      this.setFeedback('Out of breath · Surfaced!', 2.0);
    }
    if (this.player.underwater !== this.lastUnderwaterState) {
      this.lastUnderwaterState = this.player.underwater;
      this.notifyHud();
    }
    this.camera.zoomBy(this.input.takeWheel());
    this.camera.update(this.player.box.x, this.player.box.y, this.canvas.width, this.canvas.height, this.map.width * T, this.map.height * T, dt);
    this.treeAnim.update(dt);
    this.render(dt);
    requestAnimationFrame(this.frame);
  };

  /** Large deterministic regions give each forest a distinct ecological identity. */
  private biomeAt(tileX: number, tileY: number): Biome {
    if (this.mountains.isHighForest(tileX, tileY)) return 'conifer';
    const gx = Math.floor(tileX / BIOME_REGION_TILES);
    const gy = Math.floor(tileY / BIOME_REGION_TILES);
    const roll = hash2(gx, gy, this.seed + 505);
    const index = Math.min(FOREST_BIOMES.length - 1, Math.floor(roll * FOREST_BIOMES.length));
    return FOREST_BIOMES[index];
  }

  private visibleTrees(view: { x: number; y: number; width: number; height: number }): TreeInstance[] {
    return this.forests.flatMap((forest) => forest.treesVisible(view));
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

  private setFeedback(text: string, duration = 1.6): void {
    this.feedbackText = text;
    this.feedbackTimer = duration;
  }

  private harvestFacingTarget(trees: TreeInstance[]): void {
    if (!this.input.consumePressed('KeyE') || this.player.climb || this.player.jumping) return;
    this.player.triggerHarvest();

    if (this.player.inWater) {
      const seaOutcome = this.water.harvestNearest(this.player.box.x, this.player.box.y, this.player.underwater);
      if (seaOutcome) {
        this.seaResources[seaOutcome.node.type] += seaOutcome.gained;
        this.setFeedback(`+${seaOutcome.gained} ${SEA_RESOURCE_LABELS[seaOutcome.node.type]}`);
        return;
      }
      if (this.player.underwater) {
        this.water.spawnBubble(this.player.box.x, this.player.box.y - 6);
        this.setFeedback('No sea treasure nearby');
        return;
      }
      this.water.spawnSplash(this.player.box.x, this.player.box.y, 6);
    }

    const facing = this.player.facing;
    const fx = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    const fy = facing === 'up' ? -1 : facing === 'down' ? 1 : 0;

    let treeTarget: TreeInstance | undefined;
    let bestTreeDist = 34;
    for (const tree of trees) {
      const dx = tree.x - this.player.box.x;
      const dy = tree.y - this.player.box.y;
      const distance = Math.hypot(dx, dy);
      if (distance > bestTreeDist || dx * fx + dy * fy < 0) continue;
      bestTreeDist = distance;
      treeTarget = tree;
    }

    const mineOutcome = this.mountains.mineNearest(this.player.box.x, this.player.box.y, fx, fy, 28);
    const mineDist = mineOutcome
      ? Math.hypot(mineOutcome.deposit.x - this.player.box.x, mineOutcome.deposit.y - this.player.box.y)
      : Infinity;

    // Prefer an extractable mineral deposit if closer than any facing tree.
    if (mineOutcome && !mineOutcome.blockedReason && (!treeTarget || mineDist <= bestTreeDist)) {
      this.minerals[mineOutcome.deposit.type] += mineOutcome.gained;
      this.particles.burstMineral(
        mineOutcome.deposit.x,
        mineOutcome.deposit.y,
        mineOutcome.deposit.type,
        mineOutcome.depleted ? 14 : 7,
      );
      this.setFeedback(`+${mineOutcome.gained} ${RESOURCE_LABELS[mineOutcome.deposit.type]}`);
      return;
    }

    if (treeTarget) {
      const tx = Math.floor(treeTarget.x / T), ty = Math.floor(treeTarget.y / T);
      const forest = this.forests[FOREST_BIOMES.indexOf(this.biomeAt(tx, ty))];
      forest?.remove(treeTarget.id);
      const awayDir = treeTarget.x - this.player.box.x || (fx || 1);
      this.treeAnim.startFelling(treeTarget, awayDir);
      this.particles.burst(treeTarget, treeTarget.season ?? this.treeAnim.currentSeason, 14, 16);
      const gained = treeTarget.size === 'large' ? 4 : treeTarget.size === 'medium' ? 3 : 1;
      this.wood += gained;
      this.setFeedback(`+${gained} Wood`);
      return;
    }

    if (mineOutcome?.blockedReason) {
      this.particles.burstMineral(mineOutcome.deposit.x, mineOutcome.deposit.y, 'stone', 3);
      this.setFeedback(mineOutcome.blockedReason === 'too_steep' ? 'Too steep to mine' : 'Submerged deposit');
    }
  }

  private checkSummitReached(tx: number, ty: number): void {
    if (this.player.underwater) return;
    const summit = this.mountains.checkSummitDiscovery(tx, ty);
    if (!summit || this.discoveredSummits.has(summit.id)) return;
    this.discoveredSummits.add(summit.id);
    this.particles.burstMineral(this.player.box.x, this.player.box.y - 12, 'gold', 22);
    const title = MOUNTAIN_TITLES[summit.type];
    const meters = Math.round(summit.elevation.meters).toLocaleString();
    this.showBanner(`SUMMIT REACHED · ${title} · ${meters} m`);
  }

  private checkUnderwaterDiscovery(tx: number, ty: number): void {
    if (!this.player.underwater) return;
    const info = this.water.tileInfoAt(tx, ty);
    if (!this.discoveredUnderwater.has('first_dive')) {
      this.discoveredUnderwater.add('first_dive');
      this.showBanner(`UNDERWATER BIOME · ${info.biomeName}`);
      return;
    }
    if (
      (info.underwaterBiome === UnderwaterBiome.SunkenRuins ||
        info.underwaterBiome === UnderwaterBiome.DeepTrench) &&
      !this.discoveredUnderwater.has(info.underwaterBiome)
    ) {
      this.discoveredUnderwater.add(info.underwaterBiome);
      this.showBanner(`DISCOVERED · ${info.biomeName} · -${info.depthMeters} m`);
    }
  }

  private showBanner(message: string): void {
    if (this.summitToast) {
      this.summitToast.textContent = message;
      this.summitToast.hidden = false;
    }
    this.summitTimer = 3.8;
  }

  private updateColdVignette(): void {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('hazard-cold', !this.player.underwater && this.player.hazard === 'cold');
    document.body.classList.toggle('hazard-extreme', !this.player.underwater && this.player.hazard === 'extreme');
    document.body.classList.toggle('water-surface', this.player.waterMode === 'surface');
    document.body.classList.toggle('water-underwater', this.player.waterMode === 'underwater');
    document.body.classList.toggle(
      'water-low-oxygen',
      this.player.waterMode === 'underwater' && this.player.oxygen < LOW_OXYGEN_THRESHOLD,
    );
  }

  private formatInventory(): string {
    const parts: string[] = [`Wood ${this.wood}`];
    for (const key of ['stone', 'coal', 'iron', 'gold', 'snow_water'] as const) {
      if (this.minerals[key] > 0) parts.push(`${RESOURCE_LABELS[key]} ${this.minerals[key]}`);
    }
    for (const key of ['pearl', 'coral_shard', 'sea_salt', 'kelp', 'sunken_relic'] as const) {
      if (this.seaResources[key] > 0) parts.push(`${SEA_RESOURCE_LABELS[key]} ${this.seaResources[key]}`);
    }
    return parts.join(' · ');
  }

  private render(dt: number): void {
    const { ctx, canvas, camera } = this;
    const z = camera.zoom;
    const time = this.treeAnim.time;
    const season = this.treeAnim.currentSeason;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.player.underwater ? '#071528' : '#0b1020';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(z, 0, 0, z, Math.round(canvas.width / 2 - camera.x * z), Math.round(canvas.height / 2 - camera.y * z));
    const hw = canvas.width / z / 2, hh = canvas.height / z / 2;
    const view = { x: camera.x - hw, y: camera.y - hh, width: hw * 2, height: hh * 2 };

    this.water.update(view, dt, this.player.box.x, this.player.box.y, this.player.inWater, this.player.underwater, time);

    if (this.player.underwater) {
      this.water.drawUnderwaterGround(ctx, view, time);
      this.harvestFacingTarget([]);
      const items = [
        ...this.water.getDepthItems(ctx, view, true, time),
        { y: this.player.box.y, draw: () => this.player.draw(ctx) },
      ].sort((a, b) => a.y - b.y);
      for (const item of items) item.draw();
      this.water.drawParticles(ctx);
    } else {
      const x0 = Math.max(0, Math.floor(view.x / T) - 1), x1 = Math.min(this.map.width - 1, Math.ceil((view.x + view.width) / T) + 1);
      const y0 = Math.max(0, Math.floor(view.y / T) - 1), y1 = Math.min(this.map.height - 1, Math.ceil((view.y + view.height) / T) + 1);

      this.mountains.drawGround(ctx, view);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) this.drawTile(x, y, time, season);
      }
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) this.blendEdges(x, y, time, season);
      }

      const standingTrees = this.visibleTrees(view);
      this.rustleNearbyTrees(standingTrees);
      this.harvestFacingTarget(standingTrees);
      this.mountains.updateWildlife(view, dt, this.player.box.x, this.player.box.y, time);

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
          ...this.mountains.depthItems(ctx, view, time),
          ...this.water.getDepthItems(ctx, view, false, time),
        ],
      });
      this.particles.draw(ctx);
      this.water.drawParticles(ctx);
    }

    const tx = Math.floor(this.player.box.x / T), ty = Math.floor(this.player.box.y / T);
    this.checkSummitReached(tx, ty);
    this.checkUnderwaterDiscovery(tx, ty);
    this.updateColdVignette();

    const terrain = this.map.get(tx, ty);
    const biomeLabel = terrain === Terrain.Forest ? ` · ${this.biomeAt(tx, ty)}` : '';
    const tileInfo = this.mountains.tileInfoAt(tx, ty);
    const waterInfo = this.water.tileInfoAt(tx, ty);

    let place: string;
    if (this.player.underwater) {
      place = `Underwater · ${waterInfo.biomeName} · -${waterInfo.depthMeters} m`;
    } else if (this.player.waterMode === 'surface') {
      place = `Sea · ${waterInfo.biomeName} · ${waterInfo.depthMeters} m deep`;
    } else if (tileInfo.zone !== MountainZone.Lowland) {
      place = `${tileInfo.zoneName} · ${tileInfo.elevationMeters.toLocaleString()} m`;
    } else {
      place = `${TERRAIN[terrain].name}${biomeLabel} · ${tileInfo.elevationMeters.toLocaleString()} m`;
    }

    const oxygenTag = this.player.underwater ? `  |  O₂ ${Math.round(this.player.oxygen)}%` : '';
    const hazardTag = !this.player.underwater && this.player.hazard === 'extreme'
      ? '  |  EXTREME COLD'
      : !this.player.underwater && this.player.hazard === 'cold' ? '  |  COLD' : '';
    const hint = this.feedbackTimer > 0 ? this.feedbackText : this.climbHint();
    const text = `${place}${oxygenTag}${hazardTag}  |  ${this.formatInventory()}  |  ${hint}`;
    if (this.status.textContent !== text) this.status.textContent = text;
  }

  private climbHint(): string {
    if (this.player.waterMode === 'underwater') {
      return this.player.oxygen < LOW_OXYGEN_THRESHOLD
        ? 'LOW O₂! F / Space: surface'
        : 'F / Space: surface · E: gather treasure';
    }
    if (this.player.waterMode === 'surface') {
      return 'F: dive underwater · E: gather · Shift: fast swim';
    }
    const phase = this.player.climb?.phase;
    if (phase === 'climb') {
      const pct = Math.round(this.player.grip);
      return this.player.grip < LOW_GRIP_THRESHOLD ? `Climbing · Grip ${pct}% LOW!` : `Climbing · Grip ${pct}%`;
    }
    if (phase) return 'You slipped and fell!';
    if (this.player.jumping) return 'Leaping…';
    if (this.player.grip < MAX_GRIP - 1) return `Grip ${Math.round(this.player.grip)}%`;
    return 'Space: jump · E: chop / mine';
  }

  /** Which ground creeps over which: grass over dirt, dirt over sand, any soil over mountain rock. */
  private groundRank = (x: number, y: number): number => {
    if (!this.map.inBounds(x, y)) return -1;
    if (this.mountains.owns(x, y)) return 0;
    const t = this.map.get(x, y);
    if (t === Terrain.Water || t === Terrain.DeepWater) return -1;
    return t === Terrain.Sand ? 1 : t === Terrain.Forest ? 2 : 3;
  };

  private blendEdges(x: number, y: number, time: number, season: Season): void {
    const ctx = this.ctx;
    for (const spill of spillsFor(x, y, T, this.groundRank)) {
      ctx.save();
      ctx.beginPath();
      for (const [rx, ry, w, h] of spill.rects) ctx.rect(x * T + rx, y * T + ry, w, h);
      ctx.clip();
      // Paint the neighbour's own texture, shifted into this tile.
      ctx.translate((x - spill.nx) * T, (y - spill.ny) * T);
      this.drawTile(spill.nx, spill.ny, time, season);
      ctx.restore();
    }
  }

  private drawTile(x: number, y: number, time: number, season: Season): void {
    const t = this.map.get(x, y), ctx = this.ctx;
    if (t === Terrain.Water || t === Terrain.DeepWater) {
      this.water.drawSurfaceTile(ctx, x, y, time, season);
      return;
    }
    if (this.mountains.owns(x, y)) {
      // Engine chunks are already on screen; fill with a flat color only while one is still painting.
      if (!this.mountains.isReady(x, y)) {
        ctx.fillStyle = TERRAIN[t].color;
        ctx.fillRect(x * CONFIG.tileSize, y * CONFIG.tileSize, CONFIG.tileSize, CONFIG.tileSize);
      }
      return;
    }
    this.tileRenderer.drawTile(ctx, this.map, x, y, this.seed, time, season, this.biomeAt(x, y));
  }
}
