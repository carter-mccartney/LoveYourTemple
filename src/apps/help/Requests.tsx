import { useCallback, useEffect, useState } from "react";
import type { Toast } from "../../App";
import { KINDS, STATUS_LABEL, answer, fileUrl, isAdmin, listFeedback, removeFeedback, type Feedback, type FeedbackStatus } from "../../lib/feedback";
import { supabase } from "../../lib/supabase";
import { go } from "../../lib/router";

const when = (iso: string) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Your questions, ideas and problem reports with their answers — or, for the app owner, everyone's. */
export function Requests({ id, toast }: { id?: string; toast: (t: Toast) => void }) {
  const [items, setItems] = useState<Feedback[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, a] = await Promise.all([listFeedback(), isAdmin()]);
      setItems(list);
      setAdmin(a);
      if (a && supabase) {
        const ids = [...new Set(list.map((f) => f.user_id))];
        const { data } = await supabase.from("profiles").select("id, display_name").in("id", ids);
        setNames(Object.fromEntries((data ?? []).map((p) => [p.id, p.display_name || "Unnamed"])));
      }
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (!supabase) return <p className="muted center">Requests need cloud sync.</p>;
  if (err) return <p className="banner error">{err}</p>;
  if (!items) return <p className="muted center">Loading…</p>;

  const open = items.find((f) => f.id === id);
  if (id && open) return <Detail f={open} admin={admin} who={names[open.user_id]} toast={toast} onChanged={load} />;
  if (id && !open)
    return (
      <div className="stack">
        <button className="link" onClick={() => go("requests")}>
          ← Requests
        </button>
        <section className="card">
          <h2>Can't open this request</h2>
          {admin ? (
            <p style={{ margin: 0 }}>It may have been deleted.</p>
          ) : (
            <p style={{ margin: 0 }}>
              Your account can only see its own requests. If you're the app owner, your account needs to be marked as the owner in the database
              (the <code>app_admins</code> line in the latest SQL update) — then everyone's requests show up here.
            </p>
          )}
        </section>
      </div>
    );

  const shown = filter === "open" ? items.filter((f) => !["done", "answered"].includes(f.status)) : items;
  return (
    <div className="stack">
      <div className="row wrap">
        <h1 className="grow">{admin ? "Requests from everyone" : "My requests"}</h1>
        <div className="seg">
          <button className={filter === "open" ? "on" : ""} onClick={() => setFilter("open")}>
            Open
          </button>
          <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>
            All
          </button>
        </div>
      </div>
      {!items.length && (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>
            Nothing yet. Tap the <strong>?</strong> button on any screen to ask a question, suggest an idea, or report a problem.
          </p>
        </section>
      )}
      {shown.map((f) => {
        const k = KINDS.find((x) => x.id === f.kind);
        return (
          <button key={f.id} className="card request-row" onClick={() => go("requests", f.id)}>
            <span className="kind-icon" aria-hidden="true">
              {k?.icon}
            </span>
            <span className="grow">
              <span className="row">
                <strong className="grow">{f.message ? f.message.slice(0, 90) + (f.message.length > 90 ? "…" : "") : "(voice note)"}</strong>
                <span className={`pill status-${f.status}`}>{STATUS_LABEL[f.status]}</span>
              </span>
              <span className="muted small block">
                {admin && `${names[f.user_id] ?? "Someone"} · `}
                {k?.label} · {when(f.created_at)}
                {f.reply ? " · replied" : ""}
              </span>
            </span>
          </button>
        );
      })}
      {items.length > 0 && !shown.length && <p className="muted center">Nothing open — see All.</p>}
    </div>
  );
}

function Detail({ f, admin, who, toast, onChanged }: { f: Feedback; admin: boolean; who?: string; toast: (t: Toast) => void; onChanged: () => void }) {
  const [shot, setShot] = useState<string | null>(null);
  const [voice, setVoice] = useState<string | null>(null);
  const [reply, setReply] = useState(f.reply ?? "");
  const [status, setStatus] = useState<FeedbackStatus>(f.status);
  const [busy, setBusy] = useState(false);
  const k = KINDS.find((x) => x.id === f.kind);

  useEffect(() => {
    if (f.screenshot) fileUrl(f.screenshot).then(setShot);
    if (f.audio) fileUrl(f.audio).then(setVoice);
    // Opening a new one marks it seen.
    if (admin && f.status === "new") answer(f.id, { status: "seen" }).then(onChanged, () => {});
  }, [f.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack">
      <button className="link" onClick={() => go("requests")}>
        ← Requests
      </button>
      <section className="card stack tight">
        <div className="row wrap">
          <h2 className="grow" style={{ margin: 0 }}>
            {k?.icon} {k?.label}
          </h2>
          <span className={`pill status-${f.status}`}>{STATUS_LABEL[f.status]}</span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          {admin && who ? `${who} · ` : ""}
          {when(f.created_at)} · on {f.page ?? "?"}
        </p>
        {f.message && <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{f.message}</p>}
        {voice && <audio controls src={voice} />}
        {shot && (
          <a href={shot} target="_blank" rel="noreferrer">
            <img src={shot} alt="Marked-up screenshot" className="request-shot" />
          </a>
        )}
        {admin && f.device && <p className="muted small" style={{ margin: 0 }}>Device: {f.device}{f.app_version ? ` · app built ${new Date(f.app_version).toLocaleString()}` : ""}</p>}
      </section>

      {admin ? (
        <section className="card stack tight">
          <h2>Answer</h2>
          <label className="field">
            <span>Reply (they get a notification)</span>
            <textarea className="input" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} />
          </label>
          <div className="row wrap">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as FeedbackStatus)} style={{ width: "auto" }}>
              {(Object.keys(STATUS_LABEL) as FeedbackStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            <span className="grow" />
            <button
              className="btn primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await answer(f.id, reply.trim() !== (f.reply ?? "") ? { status, reply: reply.trim() } : { status });
                  toast({ msg: "Saved" });
                  onChanged();
                } catch (e) {
                  toast({ msg: (e as Error).message });
                } finally {
                  setBusy(false);
                }
              }}
            >
              Save
            </button>
          </div>
        </section>
      ) : (
        <section className="card">
          <h2>Answer</h2>
          {f.reply ? (
            <>
              <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{f.reply}</p>
              {f.replied_at && <p className="muted small">{when(f.replied_at)}</p>}
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              No reply yet — you'll get a notification when there is one.
            </p>
          )}
        </section>
      )}
      <div>
        <button
          className="link small danger-text"
          onClick={async () => {
            if (!confirm("Delete this request?")) return;
            try {
              await removeFeedback(f);
              go("requests");
              onChanged();
            } catch (e) {
              toast({ msg: (e as Error).message });
            }
          }}
        >
          Delete request
        </button>
      </div>
    </div>
  );
}
