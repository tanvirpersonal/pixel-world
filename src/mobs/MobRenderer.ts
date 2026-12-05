import type { Season } from '../../pixel-trees/src/index.js';
import type { MobEntity } from './MobTypes';
import { getMobVariant } from './MobVariants';

function barOffsetFor(species: MobEntity['species']): number {
  switch (species) {
    case 'giraffe':
      return 23;
    case 'elephant':
      return 19;
    case 'bird':
      return 19;
    case 'butterfly':
      return 17;
    case 'deer':
    case 'bear':
    case 'rhinoceros':
      return 16;
    default:
      return 14;
  }
}

export function drawMobEntity(
  ctx: CanvasRenderingContext2D,
  mob: MobEntity,
  season: Season,
  time: number,
  isWaterTile = false,
  underwaterView = false,
): void {
  const x = Math.round(mob.x);
  const y = Math.round(mob.y);
  const d = mob.facing;
  const flash = mob.hitFlash > 0 && Math.floor(mob.hitFlash * 24) % 2 === 0;
  const variant = getMobVariant(mob.species, mob.variantId);
  const pal = variant.palette;

  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = flash ? '#fff6e8' : color;
    ctx.fillRect(x + (d > 0 ? ox : -ox - w), y + oy, w, h);
  };

  const moving =
    mob.aiState === 'patrol' ||
    mob.aiState === 'curious' ||
    mob.aiState === 'follow' ||
    mob.aiState === 'hunt' ||
    mob.aiState === 'chase' ||
    mob.aiState === 'flee';

  const fast = mob.aiState === 'chase' || mob.aiState === 'flee' || mob.aiState === 'hunt';
  const hop = moving
    ? mob.species === 'meadow_rabbit' || mob.species === 'mountain_goat' || mob.species === 'red_fox' || mob.species === 'sheep'
      ? Math.abs(Math.sin(mob.walkPhase)) > 0.5
        ? -2
        : 0
      : Math.sin(mob.walkPhase) > 0.35
        ? -1
        : 0
    : 0;
  const legAlt = moving && Math.sin(mob.walkPhase) > 0 ? 1 : 0;

  // Aquatic surface vs underwater rendering for fish & shark
  if (mob.species === 'fish') {
    const bob = Math.round(Math.sin(mob.walkPhase) * 1.2);
    const tailFlip = Math.sin(mob.walkPhase * 1.8) > 0 ? 1 : 0;
    if (!underwaterView) {
      ctx.fillStyle = 'rgba(12, 42, 74, 0.28)';
      ctx.fillRect(x - 3, y - 1 + bob, 6, 2);
      return;
    }
    px(-3, -3 + bob, 5, 3, pal.body);
    px(-1, -3 + bob, 2, 3, pal.pattern);
    px(0, -2 + bob, 2, 1, pal.highlight);
    px(-4, -2 + bob + tailFlip, 1, 2, pal.accent);
    px(1, -2 + bob, 1, 1, pal.eye);
    drawMobStatusBarsAndEmotes(ctx, mob, x, y);
    return;
  }

  if (mob.species === 'shark') {
    const bob = Math.round(Math.sin(mob.walkPhase * 0.7));
    const tail = Math.sin(mob.walkPhase * 1.4) > 0 ? 1 : -1;
    if (!underwaterView) {
      // Cutting surface dorsal fin + wake ripple
      ctx.fillStyle = 'rgba(196, 238, 255, 0.45)';
      ctx.fillRect(x - 7, y, 14, 1);
      ctx.fillStyle = 'rgba(14, 34, 58, 0.36)';
      ctx.fillRect(x - 6, y - 1, 12, 3);
      px(-1, -5 + bob, 3, 4, pal.shade);
      px(0, -6 + bob, 2, 2, pal.body);
      px(-2, -3 + bob, 1, 2, pal.pattern);
      return;
    }
    // Underwater seabed shadow
    ctx.fillStyle = 'rgba(6, 16, 32, 0.28)';
    ctx.fillRect(x - 7, y + 3, 14, 2);
    // Streamlined shark torso, pale belly, dorsal fin & forked tail
    px(-7, -5 + bob, 12, 4, pal.body);
    px(-5, -6 + bob, 8, 2, pal.highlight);
    px(-5, -2 + bob, 9, 2, pal.pattern); // pale underbelly
    // Tiger stripes if tiger shark
    if (mob.variantId === 'tiger_shark') {
      px(-3, -5 + bob, 1, 3, pal.pattern);
      px(0, -5 + bob, 1, 3, pal.pattern);
      px(2, -5 + bob, 1, 3, pal.pattern);
    }
    // Swept dorsal fin & pectoral fin
    px(-1, -9 + bob, 3, 4, pal.shade);
    px(0, -10 + bob, 1, 2, pal.body);
    px(0, -1 + bob, 2, 2, pal.shade);
    // Tail fin
    px(-9, -6 + bob + tail, 2, 3, pal.shade);
    px(-10, -4 + bob + tail, 2, 2, pal.body);
    // Snout / hammerhead bar
    if (mob.variantId === 'hammerhead') {
      px(4, -7 + bob, 3, 6, pal.body);
      px(5, -7 + bob, 1, 1, pal.eye);
      px(5, -2 + bob, 1, 1, pal.eye);
    } else {
      px(5, -5 + bob, 3, 3, pal.body);
      px(6, -3 + bob, 2, 1, pal.accent);
      px(5, -4 + bob, 1, 1, pal.eye);
    }
    drawMobStatusBarsAndEmotes(ctx, mob, x, y);
    return;
  }

  // Aerial critters: bird & butterfly
  if (mob.species === 'bird') {
    const perched = mob.aiState === 'idle';
    const flyY = perched ? 0 : -11 + Math.round(Math.sin(time * 5 + mob.seed) * 2);
    const flap = perched ? 0 : Math.sin(mob.walkPhase * 1.9) > 0 ? -2 : 1;

    ctx.fillStyle = 'rgba(10, 14, 24, 0.22)';
    ctx.fillRect(x - 3, y, 6, 1);

    // Tail & body
    px(-4, -3 + flyY, 2, 1, pal.shade);
    px(-2, -4 + flyY, 4, 3, pal.body);
    px(-1, -3 + flyY, 2, 2, pal.pattern); // colored breast
    // Flapping wing
    px(-2, -5 + flyY + flap, 3, 2, pal.highlight);
    // Head, crest & beak
    px(1, -6 + flyY, 2, 2, pal.body);
    if (mob.variantId === 'bluejay') px(1, -7 + flyY, 1, 1, pal.highlight);
    px(3, -5 + flyY, 2, 1, pal.accent);
    px(2, -6 + flyY, 1, 1, pal.eye);
    if (perched) {
      px(-1, -1, 1, 1, pal.accent);
      px(1, -1, 1, 1, pal.accent);
    }
    drawMobStatusBarsAndEmotes(ctx, mob, x, y);
    return;
  }

  if (mob.species === 'butterfly') {
    const hoverY = -9 + Math.round(Math.sin(time * 6.5 + mob.seed) * 2);
    const wingOpen = Math.sin(time * 16 + mob.seed) > -0.15;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.16)';
    ctx.fillRect(x - 2, y, 4, 1);

    // Tiny dark thorax
    px(0, -2 + hoverY, 1, 3, pal.pattern);
    if (wingOpen) {
      px(-3, -4 + hoverY, 3, 3, pal.body);
      px(1, -4 + hoverY, 3, 3, pal.highlight);
      px(-2, -3 + hoverY, 1, 1, pal.accent);
      px(2, -3 + hoverY, 1, 1, pal.accent);
      px(-2, -1 + hoverY, 2, 2, pal.shade);
      px(1, -1 + hoverY, 2, 2, pal.shade);
    } else {
      px(-1, -5 + hoverY, 2, 4, pal.body);
      px(-1, -4 + hoverY, 1, 2, pal.accent);
    }
    drawMobStatusBarsAndEmotes(ctx, mob, x, y);
    return;
  }

  // Ground shadow (or surface ripple ring for swimming otter)
  if (mob.species === 'otter' && isWaterTile) {
    ctx.fillStyle = 'rgba(176, 232, 255, 0.55)';
    ctx.fillRect(x - 5, y, 10, 1);
  } else {
    const shadowHalf = mob.species === 'elephant' || mob.species === 'rhinoceros' ? 7 : 4;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.28)';
    ctx.fillRect(x - shadowHalf, y, shadowHalf * 2, 2);
  }

  switch (mob.species) {
    case 'red_fox': {
      const wag = Math.sin(time * 7 + mob.seed) > 0 ? -1 : 0;
      px(-3 + legAlt, -3 + hop, 1, 3, pal.pattern);
      px(2 - legAlt, -3 + hop, 1, 3, pal.pattern);
      px(-6, -5 + hop + wag, 3, 2, pal.shade);
      px(-7, -5 + hop + wag, 2, 2, pal.accent);
      px(-4, -6 + hop, 7, 3, pal.shade);
      px(-3, -6 + hop, 5, 2, pal.body);
      px(2, -5 + hop, 2, 2, pal.accent);
      px(2, -9 + hop, 4, 3, pal.body);
      px(5, -7 + hop, 2, 1, pal.accent);
      const earH = mob.variantId === 'fennec' ? 3 : 2;
      px(2, -9 - earH + hop, 1, earH, pal.pattern);
      px(4, -9 - earH + hop, 1, earH, pal.pattern);
      px(4, -8 + hop, 1, 1, pal.eye);
      break;
    }
    case 'meadow_rabbit': {
      const winterArctic = season === 'winter' && mob.variantId === 'cottontail';
      const coat = winterArctic ? '#f2f6fc' : pal.body;
      const shade = winterArctic ? '#cad7e8' : pal.shade;
      px(-2, -3 + hop, 4, 3, shade);
      px(-2, -4 + hop, 4, 3, coat);
      px(-3, -3 + hop, 1, 2, pal.pattern);
      px(1, -5 + hop, 2, 3, coat);
      px(1, -8 + hop, 1, 3, coat);
      px(2, -7 + hop, 1, 2, shade);
      px(2, -4 + hop, 1, 1, pal.eye);
      break;
    }
    case 'otter': {
      const wetY = isWaterTile ? 1 : 0;
      if (!isWaterTile) {
        px(-3 + legAlt, -2 + hop, 1, 2, pal.pattern);
        px(2 - legAlt, -2 + hop, 1, 2, pal.pattern);
      }
      px(-6, -3 + hop + wetY, 3, 2, pal.shade);
      px(-4, -5 + hop + wetY, 7, 3, pal.shade);
      px(-3, -5 + hop + wetY, 5, 2, pal.body);
      px(2, -6 + hop + wetY, 3, 3, pal.body);
      px(4, -5 + hop + wetY, 2, 2, pal.accent);
      px(4, -6 + hop + wetY, 1, 1, pal.eye);
      break;
    }
    case 'sheep': {
      // Legs & hooves
      px(-3 + legAlt, -3 + hop, 1, 3, pal.pattern);
      px(2 - legAlt, -3 + hop, 1, 3, pal.pattern);
      // Fluffy rounded fleece
      px(-4, -8 + hop, 8, 5, pal.shade);
      px(-4, -9 + hop, 7, 4, pal.body);
      px(-3, -9 + hop, 5, 2, pal.highlight);
      if (mob.variantId === 'spotted_jacob') {
        px(-3, -7 + hop, 2, 2, pal.pattern);
        px(0, -8 + hop, 2, 2, pal.pattern);
      }
      // Face & floppy ear
      px(3, -8 + hop, 3, 3, pal.pattern);
      px(2, -8 + hop, 1, 2, pal.accent);
      px(4, -7 + hop, 1, 1, pal.eye);
      break;
    }
    case 'deer': {
      px(-3 + legAlt, -4 + hop, 1, 4, pal.shade);
      px(2 - legAlt, -4 + hop, 1, 4, pal.shade);
      px(-4, -7 + hop, 7, 3, pal.shade);
      px(-3, -7 + hop, 5, 2, pal.body);
      if (mob.variantId === 'spotted_fawn') {
        px(-2, -7 + hop, 1, 1, pal.pattern);
        px(0, -6 + hop, 1, 1, pal.pattern);
      }
      px(-5, -7 + hop, 1, 2, pal.pattern);
      px(2, -10 + hop, 2, 4, pal.shade);
      px(3, -11 + hop, 3, 2, pal.body);
      px(5, -10 + hop, 1, 1, pal.eye);
      if (mob.seed % 2 === 0 || mob.variantId === 'forest_stag' || mob.variantId === 'reindeer') {
        px(2, -13 + hop, 1, 2, pal.accent);
        px(1, -14 + hop, 2, 1, pal.highlight);
      }
      break;
    }
    case 'wild_boar': {
      px(-3 + legAlt, -3 + hop, 2, 3, pal.pattern);
      px(2 - legAlt, -3 + hop, 2, 3, pal.pattern);
      px(-5, -7 + hop, 9, 5, pal.shade);
      px(-4, -8 + hop, 7, 4, pal.body);
      px(-3, -9 + hop, 4, 1, pal.pattern);
      px(3, -6 + hop, 3, 3, pal.shade);
      px(5, -4 + hop, 2, 1, pal.accent);
      px(4, -6 + hop, 1, 1, mob.disposition === 'hostile' ? '#ff4d4d' : pal.eye);
      break;
    }
    case 'mountain_goat': {
      px(-3 + legAlt, -3 + hop, 1, 3, pal.shade);
      px(2 - legAlt, -3 + hop, 1, 3, pal.shade);
      px(-3 + legAlt, -1 + hop, 1, 1, '#2a2e38');
      px(2 - legAlt, -1 + hop, 1, 1, '#2a2e38');
      px(-4, -7 + hop, 8, 4, pal.shade);
      px(-3, -7 + hop, 6, 3, pal.body);
      if (mob.variantId === 'spotted_pygmy') {
        px(-2, -7 + hop, 2, 2, pal.pattern);
      }
      px(3, -9 + hop, 3, 3, pal.body);
      px(4, -6 + hop, 1, 2, pal.accent);
      px(2, -11 + hop, 2, 2, pal.pattern);
      px(1, -12 + hop, 1, 1, pal.pattern);
      px(5, -8 + hop, 1, 1, mob.disposition === 'hostile' ? '#ff4d4d' : pal.eye);
      break;
    }
    case 'marmot': {
      const upright = mob.aiState === 'warn' || (!moving && Math.sin(mob.walkPhase * 0.7) > 0.25);
      if (upright) {
        px(-2, -6, 4, 6, pal.shade);
        px(-1, -5, 2, 4, pal.accent);
        px(-1, -8, 3, 3, pal.body);
        px(1, -7, 1, 1, pal.eye);
      } else {
        px(-3, -3 + hop, 6, 3, pal.shade);
        px(-2, -4 + hop, 4, 3, pal.body);
        px(2, -4 + hop, 2, 2, pal.highlight);
        px(3, -3 + hop, 1, 1, pal.eye);
      }
      break;
    }
    case 'wolf': {
      px(-3 + legAlt, -3 + hop, 1, 3, pal.shade);
      px(2 - legAlt, -3 + hop, 1, 3, pal.shade);
      px(-6, -6 + hop, 2, 2, pal.pattern);
      px(-4, -6 + hop, 7, 3, pal.shade);
      px(-3, -6 + hop, 5, 2, pal.body);
      px(3, -8 + hop, 3, 3, pal.body);
      px(5, -6 + hop, 2, 1, pal.accent);
      px(3, -9 + hop, 1, 1, pal.pattern);
      px(5, -7 + hop, 1, 1, fast ? '#ff594f' : pal.eye);
      break;
    }
    case 'bear': {
      px(-4 + legAlt, -3 + hop, 2, 3, pal.pattern);
      px(2 - legAlt, -3 + hop, 2, 3, pal.pattern);
      px(-5, -9 + hop, 10, 6, pal.shade);
      px(-4, -9 + hop, 8, 4, pal.body);
      px(-2, -9 + hop, 4, 2, pal.highlight);
      if (mob.variantId === 'sun_bear') {
        px(2, -6 + hop, 2, 2, pal.pattern); // golden chest crescent
      }
      px(3, -8 + hop, 4, 4, pal.body);
      px(3, -10 + hop, 2, 2, pal.shade);
      px(6, -6 + hop, 2, 2, pal.accent);
      px(5, -7 + hop, 1, 1, fast ? '#ff594f' : pal.eye);
      break;
    }
    case 'lynx': {
      px(-3 + legAlt, -3 + hop, 1, 3, pal.shade);
      px(2 - legAlt, -3 + hop, 1, 3, pal.shade);
      px(-5, -6 + hop, 2, 2, pal.pattern);
      px(-4, -6 + hop, 7, 3, pal.body);
      px(-2, -5 + hop, 1, 1, pal.pattern);
      px(0, -6 + hop, 1, 1, pal.pattern);
      px(3, -9 + hop, 3, 3, pal.highlight);
      px(3, -11 + hop, 1, 2, pal.accent);
      px(5, -11 + hop, 1, 2, pal.accent);
      px(5, -8 + hop, 1, 1, fast ? '#ff594f' : pal.eye);
      break;
    }
    case 'tiger': {
      const tailSway = Math.sin(time * 6 + mob.seed) > 0 ? -1 : 0;
      px(-4 + legAlt, -3 + hop, 2, 3, pal.shade);
      px(2 - legAlt, -3 + hop, 2, 3, pal.shade);
      // Striped swishing tail
      px(-8, -6 + hop + tailSway, 4, 2, pal.body);
      px(-7, -6 + hop + tailSway, 1, 2, pal.pattern);
      // Muscular torso + crisp vertical tiger stripes
      px(-5, -7 + hop, 9, 4, pal.shade);
      px(-4, -8 + hop, 8, 4, pal.body);
      px(-2, -5 + hop, 5, 1, pal.accent);
      px(-3, -8 + hop, 1, 3, pal.pattern);
      px(-1, -8 + hop, 1, 3, pal.pattern);
      px(1, -8 + hop, 1, 3, pal.pattern);
      // Head, white cheeks & glowing predator eyes
      px(3, -10 + hop, 4, 4, pal.body);
      px(5, -8 + hop, 2, 2, pal.accent);
      px(3, -11 + hop, 1, 1, pal.pattern);
      px(5, -9 + hop, 1, 1, fast ? '#ff4040' : pal.eye);
      break;
    }
    case 'giraffe': {
      // Tall slender spotted legs
      px(-3 + legAlt, -6 + hop, 1, 6, pal.shade);
      px(1 - legAlt, -6 + hop, 1, 6, pal.shade);
      px(-4, -9 + hop, 7, 4, pal.body);
      px(-3, -8 + hop, 2, 2, pal.pattern);
      px(0, -9 + hop, 2, 2, pal.pattern);
      px(-5, -8 + hop, 1, 3, pal.accent); // tufted tail
      // Iconic long spotted neck & tall head + ossicones
      px(2, -18 + hop, 2, 10, pal.body);
      px(2, -15 + hop, 2, 2, pal.pattern);
      px(2, -11 + hop, 1, 2, pal.pattern);
      px(2, -20 + hop, 4, 3, pal.highlight);
      px(5, -19 + hop, 2, 2, pal.body);
      px(2, -22 + hop, 1, 2, pal.accent); // ossicones
      px(4, -22 + hop, 1, 2, pal.accent);
      px(4, -19 + hop, 1, 1, pal.eye);
      break;
    }
    case 'elephant': {
      const trunkSwing = Math.sin(time * 3.5 + mob.seed) > 0.35 ? -1 : 0;
      // Heavy pillar legs
      px(-5 + legAlt, -4 + hop, 3, 4, pal.pattern);
      px(1 - legAlt, -4 + hop, 3, 4, pal.pattern);
      // Massive rounded back
      px(-6, -12 + hop, 11, 8, pal.shade);
      px(-5, -13 + hop, 9, 7, pal.body);
      px(-3, -13 + hop, 6, 3, pal.highlight);
      px(-7, -10 + hop, 1, 4, pal.pattern); // tail
      // Head, large flapping ear, ivory tusk & swinging trunk
      px(3, -13 + hop, 5, 6, pal.body);
      px(2, -12 + hop, 3, 5, pal.shade); // big ear
      px(7, -8 + hop, 3, 1, pal.accent); // ivory tusk
      px(8, -11 + hop, 2, 5, pal.body); // upper trunk
      px(9 + trunkSwing, -7 + hop, 2, 3, pal.shade); // curling tip
      px(6, -11 + hop, 1, 1, mob.disposition === 'hostile' ? '#ff4d4d' : pal.eye);
      break;
    }
    case 'rhinoceros': {
      // Heavy legs
      px(-5 + legAlt, -3 + hop, 2, 3, pal.pattern);
      px(2 - legAlt, -3 + hop, 2, 3, pal.pattern);
      // Armored barrel torso
      px(-6, -10 + hop, 11, 7, pal.shade);
      px(-5, -10 + hop, 9, 5, pal.body);
      px(-2, -10 + hop, 1, 5, pal.pattern); // armor fold
      px(2, -10 + hop, 1, 5, pal.pattern);
      // Wide head & twin curved horns
      px(4, -9 + hop, 4, 4, pal.body);
      px(4, -11 + hop, 1, 2, pal.shade); // ear
      px(7, -11 + hop, 2, 3, pal.accent); // large front horn
      if (mob.variantId !== 'armored_indian') {
        px(5, -10 + hop, 1, 2, pal.accent); // rear horn
      }
      px(5, -8 + hop, 1, 1, mob.disposition === 'hostile' ? '#ff4d4d' : pal.eye);
      break;
    }
    case 'snake': {
      const slither = moving ? Math.round(Math.sin(mob.walkPhase * 1.4)) : 0;
      const hooded = mob.aiState === 'warn' || mob.aiState === 'attack' || mob.aiState === 'chase';
      if (hooded) {
        // Coiled defensive / hooded cobra stance
        px(-3, -2, 7, 2, pal.shade);
        px(-2, -4, 5, 3, pal.body);
        px(1, -7, 3, 4, mob.variantId === 'king_cobra' ? pal.pattern : pal.body);
        px(2, -8, 3, 2, pal.highlight);
        px(4, -7, 1, 1, pal.eye);
        px(5, -7, 2, 1, pal.accent); // flicking tongue
      } else {
        // S-curve undulating snake
        px(-6, -2 + slither, 3, 2, pal.shade);
        px(-3, -3 - slither, 3, 2, pal.body);
        px(-2, -3 - slither, 1, 1, pal.pattern);
        px(0, -2 + slither, 3, 2, pal.highlight);
        px(1, -2 + slither, 1, 1, pal.pattern);
        px(3, -3, 3, 2, pal.body);
        px(5, -3, 1, 1, pal.eye);
        if (Math.sin(time * 9 + mob.seed) > 0.65) {
          px(6, -2, 1, 1, pal.accent);
        }
      }
      break;
    }
  }

  drawMobStatusBarsAndEmotes(ctx, mob, x, y);
}

