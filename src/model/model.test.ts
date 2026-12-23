import { describe, expect, it } from 'vitest';
import {
  analyze, edgesOf, initialHome, isBalconyDoor, linkedOpenings, makeItem, migrateRoom, newRoom, normalizeShape,
  openingsFor, polyInPoly, polysOverlap, rayHit, SHAPE_PRESETS, wallNames, applyForm, formValues, normalizeHome,
  type Home, type HomeRoom, type LiveOpening, type Pt, type Room,
} from './index';

const sq = (x: number, y: number, s: number): Pt[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];

describe('geometry', () => {
  it('polyInPoly: inside, crossing and in the notch of an L-shaped room', () => {
    const room = SHAPE_PRESETS.rect(300, 300);
    expect(polyInPoly(sq(10, 10, 50), room)).toBe(true);
    expect(polyInPoly(sq(0, 0, 50), room)).toBe(true); // touching the walls is fine
    expect(polyInPoly(sq(280, 10, 50), room)).toBe(false);
    const L = SHAPE_PRESETS.L(300, 300); // notch at the top right
    expect(polyInPoly(sq(250, 20, 30), L)).toBe(false);
    expect(polyInPoly(sq(150, 100, 100), L)).toBe(false); // spans the inner corner
    expect(polyInPoly(sq(20, 200, 50), L)).toBe(true);
  });

  it('polysOverlap: overlapping, touching and nested polygons', () => {
    expect(polysOverlap(sq(0, 0, 100), sq(50, 50, 100))).toBe(true);
    expect(polysOverlap(sq(0, 0, 100), sq(100, 0, 100))).toBe(false);
    expect(polysOverlap(sq(0, 0, 100), sq(20, 20, 10))).toBe(true);
  });

  it('edges: clockwise shape has inward normals and named walls', () => {
    const E = edgesOf({ shape: SHAPE_PRESETS.rect(300, 200) });
    expect(E.map(e => e.L)).toEqual([300, 200, 300, 200]);
    expect(E[0].n[0]).toBeCloseTo(0); expect(E[0].n[1]).toBeCloseTo(1); // top wall points down into the room
    expect(wallNames({ shape: SHAPE_PRESETS.rect(300, 200) })).toEqual(['Top wall', 'Right wall', 'Bottom wall', 'Left wall']);
    expect(wallNames({ shape: SHAPE_PRESETS.L(300, 300) })).toEqual(['Top wall 1', 'Right wall 1', 'Top wall 2', 'Right wall 2', 'Bottom wall', 'Left wall']);
  });

  it('rayHit: distance to the nearest wall along a ray', () => {
    const R = { shape: SHAPE_PRESETS.rect(300, 300) };
    expect(rayHit(R, [100, 100], [1, 0])).toBeCloseTo(200);
    expect(rayHit(R, [100, 100], [0, -1])).toBeCloseTo(100);
    expect(rayHit({ shape: SHAPE_PRESETS.L(300, 300) }, [50, 50], [1, 0])).toBeCloseTo(115); // hits the notch wall at x = 165
  });
});

describe('migration', () => {
  const oldState = () => ({
    room: { w: 283, h: 448, ceiling: 263, door: { wall: 'top', pos: 195, w: 80, hinge: 'end', h: 211 }, win: { wall: 'bottom', pos: 50, w: 233, sill: 110, head: 240 }, grid: 5, showGrid: true, showClr: true, showDims: true },
    items: [{ id: 1, name: 'MALM bed 160', kind: 'bed', w: 175, d: 210, clr: 62, x: 178, y: 207.5, rot: 90, color: '#cdbbe9' }],
  });

  it('converts the old single-room state (door/win) into a home with shape + openings', () => {
    const home = initialHome(null, oldState());
    expect(home.rooms).toHaveLength(1);
    const R = home.rooms[0].room;
    expect(R.shape).toEqual([[0, 0], [283, 0], [283, 448], [0, 448]]);
    expect(R.door).toBeUndefined(); expect(R.win).toBeUndefined();
    expect(R.openings).toEqual([
      { id: 1, type: 'door', wall: 0, from: 'start', pos: 195, w: 80, hinge: 'end', swing: 'in', h: 211 },
      { id: 2, type: 'window', wall: 2, from: 'start', pos: 0, w: 233, sill: 110, head: 240 },
    ]);
    expect(home.rooms[0].items[0]).toMatchObject({ h: 100, z: 0 }); // heights filled in from the name
  });

  it('keeps an existing home and fixes a counter-clockwise shape', () => {
    const room = { shape: [[0, 0], [0, 200], [300, 200], [300, 0]], ceiling: 250, openings: [{ id: 3, type: 'window', wall: 0, from: 'start', pos: 50, w: 100 }], grid: 5, showGrid: true, showClr: true, showDims: true } as unknown as Room;
    const home = initialHome({ name: 'H', rooms: [{ id: 7, name: 'A', x: 0, y: 0, room, items: [] }] }, null);
    const R = home.rooms[0].room;
    expect(R.w).toBe(300); expect(R.h).toBe(200);
    // the window was on the left wall (x = 0, y 50..150); after reversing it is still there
    const o = R.openings[0], e = edgesOf(R)[o.wall];
    expect(e.a[0]).toBe(0); expect(e.b[0]).toBe(0);
    expect(o).toMatchObject({ sill: 110, head: 240, w: 100 });
  });

  it('normalizeShape keeps the bbox at the origin and shifts items and room position', () => {
    const rm = newRoom(1, 'A', 300, 300, 100, 100);
    rm.items.push(makeItem(1, { name: 'Box', kind: 'box', w: 10, d: 10, x: 50, y: 50 }));
    rm.room.shape = [[-20, 0], [300, 0], [300, 300], [-20, 300]];
    normalizeShape(rm);
    expect(rm.room.shape[0]).toEqual([0, 0]);
    expect(rm.x).toBe(80); expect(rm.items[0].x).toBe(70);
  });

  it('migrateRoom builds a shape from a bare rectangle', () => {
    const R = migrateRoom({ w: 200, h: 100, openings: [] } as unknown as Room);
    expect(R.shape).toEqual([[0, 0], [200, 0], [200, 100], [0, 100]]);
    expect(R.ceiling).toBe(263);
  });
});

