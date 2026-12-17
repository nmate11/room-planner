import { COLORS, withHZ } from './catalog';
import type { Item, Pt, Room } from './types';

export const DEFAULT_ROOM: Room = {
  w: 283, h: 448,
  ceiling: 263,
  door: { wall: 'top', pos: 195, w: 80, hinge: 'end', h: 211 },
  win: { wall: 'bottom', pos: 50, w: 233, sill: 110, head: 240 },
  grid: 5, showGrid: true, showClr: true, showDims: true,
} as unknown as Room;

type ItemSeed = Omit<Item, 'id' | 'color' | 'h' | 'z'> & { h?: number; z?: number };
const MINE = {
  bed: { name: 'MALM bed 160', kind: 'bed', w: 175, d: 210, clr: 62, clrSide: 'right', clrLen: 200 },
  ns: { name: 'MALM bedside table', kind: 'storage', w: 40, d: 50, clr: 40 },
  pax: { name: 'PAX wardrobe', kind: 'wardrobe', w: 150, d: 60, clr: 60 },
  desk: { name: 'Desk', kind: 'desk', w: 120, d: 80, clr: 70 },
  tv: { name: 'TV 55"', kind: 'tv', w: 123, d: 8, clr: 0 },
} as const;

export const PRESETS: Record<string, ItemSeed[]> = {
  'Option A – bed on right wall, desk at window': [
    { ...MINE.bed, x: 178, y: 207.5, rot: 90 }, { ...MINE.ns, x: 258, y: 100, rot: 90 },
    { ...MINE.pax, x: 75, y: 30, rot: 0 }, { ...MINE.desk, x: 60, y: 408, rot: 180 },
  ],
  'Option B – bed on left wall, PAX by window': [
    { ...MINE.bed, x: 105, y: 137.5, rot: 270, clrSide: 'left' }, { ...MINE.ns, x: 25, y: 30, rot: 270 },
    { ...MINE.pax, x: 253, y: 355, rot: 90 }, { ...MINE.desk, x: 40, y: 380, rot: 270 },
  ],
  'Option C – bed on left wall, boxes toward door': [
    { ...MINE.bed, x: 105, y: 152.5, rot: 270, clrSide: 'right' }, { ...MINE.ns, x: 25, y: 260, rot: 270 },
    { ...MINE.pax, x: 30, y: 355, rot: 270 }, { ...MINE.desk, x: 220, y: 408, rot: 180 },
  ],
  'Option A + TV – wall-mounted opposite the bed': [
    { ...MINE.bed, x: 178, y: 207.5, rot: 90 }, { ...MINE.ns, x: 258, y: 100, rot: 90 },
    { ...MINE.pax, x: 75, y: 30, rot: 0 }, { ...MINE.desk, x: 60, y: 408, rot: 180 },
    { ...MINE.tv, x: 4, y: 207.5, rot: 270 },
  ],
  'Option C + TV – wall-mounted opposite the bed': [
    { ...MINE.bed, x: 105, y: 152.5, rot: 270, clrSide: 'right' }, { ...MINE.ns, x: 25, y: 260, rot: 270 },
    { ...MINE.pax, x: 30, y: 355, rot: 270 }, { ...MINE.desk, x: 220, y: 408, rot: 180 },
    { ...MINE.tv, x: 279, y: 152.5, rot: 90 },
  ],
  'Option D – TV on a bench in front of the bed': [
    { ...MINE.bed, x: 105, y: 297.5, rot: 270, clrSide: 'left' }, { ...MINE.ns, x: 25, y: 190, rot: 270 },
    { ...MINE.pax, x: 30, y: 75, rot: 270 }, { ...MINE.desk, x: 243, y: 150, rot: 90 },
    { name: 'TV bench (LACK)', kind: 'storage', w: 90, d: 26, clr: 0, x: 270, y: 297.5, rot: 90 },
    { ...MINE.tv, name: 'TV 50" (on bench)', w: 112, x: 272, y: 297.5, rot: 90 },
  ],
};
export const STARTER_ITEMS = PRESETS['Option A – bed on right wall, desk at window'];

/** Build items from seeds, numbering ids from `firstId`. */
export const seedItems = (seeds: ItemSeed[], firstId: number): Item[] =>
  seeds.map((o, i) => withHZ({ id: firstId + i, color: COLORS[o.kind] || COLORS.box, ...structuredClone(o) }) as Item);

export const SHAPE_PRESETS: Record<'rect' | 'L' | 'U', (w: number, h: number) => Pt[]> = {
  rect: (w, h) => [[0, 0], [w, 0], [w, h], [0, h]],
  L: (w, h) => { const a = Math.round(w * .55 / 5) * 5, b = Math.round(h * .45 / 5) * 5; return [[0, 0], [a, 0], [a, b], [w, b], [w, h], [0, h]]; },
  U: (w, h) => { const a = Math.round(w * .3 / 5) * 5, c = Math.round(w * .7 / 5) * 5, b = Math.round(h * .45 / 5) * 5; return [[0, 0], [a, 0], [a, b], [c, b], [c, 0], [w, 0], [w, h], [0, h]]; },
};
