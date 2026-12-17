import { useState } from 'react';
import { T, f1, isRect, newRoom, polyArea, setRectSize } from '../model';
import { deleteCloudHome, listLinks, listVersions, restoreVersion, revokeLink, type LinkRow, type VersionRow } from '../cloud/cloud';
import { S, bindActive, commit, openRoom, set, useStore } from '../store/store';
import { Field } from './controls';

/** Inspector in the whole-home view: home name, room list, selected room, cloud tools, add a room. */
export function HomeInspector() {
  const s = S(), home = s.home, r = home.rooms.find(x => x.id === s.homeSel);
  const cloud = useStore(st => st.cloud);
  const total = home.rooms.reduce((t, x) => t + Math.abs(polyArea(x.room.shape)), 0);
  const [nr, setNr] = useState<{ name: string | null; w: string; h: string }>({ name: null, w: '300', h: '300' });
  const nrName = nr.name ?? `Room ${home.rooms.length + 1}`;

  const roomKey = (k: string, val: string) => {
    if (!r) return;
    if (k === 'name') r.name = val.trim() || r.name;
    else {
      const v = parseFloat(val); if (!isFinite(v)) return commit();
      if (k === 'w' || k === 'h') setRectSize(r, k === 'w' ? Math.max(50, v) : r.room.w, k === 'h' ? Math.max(50, v) : r.room.h);
      else if (k === 'x') r.x = v; else r.y = v;
    }
    commit();
  };
  const roomAct = (a: string) => {
    if (!r) return;
    if (a === 'open') return openRoom(r.id);
    if (a === 'dup') {
      const c = structuredClone(r); c.id = Math.max(...home.rooms.map(x => x.id)) + 1; c.name = r.name + ' copy';
      c.x = Math.max(...home.rooms.map(x => x.x + x.room.w)) + T; c.y = r.y;
      home.rooms.push(c); set({ homeSel: c.id });
    }
    if (a === 'del') {
      if (home.rooms.length === 1) return alert('A home needs at least one room.');
      if (!confirm(`Delete "${r.name}" and all its furniture? (⌘Z undoes it)`)) return;
      home.rooms = home.rooms.filter(x => x !== r);
      set({ homeSel: null, active: bindActive(home, s.view) });
    }
    commit();
  };
  const addRoom = () => {
    const w = parseFloat(nr.w), h = parseFloat(nr.h);
    if (!(w >= 50 && h >= 50)) return alert('Enter a width and depth of at least 50 cm');
    const id = Math.max(...home.rooms.map(x => x.id)) + 1;
    const x = Math.max(...home.rooms.map(q => q.x + q.room.w)) + T, y = Math.min(...home.rooms.map(q => q.y));
    home.rooms.push(newRoom(id, nrName.trim() || `Room ${id}`, w, h, x, y));
    setNr({ ...nr, name: null });
    set({ homeSel: id }); commit();
  };

  return <>
    <h2 style={{ marginTop: 0 }}>Home</h2>
    <label>Home name<Field id="hName" value={home.name} onCommit={v => { home.name = v.trim() || 'My home'; commit(); }} /></label>
    <div className="note" style={{ marginTop: 6 }}>{home.rooms.length} room{home.rooms.length > 1 ? 's' : ''} · {(total / 1e4).toFixed(1)} m² total</div>
    <h2>Rooms</h2>
    <div className="pal">{home.rooms.map(x => (
      <button key={x.id} className={x.id === s.homeSel ? 'on' : ''} title="Click to select, double-click to open"
        onClick={() => set({ homeSel: x.id })} onDoubleClick={() => openRoom(x.id)}>
        <i className="sw" style={{ background: '#F1ECE3' }} />
        <span className="nm">{x.name}<span className="dim">{f1(x.room.w)} × {f1(x.room.h)} cm · {(Math.abs(polyArea(x.room.shape)) / 1e4).toFixed(1)} m² · {x.items.length} items</span></span>
      </button>))}
    </div>
    {r ? <div className="card selCard"><h2>Selected room</h2>
      <label>Name<Field value={r.name} onCommit={v => roomKey('name', v)} /></label>
      {isRect(r.room)
        ? <div className="row"><label>Width (cm)<Field type="number" value={f1(r.room.w)} onCommit={v => roomKey('w', v)} /></label><label>Depth (cm)<Field type="number" value={f1(r.room.h)} onCommit={v => roomKey('h', v)} /></label></div>
        : <div className="note">{r.room.shape.length} walls · open the room to edit its shape</div>}
      <div className="row"><label>Position X (cm)<Field type="number" value={f1(r.x)} onCommit={v => roomKey('x', v)} /></label><label>Position Y (cm)<Field type="number" value={f1(r.y)} onCommit={v => roomKey('y', v)} /></label></div>
      <div className="btns"><button onClick={() => roomAct('open')}>Open room</button><button onClick={() => roomAct('dup')}>Duplicate</button><button className="danger" onClick={() => roomAct('del')}>Delete room</button></div>
    </div>
      : <div className="note" style={{ marginTop: 8 }}>Click a room to select it, double-click to open it. Drag rooms to arrange them; they snap together wall to wall.</div>}
    {cloud.user && cloud.homeId && <CloudTools />}
    <div className="card addCard"><h2>＋ Add a new room</h2>
      <label>Name<input id="nrName" value={nrName} onChange={e => setNr({ ...nr, name: e.target.value })} /></label>
      <div className="row"><label>Width (cm)<input id="nrW" type="number" value={nr.w} onChange={e => setNr({ ...nr, w: e.target.value })} /></label><label>Depth (cm)<input id="nrH" type="number" value={nr.h} onChange={e => setNr({ ...nr, h: e.target.value })} /></label></div>
      <div className="btns"><button id="nrAdd" className="primary" onClick={addRoom}>Add room</button></div>
    </div>
  </>;
}

