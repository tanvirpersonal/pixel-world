import { MountainEngine } from '../MountainEngine';
import { MountainRenderer, type MountainView } from '../MountainRenderer';
import { GroundKind, MountainZone, type MountainQuality, type ResourceType } from '../index';
import { ZONE_INFO } from '../MountainZones';

/**
 * Standalone Mountain Engine demo. Not part of the game build and never imported by the game.
 * Controls: drag / WASD / arrows to pan, wheel / pinch / +- to zoom.
 */

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const infoEl = document.getElementById('info') as HTMLElement;
const seedInput = document.getElementById('seed') as HTMLInputElement;
const qualitySel = document.getElementById('quality') as HTMLSelectElement;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ZONE_COLORS: Record<MountainZone, string> = {
  [MountainZone.Lowland]: '#5ba343',
  [MountainZone.Foothills]: '#8ccf5a',
  [MountainZone.ForestMountain]: '#2f6a3a',
  [MountainZone.RockyHighlands]: '#8a8794',
  [MountainZone.SnowMountain]: '#cfe0f2',
  [MountainZone.Summit]: '#ffffff',
};
const RES_COLORS: Record<ResourceType, string> = { stone: '#b9b6c4', iron: '#d9803a', gold: '#ffd23f', coal: '#2b2b33', snow_water: '#8fe3ff' };

let engine: MountainEngine;
let renderer: MountainRenderer;
let camX = 0; // world px at view centre
let camY = 0;
let zoom = 2;
let dpr = 1;
let frames = 0;
let fps = 0;
let lastFpsT = performance.now();
let pointerWorld: { x: number; y: number } | null = null;

function buildLegend(): void {
  const legend = el('legend');
  legend.textContent = '';
  const add = (color: string, text: string) => {
    const sw = document.createElement('div');
    sw.className = 'sw';
    sw.style.background = color;
    const label = document.createElement('div');
    label.textContent = text;
    legend.append(sw, label);
  };
  for (const z of [1, 2, 3, 4, 5] as const) add(ZONE_COLORS[z], `${z}. ${ZONE_INFO[z].name}`);
  for (const [t, c] of Object.entries(RES_COLORS)) add(c, `Resource: ${t.replace('_', ' ')}`);
  add('#5cc8ff', 'Spring / snowmelt / waterfall');
  add('#0a0a0e', 'Cave entrance');
}

function createWorld(seed: string | number, quality: MountainQuality): void {
  const numeric = /^-?\d+$/.test(String(seed)) ? Number(seed) : seed;
  engine = new MountainEngine({ seed: numeric, quality, maxCachedChunks: 300 });
  renderer = new MountainRenderer(engine, { prefetchMargin: 1 });
  focusRange(0);
}

function viewport(): MountainView {
  const w = canvas.width / dpr / zoom;
  const h = canvas.height / dpr / zoom;
  return { x: camX - w / 2, y: camY - h / 2, width: w, height: h };
}

function focusBounds(minTx: number, minTy: number, maxTx: number, maxTy: number): void {
  const T = engine.config.tileSize;
  camX = ((minTx + maxTx + 1) / 2) * T;
  camY = ((minTy + maxTy + 1) / 2) * T;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  zoom = clampZoom(Math.min(w / ((maxTx - minTx + 8) * T), h / ((maxTy - minTy + 8) * T)));
}

function focusRange(i: number): void {
  const range = engine.ranges[Math.min(i, engine.ranges.length - 1)];
  const ms = engine.mountains.filter((m) => range.mountainIds.includes(m.id));
  focusBounds(
    Math.min(...ms.map((m) => m.dimensions.bounds.minTx)),
    Math.min(...ms.map((m) => m.dimensions.bounds.minTy)),
    Math.max(...ms.map((m) => m.dimensions.bounds.maxTx)),
    Math.max(...ms.map((m) => m.dimensions.bounds.maxTy)),
  );
}

function focusTallest(): void {
  const m = engine.mountains.reduce((a, b) => (b.elevation.peak > a.elevation.peak ? b : a));
  const T = engine.config.tileSize;
  camX = (m.position.tx + 0.5) * T;
  camY = (m.position.ty + 0.5) * T;
  zoom = clampZoom(3);
}

function clampZoom(z: number): number {
  return Math.min(8, Math.max(0.25, z));
}

