import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

export interface Opt { value: string; label: string; disabled?: boolean }

let closeOpen: (() => void) | null = null;
/** Close any open custom dropdown (e.g. when a toolbar menu opens). */
export const closeDropdowns = () => closeOpen?.();

/**
 * Custom dropdown (no native popup). Options whose value starts with "__" are actions:
 * shown in the accent colour below a separator.
 */
export function Dropdown({ value, options, onChange, title, id, ariaLabel, style }: {
  value: string; options: Opt[]; onChange: (v: string) => void; title?: string; id?: string; ariaLabel?: string; style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null);
  const cur = options.find(o => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    closeOpen = close;
    const onDoc = (e: MouseEvent) => { const t = e.target as Node; if (!btn.current?.contains(t) && !list.current?.contains(t)) close(); };
    const onScroll = (e: Event) => { if (!list.current?.contains(e.target as Node)) close(); };
    document.addEventListener('click', onDoc); addEventListener('resize', close); document.addEventListener('scroll', onScroll, true);
    return () => {
      if (closeOpen === close) closeOpen = null;
      document.removeEventListener('click', onDoc); removeEventListener('resize', close); document.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !btn.current || !list.current) return;
    const r = btn.current.getBoundingClientRect(), L = list.current;
    L.style.minWidth = r.width + 'px';
    const h = Math.min(L.scrollHeight, 340), w = L.offsetWidth;
    L.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    L.style.top = (r.bottom + 4 + h > innerHeight - 8 && r.top - 4 - h > 8 ? r.top - 4 - h : r.bottom + 4) + 'px';
    ((L.querySelector('.dd-opt.sel') || L.querySelector('.dd-opt')) as HTMLElement | null)?.focus();
  }, [open]);

  const doOpen = () => { closeOpen?.(); document.dispatchEvent(new CustomEvent('rp-close-menus')); setOpen(true); };
  const pick = (v: string) => { setOpen(false); btn.current?.focus(); if (v !== value) onChange(v); };

  let prevAct = false;
  return (
    <div className={'dd' + (open ? ' open' : '')} data-for={id} style={style}>
      <button ref={btn} type="button" className="dd-btn" title={title} aria-label={ariaLabel || title} aria-haspopup="listbox" aria-expanded={open}
        onClick={e => { e.stopPropagation(); open ? setOpen(false) : doOpen(); }}
        onKeyDown={e => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); doOpen(); } }}>
        <span>{cur ? cur.label : ''}</span>
      </button>
      {open && createPortal(
        <div ref={list} className="dd-list show" role="listbox"
          onKeyDown={e => {
            const opts = [...list.current!.querySelectorAll<HTMLButtonElement>('.dd-opt:not([disabled])')], i = opts.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); opts[Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
            else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); setOpen(false); btn.current?.focus(); }
            e.stopPropagation();
          }}>
          {options.map((o, i) => {
            const act = o.value.startsWith('__'), sep = act && !prevAct && i > 0;
            prevAct = act;
            return [
              sep ? <div key={'s' + i} className="dd-sep" /> : null,
              <button key={o.value} type="button" role="option" aria-selected={o.value === value} disabled={o.disabled}
                className={'dd-opt' + (o.value === value ? ' sel' : '') + (act ? ' act' : '')}
                onClick={e => { e.stopPropagation(); if (!o.disabled) pick(o.value); }}>{o.label}</button>,
            ];
          })}
        </div>, document.body)}
    </div>
  );
}