function CloudTools() {
  const [panel, setPanel] = useState<{ t: 'loading' | 'err' | 'hist' | 'links'; v?: VersionRow[]; l?: LinkRow[] } | null>(null);
  const home = S().home;
  const showHist = async () => { setPanel({ t: 'loading' }); const v = await listVersions(); setPanel(v ? { t: 'hist', v } : { t: 'err' }); };
  const showLinks = async () => { const l = await listLinks(); if (l) setPanel({ t: 'links', l }); };
  return <>
    <h2>Cloud</h2>
    <div className="btns"><button id="cHist" onClick={showHist}>Version history</button><button id="cLinks" onClick={showLinks}>Live links</button><button id="cDel" className="danger" onClick={deleteCloudHome}>Delete home</button></div>
    <div id="cPanel">
      {panel?.t === 'loading' && <div className="note">Loading…</div>}
      {panel?.t === 'err' && <div className="note">Could not load the history.</div>}
      {panel?.t === 'hist' && (panel.v!.length ? <>
        <div className="note" style={{ margin: '8px 0 4px' }}>Snapshots are taken at most every 10 minutes; the latest 20 are kept.</div>
        <div className="pal">{panel.v!.map(v => <button key={v.id} title="Restore this version" onClick={() => restoreVersion(v.id)}>
          <span className="nm">{new Date(v.created_at).toLocaleString()}<span className="dim">version {v.version} · {v.name}</span></span><span className="dim">Restore</span></button>)}</div>
      </> : <div className="note" style={{ marginTop: 8 }}>No earlier versions yet. Snapshots are taken at most every 10 minutes while you edit.</div>)}
      {panel?.t === 'links' && (panel.l!.length
        ? <div className="pal" style={{ marginTop: 8 }}>{panel.l!.map(l => <button key={l.slug} title="Revoke this link" onClick={async () => { if (await revokeLink(l.slug)) showLinks(); }}>
          <span className="nm">{l.room_id == null ? 'Whole home' : home.rooms.find(r => r.id === l.room_id)?.name || 'Room'}<span className="dim">{new Date(l.created_at).toLocaleDateString()} · …#s={l.slug}</span></span><span className="dim">Revoke</span></button>)}</div>
        : <div className="note" style={{ marginTop: 8 }}>No live links. Create one with Share link → Live link.</div>)}
    </div>
  </>;
}
