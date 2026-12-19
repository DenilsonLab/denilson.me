import {
  TILE_EMPTY,
  TILE_PLATFORM,
  TILE_SOLID,
  type TileGrid,
  type WaterRegion,
  type WindRegion,
} from '../physics/world.ts';

/**
 * Static zone (room) definitions. Each zone is one 40×23-tile screen. The zone
 * manager builds a physics world only for the active zone.
 */
export const TILE = 8;
export const COLS = 40;
export const ROWS = 23;
export const VIEW_W = COLS * TILE;
export const VIEW_H = ROWS * TILE;

export type ZoneId = 'huerta' | 'arroyo' | 'taller' | 'plaza' | 'colina';
export const ZONE_ORDER: ZoneId[] = ['huerta', 'arroyo', 'taller', 'plaza', 'colina'];

export type StationKind = 'dispenser' | 'mixer' | 'bench' | 'posts' | 'frame' | 'pad' | 'decor';

export interface Station {
  id: string;
  kind: StationKind;
  x: number;
  /** Ground y under the station. */
  y: number;
  w: number;
  h: number;
  /** For dispensers: item handed out and seconds between refills. */
  gives?: string;
  cooldown?: number;
}

export interface Spawn {
  item: string;
  x: number;
  y: number;
}

/** Tiles that appear when a world flag is set (ladders, ropes, stairs). */
export interface Feature {
  flag: string;
  cells: [number, number][];
  tile: number;
}

export interface ZoneDef {
  id: ZoneId;
  /** Bottom-left of where the player appears when entering from each side. */
  entryLeft: [number, number];
  entryRight: [number, number];
  build: (grid: TileGrid) => void;
  water: WaterRegion[];
  wind: WindRegion[];
  stations: Station[];
  spawns: Spawn[];
  features: Feature[];
  /** Palette key for the renderer. */
  theme: { sky: string; ground: string; grass: string; deep: string };
}

export function emptyGrid(): TileGrid {
  return { cols: COLS, rows: ROWS, size: TILE, cells: new Uint8Array(COLS * ROWS) };
}

export function fill(grid: TileGrid, x0: number, y0: number, x1: number, y1: number, tile: number) {
  for (let y = Math.max(0, y0); y <= Math.min(grid.rows - 1, y1); y++)
    for (let x = Math.max(0, x0); x <= Math.min(grid.cols - 1, x1); x++)
      grid.cells[y * grid.cols + x] = tile;
}

const GROUND = 19;
const groundY = GROUND * TILE;
const column = (cx: number, from: number, to: number, step = 1): [number, number][] => {
  const cells: [number, number][] = [];
  for (let cy = from; cy <= to; cy += step) cells.push([cx, cy]);
  return cells;
};

