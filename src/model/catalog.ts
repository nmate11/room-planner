import { formBox, formValues } from './forms';
import type { Form, Item } from './types';

/** The MIUFORM U-shaped sofa bed, from the product drawing. */
const MIUFORM: Form = {
  t: 'sofa', v: formValues('sofa', {
    layout: 'U', width: 303, depth: 92, h: 84, seatH: 46, legH: 12, back: 32, arms: 'left', arm: 20, armH: 60,
    leftW: 84, leftLen: 148, rightW: 87, rightLen: 197, sideBack: 100, sleeper: true, sleepW: 265, sleepD: 130,
  }),
};

/** Wall thickness drawn (cm). Walls sit outside the room polygon. */
export const T = 12;

export const MATERIALS: [string, string][] = [
  ['Light oak', '#D8B68A'], ['Walnut', '#8B5E3C'], ['White', '#F4F1EA'], ['Black', '#3B3733'], ['Warm grey', '#B9B4AB'], ['Linen', '#E6DCCB'],
  ['Sage', '#A9B8A0'], ['Terracotta', '#C98B6B'], ['Dusty blue', '#9FB3C2'], ['Blush', '#E4B8B8'], ['Lavender', '#CDBBE9'],
];

export const COLORS: Record<string, string> = {
  bed: '#cdbbe9', wardrobe: '#e8c79b', storage: '#ead7b4', desk: '#b9d8c2', chair: '#9fc5b0', round: '#a6d49a', rug: '#e4b8b8', box: '#c9d3de', tv: '#6e7781', wall: '#b8c4d6', bath: '#F2F4F3', socket: '#FBFAF7', sofa: '#d9ccb4', table: '#d8b68a',
};

/** [name, w, d, kind, frontClearance, clrSide?, clrLen?, form?] */
export type CatalogEntry = [string, number, number, string, number, ('left' | 'right')?, number?, Form?];

export const CATALOG: [string, CatalogEntry[]][] = [
  ['Your furniture', [
    ['MALM bed 160 + 2 boxes', 175, 210, 'bed', 62, 'right', 200], ['MALM bedside table', 40, 50, 'storage', 40],
    ['PAX wardrobe', 150, 60, 'wardrobe', 60], ['Desk', 120, 80, 'desk', 70],
    ['MIUFORM U sofa bed', 303, 197, 'sofa', 0, undefined, undefined, MIUFORM],
  ]],
  ['TV', [
    ['Wall-mounted TV 55"', 123, 8, 'tv', 0], ['Wall-mounted TV 50"', 112, 8, 'tv', 0], ['Wall-mounted TV 43"', 97, 8, 'tv', 0],
    ['TV bench (LACK)', 90, 26, 'storage', 0], ['TV bench (BESTÅ)', 120, 40, 'storage', 40],
  ]],
  ['Wall & small storage', [
    ['HELMER drawer unit', 28, 43, 'storage', 40], ['ALEX drawer unit', 36, 58, 'storage', 50], ['Storage box (SKUBB)', 44, 55, 'box', 0],
    ['Wall shelf 80', 80, 20, 'wall', 0], ['Wall shelf 120', 120, 25, 'wall', 0], ['SKÅDIS pegboard', 76, 2, 'wall', 0],
    ['Picture ledge 115', 115, 9, 'wall', 0], ['Wall reading lamp', 20, 20, 'wall', 0], ['Floor lamp', 40, 40, 'round', 0],
    ['Floating shelf 60', 60, 20, 'wall', 0], ['Floating shelf 90', 90, 23, 'wall', 0],
    ['Picture frame 50×70', 50, 3, 'wall', 0], ['Picture frame 70×100', 70, 3, 'wall', 0],
  ]],
  ['Bathroom', [
    ['Bathtub 70×170', 170, 70, 'bath', 60], ['Corner shower 90×90 (rounded)', 90, 90, 'bath', 60],
    ['Bathroom sink', 60, 45, 'bath', 55], ['Toilet', 38, 55, 'bath', 60], ['Toilet tank', 40, 18, 'bath', 0],
  ]],
  ['Electrical', [
    ['Plug socket (single)', 8, 4, 'socket', 0], ['Plug socket (double)', 15, 4, 'socket', 0], ['Plug socket (triple)', 22, 4, 'socket', 0],
  ]],
  ['Desk setup', [
    ['Ultrawide monitor 34"', 81, 25, 'tv', 0],
  ]],
  ['Beds', [
    ['Single bed', 90, 200, 'bed', 0], ['Bed 120', 120, 200, 'bed', 0], ['Double bed 140', 140, 200, 'bed', 0],
    ['Double bed 160', 160, 200, 'bed', 0], ['King bed 180', 180, 200, 'bed', 0], ['Nightstand', 45, 40, 'storage', 0],
  ]],
  ['Storage', [
    ['Wardrobe 100', 100, 60, 'wardrobe', 60], ['Wardrobe 150', 150, 60, 'wardrobe', 60], ['Wardrobe 200', 200, 60, 'wardrobe', 60],
    ['Sliding wardrobe 200', 200, 65, 'wardrobe', 10], ['Dresser', 80, 45, 'storage', 50], ['Chest of drawers', 120, 50, 'storage', 50],
    ['Bookshelf', 80, 30, 'storage', 40], ['Clothes rack', 100, 45, 'storage', 40],
  ]],
  ['Work & seating', [
    ['Desk 100', 100, 50, 'desk', 70], ['Desk 120', 120, 60, 'desk', 70], ['Desk 140', 140, 70, 'desk', 70],
    ['Desk chair', 55, 55, 'chair', 0], ['Armchair', 80, 80, 'chair', 40], ['Pouf', 45, 45, 'round', 0],
  ]],
  ['Other', [
    ['Rug 120×170', 120, 170, 'rug', 0], ['Rug 160×230', 160, 230, 'rug', 0], ['Round rug Ø150', 150, 150, 'rug', 0],
    ['Plant', 40, 40, 'round', 0], ['Standing mirror', 50, 10, 'box', 60], ['Radiator', 100, 10, 'box', 0],
  ]],
];

