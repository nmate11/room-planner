import type { ThreeEvent } from '@react-three/fiber';
import { formParts, partFill, rad } from '../../model';
import type { Item } from '../../model';

/**
 * One piece of furniture in the 3D view, at its plan position (x, y), rotation and mounting height (z).
 * Units are centimetres; plan y maps to three.js z, and heights go up along three.js y.
 */
export function Item3D({ it, selected, onPick }: { it: Item; selected: boolean; onPick?: (e: ThreeEvent<MouseEvent>) => void }) {
  const rug = it.kind === 'rug', h = rug ? Math.max(0.8, Math.min(it.h, 2)) : Math.max(1, it.h);
  const round = it.kind === 'round' || (rug && /round/i.test(it.name));
  const shower = it.kind === 'bath' && /shower/i.test(it.name);
  // TODO(glTF): when `it.model` is set, load it with drei's useGLTF(it.model.url) inside <Suspense>,
  // scale it by it.model.scale (or fit it to w × d × h) and render <primitive object={scene.clone()} /> here
  // instead of the box below, keeping the same position/rotation and the onClick handler.
  const parts = formParts(it);
  if (parts) return (
    <group position={[it.x, it.z, it.y]} rotation={[0, -rad(it.rot), 0]}>
      {parts.map((p, i) => (
        <mesh key={i} onClick={onPick} position={[(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, (p.y0 + p.y1) / 2]}
          scale={[p.x1 - p.x0, p.z1 - p.z0, p.y1 - p.y0]} castShadow={!rug && !p.deco} receiveShadow>
          {p.round
            ? <cylinderGeometry args={[0.5, 0.5, 1, 32]} />
            : <boxGeometry args={[1, 1, 1]} />}
          <meshStandardMaterial color={partFill(it, p)} metalness={0} roughness={0.85}
            emissive={selected ? '#B7794F' : '#000000'} emissiveIntensity={selected ? 0.35 : 0} />
        </mesh>
      ))}
    </group>
  );
  return (
    <group position={[it.x, it.z + h / 2, it.y]} rotation={[0, -rad(it.rot), 0]}>
      {shower && <mesh onClick={onPick} position={[0, -h / 2 + 3, 0]} scale={[it.w, 6, it.d]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={it.color} roughness={0.5} />
      </mesh>}
      <mesh onClick={onPick} scale={[it.w, h, it.d]} castShadow={!rug && !shower} receiveShadow>
        {round
          ? <cylinderGeometry args={[0.5, 0.5, 1, 32]} />
          : <boxGeometry args={[1, 1, 1]} />}
        <meshStandardMaterial color={it.color} metalness={0}
          emissive={selected ? '#B7794F' : '#000000'} emissiveIntensity={selected ? 0.35 : 0}
          transparent={rug || shower} opacity={shower ? 0.3 : rug ? 0.9 : 1} depthWrite={!shower}
          roughness={shower ? 0.1 : it.kind === 'bath' ? 0.35 : 0.85} />
      </mesh>
    </group>
  );
}