function drawMobStatusBarsAndEmotes(ctx: CanvasRenderingContext2D, mob: MobEntity, x: number, y: number): void {
  const offset = barOffsetFor(mob.species);
  if (mob.hp < mob.maxHp) {
    const barW = 12;
    const fill = Math.max(1, Math.round((mob.hp / mob.maxHp) * (barW - 2)));
    const barY = y - offset;
    ctx.fillStyle = 'rgba(13, 18, 30, 0.88)';
    ctx.fillRect(x - 6, barY, barW, 3);
    ctx.fillStyle = mob.disposition === 'hostile' ? '#f05454' : '#e6a84c';
    ctx.fillRect(x - 5, barY + 1, fill, 1);
  }

  if (mob.emote !== 'none' && mob.emoteTimer > 0) {
    const ey = y - (offset + 2) - (mob.hp < mob.maxHp ? 3 : 0);
    if (mob.emote === 'heart') {
      ctx.fillStyle = '#ff6b9d';
      ctx.fillRect(x - 2, ey, 2, 2);
      ctx.fillRect(x + 1, ey, 2, 2);
      ctx.fillRect(x - 1, ey + 1, 3, 2);
      ctx.fillRect(x, ey + 3, 1, 1);
    } else {
      ctx.fillStyle = mob.emote === 'angry' ? '#ff4d4d' : '#ffd24c';
      ctx.fillRect(x, ey - 1, 2, 3);
      ctx.fillRect(x, ey + 3, 2, 1);
    }
  }
}
