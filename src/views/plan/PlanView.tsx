import { useLayoutEffect, useRef } from 'react';
import {
  T, aabb, analyze, centroid, edgesOf, f1, isRect, opSnapshot, openingsFor, polyArea, polyD, rayHit, shapeBBox, snapPos, snapRoom,
  moveVertex, normalizeShape,
} from '../../model';
import type { BBox, OpSnap, Pt } from '../../model';
import { S, commit, itemAction, openRoom, set, setView, touch, useStore } from '../../store/store';
import { splitEdge } from '../../store/roomEdit';
import { endPan, movePan, startPan, svgPt, useWheel, viewBox, ZoomCtl } from '../zoom';
import { DimLine, ItemLabel, ItemShape, RoomFloor, RoomLabels, RoomShell } from './svgParts';

type Drag =
  | { t: 'item'; id: number; dx: number; dy: number }
  | { t: 'room'; id: number; dx: number; dy: number }
  | { t: 'vtx'; i: number; snap: OpSnap[]; bb: BBox };

let lastRoomDown = { id: null as number | null, t: 0 };
const byZ = (a: { kind: string; z: number }, b: { kind: string; z: number }) => (a.kind === 'rug' ? -1e4 : a.z) - (b.kind === 'rug' ? -1e4 : b.z);

export function PlanView({ svgRef }: { svgRef: React.RefObject<SVGSVGElement> }) {
  useStore(s => s.tick);
  const s = S(), drag = useRef<Drag | null>(null), bar = useRef<HTMLDivElement>(null);
  useWheel('plan', svgRef);
  const home = s.view.scope === 'home';

  useLayoutEffect(() => { // floating toolbar above the selected item (screen-sized, stays inside the plan pane)
    const el = bar.current, svg = svgRef.current; if (!el || !svg) return;
    const st = S(), it = !home && !st.editWalls && !st.dragging && st.active.items.find(i => i.id === st.selId);
    if (!it || svg.clientWidth === 0 || st.view.mode === 'wall' || st.view.mode === '3d') { el.classList.remove('show'); return; }
    const pane = el.parentElement!.getBoundingClientRect(), ctm = svg.getScreenCTM(); if (!ctm) return;
    const b = aabb(it), pt = (x: number, y: number) => ({ x: ctm.a * x + ctm.c * y + ctm.e - pane.left, y: ctm.b * x + ctm.d * y + ctm.f - pane.top });
    const tl = pt(b.x0, b.y0), br = pt(b.x1, b.y1);
    el.classList.add('show');
    const bw = el.offsetWidth, bh = el.offsetHeight, gap = 10;
    let y = tl.y - bh - gap;
    if (y < 6) y = br.y + gap;
    if (y + bh > pane.height - 6) y = Math.max(6, Math.min(pane.height - bh - 6, (tl.y + br.y) / 2 - bh / 2));
    const x = Math.max(bw / 2 + 6, Math.min(pane.width - bw / 2 - 6, (tl.x + br.x) / 2));
    el.style.left = x + 'px'; el.style.top = y + 'px';
  });

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget, st = S(), t = e.target as Element;
    useStore.setState({ activePane: 'plan' });
    const capture = () => { try { svg.setPointerCapture(e.pointerId); } catch { /* ignore */ } };
    if (st.view.scope === 'home') {
      const g = t.closest('[data-room]');
      if (!g) { startPan('plan', svg, e); if (st.homeSel !== null) set({ homeSel: null }); return; }
      const r = st.home.rooms.find(x => x.id === +g.getAttribute('data-room')!)!, p = svgPt(svg, e), now = performance.now();
      if (lastRoomDown.id === r.id && now - lastRoomDown.t < 400) { lastRoomDown = { id: null, t: 0 }; return openRoom(r.id); }
      lastRoomDown = { id: r.id, t: now };
      drag.current = { t: 'room', id: r.id, dx: r.x - p.x, dy: r.y - p.y };
      capture(); return set({ homeSel: r.id });
    }
    if (st.editWalls) {
      const vt = t.closest('[data-vtx]'), sp = t.closest('[data-split]');
      if (vt) {
        const i = +vt.getAttribute('data-vtx')!;
        drag.current = { t: 'vtx', i, snap: opSnapshot(st.active.room), bb: shapeBBox(st.active.room.shape) };
        capture(); return set({ selVtx: i });
      }
      if (sp) return splitEdge(+sp.getAttribute('data-split')!);
      if (!t.closest('[data-wall]')) { if (st.selVtx !== null) set({ selVtx: null }); return startPan('plan', svg, e); }
    }
    const wl = t.closest('[data-wall]');
    if (wl) return setView({ wall: +wl.getAttribute('data-wall')! });
    const g = t.closest('[data-id]');
    if (!g) { startPan('plan', svg, e); if (st.selId !== null) set({ selId: null }); return; }
    const it = st.active.items.find(i => i.id === +g.getAttribute('data-id')!)!, p = svgPt(svg, e);
    drag.current = { t: 'item', id: it.id, dx: it.x - p.x, dy: it.y - p.y };
    capture(); set({ selId: it.id, dragging: true });
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (movePan(e)) return;
    const d = drag.current; if (!d) return;
    const st = S(), p = svgPt(e.currentTarget, e);
    if (d.t === 'vtx') { moveVertex(st.active, d.i, p.x, p.y, e.altKey, d.snap); return touch(); }
    if (d.t === 'room') {
      const r = st.home.rooms.find(x => x.id === d.id); if (!r) return;
      const raw: Pt = [p.x + d.dx, p.y + d.dy];
      [r.x, r.y] = e.altKey ? raw : snapRoom(st.home, r, raw[0], raw[1]);
      return touch();
    }
    const rm = st.active, it = rm.items.find(i => i.id === d.id); if (!it) return;
    const raw: Pt = [p.x + d.dx, p.y + d.dy];
    [it.x, it.y] = e.altKey ? raw : snapPos(rm, it, raw[0], raw[1]);
    touch();
  };
  const onUp = () => {
    endPan();
    const d = drag.current; drag.current = null; if (!d) return;
    if (d.t === 'vtx') normalizeShape(S().active);
    if (d.t === 'item') useStore.setState({ dragging: false });
    commit();
  };

  const vdrag = drag.current?.t === 'vtx' ? drag.current : null;
  const content = home ? homeContent() : roomContent(vdrag ? vdrag.bb : null, svgRef.current);
  const vb = viewBox('plan', content.vb);
  return (
    <div id="planPane">
      <svg id="plan" ref={svgRef} xmlns="http://www.w3.org/2000/svg" fontFamily="-apple-system, Helvetica, Arial, sans-serif"
        className={!home && s.editWalls ? 'editing' : ''} viewBox={vb.join(' ')}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {content.body}
      </svg>
      <div id="itemBar" ref={bar} onPointerDown={e => e.stopPropagation()}>
        <button title="Rotate 90° left (⇧R)" onClick={() => itemAction('rotl')}>⟲</button>
        <button title="Rotate 90° right (R)" onClick={() => itemAction('rotr')}>⟳</button>
        <span className="sep" />
        <button title="Duplicate (⌘D)" onClick={() => itemAction('dup')}>⧉</button>
        <button className="danger" title="Delete (Del)" onClick={() => itemAction('del')}>🗑</button>
      </div>
      <ZoomCtl pane="plan" />
    </div>
  );
}

