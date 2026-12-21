import { T, edgesOf, isBalconyDoor, outerCorners } from '../../model';
import type { Edge, LiveOpening, Pt, Room } from '../../model';

/** A vertical prism: a quad footprint in plan coordinates (cm), extruded from z0 to z1. */
export interface Prism { quad: Pt[]; z0: number; z1: number; wall: number }
/** A glass pane in a wall opening: from t0..t1 along wall `wall`, z0..z1. */
export interface Pane { quad: Pt[]; z0: number; z1: number; wall: number }

export type WallMode3D = 'full' | 'cutaway' | 'low' | 'none';
/** Height that walls are cut down to in "Low walls" mode (cm). */
export const LOW_WALL = 40;

/**
 * Whether a wall stands between the camera and the room: the camera (plan coordinates, relative to the room)
 * is outside the wall's outer face. Edge normals point into the room.
 */
export function wallFacesCamera(e: Pick<Edge, 'a' | 'n'>, cx: number, cy: number) {
  return (cx - e.a[0]) * e.n[0] + (cy - e.a[1]) * e.n[1] < -T;
}

/** Wall pieces adjusted for a wall mode: low walls are capped at LOW_WALL and lose their glass; "none" has no walls. */
export function piecesForMode(p: { solids: Prism[]; panes: Pane[] }, mode: WallMode3D) {
  if (mode === 'none') return { solids: [], panes: [] };
  if (mode === 'low') return { solids: p.solids.filter(s => s.z0 < LOW_WALL).map(s => ({ ...s, z1: Math.min(s.z1, LOW_WALL) })), panes: [] };
  return p;
}

/** The z-range an opening cuts out of its wall. */
function cutOf(o: LiveOpening, C: number): [number, number] {
  if (o.type === 'window') return [Math.max(0, o.sill ?? 110), Math.min(C, o.head ?? 240)];
  return [0, Math.min(C, o.h ?? 211)];
}

/**
 * Split every wall of a room into solid prisms around its doors, windows and openings.
 * Walls are T cm thick and sit outside the room polygon (like the floor plan); corners are mitred.
 */
export function wallPieces(R: Room, ops: LiveOpening[]): { solids: Prism[]; panes: Pane[] } {
  const E = edgesOf(R), oc = outerCorners(R.shape), C = R.ceiling, n = E.length;
  const solids: Prism[] = [], panes: Pane[] = [];
  for (const e of E) {
    const inner = (t: number): Pt => [e.a[0] + e.d[0] * t, e.a[1] + e.d[1] * t];
    const outer = (t: number): Pt => [e.a[0] + e.d[0] * t - e.n[0] * T, e.a[1] + e.d[1] * t - e.n[1] * T];
    const proj = (p: Pt) => (p[0] - e.a[0]) * e.d[0] + (p[1] - e.a[1]) * e.d[1];
    const tA = proj(oc[e.i]), tB = proj(oc[(e.i + 1) % n]);
    const mine = ops.filter(o => o.wall === e.i && o.w > 0).map(o => ({ o, a: Math.max(0, o.t0), b: Math.min(e.L, o.t0 + o.w), cut: cutOf(o, C) }));
    const brk = [...new Set([0, e.L, ...mine.flatMap(m => [m.a, m.b])])].filter(t => t >= 0 && t <= e.L).sort((a, b) => a - b);
    for (let k = 0; k + 1 < brk.length; k++) {
      const t1 = brk[k], t2 = brk[k + 1]; if (t2 - t1 < 1e-6) continue;
      const quad: Pt[] = [inner(t1), inner(t2), outer(t2 === e.L ? tB : t2), outer(t1 === 0 ? tA : t1)];
      const cuts = mine.filter(m => m.a < t2 - 1e-6 && m.b > t1 + 1e-6).map(m => m.cut).sort((a, b) => a[0] - b[0]);
      let z = 0;
      for (const [c0, c1] of cuts) { if (c0 > z + 1e-6) solids.push({ quad, z0: z, z1: c0, wall: e.i }); z = Math.max(z, c1); }
      if (z < C - 1e-6) solids.push({ quad, z0: z, z1: C, wall: e.i });
    }
    for (const m of mine) {
      const glazed = m.o.type === 'window' || isBalconyDoor(m.o, ops);
      if (!glazed || m.b - m.a < 1) continue;
      const mid = (t: number, k: number): Pt => [e.a[0] + e.d[0] * t - e.n[0] * k, e.a[1] + e.d[1] * t - e.n[1] * k];
      const z0 = m.o.type === 'window' ? m.cut[0] : 0, z1 = m.cut[1];
      panes.push({ quad: [mid(m.a, T / 2 - 1), mid(m.b, T / 2 - 1), mid(m.b, T / 2 + 1), mid(m.a, T / 2 + 1)], z0, z1, wall: e.i });
    }
  }
  return { solids, panes };
}
