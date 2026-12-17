import { flushSync } from 'react-dom';
import { fileName } from '../model';
import type { Home } from '../model';
import { S, commit, isHome, loadHome, openRoom, setRoomContent, useStore } from '../store/store';

export function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportJson() {
  const s = S();
  if (isHome()) download(new Blob([JSON.stringify({ home: s.home }, null, 2)], { type: 'application/json' }), fileName(s.home.name) + '.json');
  else download(new Blob([JSON.stringify({ name: s.active.name, room: s.active.room, items: s.active.items }, null, 2)], { type: 'application/json' }), fileName(s.active.name) + '.json');
}

export async function importJsonFile(f: File) {
  try {
    const s = JSON.parse(await f.text());
    if (s.home && Array.isArray(s.home.rooms) && s.home.rooms.length) {
      if (confirm(`Replace your whole home with "${s.home.name || 'imported home'}"? (⌘Z undoes it)`)) loadHome(s.home as Home);
    } else {
      if (!s.room || !Array.isArray(s.items)) throw 0;
      if (isHome()) openRoom(S().view.room!);
      setRoomContent(s); useStore.setState({ selId: null }); commit();
    }
  } catch { alert('Not a valid layout file'); }
}

/** Render an SVG pane to a 3× PNG, without the current selection highlight. */
export function exportPng(el: SVGSVGElement | null, name: string) {
  if (!el) return;
  const { selId, homeSel } = S();
  flushSync(() => useStore.setState(st => ({ selId: null, homeSel: null, tick: st.tick + 1 })));
  const xml = new XMLSerializer().serializeToString(el);
  flushSync(() => useStore.setState(st => ({ selId, homeSel, tick: st.tick + 1 })));
  const vb = el.viewBox.baseVal, k = 3, img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = vb.width * k; c.height = vb.height * k;
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b && download(b, name));
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
}

export function exportPngs(plan: SVGSVGElement | null, elev: SVGSVGElement | null) {
  const s = S();
  if (isHome()) return exportPng(plan, fileName(s.home.name) + '-floor-plan.png');
  if (s.view.mode !== 'wall') exportPng(plan, fileName(s.active.name) + '-floor-plan.png');
  if (s.view.mode === 'wall' || s.view.mode === 'both') exportPng(elev, `${fileName(s.active.name)}-${s.view.wall}-wall.png`);
}
