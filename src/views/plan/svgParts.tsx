import type { ReactNode } from 'react';
import {
  T, aabb, clrLocal, doorSector, edgesOf, f1, formParts, isBalconyDoor, isCoveredWindow, localToWorld, neighbourOf, partFill, polyD, shade,
} from '../../model';
import type { Edge, Home, HomeRoom, Item, LiveOpening, Pt, Room } from '../../model';

const pts = (P: Pt[]) => P.map(p => p.join(',')).join(' ');
export interface ItemSt { sel?: boolean; bad?: boolean; warn?: boolean; noClr?: boolean }

export function ItemShape({ it, st, showClr }: { it: Item; st: ItemSt; showClr: boolean }) {
  const { w, d } = it, x0 = -w / 2, y0 = -d / 2;
  const stroke = st.sel ? '#B7794F' : st.bad ? '#C0533E' : st.warn ? '#B98A2E' : '#7D776F';
  const sw = st.sel ? 2.2 : st.bad || st.warn ? 1.8 : 0.8;
  const g: ReactNode[] = [];
  const cl = clrLocal(it);
  if (showClr && cl && !st.noClr) g.push(<polygon key="clr" points={pts(cl)} fill="url(#hatch)" stroke="#B98A2E" strokeWidth={0.6} strokeDasharray="3 3" />);
  const parts = formParts(it);
  if (parts) {
    for (const [i, p] of [...parts].sort((a, b) => a.z1 - b.z1).entries()) {
      const pw = p.x1 - p.x0, ph = p.y1 - p.y0;
      const look = p.sleeper
        ? { fill: partFill(it, p), fillOpacity: .7, stroke: '#B98A2E', strokeWidth: .9, strokeDasharray: '5 3' }
        : { fill: partFill(it, p), stroke, strokeWidth: p.deco ? .4 : sw, ...(it.kind === 'rug' && { fillOpacity: .55, strokeDasharray: '5 3' }) };
      g.push(p.round
        ? <ellipse key={i} cx={p.x0 + pw / 2} cy={p.y0 + ph / 2} rx={pw / 2} ry={ph / 2} {...look} />
        : <rect key={i} x={p.x0} y={p.y0} width={pw} height={ph} rx={Math.min(3, pw / 4, ph / 4)} {...look} />);
    }
  } else if (it.kind === 'rug') {
    const round = it.name.toLowerCase().includes('round');
    g.push(round
      ? <ellipse key="b" rx={w / 2} ry={d / 2} fill={it.color} fillOpacity={.55} stroke={stroke} strokeWidth={sw} strokeDasharray="5 3" />
      : <rect key="b" x={x0} y={y0} width={w} height={d} fill={it.color} fillOpacity={.55} stroke={stroke} strokeWidth={sw} strokeDasharray="5 3" />);
  } else if (it.kind === 'chair') {
    g.push(<rect key="b" x={x0} y={y0} width={w} height={d} rx={Math.min(w, d) * .3} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<rect key="back" x={x0 + 4} y={y0 + 2} width={w - 8} height={Math.min(12, d * .25)} rx={4} fill={shade(it.color, -.15)} />);
  } else if (it.kind === 'bath' && /shower/i.test(it.name)) {
    const k = Math.min(w, d) * .25, x1 = w / 2, y1 = d / 2, rx = w - k, ry = d - k;
    const tray = `M${x0} ${y0}H${x1}V${y0 + k}A${rx} ${ry} 0 0 1 ${x0 + k} ${y1}H${x0}Z`;
    g.push(<path key="b" d={tray} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<path key="glass" d={`M${x1 - 1.5} ${y0 + k}A${rx - 1.5} ${ry - 1.5} 0 0 1 ${x0 + k} ${y1 - 1.5}`} fill="none" stroke="#9FB3C2" strokeWidth={1.6} />);
    g.push(<circle key="drain" cx={x0 + w * .3} cy={y0 + d * .3} r={3} fill="none" stroke="#7D776F" strokeWidth={.8} />);
  } else if (it.kind === 'bath' && /toilet tank/i.test(it.name)) {
    g.push(<rect key="b" x={x0} y={y0} width={w} height={d} rx={3} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<rect key="btn" x={-4} y={-2.5} width={8} height={5} rx={1.5} fill="none" stroke="#7D776F" strokeWidth={.7} />);
  } else if (it.kind === 'bath' && /toilet/i.test(it.name)) {
    const back = Math.min(16, d * .3);
    g.push(<rect key="back" x={x0 + 3} y={y0} width={w - 6} height={back} rx={3} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<ellipse key="b" cx={0} cy={y0 + back + (d - back) / 2} rx={w / 2} ry={(d - back) / 2 + 2} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<ellipse key="in" cx={0} cy={y0 + back + (d - back) / 2 + 2} rx={w / 2 - 6} ry={(d - back) / 2 - 6} fill="#fff" stroke="#B3ADA4" strokeWidth={.6} />);
  } else if (it.kind === 'bath' && /sink/i.test(it.name)) {
    g.push(<rect key="b" x={x0} y={y0} width={w} height={d} rx={4} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<ellipse key="basin" cx={0} cy={d * .08} rx={w / 2 - 7} ry={d / 2 - 9} fill="#fff" stroke="#B3ADA4" strokeWidth={.6} />);
    g.push(<circle key="tap" cx={0} cy={y0 + 5} r={2.2} fill="#9FA4A8" />);
  } else if (it.kind === 'bath') { // bathtub
    g.push(<rect key="b" x={x0} y={y0} width={w} height={d} rx={4} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    g.push(<rect key="in" x={x0 + 7} y={y0 + 7} width={w - 14} height={d - 14} rx={Math.min(w, d) * .3} fill="#fff" stroke="#B3ADA4" strokeWidth={.6} />);
    g.push(<circle key="drain" cx={x0 + 18} cy={0} r={2.5} fill="none" stroke="#7D776F" strokeWidth={.8} />);
  } else if (it.kind === 'socket') {
    g.push(<rect key="b" x={x0} y={y0} width={w} height={d} rx={1} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    const n = Math.max(1, Math.round(w / 7.5));
    for (let i = 0; i < n; i++) g.push(<circle key={'s' + i} cx={x0 + (i + .5) * w / n} cy={0} r={1} fill="#7D776F" />);
  } else if (it.kind === 'round') {
    g.push(<ellipse key="b" rx={w / 2} ry={d / 2} fill={it.color} stroke={stroke} strokeWidth={sw} />);
  } else {
    g.push(<rect key="b" x={x0} y={y0} width={w} height={d} rx={2} fill={it.color} stroke={stroke} strokeWidth={sw} />);
    if (it.kind === 'bed') {
      const n = w >= 120 ? 2 : 1, pw = (w - 12 - (n - 1) * 6) / n;
      for (let i = 0; i < n; i++) g.push(<rect key={'p' + i} x={x0 + 6 + i * (pw + 6)} y={y0 + 6} width={pw} height={Math.min(22, d * .12)} rx={5} fill="#fff" stroke="#B3ADA4" strokeWidth={.5} />);
      g.push(<rect key="duvet" x={x0 + 2} y={y0 + d * .25} width={w - 4} height={d * .75 - 2} rx={3} fill={shade(it.color, .35)} stroke="#B3ADA4" strokeWidth={.5} />);
      g.push(<line key="fold" x1={x0 + 2} y1={y0 + d * .4} x2={-x0 - 2} y2={y0 + d * .4} stroke="#B3ADA4" strokeWidth={.5} />);
    } else if (it.kind === 'tv') {
      g.push(<rect key="scr" x={x0 + 2} y={d / 2 - 2} width={w - 4} height={1.5} fill="#3B3733" />);
    } else if (it.kind === 'wardrobe' || it.kind === 'storage' || it.kind === 'desk') {
      g.push(<line key="front" x1={x0 + 2} y1={d / 2 - 2} x2={-x0 - 2} y2={d / 2 - 2} stroke={shade(it.color, -.4)} strokeWidth={1.6} />);
      if (it.kind === 'wardrobe') {
        const doors = Math.max(1, Math.round(w / 50));
        for (let i = 1; i < doors; i++) g.push(<line key={'d' + i} x1={x0 + i * w / doors} y1={y0 + 3} x2={x0 + i * w / doors} y2={d / 2 - 3} stroke={shade(it.color, -.25)} strokeWidth={.6} />);
      }
    }
  }
  if (it.z > 0.5) g.push(<rect key="mounted" x={x0} y={y0} width={w} height={d} fill="none" stroke="#3B3733" strokeWidth={.7} strokeDasharray="3 2" />);
  return <g data-id={it.id} style={{ cursor: 'move' }} transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}>{g}</g>;
}

export function ItemLabel({ it }: { it: Item }) {
  const b = aabb(it), bw = b.x1 - b.x0, bh = b.y1 - b.y0;
  const fs = Math.max(5.5, Math.min(11, Math.min(bw / 6.5, bh / 2.8)));
  // L and U shapes can be empty in the middle, so label their biggest part
  const main = formParts(it)?.filter(p => !p.deco && !p.sleeper && !p.color)
    .reduce((a, p) => (p.x1 - p.x0) * (p.y1 - p.y0) > (a.x1 - a.x0) * (a.y1 - a.y0) ? p : a);
  const [x, y] = main ? localToWorld(it, [[(main.x0 + main.x1) / 2, (main.y0 + main.y1) / 2]])[0] : [it.x, it.y];
  return (
    <g pointerEvents="none" textAnchor="middle" fill="#2B2926">
      <text x={x} y={y - fs * .1} fontSize={fs} fontWeight={600}>{it.name}</text>
      <text x={x} y={y + fs * 1.05} fontSize={fs * .85} fill="#7D776F">{f1(it.w)}×{f1(it.d)}{it.z > 0.5 ? ` · ↑${f1(it.z)}` : ''}</text>
    </g>
  );
}

export function DimLine({ x1, y1, x2, y2, txt, col = '#B7794F', mk = 'arr' }: { x1: number; y1: number; x2: number; y2: number; txt: string; col?: string; mk?: string }) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = txt.length * 5 + 6;
  return (
    <g pointerEvents="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={.8} markerStart={`url(#${mk})`} markerEnd={`url(#${mk})`} />
      <rect x={mx - len / 2} y={my - 6} width={len} height={12} rx={3} fill="#fff" stroke={col} strokeWidth={.5} />
      <text x={mx} y={my + 3.5} fontSize={9} textAnchor="middle" fill={col}>{txt}</text>
    </g>
  );
}

