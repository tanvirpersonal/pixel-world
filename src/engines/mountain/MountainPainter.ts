import type { ResolvedMountainConfig } from './MountainConfig';
import { clamp01, hash01, smoothstep, valueNoise } from './MountainNoise';
import { MountainZone, type MountainChunkData, type MountainSeason } from './MountainTypes';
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
  cliff: [[40, 42, 58], [62, 64, 84], [92, 92, 112], [126, 122, 136]],
  snow: [[144, 168, 200], [192, 210, 232], [228, 238, 248], [250, 252, 255]],
  frozen: [[54, 66, 92], [76, 92, 120], [102, 120, 148], [130, 148, 174]],
  ice: [[120, 170, 206], [150, 196, 226], [186, 222, 242], [216, 240, 252]],
  water: [[34, 88, 146], [46, 112, 172], [68, 142, 200], [112, 178, 224]],
  iceWater: [[58, 118, 168], [82, 144, 192], [116, 172, 214], [168, 210, 236]],
} as const satisfies Record<string, Ramp>;

type RampKey = keyof typeof RAMPS;

const AUTUMN_RAMPS: Partial<Record<RampKey, Ramp>> = {
  grass: [[74, 98, 42], [102, 126, 52], [132, 150, 62], [160, 172, 74]],
  meadow: [[92, 106, 46], [124, 128, 52], [158, 146, 58], [192, 168, 70]],
  forest: [[58, 52, 32], [82, 66, 36], [112, 80, 40], [142, 98, 46]],
  rockWarm: [[92, 74, 68], [122, 98, 84], [152, 124, 102], [178, 152, 126]],
};

const SPRING_RAMPS: Partial<Record<RampKey, Ramp>> = {
  grass: [[56, 114, 52], [80, 144, 62], [106, 172, 74], [134, 196, 90]],
  meadow: [[74, 142, 66], [98, 168, 78], [126, 192, 92], [154, 214, 108]],
  rock: [[62, 68, 82], [86, 94, 108], [114, 120, 132], [144, 148, 158]],
};

const WINTER_RAMPS: Partial<Record<RampKey, Ramp>> = {
  grass: [[118, 134, 154], [148, 164, 182], [178, 192, 208], [208, 220, 232]],
  meadow: [[126, 144, 166], [158, 176, 196], [190, 206, 224], [220, 232, 244]],
  forest: [[54, 68, 84], [74, 92, 108], [100, 118, 134], [132, 148, 162]],
  dirt: [[74, 72, 80], [96, 92, 98], [120, 114, 118], [144, 138, 140]],
  rock: [[52, 58, 78], [76, 84, 106], [104, 112, 132], [136, 142, 160]],
  rockWarm: [[62, 64, 80], [88, 90, 106], [118, 118, 132], [150, 148, 160]],
  cliff: [[34, 38, 56], [56, 62, 84], [84, 92, 116], [116, 124, 146]],
  water: [[58, 118, 168], [82, 144, 192], [116, 172, 214], [168, 210, 236]],
};

function seasonalRamp(key: RampKey, season: MountainSeason): Ramp {
  if (season === 'winter') return WINTER_RAMPS[key] ?? RAMPS[key];
  if (season === 'autumn') return AUTUMN_RAMPS[key] ?? RAMPS[key];
  if (season === 'spring') return SPRING_RAMPS[key] ?? RAMPS[key];
  return RAMPS[key];
}

const FLOWERS: readonly RGB[] = [
  [244, 214, 74],
  [246, 246, 240],
  [226, 120, 170],
  [150, 110, 214],
];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function sampleGridBilinear(grid: Float32Array, stride: number, gxPos: number, gyPos: number): number {
  const x0 = Math.max(0, Math.min(stride - 2, Math.floor(gxPos)));
  const y0 = Math.max(0, Math.min(stride - 2, Math.floor(gyPos)));
  const tx = clamp01(gxPos - x0);
  const ty = clamp01(gyPos - y0);
  const a = y0 * stride + x0;
  const b = a + 1;
  const c = a + stride;
  const d = c + 1;
  return grid[a] * (1 - tx) * (1 - ty) + grid[b] * tx * (1 - ty) + grid[c] * (1 - tx) * ty + grid[d] * tx * ty;
}

