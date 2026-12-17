import { useEffect, useRef, useState, type ReactNode } from 'react';
import { S } from '../store/store';
import { saveView } from '../store/storage';

/**
 * Text/number input that behaves like the original's `change` event: it commits on blur or Enter,
 * and shows the live value from the model while not being edited.
 */
export function Field({ value, onCommit, type = 'text', id, step, min, ariaLabel, placeholder }: {
  value: string | number; onCommit: (v: string) => void; type?: 'text' | 'number' | 'email';
  id?: string; step?: number; min?: number; ariaLabel?: string; placeholder?: string;
}) {
  const shown = String(value);
  const [draft, setDraft] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  // The commit target is fixed when editing starts, so selecting another item mid-edit still updates the edited one.
  const target = useRef(onCommit);
  useEffect(() => { if (document.activeElement !== ref.current) setDraft(null); }, [shown]);
  const commit = () => { if (draft !== null && draft !== shown) target.current(draft); setDraft(null); };
  return (
    <input ref={ref} id={id} type={type} step={step} min={min} aria-label={ariaLabel} placeholder={placeholder}
      value={draft ?? shown}
      onChange={e => { if (draft === null) target.current = onCommit; setDraft(e.target.value); }}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur(); } }} />
  );
}

/** A labelled field in the two-column form layout. */
export function L({ label, children }: { label: ReactNode; children?: ReactNode }) {
  return <label>{label}{children}</label>;
}

/** Collapsible group whose open/closed state is remembered in the view settings. */
export function Group({ k, title, count, children }: { k: string; title: ReactNode; count?: number; children: ReactNode }) {
  const v = S().view;
  const [open, setOpen] = useState(!v.collapsed?.[k]);
  return (
    <details className={'grp' + (k === 'custom' ? ' custom' : '')} data-key={k} open={open}
      onToggle={e => {
        const o = (e.target as HTMLDetailsElement).open; if (o === open) return;
        setOpen(o); const view = S().view; view.collapsed = { ...(view.collapsed || {}), [k]: !o }; saveView(view);
      }}>
      <summary>{title}{count != null && <span className="cnt">{count}</span>}</summary>
      {children}
    </details>
  );
}
