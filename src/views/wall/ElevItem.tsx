import type { ReactNode } from 'react';
import { edgeOf, faceOf, formParts, localToWorld, nOf, partFill, polySpan, rad, rectPts, shade, uOf } from '../../model';
import type { Item, Room } from '../../model';

interface St { sel?: boolean; bad?: boolean; warn?: boolean }

/** One item drawn in the Wall view (elevation), with detailing per kind. */
export function ElevItem({ R, it, sp, w, op, st }: { R: Room; it: Item; sp: { u0: number; u1: number }; w: number; op: number; st: St }) {
  const C = R.ceiling, Y = (z: number) => C - z, u0 = sp.u0, u1 = sp.u1, W = u1 - u0, z0 = it.z, z1 = it.z + it.h;
  const stroke = st.sel ? '#B7794F' : st.bad ? '#C0533E' : st.warn ? '#B98A2E' : '#7D776F';
  const sw = st.sel ? 1.6 : st.bad || st.warn ? 1.4 : .7, col = it.color, face = faceOf(R, it, w);
  let n = 0;
  const g: ReactNode[] = [];
  const box = (a: number, b: number, c: number, d: number, fill: string, rx?: number) =>
    b - a > 0 && d - c > 0 ? <rect key={n++} x={a} y={Y(d)} width={b - a} height={d - c} fill={fill} stroke={stroke} strokeWidth={sw} rx={rx} /> : null;
  const ln = (a: number, za: number, b: number, zb: number, c = shade(col, -.35), wd = .7) =>
    <line key={n++} x1={a} y1={Y(za)} x2={b} y2={Y(zb)} stroke={c} strokeWidth={wd} />;
  const rect = (x: number, y: number, ww: number, hh: number, fill: string) => <rect key={n++} x={x} y={y} width={Math.max(0, ww)} height={Math.max(0, hh)} fill={fill} />;
  g.push(<rect key={n++} x={u0} y={Y(z1)} width={W} height={it.h} fill="transparent" />);
  const name = it.name;
  const parts = formParts(it);
  if (parts) {
    // farthest from the viewer first
    parts.map(p => {
      const P = localToWorld(it, rectPts(p.x0, p.y0, p.x1, p.y1));
      return { p, ...polySpan(R, P, w), near: Math.max(...P.map(q => nOf(R, w, q[0], q[1]))) };
    }).sort((a, b) => a.near - b.near || a.p.z1 - b.p.z1)
      .forEach(({ p, u0: a, u1: b }) => g.push(box(a, b, z0 + p.z0, z0 + p.z1, partFill(it, p), 1)));
  } else if (it.kind === 'bed') {
    const frame = Math.min(it.h, 35), body = Math.min(it.h, 50), r = rad(it.rot), f = [-Math.sin(r), Math.cos(r)];
    const headU = uOf(R, w, it.x - f[0] * it.d / 2, it.y - f[1] * it.d / 2);
    const head = face === 'side'
      ? (Math.abs(headU - u0) < Math.abs(headU - u1) ? box(u0, u0 + 6, z0, z1, shade(col, -.1)) : box(u1 - 6, u1, z0, z1, shade(col, -.1)))
      : box(u0, u1, z0, z1, shade(col, -.1));
    const bodyS = [box(u0, u1, z0, z0 + frame, col), box(u0 + 1, u1 - 1, z0 + frame, z0 + body, shade(col, .55), 3)];
    const drawers: ReactNode[] = [];
    if (face === 'side' && (it.clrSide === 'left' || it.clrSide === 'right')) {
      const sg = it.clrSide === 'right' ? 1 : -1, en = edgeOf(R, w).n, dot = sg * (Math.cos(r) * en[0] + Math.sin(r) * en[1]);
      if (dot > 0.7) {
        const m = (u0 + u1) / 2, bw = Math.min((it.clrLen || 200) / 2, W / 2 - 4);
        drawers.push(box(m - bw - 1, m - 1, z0 + 5, z0 + frame - 3, shade(col, .2)), box(m + 1, m + bw + 1, z0 + 5, z0 + frame - 3, shade(col, .2)));
      }
    }
    g.push(...(face === 'back' ? [...bodyS, ...drawers, head] : [head, ...bodyS, ...drawers]));
  } else if (it.kind === 'wardrobe') {
    g.push(box(u0, u1, z0, z1, col), ln(u0, z0 + 8, u1, z0 + 8));
    if (face === 'front') {
      const k = Math.max(1, Math.round(W / 50));
      for (let i = 1; i < k; i++) g.push(ln(u0 + i * W / k, z0 + 8, u0 + i * W / k, z1));
      for (let i = 0; i < k; i++) { const hx = u0 + (i + (i % 2 ? .1 : .9)) * W / k; g.push(ln(hx, z0 + 95, hx, z0 + 115, shade(col, -.5), 1.6)); }
    }
  } else if (it.kind === 'storage' || it.kind === 'box') {
    g.push(box(u0, u1, z0, z1, col, 1));
    if (face === 'front' && it.kind === 'storage') {
      const bench = /bench/i.test(name), k = bench ? 2 : Math.max(1, Math.min(6, Math.round(it.h / 22)));
      for (let i = 1; i < k; i++) g.push(ln(u0 + 2, z0 + i * it.h / k, u1 - 2, z0 + i * it.h / k));
      if (!bench) for (let i = 0; i < k; i++) g.push(<circle key={n++} cx={(u0 + u1) / 2} cy={Y(z0 + (i + .5) * it.h / k)} r={1.4} fill={shade(col, -.5)} />);
    }
  } else if (it.kind === 'desk') {
    g.push(box(u0, u1, z1 - 4, z1, shade(col, -.1)), box(u0 + 1, u0 + 5, z0, z1 - 4, shade(col, -.2)), box(u1 - 5, u1 - 1, z0, z1 - 4, shade(col, -.2)));
  } else if (/monitor/i.test(name)) {
    const m = (u0 + u1) / 2, scr = Math.min(it.h, 37), neck = Math.min(4, W / 6);
    if (face === 'side') g.push(box(m - 1.5, m + 1.5, z1 - scr, z1, '#3B3733'));
    else { g.push(box(u0, u1, z1 - scr, z1, '#3B3733', 1.5)); if (face === 'front') g.push(rect(u0 + 1.5, Y(z1 - 1.5), W - 3, scr - 4, '#3d444d')); }
    g.push(box(m - neck / 2, m + neck / 2, z0 + 1.5, z1 - scr, '#7D776F'), box(m - 13, m + 13, z0, z0 + 1.5, '#7D776F'));
  } else if (/picture frame/i.test(name)) {
    if (face === 'side') g.push(box(u0, u1, z0, z1, '#3B3733'));
    else {
      g.push(box(u0, u1, z0, z1, '#2d2a26'), rect(u0 + 2.5, Y(z1 - 2.5), W - 5, it.h - 5, '#fbf8f2'));
      if (face === 'front') g.push(rect(u0 + W * .2, Y(z1 - it.h * .18), W * .6, it.h * .64, '#c9b79c'),
        <path key={n++} d={`M${u0 + W * .2} ${Y(z0 + it.h * .18)}L${u0 + W * .42} ${Y(z0 + it.h * .48)}L${u0 + W * .56} ${Y(z0 + it.h * .32)}L${u0 + W * .66} ${Y(z0 + it.h * .42)}L${u0 + W * .8} ${Y(z0 + it.h * .18)}Z`} fill="#8a9a7b" />);
    }
  } else if (it.kind === 'socket') {
    g.push(box(u0, u1, z0, z1, col, 1.2));
    if (face === 'front') {
      const k = Math.max(1, Math.round(W / 7.5)), r0 = Math.min(it.h, W / k) * .32;
      for (let i = 0; i < k; i++) { const cx = u0 + (i + .5) * W / k, cy = Y(z0 + it.h / 2);
        g.push(<circle key={n++} cx={cx} cy={cy} r={r0} fill="none" stroke="#7D776F" strokeWidth={.5} />,
          <circle key={n++} cx={cx - r0 * .38} cy={cy} r={.5} fill="#3B3733" />, <circle key={n++} cx={cx + r0 * .38} cy={cy} r={.5} fill="#3B3733" />); }
    }
  } else if (it.kind === 'bath' && /shower/i.test(name)) {
    g.push(box(u0, u1, z0, z0 + 6, col, 1));
    g.push(<rect key={n++} x={u0 + 1} y={Y(z1)} width={Math.max(0, W - 2)} height={Math.max(0, it.h - 6)} fill="#CFE3EE" fillOpacity={.35} stroke="#9FB3C2" strokeWidth={.8} />);
    g.push(ln(u0 + W * .2, z1 - 20, u0 + W * .2, z0 + 120, '#9FA4A8', 1.2), <circle key={n++} cx={u0 + W * .2} cy={Y(z1 - 20)} r={4} fill="#9FA4A8" />);
  } else if (it.kind === 'bath' && /toilet tank/i.test(name)) {
    g.push(box(u0, u1, z0, z1, col, 3));
    if (face === 'front') g.push(box((u0 + u1) / 2 - 4, (u0 + u1) / 2 + 4, z1 - 2, z1 + .5, '#9FA4A8', 1));
  } else if (it.kind === 'bath' && /toilet/i.test(name)) {
    g.push(box(u0 + W * .12, u1 - W * .12, z0, z0 + it.h * .6, col, 3), box(u0, u1, z0 + it.h * .6, z1, col, 4));
  } else if (it.kind === 'bath' && /sink/i.test(name)) {
    g.push(box(u0, u1, z0, z1, col, 4), box((u0 + u1) / 2 - 1.5, (u0 + u1) / 2 + 1.5, z1, z1 + 12, '#9FA4A8'), box((u0 + u1) / 2 - 1.5, (u0 + u1) / 2 + 7, z1 + 10, z1 + 13, '#9FA4A8'));
    if (z0 > 20) g.push(box((u0 + u1) / 2 - 3, (u0 + u1) / 2 + 3, z0 - 25, z0, '#B3ADA4'));
  } else if (it.kind === 'bath') {
    g.push(box(u0, u1, z0, z1, col, 2), ln(u0 + 2, z1 - 4, u1 - 2, z1 - 4, '#B3ADA4'));
  } else if (it.kind === 'tv') {
    g.push(box(u0, u1, z0, z1, '#3B3733', 1.5));
    if (face === 'front') g.push(rect(u0 + 2, Y(z1 - 2), W - 4, it.h - 4, '#3d444d'));
  } else if (it.kind === 'rug') {
    g.push(box(u0, u1, z0, z0 + Math.max(it.h, 1.5), col));
  } else if (/plant/i.test(name)) {
    const pot = Math.min(35, it.h * .35);
    g.push(box(u0 + W * .2, u1 - W * .2, z0, z0 + pot, '#b08968'),
      <ellipse key={n++} cx={(u0 + u1) / 2} cy={Y(z0 + pot + (it.h - pot) / 2)} rx={W / 2} ry={(it.h - pot) / 2} fill={col} stroke={stroke} strokeWidth={sw} />);
  } else if (/floor lamp/i.test(name)) {
    const m = (u0 + u1) / 2;
    g.push(box(m - 12, m + 12, z0, z0 + 2, '#7D776F'), ln(m, z0 + 2, m, z1 - 25, '#7D776F', 1.5),
      <path key={n++} d={`M${m - 18} ${Y(z1 - 25)}L${m - 10} ${Y(z1)}H${m + 10}L${m + 18} ${Y(z1 - 25)}Z`} fill="#fff3c4" stroke={stroke} strokeWidth={sw} />);
  } else if (it.kind === 'chair' || it.kind === 'round') {
    g.push(box(u0, u1, z0, z1, col, Math.min(W, it.h) * .25));
  } else {
    g.push(box(u0, u1, z0, z1, col, 1));
  }
  if (st.sel) g.push(<rect key={n++} x={u0 - 2} y={Y(z1) - 2} width={W + 4} height={it.h + 4} fill="none" stroke="#B7794F" strokeWidth={1} strokeDasharray="4 3" />);
  const fs = Math.max(5.5, Math.min(10, W / 7));
  if (W > 18) {
    const ty = it.h < 16 ? Y(z1) - 3 : Y(z0 + it.h / 2) + fs * .35, dark = it.kind === 'tv' && it.h >= 16;
    g.push(<text key={n++} x={(u0 + u1) / 2} y={ty} fontSize={fs} textAnchor="middle" fontWeight={600} fill={dark ? '#fff' : '#2B2926'} pointerEvents="none" paintOrder="stroke" stroke={dark ? 'none' : '#ffffffaa'} strokeWidth={2}>{name}</text>);
  }
  return <g data-id={it.id} opacity={op} style={{ cursor: 'move' }}>{g}</g>;
}
