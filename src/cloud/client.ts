import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SITE = 'https://nmate11.github.io/room-planner/';
export const SB_URL = 'https://eebqcfomuyfmjgprghzl.supabase.co';
// Publishable key: safe in the browser, data is protected by row-level security.
export const SB_KEY = 'sb_publishable_Jmf3fj_atIo4R647L7m-Ag_EDCgtrXC';

export const onHttp = () => typeof location !== 'undefined' && location.protocol.startsWith('http');

/** Cloud features only work on the website (http/https); a file:// copy works locally only. */
export const sb: SupabaseClient | null = onHttp() ? createClient(SB_URL, SB_KEY) : null;

/** Fetch a live-shared home by slug. Returns null when it doesn't exist or was revoked. */
export async function getShared(slug: string): Promise<SharedHome | null> {
  if (sb) {
    const { data, error } = await sb.rpc('get_shared', { p_slug: slug });
    if (error) return null;
    return (data as SharedHome | null) ?? null;
  }
  const r = await fetch(`${SB_URL}/rest/v1/rpc/get_shared`, {
    method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }),
  });
  return (await r.json()) as SharedHome | null;
}
export interface SharedHome { name: string; room_id: number | null; data: { rooms: unknown[] } & Record<string, unknown> }
