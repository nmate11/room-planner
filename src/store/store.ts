import type { ReactNode } from 'react';
import { create } from 'zustand';
import {
  centroid, edgeOf, faceRoomRot, formBox, initialHome, makeItem, maxItemId, normalize, normalizeHome, onDesk, snapPos, wallPoint,
} from '../model';
import type { Home, HomeRoom, Item, MyItem, Room, ViewSettings } from '../model';
import { KEY, KEY_HOME, loadView, readJSON, saveView, writeRaw } from './storage';

export type Pane = 'plan' | 'elev';
export interface Zoom { k: number; dx: number; dy: number }
export interface BannerState { msg: ReactNode; buttons: [string, () => void][]; bad?: boolean }
export type CloudStatus = 'off' | 'saved' | 'saving' | 'pending' | 'offline' | 'conflict' | 'detached' | 'loading';
export interface CloudHomeRow { id: string; name: string; version: number; updated_at: string }
export interface CloudView {
  enabled: boolean;
  user: { id: string; email?: string } | null;
  homeId: string | null;
  status: CloudStatus;
  homes: CloudHomeRow[];
}

export interface AppState {
  home: Home;
  /** The active room; the rest of the app edits active.room / active.items. */
  active: HomeRoom;
  view: ViewSettings;
  selId: number | null;
  homeSel: number | null;
  editWalls: boolean;
  selVtx: number | null;
  /** An item is being dragged (hides the floating item toolbar). */
  dragging: boolean;
  activePane: Pane;
  zoom: Record<Pane, Zoom>;
  banner: BannerState | null;
  toast: { msg: string; n: number } | null;
  cloud: CloudView;
  /** Bumped on every change; the model objects are mutated in place like in the original app. */
  tick: number;
}

const view0 = loadView();
const home0 = initialHome(readJSON(KEY_HOME), readJSON(KEY));
const active0 = home0.rooms.find(r => r.id === view0.room) || home0.rooms[0];
view0.room = active0.id;

export const useStore = create<AppState>(() => ({
  home: home0,
  active: active0,
  view: view0,
  selId: null,
  homeSel: null,
  editWalls: false,
  selVtx: null,
  dragging: false,
  activePane: 'plan',
  zoom: { plan: { k: 1, dx: 0, dy: 0 }, elev: { k: 1, dx: 0, dy: 0 } },
  banner: null,
  toast: null,
  cloud: { enabled: false, user: null, homeId: null, status: 'off', homes: [] },
  tick: 0,
}));

export const S = () => useStore.getState();
export const set = (p: Partial<AppState>) => useStore.setState(s => ({ ...p, tick: s.tick + 1 }));
/** Re-render after in-place mutations (no undo entry). */
export const touch = () => useStore.setState(s => ({ tick: s.tick + 1 }));

/** Hooks the cloud module plugs into (kept here to avoid an import cycle). */
export const hooks = { onCommit: () => {}, onDetach: () => {} };

// ---------- undo history: JSON snapshots of the home ----------
let hist: string[] = [];
let last = JSON.stringify(home0);
let uid = maxItemId(home0) + 1;
export const lastSaved = () => last;
export const saveHome = () => writeRaw(KEY_HOME, last);
export const nextId = () => uid++;
export const resetUid = () => { uid = maxItemId(S().home) + 1; };
export const canUndo = () => hist.length > 0;

/** Record an undo step (if anything changed), persist and queue a cloud save. Always re-renders. */
export function commit() {
  const now = JSON.stringify(S().home);
  if (now !== last) {
    hist.push(last); if (hist.length > 200) hist.shift();
    last = now; saveHome();
    hooks.onCommit();
  }
  touch();
}

export function undo() {
  if (!hist.length) return;
  last = hist.pop()!;
  const home = JSON.parse(last) as Home;
  saveHome();
  const s = S(), active = bindActive(home, s.view);
  resetUidFor(home);
  set({
    home, active,
    selId: active.items.some(i => i.id === s.selId) ? s.selId : null,
    homeSel: home.rooms.some(r => r.id === s.homeSel) ? s.homeSel : null,
  });
  hooks.onCommit();
}
function resetUidFor(h: Home) { uid = maxItemId(h) + 1; }

/** Replace the whole history (after loading a home from the cloud). */
export function resetHistory(home: Home) { hist = []; last = JSON.stringify(home); saveHome(); resetUidFor(home); }

export function bindActive(home: Home, view: ViewSettings): HomeRoom {
  const a = home.rooms.find(r => r.id === view.room) || home.rooms[0];
  view.room = a.id;
  return a;
}

// ---------- view ----------
export const isHome = () => S().view.scope === 'home';
export function setView(p: Partial<ViewSettings>) { const v = S().view; Object.assign(v, p); saveView(v); touch(); }
export function resetZoom(key?: Pane) {
  const z = S().zoom;
  for (const k of key ? [key] : (['plan', 'elev'] as Pane[])) Object.assign(z[k], { k: 1, dx: 0, dy: 0 });
  touch();
}

