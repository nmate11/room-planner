import { useState } from 'react';
import { CATALOG, COLORS, withHZ } from '../model';
import { addItem } from '../store/store';
import { AccountCard } from './AccountCard';
import { Dropdown } from './Dropdown';
import { Group } from './controls';

const KINDS = [
  { value: 'box', label: 'Box' }, { value: 'round', label: 'Round' }, { value: 'rug', label: 'Rug (walk-on)' }, { value: 'wall', label: 'Wall-mounted' },
];

export function Library() {
  const [c, setC] = useState({ name: 'My item', w: '100', d: '50', clr: '0', kind: 'box', h: '80', z: '0' });
  const up = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: e.target.value });
  const addCustom = () => {
    const w = parseFloat(c.w), d = parseFloat(c.d);
    if (!(w > 0 && d > 0)) return alert('Enter a width and depth');
    addItem({ name: c.name || 'Item', w, d, kind: c.kind, clr: Math.max(0, parseFloat(c.clr) || 0), h: Math.max(1, parseFloat(c.h) || 80), z: Math.max(0, parseFloat(c.z) || 0) });
  };
  return (
    <aside id="left">
      <AccountCard />
      <h1>Room planner</h1>
      <div className="note">Plan a room to scale. Set your room size, door and window on the right, click an item to add it, then drag it into place.</div>
      <div id="homeNote">You're viewing the whole home. Open a room (toolbar or double-click it) to add furniture.</div>
      <div id="palette" className="pal">
        {CATALOG.map(([grp, list]) => (
          <Group key={grp} k={'pal:' + grp} title={grp} count={list.length}>
            {list.map(([n, w, d, k, clr, clrSide, clrLen]) => (
              <button key={n} title={`Add ${n}`}
                onClick={() => addItem({ name: n.replace(' + 2 boxes', ''), w, d, kind: k, clr, ...(clrSide && { clrSide, clrLen }) })}>
                <i className="sw" style={{ background: COLORS[k] || COLORS.box }} />
                <span className="nm">{n}<span className="dim">{w} × {d} × {withHZ({ name: n, kind: k }).h} cm</span></span>
              </button>
            ))}
          </Group>
        ))}
      </div>
      <Group k="custom" title="Custom item">
        <label>Name<input id="cName" value={c.name} onChange={up('name')} /></label>
        <div className="row"><label>Width (cm)<input id="cW" type="number" value={c.w} onChange={up('w')} /></label><label>Depth (cm)<input id="cD" type="number" value={c.d} onChange={up('d')} /></label></div>
        <div className="row"><label>Front clearance<input id="cC" type="number" value={c.clr} onChange={up('clr')} /></label>
          <label>Shape<Dropdown value={c.kind} options={KINDS} ariaLabel="Shape" onChange={v => setC({ ...c, kind: v })} /></label></div>
        <div className="row"><label>Height (cm)<input id="cH" type="number" value={c.h} onChange={up('h')} /></label><label>Mounted at (cm)<input id="cZ" type="number" value={c.z} onChange={up('z')} /></label></div>
        <div className="btns"><button id="cAdd" onClick={addCustom}>Add custom item</button></div>
      </Group>
    </aside>
  );
}
