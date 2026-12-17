import type { ThreeEvent } from '@react-three/fiber';
import { rad } from '../../model';
import type { Item } from '../../model';

/**
 * One piece of furniture in the 3D view, at its plan position (x, y), rotation and mounting height (z).
 * Units are centimetres; plan y maps to three.js z, and heights go up along three.js y.
 */
export function Item3D({ it, selected, onPick }: { it: Item; selected: boolean; onPick?: (e: ThreeEvent<MouseEvent>) => void }) {
  const rug = it.kind === 'rug', h = rug ? Math.max(0.8, Math.min(it.h, 2)) : Math.max(1, it.h);
  const round = it.kind === 'round' || (rug && /round/i.test(it.name));
  // TODO(glTF): when `it.model` is set, load it with drei's useGLTF(it.model.url) inside <Suspense>,
  // scale it by it.model.scale (or fit it to w × d × h) and render <primitive object={scene.clone()} /> here
  // instead of the box below, keeping the same position/rotation and the onClick handler.
  return (
    <group position={[it.x, it.z + h / 2, it.y]} rotation={[0, -rad(it.rot), 0]}>
      <mesh onClick={onPick} scale={[it.w, h, it.d]} castShadow={!rug} receiveShadow>
        {round
          ? <cylinderGeometry args={[0.5, 0.5, 1, 32]} />
          : <boxGeometry args={[1, 1, 1]} />}
        <meshStandardMaterial color={it.color} roughness={0.85} metalness={0}
          emissive={selected ? '#B7794F' : '#000000'} emissiveIntensity={selected ? 0.35 : 0}
          transparent={rug} opacity={rug ? 0.9 : 1} />
      </mesh>
    </group>
  );
}

