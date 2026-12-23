/**
 * Template ("advanced") items. An item's `form` (template + parameter values) is turned into local parts:
 * boxes and cylinders used by the floor plan, Wall view, 3D view and the collision checks alike.
 */
import { shade } from './format';
import type { Form, FormValues, Item } from './types';

export interface Part {
  /** footprint relative to the item's centre (+y = front) */
  x0: number; y0: number; x1: number; y1: number;
  /** height range above the item's own mounting height */
  z0: number; z1: number;
  round?: boolean;
  /** lighten (>0) or darken (<0) the item colour */
  shade?: number;
  color?: string;
  /** decorative: ignored by collision checks */
  deco?: boolean;
  /** pulled-out sofa bed surface */
  sleeper?: boolean;
}

export interface FieldDef {
  key: string;
  label: string;
  type: 'num' | 'select' | 'check';
  def: number | string | boolean;
  min?: number;
  options?: [string, string][];
  show?: (v: FormValues) => boolean;
}

export interface Template {
  label: string;
  fields: FieldDef[];
  kind: (v: FormValues) => string;
  parts: (v: FormValues) => Part[];
  /** mounting height above the floor */
  mount?: (v: FormValues) => number;
}

const LEG = '#3B3733', WHITE = '#FBFAF7';
const n = (v: FormValues, k: string) => Number(v[k]);
const num = (key: string, label: string, def: number, extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'num', def, min: 0, ...extra });
const sel = (key: string, label: string, options: [string, string][], extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'select', def: options[0][0], options, ...extra });
const check = (key: string, label: string, def = false, extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'check', def, ...extra });

const box = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, extra: Partial<Part> = {}): Part => ({ x0, y0, x1, y1, z0, z1, ...extra });
/** Four legs inset from the corners of a rectangle. */
function legs(x0: number, y0: number, x1: number, y1: number, z1: number, size = 5, extra: Partial<Part> = { color: LEG }): Part[] {
  if (z1 <= 0) return [];
  const s = Math.min(size, (x1 - x0) / 2, (y1 - y0) / 2), i = Math.min(3, s);
  return [[x0 + i, y0 + i], [x1 - i - s, y0 + i], [x0 + i, y1 - i - s], [x1 - i - s, y1 - i - s]]
    .map(([x, y]) => box(x, y, x + s, y + s, 0, z1, extra));
}

const isChaiseL = (v: FormValues) => v.layout === 'U' || v.layout === 'chaiseL';
const isChaiseR = (v: FormValues) => v.layout === 'U' || v.layout === 'chaiseR';

