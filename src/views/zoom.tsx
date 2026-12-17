import { useEffect, type RefObject } from 'react';
import { S, touch, type Pane, type Zoom } from '../store/store';

// Zoom & pan per pane; the fitted view is k = 1.
type VB = [number, number, number, number];
const base: Record<Pane, VB | null> = { plan: null, elev: null };

/** Compute the viewBox for a pane from its fitted box and the current zoom (and remember the fitted box). */
export function viewBox(key: Pane, b: VB): VB {
  base[key] = b;
  const z = S().zoom[key], [x, y, w, h] = b, w2 = w / z.k, h2 = h / z.k;
  return [x + (w - w2) / 2 + z.dx, y + (h - h2) / 2 + z.dy, w2, h2];
}
export const zoomLabel = (z: Zoom) => z.k === 1 && !z.dx && !z.dy ? 'Fit' : Math.round(z.k * 100) + '%';

export function zoomAt(key: Pane, factor: number, px?: number, py?: number) {
  const b = base[key]; if (!b) return;
  const z = S().zoom[key], [x, y, w, h] = b, w2 = w / z.k, h2 = h / z.k;
  const cur = { x: x + (w - w2) / 2 + z.dx, y: y + (h - h2) / 2 + z.dy, width: w2, height: h2 };
  const k2 = Math.max(0.25, Math.min(10, z.k * factor));
  if (px == null || py == null) { px = cur.x + cur.width / 2; py = cur.y + cur.height / 2; }
  const f = z.k / k2, nx = px - (px - cur.x) * f, ny = py - (py - cur.y) * f;
  z.k = k2; z.dx = nx - (x + (w - w / k2) / 2); z.dy = ny - (y + (h - h / k2) / 2);
  touch();
}

export function svgPt(el: SVGSVGElement, e: { clientX: number; clientY: number }) {
  const p = el.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(el.getScreenCTM()!.inverse());
}

let pan: { key: Pane; el: SVGSVGElement; x: number; y: number } | null = null;
export function startPan(key: Pane, el: SVGSVGElement, e: React.PointerEvent) {
  pan = { key, el, x: e.clientX, y: e.clientY };
  try { el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  el.classList.add('panning');
}
export function movePan(e: { clientX: number; clientY: number }) {
  if (!pan) return false;
  const a = pan.el.getScreenCTM()?.a || 1, z = S().zoom[pan.key];
  z.dx -= (e.clientX - pan.x) / a; z.dy -= (e.clientY - pan.y) / a; pan.x = e.clientX; pan.y = e.clientY;
  touch(); return true;
}
export function endPan() { if (pan) { pan.el.classList.remove('panning'); pan = null; } }

/** ⌘/Ctrl + wheel (and pinch) zooms at the cursor; plain wheel pans. */
export function useWheel(key: Pane, ref: RefObject<SVGSVGElement>) {
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const on = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const p = svgPt(el, e);
        zoomAt(key, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025) * (e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 50 ? 4 : 1)), p.x, p.y);
      } else {
        const a = el.getScreenCTM()?.a || 1, z = S().zoom[key], m = e.deltaMode ? 16 : 1;
        z.dx += (e.shiftKey ? e.deltaY : e.deltaX) * m / a; z.dy += (e.shiftKey ? 0 : e.deltaY) * m / a; touch();
      }
    };
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, [key, ref]);
}

export function ZoomCtl({ pane }: { pane: Pane }) {
  const z = S().zoom[pane];
  return (
    <div className="zoomCtl" data-z={pane}>
      <button title="Zoom out (−)" onClick={() => zoomAt(pane, 0.8)}>−</button>
      <button className="zl" title="Fit to window (0)" onClick={() => { Object.assign(z, { k: 1, dx: 0, dy: 0 }); touch(); }}>{zoomLabel(z)}</button>
      <button title="Zoom in (+)" onClick={() => zoomAt(pane, 1.25)}>+</button>
    </div>
  );
}
