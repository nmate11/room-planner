import { SHAPE_PRESETS, isRect, moveVertex, normalizeShape, opSnapshot, reattachOpenings } from '../model';
import { S, commit, set, toast, useStore } from './store';

// Room shape editing (corners), shared by the floor plan, the Room settings panel and the keyboard.
export function splitEdge(i: number) {
  const rm = S().active, R = rm.room, Sh = R.shape, a = Sh[i], b = Sh[(i + 1) % Sh.length], snap = opSnapshot(R), g = R.grid || 5;
  Sh.splice(i + 1, 0, [Math.round((a[0] + b[0]) / 2 / g) * g, Math.round((a[1] + b[1]) / 2 / g) * g]);
  reattachOpenings(R, snap); useStore.setState({ selVtx: i + 1 }); normalizeShape(rm); commit();
}
export function deleteVertex(i: number) {
  const rm = S().active, R = rm.room;
  if (R.shape.length <= 3) return toast('A room needs at least 3 corners');
  const snap = opSnapshot(R); R.shape.splice(i, 1); reattachOpenings(R, snap);
  useStore.setState({ selVtx: null }); normalizeShape(rm); commit();
}
export function applyShapePreset(k: keyof typeof SHAPE_PRESETS) {
  const rm = S().active, R = rm.room;
  if (!isRect(R) && !confirm('Replace the current walls with this shape? Doors and windows move to the nearest wall. (⌘Z undoes it)')) return;
  const snap = opSnapshot(R);
  R.shape = SHAPE_PRESETS[k](Math.round(R.w), Math.round(R.h)); reattachOpenings(R, snap);
  useStore.setState({ selVtx: null }); normalizeShape(rm); commit();
}
export function setVertex(i: number, x: number, y: number) {
  const rm = S().active, snap = opSnapshot(rm.room);
  moveVertex(rm, i, x, y, true, snap); normalizeShape(rm); commit();
}
export function toggleEditWalls(on = !S().editWalls) {
  set(on ? { editWalls: true, selVtx: null, selId: null } : { editWalls: false, selVtx: null });
}
