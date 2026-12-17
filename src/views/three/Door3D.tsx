import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { T, edgeOf, isBalconyDoor } from '../../model';
import type { LiveOpening, Room } from '../../model';

const LEAF = 4; // door leaf thickness, cm

/** Plan (x, y) maps to three (x, z); a y-rotation of `a` maps local +x to (cos a, -sin a). */
const angleOf = (dx: number, dy: number) => Math.atan2(-dy, dx);

/** Hinge point (plan cm) and the leaf's y-rotation when closed and when opened 90° towards its swing side. */
export function doorPose(R: Room, o: LiveOpening) {
  const e = edgeOf(R, o.wall), start = o.hinge !== 'end', sg = start ? 1 : -1, nn = o.swing === 'out' ? -1 : 1;
  const th = start ? o.t0 : o.t0 + o.w;
  // Hinge on the wall face the door opens towards; the closed leaf sits just inside that face.
  const k = nn > 0 ? LEAF / 2 : -T - LEAF / 2;
  const hinge: [number, number] = [e.a[0] + e.d[0] * th + e.n[0] * k, e.a[1] + e.d[1] * th + e.n[1] * k];
  const closed = angleOf(sg * e.d[0], sg * e.d[1]);
  let delta = angleOf(nn * e.n[0], nn * e.n[1]) - closed;
  delta = Math.atan2(Math.sin(delta), Math.cos(delta)); // ±90°
  return { hinge, closed, open: closed + delta };
}

/**
 * A door leaf hinged on its wall. `open` swings it 90° towards its swing side (into this room,
 * or outward); the angle eases towards the target every frame, so toggling animates.
 */
export function Door3D({ R, o, ops, open, onToggle }: {
  R: Room; o: LiveOpening; ops: LiveOpening[]; open: boolean; onToggle: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const { hinge: [hx, hy], closed, open: opened } = doorPose(R, o);
  const target = open ? opened : closed;
  const g = useRef<THREE.Group>(null), cur = useRef(target);
  useFrame((_, dt) => {
    if (!g.current) return;
    const d = target - cur.current;
    cur.current = Math.abs(d) < 1e-3 ? target : cur.current + d * Math.min(1, dt * 5);
    g.current.rotation.y = cur.current;
  });
  const w = Math.max(10, o.w - 2), h = Math.max(50, (o.h ?? 211) - 1), glazed = isBalconyDoor(o, ops);
  return (
    <group ref={g} position={[hx, 0, hy]} rotation={[0, cur.current, 0]}>
      <mesh position={[w / 2, h / 2, 0]} onClick={onToggle} castShadow receiveShadow>
        <boxGeometry args={[w, h, LEAF]} />
        <meshStandardMaterial color={glazed ? '#E9E4DB' : '#E6DCCB'} roughness={0.7} />
      </mesh>
      {glazed && <mesh position={[w / 2, h / 2 + 8, 0]} onClick={onToggle}>
        <boxGeometry args={[w - 16, h - 40, LEAF + 0.4]} />
        <meshStandardMaterial color="#CFE3EE" transparent opacity={0.45} roughness={0.1} depthWrite={false} />
      </mesh>}
      {[1, -1].map(side => (
        <mesh key={side} position={[w - 8, 105, side * (LEAF / 2 + 1.5)]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1, 1, 12, 12]} />
          <meshStandardMaterial color="#8A857D" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/** Shared key for a door, so a connecting door is the same door in both rooms. */
export function doorKey(roomId: number, o: LiveOpening) {
  const m = typeof o.id === 'string' && /^L(\d+)-(\d+)$/.exec(o.id);
  return m ? `${m[1]}:${m[2]}` : `${roomId}:${o.id}`;
}
