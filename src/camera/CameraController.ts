import { CONFIG } from '../game/GameConfig';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export class CameraController {
  x: number;
  y: number;
  zoom: number = CONFIG.startZoom;
  private targetZoom: number = CONFIG.startZoom;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  zoomBy(steps: number): void {
    this.targetZoom = clamp(this.targetZoom * Math.pow(0.88, steps), CONFIG.minZoom, CONFIG.maxZoom);
  }

  /** Smoothly follows (tx, ty), clamping only along finite world axes. */
  update(tx: number, ty: number, viewW: number, viewH: number, worldW: number, worldH: number, dt: number): void {
    const k = 1 - Math.exp(-10 * dt);
    this.zoom += (this.targetZoom - this.zoom) * k;
    const hw = viewW / this.zoom / 2, hh = viewH / this.zoom / 2;
    const fit = (v: number, half: number, size: number) =>
      !Number.isFinite(size) ? v : (half * 2 >= size ? size / 2 : clamp(v, half, size - half));
    this.x = fit(this.x + (tx - this.x) * k, hw, worldW);
    this.y = fit(this.y + (ty - this.y) * k, hh, worldH);
  }
}
