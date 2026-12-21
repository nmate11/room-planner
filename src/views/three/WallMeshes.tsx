import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { edgesOf, openingsFor } from '../../model';
import type { Home, HomeRoom, Pt } from '../../model';
import { piecesForMode, wallFacesCamera, wallPieces, type WallMode3D } from './walls3d';

/** Opacity of a wall that's cut away (faded) in cutaway mode. */
export const GHOST = 0.12;
const UP: [number, number, number] = [-Math.PI / 2, 0, 0];

/** Geometry for a plan-space footprint extruded upwards: shape (x, -y) extruded along z, then rotated so z is up. */
export function prismGeometry(quad: Pt[], height: number) {
  const s = new THREE.Shape(quad.map(([x, y]) => new THREE.Vector2(x, -y)));
  return new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false });
}

/**
 * The walls of one room. Every wall has its own material so it can fade on its own: in cutaway mode,
 * walls between the camera and the room ease towards GHOST opacity each frame. `fade` receives the
 * current opacity per wall so door leaves on that wall can follow it.
 */
export function Walls3D({ home, rm, key3d, mode, fade }: { home: Home; rm: HomeRoom; key3d: string; mode: WallMode3D; fade: number[] }) {
  const edges = useMemo(() => edgesOf(rm.room), [key3d]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => wallPieces(rm.room, openingsFor(home, rm)), [key3d]); // eslint-disable-line react-hooks/exhaustive-deps
  const { solids, panes } = useMemo(() => piecesForMode(all, mode), [all, mode]);
  const n = edges.length;
  const mats = useMemo(() => Array.from({ length: n }, () => ({
    wall: new THREE.MeshStandardMaterial({ color: '#F7F4EF', roughness: 0.95, transparent: true }),
    glass: new THREE.MeshStandardMaterial({ color: '#CFE3EE', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }),
    line: new THREE.LineBasicMaterial({ color: '#7D776F', transparent: true, opacity: 0 }),
  })), [n]);
  const geos = useMemo(() => solids.map(p => { const g = prismGeometry(p.quad, p.z1 - p.z0); return { p, g, edges: new THREE.EdgesGeometry(g, 30) }; }), [solids]);
  const glass = useMemo(() => panes.map(p => ({ p, g: prismGeometry(p.quad, p.z1 - p.z0) })), [panes]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  useEffect(() => () => { geos.forEach(x => { x.g.dispose(); x.edges.dispose(); }); glass.forEach(x => x.g.dispose()); }, [geos, glass]);
  useEffect(() => () => mats.forEach(m => { m.wall.dispose(); m.glass.dispose(); m.line.dispose(); }), [mats]);
  useEffect(() => { fade.length = n; for (let i = 0; i < n; i++) fade[i] ??= 1; }, [n, fade]);

  useFrame(({ camera }, dt) => {
    const cx = camera.position.x - rm.x, cy = camera.position.z - rm.y, k = Math.min(1, dt * 8);
    for (let i = 0; i < n; i++) {
      const target = mode === 'cutaway' && wallFacesCamera(edges[i], cx, cy) ? GHOST : 1;
      const cur = fade[i] ?? 1, next = Math.abs(target - cur) < 1e-3 ? target : cur + (target - cur) * k;
      fade[i] = next;
      const m = mats[i];
      m.wall.opacity = next; m.wall.depthWrite = next > 0.95;
      m.glass.opacity = 0.35 * next;
      m.line.opacity = (1 - next) / (1 - GHOST) * 0.55;
    }
    geos.forEach(({ p }, j) => { const me = meshes.current[j]; if (me) me.castShadow = (fade[p.wall] ?? 1) > 0.5; });
  });

  // walls never take clicks, so items behind faded walls stay selectable
  const noRay = () => null;
  return <>
    {geos.map(({ p, g, edges: eg }, j) => (
      <group key={j} rotation={UP} position={[0, p.z0, 0]}>
        <mesh ref={el => { meshes.current[j] = el; }} geometry={g} material={mats[p.wall].wall} raycast={noRay} castShadow receiveShadow />
        <lineSegments geometry={eg} material={mats[p.wall].line} raycast={noRay} />
      </group>
    ))}
    {glass.map(({ p, g }, j) => <mesh key={'g' + j} geometry={g} rotation={UP} position={[0, p.z0, 0]} material={mats[p.wall].glass} raycast={noRay} />)}
    {mode === 'none' && <FloorOutline shape={rm.room.shape} />}
  </>;
}

function FloorOutline({ shape }: { shape: Pt[] }) {
  const line = useMemo(() => new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([...shape, shape[0]].map(([x, y]) => new THREE.Vector3(x, 1, y))),
    new THREE.LineBasicMaterial({ color: '#3B3733' })), [JSON.stringify(shape)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { line.geometry.dispose(); (line.material as THREE.Material).dispose(); }, [line]);
  return <primitive object={line} />;
}
