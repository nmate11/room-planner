import { Suspense, lazy, useEffect, useRef } from 'react';
import { S, touch, useStore } from './store/store';
import { Inspector } from './ui/Inspector';
import { Library } from './ui/Library';
import { Banner, StatusBar, Toast } from './ui/StatusBar';
import { Toolbar, effectiveMode } from './ui/Toolbar';
import { exportPng } from './ui/files';
import { onKeyDown } from './ui/keyboard';
import { PlanView } from './views/plan/PlanView';
import { WallView } from './views/wall/WallView';

// three.js is only loaded when the 3D view is opened.
const ThreeView = lazy(() => import('./views/three/ThreeView'));

function startDivider(e: React.PointerEvent) {
  const panes = document.getElementById('panes')!, plan = document.getElementById('planPane')!;
  const r = panes.getBoundingClientRect(), col = getComputedStyle(panes).flexDirection === 'column';
  const mv = (ev: PointerEvent) => {
    const f = col ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
    plan.style.flexBasis = Math.max(15, Math.min(85, f * 100)) + '%'; touch();
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); e.preventDefault();
}

export function App() {
  useStore(s => s.tick);
  const planRef = useRef<SVGSVGElement>(null), elevRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const onResize = () => touch();
    document.addEventListener('keydown', onKeyDown); addEventListener('resize', onResize);
    return () => { document.removeEventListener('keydown', onKeyDown); removeEventListener('resize', onResize); };
  }, []);
  const s = S(), home = s.view.scope === 'home', m = effectiveMode();
  const cls = [s.view.hideLeft && 'no-left', s.view.hideRight && 'no-right', home && 'home-mode'].filter(Boolean).join(' ');
  return <>
    <div id="app" className={cls}>
      <Library />
      <main>
        <Toolbar planRef={planRef} elevRef={elevRef} />
        <Banner />
        <div id="panes" className={'mode-' + m}>
          <PlanView svgRef={planRef} />
          <div id="divider" title="Drag to resize" onPointerDown={startDivider} />
          <WallView svgRef={elevRef} onExport={() => exportPng(elevRef.current, `room-${s.view.wall}-wall.png`)} />
          {m === '3d' && <div id="threePane">
            <Suspense fallback={<div className="loading">Loading 3D view…</div>}><ThreeView /></Suspense>
          </div>}
        </div>
        <StatusBar />
      </main>
      <Inspector />
    </div>
    <Toast />
  </>;
}
