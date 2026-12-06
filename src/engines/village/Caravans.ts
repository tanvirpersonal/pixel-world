import type { TileMap } from '../../world/TileMap';
import type { NpcDepthItem, NpcSettlement } from './NpcTypes';
import type { Offer, Wallet } from './Trade';

export interface Caravan {
  readonly id: string;
  readonly traderName: string;
  fromIndex: number;
  toIndex: number;
  x: number;
  y: number;
  facing: 1 | -1;
  pauseTimer: number;
  stockFood: number;
  stockWood: number;
  stockStone: number;
}

const CARAVAN_SPEED = 24;
const CARAVAN_NAMES = ['Dorian', 'Selene', 'Kael', 'Mirella'];

const CARAVAN_OFFERS: readonly Offer[] = [
  { id: 'caravan-sell-wood', label: 'Sell 4 wood for 4 coins', wood: 4, gain: { coins: 4 }, stock: { wood: 4 } },
  { id: 'caravan-buy-wood', label: 'Buy 5 wood for 4 coins', coins: 4, gain: { wood: 5 }, stock: { wood: -5 } },
  { id: 'caravan-meal', label: 'Traveler feast for 3 coins (+40 HP)', coins: 3, gain: { hp: 40 }, stock: { food: -2 } },
];

export class CaravanManager {
  private readonly caravans: Caravan[] = [];
  private readonly alerts: string[] = [];

  constructor(settlements: readonly NpcSettlement[]) {
    if (settlements.length < 2) return;
    const home = settlements[0];
    this.caravans.push({
      id: 'caravan-1',
      traderName: CARAVAN_NAMES[0],
      fromIndex: 0,
      toIndex: 1,
      x: home.centerX + 20,
      y: home.centerY + 12,
      facing: 1,
      pauseTimer: 2,
      stockFood: 10,
      stockWood: 10,
      stockStone: 6,
    });
  }

  getAll(): readonly Caravan[] {
    return this.caravans;
  }

  takeAlerts(): string[] {
    return this.alerts.splice(0);
  }

  nearest(x: number, y: number, reach = 26): Caravan | null {
    let best: Caravan | null = null;
    let bestD = reach;
    for (const c of this.caravans) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  conversation(caravan: Caravan, settlements: readonly NpcSettlement[]) {
    const dest = settlements[caravan.toIndex]?.name ?? 'far villages';
    return {
      title: `${caravan.traderName}'s Caravan`,
      subtitle: `Traveling merchant · bound for ${dest}`,
      line: `Carrying ${caravan.stockFood} food, ${caravan.stockWood} wood, ${caravan.stockStone} stone across settlements.`,
      offers: CARAVAN_OFFERS,
    };
  }

  tradeWith(caravanId: string, offerId: string, wallet: Wallet, settlements: readonly NpcSettlement[]): { ok: boolean; message: string } {
    const caravan = this.caravans.find((c) => c.id === caravanId);
    const offer = CARAVAN_OFFERS.find((o) => o.id === offerId);
    if (!caravan || !offer) return { ok: false, message: 'Caravan moved on' };
    if ((offer.wood ?? 0) > wallet.wood) return { ok: false, message: 'You do not have enough wood' };
    if ((offer.coins ?? 0) > wallet.coins) return { ok: false, message: 'You do not have enough coins' };
    if (offer.gain.hp && wallet.hp >= wallet.maxHp) return { ok: false, message: 'Your health is already full' };
    if ((offer.stock.wood ?? 0) < 0 && caravan.stockWood + (offer.stock.wood ?? 0) < 0) return { ok: false, message: 'Caravan is out of wood' };
    if ((offer.stock.food ?? 0) < 0 && caravan.stockFood + (offer.stock.food ?? 0) < 0) return { ok: false, message: 'Caravan is out of rations' };

    wallet.wood += (offer.gain.wood ?? 0) - (offer.wood ?? 0);
    wallet.coins += (offer.gain.coins ?? 0) - (offer.coins ?? 0);
    wallet.hp = Math.min(wallet.maxHp, wallet.hp + (offer.gain.hp ?? 0));
    caravan.stockWood += offer.stock.wood ?? 0;
    caravan.stockFood += offer.stock.food ?? 0;
    const nearestSettlement = settlements[caravan.fromIndex];
    if (nearestSettlement) nearestSettlement.tradeCount = (nearestSettlement.tradeCount ?? 0) + 1;
    return { ok: true, message: 'Fair trade! Safe travels.' };
  }

  update(dt: number, map: TileMap, tileSize: number, settlements: readonly NpcSettlement[]): void {
    if (settlements.length < 2) return;
    const step = Math.min(0.05, Math.max(0, dt));
    for (const c of this.caravans) {
      if (c.pauseTimer > 0) {
        c.pauseTimer = Math.max(0, c.pauseTimer - step);
        continue;
      }
      const dest = settlements[c.toIndex];
      if (!dest) continue;
      const dx = dest.centerX - c.x;
      const dy = dest.centerY - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 12) {
        this.settleExchange(c, dest);
        const prev = c.toIndex;
        c.toIndex = c.fromIndex;
        c.fromIndex = prev;
        c.pauseTimer = 6;
        continue;
      }
      const dirX = dx / dist;
      const dirY = dy / dist;
      c.facing = dirX >= 0 ? 1 : -1;
      const tx = Math.floor((c.x + dirX * CARAVAN_SPEED * step) / tileSize);
      const ty = Math.floor((c.y + dirY * CARAVAN_SPEED * step) / tileSize);
      const speedScale = map.isWalkable(tx, ty) ? 1 : 0.65;
      c.x += dirX * CARAVAN_SPEED * speedScale * step;
      c.y += dirY * CARAVAN_SPEED * speedScale * step;
    }
  }