/**
 * Pure software painter: turns one chunk's elevation/terrain data into RGBA pixels.
 * Deterministic and canvas-free so it can be tested and (later) moved to a worker.
 * Light comes from the north-west; ridges cast directional shadows SE and steep cliffs
 * render layered 3D rock faces; tones are quantized to 4-step ramps with ordered dithering.
 */
export function paintChunkPixels(
  chunk: MountainChunkData,
  cfg: ResolvedMountainConfig,
  zones: ZoneModel,
  flowAt: (tx: number, ty: number) => number,
  season: MountainSeason = 'summer',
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
  const snowThresholdGate = season === 'winter' ? t.foothills - 0.05 : season === 'autumn' ? t.snow - 0.14 : t.snow - 0.1;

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

  const flowW = S + 2;
  const borderFlow = new Float32Array(flowW * flowW);
  borderFlow.fill(-1);
  const flowOf = (tx: number, ty: number): number => {
    if (tx >= ox && ty >= oy && tx < ox + S && ty < oy + S) return chunk.streamFlow[(ty - oy) * S + (tx - ox)];
    const bx = tx - (ox - 1);
    const by = ty - (oy - 1);
    if (bx >= 0 && by >= 0 && bx < flowW && by < flowW) {
      const bi = by * flowW + bx;
      let v = borderFlow[bi];
      if (v < 0) {
        v = flowAt(tx, ty);
        borderFlow[bi] = v;
      }
      return v;
    }
    return flowAt(tx, ty);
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
    const gridY = p + A;

    for (let px = 0; px < N; px++) {
      const fx = (px + 0.5) / ppt;
      const wx = ox + fx;
      const i0 = colI0[px];
      const tx = colF[px];
      const gridX = i0 + tx;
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

      const zone = zones.zoneFor(e, zones.jitterAt(wx, wy), season);
      const snowAmt = e > snowThresholdGate ? zones.snowCoverAt(e, slope, wx, wy, season) : 0;

      let rampKey: RampKey = 'grass';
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
          rampKey = zone >= MountainZone.SnowMountain || snowAmt > 0.3 || season === 'winter' ? 'iceWater' : 'water';
          toneShift = waterEdge ? 1.4 : -0.2 + hpx * 0.5;
        }
      }

      if (!isWater) {
        const slopeRock = smoothstep(steep * 0.75, steep * 1.25, slope);
        if (snowAmt > 0.3 + 0.4 * dither) {
          rampKey = 'snow';
        } else if (zone >= MountainZone.Foothills && slope >= cliff * (0.9 + 0.2 * dither)) {
          rampKey = 'cliff';
          rocky = true;
        } else {
          switch (zone) {
            case MountainZone.Lowland: {
              rampKey = 'grass';
              const dirt = smoothstep(0.82, 0.96, zones.dirtNoiseAt(wx, wy)) * 0.6;
              if (slopeRock * 0.8 > dither) (rampKey = 'rockWarm'), (rocky = true);
              else if (dirt > dither) rampKey = 'dirt';
              break;
            }
            case MountainZone.Foothills: {
              rampKey = 'meadow';
              const rockN = Math.max(slopeRock, smoothstep(0.8, 0.95, zones.rockNoiseAt(wx, wy)));
              const dirt = smoothstep(0.8, 0.94, zones.dirtNoiseAt(wx, wy)) * 0.6;
              if (rockN > dither) (rampKey = 'rockWarm'), (rocky = true);
              else if (dirt > dither) rampKey = 'dirt';
              break;
            }
            case MountainZone.ForestMountain: {
              rampKey = 'forest';
              const rockN = Math.max(slopeRock, smoothstep(0.62, 0.85, zones.rockNoiseAt(wx, wy)));
              const dirt = smoothstep(0.8, 0.92, zones.dirtNoiseAt(wx, wy)) * 0.6;
              if (rockN > dither) (rampKey = 'rock'), (rocky = true);
              else if (dirt > dither) rampKey = 'dirt';
              break;
            }
            case MountainZone.RockyHighlands: {
              rocky = true;
              const warm = zones.dirtNoiseAt(wx, wy) > 0.5;
              rampKey = slope > steep * 0.5 && zones.rockNoiseAt(wx, wy) > 0.5 ? 'scree' : warm ? 'rockWarm' : 'rock';
              break;
            }
            default:
              rocky = true;
              rampKey = 'frozen';
          }

          // Trails: thin level-set lines of smooth noise (matches the tile Path flag).
          if (zone >= MountainZone.Foothills && zone <= MountainZone.SnowMountain && slope < steep && snowAmt < 0.5) {
            if (Math.abs(zones.pathNoiseAt(wx, wy) - 0.5) < 0.028 && zones.pathMaskAt(wx, wy)) {
              rampKey = zone >= MountainZone.SnowMountain || season === 'winter' ? 'ice' : zone === MountainZone.RockyHighlands ? 'scree' : 'dirt';
              toneShift += 0.6;
              rocky = false;
            }
          }
        }

        // 3D Vertical Cliff Face Relief & Strata on steep drops facing south/east
        if (rocky && rampKey !== 'snow') {
          const southDrop = clamp01((-sy - steep * 0.35) / (cliff * 0.7));
          if (southDrop > 0.1) {
            // Vertical rock face shadow & crisp ledge overhang lip
            toneShift -= southDrop * 0.65;
            if (curv < -0.004) toneShift += 0.55;
          }
          if (fine) {
            const band = Math.floor(e * 92 + valueNoise(wx / 6, wy / 6, seed + 5) * 4);
            if (band & 1) toneShift -= southDrop > 0.2 ? 0.45 : 0.3;
            // Subtle vertical fracture cracks on cliff faces
            if (rampKey === 'cliff' && hash01(Math.floor(gpx / 2), Math.floor(gpy / 3), seed + 41) > 0.88) {
              toneShift -= 0.4;
            }
          }
        }

        // Ridge crest highlight and pebbles.
        if (zone >= MountainZone.Foothills && curv < -0.006) toneShift += 0.55;
        if (fine && rocky && hash01(gpx, gpy, seed + 9) > 0.965) toneShift += 1;

        // Grass tufts and seasonal flowers (suppressed in deep winter).
        if (fine && season !== 'winter' && (rampKey === 'grass' || rampKey === 'meadow' || rampKey === 'forest')) {
          const tuft = hash01(gpx, gpy, seed + 13);
          if (tuft > 0.93) toneShift -= 1.1;
          else if (rampKey === 'meadow' && tuft < (season === 'spring' ? 0.006 : 0.0035)) {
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

      // Directional NW->SE cast shadows from taller nearby ridges (seamless inside 2-tile apron).
      let castShadow = 0;
      if (!isWater && zone >= MountainZone.Foothills) {
        const raySteps = [0.55, 1.1, 1.7];
        for (let rs = 0; rs < raySteps.length; rs++) {
          const dist = raySteps[rs];
          const sampleE = sampleGridBilinear(grid, G, gridX - 0.707 * dist, gridY - 0.707 * dist);
          const blocker = sampleE - e - dist * 0.045;
          if (blocker > 0) {
            castShadow = Math.max(castShadow, clamp01(blocker * 18));
          }
        }
      }

      // Hillshade (NW light), ambient occlusion in concavities, directional cast shadow, per-pixel grain.
      const strength = rocky ? 13 : 9;
      let lit = 0.5 + (sx + sy) * strength - castShadow * 0.42;
      if (aoOn && !isWater) lit -= clamp01(curv * 28) * 0.45;
      const tone = lit * 3 + (dither - 0.5) * 0.7 + toneShift;
      const idx = tone <= 0 ? 0 : tone >= 3 ? 3 : Math.round(tone);
      const col = seasonalRamp(rampKey, season)[idx];
      const o = (py * N + px) * 4;
      out[o] = col[0];
      out[o + 1] = col[1];
      out[o + 2] = col[2];
      out[o + 3] = 255;
    }
  }
  return out;
}