/** Walls as a thick stroke; the floor covers its inner half. */
export function RoomFloor({ R, fill }: { R: Room; fill: string }) {
  const d = polyD(R.shape);
  return <>
    <path d={d} fill="none" stroke="#3B3733" strokeWidth={2 * T} strokeLinejoin="miter" strokeMiterlimit={10} pointerEvents="none" />
    <path d={d} fill={fill} data-bg="1" />
  </>;
}

const edgeP = (e: Edge) => (t: number, k: number): Pt => [e.a[0] + e.d[0] * t + e.n[0] * k, e.a[1] + e.d[1] * t + e.n[1] * k];

export function RoomShell({ R, ops, interactive, wall }: { R: Room; ops: LiveOpening[]; interactive: boolean; wall?: number }) {
  const E = edgesOf(R), out: ReactNode[] = [];
  if (interactive) for (const e of E) {
    const q: Pt[] = [e.a, e.b, [e.b[0] - e.n[0] * T, e.b[1] - e.n[1] * T], [e.a[0] - e.n[0] * T, e.a[1] - e.n[1] * T]];
    out.push(<path key={'w' + e.i} data-wall={e.i} d={polyD(q)} fill={wall === e.i ? '#B7794F' : 'transparent'} style={{ cursor: 'pointer' }}><title>Show this wall in Wall view</title></path>);
  }
  const sorted = [...ops].sort((a, b) => (a.type === 'window' ? 0 : 1) - (b.type === 'window' ? 0 : 1));
  sorted.forEach((o, k) => {
    const e = E[o.wall]; if (!e) return;
    const P = edgeP(e), q = [P(o.t0, 0.6), P(o.t0 + o.w, 0.6), P(o.t0 + o.w, -T - 0.6), P(o.t0, -T - 0.6)];
    const m0 = P(o.t0, -T / 2), m1 = P(o.t0 + o.w, -T / 2);
    if (o.type === 'window') {
      out.push(<g key={'o' + k} pointerEvents="none"><path d={polyD(q)} fill="#E8EEF1" stroke="#9FB3C2" strokeWidth={.8} /><line x1={m0[0]} y1={m0[1]} x2={m1[0]} y2={m1[1]} stroke="#9FB3C2" strokeWidth={.8} /></g>);
      return;
    }
    const balc = isBalconyDoor(o, ops), g: ReactNode[] = [];
    g.push(<path key="gap" d={polyD(q)} fill={balc ? '#E8EEF1' : '#F1ECE3'} {...(balc ? { stroke: '#9FB3C2', strokeWidth: .8 } : {})} />);
    if (balc) g.push(<line key="glass" x1={m0[0]} y1={m0[1]} x2={m1[0]} y2={m1[1]} stroke="#9FB3C2" strokeWidth={1.4} />);
    if (o.type === 'door') {
      const s = doorSector(R, o), leaf = s.arc[s.arc.length - 1];
      if (s.inward) g.push(<path key="sec" d={'M' + s.sector.map(p => p.join(' ')).join('L') + 'Z'} fill="#B7794F" fillOpacity={.06} stroke="none" />);
      g.push(<polyline key="arc" points={pts(s.arc)} fill="none" stroke="#7D776F" strokeWidth={.7} strokeDasharray="4 3" opacity={s.inward ? 1 : .45} />);
      g.push(<line key="leaf" x1={s.hinge[0]} y1={s.hinge[1]} x2={leaf[0]} y2={leaf[1]} stroke="#3B3733" strokeWidth={2.5} opacity={s.inward ? 1 : .45} />);
    }
    out.push(<g key={'o' + k} pointerEvents="none">{g}</g>);
  });
  return <>{out}</>;
}

