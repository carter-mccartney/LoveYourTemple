// Supabase Edge Function: push notifications for things people do, sent by Database Webhooks.
//   exercise_sets INSERT   → crewmates: "Carter did 40 Push Ups · 160 today"
//   workouts UPDATE        → crewmates: "Carter finished: Upper body"
//   encouragements INSERT  → the friend it's for: "Carter is cheering you on · Read with me? · Psalm 23"
//                            (workout notes, topic = 'fitness', open the Crew screen instead)
//   feedback INSERT        → the app owner (app_admins): "New idea from Carter"
//   feedback UPDATE        → the person who asked, when the owner replies or marks it planned/done
//   notifications INSERT   → push an update the app owner announced (kind 'update')
// Every notification sent is also saved in the notifications table, so people can look back at
// them in the app (the bell). Saving is best-effort: pushes still go out without that table.
//
// Wire-up (once):
//   1. npx web-push generate-vapid-keys   → public + private key
//   2. supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
//   3. supabase functions deploy notify-crew --no-verify-jwt
//   4. Dashboard → Database → Webhooks: one hook per table/event above → this function, with
//      header  x-webhook-secret: <any long random string>, and
//      supabase secrets set WEBHOOK_SECRET=<same string>
//   5. Put VITE_VAPID_PUBLIC_KEY=<public key> in the app's environment.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

interface Payload {
  type: "INSERT" | "UPDATE";
  table: string;
  record: Record<string, unknown>;
  old_record?: Record<string, unknown> | null;
}
interface Note {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

const nameOf = async (id: string) => {
  const { data } = await db.from("profiles").select("display_name").eq("id", id).maybeSingle();
  return (data?.display_name as string | null) || "A friend";
};
const short = (s: unknown, n = 110) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

type Kind = "note" | "crew" | "request" | "reply" | "update";

/** Save it in each person's notification list, then push to all their devices. */
async function sendTo(userIds: string[], note: Note, kind: Kind, from: string | null = null, save = true): Promise<Response> {
  if (!userIds.length) return new Response("nobody to tell");
  if (save) await db.from("notifications").insert(userIds.map((user_id) => ({ user_id, kind, title: note.title, body: note.body, url: note.url, from_user: from })));
  const { data: subs } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", userIds);
  const msg = JSON.stringify(note);
  const results = await Promise.allSettled(
    (subs ?? []).map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, msg)),
  );
  const dead = (subs ?? []).filter((_, i) => {
    const res = results[i];
    return res.status === "rejected" && [404, 410].includes((res.reason as { statusCode?: number }).statusCode ?? 0);
  });
  if (dead.length) await db.from("push_subscriptions").delete().in("endpoint", dead.map((d) => d.endpoint));
  return new Response(`sent ${results.filter((x) => x.status === "fulfilled").length}/${results.length}`);
}

/** Everyone who shares a crew with this person, except themselves. */
async function crewmatesOf(userId: string): Promise<string[] | null> {
  const { data: crews } = await db.from("crew_members").select("crew_id").eq("user_id", userId);
  const crewIds = (crews ?? []).map((c) => c.crew_id);
  if (!crewIds.length) return null;
  const { data: mates } = await db.from("crew_members").select("user_id").in("crew_id", crewIds).neq("user_id", userId);
  return [...new Set((mates ?? []).map((m) => m.user_id as string))];
}

const KIND: Record<string, string> = { idea: "idea", question: "question", problem: "problem report" };

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) return new Response("forbidden", { status: 403 });
  const p = (await req.json()) as Payload;
  const r = p.record;

  // ---- A note from a friend ----
  if (p.table === "encouragements" && p.type === "INSERT") {
    const from = await nameOf(r.from_user as string);
    const fitness = r.topic === "fitness"; // push-ups & workouts notes open the Crew screen
    return sendTo([r.to_user as string], {
      title: `${from} is cheering you on${fitness ? " 💪" : ""}`,
      body: r.ref ? `${short(r.message, 160)} · ${r.ref}` : short(r.message, 160),
      url: fitness ? "#/crew" : "#/bible/together",
      tag: `note-${r.from_user}`,
    }, "note", r.from_user as string);
  }

  // ---- An update the app owner announced (the row is already saved; just push it) ----
  if (p.table === "notifications") {
    if (p.type !== "INSERT" || r.kind !== "update") return new Response("skip");
    return sendTo([r.user_id as string], { title: r.title as string, body: (r.body as string) || "", url: (r.url as string) || "#/notifications" }, "update", null, false);
  }

  // ---- Help requests ----
  if (p.table === "feedback") {
    if (p.type === "INSERT") {
      const { data: admins } = await db.from("app_admins").select("user_id");
      const who = await nameOf(r.user_id as string);
      const to = (admins ?? []).map((a) => a.user_id as string).filter((id) => id !== r.user_id);
      return sendTo(to, { title: `New ${KIND[r.kind as string] ?? "request"} from ${who}`, body: short(r.message) || "Tap to see the screenshot", url: `#/requests/${r.id}` }, "request", r.user_id as string);
    }
    if (p.type === "UPDATE" && r.reply && r.reply !== p.old_record?.reply) {
      return sendTo([r.user_id as string], { title: "You've got a reply", body: short(r.reply), url: `#/requests/${r.id}` }, "reply");
    }
    // Marked planned or done: let them know their idea is on the way, or in the app now.
    if (p.type === "UPDATE" && r.status !== p.old_record?.status && (r.status === "planned" || r.status === "done")) {
      const what = KIND[r.kind as string] ?? "request";
      return sendTo(
        [r.user_id as string],
        {
          title: r.status === "done" ? `Your ${what} is done ✨` : `Your ${what} is planned`,
          body: short(r.message) || "Tap to see it",
          url: `#/requests/${r.id}`,
        },
        "reply",
      );
    }
    return new Response("skip");
  }

  // ---- Crew activity ----
  const userId = r.user_id as string;
  const { data: who } = await db.from("profiles").select("display_name, share_workouts").eq("id", userId).maybeSingle();
  const name = who?.display_name ?? "A crewmate";
  let title: string;
  let body: string;

  if (p.table === "exercise_sets" && p.type === "INSERT") {
    if (r.workout_id) return new Response("skip: workout set"); // workouts announce once, when finished
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0); // close enough for a running total; refined client-side
    const { data: today } = await db
      .from("exercise_sets")
      .select("reps")
      .eq("user_id", userId)
      .eq("exercise", r.exercise as string)
      .is("workout_id", null)
      .gte("performed_at", start.toISOString());
    const total = (today ?? []).reduce((n, x) => n + (x.reps as number), 0);
    title = `${name} did ${r.reps} ${r.exercise}`;
    body = `${total} today — tap to see their day`;
  } else if (p.table === "workouts" && p.type === "UPDATE" && r.ended_at && !p.old_record?.ended_at) {
    if (!who?.share_workouts) return new Response("skip: workouts private");
    title = `${name} finished: ${r.title}`;
    body = "Tap to see their day";
  } else {
    return new Response("skip");
  }

  const mates = await crewmatesOf(userId);
  if (!mates) return new Response("no crew");
  if (!mates.length) return new Response("no crewmates");
  return sendTo(mates, { title, body, url: `#/crew/${userId}`, tag: `crew-${userId}` }, "crew", userId);
});
