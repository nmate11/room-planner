import { moveAlongWall, snapZ, uOf } from '../model';
import { deleteVertex, toggleEditWalls } from '../store/roomEdit';
import { S, commit, isHome, itemAction, openRoom, resetZoom, set, undo } from '../store/store';
import { zoomAt } from '../views/zoom';

/** Global keyboard shortcuts, as in the original app. */
export function onKeyDown(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (t && t.matches?.('input, select, textarea')) return;
  if (t?.closest?.('.dd-list') || document.querySelector('.modal')) return;
  const s = S(), mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
  if (s.view.mode === '3d' && !mod && ['+', '=', '-', '_', '0'].includes(e.key)) return;
  if (!mod && ['+', '=', '-', '_', '0'].includes(e.key)) {
    const key = s.activePane === 'elev' && !isHome() ? 'elev' : 'plan';
    e.preventDefault();
    if (e.key === '0') return resetZoom(key);
    return zoomAt(key, e.key === '-' || e.key === '_' ? 0.8 : 1.25);
  }
  if (isHome()) {
    const r = s.home.rooms.find(x => x.id === s.homeSel); if (!r) return;
    if (e.key === 'Enter') return openRoom(r.id);
    if (e.key === 'Escape') return set({ homeSel: null });
    const st = e.shiftKey ? 10 : 1, mv = ({ ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] } as Record<string, number[]>)[e.key];
    if (mv) { e.preventDefault(); r.x += mv[0]; r.y += mv[1]; commit(); }
    return;
  }
  if (s.editWalls && s.selVtx !== null && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); return deleteVertex(s.selVtx); }
  if (s.editWalls && e.key === 'Escape') return toggleEditWalls(false);
  const rm = s.active, it = rm.items.find(i => i.id === s.selId); if (!it) return;
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); return itemAction('dup'); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return itemAction('del'); }
  if (e.key.toLowerCase() === 'r' && !mod) return itemAction(e.shiftKey ? 'rotl' : 'rotr');
  if (e.key === 'Escape') return set({ selId: null });
  const st = e.shiftKey ? 10 : 1, mv = ({ ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] } as Record<string, number[]>)[e.key];
  if (mv && s.activePane === 'elev' && s.view.mode !== '3d') {
    e.preventDefault();
    if (mv[0]) moveAlongWall(rm, it, s.view.wall, uOf(rm.room, s.view.wall, it.x, it.y) + mv[0], true);
    else it.z = snapZ(rm, it, it.z - mv[1], true);
    return commit();
  }
  if (mv) { e.preventDefault(); it.x += mv[0]; it.y += mv[1]; commit(); }
}
