import { useEffect, useRef, useState, type ReactNode } from 'react';
import { STARTER_ITEMS, makeItem } from '../model';
import type { Layout, ViewMode } from '../model';
import { cloudLayoutDelete, cloudLayoutUpsert } from '../cloud/cloud';
import { onShare } from '../cloud/share';
import { S, banner, commit, hideBanner, isHome, nextId, openHome, openRoom, setRoomContent, setView, toast, undo, useStore } from '../store/store';
import { getLayouts, saveView, setLayouts } from '../store/storage';
import { Dropdown, closeDropdowns } from './Dropdown';
import { exportJson, exportPngs, importJsonFile } from './files';

let closeMenu: (() => void) | null = null;
export const closeMenus = () => closeMenu?.();

function Menu({ id, label, title, icon, className, children }: { id: string; label: ReactNode; title: string; icon?: boolean; className?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    closeMenu = close;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('click', onDoc); document.addEventListener('keydown', onKey); document.addEventListener('rp-close-menus', close);
    return () => {
      if (closeMenu === close) closeMenu = null;
      document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); document.removeEventListener('rp-close-menus', close);
    };
  }, [open]);
  return (
    <div ref={ref} className={'menu' + (open ? ' open' : '') + (className ? ' ' + className : '')} id={id}>
      <button className={'mbtn' + (icon ? ' icon' : '')} title={title} aria-haspopup="menu" aria-expanded={open}
        onClick={e => { e.stopPropagation(); const o = !open; closeMenus(); closeDropdowns(); setOpen(o); }}>{label}</button>
      <div className="mlist">{open && children(() => setOpen(false))}</div>
    </div>
  );
}

const PanelIcon = ({ right }: { right?: boolean }) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3"><rect x="1.5" y="2.5" width="13" height="11" rx="2" /><line x1={right ? 10 : 6} y1="2.5" x2={right ? 10 : 6} y2="13.5" /></svg>;

export function showKeys() {
  banner(<><b>Keyboard &amp; mouse</b><div className="keys">
    <b>Drag</b><span>move furniture (hold Alt to turn off snapping)</span>
    <b>R / ⇧R</b><span>rotate the selected item</span>
    <b>Arrows</b><span>nudge 1 cm, ⇧ = 10 cm (in Wall view ↑↓ change the height)</span>
    <b>Delete · ⌘D · ⌘Z</b><span>delete · duplicate · undo</span>
    <b>⌘/Ctrl + scroll, pinch</b><span>zoom; scroll or drag empty space to pan; + − 0 keys</span>
    <b>Click a wall</b><span>show that wall in Wall view</span>
    <b>Whole home</b><span>drag rooms to arrange, double-click (or Enter) to open a room</span>
    <b>3D view</b><span>drag to orbit, scroll to zoom, right-drag to pan; click an item to select it</span>
  </div></>, [['Close', hideBanner]]);
}

export function addRoomFlow() {
  if (!isHome()) openHome();
  setTimeout(() => { const n = document.getElementById('nrName') as HTMLInputElement | null; if (n) { n.focus(); n.select(); } }, 0);
}

function LayoutsMenu() {
  const name = S().active.name;
  return <Menu id="mLayouts" className="roomOnly" label="Layouts ▾" title="Saved layouts for this room">{close => {
    const L = getLayouts(), names = Object.keys(L);
    const load = (n: string) => { setRoomContent(structuredClone(L[n])); useStore.setState({ selId: null }); commit(); toast(`Loaded “${n}”`); close(); };
    const del = (n: string) => { if (!confirm(`Delete layout "${n}"?`)) return; delete L[n]; setLayouts(L); cloudLayoutDelete(n); useStore.setState(st => ({ tick: st.tick + 1 })); };
    const save = () => {
      close();
      const n = prompt('Layout name:', `Layout ${names.length + 1}`); if (!n) return;
      const a = S().active, L2 = getLayouts(); L2[n] = { room: a.room, items: a.items } as Layout; setLayouts(L2);
      cloudLayoutUpsert(n, L2[n]);
    };
    const starter = () => { close(); const a = S().active; a.items = STARTER_ITEMS.map(o => makeItem(nextId(), structuredClone(o))); useStore.setState({ selId: null }); commit(); };
    const clear = () => { close(); if (!confirm('Remove all furniture?')) return; S().active.items = []; useStore.setState({ selId: null }); commit(); };
    return <>
      <div className="mhead">Load into “{name}”</div>
      {names.length ? names.map(n => <div className="mrow" key={n}><button onClick={e => { e.stopPropagation(); load(n); }}>{n}</button>
        <button className="x" title="Delete this layout" onClick={e => { e.stopPropagation(); del(n); }}>×</button></div>) : <div className="mnote">No saved layouts yet</div>}
      <hr />
      <button onClick={save}>Save current room as layout…</button>
      <button onClick={starter}>Reset to starter layout</button>
      <button style={{ color: 'var(--bad)' }} onClick={clear}>Clear room</button>
    </>;
  }}</Menu>;
}