export function homeBounds(): BBox {
  const bs = S().home.rooms.map(r => { const b = shapeBBox(r.room.shape); return { x0: r.x + b.x0, y0: r.y + b.y0, x1: r.x + b.x1, y1: r.y + b.y1 }; });
  return { x0: Math.min(...bs.map(b => b.x0)) - T, y0: Math.min(...bs.map(b => b.y0)) - T, x1: Math.max(...bs.map(b => b.x1)) + T, y1: Math.max(...bs.map(b => b.y1)) + T };
}

function homeContent() {
  const s = S(), b = homeBounds(), P = 60;
  const vb: [number, number, number, number] = [b.x0 - P, b.y0 - P, b.x1 - b.x0 + 2 * P, b.y1 - b.y0 + 2 * P];
  const body = <>
    <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none" /></pattern></defs>
    <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill="#FAF9F6" data-bg="1" />
    {s.home.rooms.map(r => {
      const R = r.room, sel = r.id === s.homeSel;
      return (
        <g key={r.id} data-room={r.id} transform={`translate(${r.x} ${r.y})`} style={{ cursor: 'move' }}>
          <RoomFloor R={R} fill={sel ? '#F3E8DF' : '#F1ECE3'} />
          <RoomShell R={R} ops={openingsFor(s.home, r)} interactive={false} />
          {[...r.items].sort(byZ).map(it => <ItemShape key={it.id} it={it} st={{ noClr: true }} showClr={false} />)}
          {sel && <path d={polyD(R.shape)} fill="none" stroke="#B7794F" strokeWidth={3} pointerEvents="none" />}
        </g>
      );
    })}
    {s.home.rooms.map(r => {
      const R = r.room, bb = shapeBBox(R.shape), c = centroid(R.shape), fs = Math.max(10, Math.min(24, Math.min(bb.x1 - bb.x0, bb.y1 - bb.y0) / 9)), cx = r.x + c[0], cy = r.y + c[1];
      return (
        <g key={'l' + r.id} pointerEvents="none" textAnchor="middle" paintOrder="stroke" stroke="#FAF9F6" strokeWidth={4} strokeLinejoin="round">
          <text x={cx} y={cy} fontSize={fs} fontWeight={600} fill="#2B2926">{r.name}</text>
          <text x={cx} y={cy + fs * 1.15} fontSize={fs * .62} fill="#7D776F">{isRect(R) ? `${(R.w / 100).toFixed(2)} × ${(R.h / 100).toFixed(2)} m · ` : ''}{(Math.abs(polyArea(R.shape)) / 1e4).toFixed(1)} m²</text>
        </g>
      );
    })}
  </>;
  return { vb, body };
}

