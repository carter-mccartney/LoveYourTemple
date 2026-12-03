import { useEffect, useState } from "react";
import type { Toast } from "../../App";
import { announce, clearNotices, markNoticesRead, myNotices, type Notice, type NoticeKind } from "../../lib/notices";
import { WHATS_NEW, lastSeenUpdate, markUpdatesSeen } from "../../lib/whatsNew";
import { isAdmin } from "../../lib/feedback";

type Filter = "all" | "friends" | "updates" | "requests";
const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["friends", "From friends"],
  ["requests", "Requests"],
  ["updates", "App updates"],
];
const inFilter = (k: NoticeKind | "whatsnew", f: Filter) =>
  f === "all" || (f === "friends" ? k === "note" || k === "crew" : f === "requests" ? k === "request" || k === "reply" : k === "update" || k === "whatsnew");
const ICON: Record<NoticeKind | "whatsnew", string> = { note: "💌", crew: "💪", request: "📝", reply: "💬", update: "✨", whatsnew: "✨", other: "🔔" };

interface Item {
  key: string;
  kind: NoticeKind | "whatsnew";
  title: string;
  body: string;
  url: string | null;
  at: string;
  unread: boolean;
}

/** Everything you've been notified about, newest first — plus what's new in the app. */
export function NoticeCenter({ toast, onSeen, signedIn }: { toast: (t: Toast) => void; onSeen: () => void; signedIn: boolean }) {
  const [list, setList] = useState<Notice[] | null>(null);
  const [ready, setReady] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [admin, setAdmin] = useState(false);
  const [seenBefore] = useState(lastSeenUpdate);

  useEffect(() => {
    myNotices().then((r) => {
      setList(r.list);
      setReady(r.ready);
    });
    isAdmin().then(setAdmin);
  }, []);
  // Opening the list counts as seeing it (the bold "new" stays until you leave).
  useEffect(() => {
    markUpdatesSeen();
    markNoticesRead().then(onSeen);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const items: Item[] = [
    ...(list ?? []).map((n) => ({ key: n.id, kind: n.kind, title: n.title, body: n.body, url: n.url, at: n.created_at, unread: !n.read_at })),
    ...WHATS_NEW.map((w) => ({ key: w.id, kind: "whatsnew" as const, title: w.title, body: w.body, url: w.url ?? null, at: `${w.id.slice(0, 10)}T12:00:00`, unread: seenBefore ? w.id > seenBefore : w.id === WHATS_NEW[0].id })),
  ]
    .filter((i) => inFilter(i.kind, filter))
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="stack">
      <div className="row wrap">
        <h1 className="grow">Notifications</h1>
        <a className="btn" href="#/requests">
          {admin ? "Requests from everyone" : "My requests"}
        </a>
      </div>
      <div className="chips">
        {FILTERS.map(([id, label]) => (
          <button key={id} className={`chip ${filter === id ? "on" : ""}`} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
      </div>
      {signedIn && !ready && (
        <p className="hint">Your past notifications will be kept here once the latest database update is run (Supabase SQL).</p>
      )}
      {list === null ? (
        <p className="muted center">Loading…</p>
      ) : items.length === 0 ? (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>Nothing here yet.</p>
        </section>
      ) : (
        <section className="card notice-list">
          {items.map((i) => {
            const inner = (
              <>
                <span className="notice-icon" aria-hidden="true">
                  {ICON[i.kind]}
                </span>
                <span className="grow">
                  <span className="block">
                    <strong>{i.title}</strong>
                    {i.unread && <span className="pill notice-new">New</span>}
                  </span>
                  {i.body && <span className="block notice-body">{i.body}</span>}
                  <span className="muted small">
                    {i.kind === "whatsnew"
                      ? new Date(i.at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
                      : new Date(i.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </span>
                </span>
              </>
            );
            return i.url ? (
              <a key={i.key} className={`notice ${i.unread ? "unread" : ""}`} href={i.url}>
                {inner}
              </a>
            ) : (
              <div key={i.key} className={`notice ${i.unread ? "unread" : ""}`}>
                {inner}
              </div>
            );
          })}
        </section>
      )}
      {list && list.length > 0 && (
        <button
          className="link small"
          onClick={async () => {
            if (!confirm("Clear your notification history? (App updates stay.)")) return;
            await clearNotices();
            setList([]);
          }}
        >
          Clear notification history
        </button>
      )}
      {admin && <Announce toast={toast} />}
    </div>
  );
}

/** App owner: send an update notice to everyone. */
function Announce({ toast }: { toast: (t: Toast) => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="card stack tight">
      <h2>Announce an update (everyone)</h2>
      <p className="hint" style={{ margin: 0 }}>
        Everyone gets a notification, and it's kept in their list. To tell one person their request is done, answer it under Requests instead.
      </p>
      <label className="field">
        <span>Title</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New: workout notes" maxLength={80} />
      </label>
      <label className="field">
        <span>Message</span>
        <textarea className="input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={300} />
      </label>
      <label className="field">
        <span>Open this screen when tapped (optional)</span>
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="#/crew" />
      </label>
      <div className="row end">
        <button
          className="btn primary"
          disabled={busy || !title.trim()}
          onClick={async () => {
            if (!confirm("Send this to everyone who uses the app?")) return;
            setBusy(true);
            try {
              const n = await announce(title.trim(), body.trim(), url.trim() || null, null);
              toast({ msg: `Sent to ${n} ${n === 1 ? "person" : "people"}` });
              setTitle("");
              setBody("");
              setUrl("");
            } catch (e) {
              toast({ msg: (e as Error).message });
            } finally {
              setBusy(false);
            }
          }}
        >
          Send to everyone
        </button>
      </div>
    </section>
  );
}
