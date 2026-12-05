export type WaterMode = 'none' | 'surface' | 'underwater';

export const MAX_OXYGEN = 100;
export const LOW_OXYGEN_THRESHOLD = 28;
export const SWIM_SPEED = 54;
export const FAST_SWIM_SPEED = 86;
export const DIVE_SPEED = 50;
export const FAST_DIVE_SPEED = 78;

export interface SwimWorld {
  isWater(tx: number, ty: number): boolean;
  isDeepWater?(tx: number, ty: number): boolean;
  waterDepthAt?(tx: number, ty: number): number;
  currentAt?(tx: number, ty: number): { x: number; y: number };
  isNearOxygenSource?(px: number, py: number): boolean;
  spawnSplash?(x: number, y: number, count?: number): void;
  spawnRipple?(x: number, y: number): void;
  spawnBubble?(x: number, y: number): void;
}
