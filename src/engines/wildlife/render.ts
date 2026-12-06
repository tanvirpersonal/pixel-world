import type { Season } from '../../../pixel-trees/src/index.js';
import { drawMobEntity } from '../../mobs/MobRenderer';
import type { MobEntity } from '../../mobs/MobTypes';
import { isYoung, type Carcass, type Egg } from './ecology';
import { getAnimalSpec, getAnimalVariant, getBio, isCoreSpecies, NEW_ANIMALS } from './registry';
import type { AnimalEntity, Paint } from './types';

/** Polished drawing: dark outline, small young, sleeping, eating, eggs and remains. */

interface Op {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

const OUTLINE = '#17131c';

/** Collects the rectangles a painter draws so they can be outlined and scaled. */
function record(draw: (ctx: CanvasRenderingContext2D) => void): Op[] {
  const ops: Op[] = [];
  const recorder = {
    fillStyle: '',
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      ops.push({ x, y, w, h, color: String(this.fillStyle) });
    },
  };
  draw(recorder as unknown as CanvasRenderingContext2D);
  return ops;
}

function bodyOps(a: AnimalEntity, season: Season, time: number, onWater: boolean, underwater: boolean): Op[] {
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  return record((ctx) => {
    if (isCoreSpecies(a.species)) {
      // Bars and emotes are drawn separately, after the outline.
      const plain = { ...a, hp: a.maxHp, emote: 'none' } as MobEntity;
      drawMobEntity(ctx, plain, season, time, onWater, underwater);
      return;
    }
    const spec = getAnimalSpec(a.species);
    const flash = a.hitFlash > 0 && Math.floor(a.hitFlash * 24) % 2 === 0;
    const moving = ['patrol', 'follow', 'hunt', 'chase', 'flee'].includes(a.aiState);
    const sink = spec.habitat === 'land' && onWater ? 2 : 0;
    const px: Paint = (ox, oy, w, h, color) => {
      if (sink && oy + h > -1) return;
      ctx.fillStyle = flash ? '#fff6e8' : color;
      ctx.fillRect(x + (a.facing > 0 ? ox : -ox - w), y + oy + sink, w, h);
    };
    if (spec.habitat === 'water' && !underwater) {
      ctx.fillStyle = 'rgba(12, 42, 74, 0.3)';
      ctx.fillRect(x - 3, y - 1, 6, 2);
      return;
    }
    ctx.fillStyle = sink ? 'rgba(176, 232, 255, 0.55)' : 'rgba(10, 14, 24, 0.26)';
    ctx.fillRect(x - 4, y, 8, 1);
    NEW_ANIMALS[a.species].paint(px, getAnimalVariant(a.species, a.variantId).palette, {
      moving,
      step: moving && Math.sin(a.walkPhase) > 0 ? 1 : 0,
      t: time + (a.seed % 100) / 17,
      resting: a.life?.asleep ?? false,
      guarding: (a.life?.guard ?? 0) > 0,
    });
  });
}

export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  a: AnimalEntity,
  season: Season,
  time: number,
  onWater = false,
  underwater = false,
): void {
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  const scale = (isYoung(a) ? 0.65 : 1) * (getAnimalVariant(a.species, a.variantId).scale ?? 1);
  const dip = a.aiState === 'graze' && Math.sin(time * 5 + a.seed) > 0.4 ? 1 : 0;
  const ops = bodyOps(a, season, time, onWater, underwater).map((o) => ({
    x: Math.round(x + (o.x - x) * scale),
    y: Math.round(y + (o.y - y) * scale) + (o.y - y < -6 ? dip : 0),
    w: Math.max(1, Math.round(o.w * scale)),
    h: Math.max(1, Math.round(o.h * scale)),
    color: o.color,
  }));

  // Shadows and ripples are translucent and stay without outline.
  const solid = ops.filter((o) => o.color.startsWith('#'));
  for (const o of ops) if (!o.color.startsWith('#')) fill(ctx, o.color, o.x, o.y, o.w, o.h);
  if (getBio(a.species).size > 1) for (const o of solid) fill(ctx, OUTLINE, o.x - 1, o.y - 1, o.w + 2, o.h + 2);
  for (const o of solid) fill(ctx, o.color, o.x, o.y, o.w, o.h);

  let top = y - 8;
  for (const o of solid) top = Math.min(top, o.y);
  if (a.hp < a.maxHp) {
    top -= 5;
    fill(ctx, 'rgba(13, 18, 30, 0.88)', x - 6, top, 12, 3);
    fill(ctx, a.disposition === 'hostile' ? '#f05454' : '#e6a84c', x - 5, top + 1, Math.max(1, Math.round((a.hp / a.maxHp) * 10)), 1);
  }
  if (a.tamed) {
    fill(ctx, '#17131c', x - 3, top - 4, 5, 3);
    fill(ctx, '#ffd23f', x - 2, top - 3, 3, 1);
  }
  if (a.life?.asleep) {
    const rise = Math.floor((time * 2 + a.seed) % 4);
    for (const [dx, dy, w] of [[0, 0, 3], [1, 1, 1], [0, 2, 3]]) fill(ctx, '#dbe8ff', x + 4 + rise + dx, top - 5 - rise + dy, w, 1);
  } else if (a.emote !== 'none' && a.emoteTimer > 0) {
    const ey = top - 6;
    if (a.emote === 'heart') {
      fill(ctx, '#ff6b9d', x - 2, ey, 2, 2);
      fill(ctx, '#ff6b9d', x + 1, ey, 2, 2);
      fill(ctx, '#ff6b9d', x - 1, ey + 1, 3, 2);
      fill(ctx, '#ff6b9d', x, ey + 3, 1, 1);
    } else {
      const color = a.emote === 'angry' ? '#ff4d4d' : '#ffd24c';
      fill(ctx, color, x, ey, 2, 3);
      fill(ctx, color, x, ey + 4, 2, 1);
    }
  }
}

function fill(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function drawEgg(ctx: CanvasRenderingContext2D, egg: Egg, time: number): void {
  const x = Math.round(egg.x);
  const y = Math.round(egg.y);
  const wobble = egg.timer < 6 && Math.sin(time * 14) > 0 ? 1 : 0;
  const shell = getAnimalVariant(egg.species, egg.variantId).palette.highlight;
  fill(ctx, OUTLINE, x - 2 + wobble, y - 5, 5, 6);
  fill(ctx, '#f6f0dc', x - 1 + wobble, y - 4, 3, 4);
  fill(ctx, shell, x + wobble, y - 3, 1, 1);
}

export function drawCarcass(ctx: CanvasRenderingContext2D, c: Carcass): void {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  const half = 2 + getBio(c.species).size;
  fill(ctx, 'rgba(60, 12, 16, 0.4)', x - half, y - 1, half * 2, 3);
  fill(ctx, OUTLINE, x - half + 1, y - 4, half * 2 - 2, 4);
  fill(ctx, getAnimalVariant(c.species, c.variantId).palette.shade, x - half + 2, y - 3, half * 2 - 4, 2);
  for (let i = -half + 3; i < half - 2; i += 3) fill(ctx, '#ece4d0', x + i, y - 5, 1, 3);
}