function resize(): void {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}

function updateInfo(): void {
  const lines = [`seed ${engine.config.seed}  ${engine.config.quality}`, `zoom ${zoom.toFixed(2)}x  fps ${fps}`, `chunks ${renderer.readyChunkCount}/${engine.chunksWide * engine.chunksHigh}`];
  if (pointerWorld) {
    const T = engine.config.tileSize;
    const tx = Math.floor(pointerWorld.x / T);
    const ty = Math.floor(pointerWorld.y / T);
    if (engine.inBounds(tx, ty) && renderer.hasChunk(Math.floor(tx / engine.config.chunkTiles), Math.floor(ty / engine.config.chunkTiles))) {
      const t = engine.tileAt(tx, ty);
      if (t) lines.push(`tile ${tx},${ty}`, `${ZONE_INFO[t.zone].name}`, `${GroundKind[t.ground]}  ${Math.round(t.meters)} m`, `slope ${t.slope.toFixed(3)}  ${t.walkable ? 'walkable' : 'blocked'}`);
    }
  }
  infoEl.textContent = lines.join('\n');
}

function frame(): void {
  const view = viewport();
  renderer.prepare(view, 6);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1220';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(zoom * dpr, 0, 0, zoom * dpr, -view.x * zoom * dpr, -view.y * zoom * dpr);
  renderer.draw(ctx, view, {
    resources: el<HTMLInputElement>('m-res').checked,
    water: el<HTMLInputElement>('m-water').checked,
    caves: el<HTMLInputElement>('m-cave').checked,
    wildlife: el<HTMLInputElement>('m-wild').checked,
  });
  frames++;
  const now = performance.now();
  if (now - lastFpsT >= 500) {
    fps = Math.round((frames * 1000) / (now - lastFpsT));
    frames = 0;
    lastFpsT = now;
    updateInfo();
  }
  requestAnimationFrame(frame);
}

// --- input ---
const pointers = new Map<number, { x: number; y: number }>();
let pinchDist = 0;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
  }
});
canvas.addEventListener('pointermove', (e) => {
  const view = viewport();
  pointerWorld = { x: view.x + e.clientX / zoom, y: view.y + e.clientY / zoom };
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  if (pointers.size === 1) {
    camX -= (e.clientX - prev.x) / zoom;
    camY -= (e.clientY - prev.y) / zoom;
  }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0) zoom = clampZoom(zoom * (d / pinchDist));
    pinchDist = d;
  }
});
const endPointer = (e: PointerEvent) => {
  pointers.delete(e.pointerId);
  pinchDist = 0;
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom = clampZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
}, { passive: false });

const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  keys.add(e.key.toLowerCase());
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
setInterval(() => {
  const step = 14 / zoom;
  if (keys.has('w') || keys.has('arrowup')) camY -= step;
  if (keys.has('s') || keys.has('arrowdown')) camY += step;
  if (keys.has('a') || keys.has('arrowleft')) camX -= step;
  if (keys.has('d') || keys.has('arrowright')) camX += step;
}, 16);

el('regen').addEventListener('click', () => createWorld(seedInput.value.trim() || '42', qualitySel.value as MountainQuality));
el('random').addEventListener('click', () => {
  seedInput.value = String(Math.floor(Math.random() * 1_000_000));
  createWorld(seedInput.value, qualitySel.value as MountainQuality);
});
seedInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') createWorld(seedInput.value.trim() || '42', qualitySel.value as MountainQuality);
});
qualitySel.addEventListener('change', () => createWorld(seedInput.value.trim() || '42', qualitySel.value as MountainQuality));
el('range0').addEventListener('click', () => focusRange(0));
el('range1').addEventListener('click', () => focusRange(1));
el('peak').addEventListener('click', focusTallest);
el('zin').addEventListener('click', () => (zoom = clampZoom(zoom * 1.3)));
el('zout').addEventListener('click', () => (zoom = clampZoom(zoom / 1.3)));
el('toggle').addEventListener('click', () => {
  const c = el('controls');
  c.classList.toggle('collapsed');
  el('toggle').textContent = c.classList.contains('collapsed') ? '+' : '-';
});
window.addEventListener('resize', resize);

resize();
buildLegend();
createWorld(seedInput.value, 'medium');
requestAnimationFrame(frame);
