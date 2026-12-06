import { OUTPOST_TERRITORY_RADIUS, VILLAGE_TERRITORY_RADIUS } from '../engines/village/VillageNetwork';

/** Owner id of the player. Villages own themselves (their settlement id) until conquered. */
export const PLAYER_OWNER = 'player';

export interface TerritoryClaim {
  readonly id: string;
  owner: string;
  name: string;
  kind: 'village' | 'outpost';
  x: number;
  y: number;
  radius: number;
}

export interface SettlementLike {
  readonly id: string;
  readonly name: string;
  readonly centerX: number;
  readonly centerY: number;
  readonly houseIds: readonly string[];
}

export interface StructureLike {
  readonly kind: string;
  readonly x: number;
  readonly y: number;
}

export type ClaimResult = { ok: true; claim: TerritoryClaim } | { ok: false; reason: 'occupied' | 'exists' };

/** Distance from the claim centre as a fraction of its radius (1 = on the border). */
function reach(c: TerritoryClaim, x: number, y: number): number {
  return Math.hypot(c.x - x, c.y - y) / c.radius;
}

/**
 * Who owns which land. Claims are circles that carry an owner, so land can be claimed
 * from neutral ground and captured from another owner. State is small and serialisable.
 */
export class TerritoryManager {
  private claims = new Map<string, TerritoryClaim>();

  constructor(saved?: readonly TerritoryClaim[]) {
    for (const c of saved ?? []) this.claims.set(c.id, { ...c });
  }

  getClaims(): readonly TerritoryClaim[] { return [...this.claims.values()]; }
  getClaim(id: string): TerritoryClaim | undefined { return this.claims.get(id); }

  /** Add claims for new villages and refresh radii as they grow. Existing owners are kept. */
  syncVillages(settlements: readonly SettlementLike[]): void {
    for (const s of settlements) {
      const id = `village:${s.id}`;
      const radius = VILLAGE_TERRITORY_RADIUS + Math.min(80, s.houseIds.length * 10);
      const existing = this.claims.get(id);
      if (existing) { existing.radius = radius; existing.name = s.name; continue; }
      this.claims.set(id, { id, owner: s.id, name: s.name, kind: 'village', x: s.centerX, y: s.centerY, radius });
    }
  }

  /** The player's cabins become outposts; outposts whose cabin is gone are dropped. */
  syncOutposts(structures: readonly StructureLike[]): void {
    const wanted = new Set<string>();
    for (const st of structures) {
      if (st.kind !== 'cabin') continue;
      const id = outpostId(st.x, st.y);
      wanted.add(id);
      if (this.claims.has(id)) continue;
      if (this.ownerAt(st.x, st.y) !== null && this.ownerAt(st.x, st.y) !== PLAYER_OWNER) continue;
      this.claims.set(id, { id, owner: PLAYER_OWNER, name: 'Your Outpost', kind: 'outpost', x: st.x, y: st.y, radius: OUTPOST_TERRITORY_RADIUS });
    }
    for (const c of [...this.claims.values()]) if (c.kind === 'outpost' && !wanted.has(c.id)) this.claims.delete(c.id);
  }

  /** The claim covering a point (the one it sits deepest inside), or null for neutral land. */
  claimAt(x: number, y: number): TerritoryClaim | null {
    let best: TerritoryClaim | null = null;
    let bestReach = Infinity;
    for (const c of this.claims.values()) {
      const r = reach(c, x, y);
      if (r <= 1 && r < bestReach) { best = c; bestReach = r; }
    }
    return best;
  }

  /** Owner id at a point, or null for neutral land. */
  ownerAt(x: number, y: number): string | null { return this.claimAt(x, y)?.owner ?? null; }

  /** Claim neutral land with a new outpost. Fails if the point is already inside someone's territory. */
  claimOutpost(x: number, y: number, owner = PLAYER_OWNER, radius = OUTPOST_TERRITORY_RADIUS): ClaimResult {
    const id = outpostId(x, y);
    if (this.claims.has(id)) return { ok: false, reason: 'exists' };
    if (this.claimAt(x, y)) return { ok: false, reason: 'occupied' };
    const claim: TerritoryClaim = { id, owner, name: owner === PLAYER_OWNER ? 'Your Outpost' : 'Outpost', kind: 'outpost', x, y, radius };
    this.claims.set(id, claim);
    return { ok: true, claim };
  }

  /** Conquest: hand a claim to a new owner. Returns false if the claim does not exist or already belongs to them. */
  transfer(claimId: string, newOwner: string): boolean {
    const c = this.claims.get(claimId);
    if (!c || c.owner === newOwner) return false;
    c.owner = newOwner;
    return true;
  }

  claimsOf(owner: string): TerritoryClaim[] {
    return this.getClaims().filter((c) => c.owner === owner);
  }

  /** True when a neighbouring point (one step away) has a different owner; used for drawing borders. */
  isBorder(x: number, y: number, step: number): boolean {
    const here = this.ownerAt(x, y);
    if (here === null) return false;
    return (
      this.ownerAt(x + step, y) !== here || this.ownerAt(x - step, y) !== here ||
      this.ownerAt(x, y + step) !== here || this.ownerAt(x, y - step) !== here
    );
  }

  serialize(): TerritoryClaim[] { return this.getClaims().map((c) => ({ ...c })); }
}

function outpostId(x: number, y: number): string {
  return `outpost:${Math.round(x)}:${Math.round(y)}`;
}
