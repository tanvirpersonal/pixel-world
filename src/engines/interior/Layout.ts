export type PropKind =
  | 'bed'
  | 'table'
  | 'chair'
  | 'hearth'
  | 'chest'
  | 'bookshelf'
  | 'rug'
  | 'window'
  | 'lamp'
  | 'plant'
  | 'barrel';

export interface InteriorProp {
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
  interactive?: 'chest' | 'hearth' | 'bed';
}

export interface RoomSpec {
  width: number;
  height: number;
  doorX: number;
  props: InteriorProp[];
}

export function buildCabinLayout(seed: number): RoomSpec {
  const s = Math.abs(Math.floor(seed)) || 1;
  const flip = (s & 1) === 1;
  const variant = s % 3;
  const width = 11;
  const height = 9;
  const doorX = 5;

  // Decorative non-solid floor rug placed first so it renders beneath furniture
  const rug: InteriorProp = {
    kind: 'rug',
    x: 4,
    y: 4,
    w: 3,
    h: 3,
    solid: false,
  };

  // Back wall windows flanking the hearth for natural daylight shafts
  const windows: InteriorProp[] = [
    { kind: 'window', x: 2, y: 0, w: 1, h: 1, solid: false },
    { kind: 'window', x: 8, y: 0, w: 1, h: 1, solid: false },
  ];

  // Bed placed in a back corner with headboard flush against the north wall
  const bedX = flip ? 1 : 8;
  const bed: InteriorProp = {
    kind: 'bed',
    x: bedX,
    y: 1,
    w: 2,
    h: 3,
    solid: true,
    interactive: 'bed',
  };

  // Warm lantern lamp near the bedside nightstand/corner
  const lamp: InteriorProp = {
    kind: 'lamp',
    x: flip ? 3 : 7,
    y: 1,
    w: 1,
    h: 1,
    solid: true,
  };

  // Hearth against center of back wall
  const hearth: InteriorProp = {
    kind: 'hearth',
    x: 5,
    y: 1,
    w: 1,
    h: 1,
    solid: true,
    interactive: 'hearth',
  };

  // Bookshelf along the opposite back corner
  const shelfX = flip ? 8 : 1;
  const bookshelf: InteriorProp = {
    kind: 'bookshelf',
    x: shelfX,
    y: 1,
    w: 2,
    h: 1,
    solid: true,
  };

  // Dining table and chairs on one side of the room
  const tableX = flip ? 7 : 2;
  const table: InteriorProp = {
    kind: 'table',
    x: tableX,
    y: 4,
    w: 2,
    h: 2,
    solid: true,
  };
  const chairA: InteriorProp = {
    kind: 'chair',
    x: flip ? 6 : 4,
    y: 4,
    w: 1,
    h: 1,
    solid: false,
  };
  const chairB: InteriorProp = {
    kind: 'chair',
    x: flip ? 9 : 1,
    y: 5,
    w: 1,
    h: 1,
    solid: false,
  };

  // Storage chest tucked into a front corner away from the doorway
  const chestX = flip ? 1 : 9;
  const chest: InteriorProp = {
    kind: 'chest',
    x: chestX,
    y: 7,
    w: 1,
    h: 1,
    solid: true,
    interactive: 'chest',
  };

  // Corner potted plant and storage barrel for lived-in rustic warmth
  const plant: InteriorProp = {
    kind: 'plant',
    x: flip ? 9 : 1,
    y: 7,
    w: 1,
    h: 1,
    solid: true,
  };

  const barrel: InteriorProp = {
    kind: 'barrel',
    x: flip ? 1 : 9,
    y: 5 + (variant === 0 ? 1 : 0),
    w: 1,
    h: 1,
    solid: true,
  };

  return {
    width,
    height,
    doorX,
    props: [
      rug,
      ...windows,
      bed,
      lamp,
      hearth,
      bookshelf,
      table,
      chairA,
      chairB,
      chest,
      plant,
      barrel,
    ],
  };
}
