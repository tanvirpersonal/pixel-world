import type { ResolvedMountainConfig } from './MountainConfig';
import { clamp01, hash01, smoothstep, valueNoise } from './MountainNoise';
import { MountainZone, type MountainChunkData } from './MountainTypes';
import type { ZoneModel } from './MountainZones';

type RGB = readonly [number, number, number];
type Ramp = readonly [RGB, RGB, RGB, RGB]; // dark -> light

export const RAMPS = {
  grass: [[52, 102, 48], [72, 128, 56], [94, 152, 66], [120, 176, 80]],
  meadow: [[70, 130, 60], [92, 156, 70], [116, 178, 82], [142, 198, 96]],
  forest: [[30, 62, 38], [42, 80, 44], [58, 98, 50], [78, 116, 58]],
  dirt: [[84, 64, 48], [108, 82, 58], [132, 102, 70], [156, 124, 86]],
  rock: [[64, 64, 76], [88, 88, 100], [116, 114, 124], [146, 142, 150]],
  rockWarm: [[84, 72, 72], [110, 96, 90], [138, 122, 110], [164, 148, 132]],
  scree: [[78, 76, 84], [102, 100, 108], [128, 126, 132], [154, 150, 154]],
  cliff: [[44, 44, 60], [64, 64, 82], [90, 90, 108], [118, 116, 130]],
  snow: [[150, 172, 200], [196, 212, 232], [230, 238, 248], [250, 252, 255]],
  frozen: [[54, 66, 92], [76, 92, 120], [102, 120, 148], [130, 148, 174]],
  ice: [[120, 170, 206], [150, 196, 226], [186, 222, 242], [216, 240, 252]],
  water: [[34, 88, 146], [46, 112, 172], [68, 142, 200], [112, 178, 224]],
  iceWater: [[58, 118, 168], [82, 144, 192], [116, 172, 214], [168, 210, 236]],
} as const satisfies Record<string, Ramp>;

const FLOWERS: readonly RGB[] = [
  [244, 214, 74],
  [246, 246, 240],
  [226, 120, 170],
  [150, 110, 214],
];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Pure software painter: turns one chunk's elevation/terrain data into RGBA pixels.
 * Deterministic and canvas-free so it can be tested and (later) moved to a worker.
 * Light comes from the north-west; tones are quantized to 4-step ramps with ordered dithering
 * so transitions read as pixel art rather than smooth gradients.
 */
