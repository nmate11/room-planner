import { newRoom, normalizeHome } from '../model';
import type { Home } from '../model';
import {
  S, banner, bindActive, commit, hideBanner, hooks, lastSaved, resetHistory, resetZoom, toast, useStore, type CloudHomeRow, type CloudStatus,
} from '../store/store';
import { KEY_BACKUP, KEY_CLOUD, getLayouts, readJSON, saveView, setLayouts, writeJSON, writeRaw } from '../store/storage';
import { sb } from './client';

// ---------- cloud sync (Supabase), ported from the original app ----------
interface Link { userId?: string; homeId?: string | null; version?: number | null; dirty?: boolean }
interface HomeRow extends CloudHomeRow { data: Home }

const cloud = {
  user: null as { id: string; email?: string } | null,
  homeId: null as string | null,
  version: null as number | null,
  dirty: false,
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  saving: false,
  again: false,
  homes: [] as CloudHomeRow[],
  link: (readJSON<Link>(KEY_CLOUD) || {}) as Link,
};
export const cloudState = cloud;

/** Publish the cloud state to the store (re-renders the account card and home inspector). */
function pub(status?: CloudStatus) {
  useStore.setState(s => ({
    cloud: { enabled: !!sb, user: cloud.user, homeId: cloud.homeId, homes: [...cloud.homes], status: status ?? s.cloud.status },
    tick: s.tick + 1,
  }));
}
const setStatus = (st: CloudStatus) => pub(st);
function saveLink() {
  if (cloud.user) cloud.link = { userId: cloud.user.id, homeId: cloud.homeId, version: cloud.version, dirty: cloud.dirty };
  writeJSON(KEY_CLOUD, cloud.link);
}

export function cloudQueue() {
  if (!cloud.user || !cloud.homeId) return;
  cloud.dirty = true; saveLink(); setStatus('pending');
  clearTimeout(cloud.timer); cloud.timer = setTimeout(cloudSave, 2000);
}

export async function cloudSave() {
  if (!sb || !cloud.user || !cloud.homeId || !cloud.dirty) return;
  if (cloud.saving) { cloud.again = true; return; }
  cloud.saving = true; setStatus('saving');
  const sent = lastSaved();
  try {
    const { data, error } = await sb.from('homes').update({ name: S().home.name, data: JSON.parse(sent) })
      .eq('id', cloud.homeId).eq('version', cloud.version).select('version').maybeSingle();
    if (error) throw error;
    if (!data) { cloud.saving = false; return onConflict(); }
    cloud.version = (data as { version: number }).version;
    if (lastSaved() === sent) cloud.dirty = false;
    saveLink();
    const h = cloud.homes.find(x => x.id === cloud.homeId); if (h) h.name = S().home.name;
    setStatus(cloud.dirty ? 'pending' : 'saved');
  } catch {
    setStatus('offline'); clearTimeout(cloud.timer); cloud.timer = setTimeout(cloudSave, 10000);
  }
  cloud.saving = false;
  if (cloud.again || cloud.dirty) {
    cloud.again = false;
    if (cloud.dirty && S().cloud.status !== 'offline') { clearTimeout(cloud.timer); cloud.timer = setTimeout(cloudSave, 2000); }
  }
}
export async function flushCloud() { if (cloud.dirty && cloud.homeId) { clearTimeout(cloud.timer); await cloudSave(); } }

async function onConflict() {
  if (!sb) return;
  setStatus('conflict');
  const { data: row } = await sb.from('homes').select('id,name,data,version,updated_at').eq('id', cloud.homeId).maybeSingle();
  if (!row) {
    cloudDetach();
    return banner('This home was deleted from your cloud on another device. Your copy is kept here.', [
      ['Save to my homes', () => { hideBanner(); createCloudHome(S().home.name, S().home); }], ['Dismiss', hideBanner]], true);
  }
  const r = row as HomeRow;
  banner(<>“{r.name}” was changed on another device ({new Date(r.updated_at).toLocaleString()}). Which version do you want to keep?</>, [
    ['Keep mine', () => { hideBanner(); cloud.version = r.version; cloud.dirty = true; saveLink(); cloudSave(); }],
    ['Load cloud version', () => { hideBanner(); applyCloudHome(r); }],
  ], true);
}

