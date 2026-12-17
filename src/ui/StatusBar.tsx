import { analyze, edgesOf, f1, homeIssues, isRect, polyArea } from '../model';
import { S, useStore } from '../store/store';

export function StatusBar() {
  useStore(s => s.tick);
  const s = S();
  if (s.view.scope === 'home') {
    const h = s.home, total = h.rooms.reduce((t, r) => t + Math.abs(polyArea(r.room.shape)), 0), iss = homeIssues(h);
    return <div id="status">
      <b>{h.name}</b> · {h.rooms.length} room{h.rooms.length > 1 ? 's' : ''} · total floor <b>{(total / 1e4).toFixed(1)} m²</b> · {h.rooms.reduce((t, r) => t + r.items.length, 0)} items<br />
      {iss.length ? iss.map((m, i) => <span key={i}>{i > 0 && <br />}<span className="msg-warn">⚠️ {m}</span></span>)
        : <span className="msg-ok">✓ Rooms don't overlap · drag rooms to arrange them, double-click a room to open it</span>}
    </div>;
  }
  const rm = s.active, R = rm.room, A = analyze(s.home, rm), E = edgesOf(R);
  const pct = Math.round((1 - A.used / A.area) * 100);
  const uniq = [...new Map(A.msgs.map(m => [m[1], m])).values()];
  return <div id="status">
    <b>{isRect(R) ? `${f1(R.w)} × ${f1(R.h)} cm` : `${E.length} walls`}</b> · floor {(A.area / 1e4).toFixed(2)} m² · furniture {(A.used / 1e4).toFixed(2)} m² · <b>{pct}% floor free</b> (rugs not counted) · {rm.items.length} items<br />
    {uniq.length ? uniq.map(([k, m], i) => <span key={i}>{i > 0 && <br />}<span className={'msg-' + k}>{k === 'bad' ? '⛔' : '⚠️'} {m}</span></span>)
      : <span className="msg-ok">✓ No collisions, door swing is clear, all fronts accessible</span>}
  </div>;
}

export function Banner() {
  const b = useStore(s => s.banner);
  if (!b) return <div id="banner" />;
  return <div id="banner" className={'show' + (b.bad ? ' bad' : '')}>
    <span className="msg">{b.msg}</span>
    {b.buttons.map(([t, fn], i) => <button key={i} data-bi={i} onClick={fn}>{t}</button>)}
  </div>;
}

export function Toast() {
  const t = useStore(s => s.toast);
  return <div id="toast" className={t ? 'show' : ''}>{t?.msg}</div>;
}
