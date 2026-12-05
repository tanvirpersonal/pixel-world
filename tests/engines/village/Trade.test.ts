import { expect, it } from 'vitest';
import { offersFor, trade } from '../../../src/engines/village/Trade';
import type { NpcCitizen, NpcSettlement } from '../../../src/engines/village/NpcTypes';

const village = () => ({ food: 10, wood: 2, tradeCount: 0 }) as NpcSettlement;
const adult = (job: NpcCitizen['job']) => ({ job, age: 30 }) as NpcCitizen;

it('trades wood for coins and coins for meals', () => {
  const wallet = { wood: 8, coins: 1, hp: 50, maxHp: 100 };
  const v = village();
  expect(trade(offersFor(adult('builder'))[0], wallet, v).ok).toBe(true);
  expect(wallet).toMatchObject({ wood: 3, coins: 4 });
  expect(v.wood).toBe(7);
  expect(trade(offersFor(adult('farmer'))[0], wallet, v).ok).toBe(true);
  expect(wallet).toMatchObject({ coins: 1, hp: 80 });
  expect(v.food).toBe(8);
});

it('refuses deals nobody can afford and offers children nothing', () => {
  const wallet = { wood: 0, coins: 99, hp: 50, maxHp: 100 };
  const v = village();
  expect(trade(offersFor(adult('woodcutter'))[0], wallet, v).ok).toBe(false);
  expect(wallet.coins).toBe(99);
  expect(offersFor({ ...adult('farmer'), age: 4 })).toHaveLength(0);
});