function sofaParts(v: FormValues): Part[] {
  const W = n(v, 'width'), depth = n(v, 'depth');
  const lLen = isChaiseL(v) ? Math.max(depth, n(v, 'leftLen')) : depth, rLen = isChaiseR(v) ? Math.max(depth, n(v, 'rightLen')) : depth;
  const D = Math.max(depth, lLen, rLen), x0 = -W / 2, x1 = W / 2, y0 = -D / 2, yd = y0 + depth;
  const h = n(v, 'h'), legH = Math.min(n(v, 'legH'), h - 5), seat = Math.min(h, Math.max(legH + 5, n(v, 'seatH'))), back = Math.min(n(v, 'back'), depth);
  const hasL = v.arms === 'both' || v.arms === 'left', hasR = v.arms === 'both' || v.arms === 'right';
  const arm = Math.min(n(v, 'arm'), W / 4), aL = hasL ? arm : 0, aR = hasR ? arm : 0, armH = Math.min(h, Math.max(seat, n(v, 'armH')));
  const lW = isChaiseL(v) ? Math.min(Math.max(n(v, 'leftW'), aL + 20), W / 2) : 0, rW = isChaiseR(v) ? Math.min(Math.max(n(v, 'rightW'), aR + 20), W / 2) : 0;
  const P: Part[] = [box(x0 + aL, yd > y0 + back ? y0 + back : y0, x1 - aR, yd, legH, seat, { shade: .12 })];
  if (back > 0) P.push(box(x0 + aL, y0, x1 - aR, y0 + back, legH, h));
  if (lW && lLen > depth) P.push(box(x0 + aL, yd, x0 + lW, y0 + lLen, legH, seat, { shade: .12 }));
  if (rW && rLen > depth) P.push(box(x1 - rW, yd, x1 - aR, y0 + rLen, legH, seat, { shade: .12 }));
  if (aL) P.push(box(x0, y0, x0 + aL, y0 + lLen, legH, armH, { shade: -.08 }));
  if (aR) P.push(box(x1 - aR, y0, x1, y0 + rLen, legH, armH, { shade: -.08 }));
  // side backrest along a chaise that has no armrest
  const side = n(v, 'sideBack'), thick = Math.min(back, W / 4);
  if (side > back && thick > 0) {
    if (!hasR && rW) P.push(box(x1 - thick, y0 + back, x1, y0 + Math.min(side, rLen), seat, h, { shade: -.04 }));
    if (!hasL && lW) P.push(box(x0, y0 + back, x0 + thick, y0 + Math.min(side, lLen), seat, h, { shade: -.04 }));
  }
  if (legH > 0) {
    const leg = (x: number, y: number) => P.push(box(x, y, x + 5, y + 5, 0, legH, { color: LEG }));
    leg(x0 + 3, y0 + 3); leg(x1 - 8, y0 + 3); leg(x0 + 3, y0 + lLen - 8); leg(x1 - 8, y0 + rLen - 8);
    if (lW) leg(x0 + lW - 8, y0 + lLen - 8); if (rW) leg(x1 - rW + 3, y0 + rLen - 8);
  }
  if (v.sleeper && v.open) {
    // the part of the bed that isn't already seat or chaise
    const bx0 = x0 + aL, bx1 = Math.min(bx0 + n(v, 'sleepW'), x1 - aR), by1 = y0 + back + n(v, 'sleepD');
    const gx0 = Math.max(bx0, x0 + lW), gx1 = Math.min(bx1, x1 - rW);
    if (by1 > yd && gx1 > gx0) P.push(box(gx0, yd, gx1, by1, legH, seat, { shade: .35, sleeper: true }));
  }
  return P;
}

function tableParts(v: FormValues): Part[] {
  const w = n(v, 'width'), round = v.shape === 'round', d = round ? w : n(v, 'depth'), h = n(v, 'h'), top = Math.min(n(v, 'top'), h);
  const curved = v.shape !== 'rect', P: Part[] = [];
  const under = h - top;
  if (under > 0) {
    if (v.base === 'pedestal') {
      const c = Math.max(3, Math.min(w, d) * .07), f = Math.min(w, d) * .3;
      P.push(box(-f, -f, f, f, 0, Math.min(3, under), { round: true, color: LEG }), box(-c, -c, c, c, Math.min(3, under), under, { round: true, color: LEG }));
    } else {
      // legs of a curved top sit under it, on the diagonals
      const k = curved ? Math.SQRT1_2 : 1;
      P.push(...legs(-w / 2 * k, -d / 2 * k, w / 2 * k, d / 2 * k, under, 5, { shade: -.3 }));
    }
  }
  P.push(box(-w / 2, -d / 2, w / 2, d / 2, under, h, { round: curved }));
  return P;
}

function bedParts(v: FormValues): Part[] {
  const w = n(v, 'width'), L = n(v, 'length'), frame = Math.max(5, n(v, 'frameH')), head = n(v, 'headH'), x0 = -w / 2, y0 = -L / 2;
  const hd = head > 0 ? 6 : 0, P: Part[] = [];
  if (hd) P.push(box(x0, y0, -x0, y0 + hd, 0, head, { shade: -.1 }));
  P.push(box(x0, y0 + hd, -x0, L / 2, 0, frame));
  P.push(box(x0 + 3, y0 + hd + 1, -x0 - 3, L / 2 - 3, frame, frame + 18, { color: WHITE }));
  P.push(box(x0 + 2, y0 + L * .3, -x0 - 2, L / 2 - 2, frame + 18, frame + 21, { shade: .35, deco: true }));
  const k = w >= 120 ? 2 : 1, pw = (w - 16 - (k - 1) * 8) / k;
  for (let i = 0; i < k; i++) { const px = x0 + 8 + i * (pw + 8); P.push(box(px, y0 + hd + 5, px + pw, y0 + hd + 5 + Math.min(32, L * .16), frame + 18, frame + 28, { color: WHITE, deco: true })); }
  return P;
}

