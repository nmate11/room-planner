import { T } from './catalog';
import { edgeOf, edgesOf } from './geometry';
import type { Home, HomeRoom, LiveOpening, Opening, Pt, Room } from './types';

/** Distance of the opening's start from the wall's start corner. */
export const opT0 = (R: Room, o: Opening) => { const e = edgesOf(R)[o.wall]; return e ? (o.from === 'end' ? e.L - o.pos - o.w : o.pos) : 0; };

export function clampOpenings(R: Room) {
  const E = edgesOf(R);
  for (const o of R.openings) {
    if (!E[o.wall]) o.wall = 0;
    const L = E[o.wall].L;
    o.w = Math.max(10, Math.min(o.w, L));
    o.pos = Math.max(0, Math.min(o.pos, L - o.w));
  }
}

export interface OpSnap { o: Opening; w: number; mid: Pt; hp: Pt }
export function opSnapshot(R: Room): OpSnap[] {
  const E = edgesOf(R);
  return R.openings.map(o => {
    const e = E[o.wall] || E[0], t0 = opT0(R, o), at = (t: number): Pt => [e.a[0] + e.d[0] * t, e.a[1] + e.d[1] * t];
    return { o, w: o.w, mid: at(t0 + o.w / 2), hp: at(o.hinge === 'end' ? t0 + o.w : t0) };
  });
}
/** After a shape edit, put every opening back on the wall nearest to where it was. */
export function reattachOpenings(R: Room, snap: OpSnap[]) {
  const E = edgesOf(R);
  for (const { o, w: w0, mid, hp } of snap) {
    let best: { dd: number; e: typeof E[number]; t: number } | null = null;
    for (const e of E) {
      const t = Math.max(0, Math.min(e.L, (mid[0] - e.a[0]) * e.d[0] + (mid[1] - e.a[1]) * e.d[1]));
      const dd = Math.hypot(mid[0] - e.a[0] - e.d[0] * t, mid[1] - e.a[1] - e.d[1] * t);
      if (!best || dd < best.dd - 1e-6) best = { dd, e, t };
    }
    if (!best) continue;
    const e = best.e, w = Math.min(w0, e.L), t0 = Math.max(0, Math.min(e.L - w, best.t - w / 2));
    o.wall = e.i; o.w = w; o.pos = o.from === 'end' ? e.L - t0 - w : t0;
    if (o.type === 'door') {
      const th = (hp[0] - e.a[0]) * e.d[0] + (hp[1] - e.a[1]) * e.d[1];
      o.hinge = Math.abs(th - t0) <= Math.abs(th - t0 - w) ? 'start' : 'end';
    }
  }
}
export function opDefaults<O extends Partial<Opening>>(o: O): O {
  o.from ||= 'start';
  if (o.type === 'door') { o.hinge ||= 'start'; o.swing ||= 'in'; o.h ??= 211; }
  else if (o.type === 'window') { o.sill ??= 110; o.head ??= 240; }
  else o.h ??= 211;
  return o;
}

function homeEdges(rm: HomeRoom) { return edgesOf(rm.room).map(e => ({ ...e, A: [(rm.x || 0) + e.a[0], (rm.y || 0) + e.a[1]] as Pt })); }

/** Doors/openings of neighbouring rooms that sit on a wall shared with this room. */
export function linkedOpenings(home: Home, rm: HomeRoom): LiveOpening[] {
  const out: LiveOpening[] = [], mine = homeEdges(rm);
  for (const o of home.rooms) {
    if (o === rm || o.id === rm.id) continue;
    const theirs = homeEdges(o);
    for (const op of o.room.openings) {
      if (op.type === 'window') continue;
      const e = theirs[op.wall]; if (!e) continue;
      const t0 = opT0(o.room, op), P0: Pt = [e.A[0] + e.d[0] * t0, e.A[1] + e.d[1] * t0], P1: Pt = [P0[0] + e.d[0] * op.w, P0[1] + e.d[1] * op.w];
      for (const f of mine) {
        if (f.n[0] * e.n[0] + f.n[1] * e.n[1] > -0.99) continue;
        const gap = -((f.A[0] - e.A[0]) * e.n[0] + (f.A[1] - e.A[1]) * e.n[1]);
        if (gap < -2 || gap > T + 6) continue;
        const pr = (P: Pt) => (P[0] - f.A[0]) * f.d[0] + (P[1] - f.A[1]) * f.d[1];
        let a = pr(P0), b = pr(P1); if (a > b) [a, b] = [b, a];
        a = Math.max(0, a); b = Math.min(f.L, b);
        if (b - a < 10) continue;
        const lk: LiveOpening = { id: `L${o.id}-${op.id}`, type: op.type, wall: f.i, t0: a, w: b - a, h: op.h, linked: true, fromRoom: o.name };
        if (op.type === 'door') {
          const th = pr(op.hinge === 'end' ? P1 : P0);
          lk.hinge = Math.abs(th - a) <= Math.abs(th - b) ? 'start' : 'end';
          lk.swing = op.swing === 'out' ? 'in' : 'out';
        }
        out.push(lk);
      }
    }
  }
  return out;
}

/** A door that overlaps a window on the same wall is drawn as a glazed balcony door. */
export function isBalconyDoor(o: LiveOpening, ops: LiveOpening[]) {
  return o.type === 'door' && ops.some(w => w.type === 'window' && w.wall === o.wall && w.t0 < o.t0 + o.w - 1 && o.t0 < w.t0 + w.w - 1);
}
/** A window fully covered by a balcony door (its label is omitted). */
export function isCoveredWindow(o: LiveOpening, ops: LiveOpening[]) {
  return o.type === 'window' && ops.some(d => isBalconyDoor(d, ops) && d.wall === o.wall && d.t0 <= o.t0 + 1 && d.t0 + d.w >= o.t0 + o.w - 1);
}
/** All openings of a room (own ones resolved to t0, plus linked ones from neighbours). */
export function openingsFor(home: Home, rm: HomeRoom): LiveOpening[] {
  const R = rm.room;
  return R.openings.map(o => ({ ...o, t0: opT0(R, o) }) as LiveOpening).concat(linkedOpenings(home, rm));
}
/** Name of the room that a door/opening of rm leads into, if any. */
export function neighbourOf(home: Home, rm: HomeRoom, op: { id: number | string }): string | null {
  const id = `L${rm.id}-${op.id}`;
  return home.rooms.find(o => o !== rm && o.id !== rm.id && linkedOpenings(home, o).some(l => l.id === id))?.name || null;
}
export function doorSector(R: Room, o: LiveOpening) {
  const e = edgeOf(R, o.wall), start = o.hinge !== 'end', th = start ? o.t0 : o.t0 + o.w, sg = start ? 1 : -1, nn = o.swing === 'out' ? -1 : 1;
  const P = (t: number, k: number): Pt => [e.a[0] + e.d[0] * t + e.n[0] * k, e.a[1] + e.d[1] * t + e.n[1] * k];
  const arc: Pt[] = [];
  for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 2; arc.push(P(th + sg * o.w * Math.cos(a), nn * o.w * Math.sin(a))); }
  const hinge = P(th, 0);
  return { hinge, arc, sector: [hinge, ...arc], inward: nn > 0 };
}
