export enum Terrain {
  DeepWater,
  Water,
  Sand,
  Grass,
  Forest,
  Mountain,
}

export interface TerrainInfo {
  name: string;
  color: string;
  detail: string;
  walkable: boolean;
}

export const TERRAIN: Record<Terrain, TerrainInfo> = {
  [Terrain.DeepWater]: { name: 'Deep water', color: '#1d4e89', detail: '#2a62a3', walkable: false },
  [Terrain.Water]: { name: 'Water', color: '#2f7fc1', detail: '#6bb2e0', walkable: false },
  [Terrain.Sand]: { name: 'Sand', color: '#dcc785', detail: '#c4ac68', walkable: true },
  [Terrain.Grass]: { name: 'Grass', color: '#5ba343', detail: '#74bc54', walkable: true },
  [Terrain.Forest]: { name: 'Forest', color: '#3d7a35', detail: '#1f4d25', walkable: true },
  [Terrain.Mountain]: { name: 'Mountain', color: '#7c7a80', detail: '#c9c8d0', walkable: false },
};
