// Bible together: your crew's reading, Challenge answers and memory verses (only for people who
// turned sharing on), and encouragements — "Read with me today?" — sent to a crewmate.
// Cloud mode only. Row-level security decides what's visible (see supabase/schema.sql).
import { supabase } from "./supabase";
import { myCrews } from "./crew";
import type { BibleRead, MemoryVerse } from "./types";
import { go } from "./router";

export const COMPOSE_KEY = "lyt.compose";
/** Open Bible → Together with the encourage box filled in (e.g. right after logging a reading). */
export function composeLater(ref: string | null, message: string) {
  try {
    sessionStorage.setItem(COMPOSE_KEY, JSON.stringify({ ref, message }));
  } catch {
    /* opens empty */
  }
  go("bible", "together");
}

const db = () => {
  if (!supabase) throw new Error("Sharing needs cloud sync.");
  return supabase;
};

export interface Mate {
  id: string;
  name: string;
  /** They share their Bible time with their crew. */
  shares: boolean;
  me: boolean;
}

/** You and everyone in your crews (each person once). */
export async function bibleCrew(userId: string): Promise<{ people: Mate[]; inCrew: boolean }> {
  const { crews, members } = await myCrews();
  const byId = new Map<string, Mate>();
  for (const list of Object.values(members))
    for (const m of list)
      byId.set(m.id, { id: m.id, name: m.display_name || "Unnamed", shares: !!m.share_bible, me: m.id === userId });
  const people = [...byId.values()].sort((a, b) => (a.me ? -1 : b.me ? 1 : a.name.localeCompare(b.name)));
  return { people, inCrew: crews.length > 0 && people.length > 1 };
}

export async function setShareBible(userId: string, on: boolean) {
  const { error } = await db().from("profiles").update({ share_bible: on }).eq("id", userId);
  if (error) throw new Error(/share_bible/.test(error.message) ? "Run the “Bible together” SQL in Supabase first." : error.message);
}

type Owned<T> = T & { user_id: string };
export interface Answer {
  user_id: string;
  answered_at: string;
  grade: string;
  cat: string;
}

/** Supabase returns at most 1,000 rows per request: page through. */
async function all<T>(table: string, cols: string, ids: string[]): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from(table).select(cols).in("user_id", ids).range(from, from + 999);
    if (error) return out; // not set up yet, or nothing shared
    out.push(...(data as T[]));
    if (data.length < 1000) return out;
  }
}

export interface BibleStats {
  reads: Owned<BibleRead>[];
  verses: Owned<MemoryVerse>[];
  answers: Answer[];
}

export async function loadBibleStats(ids: string[]): Promise<BibleStats> {
  const [reads, verses, answers] = await Promise.all([
    all<Owned<BibleRead>>("bible_reads", "*", ids),
    all<Owned<MemoryVerse>>("memory_verses", "id, user_id, book, chapter, verse, end_verse, version, added_at, box, reviews, correct", ids),
    all<Answer>("quiz_answers", "user_id, answered_at, grade, cat", ids),
  ]);
  reads.sort((a, b) => b.read_at.localeCompare(a.read_at));
  return { reads, verses, answers };
}

// ---------- Encouragements ----------

export interface Encouragement {
  id: string;
  from_user: string;
  to_user: string;
  message: string;
  ref: string | null;
  created_at: string;
  read_at: string | null;
  /** "bible" (Bible → Together) or "fitness" (push-ups and workouts, on the Crew screen). Older notes have none = bible. */
  topic?: Topic | null;
}
export type Topic = "bible" | "fitness";
export const topicOf = (n: Encouragement): Topic => n.topic ?? "bible";

export async function sendEncouragement(to: string[], message: string, ref: string | null, topic: Topic = "bible") {
  // Bible notes leave the topic out, so they still send on a database without that column.
  const rows = to.map((to_user) => (topic === "bible" ? { to_user, message, ref } : { to_user, message, ref, topic }));
  let { error } = await db().from("encouragements").insert(rows);
  // Database not updated for workout notes yet: send it anyway (it shows with the Bible notes).
  if (error && /topic/.test(error.message)) ({ error } = await db().from("encouragements").insert(to.map((to_user) => ({ to_user, message, ref }))));
  if (error) {
    console.warn("Sending a note failed:", error);
    const why = /row-level security/i.test(error.message)
      ? "You can only send notes to people in your crew."
      : /encouragements|schema cache|does not exist/i.test(error.message)
        ? "The database isn't set up for notes yet (run the latest SQL update in Supabase)."
        : "";
    throw new Error(`${why ? why + " " : ""}(${error.message})`);
  }
}

/** Notes sent to you about one topic (newest first). */
export async function inbox(userId: string, topic: Topic = "bible"): Promise<Encouragement[]> {
  const { data, error } = await db().from("encouragements").select("*").eq("to_user", userId).order("created_at", { ascending: false }).limit(60);
  return error ? [] : (data as Encouragement[]).filter((n) => topicOf(n) === topic).slice(0, 30);
}

export async function markRead(id: string) {
  await db().from("encouragements").update({ read_at: new Date().toISOString() }).eq("id", id);
}

/** Live: a crewmate just sent you a note. */
export function watchInbox(userId: string, onNew: (e: Encouragement) => void) {
  const ch = db()
    .channel("my-encouragements")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "encouragements", filter: `to_user=eq.${userId}` }, (p) => onNew(p.new as Encouragement))
    .subscribe();
  return () => {
    db().removeChannel(ch);
  };
}

/** Quick notes to pick from (or write your own). */
export const PRESETS = [
  "Read with me today?",
  "Praying for you today. Take a few minutes in the Word!",
  "This passage encouraged me — thought of you.",
  "Proud of you for showing up. Keep going!",
  "Let's finish this book together.",
];
