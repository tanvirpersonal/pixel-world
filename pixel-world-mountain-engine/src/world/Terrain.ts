export enum Terrain {
  DeepWater,
  Water,
  Sand,
  Grass,
  Forest,
  Mountain,
  Foothills,
  Peak,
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
  [Terrain.Mountain]: { name: 'Mountain', color: '#6b6a7a', detail: '#b8b8c8', walkable: false },
  [Terrain.Foothills]: { name: 'Highland meadow', color: '#78b848', detail: '#92d050', walkable: true },
  [Terrain.Peak]: { name: 'Alpine peak', color: '#8f91a3', detail: '#f4eee8', walkable: false },
};
