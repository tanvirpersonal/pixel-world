import type { SeaResourceNode, SeaResourceType, WaterDepthItem } from '../engines/water';

export interface SeaHarvestOutcome {
  node: SeaResourceNode;
  gained: number;
}

export class WaterResources {
  private readonly depleted = new Set<string>();

  isDepleted(id: string): boolean {
    return this.depleted.has(id);
  }

  findNearest(
    nodes: readonly SeaResourceNode[],
    px: number,
    py: number,
    underwater: boolean,
    maxDist = 26,
  ): SeaResourceNode | null {
    let target: SeaResourceNode | undefined;
    let best = maxDist;

    for (const node of nodes) {
      if (this.depleted.has(node.id)) continue;
      if (node.underwaterOnly && !underwater) continue;
      const dist = Math.hypot(node.x - px, node.y - py);
      if (dist > best) continue;
      best = dist;
      target = node;
    }

    return target ?? null;
  }

  harvestNearest(
    nodes: readonly SeaResourceNode[],
    px: number,
    py: number,
    underwater: boolean,
    maxDist = 26,
  ): SeaHarvestOutcome | null {
    const target = this.findNearest(nodes, px, py, underwater, maxDist);
    if (!target) return null;
    this.depleted.add(target.id);
    return {
      node: target,
      gained: target.quantity,
    };
  }

  getDepthItems(
    ctx: CanvasRenderingContext2D,
    nodes: readonly SeaResourceNode[],
    underwater: boolean,
    time: number,
  ): WaterDepthItem[] {
    const items: WaterDepthItem[] = [];
    for (const n of nodes) {
      if (this.depleted.has(n.id)) continue;
      if (n.underwaterOnly && !underwater) continue;
      items.push({
        y: n.y + 1,
        draw: () => drawSeaResource(ctx, n, underwater, time),
      });
    }
    return items;
  }
}

export const SEA_RESOURCE_COLORS: Record<SeaResourceType, readonly string[]> = {
  pearl: ['#fff7fb', '#cbeeff', '#f2b8d8'],
  coral_shard: ['#ff6e8a', '#ffa4b8', '#d43f5e'],
  sea_salt: ['#f4fbff', '#b9e3f5', '#ffffff'],
  kelp: ['#4cc979', '#88f2a5', '#2a8f54'],
  sunken_relic: ['#ffd652', '#fff4a8', '#b88224'],
};

function drawSeaResource(
  ctx: CanvasRenderingContext2D,
  n: SeaResourceNode,
  underwater: boolean,
  time: number,
): void {
  const x = Math.round(n.x);
  const y = Math.round(n.y);
  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + ox, y + oy, w, h);
  };

  if (!underwater) {
    // Surface gatherable sea_salt crystal glint or floating kelp ribbon
    if (n.type === 'sea_salt') {
      px(-3, -1, 6, 3, 'rgba(20, 62, 94, 0.35)');
      px(-2, -3, 4, 3, '#cfeefa');
      px(-1, -4, 2, 3, '#ffffff');
    } else if (n.type === 'kelp') {
      const sway = Math.sin(time * 2.5 + n.tx) > 0 ? 1 : 0;
      px(-3 + sway, -1, 6, 2, '#2d7a4e');
      px(-2 + sway, -2, 4, 2, '#4fb36e');
    }
    return;
  }

  px(-4, 1, 8, 2, 'rgba(6, 16, 32, 0.34)');

  switch (n.type) {
    case 'pearl': {
      // Giant clam shell open with glowing pearl
      px(-4, -2, 8, 3, '#5c6d8a');
      px(-3, -4, 6, 3, '#8398b8');
      px(-2, -5, 4, 2, '#b0c4de');
      px(-1, -3, 2, 2, '#fff5fa');
      if (Math.sin(time * 4 + n.tx) > 0.3) {
        px(-1, -4, 1, 1, '#ffffff');
      }
      break;
    }
    case 'coral_shard': {
      px(-3, -2, 6, 3, '#a83452');
      px(-2, -5, 2, 4, '#eb5b79');
      px(1, -4, 2, 3, '#ff8ca4');
      px(-2, -5, 1, 1, '#ffd1dc');
      break;
    }
    case 'sea_salt': {
      px(-3, -2, 6, 3, '#679eb8');
      px(-2, -4, 4, 3, '#bce8fa');
      px(-1, -5, 2, 3, '#ffffff');
      break;
    }
    case 'kelp': {
      const sway = Math.round(Math.sin(time * 2.8 + n.tx) * 1.2);
      px(-1, -3, 2, 4, '#24754b');
      px(-2 + sway, -7, 2, 5, '#46b871');
      px(0 + sway, -8, 2, 6, '#6fe392');
      break;
    }
    case 'sunken_relic': {
      // Ancient golden amphora/tablet with mystic teal glint
      px(-3, -3, 6, 4, '#7d591b');
      px(-2, -6, 4, 6, '#d19a2e');
      px(-3, -7, 6, 2, '#ffd659');
      px(-1, -4, 2, 2, '#62f7eb');
      if (Math.sin(time * 3.8 + n.ty) > 0.4) {
        px(1, -8, 1, 1, '#ffffff');
      }
      break;
    }
  }
}
