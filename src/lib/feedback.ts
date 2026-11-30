// Help requests: a question, an idea, or "something isn't working" — with a marked-up
// screenshot of the screen and an optional voice note. Saved to the feedback table (files in
// the private "feedback" storage bucket); the app owner gets a notification (notify-crew).
import { supabase } from "./supabase";

export type FeedbackKind = "idea" | "question" | "problem";
export type FeedbackStatus = "new" | "seen" | "planned" | "done" | "answered";

export interface Feedback {
  id: string;
  user_id: string;
  kind: FeedbackKind;
  message: string;
  page: string | null;
  screenshot: string | null;
  audio: string | null;
  device: string | null;
  app_version: string | null;
  status: FeedbackStatus;
  reply: string | null;
  replied_at: string | null;
  created_at: string;
}

export const KINDS: { id: FeedbackKind; icon: string; label: string; hint: string }[] = [
  { id: "idea", icon: "💡", label: "Suggest an idea", hint: "A feature or change you'd love to see." },
  { id: "question", icon: "❓", label: "Ask a question", hint: "Not sure how something works? Ask." },
  { id: "problem", icon: "🐞", label: "Something isn't working", hint: "Show what happened and what you expected." },
];

export const STATUS_LABEL: Record<FeedbackStatus, string> = {
  new: "New",
  seen: "Seen",
  planned: "Planned",
  done: "Done",
  answered: "Answered",
};

const db = () => {
  if (!supabase) throw new Error("Sending requests needs cloud sync.");
  return supabase;
};
const BUCKET = "feedback";
const friendly = (m: string) => (/feedback|bucket|relation/i.test(m) ? "Run the “Help requests” SQL in Supabase first." : m);

/**
 * A picture of what's on screen right now (the visible part of the page), drawn from the page
 * itself — no screen-recording permission needed. Null if the browser can't do it.
 */
export async function captureScreen(): Promise<HTMLCanvasElement | null> {
  try {
    const { toCanvas } = await import("html-to-image");
    const body = document.body;
    const full = await toCanvas(body, {
      pixelRatio: 1,
      width: window.innerWidth,
      height: Math.min(body.scrollHeight, window.scrollY + window.innerHeight),
      backgroundColor: getComputedStyle(body).backgroundColor,
      filter: (n) => !(n instanceof HTMLElement && n.dataset.noCapture !== undefined),
      // Pictures from other sites (food photos) can't always be copied; leave a blank instead.
      imagePlaceholder: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    });
    // Keep just the part that was on screen.
    const scale = full.width / window.innerWidth;
    const out = document.createElement("canvas");
    out.width = full.width;
    out.height = Math.round(window.innerHeight * scale);
    out.getContext("2d")!.drawImage(full, 0, -Math.round(window.scrollY * scale));
    return out;
  } catch (e) {
    console.warn("Screenshot failed:", e);
    return null;
  }
}

async function upload(path: string, blob: Blob) {
  const { error } = await db().storage.from(BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new Error(friendly(error.message));
  return path;
}

/** Send it. Files go up first; if they can't, the words still get through. */
export async function submitFeedback(f: { kind: FeedbackKind; message: string; screenshot: Blob | null; audio: Blob | null }): Promise<{ warning?: string }> {
  const { data } = await db().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error("Sign in first.");
  const id = crypto.randomUUID();
  let warning: string | undefined;
  let screenshot: string | null = null;
  let audio: string | null = null;
  try {
    if (f.screenshot) screenshot = await upload(`${uid}/${id}/screen.jpg`, f.screenshot);
    if (f.audio) audio = await upload(`${uid}/${id}/voice.${f.audio.type.includes("mp4") ? "m4a" : "webm"}`, f.audio);
  } catch (e) {
    warning = `Sent without the ${screenshot ? "voice note" : "screenshot"}: ${(e as Error).message}`;
  }
  const { error } = await db()
    .from("feedback")
    .insert({
      id,
      kind: f.kind,
      message: f.message,
      page: location.hash || "#/home",
      screenshot,
      audio,
      device: navigator.userAgent,
      app_version: __BUILD_TIME__,
    });
  if (error) throw new Error(friendly(error.message));
  return { warning };
}

export async function isAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return false;
  const { data: row } = await supabase.from("app_admins").select("user_id").eq("user_id", uid).maybeSingle();
  return !!row;
}

/** Yours — or everyone's, for the app owner. Newest first. */
export async function listFeedback(): Promise<Feedback[]> {
  const { data, error } = await db().from("feedback").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(friendly(error.message));
  return data as Feedback[];
}

export async function fileUrl(path: string) {
  const { data } = await db().storage.from(BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function answer(id: string, patch: { status?: FeedbackStatus; reply?: string }) {
  const row: Record<string, unknown> = { ...patch };
  if (patch.reply !== undefined) row.replied_at = new Date().toISOString();
  const { error } = await db().from("feedback").update(row).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function removeFeedback(f: Feedback) {
  const files = [f.screenshot, f.audio].filter(Boolean) as string[];
  if (files.length) await db().storage.from(BUCKET).remove(files);
  const { error } = await db().from("feedback").delete().eq("id", f.id);
  if (error) throw new Error(error.message);
}
