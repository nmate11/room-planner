import { withHZ } from './catalog';
import { TEMPLATES, formValues } from './forms';
import { polyArea, shapeBBox, updateBBox } from './geometry';
import { clampOpenings, opDefaults, opSnapshot, reattachOpenings } from './openings';
import { DEFAULT_ROOM, SHAPE_PRESETS, STARTER_ITEMS, seedItems } from './presets';
import type { Form, Home, HomeRoom, Item, Opening, Room } from './types';

const DIRS: Record<string, number> = { top: 0, right: 1, bottom: 2, left: 3 };
export const wallIndexOf = (w: unknown): number => typeof w === 'string' ? (DIRS[w] ?? 0) : +(w as number) || 0;

/** Upgrade a room in place: rectangle w×h → polygon shape, old door/win → openings, clockwise winding, defaults. */
export function migrateRoom(R: Room): Room {
  R.ceiling ??= 263;
  if (!Array.isArray(R.shape) || R.shape.length < 3) R.shape = [[0, 0], [R.w, 0], [R.w, R.h], [0, R.h]];
  if (!Array.isArray(R.openings)) {
    R.openings = [];
    const conv = (o: NonNullable<Room['door']>, type: 'door' | 'window'): Opening => {
      const e = DIRS[o.wall] ?? 0, len = e % 2 === 0 ? R.w : R.h, low = e === 0 || e === 1;
      const op: Opening = { id: 0, type, wall: e, from: 'start', pos: low ? o.pos : len - o.pos - o.w, w: o.w };
      if (type === 'door') { op.hinge = low === (o.hinge === 'start') ? 'start' : 'end'; op.swing = 'in'; op.h = o.h ?? 211; }
      else { op.sill = o.sill ?? 110; op.head = o.head ?? 240; }
      return op;
    };
    if (R.door) R.openings.push(conv(R.door, 'door'));
    if (R.win) R.openings.push(conv(R.win, 'window'));
  }
  delete R.door; delete R.win;
  if (polyArea(R.shape) < 0) { const snap = opSnapshot(R); R.shape.reverse(); reattachOpenings(R, snap); }
  let id = Math.max(0, ...R.openings.map(o => o.id || 0));
  for (const o of R.openings) { if (!o.id) o.id = ++id; opDefaults(o); }
  updateBBox(R); clampOpenings(R);
  return R;
}

/** Keep the bounding box at the origin; move furniture and the room position to compensate. */
export function normalizeShape(rm: HomeRoom) {
  const R = rm.room;
  if (polyArea(R.shape) < 0) { const snap = opSnapshot(R); R.shape.reverse(); reattachOpenings(R, snap); }
  const b = shapeBBox(R.shape);
  if (b.x0 || b.y0) {
    R.shape = R.shape.map(([x, y]) => [x - b.x0, y - b.y0]);
    for (const it of rm.items) { it.x -= b.x0; it.y -= b.y0; }
    rm.x = (rm.x || 0) + b.x0; rm.y = (rm.y || 0) + b.y0;
  }
  updateBBox(R); clampOpenings(R);
}

export function setRectSize(rm: HomeRoom, w: number, h: number) {
  const R = rm.room; R.shape = SHAPE_PRESETS.rect(w, h); updateBBox(R); clampOpenings(R);
}

export function normalize<S extends { room: Room; items: Item[] }>(s: S): S {
  migrateRoom(s.room);
  s.items.forEach(it => { normalizeForm(it); withHZ(it); });
  return s;
}

/** Fill in or clamp template values from saved or shared data; drop unknown templates. */
function normalizeForm(it: { form?: Form }) {
  if (!it.form) return;
  if (TEMPLATES[it.form.t]) it.form = { t: it.form.t, v: formValues(it.form.t, it.form.v) };
  else delete it.form;
}

export function normalizeHome(h: Home): Home {
  h.name ||= 'My home';
  h.rooms.forEach((r, i) => { r.id ??= i + 1; r.name ||= `Room ${i + 1}`; r.x ??= 0; r.y ??= 0; normalize(r); });
  if (h.library) { h.library = h.library.filter(m => m.form && TEMPLATES[m.form.t]); h.library.forEach(normalizeForm); }
  return h;
}

export function newRoom(id: number, name: string, w: number, h: number, x: number, y: number): HomeRoom {
  const room = {
    shape: SHAPE_PRESETS.rect(w, h), ceiling: 263, grid: 5, showGrid: true, showClr: true, showDims: true,
    openings: [{ id: 1, type: 'door', wall: 0, from: 'start', pos: 20, w: 80, hinge: 'start', swing: 'in', h: 211 }],
  } as unknown as Room;
  migrateRoom(room);
  return { id, name, x, y, room, items: [] };
}

/** The home to start with: stored home, else the old single-room state (v2), else the starter bedroom. */
export function initialHome(homeJson: unknown, oldRoomJson: unknown): Home {
  let home = homeJson as Home | null;
  if (!home || typeof home !== 'object' || !Array.isArray(home.rooms) || !home.rooms.length) {
    const old = (oldRoomJson && typeof oldRoomJson === 'object' && (oldRoomJson as { room?: Room }).room && Array.isArray((oldRoomJson as { items?: Item[] }).items)
      ? oldRoomJson : { room: structuredClone(DEFAULT_ROOM), items: seedItems(STARTER_ITEMS, 1) }) as { room: Room; items: Item[] };
    home = { name: 'My home', rooms: [{ id: 1, name: 'Bedroom', x: 0, y: 0, room: old.room, items: old.items }] };
  }
  return normalizeHome(home);
}

/** A room in a v1 share link / layout file: old door+win rectangle, or a polygon with openings. */
export const validRoom = (R: unknown): boolean => {
  const r = R as Room | null;
  return !!r && ((!!r.door && !!r.win) || (Array.isArray(r.shape) && r.shape.length >= 3 && Array.isArray(r.openings)));
};

export const maxItemId = (h: Home) => Math.max(0, ...h.rooms.flatMap(r => r.items.map(i => i.id)));
