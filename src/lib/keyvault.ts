// Your Bible and food API keys, on all your devices. They're kept in a private table
// (private_settings) that only you can read — not in your profile settings, which crewmates can
// see. Each device keeps a working copy in localStorage; any change is saved back to your account.
import { supabase } from "./supabase";

/** localStorage entries that follow you between devices. */
const SYNCED = ["lyt.key.ESV", "lyt.key.NLT", "lyt.usdaKey", "lyt.apibible"];
/** Which account this device last synced keys with. */
const MARK = "lyt.keysSyncedFor";

let uid: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const put = (k: string, v: string | null) => {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

/** Two api.bible setups put together: every key, and every chosen Bible. */
function mergeAb(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  try {
    const x = JSON.parse(a);
    const y = JSON.parse(b);
    const keys = [...x.keys, ...y.keys.filter((k: { id: string }) => !x.keys.some((j: { id: string }) => j.id === k.id))];
    const bibles = [...x.bibles, ...y.bibles.filter((k: { version: string }) => !x.bibles.some((j: { version: string }) => j.version === k.version))];
    return JSON.stringify({ keys, bibles });
  } catch {
    return a;
  }
}

async function push() {
  if (!supabase || !uid) return;
  const keys: Record<string, string> = {};
  for (const k of SYNCED) {
    const v = get(k);
    if (v) keys[k] = v;
  }
  const { error } = await supabase.from("private_settings").upsert({ user_id: uid, keys, updated_at: new Date().toISOString() });
  if (!error) put(MARK, uid);
}

/** Call after changing a key on this device. */
export function keysChanged() {
  if (!uid) return;
  clearTimeout(timer);
  timer = setTimeout(push, 800);
}

/** On sign-in: bring this device's keys in line with your account. */
export async function startKeySync(userId: string) {
  uid = userId;
  if (!supabase) return;
  const { data, error } = await supabase.from("private_settings").select("keys").eq("user_id", userId).maybeSingle();
  if (error) return; // table not created yet: keys stay on this device
  const server = ((data?.keys ?? {}) as Record<string, string>) || {};
  if (get(MARK) === userId) {
    // Synced before: your account has the latest (every change here was saved to it).
    for (const k of SYNCED) put(k, server[k] ?? null);
  } else {
    // First time on this device: keep what's here and what's in your account, then save both.
    for (const k of SYNCED) put(k, k === "lyt.apibible" ? mergeAb(get(k), server[k] ?? null) : (get(k) ?? server[k] ?? null));
    await push();
  }
  window.dispatchEvent(new Event("lyt:keys-synced"));
}
