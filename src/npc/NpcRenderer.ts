import { paintCabin } from '../engines/building/CabinPainter';
import type { Player } from '../player/Player';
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
  ctx.restore();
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

export function drawNpcHouse(ctx: CanvasRenderingContext2D, house: NpcHouse): void {
  const x = Math.round(house.x), y = Math.round(house.y);
  ctx.save();
  ctx.translate(x, y);
  const rotation = house.doorSide === 'north' ? Math.PI
    : house.doorSide === 'east' ? -Math.PI / 2
    : house.doorSide === 'west' ? Math.PI / 2 : 0;
  ctx.rotate(rotation);
  ctx.translate(-28, -46);
  paintCabin(ctx, npcHouseCabinVariant(house), 'summer');
  ctx.restore();

  // Profession sign: small, readable accents without introducing a second house art style.
  const signColors: Record<string, string> = {
    farmer: '#83a94d', woodcutter: '#98613a', hunter: '#5d7950',
    builder: '#a7a39a', guard: '#6684ad', trader: '#c36a52',
  };
  ctx.fillStyle = signColors[house.specialty ?? 'farmer'] ?? '#83a94d';
  ctx.fillRect(x - 2, y - 22, 5, 3);
  if (house.level === 2) {
    ctx.fillStyle = '#f1d18a';
    ctx.fillRect(x - 1, y - 26, 3, 2);
  }
}

export function drawResourceNode(ctx: CanvasRenderingContext2D, node: NpcResourceNode): void {
  if (node.stock <= 0) return;
  const x = Math.round(node.x), y = Math.round(node.y);
  if (node.kind === 'wood') {
    pixel(ctx, '#244d2a', x - 5, y - 8, 10, 9); pixel(ctx, '#376d35', x - 7, y - 5, 14, 7);
    pixel(ctx, '#765034', x - 2, y + 1, 4, 6);
  } else if (node.kind === 'stone') {
    pixel(ctx, '#777b80', x - 5, y - 3, 10, 7); pixel(ctx, '#a6a9a7', x - 2, y - 6, 5, 4);
  } else {
    pixel(ctx, '#477b3c', x - 5, y - 3, 10, 7); pixel(ctx, '#c94f55', x - 3, y - 5, 2, 2); pixel(ctx, '#e1b65c', x + 2, y - 4, 2, 2);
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

export function npcDepthItems(ctx: CanvasRenderingContext2D, citizens: NpcCitizen[], houses: NpcHouse[], settlements: NpcSettlement[], time: number, resources: NpcResourceNode[] = [], actors?: ReadonlyMap<string, Player>): NpcDepthItem[] {
  const items: NpcDepthItem[] = [];
  for (const node of resources) if (node.stock > 0) items.push({ y: node.y + 5, draw: () => drawResourceNode(ctx, node) });
  for (const house of houses) items.push({ y: house.y + 12, draw: () => drawNpcHouse(ctx, house) });
  for (const settlement of settlements) if (settlement.hasMarket) items.push({ y: settlement.marketY + 7, draw: () => drawSettlement(ctx, settlement, time) });
  for (const npc of citizens) if (npc.alive) items.push({ y: npc.y + 7, draw: () => { const actor = actors?.get(npc.id); if (actor) actor.draw(ctx); else drawNpc(ctx, npc, time); } });
  return items;
}