  private settleExchange(c: Caravan, dest: NpcSettlement): void {
    dest.coins = (dest.coins ?? 0) + 3;
    dest.tradeCount = (dest.tradeCount ?? 0) + 1;
    if (dest.food < 30 && c.stockFood > 2) {
      dest.food += 4;
      c.stockFood -= 2;
    } else if (dest.food > 55) {
      dest.food -= 3;
      c.stockFood += 3;
    }
    if (dest.wood < 25 && c.stockWood > 2) {
      dest.wood += 4;
      c.stockWood -= 2;
    } else if (dest.wood > 55) {
      dest.wood -= 3;
      c.stockWood += 3;
    }
    this.alerts.push(`${c.traderName}'s caravan traded at ${dest.name} (+3 coins)`);
  }

  getDepthItems(ctx: CanvasRenderingContext2D, view: { x: number; y: number; width: number; height: number }, time: number): NpcDepthItem[] {
    const pad = 40;
    const out: NpcDepthItem[] = [];
    for (const c of this.caravans) {
      if (c.x < view.x - pad || c.x > view.x + view.width + pad || c.y < view.y - pad || c.y > view.y + view.height + pad) {
        continue;
      }
      out.push({
        y: c.y,
        draw: () => drawCaravan(ctx, c, time),
      });
    }
    return out;
  }
}

function drawCaravan(ctx: CanvasRenderingContext2D, c: Caravan, time: number): void {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  const bob = c.pauseTimer > 0 ? 0 : Math.round(Math.sin(time * 9)) % 2;
  const dir = c.facing;

  // Shadow
  ctx.fillStyle = 'rgba(10, 14, 26, 0.28)';
  ctx.fillRect(x - 10, y + 1, 20, 3);

  // Wooden trade cart
  const cartX = x - dir * 7;
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(cartX - 6, y - 9 + bob, 12, 7);
  ctx.fillStyle = '#8b5d34';
  ctx.fillRect(cartX - 5, y - 8 + bob, 10, 5);
  // Cloth canopy & crates
  ctx.fillStyle = '#d6b877';
  ctx.fillRect(cartX - 5, y - 13 + bob, 10, 5);
  ctx.fillStyle = '#f2e4bd';
  ctx.fillRect(cartX - 4, y - 13 + bob, 8, 2);
  // Wheels
  ctx.fillStyle = '#2e1d12';
  ctx.fillRect(cartX - 4, y - 2, 3, 3);
  ctx.fillRect(cartX + 2, y - 2, 3, 3);

  // Pack mule / donkey ahead of cart
  const muleX = x + dir * 5;
  ctx.fillStyle = '#7c6552';
  ctx.fillRect(muleX - 3, y - 7 + bob, 7, 4);
  ctx.fillStyle = '#594637';
  ctx.fillRect(muleX - 3, y - 3, 2, 3);
  ctx.fillRect(muleX + 2, y - 3, 2, 3);
  // Head & ears
  ctx.fillStyle = '#7c6552';
  ctx.fillRect(muleX + dir * 3, y - 10 + bob, 3, 4);
  ctx.fillStyle = '#3b2c20';
  ctx.fillRect(muleX + dir * 3, y - 12 + bob, 1, 2);
  ctx.fillRect(muleX + dir * 5, y - 12 + bob, 1, 2);
}
