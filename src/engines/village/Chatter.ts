import type { Offer, Wallet } from './Trade';
import { canAccept, offersFor } from './Trade';
import type { NpcCitizen, NpcJob, NpcSettlement } from './NpcTypes';

export interface Bubble { npcId: string; text: string; ttl: number; }
export interface Reply { id: string; label: string; }
export interface VillagerPopup { npcId: string; name: string; text: string; replies: Reply[]; }

const IDLE: Record<string, readonly string[]> = {
  working: ['Back to work!', 'Nearly done here.', 'Hup... hup!'],
  gathering: ['Look at these!', 'A fine basket today.', 'Mind the thorns.'],
  building: ['Hold that beam!', 'One more nail.', 'This wall is straight.'],
  eating: ['Mmm, warm bread.', 'So tasty!'],
  sleeping: ['Zzz...'],
  socializing: ['Did you hear the news?', 'What a lovely evening.', 'Ha ha ha!'],
  fighting: ['Stand back!'], fleeing: ['Help!'], idle: ['Hmm...'],
};
const HAIL = ['Hello, traveller!', 'Oh, it is you!', 'Good to see you!', 'Come, say hello!'];
const NEWS: Record<NpcJob, string> = {
  farmer: 'The fields grow best after a quiet night.', hunter: 'Wolves roam further out. Carry a blade.',
  woodcutter: 'The old forest has the best timber.', builder: 'New homes get a path to the street.',
  guard: 'All quiet on my rounds so far.', trader: 'A market opens once we have six houses.',
};

const at = <T>(list: readonly T[], roll: number): T => list[Math.floor(roll * list.length) % list.length];

/** Decides who speaks: short bubbles overhead, and now and then a popup that asks for an answer. */
export class Chatter {
  readonly bubbles: Bubble[] = [];
  private readonly quiet = new Map<string, number>();
  private chatterIn = 1.5;
  private popupIn = 4;

  constructor(private readonly random: () => number = Math.random) {}

  say(npcId: string, text: string, ttl = 3.2): void {
    const old = this.bubbles.findIndex((b) => b.npcId === npcId);
    if (old >= 0) this.bubbles.splice(old, 1);
    this.bubbles.push({ npcId, text, ttl });
    if (this.bubbles.length > 3) this.bubbles.shift();
  }

  /** `nearby` are outdoor villagers around the player. Returns a popup when one wants attention. */
  update(dt: number, nearby: readonly NpcCitizen[], px: number, py: number, wallet: Wallet, village: NpcSettlement): VillagerPopup | null {
    for (const b of this.bubbles) b.ttl -= dt;
    for (let i = this.bubbles.length - 1; i >= 0; i--) if (this.bubbles[i].ttl <= 0) this.bubbles.splice(i, 1);
    for (const [id, left] of this.quiet) this.quiet.set(id, left - dt);
    this.chatterIn -= dt;
    this.popupIn -= dt;
    const awake = nearby.filter((n) => n.action !== 'sleeping');
    const close = awake.find((n) => Math.hypot(n.x - px, n.y - py) < 40 && (this.quiet.get(n.id) ?? 0) <= 0);
    if (close) {
      this.quiet.set(close.id, 25);
      this.say(close.id, at(HAIL, this.random()));
    }
    if (this.chatterIn <= 0 && awake.length) {
      const n = at(awake, this.random());
      this.say(n.id, at(IDLE[n.action], this.random()));
      this.chatterIn = 2.5 + this.random() * 3;
    }
    if (this.popupIn > 0) return null;
    const asker = awake.find((n) => n.age >= 16 && n.action !== 'fighting' && n.action !== 'fleeing' && Math.hypot(n.x - px, n.y - py) < 70);
    if (!asker) return null;
    this.popupIn = 28 + this.random() * 20;
    return this.popupFor(asker, wallet, village);
  }

  popupFor(npc: NpcCitizen, wallet: Wallet, village: NpcSettlement): VillagerPopup {
    const offer: Offer | undefined = offersFor(npc).find((o) => !canAccept(o, wallet, village));
    const text = !offer ? at(['How are your travels?', 'Stay a while with us!'], this.random())
      : offer.id === 'gift' ? 'Could you spare some wood for the village?'
        : offer.id === 'meal' ? 'I just cooked. Would you like a meal?'
          : offer.id === 'buy-wood' ? 'I cut extra timber. Interested?' : 'I need wood. Will you sell some?';
    return {
      npcId: npc.id, name: npc.name, text,
      replies: [...(offer ? [{ id: offer.id, label: offer.label }] : []), { id: 'news', label: 'Any news?' }, { id: 'bye', label: 'Later' }],
    };
  }

  news(npc: NpcCitizen, village: NpcSettlement): string {
    return village.food < 15 ? 'Food is running short. Help if you can.' : NEWS[npc.job];
  }
}

/** Speech bubble in screen pixels, with its tail at (x, y). */
export function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.ceil(ctx.measureText(text).width) + 14;
  const left = Math.round(x - w / 2), top = Math.round(y - 28);
  ctx.fillStyle = '#2a1d1a';
  ctx.fillRect(left - 2, top, w + 4, 20);
  ctx.fillRect(left, top - 2, w, 24);
  ctx.fillRect(Math.round(x) - 4, top + 22, 8, 4);
  ctx.fillStyle = '#fff4d7';
  ctx.fillRect(left, top, w, 20);
  ctx.fillRect(Math.round(x) - 2, top + 20, 4, 4);
  ctx.fillStyle = '#2a1d1a';
  ctx.fillText(text, Math.round(x), top + 11);
}
