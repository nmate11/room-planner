import { describe, expect, it } from 'vitest';
import { doorPose } from './Door3D';
import type { LiveOpening, Room } from '../../model';

const room = { shape: [[0, 0], [300, 0], [300, 400], [0, 400]] } as unknown as Room;
const door = (o: Partial<LiveOpening>): LiveOpening => ({ id: 1, type: 'door', wall: 0, t0: 50, w: 80, hinge: 'start', swing: 'in', ...o });
// direction of the leaf in plan coordinates for a three.js y-rotation
const dir = (a: number) => [Math.round(Math.cos(a)) + 0, Math.round(-Math.sin(a)) + 0];

describe('doorPose', () => {
  it('closed leaf lies along the wall from the hinge, open leaf points into the room', () => {
    const p = doorPose(room, door({}));
    expect(p.hinge[0]).toBeCloseTo(50);
    expect(dir(p.closed)).toEqual([1, 0]);
    expect(dir(p.open)).toEqual([0, 1]);
  });
  it('right-hinged doors close towards the start corner', () => {
    const p = doorPose(room, door({ hinge: 'end' }));
    expect(p.hinge[0]).toBeCloseTo(130);
    expect(dir(p.closed)).toEqual([-1, 0]);
  });
  it('outward doors open out of the room, hinged on the outer face', () => {
    const p = doorPose(room, door({ swing: 'out' }));
    expect(p.hinge[1]).toBeLessThan(-12);
    expect(dir(p.open)).toEqual([0, -1]);
  });
});
