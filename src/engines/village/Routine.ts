import type { NpcAction, NpcCitizen } from './NpcTypes';

export type DayPart = 'work' | 'evening' | 'night';

/** `progress` is the TimeCycle day fraction: 0 dawn, 0.6 sunset, 0.76 deep night. */
export const dayPart = (progress: number): DayPart =>
  progress >= 0.76 || progress < 0.04 ? 'night' : progress >= 0.6 ? 'evening' : 'work';

/** What a citizen wants to be doing right now. */
export function chooseActivity(npc: NpcCitizen, progress: number): NpcAction {
  const part = dayPart(progress);
  if (npc.hunger > 72 || (npc.action === 'eating' && npc.hunger > 25)) return 'eating';
  if (npc.energy < 12 || (npc.action === 'sleeping' && npc.energy < 45)) return 'sleeping';
  if (npc.job === 'guard' && npc.age >= 16) return 'working';
  if (part === 'night') return 'sleeping';
  if (part === 'evening' || npc.age < 10) return 'socializing';
  if (npc.job === 'builder') return 'building';
  if (npc.job === 'farmer' || npc.job === 'hunter') return 'gathering';
  return 'working';
}

export const ACTIVITY_TEXT: Record<NpcAction, string> = {
  idle: 'resting', working: 'working', gathering: 'gathering', building: 'building', eating: 'having a meal',
  sleeping: 'sleeping', socializing: 'chatting', fighting: 'fighting', fleeing: 'running away',
};
