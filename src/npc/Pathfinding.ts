export interface Tile { x: number; y: number; }

/**
 * Bounded 4-way A* on tiles. `cost` returns the price of stepping onto a tile,
 * or Infinity if blocked; the goal is always allowed. Returns tiles after the
 * start, or null when no route is found within `maxNodes`.
 */
export function findPath(start: Tile, goal: Tile, cost: (x: number, y: number) => number, maxNodes = 1500): Tile[] | null {
  if (start.x === goal.x && start.y === goal.y) return [];
  const key = (x: number, y: number) => `${x},${y}`;
  // Cheapest step is 0.6 (roads), so scale the heuristic to keep it admissible.
  const h = (x: number, y: number) => (Math.abs(x - goal.x) + Math.abs(y - goal.y)) * 0.6;
  const open = [{ x: start.x, y: start.y, f: h(start.x, start.y) }];
  const g = new Map([[key(start.x, start.y), 0]]);
  const from = new Map<string, Tile>();
  const done = new Set<string>();
  while (open.length && done.size < maxNodes) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    const node = open.splice(best, 1)[0];
    const id = key(node.x, node.y);
    if (done.has(id)) continue;
    done.add(id);
    if (node.x === goal.x && node.y === goal.y) {
      const path: Tile[] = [];
      for (let t: Tile = goal; t.x !== start.x || t.y !== start.y; t = from.get(key(t.x, t.y))!) path.push(t);
      return path.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = node.x + dx, y = node.y + dy, next = key(x, y);
      const step = x === goal.x && y === goal.y ? 1 : cost(x, y);
      if (!Number.isFinite(step) || done.has(next)) continue;
      const total = g.get(id)! + step;
      if (total >= (g.get(next) ?? Infinity)) continue;
      g.set(next, total);
      from.set(next, { x: node.x, y: node.y });
      open.push({ x, y, f: total + h(x, y) });
    }
  }
  return null;
}

/** Tiles covered by a house whose ground line is centred on (x, y). */
export function houseFootprint(x: number, y: number, tileSize: number): Tile[] {
  const tx = Math.floor(x / tileSize), ty = Math.floor((y - 1) / tileSize);
  const out: Tile[] = [];
  for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) out.push({ x: tx + dx, y: ty + dy });
  return out;
}
