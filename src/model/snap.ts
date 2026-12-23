import { T } from './catalog';
import { aabb, edgeOf, edgesOf, halfExt, itemVols, overlap, rad, uOf, updateBBox } from './geometry';
import { type OpSnap, reattachOpenings } from './openings';
import type { Home, HomeRoom, Item, Pt } from './types';

/** Snap an item's centre to walls, other items' edges (magnet) or the grid, and keep it inside the room's bounding box. */
export function snapPos(rm: HomeRoom, it: Item, cx: number, cy: number, noMagnet = false): Pt {
  const R = rm.room, { hx, hy } = halfExt(it), M = 8;
  const fit = (raw: number, half: number, size: number, edges: number[]) => {
    let best: { dd: number; v: number } | null = null;
    if (!noMagnet) for (const e of edges) for (const o of [0, 2 * half]) {
      const dd = Math.abs(raw + o - e); if (dd < M && (!best || dd < best.dd)) best = { dd, v: e - o };
    }
    const v = best ? best.v : (R.grid > 0 ? Math.round(raw / R.grid) * R.grid : raw);
    if (2 * half > size) return (size - 2 * half) / 2;
    return Math.max(0, Math.min(size - 2 * half, v));
  };
  const others = rm.items.filter(o => o.id !== it.id && o.kind !== 'rug' && o.kind !== 'socket').map(aabb);
  const E = edgesOf(R), xw = E.filter(e => Math.abs(e.d[0]) < 1e-6).map(e => e.a[0]), yw = E.filter(e => Math.abs(e.d[1]) < 1e-6).map(e => e.a[1]);
  const xe = [0, R.w, ...xw, ...others.flatMap(b => [b.x0, b.x1])], ye = [0, R.h, ...yw, ...others.flatMap(b => [b.y0, b.y1])];
  return [fit(cx - hx, hx, R.w, xe) + hx, fit(cy - hy, hy, R.h, ye) + hy];
}

/** Line up walls of neighbouring rooms (a shared wall = one wall thickness apart). */
export function snapRoom(home: Home, r: HomeRoom, x: number, y: number): Pt {
  const M = 15, myV: number[] = [], myH: number[] = [], cx: number[] = [], cy: number[] = [];
  for (const e of edgesOf(r.room)) { if (Math.abs(e.d[0]) < 1e-6) myV.push(e.a[0]); if (Math.abs(e.d[1]) < 1e-6) myH.push(e.a[1]); }
  for (const o of home.rooms) if (o !== r && o.id !== r.id) for (const e of edgesOf(o.room)) {
    if (Math.abs(e.d[0]) < 1e-6) for (const v of myV) for (const off of [-T, 0, T]) cx.push(o.x + e.a[0] + off - v);
    if (Math.abs(e.d[1]) < 1e-6) for (const v of myH) for (const off of [-T, 0, T]) cy.push(o.y + e.a[1] + off - v);
  }
  const pick = (v: number, c: number[]) => {
    let best: { d: number; e: number } | null = null;
    for (const e of c) { const d = Math.abs(v - e); if (d < M && (!best || d < best.d)) best = { d, e }; }
    return best ? best.e : Math.round(v / 5) * 5;
  };
  return [pick(x, cx), pick(y, cy)];
}

/** Snap a mounting height to the floor, the ceiling, or the top/bottom of items it overlaps (to stack them). */
export function snapZ(rm: HomeRoom, it: Item, z: number, free: boolean): number {
  const R = rm.room, max = Math.max(0, R.ceiling - it.h);
  if (!free) {
    const mine = itemVols(it), cands = [0, max];
    for (const o of rm.items) if (o.id !== it.id && o.kind !== 'rug') for (const v of itemVols(o)) if (mine.some(m => overlap(m.P, v.P))) cands.push(v.z1, v.z0 - it.h);
    let best: { dd: number; c: number } | null = null;
    for (const c of cands) { const dd = Math.abs(c - z); if (c >= 0 && c <= max && dd < 6 && (!best || dd < best.dd)) best = { dd, c }; }
    z = best ? best.c : (R.grid > 0 ? Math.round(z / R.grid) * R.grid : z);
  }
  return Math.max(0, Math.min(max, z));
}

/** Move an item so its position along wall w becomes u (Wall view dragging). */
export function moveAlongWall(rm: HomeRoom, it: Item, w: number, u: number, free: boolean) {
  const e = edgeOf(rm.room, w), du = u - uOf(rm.room, w, it.x, it.y), tx = it.x + e.d[0] * du, ty = it.y + e.d[1] * du;
  if (free || (Math.abs(e.d[0]) > 1e-6 && Math.abs(e.d[1]) > 1e-6)) { it.x = tx; it.y = ty; return; }
  const [sx, sy] = snapPos(rm, it, tx, ty);
  if (Math.abs(e.d[0]) > Math.abs(e.d[1])) { it.x = sx; it.y = ty; } else { it.y = sy; it.x = tx; }
}

/** Move corner i; snaps to the grid and lines up with neighbouring corners unless free. */
export function moveVertex(rm: HomeRoom, i: number, x: number, y: number, free: boolean, snap: OpSnap[]) {
  const R = rm.room, S = R.shape, n = S.length;
  if (!free) {
    const g = R.grid || 5; x = Math.round(x / g) * g; y = Math.round(y / g) * g;
    for (const j of [(i + n - 1) % n, (i + 1) % n]) { if (Math.abs(x - S[j][0]) < 12) x = S[j][0]; if (Math.abs(y - S[j][1]) < 12) y = S[j][1]; }
  }
  S[i] = [x, y]; reattachOpenings(R, snap); updateBBox(R);
}

/** Where a monitor goes when added: on the desk, near its back edge. */
export function onDesk(desk: Item, it: Item) {
  it.rot = desk.rot; it.z = desk.z + desk.h;
  const back = (desk.d - it.d) / 2 - 5, r = rad(desk.rot);
  it.x = desk.x + Math.sin(r) * back; it.y = desk.y - Math.cos(r) * back;
}
