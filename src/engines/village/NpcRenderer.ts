import { facingOf } from '../building/Facing';
import type { BuildingSite } from '../building/BuildingEngine';
import type { Player } from '../../player/Player';
import type { Raider } from './Raids';
import type { NpcCitizen, NpcDepthItem, NpcHouse, NpcResourceNode, NpcSettlement } from './NpcTypes';

function pixel(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export function drawNpc(ctx: CanvasRenderingContext2D, npc: NpcCitizen, time: number): void {
  const x = Math.round(npc.x), y = Math.round(npc.y);
  const bob = npc.action === 'working' ? Math.round(Math.sin(time * 9 + npc.x) * 1) : 0;
  ctx.save();
  if (npc.facing < 0) { ctx.translate(x * 2, 0); ctx.scale(-1, 1); }
  pixel(ctx, 'rgba(15, 20, 17, .28)', x - 5, y + 7, 10, 3);
  pixel(ctx, npc.appearance.trousers, x - 4, y + bob + 1, 3, 6);
  pixel(ctx, npc.appearance.trousers, x + 1, y + bob + 1, 3, 6);
  pixel(ctx, npc.appearance.shirt, x - 5, y - 5 + bob, 10, 7);
  pixel(ctx, npc.appearance.skin, x - 4, y - 12 + bob, 8, 8);
  pixel(ctx, npc.appearance.hair, x - 5, y - 13 + bob, 10, npc.appearance.hairStyle === 2 ? 4 : 3);
  if (npc.appearance.hairStyle === 1) pixel(ctx, npc.appearance.hair, x + 2, y - 10 + bob, 3, 5);
  if (npc.appearance.hairStyle === 3) pixel(ctx, npc.appearance.hair, x - 5, y - 9 + bob, 2, 5);
  if (npc.gender === 'female') {
    pixel(ctx, npc.appearance.hair, x - 5, y - 9 + bob, 2, 7);
    pixel(ctx, npc.appearance.hair, x + 3, y - 9 + bob, 2, 7);
    pixel(ctx, npc.appearance.shirt, x - 2, y - 4 + bob, 4, 2);
  } else if (npc.age >= 18 && npc.appearance.accessory === 3) {
    pixel(ctx, npc.appearance.hair, x - 2, y - 6 + bob, 4, 2);
  }
  pixel(ctx, '#241c1a', x + 1, y - 9 + bob, 1, 1);
  if (npc.appearance.accessory === 1) pixel(ctx, '#d5b35c', x - 5, y - 14 + bob, 10, 2);
  if (npc.appearance.accessory === 2) pixel(ctx, '#a94d45', x - 5, y - 3 + bob, 10, 2);
  if (npc.appearance.accessory === 3) pixel(ctx, '#d9d2c0', x - 6, y - 12 + bob, 2, 5);
  if (npc.spouseId) pixel(ctx, '#f18b9d', x + 5, y - 15 + bob, 2, 2);
  if (npc.age < 3) {
    pixel(ctx, '#f0c5a2', x - 3, y - 8, 6, 6);
    pixel(ctx, npc.appearance.shirt, x - 4, y - 2, 8, 5);
  }
  if (npc.action === 'fighting') {
    pixel(ctx, '#f4d35e', x + 6, y - 8, 3, 3);
  }
  drawWorkTool(ctx, npc, x, y, time);
  ctx.restore();
  drawWorkEffect(ctx, npc, x, y, time);
}

/** Tiny particles at the work spot: wood chips, soil, sparks, dust. Drawn unflipped. */
function drawWorkEffect(ctx: CanvasRenderingContext2D, npc: NpcCitizen, x: number, y: number, time: number): void {
  const busy = npc.action === 'working' || npc.action === 'gathering' || npc.action === 'building';
  if (!busy || npc.age < 12) return;
  const colors: Record<string, string> = { woodcutter: '#d3a56c', farmer: '#6b4a2f', hunter: '#c9b27a', builder: '#c9c2b0', guard: '#e9d36b', trader: '#f0c75e' };
  const color = colors[npc.job] ?? '#c9c2b0';
  const dir = npc.facing < 0 ? -1 : 1;
  for (let i = 0; i < 3; i++) {
    const t = (time * 2 + i / 3 + npc.x * 0.01) % 1;
    pixel(ctx, color, x + dir * (8 + t * 7 + i * 2), y + 4 - Math.sin(t * Math.PI) * 7 + t * 4, 2, 2);
  }
}

/** A small tool that swings while the villager is busy, so daily work is visible. */
function drawWorkTool(ctx: CanvasRenderingContext2D, npc: NpcCitizen, x: number, y: number, time: number): void {
  const busy = npc.action === 'working' || npc.action === 'gathering' || npc.action === 'building';
  if (!busy || npc.age < 12) return;
  const swing = Math.sin(time * 8 + npc.x * 0.3) > 0 ? 1 : 0;
  const hx = x + 5, hy = y - 4 - swing * 3;
  switch (npc.job) {
    case 'woodcutter': pixel(ctx, '#7d5233', hx, hy - 4, 2, 9); pixel(ctx, '#aab3c2', hx + 2, hy - 5, 4, 3); break;
    case 'farmer': pixel(ctx, '#7d5233', hx, hy - 5, 2, 10); pixel(ctx, '#aab3c2', hx - 2, hy + 4, 6, 2); break;
    case 'hunter': pixel(ctx, '#6a4229', hx, hy - 6, 2, 12); pixel(ctx, '#d6b877', hx + 2, hy - 5, 1, 10); break;
    case 'builder': pixel(ctx, '#7d5233', hx, hy - 2, 2, 6); pixel(ctx, '#8a8f99', hx - 1, hy - 4, 5, 3); break;
    case 'guard': pixel(ctx, '#c5ccd8', hx, hy - 9, 2, 12); pixel(ctx, '#e9d36b', hx - 1, hy + 2, 4, 1); break;
    default: pixel(ctx, '#d9a457', hx, hy - 1, 5, 4); pixel(ctx, '#f0c75e', hx + 1, hy - 2, 2, 1);
  }
}

/** Reuses the exact player Build Mode cabin sprite family for NPC homes. */
export function npcHouseCabinVariant(house: NpcHouse): number {
  const professionVariant: Record<string, number> = {
    farmer: 2,
    woodcutter: 0,
    hunter: 1,
    builder: 3,
    guard: 1,
    trader: 2,
  };
  const base = professionVariant[house.specialty ?? 'farmer'] ?? 0;
  // Keep the profession's visual identity while allowing neighboring homes to vary.
  const idNoise = [...house.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (base + (idNoise % 2)) % 4;
}

/** Village house as a building-engine site, so it shares views, ground blending and smoke. */
export function npcHouseSite(house: NpcHouse): BuildingSite {
  return { kind: 'cabin', x: house.x, y: house.y, rotation: facingOf(house.doorSide), variant: npcHouseCabinVariant(house) };
}

/** Profession sign above the eaves. */
export function drawNpcHouseSign(ctx: CanvasRenderingContext2D, house: NpcHouse): void {
  const x = Math.round(house.x), y = Math.round(house.y);
  const signColors: Record<string, string> = {
    farmer: '#83a94d', woodcutter: '#98613a', hunter: '#5d7950',
    builder: '#a7a39a', guard: '#6684ad', trader: '#c36a52',
  };
  ctx.fillStyle = signColors[house.specialty ?? 'farmer'] ?? '#83a94d';
  ctx.fillRect(x - 2, y - 20, 5, 3);
  if (house.level === 2) {
    ctx.fillStyle = '#f1d18a';
    ctx.fillRect(x - 1, y - 24, 3, 2);
  }
}

export function drawResourceNode(ctx: CanvasRenderingContext2D, node: NpcResourceNode): void {
  if (node.stock <= 0) return;
  const x = Math.round(node.x), y = Math.round(node.y);
  pixel(ctx, 'rgba(15, 20, 17, .25)', x - 8, y + 3, 17, 4);
  // Rows of a rounded mound: [dy, half width]
  const mound = (outline: string, base: string, lit: string, rows: readonly (readonly [number, number])[]) => {
    for (const [dy, half] of rows) pixel(ctx, outline, x - half - 1, y + dy, half * 2 + 2, 2);
    for (const [dy, half] of rows) pixel(ctx, base, x - half, y + dy, half * 2, 1);
    for (const [dy, half] of rows.slice(0, 3)) pixel(ctx, lit, x - half + 1, y + dy, half, 1);
  };
  if (node.kind === 'wood') {
    // Stacked cut logs with ringed ends
    for (const [dx, dy] of [[-7, 0], [1, 0], [-3, -5]] as const) {
      pixel(ctx, '#2f1e15', x + dx - 1, y + dy - 1, 8, 7);
      pixel(ctx, '#7d5233', x + dx, y + dy, 6, 5);
      pixel(ctx, '#d3a56c', x + dx + 1, y + dy + 1, 4, 3);
      pixel(ctx, '#8f6238', x + dx + 2, y + dy + 2, 2, 1);
    }
  } else if (node.kind === 'stone') {
    mound('#3f4249', '#848990', '#b6bbbd', [[-5, 2], [-4, 3], [-3, 4], [-2, 5], [-1, 6], [0, 6], [1, 7], [2, 7], [3, 7], [4, 5]]);
    pixel(ctx, '#5e636b', x + 1, y - 2, 1, 5);
  } else {
    mound('#23401f', '#47803b', '#6fae50', [[-7, 3], [-6, 4], [-5, 5], [-4, 6], [-3, 7], [-2, 7], [-1, 8], [0, 8], [1, 7], [2, 7], [3, 6], [4, 4]]);
    for (const [dx, dy] of [[-4, -3], [2, -5], [4, 0], [-2, 1]] as const) {
      pixel(ctx, '#c94f55', x + dx, y + dy, 2, 2);
      pixel(ctx, '#f29a8f', x + dx, y + dy, 1, 1);
    }
  }
}

export function drawSettlement(ctx: CanvasRenderingContext2D, settlement: NpcSettlement, time: number): void {
  if (!settlement.hasMarket) return;
  const x = Math.round(settlement.marketX), y = Math.round(settlement.marketY);
  pixel(ctx, '#6e4a30', x - 12, y - 4, 24, 10);
  pixel(ctx, '#b54f43', x - 14, y - 12, 28, 8);
  pixel(ctx, '#e4bd6a', x - 13, y - 13, 26, 2);
  pixel(ctx, '#f4d48a', x - 9, y - 1, 18, 4);
  pixel(ctx, '#d7b16c', x - 2, y + 1, 4, 5);
  if (Math.sin(time * 2 + settlement.centerX) > 0.6) pixel(ctx, '#fff0ad', x + 11, y - 17, 2, 2);
}

export function drawRaider(ctx: CanvasRenderingContext2D, r: Raider, time: number): void {
  const x = Math.round(r.x), y = Math.round(r.y), step = Math.sin(time * 10 + r.x) > 0 ? 1 : 0;
  ctx.save();
  if (r.facing < 0) { ctx.translate(x * 2, 0); ctx.scale(-1, 1); }
  pixel(ctx, 'rgba(15, 20, 17, .3)', x - 5, y + 7, 10, 3);
  pixel(ctx, '#2c2428', x - 4, y + 1, 3, 6 - step); pixel(ctx, '#2c2428', x + 1, y + 1, 3, 5 + step);
  pixel(ctx, '#8c2f35', x - 5, y - 5, 10, 7);
  pixel(ctx, '#c9a07a', x - 4, y - 12, 8, 8);
  pixel(ctx, '#2c2428', x - 5, y - 13, 10, 4);
  pixel(ctx, '#e8d9b0', x + 1, y - 9, 2, 1);
  pixel(ctx, '#c5ccd8', x + 6, y - 8, 2, 11); pixel(ctx, '#e9d36b', x + 5, y + 1, 4, 1);
  ctx.restore();
}

export function npcDepthItems(ctx: CanvasRenderingContext2D, citizens: NpcCitizen[], settlements: NpcSettlement[], time: number, resources: NpcResourceNode[] = [], actors?: ReadonlyMap<string, Player>, raiders: readonly Raider[] = []): NpcDepthItem[] {
  const items: NpcDepthItem[] = [];
  for (const r of raiders) items.push({ y: r.y + 7, draw: () => drawRaider(ctx, r, time) });
  for (const node of resources) if (node.stock > 0) items.push({ y: node.y + 5, draw: () => drawResourceNode(ctx, node) });
  for (const settlement of settlements) if (settlement.hasMarket) items.push({ y: settlement.marketY + 7, draw: () => drawSettlement(ctx, settlement, time) });
  for (const npc of citizens) if (npc.alive) items.push({ y: npc.y + 7, draw: () => { const actor = actors?.get(npc.id); if (actor) actor.draw(ctx); else drawNpc(ctx, npc, time); } });
  return items;
}
