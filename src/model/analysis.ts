import { clrPoly, footprintArea, itemVols, overlap, polyArea, polyInPoly, polySpan, polysOverlap, volsOverlap } from './geometry';
import { doorSector, openingsFor } from './openings';
import type { Home, HomeRoom, Pt } from './types';
import { f1 } from './format';

export type Msg = ['bad' | 'warn', string];
export interface Analysis { bad: Set<number>; warn: Set<number>; msgs: Msg[]; area: number; used: number }

/** Check a room: items outside, door swings, ceiling, windows covered, collisions, access zones. */
export function analyze(home: Home, rm: HomeRoom): Analysis {
  const R = rm.room, bad = new Set<number>(), warn = new Set<number>(), msgs: Msg[] = [];
  const outside = (P: Pt[]) => !polyInPoly(P, R.shape);
  const ops = openingsFor(home, rm);
  const doors = ops.filter(o => o.type === 'door' && o.swing !== 'out').map(o => ({ o, S: doorSector(R, o).sector }));
  const wins = ops.filter(o => o.type === 'window');
  const solids = rm.items.filter(i => i.kind !== 'rug' && i.kind !== 'socket');
  const vols = new Map(rm.items.map(it => [it, itemVols(it)]));
  for (const it of rm.items) {
    const V = vols.get(it)!;
    if (V.some(v => outside(v.P))) { bad.add(it.id); msgs.push(['bad', `${it.name} sticks out of the room`]); }
    const dHit = it.kind !== 'rug' && it.kind !== 'socket' && doors.find(d => V.some(v => v.z0 < (d.o.h ?? 211) && overlap(v.P, d.S)));
    if (dHit) { bad.add(it.id); msgs.push(['bad', `${it.name} blocks the ${dHit.o.linked ? `door from ${dHit.o.fromRoom}` : 'door swing'}`]); }
    if (it.z + it.h > R.ceiling + 0.5) { bad.add(it.id); msgs.push(['bad', `${it.name} is taller than the ceiling (top at ${f1(it.z + it.h)} cm, ceiling ${R.ceiling} cm)`]); }
    for (const wo of it.kind === 'rug' || it.kind === 'socket' ? [] : wins) {
      const sill = wo.sill ?? 110, head = wo.head ?? 240;
      const covers = V.some(v => {
        const ws = polySpan(R, v.P, wo.wall);
        return ws.dist > -1 && ws.dist < 40 && ws.u0 < wo.t0 + wo.w - 0.5 && ws.u1 > wo.t0 + 0.5 && v.z0 < head && v.z1 > sill + 0.5;
      });
      if (covers) {
        warn.add(it.id); msgs.push(['warn', `${it.name} covers part of a window (top at ${f1(it.z + it.h)} cm, sill at ${sill} cm)`]); break;
      }
    }
  }
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    if (volsOverlap(vols.get(solids[i])!, vols.get(solids[j])!)) {
      bad.add(solids[i].id); bad.add(solids[j].id); msgs.push(['bad', `${solids[i].name} overlaps ${solids[j].name}`]);
    }
  }
  for (const a of solids) {
    const C = clrPoly(a); if (!C) continue;
    if (outside(C)) { warn.add(a.id); msgs.push(['warn', `${a.name}: its access zone runs into a wall (rotate it or switch side)`]); continue; }
    for (const b of solids) if (b !== a && b.kind !== 'chair' && b.z < 100 && vols.get(b)!.some(v => overlap(C, v.P))) {
      warn.add(a.id); msgs.push(['warn', `${a.name}: ${b.name} is in its ${a.clr} cm ${a.kind === 'bed' ? 'storage-box pull-out' : 'access'} zone`]);
    }
  }
  const area = Math.abs(polyArea(R.shape)), used = solids.filter(i => i.z < 1 && i.kind !== 'wall').reduce((s, i) => s + footprintArea(i), 0);
  return { bad, warn, msgs, area, used };
}

export const homeShape = (r: HomeRoom): Pt[] => r.room.shape.map(([x, y]) => [r.x + x, r.y + y]);

/** Rooms that overlap each other in the whole-home plan. */
export function homeIssues(home: Home): string[] {
  const msgs: string[] = [], rs = home.rooms;
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (polysOverlap(homeShape(rs[i]), homeShape(rs[j]))) msgs.push(`${rs[i].name} overlaps ${rs[j].name}`);
  return msgs;
}

