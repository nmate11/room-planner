import { useRef } from 'react';
import { analyze, edgeOf, edgesOf, f1, isBalconyDoor, moveAlongWall, openingsFor, snapZ, uOf, wallNames, wallSpan } from '../../model';
import type { Home, HomeRoom } from '../../model';
import { S, commit, set, setView, touch, useStore } from '../../store/store';
import { Dropdown } from '../../ui/Dropdown';
import { DimLine } from '../plan/svgParts';
import { endPan, movePan, startPan, svgPt, useWheel, viewBox, ZoomCtl } from '../zoom';
import { ElevItem } from './ElevItem';

export function wallLabel(home: Home, rm: HomeRoom, w: number) {
  const extra = [...new Set(openingsFor(home, rm).filter(o => o.wall === +w).map(o => o.type))];
  return wallNames(rm.room)[+w] + (extra.length ? ` (${extra.join(' + ')})` : '');
}

const DEPTHS = [
  { value: 'all', label: 'Show whole room' }, { value: '100', label: 'Within 100 cm of wall' },
  { value: '60', label: 'Within 60 cm of wall' }, { value: '30', label: 'Within 30 cm of wall' },
];

export function WallView({ svgRef, onExport }: { svgRef: React.RefObject<SVGSVGElement>; onExport: () => void }) {
  useStore(s => s.tick);
  useWheel('elev', svgRef);
  const drag = useRef<{ id: number; p0: { x: number; y: number }; uc: number; z0: number } | null>(null);
  const s = S(), rm = s.active, R = rm.room, E = edgesOf(R);
  const home = s.view.scope === 'home';
  const w = Math.max(0, Math.min(E.length - 1, s.view.wall)), L = edgeOf(R, w).L, C = R.ceiling, P = 34, Y = (z: number) => C - z;
  const A = analyze(s.home, rm);
  const vb = viewBox('elev', [-P - 14, -P, L + 2 * P + 14, C + 2 * P]);

  const allOps = openingsFor(s.home, rm), wops = allOps.filter(o => o.wall === w).sort((a, b) => (a.type === 'window' ? 0 : 1) - (b.type === 'window' ? 0 : 1));
  const lim = s.view.depth === 'all' ? Infinity : +s.view.depth;
  const vis = rm.items.map(it => ({ it, sp: wallSpan(R, it, w) })).filter(o => (o.sp.dist <= lim && o.sp.dist > -5) || o.it.id === s.selId)
    .sort((a, b) => b.sp.dist - a.sp.dist || a.it.z - b.it.z);
  const sel = rm.items.find(i => i.id === s.selId);

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget, st = S();
    useStore.setState({ activePane: 'elev' });
    const g = (e.target as Element).closest('[data-id]');
    if (!g) { startPan('elev', svg, e); if (st.selId !== null) set({ selId: null }); return; }
    const it = st.active.items.find(i => i.id === +g.getAttribute('data-id')!)!, p = svgPt(svg, e);
    drag.current = { id: it.id, p0: { x: p.x, y: p.y }, uc: uOf(st.active.room, st.view.wall, it.x, it.y), z0: it.z };
    try { svg.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    set({ selId: it.id });
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (movePan(e)) return;
    const d = drag.current; if (!d) return;
    const st = S(), it = st.active.items.find(i => i.id === d.id); if (!it) return;
    const p = svgPt(e.currentTarget, e);
    moveAlongWall(st.active, it, st.view.wall, d.uc + p.x - d.p0.x, e.altKey);
    it.z = snapZ(st.active, it, d.z0 - (p.y - d.p0.y), e.altKey);
    touch();
  };
  const onUp = () => { endPan(); if (drag.current) { drag.current = null; commit(); } };

  const ticks = [];
  for (let z = 0; z <= C; z += 25) {
    const major = z % 50 === 0;
    ticks.push(<g key={z}>
      <line x1={major ? -8 : -4} y1={Y(z)} x2={0} y2={Y(z)} stroke="#B3ADA4" strokeWidth={.6} />
      {major && z > 0 && <line x1={0} y1={Y(z)} x2={L} y2={Y(z)} stroke="#ECE7DE" strokeWidth={.5} pointerEvents="none" />}
      {major && <text x={-10} y={Y(z) + 3} fontSize={7.5} textAnchor="end" fill="#7D776F">{z}</text>}
    </g>);
  }

  return (
    <div id="elevPane">
      <div id="elevHead">
        <b style={{ marginRight: 4 }}>Wall view</b>
        <span id="wallTabs">{E.map(e => <button key={e.i} data-wall={e.i} className={e.i === w ? 'on' : ''} onClick={() => setView({ wall: e.i })}>{wallLabel(s.home, rm, e.i)}</button>).reduce<React.ReactNode[]>((a, b) => a.length ? [...a, ' ', b] : [b], [])}</span>
        <span className="sep" />
        <Dropdown id="depth" value={s.view.depth} options={DEPTHS} title="Which items to show in the Wall view" onChange={v => setView({ depth: v })} />
        <button id="pngElev" onClick={onExport}>Export wall PNG</button>
      </div>
      <div className="svgWrap">
        <svg id="elev" ref={svgRef} xmlns="http://www.w3.org/2000/svg" fontFamily="-apple-system, Helvetica, Arial, sans-serif" viewBox={vb.join(' ')}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          {!home && <>
            <defs><marker id="arrE" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#B7794F" /></marker></defs>
            <rect x={-P - 14} y={-P} width={L + 2 * P + 14} height={C + 2 * P} fill="#FAF9F6" />
            <rect x={0} y={0} width={L} height={C} fill="#F6F3EE" stroke="#3B3733" strokeWidth={1.2} />
            <rect x={-6} y={C} width={L + 12} height={6} fill="#D9D0C1" />
            {ticks}
            <text x={L / 2} y={-P + 12} fontSize={10} textAnchor="middle" fontWeight={600} fill="#3B3733">{wallLabel(s.home, rm, w)} · {(L / 100).toFixed(2)} m wide · ceiling {C} cm</text>
            <text x={2} y={C + 18} fontSize={8} fill="#7D776F">← your left</text>
            <text x={L - 2} y={C + 18} fontSize={8} textAnchor="end" fill="#7D776F">your right →</text>
            {wops.map((o, k) => {
              const a = o.t0, b = o.t0 + o.w, balc = isBalconyDoor(o, allOps);
              if (o.type === 'window') {
                const sill = o.sill ?? 110, head = o.head ?? 240;
                return <g key={k}>
                  <rect x={a} y={Y(head)} width={b - a} height={head - sill} fill="#E8EEF1" stroke="#9FB3C2" strokeWidth={1} />
                  <line x1={(a + b) / 2} y1={Y(head)} x2={(a + b) / 2} y2={Y(sill)} stroke="#9FB3C2" strokeWidth={.8} />
                  <rect x={a - 2} y={Y(sill)} width={b - a + 4} height={3} fill="#B3ADA4" />
                  <text x={(a + b) / 2} y={Y(head) - 4} fontSize={8} textAnchor="middle" fill="#B7794F">window · sill {sill} cm · top {head} cm</text>
                </g>;
              }
              const hh = Math.min(C, o.h ?? 211), hx = o.hinge !== 'end' ? b - 8 : a + 8;
              return <g key={k}>
                <rect x={a} y={Y(hh)} width={b - a} height={hh} fill="#EAE3D6" stroke="#B3ADA4" strokeWidth={1} />
                {balc && <rect x={a + 6} y={Y(hh - 6)} width={Math.max(0, b - a - 12)} height={Math.max(0, hh - 30)} fill="#E8EEF1" stroke="#9FB3C2" strokeWidth={.8} />}
                {o.type === 'door' && <rect x={hx - 3} y={Y(105)} width={6} height={2} fill="#7D776F" />}
                <text x={(a + b) / 2} y={Y(hh) - 4} fontSize={8} textAnchor="middle" fill="#7D776F">{balc ? 'balcony door' : o.type === 'door' ? 'door' : 'opening'}{o.linked ? ' from ' + o.fromRoom : ''} · {hh} cm</text>
              </g>;
            })}
            {vis.map(({ it, sp }) => <ElevItem key={it.id} R={R} it={it} sp={sp} w={w} op={it.id === s.selId || sp.dist <= 60 ? 1 : .4}
              st={{ sel: it.id === s.selId, bad: A.bad.has(it.id), warn: A.warn.has(it.id) }} />)}
            {sel && R.showDims && (() => {
              const sp = wallSpan(R, sel, w), z0 = sel.z, z1 = sel.z + sel.h, cx = (sp.u0 + sp.u1) / 2, zm = Math.min(z1 - 8, z0 + Math.min(sel.h / 2, 40));
              return <>
                {z0 > 1 && <DimLine x1={cx} y1={Y(0)} x2={cx} y2={Y(z0)} txt={f1(z0)} mk="arrE" />}
                {C - z1 > 1 && <DimLine x1={cx} y1={Y(z1)} x2={cx} y2={Y(C)} txt={f1(C - z1)} mk="arrE" />}
                {sp.u0 > 1 && <DimLine x1={0} y1={Y(zm)} x2={sp.u0} y2={Y(zm)} txt={f1(sp.u0)} mk="arrE" />}
                {L - sp.u1 > 1 && <DimLine x1={sp.u1} y1={Y(zm)} x2={L} y2={Y(zm)} txt={f1(L - sp.u1)} mk="arrE" />}
                <DimLine x1={sp.u1 + 9} y1={Y(z0)} x2={sp.u1 + 9} y2={Y(z1)} txt={'h ' + f1(sel.h)} col="#7D776F" mk="arrE" />
              </>;
            })()}
          </>}
        </svg>
        <ZoomCtl pane="elev" />
      </div>
      <div id="elevNote" className="note">
        Standing in the room facing the <b>{wallNames(R)[w].toLowerCase()}</b>. Items more than 60 cm from it are faded. Drag sideways or up/down (snaps to floor, ceiling and tops of items underneath; Alt = free). To stack items (e.g. boxes on the PAX), first put them over it in the floor plan.
      </div>
    </div>
  );
}