function roomContent(fixedBB: BBox | null, svg: SVGSVGElement | null) {
  const s = S(), rm = s.active, R = rm.room, P = 55, A = analyze(s.home, rm), E = edgesOf(R);
  if (!(s.view.wall >= 0 && s.view.wall < E.length)) s.view.wall = 0;
  const bb = fixedBB || shapeBBox(R.shape), ops = openingsFor(s.home, rm);
  const vb: [number, number, number, number] = [bb.x0 - P, bb.y0 - P, bb.x1 - bb.x0 + 2 * P, bb.y1 - bb.y0 + 2 * P];
  const ordered = [...rm.items].sort(byZ), sel = rm.items.find(i => i.id === s.selId);
  const grid: React.ReactNode[] = [];
  if (R.showGrid) {
    const step = 10;
    for (let x = Math.ceil(bb.x0 / step) * step; x < bb.x1; x += step) grid.push(<line key={'x' + x} x1={x} y1={bb.y0} x2={x} y2={bb.y1} stroke={x % 50 ? '#E8E2D7' : '#D9D0C1'} strokeWidth={x % 100 ? .4 : .9} />);
    for (let y = Math.ceil(bb.y0 / step) * step; y < bb.y1; y += step) grid.push(<line key={'y' + y} x1={bb.x0} y1={y} x2={bb.x1} y2={y} stroke={y % 50 ? '#E8E2D7' : '#D9D0C1'} strokeWidth={y % 100 ? .4 : .9} />);
  }
  const dims: React.ReactNode[] = [];
  if (sel && R.showDims && !s.editWalls) {
    const b = aabb(sel), cx = sel.x, cy = sel.y;
    for (const [p, dir] of [[[b.x0, cy], [-1, 0]], [[b.x1, cy], [1, 0]], [[cx, b.y0], [0, -1]], [[cx, b.y1], [0, 1]]] as [Pt, Pt][]) {
      const d = rayHit(R, p, dir);
      if (d > 1 && isFinite(d)) dims.push(<DimLine key={dir.join()} x1={p[0]} y1={p[1]} x2={p[0] + dir[0] * d} y2={p[1] + dir[1] * d} txt={f1(d)} />);
    }
  }
  const k = 1 / (svg?.getScreenCTM()?.a || 1);
  const body = <>
    <defs>
      <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#F6EBD3" fillOpacity=".5" /><line x1="0" y1="0" x2="0" y2="6" stroke="#C9A55A" strokeWidth="1" strokeOpacity=".5" /></pattern>
      <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#B7794F" /></marker>
      <clipPath id="floorClip"><path d={polyD(R.shape)} /></clipPath>
    </defs>
    <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill="#FAF9F6" data-bg="1" />
    <RoomFloor R={R} fill="#F1ECE3" />
    {R.showGrid && <g clipPath="url(#floorClip)" pointerEvents="none">{grid}</g>}
    <RoomShell R={R} ops={ops} interactive wall={s.view.wall} />
    <RoomLabels home={s.home} rm={rm} ops={ops} />
    <g pointerEvents="none">
      <rect x={bb.x1 - 100} y={bb.y1 + T + 30} width={50} height={4} fill="#3B3733" />
      <rect x={bb.x1 - 50} y={bb.y1 + T + 30} width={50} height={4} fill="#fff" stroke="#3B3733" strokeWidth={.6} />
      <text x={bb.x1 - 100} y={bb.y1 + T + 46} fontSize={8} fill="#7D776F">0</text>
      <text x={bb.x1 - 50} y={bb.y1 + T + 46} fontSize={8} textAnchor="middle" fill="#7D776F">50</text>
      <text x={bb.x1} y={bb.y1 + T + 46} fontSize={8} textAnchor="end" fill="#7D776F">100 cm</text>
    </g>
    {ordered.map(it => <ItemShape key={it.id} it={it} showClr={R.showClr} st={{ sel: it.id === s.selId, bad: A.bad.has(it.id), warn: A.warn.has(it.id) }} />)}
    {ordered.map(it => <ItemLabel key={'l' + it.id} it={it} />)}
    {dims}
    {s.editWalls && <>
      {E.map(e => {
        const m = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
        return <g key={'s' + e.i} data-split={e.i} style={{ cursor: 'copy' }} transform={`translate(${m[0]} ${m[1]})`}><title>Add a corner here</title>
          <circle r={7 * k} fill="#FAF9F6" stroke="#7D776F" strokeWidth={1.2 * k} /><text y={4 * k} fontSize={12 * k} textAnchor="middle" fill="#3B3733" pointerEvents="none">+</text></g>;
      })}
      {R.shape.map((p, i) => <circle key={'v' + i} data-vtx={i} cx={p[0]} cy={p[1]} r={7 * k} fill={i === s.selVtx ? '#B7794F' : '#fff'} stroke="#B7794F" strokeWidth={2 * k} style={{ cursor: 'grab' }}><title>Drag to move this corner</title></circle>)}
    </>}
  </>;
  return { vb, body };
}
