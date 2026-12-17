import { validRoom } from '../model';
import type { Home, Layout } from '../model';
import { S, banner, commit, hideBanner, isHome, loadHome, openRoom, setRoomContent, toast, useStore } from '../store/store';
import { saveLayoutUnique } from '../store/storage';
import { SITE, getShared } from './client';
import { cloudLayoutUpsert, cloudState, createCloudHome, createLiveLink, flushCloud } from './cloud';

// ---------- share links (layout packed into the URL, no server) ----------
const b64uEnc = (bytes: Uint8Array) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64uDec = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

export async function packLayout(obj: unknown) {
  const cs = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64uEnc(new Uint8Array(await new Response(cs).arrayBuffer()));
}
export async function unpackLayout(code: string) {
  const ds = new Blob([b64uDec(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(ds).text());
}
const shareBase = () => location.protocol.startsWith('http') ? location.origin + location.pathname : SITE;
async function shareUrl(name: string) {
  const s = S();
  const code = await packLayout(isHome() ? { v: 2, name, home: s.home } : { v: 1, name, room: s.active.room, items: s.active.items });
  return shareBase() + '#layout=' + code;
}
export async function copyLink(url: string) {
  try { await navigator.clipboard.writeText(url); toast('Share link copied to clipboard'); }
  catch { prompt('Copy this link:', url); }
}
async function snapshotShare() {
  const s = S();
  const name = prompt(isHome() ? 'Name for the shared home:' : 'Name for the shared layout:', isHome() ? s.home.name : (s.active.name || 'My room'));
  if (name === null) return;
  copyLink(await shareUrl(name.trim() || 'Shared layout'));
}
export function onShare() {
  const s = S();
  if (!cloudState.user || !cloudState.homeId) return snapshotShare();
  const what = isHome() ? <>the whole home “{s.home.name}”</> : <>the room “{s.active.name}”</>;
  banner(<>Share {what}:</>, [
    ['Snapshot link', () => { hideBanner(); snapshotShare(); }],
    ['Live link (always the latest version)', () => { hideBanner(); createLiveLink(copyLink, SITE); }],
    ['Cancel', hideBanner],
  ]);
}

/** Save the active room under a unique layout name (from a shared link), and say so. */
function saveRoomAsLayout(name: string) {
  const a = S().active, n = saveLayoutUnique(name, { room: a.room, items: a.items } as Layout);
  cloudLayoutUpsert(n, structuredClone({ room: a.room, items: a.items }));
  useStore.setState(st => ({ tick: st.tick + 1 }));
  banner(<>Saved as <b>{n}</b> in your layouts.</>, [['Dismiss', hideBanner]]);
}
function loadRoomContent(room: Layout['room'], items: Layout['items']) {
  if (isHome()) openRoom(S().view.room!);
  setRoomContent({ room, items }); useStore.setState({ selId: null }); commit();
}

export async function openShared() {
  if (location.hash.startsWith('#s=')) return openLiveLink(location.hash.slice(3));
  if (!location.hash.startsWith('#layout=')) return;
  const code = location.hash.slice(8);
  history.replaceState(null, '', location.pathname + location.search);
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(code)) throw 0;
    const d = await unpackLayout(code);
    const name = String(d && d.name || 'Shared layout').slice(0, 80);
    if (d && d.home && Array.isArray(d.home.rooms) && d.home.rooms.length && d.home.rooms.every((r: { room: unknown; items: unknown }) => validRoom(r.room) && Array.isArray(r.items))) {
      if (!confirm(`Open the shared home "${name}"? It replaces your current home (⌘Z undoes it).`)) return;
      loadHome(d.home as Home);
      return banner(<>Shared home loaded: <b>{name}</b> · press ⌘Z to go back to what you had</>, [['Dismiss', hideBanner]]);
    }
    if (!d || !validRoom(d.room) || !Array.isArray(d.items)) throw 0;
    loadRoomContent(d.room, d.items);
    banner(<>Shared layout loaded: <b>{name}</b> · press ⌘Z to go back to what you had</>, [
      ['Save to my layouts', () => saveRoomAsLayout(name)],
      ['Dismiss', hideBanner],
    ]);
  } catch {
    banner('This share link is invalid or incomplete. Nothing was changed.', [['Dismiss', hideBanner]], true);
  }
}

async function openLiveLink(slug: string) {
  history.replaceState(null, '', location.pathname + location.search);
  const bad = () => banner('This live link is invalid or was revoked by its owner. Nothing was changed.', [['Dismiss', hideBanner]], true);
  if (!/^[a-f0-9]{12}$/.test(slug)) return bad();
  let d;
  try { d = await getShared(slug); }
  catch { return banner('Could not reach the cloud to open this link. Try again later.', [['Dismiss', hideBanner]], true); }
  if (!d || !d.data || !Array.isArray(d.data.rooms)) return bad();
  const rooms = d.data.rooms as Home['rooms'];
  if (d.room_id != null) {
    const r = rooms.find(x => x.id === d.room_id); if (!r) return bad();
    loadRoomContent(r.room, r.items);
    return banner(<>Live room loaded: <b>{r.name}</b> from “{d.name}” (latest version) · ⌘Z goes back</>, [
      ['Save to my layouts', () => saveRoomAsLayout(r.name)],
      ['Dismiss', hideBanner],
    ]);
  }
  if (!confirm(`Open the shared home "${d.name}"? ${cloudState.user ? 'Your own homes stay safe in your cloud.' : 'It replaces the home on this device (⌘Z undoes it).'}`)) return;
  loadHome({ ...(d.data as unknown as Home), name: d.name });
  banner(<>Live home loaded: <b>{d.name}</b> (latest version, your own copy)</>, cloudState.user
    ? [['Save to my homes', () => { hideBanner(); createCloudHome(S().home.name, S().home); }], ['Dismiss', hideBanner]]
    : [['Dismiss', hideBanner]]);
}
export { flushCloud };