function storageParts(v: FormValues): Part[] {
  const w = n(v, 'width'), d = n(v, 'depth'), h = n(v, 'h'), x0 = -w / 2, x1 = w / 2, y0 = -d / 2, y1 = d / 2;
  const legH = v.mounted ? 0 : Math.min(n(v, 'legH'), h - 5), H = h - legH, P: Part[] = legs(x0, y0, x1, y1, legH);
  if (v.style === 'open') {
    const t = Math.min(2, w / 8, H / 8), shelves = Math.max(0, Math.round(H / 35) - 1);
    P.push(box(x0, y0, x0 + t, y1, legH, h), box(x1 - t, y0, x1, y1, legH, h), box(x0 + t, y0, x1 - t, y0 + t, legH, h, { shade: -.12 }));
    for (let i = 0; i <= shelves + 1; i++) { const z = legH + i * (H - t) / (shelves + 1); P.push(box(x0 + t, y0 + t, x1 - t, y1, z, z + t)); }
    return P;
  }
  P.push(box(x0, y0, x1, y1, legH, h));
  const seam = (a: number, b: number, z0: number, z1: number) => P.push(box(a, y1, b, y1 + .5, z0, z1, { shade: -.4, deco: true }));
  const handle = (a: number, b: number, z0: number, z1: number) => P.push(box(a, y1, b, y1 + 1.5, z0, z1, { color: '#7D776F', deco: true }));
  if (v.style === 'doors') {
    const k = Math.max(1, Math.round(w / 50)), dw = w / k, mid = legH + H * .55;
    for (let i = 1; i < k; i++) seam(x0 + i * dw - .4, x0 + i * dw + .4, legH + 1, h - 1);
    for (let i = 0; i < k; i++) { const hx = x0 + (i + (i % 2 ? .12 : .88)) * dw; handle(hx - .8, hx + .8, mid - Math.min(10, H / 4), mid + Math.min(10, H / 4)); }
  } else {
    const k = Math.max(1, Math.min(8, Math.round(H / 22))), dh = H / k;
    for (let i = 1; i < k; i++) seam(x0 + 1, x1 - 1, legH + i * dh - .4, legH + i * dh + .4);
    for (let i = 0; i < k; i++) { const z = legH + (i + .65) * dh; handle(-Math.min(8, w / 4), Math.min(8, w / 4), z, z + 1.5); }
  }
  return P;
}

function chairParts(v: FormValues): Part[] {
  const w = n(v, 'width'), type = v.type, d = type === 'stool' ? w : n(v, 'depth'), h = n(v, 'h'), x0 = -w / 2, x1 = w / 2, y0 = -d / 2, y1 = d / 2;
  const seat = Math.min(h, Math.max(8, type === 'stool' ? h : n(v, 'seatH')));
  if (type === 'stool') return [...legs(x0 * .7, y0 * .7, x1 * .7, y1 * .7, seat - 5, 3.5), box(x0, y0, x1, y1, seat - 5, seat, { round: true })];
  if (type === 'armchair') {
    const arm = Math.min(14, w / 5), back = Math.min(18, d / 4), armH = Math.min(h, seat + 18), legH = Math.min(10, seat - 4);
    return [...legs(x0, y0, x1, y1, legH),
      box(x0 + arm, y0 + back, x1 - arm, y1, legH, seat, { shade: .12 }),
      box(x0 + arm, y0, x1 - arm, y0 + back, legH, h),
      box(x0, y0, x0 + arm, y1, legH, armH, { shade: -.08 }), box(x1 - arm, y0, x1, y1, legH, armH, { shade: -.08 })];
  }
  return [...legs(x0, y0, x1, y1, seat - 5, 4, { shade: -.3 }), box(x0, y0, x1, y1, seat - 5, seat), box(x0 + 2, y0, x1 - 2, y0 + 4, seat, h, { shade: -.1 })];
}

function shapeParts(v: FormValues): Part[] {
  const w = n(v, 'width'), d = n(v, 'depth'), h = n(v, 'h'), x0 = -w / 2, x1 = w / 2, y0 = -d / 2, y1 = d / 2;
  const t = Math.min(n(v, 'thick'), w / (v.shape === 'U' ? 2 : 1), d);
  if (v.shape === 'L') return [box(x0, y0, x1, y0 + t, 0, h), box(x0, y0 + t, x0 + t, y1, 0, h)].filter(p => p.y1 > p.y0);
  if (v.shape === 'U') return [box(x0, y0, x1, y0 + t, 0, h), box(x0, y0 + t, x0 + t, y1, 0, h), box(x1 - t, y0 + t, x1, y1, 0, h)].filter(p => p.y1 > p.y0);
  return [box(x0, y0, x1, y1, 0, h, { round: v.shape === 'cyl' })];
}

