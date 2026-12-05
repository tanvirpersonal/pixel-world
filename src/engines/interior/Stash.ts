export interface Goods {
  wood: number;
  minerals: Record<string, number>;
  seaResources: Record<string, number>;
  wildLoot: Record<string, number>;
}

export const emptyGoods = (): Goods => ({ wood: 0, minerals: {}, seaResources: {}, wildLoot: {} });

const GROUPS = ['minerals', 'seaResources', 'wildLoot'] as const;

export const countGoods = (g: Goods): number =>
  g.wood + GROUPS.reduce((sum, k) => sum + Object.values(g[k]).reduce((a, b) => a + b, 0), 0);

/** Moves everything from one holder into the other (mutates both); returns the item count moved. */
export function moveGoods(from: Goods, to: Goods): number {
  const moved = countGoods(from);
  to.wood += from.wood;
  from.wood = 0;
  for (const group of GROUPS) {
    for (const [name, amount] of Object.entries(from[group])) {
      to[group][name] = (to[group][name] ?? 0) + amount;
      from[group][name] = 0;
    }
  }
  return moved;
}