export function EdgeText({ e, t, off, txt, size, fill, weight = 400 }: { e: Edge; t: number; off: number; txt: string; size: number; fill: string; weight?: number }) {
  const x = e.a[0] + e.d[0] * t - e.n[0] * off, y = e.a[1] + e.d[1] * t - e.n[1] * off;
  let ang = Math.atan2(e.d[1], e.d[0]) * 180 / Math.PI; if (ang > 90.5 || ang < -89.5) ang += 180;
  return <text x={x} y={y} fontSize={size} textAnchor="middle" dominantBaseline="middle" fill={fill} fontWeight={weight} transform={`rotate(${ang.toFixed(1)} ${x} ${y})`} pointerEvents="none">{txt}</text>;
}

export function RoomLabels({ home, rm, ops }: { home: Home; rm: HomeRoom; ops: LiveOpening[] }) {
  const E = edgesOf(rm.room), out: ReactNode[] = [];
  for (const e of E) out.push(<EdgeText key={'l' + e.i} e={e} t={e.L / 2} off={T + 22} txt={`${(e.L / 100).toFixed(2)} m`} size={10} fill="#3B3733" weight={600} />);
  ops.forEach((o, k) => {
    const e = E[o.wall]; if (!e) return;
    if (isCoveredWindow(o, ops)) return;
    const nb = o.linked ? o.fromRoom : o.type !== 'window' ? neighbourOf(home, rm, o) : null, balc = isBalconyDoor(o, ops);
    const txt = o.type === 'window' ? `window ${f1(o.w)} cm` : `${balc ? 'balcony door' : o.type === 'door' ? 'door' : 'opening'}${nb ? (o.linked ? ' from ' : ' → ') + nb : ''}`;
    out.push(<EdgeText key={'o' + k} e={e} t={o.t0 + o.w / 2} off={T + 8} txt={txt} size={9} fill={o.type === 'window' ? '#B7794F' : '#7D776F'} />);
  });
  return <>{out}</>;
}

export const HatchDefs = ({ plain }: { plain?: boolean }) => plain
  ? <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none" /></pattern></defs>
  : null;