function applyCloudHome(row: HomeRow) {
  const home = normalizeHome(structuredClone(row.data)); home.name = row.name;
  cloud.homeId = row.id; cloud.version = row.version; cloud.dirty = false; saveLink();
  resetHistory(home);
  const view = S().view;
  if (!home.rooms.find(r => r.id === view.room)) view.room = home.rooms[0].id;
  const active = bindActive(home, view); saveView(view);
  useStore.setState({ home, active, selId: null, homeSel: null, editWalls: false, selVtx: null });
  resetZoom(); setStatus('saved');
}
export function cloudDetach() {
  if (!cloud.user || !cloud.homeId) return;
  clearTimeout(cloud.timer); cloud.homeId = null; cloud.version = null; cloud.dirty = false; saveLink(); setStatus('detached');
}
async function listCloudHomes() {
  const { data, error } = await sb!.from('homes').select('id,name,version,updated_at').order('updated_at', { ascending: false });
  if (error) throw error;
  cloud.homes = data as CloudHomeRow[]; pub(); return cloud.homes;
}
export async function createCloudHome(name: string, h: Home) {
  if (!sb) return null;
  const { data, error } = await sb.from('homes').insert({ name, data: h }).select('id,name,data,version,updated_at').single();
  if (error) { toast('Could not save to the cloud: ' + error.message); return null; }
  const d = data as HomeRow;
  cloud.homes.unshift({ id: d.id, name: d.name, version: d.version, updated_at: d.updated_at });
  applyCloudHome(d); toast(`“${name}” saved to your cloud`);
  return d;
}
export async function openCloudHome(id: string) {
  if (!sb) return;
  await flushCloud(); setStatus('loading');
  const { data, error } = await sb.from('homes').select('id,name,data,version,updated_at').eq('id', id).single();
  if (error) { setStatus('offline'); return toast('Could not load that home'); }
  applyCloudHome(data as HomeRow);
}
export async function newCloudHome() {
  const name = prompt('Name for the new home:', 'New home'); if (!name) return;
  await flushCloud();
  const h: Home = { name: name.trim() || 'New home', rooms: [newRoom(1, 'Room 1', 300, 300, 0, 0)] };
  const view = S().view; view.scope = 'home'; saveView(view);
  return createCloudHome(h.name, h);
}

async function onSignedIn(user: { id: string; email?: string }) {
  cloud.user = user; setStatus('loading');
  try {
    const homes = await listCloudHomes();
    const link = cloud.link || {};
    const linked = link.userId === user.id && homes.find(h => h.id === link.homeId);
    if (linked) {
      cloud.homeId = linked.id; cloud.version = link.version ?? null; cloud.dirty = !!link.dirty;
      if (cloud.dirty) { saveLink(); await cloudSave(); }
      else if (linked.version !== link.version) await openCloudHome(linked.id);
      else setStatus('saved');
    } else if (!homes.length) {
      await createCloudHome(S().home.name, S().home);
    } else {
      writeRaw(KEY_BACKUP, lastSaved());
      const localName = S().home.name;
      await openCloudHome(homes[0].id);
      banner(<>Welcome back! Your cloud home “{homes[0].name}” is open. The home that was on this device (“{localName}”) isn't in your account yet.</>, [
        ['Upload it as a new home', () => { hideBanner(); const h = readJSON<Home>(KEY_BACKUP); if (h) createCloudHome(h.name || localName, h); }],
        ['Dismiss', hideBanner],
      ]);
    }
    syncCloudLayouts();
  } catch {
    setStatus('offline'); toast('Cloud unavailable, working locally');
  }
}
function onSignedOut() {
  clearTimeout(cloud.timer);
  Object.assign(cloud, { user: null, homeId: null, version: null, dirty: false, homes: [] });
  setStatus('off');
}
export async function signOut() { await flushCloud(); await sb?.auth.signOut(); }

