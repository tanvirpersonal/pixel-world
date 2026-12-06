import { expect, it } from 'vitest';
import { Chatter } from '../../../src/engines/village/Chatter';
import type { NpcCitizen, NpcSettlement } from '../../../src/engines/village/NpcTypes';

const npc = (id: string, x: number) => ({ id, name: id, job: 'farmer', age: 30, action: 'gathering', x, y: 0 }) as NpcCitizen;
const village = { food: 40, wood: 10 } as NpcSettlement;
const wallet = { wood: 9, coins: 9, hp: 40, maxHp: 100 };

it('greets nearby players, limits bubbles and spaces out popups', () => {
  const chatter = new Chatter(() => 0);
  const people = [npc('a', 10), npc('b', 15), npc('c', 20), npc('d', 25)];
  expect(chatter.update(0.1, people, 0, 0, wallet, village)).toBeNull();
  for (let i = 0; i < 5; i++) chatter.update(0.1, people, 0, 0, wallet, village);
  expect(chatter.bubbles.length).toBeLessThanOrEqual(3);
  const popup = chatter.update(5, people, 0, 0, wallet, village)!;
  expect(popup.replies.map((r) => r.id)).toEqual(['meal', 'news', 'bye']);
  expect(chatter.update(1, people, 0, 0, wallet, village)).toBeNull();
});

it('stays silent when everyone sleeps', () => {
  const chatter = new Chatter(() => 0);
  const sleeper = { ...npc('z', 5), action: 'sleeping' } as NpcCitizen;
  expect(chatter.update(10, [sleeper], 0, 0, wallet, village)).toBeNull();
  expect(chatter.bubbles).toHaveLength(0);
});