export const ZONES: Record<ZoneId, ZoneDef> = {
  huerta: {
    id: 'huerta',
    entryLeft: [16, groundY],
    entryRight: [VIEW_W - 16, groundY],
    build(grid) {
      fill(grid, 0, GROUND, COLS - 1, ROWS - 1, TILE_SOLID);
      // High branch of the old ceibo: one-way platform.
      fill(grid, 3, 8, 12, 8, TILE_PLATFORM);
      fill(grid, 0, 0, 0, GROUND - 1, TILE_SOLID);
    },
    water: [],
    wind: [],
    stations: [
      {
        id: 'naranjo',
        kind: 'dispenser',
        x: 150,
        y: groundY,
        w: 20,
        h: 40,
        gives: 'naranja',
        cooldown: 20,
      },
      {
        id: 'flores',
        kind: 'dispenser',
        x: 196,
        y: groundY,
        w: 18,
        h: 10,
        gives: 'flor',
        cooldown: 15,
      },
      {
        id: 'pino',
        kind: 'dispenser',
        x: 244,
        y: groundY,
        w: 18,
        h: 48,
        gives: 'resina',
        cooldown: 25,
      },
      { id: 'marco', kind: 'frame', x: 128, y: groundY, w: 16, h: 6 },
    ],
    spawns: [
      { item: 'flor_luz', x: 40, y: 56 },
      { item: 'flor_luz', x: 64, y: 56 },
      { item: 'ramita', x: 100, y: groundY - 4 },
      { item: 'ramita', x: 300, y: groundY - 4 },
    ],
    features: [{ flag: 'ladder', cells: column(13, 9, 18, 2), tile: TILE_PLATFORM }],
    theme: { sky: '#bfe7ff', ground: '#8a5a32', grass: '#5fbf4a', deep: '#5c3a1e' },
  },
  arroyo: {
    id: 'arroyo',
    entryLeft: [16, 17 * TILE],
    entryRight: [VIEW_W - 16, 17 * TILE],
    build(grid) {
      fill(grid, 0, 17, 12, ROWS - 1, TILE_SOLID);
      fill(grid, 27, 17, COLS - 1, ROWS - 1, TILE_SOLID);
      fill(grid, 13, 21, 26, ROWS - 1, TILE_SOLID);
    },
    // Strong current pushes swimmers back towards the workshop bank.
    water: [{ x: 104, y: 146, w: 112, h: 22, current: 210 }],
    wind: [],
    stations: [
      { id: 'postes', kind: 'posts', x: 160, y: 17 * TILE, w: 128, h: 12 },
      {
        id: 'arcilla',
        kind: 'dispenser',
        x: 44,
        y: 17 * TILE,
        w: 18,
        h: 8,
        gives: 'arcilla',
        cooldown: 20,
      },
      {
        id: 'fuente_arroyo',
        kind: 'dispenser',
        x: 252,
        y: 17 * TILE,
        w: 10,
        h: 8,
        gives: 'agua',
        cooldown: 4,
      },
    ],
    spawns: [
      { item: 'corcho', x: 70, y: 17 * TILE - 4 },
      { item: 'ramita', x: 300, y: 17 * TILE - 4 },
    ],
    features: [],
    theme: { sky: '#b6e3f4', ground: '#7d5530', grass: '#4fb06b', deep: '#4b3220' },
  },
  taller: {
    id: 'taller',
    entryLeft: [16, groundY],
    entryRight: [VIEW_W - 16, groundY],
    build(grid) {
      fill(grid, 0, GROUND, COLS - 1, ROWS - 1, TILE_SOLID);
      fill(grid, 28, 14, 34, 14, TILE_PLATFORM);
    },
    water: [],
    wind: [],
    stations: [
      {
        id: 'barril',
        kind: 'dispenser',
        x: 36,
        y: groundY,
        w: 14,
        h: 16,
        gives: 'agua',
        cooldown: 3,
      },
      {
        id: 'fogon',
        kind: 'dispenser',
        x: 76,
        y: groundY,
        w: 18,
        h: 14,
        gives: 'brasa',
        cooldown: 3,
      },
      { id: 'mesa', kind: 'mixer', x: 134, y: groundY, w: 28, h: 14 },
      { id: 'banco', kind: 'bench', x: 196, y: groundY, w: 32, h: 14 },
      {
        id: 'carrete',
        kind: 'dispenser',
        x: 292,
        y: groundY,
        w: 10,
        h: 10,
        gives: 'hilo',
        cooldown: 12,
      },
    ],
    spawns: [
      { item: 'frasco', x: 240, y: 108 },
      { item: 'frasco', x: 252, y: 108 },
      { item: 'sal', x: 266, y: 108 },
      { item: 'hilo', x: 300, y: groundY - 4 },
    ],
    features: [],
    theme: { sky: '#f4e3c4', ground: '#a8744a', grass: '#c99a5a', deep: '#6b4527' },
  },
  plaza: {
    id: 'plaza',
    entryLeft: [16, groundY],
    entryRight: [VIEW_W - 16, groundY],
    build(grid) {
      fill(grid, 0, GROUND, COLS - 1, ROWS - 1, TILE_SOLID);
      // Bruno's little stage.
      fill(grid, 26, 17, 31, 17, TILE_PLATFORM);
    },
    water: [],
    wind: [],
    stations: [
      {
        id: 'fuente',
        kind: 'dispenser',
        x: 124,
        y: groundY,
        w: 26,
        h: 16,
        gives: 'agua',
        cooldown: 3,
      },
    ],
    spawns: [{ item: 'flor', x: 180, y: groundY - 4 }],
    features: [],
    theme: { sky: '#cfe9ff', ground: '#b9a38a', grass: '#e5d2b5', deep: '#7c6a55' },
  },
  colina: {
    id: 'colina',
    entryLeft: [16, groundY],
    entryRight: [VIEW_W - 24, 13 * TILE],
    build(grid) {
      fill(grid, 0, GROUND, COLS - 1, ROWS - 1, TILE_SOLID);
      // The hill top is six tiles above the path: too tall for one jump.
      fill(grid, 10, 13, COLS - 1, ROWS - 1, TILE_SOLID);
      fill(grid, COLS - 1, 0, COLS - 1, 12, TILE_SOLID);
    },
    water: [],
    // Gusts on the hill top; stronger after 15:00.
    wind: [{ x: 80, y: 0, w: 240, h: 104, fx: 90, fy: -10 }],
    stations: [
      { id: 'plataforma', kind: 'pad', x: 250, y: 13 * TILE, w: 30, h: 6 },
      { id: 'marco_colina', kind: 'frame', x: 52, y: groundY, w: 16, h: 6 },
      {
        id: 'flores_colina',
        kind: 'dispenser',
        x: 150,
        y: 13 * TILE,
        w: 18,
        h: 10,
        gives: 'flor',
        cooldown: 15,
      },
    ],
    spawns: [{ item: 'ramita', x: 40, y: groundY - 4 }],
    features: [
      { flag: 'titoRope', cells: column(9, 14, 18, 2), tile: TILE_PLATFORM },
      {
        flag: 'stairs',
        cells: [
          [5, 18],
          [6, 17],
          [7, 16],
          [8, 15],
          [9, 14],
          [5, 17],
          [6, 16],
          [7, 15],
          [8, 14],
        ],
        tile: TILE_PLATFORM,
      },
    ],
    theme: { sky: '#c4e4ff', ground: '#6e8f3a', grass: '#8fd05a', deep: '#4a6a24' },
  },
};

export function buildTiles(zone: ZoneDef, flags: ReadonlySet<string>): TileGrid {
  const grid = emptyGrid();
  zone.build(grid);
  for (const feature of zone.features)
    if (flags.has(feature.flag))
      for (const [cx, cy] of feature.cells)
        if (grid.cells[cy * COLS + cx] === TILE_EMPTY) grid.cells[cy * COLS + cx] = feature.tile;
  return grid;
}