export function showSignIn() {
  let email = '';
  const send = async () => {
    email = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email address');
    const { error } = await sb!.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    if (error) return banner(<>Couldn't send the link: {error.message}</>, [['Dismiss', hideBanner]], true);
    banner(<>Check your inbox at <b>{email}</b> and open the link in this browser.</>, [['Dismiss', hideBanner]]);
  };
  banner(<>Sign in or create an account. We'll email you a magic link.{' '}
    <input id="loginEmail" type="email" placeholder="you@example.com" autoComplete="email" autoFocus
      onChange={e => { email = e.target.value; }} onKeyDown={e => { if (e.key === 'Enter') send(); }} /></>, [
    ['Send magic link', send],
    ['Cancel', hideBanner],
  ]);
}

// ---------- layouts ----------
async function syncCloudLayouts() {
  if (!sb) return;
  const { data, error } = await sb.from('layouts').select('name,data');
  if (error || !data) return;
  const L = getLayouts(), cloudNames = new Set(data.map((x: { name: string }) => x.name));
  for (const x of data as { name: string; data: never }[]) L[x.name] = x.data;
  setLayouts(L); pub();
  const missing = Object.entries(L).filter(([n]) => !cloudNames.has(n)).map(([name, d]) => ({ name, data: d }));
  if (missing.length) await sb.from('layouts').upsert(missing, { onConflict: 'owner,name' });
}
export function cloudLayoutUpsert(name: string, d: unknown) {
  if (cloud.user && sb) sb.from('layouts').upsert({ name, data: d }, { onConflict: 'owner,name' }).then(({ error }) => { if (error) toast('Layout not saved to cloud'); });
}
export function cloudLayoutDelete(name: string) { if (cloud.user && sb) sb.from('layouts').delete().eq('name', name).then(() => {}); }

// ---------- live links, history, delete ----------
export async function createLiveLink(copyLink: (url: string) => void, siteUrl: string) {
  if (!sb) return;
  await flushCloud();
  const s = S();
  const { data, error } = await sb.from('share_links').insert({ home_id: cloud.homeId, room_id: s.view.scope === 'home' ? null : s.active.id }).select('slug').single();
  if (error) return toast('Could not create a live link');
  copyLink(siteUrl + '#s=' + (data as { slug: string }).slug);
}
export interface VersionRow { id: number; version: number; name: string; created_at: string }
export async function listVersions(): Promise<VersionRow[] | null> {
  const { data, error } = await sb!.from('home_versions').select('id,version,name,created_at').eq('home_id', cloud.homeId).order('created_at', { ascending: false });
  return error ? null : data as VersionRow[];
}
export async function restoreVersion(id: number) {
  if (!confirm('Restore this version? Your current version stays in the history and ⌘Z undoes the restore.')) return;
  const { data: v } = await sb!.from('home_versions').select('name,data').eq('id', id).single();
  if (!v) return toast('Could not load that version');
  const home = normalizeHome(structuredClone((v as { data: Home }).data)); home.name = (v as { name: string }).name;
  const view = S().view;
  if (!home.rooms.find(r => r.id === view.room)) view.room = home.rooms[0].id;
  const active = bindActive(home, view); saveView(view);
  useStore.setState({ home, active, selId: null, homeSel: null });
  resetZoom(); commit(); toast('Version restored');
}
export interface LinkRow { slug: string; room_id: number | null; created_at: string; revoked: boolean }
export async function listLinks(): Promise<LinkRow[] | null> {
  const { data, error } = await sb!.from('share_links').select('slug,room_id,created_at,revoked').eq('home_id', cloud.homeId).eq('revoked', false).order('created_at', { ascending: false });
  return error ? null : data as LinkRow[];
}
export async function revokeLink(slug: string) {
  if (!confirm('Revoke this link? People who open it will see an error.')) return false;
  await sb!.from('share_links').update({ revoked: true }).eq('slug', slug);
  toast('Link revoked'); return true;
}
export async function deleteCloudHome() {
  const home = S().home;
  if (!confirm(`Delete “${home.name}” from your cloud, including its history and live links? This can't be undone.`)) return;
  const id = cloud.homeId;
  const { error } = await sb!.from('homes').delete().eq('id', id);
  if (error) return toast('Could not delete: ' + error.message);
  cloud.homes = cloud.homes.filter(h => h.id !== id);
  if (cloud.homes.length) openCloudHome(cloud.homes[0].id);
  else createCloudHome('My home', { name: 'My home', rooms: [newRoom(1, 'Room 1', 300, 300, 0, 0)] });
}

export function initCloud() {
  hooks.onCommit = cloudQueue;
  hooks.onDetach = cloudDetach;
  pub('off');
  if (!sb) return;
  sb.auth.onAuthStateChange((_ev, session) => {
    const u = session?.user || null;
    if (u && (!cloud.user || cloud.user.id !== u.id)) setTimeout(() => onSignedIn({ id: u.id, email: u.email }), 0);
    else if (!u && cloud.user) setTimeout(onSignedOut, 0);
  });
  addEventListener('beforeunload', () => { if (cloud.dirty && cloud.homeId) cloudSave(); });
}