describe('openings', () => {
  const twoRooms = (): Home => {
    const a = newRoom(1, 'Hall', 300, 300, 0, 0), b = newRoom(2, 'Study', 300, 300, 312, 0);
    a.room.openings = [{ id: 1, type: 'door', wall: 1, from: 'start', pos: 50, w: 80, hinge: 'start', swing: 'in', h: 211 }];
    b.room.openings = [];
    return { name: 'H', rooms: [a, b] };
  };

  it('a door on a shared wall shows up in the neighbour, mirrored', () => {
    const home = twoRooms();
    const L = linkedOpenings(home, home.rooms[1]);
    expect(L).toHaveLength(1);
    expect(L[0]).toMatchObject({ id: 'L1-1', type: 'door', wall: 3, w: 80, swing: 'out', hinge: 'end', fromRoom: 'Hall', linked: true });
    expect(L[0].t0).toBeCloseTo(170);
    expect(linkedOpenings(home, home.rooms[0])).toHaveLength(0);
  });

  it('no link when the rooms are apart or the opening is a window', () => {
    const home = twoRooms();
    home.rooms[1].x = 400;
    expect(linkedOpenings(home, home.rooms[1])).toHaveLength(0);
    const h2 = twoRooms(); h2.rooms[0].room.openings[0].type = 'window';
    expect(linkedOpenings(h2, h2.rooms[1])).toHaveLength(0);
  });

  it('detects a balcony door (door overlapping a window on the same wall)', () => {
    const ops: LiveOpening[] = [
      { id: 1, type: 'door', wall: 2, t0: 10, w: 90 },
      { id: 2, type: 'window', wall: 2, t0: 50, w: 120 },
      { id: 3, type: 'door', wall: 0, t0: 50, w: 80 },
    ];
    expect(isBalconyDoor(ops[0], ops)).toBe(true);
    expect(isBalconyDoor(ops[2], ops)).toBe(false);
    expect(isBalconyDoor({ ...ops[0], t0: 170 }, ops)).toBe(false);
  });
});

describe('analysis', () => {
  const room = (): { home: Home; rm: HomeRoom } => {
    const rm = newRoom(1, 'A', 300, 300, 0, 0); // door on the top wall, 20..100 cm, opening inward
    rm.room.openings.push({ id: 2, type: 'window', wall: 2, from: 'start', pos: 100, w: 100, sill: 90, head: 200 });
    return { home: { name: 'H', rooms: [rm] }, rm };
  };
  const item = (id: number, o: object) => makeItem(id, { name: `Item ${id}`, kind: 'box', w: 40, d: 40, h: 50, z: 0, x: 150, y: 150, ...o });

  it('flags overlapping items but not stacked ones', () => {
    const { home, rm } = room();
    rm.items.push(item(1, {}), item(2, { x: 170 }));
    let A = analyze(home, rm);
    expect(A.bad.has(1) && A.bad.has(2)).toBe(true);
    expect(A.msgs.some(m => m[1] === 'Item 1 overlaps Item 2')).toBe(true);
    rm.items[1].z = 50; // on top of item 1
    A = analyze(home, rm);
    expect(A.bad.size).toBe(0);
  });

  it('flags items in the door swing, but not rugs', () => {
    const { home, rm } = room();
    rm.items.push(item(1, { x: 60, y: 40, w: 30, d: 30 }), item(2, { kind: 'rug', x: 60, y: 40, w: 30, d: 30, h: 1 }));
    const A = analyze(home, rm);
    expect(A.bad.has(1)).toBe(true); expect(A.bad.has(2)).toBe(false);
    expect(A.msgs).toContainEqual(['bad', 'Item 1 blocks the door swing']);
  });

  it('warns about furniture covering a window, and items taller than the ceiling', () => {
    const { home, rm } = room();
    rm.items.push(item(1, { x: 150, y: 280, w: 60, d: 40, h: 120 }), item(2, { x: 60, y: 200, h: 280 }));
    const A = analyze(home, rm);
    expect(A.warn.has(1)).toBe(true);
    expect(A.msgs.some(m => m[0] === 'warn' && m[1].startsWith('Item 1 covers part of a window'))).toBe(true);
    expect(A.bad.has(2)).toBe(true);
    rm.items[0].h = 80; // below the sill
    expect(analyze(home, rm).warn.has(1)).toBe(false);
  });

  it('a door from a neighbouring room blocks furniture too', () => {
    const a = newRoom(1, 'Hall', 300, 300, 0, 0), b = newRoom(2, 'Study', 300, 300, 312, 0);
    a.room.openings = [{ id: 1, type: 'door', wall: 1, from: 'start', pos: 50, w: 80, hinge: 'start', swing: 'out', h: 211 }];
    b.room.openings = [];
    b.items.push(makeItem(1, { name: 'Chair', kind: 'box', w: 40, d: 40, h: 80, z: 0, x: 40, y: 90 }));
    const home = { name: 'H', rooms: [a, b] };
    expect(openingsFor(home, b)).toHaveLength(1);
    expect(analyze(home, b).msgs).toContainEqual(['bad', 'Chair blocks the door from Hall']);
  });
});

