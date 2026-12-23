import { useCallback, useState } from 'react';
import { CATALOG, COLORS, f1, formBox, withHZ } from '../model';
import type { MyItem } from '../model';
import { S, addItem, deleteMyItem, placeMyItem, useStore } from '../store/store';
import { AccountCard } from './AccountCard';
import { AddItemDialog } from './AddItemDialog';
import { Group } from './controls';

export function Library() {
  useStore(s => s.tick);
  const [dlg, setDlg] = useState<{ edit?: MyItem } | null>(null);
  const close = useCallback(() => setDlg(null), []);
  const home = S().view.scope === 'home', mine = S().home.library || [];
  const size = (w: number, d: number, h: number) => <span className="dim">{f1(w)} × {f1(d)} × {f1(h)} cm</span>;
  return (
    <aside id="left">
      <AccountCard />
      <h1>Room planner</h1>
      <div className="note">Plan a room to scale. Set your room size, door and window on the right, click an item to add it, then drag it into place.</div>
      <div id="homeNote">You're viewing the whole home. Open a room (toolbar or double-click it) to add furniture.</div>
      <div id="palette" className="pal">
        <button className="addBtn" onClick={() => setDlg({})}>+ Add item</button>
        {mine.length > 0 && (
          <Group k="pal:mine" title="My items" count={mine.length}>
            {mine.map(m => {
              const b = formBox(m.form);
              return (
                <div className="mine" key={m.id}>
                  <button title={`Add ${m.name}`} onClick={() => placeMyItem(m)}>
                    <i className="sw" style={{ background: m.color }} />
                    <span className="nm">{m.name}{size(b.w, b.d, b.h)}</span>
                  </button>
                  <button className="act" title={`Edit ${m.name}`} aria-label={`Edit ${m.name}`} onClick={() => setDlg({ edit: m })}>✎</button>
                  <button className="act" title={`Remove ${m.name} from My items`} aria-label={`Remove ${m.name} from My items`} onClick={() => deleteMyItem(m.id)}>✕</button>
                </div>
              );
            })}
          </Group>
        )}
        {CATALOG.map(([grp, list]) => (
          <Group key={grp} k={'pal:' + grp} title={grp} count={list.length}>
            {list.map(([n, w, d, k, clr, clrSide, clrLen, form]) => {
              const b = form && formBox(form);
              return (
                <button key={n} title={`Add ${n}`}
                  onClick={() => addItem({ name: n.replace(' + 2 boxes', ''), w, d, kind: k, clr, ...(clrSide && { clrSide, clrLen }), ...(form && { form }) })}>
                  <i className="sw" style={{ background: COLORS[k] || COLORS.box }} />
                  <span className="nm">{n}{size(w, d, b ? b.h : withHZ({ name: n, kind: k }).h!)}</span>
                </button>
              );
            })}
          </Group>
        ))}
      </div>
      {dlg && <AddItemDialog edit={dlg.edit} canPlace={!home} onClose={close} />}
    </aside>
  );
}