export function openRoom(id: number) {
  const s = S();
  Object.assign(s.view, { scope: 'room', room: id }); saveView(s.view);
  const active = bindActive(s.home, s.view);
  resetZoom();
  set({ active, editWalls: false, selVtx: null, selId: null });
}
export function openHome() {
  const s = S();
  s.view.scope = 'home'; saveView(s.view);
  resetZoom();
  set({ homeSel: s.view.room, selId: null, editWalls: false, selVtx: null });
}
/** Replace the whole home (import, share link). Detaches it from the cloud home it came from. */
export function loadHome(h: Home) {
  hooks.onDetach();
  const s = S(), home = normalizeHome(structuredClone(h));
  Object.assign(s.view, { scope: 'home', room: home.rooms[0].id }); saveView(s.view);
  const active = bindActive(home, s.view);
  useStore.setState({ home, active, homeSel: null, selId: null });
  resetUidFor(home);
  resetZoom();
  commit();
}
/** Put a room + items (layout, shared room) into the active room. */
export function setRoomContent(c: { room: Room; items: Item[] }) {
  const a = S().active;
  a.room = c.room; a.items = c.items; normalize(a); resetUid();
}

// ---------- toast & banner ----------
let toastT: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  useStore.setState(s => ({ toast: { msg, n: (s.toast?.n || 0) + 1 } }));
  clearTimeout(toastT); toastT = setTimeout(() => useStore.setState({ toast: null }), 2600);
}
export const banner = (msg: ReactNode, buttons: [string, () => void][] = [], bad = false) => useStore.setState({ banner: { msg, buttons, bad } });
export const hideBanner = () => useStore.setState({ banner: null });

// ---------- furniture ----------
export function addItem(o: Partial<Item> & { name: string; kind: string; w: number; d: number }) {
  if (isHome()) return toast('Open a room to add furniture');
  const s = S(), rm = s.active, c0 = centroid(rm.room.shape);
  const it = makeItem(nextId(), { x: c0[0], y: c0[1], rot: 0, ...o });
  // turn a long item a quarter if only that way it fits the room
  if (o.rot == null && (it.w > rm.room.w || it.d > rm.room.h) && it.d <= rm.room.w && it.w <= rm.room.h) it.rot = 90;
  const desk = /monitor/i.test(it.name) && rm.items.find(i => i.kind === 'desk');
  if (desk) { onDesk(desk, it); rm.items.push(it); useStore.setState({ selId: it.id }); return commit(); }
  if (it.z > 0.5) { // mounted items go flat against the wall currently shown in the wall view
    const w = s.view.wall;
    it.rot = faceRoomRot(rm.room, w);
    [it.x, it.y] = wallPoint(rm.room, w, edgeOf(rm.room, w).L / 2, it.d / 2);
  }
  [it.x, it.y] = snapPos(rm, it, it.x, it.y, true);
  rm.items.push(it); useStore.setState({ selId: it.id }); commit();
}

export type ItemAction = 'rotl' | 'rotr' | 'dup' | 'del';
export function itemAction(a: ItemAction) {
  const s = S(), rm = s.active, it = rm.items.find(i => i.id === s.selId); if (!it) return;
  if (a === 'rotl' || a === 'rotr') {
    it.rot = ((it.rot + (a === 'rotr' ? 90 : -90)) % 360 + 360) % 360;
    [it.x, it.y] = snapPos(rm, it, it.x, it.y, true);
  }
  if (a === 'dup') {
    const c: Item = { ...structuredClone(it), id: nextId() };
    [c.x, c.y] = snapPos(rm, c, it.x + 20, it.y + 20, true);
    rm.items.push(c); useStore.setState({ selId: c.id });
  }
  if (a === 'del') { rm.items = rm.items.filter(i => i !== it); useStore.setState({ selId: null }); }
  commit();
}
export const selectedItem = () => { const s = S(); return s.active.items.find(i => i.id === s.selId) || null; };

// ---------- "My items" (saved with the home) ----------
export function saveMyItem(m: Omit<MyItem, 'id'>, id?: number) {
  const home = S().home, list = home.library ??= [];
  const old = list.find(x => x.id === id);
  if (old) Object.assign(old, m);
  else list.push({ ...m, id: Math.max(0, ...list.map(x => x.id)) + 1 });
  commit();
}
export function deleteMyItem(id: number) {
  const home = S().home;
  home.library = (home.library || []).filter(x => x.id !== id);
  commit();
}
export function placeMyItem(m: Omit<MyItem, 'id'>) {
  const b = formBox(m.form);
  addItem({ name: m.name, color: m.color, clr: m.clr, form: m.form, kind: b.kind, w: b.w, d: b.d });
}
