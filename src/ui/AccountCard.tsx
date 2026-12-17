import { SITE, sb, onHttp } from '../cloud/client';
import { createCloudHome, newCloudHome, openCloudHome, showSignIn, signOut } from '../cloud/cloud';
import { S, useStore } from '../store/store';
import { Dropdown } from './Dropdown';

const PILL: Record<string, [string, string]> = {
  saved: ['ok', 'Saved ✓'], saving: ['busy', 'Saving…'], pending: ['busy', 'Unsaved changes'], offline: ['bad', 'Offline · changes kept locally'],
  conflict: ['bad', 'Conflict'], detached: ['busy', 'Not in your cloud'], loading: ['busy', 'Loading…'], off: ['', ''],
};

/** Account card at the top of the library: local-only notice, sign-in prompt, or the signed-in user with sync status and home picker. */
export function AccountCard() {
  const c = useStore(s => s.cloud);
  useStore(s => s.tick);
  let body: React.ReactNode = null;
  if (!sb) {
    body = onHttp() ? null : <>
      <div className="acctRow"><span className="pill">Local only</span></div>
      <div className="note">Sign in and cloud sync work on the <a href={SITE} target="_blank" rel="noreferrer">website</a>.</div>
    </>;
  } else if (!c.user) {
    body = <>
      <div className="note">Sign in to save your homes to the cloud and open them on any device.</div>
      <button id="signIn" className="primary" style={{ width: '100%' }} onClick={showSignIn}>Sign in to sync</button>
    </>;
  } else {
    const P = PILL[c.status] || ['', ''], email = c.user.email || '?';
    body = <>
      <div className="acctRow"><span className="av">{email[0].toUpperCase()}</span><span className="who" title={email}>{email}</span><button id="signOut" className="link" onClick={signOut}>Sign out</button></div>
      <div className="acctRow">
        {P[1] && <span className={'pill ' + P[0]} id="cloudPill">{P[1]}</span>}
        {c.status === 'detached' && <button id="saveCopy" onClick={() => createCloudHome(S().home.name, S().home)}>Save to my homes</button>}
      </div>
    </>;
  }
  if (!body) return null;
  const opts = c.user ? [
    ...c.homes.map(h => ({ value: h.id, label: h.name })),
    ...(c.homeId ? [] : [{ value: '', label: `${S().home.name} (not saved)` }]),
    { value: '__new', label: '＋ New home…' },
  ] : [];
  return (
    <div id="acctCard">
      <div id="acct">{body}</div>
      {c.user && <label id="homeSelWrap">Home
        <Dropdown id="homeSel" title="Your homes in the cloud" value={c.homeId || ''} options={opts}
          onChange={v => { if (v === '__new') newCloudHome(); else if (v) openCloudHome(v); }} />
      </label>}
    </div>
  );
}
