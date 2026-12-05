import { ACTIVITY_TEXT } from './Routine';
import type { NpcCitizen, NpcJob, NpcSettlement } from './NpcTypes';

export interface Wallet { wood: number; coins: number; hp: number; maxHp: number; }

export interface Offer {
  readonly id: string;
  readonly label: string;
  readonly wood?: number;
  readonly coins?: number;
  readonly gain: { wood?: number; coins?: number; hp?: number };
  /** Village stock changed by the deal; negative amounts must be in stock. */
  readonly stock: { food?: number; wood?: number };
}

const GIFT: Offer = { id: 'gift', label: 'Donate 3 wood to the village', wood: 3, gain: { coins: 1 }, stock: { wood: 3 } };
const SELL: Offer = { id: 'sell-wood', label: 'Sell 5 wood for 3 coins', wood: 5, gain: { coins: 3 }, stock: { wood: 5 } };
const BUY: Offer = { id: 'buy-wood', label: 'Buy 5 wood for 5 coins', coins: 5, gain: { wood: 5 }, stock: { wood: -5 } };
const meal = (coins: number, hp: number): Offer => ({ id: 'meal', label: `Buy a meal for ${coins} coins (+${hp} HP)`, coins, gain: { hp }, stock: { food: -2 } });

const BY_JOB: Record<NpcJob, readonly Offer[]> = {
  farmer: [meal(3, 30), GIFT],
  hunter: [meal(4, 45), GIFT],
  woodcutter: [BUY, GIFT],
  builder: [SELL, GIFT],
  trader: [SELL, BUY, meal(4, 35)],
  guard: [GIFT],
};

export const offersFor = (npc: NpcCitizen): readonly Offer[] => (npc.age < 16 ? [] : BY_JOB[npc.job]);

export function canAccept(offer: Offer, wallet: Wallet, village: NpcSettlement): string | null {
  if ((offer.wood ?? 0) > wallet.wood) return 'You do not have enough wood';
  if ((offer.coins ?? 0) > wallet.coins) return 'You do not have enough coins';
  if (offer.gain.hp && wallet.hp >= wallet.maxHp) return 'Your health is already full';
  if (village.food + (offer.stock.food ?? 0) < 0) return 'The village is short of food';
  if (village.wood + (offer.stock.wood ?? 0) < 0) return 'The village is short of wood';
  return null;
}

/** Mutates wallet and village stores. */
export function trade(offer: Offer, wallet: Wallet, village: NpcSettlement): { ok: boolean; message: string } {
  const problem = canAccept(offer, wallet, village);
  if (problem) return { ok: false, message: problem };
  wallet.wood += (offer.gain.wood ?? 0) - (offer.wood ?? 0);
  wallet.coins += (offer.gain.coins ?? 0) - (offer.coins ?? 0);
  wallet.hp = Math.min(wallet.maxHp, wallet.hp + (offer.gain.hp ?? 0));
  village.food += offer.stock.food ?? 0;
  village.wood += offer.stock.wood ?? 0;
  village.tradeCount = (village.tradeCount ?? 0) + 1;
  return { ok: true, message: 'Deal done. Thank you!' };
}

export function greeting(npc: NpcCitizen, village: NpcSettlement): string {
  if (npc.action === 'sleeping') return 'Zzz... mmh? It is late, traveller.';
  if (npc.action === 'fighting' || npc.action === 'fleeing') return 'Not now, there is danger nearby!';
  if (npc.age < 10) return 'Will you tell me about the mountains?';
  if (npc.hunger > 70) return 'I am so hungry. I should eat something.';
  if (village.food < 15) return `Food is running low in ${village.name}.`;
  const lines: Record<NpcJob, string> = {
    farmer: 'The harvest keeps all of us fed.', hunter: 'I saw fresh tracks beyond the trees.',
    woodcutter: 'Good timber this season.', builder: 'Bring me wood and this village will grow.',
    guard: 'Rest easy. I am keeping watch.', trader: 'Looking to buy or sell?',
  };
  return lines[npc.job];
}

export const describe = (npc: NpcCitizen): string =>
  `${npc.age < 16 ? 'child' : npc.job} · age ${npc.age} · ${ACTIVITY_TEXT[npc.action]}`;