const MOUNT = [check('mounted', 'Wall-mounted'), num('mountZ', 'Mounted at (cm)', 120, { show: v => !!v.mounted })];
const mount = (v: FormValues) => v.mounted ? n(v, 'mountZ') : 0;

export const TEMPLATES: Record<string, Template> = {
  sofa: {
    label: 'Sofa', kind: () => 'sofa', parts: sofaParts, fields: [
      sel('layout', 'Layout', [['straight', 'Straight'], ['chaiseL', 'L, chaise left'], ['chaiseR', 'L, chaise right'], ['U', 'U-shaped']]),
      num('width', 'Total width (cm)', 220, { min: 40 }), num('depth', 'Seat depth with back (cm)', 95, { min: 30 }),
      num('h', 'Height (cm)', 84, { min: 20 }), num('seatH', 'Seat height (cm)', 45, { min: 10 }),
      num('leftW', 'Left chaise width (cm)', 85, { min: 20, show: isChaiseL }), num('leftLen', 'Left chaise length (cm)', 150, { min: 30, show: isChaiseL }),
      num('rightW', 'Right chaise width (cm)', 85, { min: 20, show: isChaiseR }), num('rightLen', 'Right chaise length (cm)', 150, { min: 30, show: isChaiseR }),
      sel('arms', 'Armrests', [['both', 'Both sides'], ['left', 'Left only'], ['right', 'Right only'], ['none', 'None']]),
      num('arm', 'Armrest width (cm)', 20, { show: v => v.arms !== 'none' }), num('armH', 'Armrest height (cm)', 60, { show: v => v.arms !== 'none' }),
      num('back', 'Back thickness (cm)', 30), num('legH', 'Leg height (cm)', 12),
      num('sideBack', 'Side back on chaise (cm)', 0, { show: v => (v.arms !== 'both' && v.layout === 'U') || (v.layout === 'chaiseL' && (v.arms === 'right' || v.arms === 'none')) || (v.layout === 'chaiseR' && (v.arms === 'left' || v.arms === 'none')) }),
      check('sleeper', 'Sofa bed'),
      num('sleepW', 'Bed length (cm)', 200, { min: 50, show: v => !!v.sleeper }), num('sleepD', 'Bed width (cm)', 130, { min: 40, show: v => !!v.sleeper }),
    ],
  },
  table: {
    label: 'Table', kind: () => 'table', parts: tableParts, fields: [
      sel('shape', 'Top shape', [['rect', 'Rectangular'], ['round', 'Round'], ['oval', 'Oval']]),
      sel('base', 'Base', [['legs', 'Four legs'], ['pedestal', 'Pedestal']]),
      num('width', 'Width / diameter (cm)', 120, { min: 10 }), num('depth', 'Depth (cm)', 70, { min: 10, show: v => v.shape !== 'round' }),
      num('h', 'Height (cm)', 75, { min: 5 }), num('top', 'Top thickness (cm)', 4, { min: 1 }),
    ],
  },
  bed: {
    label: 'Bed', kind: () => 'bed', parts: bedParts, fields: [
      num('width', 'Width (cm)', 160, { min: 40 }), num('length', 'Length (cm)', 208, { min: 80 }),
      num('frameH', 'Frame height (cm)', 35, { min: 5 }), num('headH', 'Headboard height (cm, 0 = none)', 100),
    ],
  },
  storage: {
    label: 'Storage', kind: v => v.mounted ? 'wall' : 'storage', parts: storageParts, mount, fields: [
      sel('style', 'Front', [['doors', 'Doors'], ['drawers', 'Drawers'], ['open', 'Open shelves']]),
      num('width', 'Width (cm)', 80, { min: 10 }), num('depth', 'Depth (cm)', 40, { min: 5 }), num('h', 'Height (cm)', 100, { min: 10 }),
      num('legH', 'Leg height (cm)', 0, { show: v => !v.mounted }), ...MOUNT,
    ],
  },
  chair: {
    label: 'Chair', kind: v => v.type === 'stool' ? 'round' : 'chair', parts: chairParts, fields: [
      sel('type', 'Type', [['chair', 'Chair'], ['armchair', 'Armchair'], ['stool', 'Stool']]),
      num('width', 'Width (cm)', 55, { min: 20 }), num('depth', 'Depth (cm)', 55, { min: 20, show: v => v.type !== 'stool' }),
      num('h', 'Height (cm)', 88, { min: 15 }), num('seatH', 'Seat height (cm)', 45, { min: 8, show: v => v.type !== 'stool' }),
    ],
  },
  rug: {
    label: 'Rug', kind: () => 'rug', parts: v => {
      const w = n(v, 'width'), d = v.shape === 'round' ? w : n(v, 'depth');
      return [box(-w / 2, -d / 2, w / 2, d / 2, 0, 1, { round: v.shape === 'round' })];
    }, fields: [
      sel('shape', 'Shape', [['rect', 'Rectangular'], ['round', 'Round']]),
      num('width', 'Width / diameter (cm)', 160, { min: 10 }), num('depth', 'Length (cm)', 230, { min: 10, show: v => v.shape !== 'round' }),
    ],
  },
  shape: {
    label: 'Basic shape', kind: v => v.mounted ? 'wall' : v.shape === 'cyl' ? 'round' : 'box', parts: shapeParts, mount, fields: [
      sel('shape', 'Shape', [['box', 'Box'], ['cyl', 'Cylinder'], ['L', 'L shape'], ['U', 'U shape']]),
      num('width', 'Width (cm)', 100, { min: 1 }), num('depth', 'Depth (cm)', 50, { min: 1 }), num('h', 'Height (cm)', 80, { min: 1 }),
      num('thick', 'Arm thickness (cm)', 25, { min: 1, show: v => v.shape === 'L' || v.shape === 'U' }), ...MOUNT,
    ],
  },
};

