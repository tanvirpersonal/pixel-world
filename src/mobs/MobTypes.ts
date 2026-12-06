export type MobDisposition = 'friendly' | 'neutral' | 'hostile';

export type MobHabitat = 'land' | 'air' | 'water';

export type MobSpecies =
  | 'red_fox'
  | 'meadow_rabbit'
  | 'otter'
  | 'deer'
  | 'wild_boar'
  | 'mountain_goat'
  | 'marmot'
  | 'wolf'
  | 'bear'
  | 'lynx'
  | 'bird'
  | 'butterfly'
  | 'fish'
  | 'shark'
  | 'sheep'
  | 'tiger'
  | 'elephant'
  | 'giraffe'
  | 'rhinoceros'
  | 'snake';

export type MobAIState =
  | 'idle'
  | 'patrol'
  | 'graze'
  | 'curious'
  | 'follow'
  | 'warn'
  | 'hunt'
  | 'chase'
  | 'attack'
  | 'flee';

export type MobEmote = 'none' | 'heart' | 'alert' | 'angry';

export interface MobVariantPalette {
  readonly body: string;
  readonly shade: string;
  readonly highlight: string;
  readonly pattern: string;
  readonly accent: string;
  readonly eye: string;
}

export interface MobVariantSpec {
  readonly id: string;
  readonly label: string;
  readonly palette: MobVariantPalette;
  readonly scale?: number;
  readonly speedMult?: number;
  readonly hpMult?: number;
  readonly dispositionOverride?: MobDisposition;
  readonly dropOverride?: string;
}

export interface MobSpeciesSpec {
  readonly species: MobSpecies;
  readonly label: string;
  readonly habitat: MobHabitat;
  readonly baseDisposition: MobDisposition;
  readonly maxHp: number;
  readonly walkSpeed: number;
  readonly runSpeed: number;
  readonly attackDamage: number;
  readonly aggroRange: number;
  readonly fleeRange: number;
  readonly canSwim: boolean;
  readonly isPrey: boolean;
  readonly isPredator: boolean;
  readonly isMegafauna?: boolean;
  readonly dropLabel: string;
}

export interface MobEntity {
  readonly id: string;
  readonly species: MobSpecies;
  readonly variantId: string;
  readonly variantName: string;
  readonly baseDisposition: MobDisposition;
  disposition: MobDisposition;
  aiState: MobAIState;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  maxRadiusPx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  stateTimer: number;
  walkPhase: number;
  aggroTimer: number;
  warnTimer: number;
  attackCooldown: number;
  hitFlash: number;
  befriendedTimer: number;
  trust: number;
  tamed?: boolean;
  produceTimer?: number;
  targetMobId: string | null;
  emote: MobEmote;
  emoteTimer: number;
  seed: number;
  dead: boolean;
}

export interface MobDepthItem {
  y: number;
  draw: () => void;
}

export interface MobPlayerSnapshot {
  x: number;
  y: number;
  running: boolean;
  inWater: boolean;
  underwater: boolean;
}

export interface MobWorldQuery {
  isPassable(species: MobSpecies, tx: number, ty: number): boolean;
  isWater(tx: number, ty: number): boolean;
  isDeepWater?(tx: number, ty: number): boolean;
}

export interface MobInteractionHint {
  mob: MobEntity;
  verb: 'Pet' | 'Soothe' | 'Strike' | 'Loot';
  actionLabel: string;
}

export interface MobInteractOutcome {
  mob: MobEntity;
  kind: 'pet' | 'soothe' | 'strike';
  defeated: boolean;
  rewardLabel: string | null;
  rewardAmount: number;
  tamedNow?: boolean;
}
