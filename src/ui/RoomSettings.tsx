import { clampOpenings, edgeOf, edgesOf, f1, isBalconyDoor, isRect, linkedOpenings, neighbourOf, opDefaults, opT0, openingsFor, polyArea, setRectSize, wallNames } from '../model';
import type { Opening, OpeningType, Room } from '../model';
import { applyShapePreset, deleteVertex, setVertex, toggleEditWalls } from '../store/roomEdit';
import { S, commit, setView, toast } from '../store/store';
import { Dropdown, type Opt } from './Dropdown';
import { Field, Group } from './controls';

/** Ceiling change: keep door heights and windows below the new ceiling. */
function setCeiling(R: Room, v: number) {
  R.ceiling = Math.max(150, v || 0);
  for (const o of R.openings) {
    if (o.h != null) o.h = Math.min(o.h, R.ceiling);
    if (o.type === 'window') { o.head = Math.min(o.head!, R.ceiling); o.sill = Math.min(o.sill!, o.head - 10); }
  }
}

export function RoomSettings() {
  const s = S(), rm = s.active, R = rm.room;
  return (
    <div id="roomSettings">
      <Group k="room" title="Room settings">
        <div className="note">Inner dimensions of the room. Measure with a tape measure for the best results.</div>
        <div className="row" style={{ gridTemplateColumns: '1fr' }}><label>Room name<Field id="rName" value={rm.name || ''} onCommit={v => { rm.name = v.trim() || rm.name; commit(); }} /></label></div>
        <div className="row"><label>Ceiling height (cm)<Field id="rC" type="number" value={R.ceiling} onCommit={v => { setCeiling(R, parseFloat(v)); commit(); }} /></label><label>&nbsp;</label></div>
        <h2>Shape &amp; walls</h2>
        <ShapeBox />
        <h2>Doors, windows &amp; openings</h2>
        <OpeningsBox />
        <h2>View</h2>
        <div className="row"><label>Snap grid (cm)<Field id="grid" type="number" min={0} value={R.grid} onCommit={v => { R.grid = Math.max(0, parseFloat(v) || 0); commit(); }} /></label><label>&nbsp;</label></div>
        <label className="chk"><input id="showGrid" type="checkbox" checked={R.showGrid} onChange={e => { R.showGrid = e.target.checked; commit(); }} /> Show grid</label>
        <label className="chk"><input id="showClr" type="checkbox" checked={R.showClr} onChange={e => { R.showClr = e.target.checked; commit(); }} /> Show clearance zones</label>
        <label className="chk"><input id="showDims" type="checkbox" checked={R.showDims} onChange={e => { R.showDims = e.target.checked; commit(); }} /> Show distances to walls</label>
      </Group>
    </div>
  );
}

function ShapeBox() {
  const s = S(), rm = s.active, R = rm.room, E = edgesOf(R), names = wallNames(R), rect = isRect(R), ed = s.editWalls, v = s.selVtx;
  return <div id="shapeBox">
    {rect
      ? <div className="row">
        <label>Width (cm)<Field id="rW" type="number" value={f1(R.w)} onCommit={x => { setRectSize(rm, Math.max(50, parseFloat(x) || R.w), R.h); commit(); }} /></label>
        <label>Depth (cm)<Field id="rH" type="number" value={f1(R.h)} onCommit={x => { setRectSize(rm, R.w, Math.max(50, parseFloat(x) || R.h)); commit(); }} /></label>
      </div>
      : <div className="note">{E.length} walls · {(Math.abs(polyArea(R.shape)) / 1e4).toFixed(2)} m² · {f1(R.w)} × {f1(R.h)} cm overall</div>}
    <div className="btns">
      <button id="editWalls" className={ed ? 'primary' : ''} onClick={() => toggleEditWalls()}>{ed ? 'Done editing walls' : 'Edit walls'}</button>
      <button title="Rectangle" onClick={() => applyShapePreset('rect')}>▭ Rectangle</button>
      <button title="L-shaped room" onClick={() => applyShapePreset('L')}>L</button>
      <button title="U-shaped room" onClick={() => applyShapePreset('U')}>U</button>
    </div>
    {ed && <>
      <div className="note" style={{ marginTop: 8 }}>Drag a corner to move it. It snaps to {R.grid || 5} cm and lines up with neighbouring corners; hold Alt to place it freely, at any angle. Click ＋ on a wall to add a corner, select a corner and press Delete to remove it. Esc finishes.</div>
      {v != null && R.shape[v] && <>
        <div className="row">
          <label>Corner X (cm)<Field id="vX" type="number" value={f1(R.shape[v][0])} onCommit={x => setVertex(v, parseFloat(x) || 0, R.shape[v][1])} /></label>
          <label>Corner Y (cm)<Field id="vY" type="number" value={f1(R.shape[v][1])} onCommit={y => setVertex(v, R.shape[v][0], parseFloat(y) || 0)} /></label>
        </div>
        <div className="btns"><button id="vDel" className="danger" onClick={() => deleteVertex(v)}>Delete corner</button></div>
      </>}
    </>}
    <div className="pal walls">
      {E.map(e => <button key={e.i} className={s.view.wall === e.i ? 'on' : ''} title="Show in Wall view" onClick={() => setView({ wall: e.i })}>
        <span className="nm">{names[e.i]}</span><span className="len">{(e.L / 100).toFixed(2)} m</span></button>)}
    </div>
  </div>;
}