/** Colour of a part: its own, or a shade of the item colour. */
export const partFill = (it: Pick<Item, 'color'>, p: Part) => p.color ?? (p.shade ? shade(it.color, p.shade) : it.color);

/** Resolve raw input (blank = default) into a full, clamped set of values. */
export function formValues(t: string, raw: Record<string, unknown> = {}): FormValues {
  const out: FormValues = {};
  for (const f of TEMPLATES[t].fields) {
    const r = raw[f.key];
    if (f.type === 'check') out[f.key] = r == null ? (f.def as boolean) : !!r;
    else if (f.type === 'select') out[f.key] = f.options!.some(o => o[0] === r) ? r as string : f.def as string;
    else { const x = typeof r === 'number' ? r : parseFloat(String(r ?? '')); out[f.key] = Math.min(2000, Math.max(f.min ?? 0, Number.isFinite(x) ? x : f.def as number)); }
  }
  if (raw.open && out.sleeper) out.open = true;
  return out;
}

const cache = new WeakMap<Form, { key: string; parts: Part[] }>();
/** Parts of a template item, or null for a plain item. */
export function formParts(it: { form?: Form }): Part[] | null {
  const f = it.form; if (!f || !TEMPLATES[f.t]) return null;
  const key = f.t + JSON.stringify(f.v);
  let c = cache.get(f);
  if (!c || c.key !== key) cache.set(f, c = { key, parts: TEMPLATES[f.t].parts(f.v) });
  return c.parts;
}

/** Size, kind and mounting height that follow from a form. */
export function formBox(form: Form) {
  const t = TEMPLATES[form.t], P = t.parts({ ...form.v, open: false });
  const solid = P.filter(p => !p.deco);
  return {
    kind: t.kind(form.v),
    w: Math.max(...solid.map(p => p.x1)) - Math.min(...solid.map(p => p.x0)),
    d: Math.max(...solid.map(p => p.y1)) - Math.min(...solid.map(p => p.y0)),
    h: Math.max(...solid.map(p => p.z1)),
    z: t.mount?.(form.v) ?? 0,
  };
}

/** Change a template item's parameters and update its size to match. */
export function applyForm(it: Item, v: Record<string, unknown>) {
  const form = { t: it.form!.t, v: formValues(it.form!.t, v) }, b = formBox(form);
  const mountChanged = !!form.v.mounted !== !!it.form!.v.mounted || form.v.mountZ !== it.form!.v.mountZ;
  it.form = form; it.kind = b.kind; it.w = b.w; it.d = b.d; it.h = b.h;
  if (mountChanged) it.z = b.z;
}
