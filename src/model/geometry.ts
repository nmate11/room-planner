import { T } from './catalog';
import { formParts } from './forms';
import type { Edge, Item, Pt, Room } from './types';

export const rad = (a: number) => a * Math.PI / 180;

// ---------- polygons (room shape: corners clockwise on screen, so the inward normal is (-dy, dx)) ----------
export function polyArea(S: Pt[]): number {
  let a = 0;
  for (let i = 0; i < S.length; i++) { const p = S[i], q = S[(i + 1) % S.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
export interface BBox { x0: number; y0: number; x1: number; y1: number }
export function shapeBBox(S: Pt[]): BBox {
  const xs = S.map(p => p[0]), ys = S.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
export function edgesOf(R: Pick<Room, 'shape'>): Edge[] {
  const S = R.shape;
  return S.map((a, i) => {
    const b = S[(i + 1) % S.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return { i, a, b, L, d: [dx / L, dy / L] as Pt, n: [-dy / L, dx / L] as Pt };
  });
}
export const isRect = (R: Pick<Room, 'shape'>) => R.shape.length === 4 && edgesOf(R).every(e => Math.abs(e.d[0]) < 1e-9 || Math.abs(e.d[1]) < 1e-9);
export function updateBBox(R: Room) { const b = shapeBBox(R.shape); R.w = b.x1 - b.x0; R.h = b.y1 - b.y0; }

export function inPoly(S: Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = S.length - 1; i < S.length; j = i++) {
    const [xi, yi] = S[i], [xj, yj] = S[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Proper crossing of two segments; touching does not count. */
export function segX(p1: Pt, p2: Pt, p3: Pt, p4: Pt): boolean {
  const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
  const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
  return t > 1e-3 && t < 1 - 1e-3 && u > 1e-3 && u < 1 - 1e-3;
}
export function shrinkPoly(P: Pt[], k: number): Pt[] {
  const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length;
  return P.map(([x, y]) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x - dx / l * k, y - dy / l * k] as Pt; });
}
/** Is polygon P (slightly shrunk) fully inside polygon S? */
export function polyInPoly(P: Pt[], S: Pt[]): boolean {
  const Q = shrinkPoly(P, 0.5);
  if (Q.some(([x, y]) => !inPoly(S, x, y))) return false;
  for (let i = 0; i < Q.length; i++) for (let j = 0; j < S.length; j++) if (segX(Q[i], Q[(i + 1) % Q.length], S[j], S[(j + 1) % S.length])) return false;
  return true;
}
export function polysOverlap(A: Pt[], B: Pt[]): boolean {
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (segX(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true;
  return shrinkPoly(A, 1).some(p => inPoly(B, p[0], p[1])) || shrinkPoly(B, 1).some(p => inPoly(A, p[0], p[1]));
}
/** Area centroid, or the nearest grid point inside the polygon when the centroid lies outside (L/U shapes). */
export function centroid(S: Pt[]): Pt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < S.length; i++) { const p = S[i], q = S[(i + 1) % S.length], c = p[0] * q[1] - q[0] * p[1]; a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; }
  const c: Pt = a ? [cx / (3 * a), cy / (3 * a)] : S[0];
  if (inPoly(S, c[0], c[1])) return c;
  const b = shapeBBox(S); let best: { d: number; p: Pt } | null = null;
  for (let x = b.x0 + 10; x < b.x1; x += 10) for (let y = b.y0 + 10; y < b.y1; y += 10) if (inPoly(S, x, y)) {
    const d = Math.hypot(x - c[0], y - c[1]); if (!best || d < best.d) best = { d, p: [x, y] };
  }
  return best ? best.p : c;
}

// ---------- items ----------
export function localToWorld(it: Pick<Item, 'x' | 'y' | 'rot'>, pts: Pt[]): Pt[] {
  const c = Math.cos(rad(it.rot)), s = Math.sin(rad(it.rot));
  return pts.map(([x, y]) => [it.x + x * c - y * s, it.y + x * s + y * c] as Pt);
}
export const rectPts = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const itemPoly = (it: Pick<Item, 'x' | 'y' | 'rot' | 'w' | 'd'>) => localToWorld(it, rectPts(-it.w / 2, -it.d / 2, it.w / 2, it.d / 2));
/** Access (clearance) zone in item-local coordinates. */
export function clrLocal(it: Item): Pt[] | null {
  if (!(it.clr > 0)) return null;
  const side = it.clrSide || 'front', c = it.clr;
  const L = Math.min(it.clrLen || 1e9, side === 'left' || side === 'right' ? it.d : it.w);
  if (side === 'left') return rectPts(-it.w / 2 - c, -L / 2, -it.w / 2, L / 2);
  if (side === 'right') return rectPts(it.w / 2, -L / 2, it.w / 2 + c, L / 2);
  if (side === 'back') return rectPts(-L / 2, -it.d / 2 - c, L / 2, -it.d / 2);
  return rectPts(-L / 2, it.d / 2, L / 2, it.d / 2 + c);
}
export const clrPoly = (it: Item) => { const p = clrLocal(it); return p ? localToWorld(it, p) : null; };
export interface ItemVol { P: Pt[]; z0: number; z1: number }
/** An item's solid volumes in world coordinates: one box for plain items, several for template items. */
export function itemVols(it: Item): ItemVol[] {
  const parts = formParts(it)?.filter(p => !p.deco);
  if (!parts) return [{ P: itemPoly(it), z0: it.z, z1: it.z + it.h }];
  return parts.map(p => {
    const rx = (p.x1 - p.x0) / 2, ry = (p.y1 - p.y0) / 2;
    const local = p.round
      ? Array.from({ length: 16 }, (_, i): Pt => [p.x0 + rx + rx * Math.cos(i * Math.PI / 8), p.y0 + ry + ry * Math.sin(i * Math.PI / 8)])
      : rectPts(p.x0, p.y0, p.x1, p.y1);
    return { P: localToWorld(it, local), z0: it.z + p.z0, z1: it.z + p.z1 };
  });
}
/** Do any volumes of two items collide? */
export const volsOverlap = (A: ItemVol[], B: ItemVol[]) =>
  A.some(a => B.some(b => a.z0 < b.z1 - 0.5 && b.z0 < a.z1 - 0.5 && overlap(a.P, b.P)));
/** Floor area covered by an item (L/U-shaped items cover less than w × d). */
export function footprintArea(it: Item): number {
  const P = formParts(it)?.filter(p => !p.deco && !p.sleeper);
  if (!P) return it.w * it.d;
  if (P.length === 1 && P[0].round) return Math.PI / 4 * it.w * it.d;
  const xs = [...new Set(P.flatMap(p => [p.x0, p.x1]))].sort((a, b) => a - b), ys = [...new Set(P.flatMap(p => [p.y0, p.y1]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const x = (xs[i] + xs[i - 1]) / 2, y = (ys[j] + ys[j - 1]) / 2;
    if (P.some(p => x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1)) area += (xs[i] - xs[i - 1]) * (ys[j] - ys[j - 1]);
  }
  return area;
}
export function halfExt(it: Pick<Item, 'rot' | 'w' | 'd'>) {
  const c = Math.abs(Math.cos(rad(it.rot))), s = Math.abs(Math.sin(rad(it.rot)));
  return { hx: (it.w * c + it.d * s) / 2, hy: (it.w * s + it.d * c) / 2 };
}
export function aabb(it: Pick<Item, 'x' | 'y' | 'rot' | 'w' | 'd'>): BBox {
  const { hx, hy } = halfExt(it);
  return { x0: it.x - hx, y0: it.y - hy, x1: it.x + hx, y1: it.y + hy };
}
/** SAT test for convex polygons; touching does not count. */
export function overlap(A: Pt[], B: Pt[]): boolean {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
    const nx = y1 - y2, ny = x2 - x1, len = Math.hypot(nx, ny) || 1;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of A) { const p = (x * nx + y * ny) / len; a0 = Math.min(a0, p); a1 = Math.max(a1, p); }
    for (const [x, y] of B) { const p = (x * nx + y * ny) / len; b0 = Math.min(b0, p); b1 = Math.max(b1, p); }
    if (a1 <= b0 + 0.5 || b1 <= a0 + 0.5) return false;
  }
  return true;
}
/** Do two items overlap vertically (height ranges)? */
export const vOver = (a: Pick<Item, 'z' | 'h'>, b: Pick<Item, 'z' | 'h'>) => a.z < b.z + b.h - 0.5 && b.z < a.z + a.h - 0.5;

/** Distance from p along dir to the nearest wall of the room. */
export function rayHit(R: Pick<Room, 'shape'>, p: Pt, dir: Pt): number {
  let best = Infinity;
  for (const e of edgesOf(R)) {
    const ex = e.b[0] - e.a[0], ey = e.b[1] - e.a[1], den = dir[0] * ey - dir[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const qx = e.a[0] - p[0], qy = e.a[1] - p[1], s = (qx * ey - qy * ex) / den, t = (qx * dir[1] - qy * dir[0]) / den;
    if (s > 0.01 && t >= -1e-6 && t <= 1 + 1e-6) best = Math.min(best, s);
  }
  return best;
}

// ---------- walls (edges) / elevation geometry ----------
export function edgeOf(R: Pick<Room, 'shape'>, w: number): Edge {
  const E = edgesOf(R);
  return E[Math.max(0, Math.min(E.length - 1, +w || 0))];
}
/** u = position along the wall as seen from inside the room facing it (0 = your left) */
export function uOf(R: Room, w: number, x: number, y: number) { const e = edgeOf(R, w); return (x - e.a[0]) * e.d[0] + (y - e.a[1]) * e.d[1]; }
/** n = distance into the room from the wall */
export function nOf(R: Room, w: number, x: number, y: number) { const e = edgeOf(R, w); return (x - e.a[0]) * e.n[0] + (y - e.a[1]) * e.n[1]; }
export function wallPoint(R: Room, w: number, t: number, off = 0): Pt {
  const e = edgeOf(R, w);
  return [e.a[0] + e.d[0] * t + e.n[0] * off, e.a[1] + e.d[1] * t + e.n[1] * off];
}
export function wallSpan(R: Room, it: Item, w: number) { return polySpan(R, itemPoly(it), w); }
export function polySpan(R: Room, P: Pt[], w: number) {
  const us = P.map(p => uOf(R, w, p[0], p[1])), ns = P.map(p => nOf(R, w, p[0], p[1]));
  return { u0: Math.min(...us), u1: Math.max(...us), dist: Math.min(...ns) };
}
export function faceOf(R: Room, it: Item, w: number): 'front' | 'back' | 'side' {
  const e = edgeOf(R, w), r = rad(it.rot), dot = -Math.sin(r) * e.n[0] + Math.cos(r) * e.n[1];
  return dot > 0.7 ? 'front' : dot < -0.7 ? 'back' : 'side';
}
/** Rotation that makes an item's front face into the room from wall w. */
export const faceRoomRot = (R: Room, w: number) => { const e = edgeOf(R, w); return ((Math.round(Math.atan2(-e.n[0], e.n[1]) * 180 / Math.PI) % 360) + 360) % 360; };
export function wallNames(R: Pick<Room, 'shape'>): string[] {
  const E = edgesOf(R);
  const dir = (e: Edge) => Math.abs(e.n[0]) < .05 ? (e.n[1] > 0 ? 'Top' : 'Bottom') : Math.abs(e.n[1]) < .05 ? (e.n[0] > 0 ? 'Left' : 'Right') : 'Angled';
  const base = E.map(dir), cnt: Record<string, number> = {}, seen: Record<string, number> = {};
  base.forEach(b => cnt[b] = (cnt[b] || 0) + 1);
  return base.map(b => cnt[b] > 1 ? `${b} wall ${(seen[b] = (seen[b] || 0) + 1)}` : `${b} wall`);
}

/** Outward miter offset of every corner by the wall thickness (for drawing walls outside the room). */
export function outerCorners(S: Pt[], t = T): Pt[] {
  const E = edgesOf({ shape: S }), n = S.length;
  return S.map((v, i) => {
    const n1 = E[(i + n - 1) % n].n, n2 = E[i].n, k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    if (k < 0.05) return [v[0] - n2[0] * t, v[1] - n2[1] * t] as Pt;
    return [v[0] - t * (n1[0] + n2[0]) / k, v[1] - t * (n1[1] + n2[1]) / k] as Pt;
  });
}
