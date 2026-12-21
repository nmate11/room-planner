import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { T, openingsFor, polyArea, shapeBBox } from '../../model';
import type { HomeRoom } from '../../model';
import { S, set, setView, useStore } from '../../store/store';
import { Item3D } from './Item3D';
import { Door3D, doorKey } from './Door3D';
import { Walls3D, GHOST } from './WallMeshes';
import type { WallMode3D } from './walls3d';

const UP: [number, number, number] = [-Math.PI / 2, 0, 0];

function Floor({ rm }: { rm: HomeRoom }) {
  const geo = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape(rm.room.shape.map(([x, y]) => new THREE.Vector2(x, -y)))),
    [JSON.stringify(rm.room.shape)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} rotation={UP} receiveShadow><meshStandardMaterial color="#EDE4D6" roughness={1} side={THREE.DoubleSide} /></mesh>;
}

/** With ?debug3d in the URL, expose the scene for scripted checks. */
function DebugHook() {
  const scene = useThree(st => st.scene);
  useEffect(() => { if (/[?&]debug3d\b/.test(location.search)) (window as unknown as { __scene3d?: THREE.Scene }).__scene3d = scene; }, [scene]);
  return null;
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
  // Doors: the owning room draws its leaf; in a single room, connecting doors from neighbours are drawn too.
  const [openDoors, setOpenDoors] = useState<Set<string>>(() => new Set());
  const doors = rooms.flatMap(rm => {
    const ops = openingsFor(s.home, rm);
    return ops.filter(o => o.type === 'door' && (!o.linked || !homeScope)).map(o => ({ rm, o, ops, key: doorKey(rm.id, o) }));
  });
  const toggle = (key: string) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return;
    e.stopPropagation();
    setOpenDoors(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  };
  const allOpen = doors.length > 0 && doors.every(d => openDoors.has(d.key));
  // Walls: cutaway (default) fades walls between the camera and the room; per-room fade state is shared with door leaves.
  const mode: WallMode3D = s.view.walls3d ?? 'cutaway';
  const fades = useRef(new Map<number, number[]>()).current;
  const fadeOf = (id: number) => { let f = fades.get(id); if (!f) fades.set(id, f = []); return f; };
  const doorAlpha = (rm: HomeRoom, wall: number) => mode === 'low' || mode === 'none' ? () => 0.3 : () => {
    const f = fadeOf(rm.id)[wall] ?? 1; return f >= 0.999 ? 1 : Math.max(GHOST, f);
  };
  const MODES: [WallMode3D, string][] = [['full', 'Full walls'], ['cutaway', 'Cutaway'], ['low', 'Low walls'], ['none', 'No walls']];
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
          <Walls3D home={s.home} rm={rm} key3d={homeKey + rm.id} mode={mode} fade={fadeOf(rm.id)} />
          {doors.filter(d => d.rm === rm).map(d => <Door3D key={d.key} R={rm.room} o={d.o} ops={d.ops} open={openDoors.has(d.key)} onToggle={toggle(d.key)} opacity={doorAlpha(rm, d.o.wall)} />)}
          {rm.items.map(it => <Item3D key={it.id} it={it} selected={homeScope ? false : it.id === s.selId} onPick={pick(rm, it.id)} />)}
        </group>
      ))}
      <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2 - 0.05} minDistance={50} maxDistance={size * 6 + 1000} />
      <DebugHook />
      <Rig center={center} size={size} fitKey={fitKey} />
    </Canvas>
    <div className="doorCtl">
      <span className="seg" title="How walls are shown">{MODES.map(([m, label]) =>
        <button key={m} className={m === mode ? 'on' : ''} onClick={() => setView({ walls3d: m })}>{label}</button>)}</span>
      {doors.length > 0 && <button onClick={() => setOpenDoors(allOpen ? new Set() : new Set(doors.map(d => d.key)))}>{allOpen ? 'Close all doors' : 'Open all doors'}</button>}
    </div>
    <div className="hint">3D view · drag to orbit, scroll to zoom, right-drag to pan · click a door to open or close it ·{mode === 'cutaway' ? ' walls facing you fade ·' : ''} {(area / 1e4).toFixed(1)} m²</div>
  </>;
}