import { CATALOG as CAT2, makeItem as mk2 } from './catalog';
import { analyze as an2 } from './analysis';
describe('bathroom & sockets', () => {
  it('catalog has bathroom items and sockets with sensible heights', () => {
    const all = CAT2.flatMap(([, l]) => l).map(([name, w, d, kind]) => mk2(1, { name, w, d, kind }));
    const byName = (n: string) => all.find(i => i.name.startsWith(n))!;
    expect(byName('Bathtub 70×170')).toMatchObject({ w: 170, d: 70, h: 58, z: 0 });
    expect(byName('Corner shower')).toMatchObject({ w: 90, d: 90, h: 200 });
    expect(byName('Bathroom sink').z).toBe(67);
    expect(byName('Toilet tank')).toMatchObject({ h: 40, z: 40 });
    expect(byName('Toilet')).toMatchObject({ h: 40, z: 0 });
    expect(byName('Plug socket (double)')).toMatchObject({ kind: 'socket', h: 8, z: 30 });
  });
  it('a socket behind furniture is not a collision', () => {
    const rm = { id: 1, name: 'R', x: 0, y: 0, room: { shape: [[0, 0], [300, 0], [300, 300], [0, 300]], ceiling: 263, openings: [], grid: 5, showGrid: true, showClr: true, showDims: true, w: 300, h: 300 },
      items: [mk2(1, { name: 'Dresser', w: 80, d: 45, kind: 'storage', x: 150, y: 150 }), mk2(2, { name: 'Plug socket (single)', w: 8, d: 4, kind: 'socket', x: 150, y: 150 })] };
    const home = { name: 'H', rooms: [rm] };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(an2(home as any, rm as any).msgs.filter(m => /overlaps/.test(m[1]))).toEqual([]);
  });
});

describe('template items', () => {
  const couch = () => mk2(1, { name: 'Couch', kind: 'sofa', w: 1, d: 1, x: 200, y: 200, form: CAT2[0][1].find(e => e[7])![7] });
  const overlaps = (sofa: ReturnType<typeof couch>, x: number, y: number) => {
    const rm = newRoom(1, 'R', 500, 500, 0, 0);
    rm.items = [sofa, mk2(2, { name: 'Box', kind: 'box', w: 40, d: 40, x, y })];
    return analyze({ name: 'H', rooms: [rm] }, rm).msgs.some(m => /overlaps/.test(m[1]));
  };

  it('takes its footprint from the shape, not the given size', () => {
    expect(couch()).toMatchObject({ w: 303, d: 197, h: 84, z: 0 });
  });

  it('leaves the inside of a U shape free until the sofa bed is pulled out', () => {
    const sofa = couch();
    expect(overlaps(sofa, 200, 230)).toBe(false); // between the chaises
    expect(overlaps(sofa, 90, 230)).toBe(true); // on the left chaise
    applyForm(sofa, { ...sofa.form!.v, open: true });
    expect(overlaps(sofa, 200, 230)).toBe(true);
    expect(sofa).toMatchObject({ w: 303, d: 197 });
  });

  it('fills blank values with defaults and drops unknown templates from saved data', () => {
    expect(formValues('table', { width: '', depth: '80', shape: 'hexagon' })).toMatchObject({ width: 120, depth: 80, shape: 'rect' });
    const rm = newRoom(1, 'R', 300, 300, 0, 0);
    rm.items = [{ ...couch(), form: { t: 'nope', v: {} } }];
    const home = normalizeHome({ name: 'H', rooms: [rm], library: [{ id: 1, name: 'x', color: '#fff', clr: 0, form: { t: 'nope', v: {} } }] });
    expect(home.rooms[0].items[0].form).toBeUndefined();
    expect(home.library).toEqual([]);
  });
});
