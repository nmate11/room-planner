import { COLORS, PRESETS, DEFAULT_ROOM, withHZ, wallIndexOf } from '../model';
import type { Item, Layout, Layouts, ViewSettings } from '../model';

// Storage keys are shared with the original single-file app, so existing data carries over.
export const KEY = 'room-planner-v2';
export const KEY_HOME = 'room-planner-home-v1';
export const KEY_VIEW = KEY + '-view';
export const KEY_LAYOUTS = KEY + '-layouts';
export const KEY_CLOUD = KEY + '-cloud';
export const KEY_BACKUP = KEY + '-local-backup';

export function readJSON<T = unknown>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) as string) as T; } catch { return null; }
}
export function writeRaw(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage full or unavailable */ }
}
export const writeJSON = (key: string, v: unknown) => writeRaw(key, JSON.stringify(v));

export function loadView(): ViewSettings {
  const v = { wall: 3, depth: 'all', mode: 'both', scope: 'room', room: null, ...(readJSON<Partial<ViewSettings>>(KEY_VIEW) || {}) } as ViewSettings;
  v.wall = wallIndexOf(v.wall);
  if (!['plan', 'wall', 'both', '3d'].includes(v.mode)) v.mode = 'both';
  if (v.scope !== 'home') v.scope = 'room';
  return v;
}
export const saveView = (v: ViewSettings) => writeJSON(KEY_VIEW, v);

export const getLayouts = (): Layouts => readJSON<Layouts>(KEY_LAYOUTS) || {};
export const setLayouts = (L: Layouts) => writeJSON(KEY_LAYOUTS, L);

/** Add the built-in preset layouts to the saved layouts (once; deleted presets come back like in the original app). */
export function seedLayouts() {
  const L = getLayouts(); let ch = false;
  for (const [n, its] of Object.entries(PRESETS)) if (!L[n]) {
    L[n] = { room: structuredClone(DEFAULT_ROOM), items: its.map((o, i) => withHZ({ id: i + 1, color: COLORS[o.kind], ...structuredClone(o) }) as Item) } as Layout;
    ch = true;
  }
  if (ch) setLayouts(L);
}

/** Store a layout under a unique name derived from `name`; returns the name used. */
export function saveLayoutUnique(name: string, layout: Layout): string {
  const L = getLayouts(); let n = name, i = 2;
  while (L[n]) n = `${name} (${i++})`;
  L[n] = structuredClone(layout); setLayouts(L);
  return n;
}
