import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { COLORS, MATERIALS, TEMPLATES, f1, formBox, formParts, formValues, partFill } from '../model';
import type { MyItem, Part } from '../model';
import { placeMyItem, saveMyItem } from '../store/store';
import { TemplateFields } from './TemplateFields';

const TYPES = Object.entries(TEMPLATES).map(([value, t]) => ({ value, label: t.label }));

/** Build a new template item, or edit one of "My items". Unmounting it clears every field. */
export function AddItemDialog({ edit, canPlace, onClose }: { edit?: MyItem; canPlace: boolean; onClose: () => void }) {
  const [t, setT] = useState(edit?.form.t ?? 'sofa');
  const [raw, setRaw] = useState<Record<string, unknown>>(edit ? { ...edit.form.v, open: false } : {});
  const [name, setName] = useState(edit?.name ?? '');
  const [color, setColor] = useState<string | null>(edit?.color ?? null);
  const [clr, setClr] = useState(edit ? String(edit.clr) : '');

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest?.('.dd-list')) onClose(); };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const form = { t, v: formValues(t, raw) }, box = formBox(form);
  const fill = color ?? COLORS[box.kind] ?? COLORS.box;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = { name: name.trim() || TEMPLATES[t].label, color: fill, clr: Math.max(0, parseFloat(clr) || 0), form };
    saveMyItem(m, edit?.id);
    if (!edit && canPlace) placeMyItem(m);
    onClose();
  };

  return createPortal(
    <div className="modal" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="dialog" role="dialog" aria-modal="true" aria-label={edit ? 'Edit item' : 'Add item'} onSubmit={submit}>
        <h1>{edit ? 'Edit item' : 'Add item'}</h1>
        <div className="types" role="group" aria-label="Type">
          {TYPES.map(o => <button type="button" key={o.value} className={o.value === t ? 'on' : ''} aria-pressed={o.value === t}
            onClick={() => { if (o.value !== t) { setT(o.value); setRaw({}); } }}>{o.label}</button>)}
        </div>
        <div className="dlgBody">
          <div className="dlgFields">
            <label>Name<input value={name} autoFocus placeholder={TEMPLATES[t].label} onChange={e => setName(e.target.value)} /></label>
            <TemplateFields t={t} values={form.v} raw={raw} onChange={(k, v) => setRaw(r => ({ ...r, [k]: v }))} />
            <label>Free space in front (cm)<input type="number" min={0} value={clr} placeholder="0" onChange={e => setClr(e.target.value)} /></label>
          </div>
          <div className="dlgSide">
            <Preview parts={formParts({ form })!} color={fill} view="top" />
            <Preview parts={formParts({ form })!} color={fill} view="front" />
            <div className="note">{f1(box.w)} × {f1(box.d)} × {f1(box.h)} cm</div>
            <div className="swatches">
              {MATERIALS.map(([n, c]) => <button type="button" key={c} title={n} aria-label={n} style={{ background: c }}
                className={'swatch' + (fill.toLowerCase() === c.toLowerCase() ? ' on' : '')} onClick={() => setColor(c)} />)}
              <label className="swatch custom" title="Custom colour"><input type="color" value={fill} onChange={e => setColor(e.target.value)} /></label>
            </div>
          </div>
        </div>
        <div className="btns">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary">{edit ? 'Save' : canPlace ? 'Add to room' : 'Save to My items'}</button>
        </div>
      </form>
    </div>, document.body);
}

function Preview({ parts, color, view }: { parts: Part[]; color: string; view: 'top' | 'front' }) {
  const top = view === 'top';
  const shapes = [...parts].sort((a, b) => top ? a.z1 - b.z1 : a.y1 - b.y1)
    .map(p => ({ p, x: p.x0, y: top ? p.y0 : -p.z1, w: p.x1 - p.x0, h: top ? p.y1 - p.y0 : p.z1 - p.z0 }));
  const x0 = Math.min(...shapes.map(s => s.x)), y0 = Math.min(...shapes.map(s => s.y));
  const w = Math.max(...shapes.map(s => s.x + s.w)) - x0, h = Math.max(...shapes.map(s => s.y + s.h)) - y0, m = Math.max(w, h) * .03 + 1;
  return (
    <figure>
      <svg viewBox={`${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m}`} role="img" aria-label={`${view} view`}>
        {shapes.map(({ p, ...s }, i) => {
          const look = { fill: partFill({ color }, p), stroke: '#6E675E', strokeWidth: .7, vectorEffect: 'non-scaling-stroke' };
          return p.round && top
            ? <ellipse key={i} cx={s.x + s.w / 2} cy={s.y + s.h / 2} rx={s.w / 2} ry={s.h / 2} {...look} />
            : <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} {...look} />;
        })}
      </svg>
      <figcaption>{top ? 'From above (front at the bottom)' : 'From the front'}</figcaption>
    </figure>
  );
}
