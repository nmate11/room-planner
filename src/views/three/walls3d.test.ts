import { describe, expect, it } from 'vitest';
import { newRoom, openingsFor, type Home } from '../../model';
import { wallPieces } from './walls3d';

describe('3D wall pieces', () => {
  it('a plain room has one full-height prism per wall, mitred outside the room', () => {
    const rm = newRoom(1, 'A', 300, 200, 0, 0);
    rm.room.openings = [];
    const { solids, panes } = wallPieces(rm.room, []);
    expect(solids).toHaveLength(4);
    expect(panes).toHaveLength(0);
    expect(solids.every(p => p.z0 === 0 && p.z1 === 263)).toBe(true);
    expect(solids[0].quad).toEqual([[0, 0], [300, 0], [312, -12], [-12, -12]]); // top wall, outer corners mitred
  });

  it('cuts doors to door height and windows between sill and head, with glass panes', () => {
    const rm = newRoom(1, 'A', 300, 200, 0, 0);
    rm.room.openings = [
      { id: 1, type: 'door', wall: 0, from: 'start', pos: 20, w: 80, hinge: 'start', swing: 'in', h: 211 },
      { id: 2, type: 'window', wall: 2, from: 'start', pos: 100, w: 100, sill: 90, head: 220 },
    ];
    const home: Home = { name: 'H', rooms: [rm] };
    const { solids, panes } = wallPieces(rm.room, openingsFor(home, rm));
    const top = solids.filter(p => p.quad[0][1] === 0 && p.quad[1][1] === 0);
    // top wall: solid 0..20, above the door 20..100, solid 100..300
    expect(top.map(p => [p.quad[0][0], p.quad[1][0], p.z0, p.z1])).toEqual([[0, 20, 0, 263], [20, 100, 211, 263], [100, 300, 0, 263]]);
    const win = solids.filter(p => p.z0 === 0 && p.z1 === 90);
    expect(win).toHaveLength(1); // below the sill
    expect(solids.some(p => p.z0 === 220 && p.z1 === 263)).toBe(true); // above the head
    expect(panes).toHaveLength(1);
    expect([panes[0].z0, panes[0].z1]).toEqual([90, 220]);
  });

  it('cuts a connecting door from the neighbouring room too', () => {
    const a = newRoom(1, 'A', 300, 300, 0, 0), b = newRoom(2, 'B', 200, 300, 312, 0);
    a.room.openings = [{ id: 1, type: 'door', wall: 1, from: 'start', pos: 100, w: 80, hinge: 'start', swing: 'in', h: 211 }];
    b.room.openings = [];
    const home: Home = { name: 'H', rooms: [a, b] };
    const { solids } = wallPieces(b.room, openingsFor(home, b));
    expect(solids.some(p => p.z0 === 211)).toBe(true);
  });
});

import { wallFacesCamera, piecesForMode, LOW_WALL } from './walls3d';
import { edgesOf as edges2 } from '../../model';
describe('cutaway walls', () => {
  const R = { shape: [[0, 0], [300, 0], [300, 400], [0, 400]] } as never;
  const E = edges2(R); // top, right, bottom, left — normals point into the room
  const facing = (cx: number, cy: number) => E.filter(e => wallFacesCamera(e, cx, cy)).map(e => e.i);
  it('fades only the walls between the camera and the room', () => {
    expect(facing(150, -500)).toEqual([0]);          // camera in front of the top wall
    expect(facing(800, 900)).toEqual([1, 2]);        // corner view: right + bottom walls
    expect(facing(150, 200)).toEqual([]);            // above the room
  });
  it('low walls are capped and lose their glass; no walls removes everything', () => {
    const p = { solids: [{ quad: [], z0: 0, z1: 263, wall: 0 }, { quad: [], z0: 240, z1: 263, wall: 1 }], panes: [{ quad: [], z0: 110, z1: 240, wall: 2 }] };
    expect(piecesForMode(p as never, 'low')).toEqual({ solids: [{ quad: [], z0: 0, z1: LOW_WALL, wall: 0 }], panes: [] });
    expect(piecesForMode(p as never, 'none')).toEqual({ solids: [], panes: [] });
  });
});
