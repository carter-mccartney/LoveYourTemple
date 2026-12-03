// Your notifications, kept so you can look back at them: notes from your crew, crew activity,
// replies to your requests, and app updates. The server functions save one for every push they
// send (see notify-crew); the app owner can also announce an update to everyone.
import { supabase } from "./supabase";

export type NoticeKind = "note" | "crew" | "request" | "reply" | "update" | "other";

export interface Notice {
  id: string;
  user_id: string;
  kind: NoticeKind;
  title: string;
  body: string;
  url: string | null;
  from_user: string | null;
  created_at: string;
  read_at: string | null;
}

const me = async () => (supabase ? ((await supabase.auth.getSession()).data.session?.user.id ?? null) : null);

/** Newest first. Empty if you're signed out or the table isn't there yet. */
export async function myNotices(): Promise<{ list: Notice[]; ready: boolean }> {
  const uid = await me();
  if (!supabase || !uid) return { list: [], ready: false };
  const { data, error } = await supabase.from("notifications").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(200);
  if (error) return { list: [], ready: false };
  return { list: data as Notice[], ready: true };
}

export async function unreadCount(): Promise<number> {
  const uid = await me();
  if (!supabase || !uid) return 0;
  const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", uid).is("read_at", null);
  return error ? 0 : (count ?? 0);
}

export async function markNoticesRead(ids?: string[]) {
  const uid = await me();
  if (!supabase || !uid) return;
  let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", uid).is("read_at", null);
  if (ids) q = q.in("id", ids);
  await q;
}

export async function clearNotices() {
  const uid = await me();
  if (supabase && uid) await supabase.from("notifications").delete().eq("user_id", uid);
}

/** Live: a new notification for you while the app is open. */
export function watchNotices(userId: string, onNew: (n: Notice) => void) {
  if (!supabase) return () => {};
  const db = supabase;
  const ch = db
    .channel("my-notices")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, (p) => onNew(p.new as Notice))
    .subscribe();
  return () => {
    db.removeChannel(ch);
  };
}

/** App owner: tell everyone (or one person) about an update. They get a push and it lands in their list. */
export async function announce(title: string, body: string, url: string | null, to: string | null) {
  if (!supabase) throw new Error("Needs cloud sync.");
  const { data, error } = await supabase.rpc("announce", { p_title: title, p_body: body, p_url: url, p_target: to });
  if (error) throw new Error(/announce/.test(error.message) ? "Run the latest SQL update first." : error.message);
  return data as number;
}
