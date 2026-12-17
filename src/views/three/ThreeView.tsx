import { useEffect, useMemo } from 'react';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { T, openingsFor, polyArea, shapeBBox } from '../../model';
import type { HomeRoom, Pt } from '../../model';
import { S, set, useStore } from '../../store/store';
import { Item3D } from './Item3D';
import { wallPieces, type Prism } from './walls3d';

/** Geometry for a plan-space footprint extruded upwards: shape (x, -y) extruded along z, then rotated so z is up. */
function prismGeometry(quad: Pt[], height: number) {
  const s = new THREE.Shape(quad.map(([x, y]) => new THREE.Vector2(x, -y)));
  return new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false });
}
const UP: [number, number, number] = [-Math.PI / 2, 0, 0];

function Floor({ rm }: { rm: HomeRoom }) {
  const geo = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape(rm.room.shape.map(([x, y]) => new THREE.Vector2(x, -y)))),
    [JSON.stringify(rm.room.shape)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} rotation={UP} receiveShadow><meshStandardMaterial color="#EDE4D6" roughness={1} side={THREE.DoubleSide} /></mesh>;
}

function Walls({ rm, key3d }: { rm: HomeRoom; key3d: string }) {
  const home = S().home;
  const { solids, panes } = useMemo(() => wallPieces(rm.room, openingsFor(home, rm)), [key3d]); // eslint-disable-line react-hooks/exhaustive-deps
  const geos = useMemo(() => solids.map((p: Prism) => ({ p, g: prismGeometry(p.quad, p.z1 - p.z0) })), [solids]);
  const glass = useMemo(() => panes.map(p => ({ p, g: prismGeometry(p.quad, p.z1 - p.z0) })), [panes]);
  useEffect(() => () => { geos.forEach(x => x.g.dispose()); glass.forEach(x => x.g.dispose()); }, [geos, glass]);
  return <>
    {geos.map(({ p, g }, i) => <mesh key={i} geometry={g} rotation={UP} position={[0, p.z0, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#F7F4EF" roughness={0.95} />
    </mesh>)}
    {glass.map(({ p, g }, i) => <mesh key={'g' + i} geometry={g} rotation={UP} position={[0, p.z0, 0]}>
      <meshStandardMaterial color="#CFE3EE" transparent opacity={0.35} roughness={0.1} metalness={0.1} depthWrite={false} />
    </mesh>)}
  </>;
}

function Rig({ center, size, fitKey }: { center: [number, number, number]; size: number; fitKey: string }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update: () => void } | null };
  useEffect(() => {
    // Far enough to see the whole footprint (fov 45°), looking down at roughly 50°.
    const dist = size * 1.25 + 250, dir = new THREE.Vector3(0.35, 1.05, 0.8).normalize();
    camera.position.set(center[0] + dir.x * dist, dir.y * dist, center[2] + dir.z * dist);
    camera.near = 1; camera.far = size * 20 + 5000; camera.updateProjectionMatrix();
    if (controls) { controls.target.set(center[0], 60, center[2]); controls.update(); }
    else camera.lookAt(center[0], 60, center[2]);
  }, [fitKey, controls]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function ThreeView() {
  useStore(s => s.tick);
  const s = S(), homeScope = s.view.scope === 'home';
  const rooms = homeScope ? s.home.rooms : [s.active];
  const bs = rooms.map(r => { const b = shapeBBox(r.room.shape); return { x0: r.x + b.x0 - T, y0: r.y + b.y0 - T, x1: r.x + b.x1 + T, y1: r.y + b.y1 + T }; });
  const b = { x0: Math.min(...bs.map(q => q.x0)), y0: Math.min(...bs.map(q => q.y0)), x1: Math.max(...bs.map(q => q.x1)), y1: Math.max(...bs.map(q => q.y1)) };
  const center: [number, number, number] = [(b.x0 + b.x1) / 2, 0, (b.y0 + b.y1) / 2], size = Math.max(b.x1 - b.x0, b.y1 - b.y0, 200);
  const fitKey = homeScope ? 'home' : 'room' + s.active.id;
  const homeKey = JSON.stringify(s.home.rooms.map(r => [r.x, r.y, r.room.shape, r.room.openings, r.room.ceiling]));

  const pick = (rm: HomeRoom, id: number) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return; // it was an orbit drag
    e.stopPropagation();
    if (S().view.scope === 'home') set({ homeSel: rm.id });
    else set({ selId: id });
  };
  const area = rooms.reduce((t, r) => t + Math.abs(polyArea(r.room.shape)), 0);

  return <>
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 45, near: 1, far: 20000, position: [0, 600, 800] }}>
      <color attach="background" args={['#F2EDE6']} />
      <hemisphereLight args={['#FFF8EE', '#D9CDBD', 0.9]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[center[0] + size, size * 1.6 + 300, center[2] + size * 0.6]} intensity={1.1} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} shadow-camera-far={size * 6 + 2000} />
      {rooms.map((rm, k) => (
        <group key={rm.id} position={[rm.x, k * 0.01, rm.y]}>
          <Floor rm={rm} />
          <Walls rm={rm} key3d={homeKey + rm.id} />
          {rm.items.map(it => <Item3D key={it.id} it={it} selected={homeScope ? false : it.id === s.selId} onPick={pick(rm, it.id)} />)}
        </group>
      ))}
      <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2 - 0.05} minDistance={50} maxDistance={size * 6 + 1000} />
      <Rig center={center} size={size} fitKey={fitKey} />
    </Canvas>
    <div className="hint">3D view · drag to orbit, scroll to zoom, right-drag to pan · {(area / 1e4).toFixed(1)} m² · click an item to select it</div>
  </>;
}