/** [name pattern, height, mounted-at] */
const HZ_RULES: [RegExp, number, number?][] = [
  [/bedside|nightstand/, 55], [/malm bed/, 100], [/pax|wardrobe/, 236],
  [/tv bench \(lack\)/, 45], [/tv bench \(bestå\)/, 38], [/55"/, 71], [/50"/, 65], [/43"/, 56],
  [/dresser|chest of drawers/, 80], [/bookshelf/, 202], [/clothes rack/, 160],
  [/desk chair/, 90], [/armchair/, 85], [/pouf/, 40], [/floor lamp/, 160], [/plant/, 120], [/mirror/, 160],
  [/radiator/, 60, 10], [/helmer/, 69], [/alex/, 70], [/skubb|storage box/, 19],
  [/wall shelf/, 4, 150], [/floating shelf/, 4, 160], [/monitor/, 50, 75],
  [/picture frame 50/, 70, 140], [/picture frame 70/, 100, 125], [/skådis|pegboard/, 56, 100], [/picture ledge/, 5, 120], [/wall .*lamp/, 25, 115],
  [/bathtub/, 58], [/shower/, 200], [/bathroom sink/, 18, 67], [/toilet tank/, 40, 40], [/toilet/, 40], [/socket/, 8, 30],
  [/desk/, 75],
];
const KIND_H: Record<string, number> = { bed: 90, wardrobe: 200, storage: 80, desk: 75, chair: 85, round: 45, rug: 1, box: 80, tv: 65, wall: 30, bath: 60, socket: 8 };

/** Fill in missing height (h) and mounting height (z) from the item's name and kind. Mutates and returns the item. */
export function withHZ<T extends { name: string; kind: string; h?: number; z?: number }>(it: T): T & { h: number; z: number } {
  if (it.h == null || it.z == null) {
    const n = String(it.name).toLowerCase(), r = HZ_RULES.find(([re]) => re.test(n));
    const h = r ? r[1] : (KIND_H[it.kind] ?? 80);
    let z = r && r[2] != null ? r[2] : 0;
    if (it.kind === 'tv' && !(r && r[2] != null)) z = /bench/.test(n) ? 45 : 100;
    else if (it.kind === 'wall' && !(r && r[2] != null)) z = 120;
    if (it.h == null) it.h = h;
    if (it.z == null) it.z = z;
  }
  return it as T & { h: number; z: number };
}

/** Build a new item: default colour from kind, heights filled in. Template items take their size from the form. */
export function makeItem(id: number, o: Partial<Item> & { name: string; kind: string; w: number; d: number }): Item {
  if (o.form) o = { ...o, ...formBox(o.form), form: structuredClone(o.form) };
  return withHZ({ id, color: COLORS[o.kind] || COLORS.box, x: 0, y: 0, rot: 0, clr: 0, ...o }) as Item;
}