export function paintChunkPixels(
  chunk: MountainChunkData,
  cfg: ResolvedMountainConfig,
  zones: ZoneModel,
  flowAt: (tx: number, ty: number) => number,
): Uint8ClampedArray {
  const S = chunk.size;
  const ppt = cfg.render.pixelsPerTile;
  const N = S * ppt;
  const out = new Uint8ClampedArray(N * N * 4);
  const A = chunk.apron;
  const G = chunk.stride;
  const grid = chunk.elevationGrid;
  const ox = chunk.originTx;
  const oy = chunk.originTy;
  const steep = cfg.slope.steep;
  const cliff = cfg.slope.cliff;
  const fine = cfg.render.fineDetail;
  const aoOn = cfg.render.ambientOcclusion;
  const t = cfg.zoneThresholds;

  // Per-grid-point gradient and curvature (clamped differences keep borders defined).
  const gx = new Float32Array(G * G);
  const gy = new Float32Array(G * G);
  const lap = new Float32Array(G * G);
  for (let y = 0; y < G; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(G - 1, y + 1);
    for (let x = 0; x < G; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(G - 1, x + 1);
      const i = y * G + x;
      gx[i] = (grid[y * G + xp] - grid[y * G + xm]) / (xp - xm);
      gy[i] = (grid[yp * G + x] - grid[ym * G + x]) / (yp - ym);
      lap[i] = (grid[y * G + xp] + grid[y * G + xm] + grid[yp * G + x] + grid[ym * G + x]) * 0.25 - grid[i];
    }
  }

  const flowCache = new Map<number, number>();
  const flowOf = (tx: number, ty: number): number => {
    if (tx >= ox && ty >= oy && tx < ox + S && ty < oy + S) return chunk.streamFlow[(ty - oy) * S + (tx - ox)];
    const key = (ty + 4096) * 16384 + (tx + 4096);
    let v = flowCache.get(key);
    if (v === undefined) {
      v = flowAt(tx, ty);
      flowCache.set(key, v);
    }
    return v;
  };

  // Tiles whose 3x3 neighbourhood contains a stream (cheap per-pixel gate).
  const nearWater = new Uint8Array(S * S);
  if (chunk.hasWater || S > 0) {
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        let any = 0;
        for (let dj = -1; dj <= 1 && !any; dj++) for (let di = -1; di <= 1; di++) if (flowOf(ox + i + di, oy + j + dj) > 0) { any = 1; break; }
        nearWater[j * S + i] = any;
      }
    }
  }

  // Column lookups reused for every row.
  const colI0 = new Int32Array(N);
  const colF = new Float32Array(N);
  for (let px = 0; px < N; px++) {
    const p = (px + 0.5) / ppt - 0.5;
    const i0 = Math.floor(p);
    colI0[px] = i0 + A;
    colF[px] = p - i0;
  }

  const seed = cfg.seed;
  const worldPx0 = ox * ppt;
  const worldPy0 = oy * ppt;

  for (let py = 0; py < N; py++) {
    const fy = (py + 0.5) / ppt;
    const wy = oy + fy;
    const p = fy - 0.5;
    const j0 = Math.floor(p);
    const ty = p - j0;
    const r0 = (j0 + A) * G;
    const r1 = r0 + G;
    const tileJ = Math.min(S - 1, Math.floor(fy));

    for (let px = 0; px < N; px++) {
      const fx = (px + 0.5) / ppt;
      const wx = ox + fx;
      const i0 = colI0[px];
      const tx = colF[px];
      const a = r0 + i0;
      const b = a + 1;
      const c = r1 + i0;
      const d = c + 1;
      const w00 = (1 - tx) * (1 - ty);
      const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty;
      const w11 = tx * ty;
      const e = grid[a] * w00 + grid[b] * w10 + grid[c] * w01 + grid[d] * w11;
      const sx = gx[a] * w00 + gx[b] * w10 + gx[c] * w01 + gx[d] * w11;
      const sy = gy[a] * w00 + gy[b] * w10 + gy[c] * w01 + gy[d] * w11;
      const curv = lap[a] * w00 + lap[b] * w10 + lap[c] * w01 + lap[d] * w11;
      const slope = Math.hypot(sx, sy);

      const gpx = worldPx0 + px;
      const gpy = worldPy0 + py;
      const bayer = BAYER4[(gpy & 3) * 4 + (gpx & 3)] / 16;
      const hpx = hash01(gpx, gpy, seed);
      const dither = bayer * 0.6 + hpx * 0.4;

      const zone = zones.zoneFor(e, zones.jitterAt(wx, wy));
      const snowAmt = e > t.snow - 0.1 ? zones.snowCoverAt(e, slope, wx, wy) : 0;

      let ramp: Ramp = RAMPS.grass;
      let toneShift = 0;
      let rocky = false;
      let isWater = false;
      let waterEdge = false;

      // --- water (stream metaballs) ---
      if (nearWater[tileJ * S + Math.min(S - 1, Math.floor(fx))]) {
        const ti = Math.floor(wx);
        const tj = Math.floor(wy);
        let sum = 0;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const f = flowOf(ti + di, tj + dj);
            if (f === 0) continue;
            const dist = Math.hypot(wx - (ti + di + 0.5), wy - (tj + dj + 0.5));
            const rad = (0.3 + 0.16 * f) * 1.9;
            if (dist < rad) sum += 1 - dist / rad;
          }
        }
        const thr = 0.5 + (hpx - 0.5) * 0.12;
        if (sum > thr) {
          isWater = true;
          waterEdge = sum < thr + 0.1;
          ramp = zone >= MountainZone.SnowMountain || snowAmt > 0.3 ? RAMPS.iceWater : RAMPS.water;
          toneShift = waterEdge ? 1.4 : -0.2 + hpx * 0.5;
        }
      }

      if (!isWater) {
        const slopeRock = smoothstep(steep * 0.75, steep * 1.25, slope);
        if (snowAmt > 0.3 + 0.4 * dither) {
          ramp = RAMPS.snow;
        } else if (zone >= MountainZone.Foothills && slope >= cliff * (0.9 + 0.2 * dither)) {
          ramp = RAMPS.cliff;
          rocky = true;
        } else {
          switch (zone) {
            case MountainZone.Lowland: {
              ramp = RAMPS.grass;
              const dirt = smoothstep(0.82, 0.96, zones.dirtNoiseAt(wx, wy)) * 0.6;
              if (slopeRock * 0.8 > dither) ramp = RAMPS.rockWarm, rocky = true;
              else if (dirt > dither) ramp = RAMPS.dirt;
              break;
            }
            case MountainZone.Foothills: {
              ramp = RAMPS.meadow;
              const rockN = Math.max(slopeRock, smoothstep(0.8, 0.95, zones.rockNoiseAt(wx, wy)));
              const dirt = smoothstep(0.8, 0.94, zones.dirtNoiseAt(wx, wy)) * 0.6;
              if (rockN > dither) ramp = RAMPS.rockWarm, rocky = true;
              else if (dirt > dither) ramp = RAMPS.dirt;
              break;
            }
            case MountainZone.ForestMountain: {
              ramp = RAMPS.forest;
              const rockN = Math.max(slopeRock, smoothstep(0.62, 0.85, zones.rockNoiseAt(wx, wy)));
              const dirt = smoothstep(0.8, 0.92, zones.dirtNoiseAt(wx, wy)) * 0.6;
              if (rockN > dither) ramp = RAMPS.rock, rocky = true;
              else if (dirt > dither) ramp = RAMPS.dirt;
              break;
            }
            case MountainZone.RockyHighlands: {
              rocky = true;
              const warm = zones.dirtNoiseAt(wx, wy) > 0.5;
              ramp = slope > steep * 0.5 && zones.rockNoiseAt(wx, wy) > 0.5 ? RAMPS.scree : warm ? RAMPS.rockWarm : RAMPS.rock;
              break;
            }
            default:
              rocky = true;
              ramp = RAMPS.frozen;
          }

          // Trails: thin level-set lines of smooth noise (matches the tile Path flag).
          if (zone >= MountainZone.Foothills && zone <= MountainZone.SnowMountain && slope < steep && snowAmt < 0.5) {
            if (Math.abs(zones.pathNoiseAt(wx, wy) - 0.5) < 0.028 && zones.pathMaskAt(wx, wy)) {
              ramp = zone >= MountainZone.SnowMountain ? RAMPS.ice : zone === MountainZone.RockyHighlands ? RAMPS.scree : RAMPS.dirt;
              toneShift += 0.6;
              rocky = false;
            }
          }
        }

        // Rock strata banding.
        if (rocky && fine && ramp !== RAMPS.snow) {
          const band = Math.floor(e * 90 + valueNoise(wx / 6, wy / 6, seed + 5) * 4);
          if (band & 1) toneShift -= 0.3;
        }
        // Ridge crest highlight and pebbles.
        if (zone >= MountainZone.Foothills && curv < -0.006) toneShift += 0.45;
        if (fine && rocky && hash01(gpx, gpy, seed + 9) > 0.965) toneShift += 1;
        // Grass tufts and flowers.
        if (fine && (ramp === RAMPS.grass || ramp === RAMPS.meadow || ramp === RAMPS.forest)) {
          const tuft = hash01(gpx, gpy, seed + 13);
          if (tuft > 0.93) toneShift -= 1.1;
          else if (ramp === RAMPS.meadow && tuft < 0.0035) {
            const f = FLOWERS[Math.floor(hash01(gpx, gpy, seed + 17) * FLOWERS.length)];
            const o = (py * N + px) * 4;
            out[o] = f[0];
            out[o + 1] = f[1];
            out[o + 2] = f[2];
            out[o + 3] = 255;
            continue;
          }
        }
      }

      // Hillshade (NW light), ambient occlusion in concavities, per-pixel grain.
      const strength = rocky ? 12 : 9;
      let lit = 0.5 + (sx + sy) * strength;
      if (aoOn && !isWater) lit -= clamp01(curv * 28) * 0.45;
      const tone = lit * 3 + (dither - 0.5) * 0.7 + toneShift;
      const idx = tone <= 0 ? 0 : tone >= 3 ? 3 : Math.round(tone);
      const col = ramp[idx];
      const o = (py * N + px) * 4;
      out[o] = col[0];
      out[o + 1] = col[1];
      out[o + 2] = col[2];
      out[o + 3] = 255;
    }
  }
  return out;
}