const TYPE_OPTS: Opt[] = [{ value: 'door', label: 'Door' }, { value: 'window', label: 'Window' }, { value: 'opening', label: 'Opening (no door)' }];
const TITLE: Record<OpeningType, string> = { door: 'Door', window: 'Window', opening: 'Opening' };

function OpeningsBox() {
  const s = S(), rm = s.active, R = rm.room, E = edgesOf(R), names = wallNames(R), all = openingsFor(s.home, rm);
  const wallOpts: Opt[] = E.map(e => ({ value: String(e.i), label: `${names[e.i]} · ${(e.L / 100).toFixed(2)} m` }));
  const change = (o: Opening, f: string, v: string) => {
    if (f === 'from') { const t0 = opT0(R, o); o.from = v as Opening['from']; o.pos = v === 'start' ? t0 : E[o.wall].L - t0 - o.w; }
    else if (f === 'type') { o.type = v as OpeningType; opDefaults(o); }
    else if (f === 'wall') o.wall = +v;
    else if (f === 'hinge' || f === 'swing') (o as unknown as Record<string, string>)[f] = v;
    else { const x = parseFloat(v); if (!isFinite(x)) return commit(); (o as unknown as Record<string, number>)[f] = Math.max(0, x); }
    if (o.type === 'window') { o.head = Math.min(Math.max(o.head!, 20), R.ceiling); o.sill = Math.min(o.sill!, o.head - 10); }
    if (o.h != null) o.h = Math.min(Math.max(o.h, 50), R.ceiling);
    clampOpenings(R); commit();
  };
  const add = (type: OpeningType) => {
    const e = edgeOf(R, s.view.wall), w = Math.min(type === 'window' ? 120 : 80, e.L);
    const o = opDefaults({ id: Math.max(0, ...R.openings.map(x => x.id)) + 1, type, wall: e.i, from: 'start', pos: Math.max(0, (e.L - w) / 2), w } as Opening);
    R.openings.push(o); clampOpenings(R); commit();
    toast(`${type[0].toUpperCase() + type.slice(1)} added to the ${names[e.i].toLowerCase()}`);
  };
  const num = (o: Opening, f: keyof Opening, label: string, v: number) =>
    <label>{label}<Field type="number" value={f1(v)} onCommit={x => change(o, f, x)} /></label>;
  return <div id="openingsBox">
    {R.openings.length ? R.openings.map((o, k) => {
      const live = { ...o, t0: opT0(R, o) }, balc = o.type === 'door' && isBalconyDoor(live, all);
      const T0 = balc ? 'Balcony door' : TITLE[o.type], nb = o.type !== 'window' ? neighbourOf(s.home, rm, live) : null;
      const dd = (f: string, opts: Opt[], val: string, label: string) =>
        <label>{label}<Dropdown value={val} options={opts} ariaLabel={label} onChange={v => change(o, f, v)} /></label>;
      return <div key={o.id} className="opCard" data-op={o.id}>
        <div className="opHead"><b>{T0} {k + 1}{nb && <> <span className="note">→ {nb}</span></>}</b>
          <button className="x" title="Remove" onClick={() => { R.openings = R.openings.filter(x => x !== o); commit(); }}>×</button></div>
        <div className="row">{dd('type', TYPE_OPTS, o.type, 'Type')}{dd('wall', wallOpts, String(o.wall), 'Wall')}</div>
        <div className="row">{dd('from', [{ value: 'start', label: 'left corner' }, { value: 'end', label: 'right corner' }], o.from, 'Measured from')}{num(o, 'pos', 'Distance (cm)', o.pos)}</div>
        <div className="row">{num(o, 'w', 'Width (cm)', o.w)}{o.type === 'window' ? num(o, 'sill', 'Sill height (cm)', o.sill ?? 110) : num(o, 'h', 'Height (cm)', o.h ?? 211)}</div>
        {o.type === 'door' && <div className="row">
          {dd('hinge', [{ value: 'start', label: 'left' }, { value: 'end', label: 'right' }], o.hinge || 'start', 'Hinge side')}
          {dd('swing', [{ value: 'in', label: 'into this room' }, { value: 'out', label: 'outward' }], o.swing || 'in', 'Opens')}
        </div>}
        {o.type === 'window' && <div className="row">{num(o, 'head', 'Top of window (cm)', o.head ?? 240)}<label>&nbsp;</label></div>}
        {balc && <div className="note">Overlaps a window on the same wall, so it's shown as a glazed balcony door.</div>}
      </div>;
    }) : <div className="note">No doors or windows yet.</div>}
    {linkedOpenings(s.home, rm).map(l => <div key={String(l.id)} className="opCard linked">
      <div className="opHead"><b>{l.type === 'door' ? 'Door' : 'Opening'} from {l.fromRoom}</b></div>
      <div className="note">{names[l.wall]} · {f1(l.w)} cm wide{l.type === 'door' ? ` · opens ${l.swing === 'in' ? 'into this room' : `into ${l.fromRoom}`}` : ''}. Edit it in {l.fromRoom}.</div>
    </div>)}
    <div className="note" style={{ marginTop: 6 }}>Left and right are as seen standing in the room, facing the wall.</div>
    <div className="btns"><button onClick={() => add('door')}>＋ Door</button><button onClick={() => add('window')}>＋ Window</button><button onClick={() => add('opening')}>＋ Opening</button></div>
  </div>;
}
