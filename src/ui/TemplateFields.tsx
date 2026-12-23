import { TEMPLATES } from '../model';
import type { FieldDef, FormValues } from '../model';
import { Dropdown } from './Dropdown';
import { Field } from './controls';

/**
 * The inputs of a template; only the ones relevant to the chosen options are shown.
 * With `raw`, number inputs stay empty (showing the default) until typed in; without it they commit on blur.
 */
export function TemplateFields({ t, values, raw, onChange }: {
  t: string; values: FormValues; raw?: Record<string, unknown>; onChange: (key: string, value: string | boolean) => void;
}) {
  const input = (f: FieldDef) => {
    if (f.type === 'select') return (
      <label key={f.key}>{f.label}<Dropdown value={String(values[f.key])} ariaLabel={f.label}
        options={f.options!.map(([value, label]) => ({ value, label }))} onChange={v => onChange(f.key, v)} /></label>
    );
    if (f.type === 'check') return (
      <label key={f.key} className="chk"><input type="checkbox" checked={!!values[f.key]} onChange={e => onChange(f.key, e.target.checked)} />{f.label}</label>
    );
    return (
      <label key={f.key}>{f.label}{raw
        ? <input type="number" min={f.min} value={String(raw[f.key] ?? '')} placeholder={String(f.def)} onChange={e => onChange(f.key, e.target.value)} />
        : <Field type="number" min={f.min} value={Number(values[f.key])} onCommit={v => onChange(f.key, v)} />}</label>
    );
  };
  return <div className="tplFields">{TEMPLATES[t].fields.filter(f => !f.show || f.show(values)).map(input)}</div>;
}
