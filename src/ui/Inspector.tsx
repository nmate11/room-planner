import { useEffect, useRef } from 'react';
import { MATERIALS, TEMPLATES, applyForm, f1 } from '../model';
import type { Item } from '../model';
import { S, commit, itemAction, touch, useStore } from '../store/store';
import { Dropdown } from './Dropdown';
import { TemplateFields } from './TemplateFields';
import { Field } from './controls';
import { HomeInspector } from './HomeInspector';
import { RoomSettings } from './RoomSettings';

const NUM = ['w', 'd', 'h', 'z', 'x', 'y', 'rot', 'clr', 'clrLen'];

export function Inspector() {
  useStore(s => s.tick);
  const s = S(), home = s.view.scope === 'home';
  return (
    <aside id="right">
      <div id="props">{home ? <HomeInspector /> : <ItemProps />}</div>
      {!home && <RoomSettings />}
    </aside>
  );
}

function setProp(it: Item, k: string, raw: string) {
  const rec = it as unknown as Record<string, unknown>, num = NUM.includes(k);
  let v: number | string = num ? parseFloat(raw) : raw;
  if (k === 'clrLen' && !isFinite(v as number)) { delete it.clrLen; return commit(); }
  if (num && !isFinite(v as number)) return commit();
  if (k === 'rot') v = (((v as number) % 360) + 360) % 360;
  if ((k === 'w' || k === 'd' || k === 'h') && (v as number) < 1) v = 1;
  if ((k === 'z' || k === 'clr') && (v as number) < 0) v = 0;
  rec[k] = v; commit();
}

function setForm(it: Item, k: string, v: string | boolean) {
  applyForm(it, { ...it.form!.v, [k]: v }); commit();
}

function ItemProps() {
  const s = S(), it = s.active.items.find(i => i.id === s.selId);
  if (!it) return <>
    <h2 style={{ marginTop: 0 }}>Inspector</h2>
    <div className="note">Click a piece of furniture to edit it. The <b>front</b> is the side with the thick line, or the foot end of a bed. The hatched zone is the free space it needs: door swing, a pulled-out chair, or the MALM storage boxes (62 cm, switch the side if you put them on the other side).</div>
  </>;
  const F = (k: string, label: string, v: string | number, step?: number) =>
    <label>{label}<Field type="number" step={step} value={v} onCommit={x => setProp(it, k, x)} /></label>;
  return <>
    <h2 style={{ marginTop: 0 }}>Inspector</h2>
    <div className="ttl"><span className="sw" style={{ background: it.color }} /><Field value={it.name} ariaLabel="Name" onCommit={x => setProp(it, 'name', x)} /></div>
    <h2>Dimensions</h2>
    {it.form && <>
      {TEMPLATES[it.form.t].fields.some(f => f.key === 'sleeper') && !!it.form.v.sleeper &&
        <label className="chk"><input type="checkbox" checked={!!it.form.v.open} onChange={e => setForm(it, 'open', e.target.checked)} />Show as bed (pulled out)</label>}
      <TemplateFields t={it.form.t} values={it.form.v} onChange={(k, v) => setForm(it, k, v)} />
    </>}
    {!it.form && <div className="row">{F('w', 'Width (cm)', it.w)}{F('d', 'Depth (cm)', it.d)}</div>}
    <div className="row">{F('x', 'Centre X (cm)', f1(it.x))}{F('y', 'Centre Y (cm)', f1(it.y))}</div>
    <div className="row">{!it.form && F('h', 'Height (cm)', it.h)}{F('z', 'Mounted at (cm from floor)', f1(it.z))}</div>
    <div className="row">{F('rot', 'Rotation (°)', it.rot, 15)}{F('clr', 'Access zone depth (cm)', it.clr)}</div>
    <div className="row">
      <label>Access zone side<Dropdown value={it.clrSide || 'front'} ariaLabel="Access zone side" options={['front', 'back', 'left', 'right'].map(o => ({ value: o, label: o }))} onChange={v => setProp(it, 'clrSide', v)} /></label>
      {F('clrLen', 'Zone length (cm, blank = full)', it.clrLen || '')}
    </div>
    <h2>Material</h2>
    <div className="swatches">
      {MATERIALS.map(([n, c]) => <button key={c} className={'swatch' + (it.color.toLowerCase() === c.toLowerCase() ? ' on' : '')} title={n} style={{ background: c }} onClick={() => { it.color = c; commit(); }} />)}
      <label className="swatch custom" title="Custom colour"><ColorInput it={it} /></label>
    </div>
    <h2>Actions</h2>
    <div className="btns">
      <button onClick={() => itemAction('rotl')}>⟲ 90°</button><button onClick={() => itemAction('rotr')}>⟳ 90°</button>
      <button onClick={() => itemAction('dup')}>Duplicate</button><button className="danger" onClick={() => itemAction('del')}>Delete</button>
    </div>
  </>;
}

/** Colour picker: previews while picking, records one undo step when the picker closes (native `change`). */
function ColorInput({ it }: { it: Item }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current!, on = () => commit();
    el.addEventListener('change', on); return () => el.removeEventListener('change', on);
  }, []);
  return <input ref={ref} type="color" value={it.color} onChange={e => { it.color = e.target.value; touch(); }} />;
}