const MODES: [ViewMode, string, string][] = [['plan', 'Floor plan', 'Plan'], ['wall', 'Wall view', 'Wall'], ['both', 'Both', 'Both'], ['3d', '3D view', '3D']];
export const effectiveMode = (): ViewMode => { const v = S().view; return v.scope === 'home' && (v.mode === 'wall' || v.mode === 'both') ? 'plan' : v.mode; };

export function Toolbar({ planRef, elevRef }: { planRef: React.RefObject<SVGSVGElement>; elevRef: React.RefObject<SVGSVGElement> }) {
  useStore(s => s.tick);
  const s = S(), home = s.view.scope === 'home', m = effectiveMode(), file = useRef<HTMLInputElement>(null);
  const roomOpts = [{ value: 'home', label: `🏠 ${s.home.name} · whole home` }, ...s.home.rooms.map(r => ({ value: String(r.id), label: r.name })), { value: '__add', label: '＋ Add room…' }];
  const toggle = (k: 'hideLeft' | 'hideRight') => { const v = S().view; v[k] = !v[k]; saveView(v); useStore.setState(st => ({ tick: st.tick + 1 })); };
  return (
    <div id="toolbar">
      <button id="tglLeft" className={'icon' + (s.view.hideLeft ? ' off' : '')} title={s.view.hideLeft ? 'Show library' : 'Hide library'} onClick={() => toggle('hideLeft')}><PanelIcon /></button>
      <Dropdown id="roomSel" title="Switch between rooms or the whole home" value={home ? 'home' : String(s.view.room)} options={roomOpts}
        onChange={v => v === '__add' ? addRoomFlow() : v === 'home' ? openHome() : openRoom(+v)} />
      <span id="modeSw" className="seg" title="Which views to show">
        {MODES.map(([k, label, short]) => {
          const dis = home && (k === 'wall' || k === 'both');
          return <button key={k} data-mode={k} className={m === k ? 'on' : ''} disabled={dis} title={dis ? 'Wall view is available when a single room is open' : ''}
            onClick={() => { setView({ mode: k }); if (k !== 'both') useStore.setState({ activePane: k === 'wall' ? 'elev' : 'plan' }); }}><span className="lg">{label}</span><span className="sm">{short}</span></button>;
        })}
      </span>
      <span className="grow" />
      <button id="undo" className="icon" title="Undo (⌘Z)" onClick={undo}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5.5 4 2.5 7l3 3" /><path d="M2.5 7h7a4 4 0 0 1 0 8H7" /></svg></button>
      {!home && <LayoutsMenu />}
      <button id="share" className="primary" title="Share this room or home" onClick={onShare}>Share</button>
      <Menu id="mMore" icon title="More" label={<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="3.5" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="12.5" cy="8" r="1.3" /></svg>}>{close => <>
        <button onClick={() => { close(); exportPngs(planRef.current, elevRef.current); }}>Export PNG</button>
        <button onClick={() => { close(); exportJson(); }}>Export JSON</button>
        <button onClick={() => { close(); file.current?.click(); }}>Import JSON…</button>
        <hr /><button onClick={() => { close(); showKeys(); }}>Keyboard shortcuts</button>
      </>}</Menu>
      <button id="tglRight" className={'icon' + (s.view.hideRight ? ' off' : '')} title={s.view.hideRight ? 'Show inspector' : 'Hide inspector'} onClick={() => toggle('hideRight')}><PanelIcon right /></button>
      <input ref={file} id="importFile" type="file" accept=".json,application/json" hidden
        onChange={async e => { const f = e.target.files?.[0]; if (f) await importJsonFile(f); e.target.value = ''; }} />
    </div>
  );
}
