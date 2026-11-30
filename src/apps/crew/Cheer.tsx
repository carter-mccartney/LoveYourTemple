import { useCallback, useEffect, useState } from "react";
import type { Toast } from "../../App";
import { inbox, markRead, sendEncouragement, type Encouragement } from "../../lib/together";
import { FITNESS_PRESETS, FITNESS_WORDS, wordLine, wordOfTheDay, type Word } from "../../lib/fitnessWords";
import { Modal } from "../../components/Modal";

export interface Person {
  id: string;
  name: string;
}

/** A Bible verse or quote for today's workout, with a link to the source for paraphrases. */
export function StrengthCard() {
  const [w, setW] = useState<Word>(wordOfTheDay);
  return (
    <section className="card strength-card">
      <div className="row">
        <div className="eyebrow grow">Strength for today</div>
        <button className="link small" onClick={() => setW(pickOther(w))} aria-label="Show another">
          ↻ Another
        </button>
      </div>
      <blockquote className="verse-quote" style={{ margin: "6px 0" }}>
        {w.text}
      </blockquote>
      <div className="muted small">
        — {w.who}
        {w.source && ` · ${w.source}`}
        {w.link && (
          <>
            {" "}
            <a href={w.link} target="_blank" rel="noreferrer">
              Source
            </a>
          </>
        )}
      </div>
    </section>
  );
}

const pickOther = (w: Word) => {
  const others = FITNESS_WORDS.filter((x) => x !== w);
  return others[Math.floor(Math.random() * others.length)];
};

/** Workout notes sent to you, plus the button to send one. Crew screen. */
export function CrewNotes({ userId, people, toast }: { userId: string; people: Person[]; toast: (t: Toast) => void }) {
  const [notes, setNotes] = useState<Encouragement[]>([]);
  const [compose, setCompose] = useState<string[] | null>(null);
  const load = useCallback(() => inbox(userId, "fitness").then(setNotes), [userId]);
  useEffect(() => {
    load();
  }, [load]);
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "A friend";
  const unread = notes.filter((n) => !n.read_at).length;

  return (
    <section className="card">
      <div className="row wrap">
        <h2 className="grow">
          Cheer each other on {unread > 0 && <span className="pill">{unread} new</span>}
        </h2>
        <button className="btn primary" disabled={!people.length} onClick={() => setCompose([])} title={people.length ? "" : "Invite someone to your crew first"}>
          💪 Encourage
        </button>
      </div>
      {notes.length === 0 ? (
        <p className="muted small" style={{ marginBottom: 0 }}>
          Send a crewmate a push to get their next set in, with a Bible verse or a word from a pastor or author for strength.
        </p>
      ) : (
        <div className="stack tight" style={{ marginTop: 8 }}>
          {notes.slice(0, 5).map((n) => (
            <div key={n.id} className={`note-row ${n.read_at ? "" : "unread"}`}>
              <div className="grow">
                <strong>{name(n.from_user)}</strong>{" "}
                <span className="muted small">{new Date(n.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                <div style={{ whiteSpace: "pre-wrap" }}>{n.message}</div>
              </div>
              <div className="row wrap end">
                <button className="btn" onClick={() => setCompose([n.from_user])}>
                  Reply
                </button>
                {!n.read_at && (
                  <button
                    className="link small"
                    onClick={async () => {
                      await markRead(n.id);
                      setNotes(notes.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
                    }}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {compose && (
        <FitnessComposer
          people={people}
          to={compose.length ? compose : undefined}
          onClose={() => setCompose(null)}
          onSent={(n) => {
            setCompose(null);
            toast({ msg: `Sent to ${n} ${n === 1 ? "friend" : "friends"} 💪` });
          }}
        />
      )}
    </section>
  );
}

/** Write a workout note: a quick message, and optionally a verse or quote for strength. */
export function FitnessComposer({ people, to: initialTo, onClose, onSent }: { people: Person[]; to?: string[]; onClose: () => void; onSent: (n: number) => void }) {
  const [to, setTo] = useState<string[]>(initialTo ?? people.map((p) => p.id));
  const [message, setMessage] = useState(FITNESS_PRESETS[0]);
  const [word, setWord] = useState<Word>(wordOfTheDay);
  const [withWord, setWithWord] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const full = withWord ? `${message.trim()}\n\n${wordLine(word)}` : message.trim();

  return (
    <Modal title="Encourage your crew" onClose={onClose}>
      <div className="stack tight">
        {people.length > 1 && (
          <div className="field">
            <span>To</span>
            <div className="chips">
              {people.map((m) => {
                const on = to.includes(m.id);
                return (
                  <button key={m.id} className={`chip ${on ? "on" : ""}`} onClick={() => setTo(on ? to.filter((x) => x !== m.id) : [...to, m.id])}>
                    {on ? "✓ " : ""}
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="chips">
          {FITNESS_PRESETS.map((p) => (
            <button key={p} className={`chip ${message === p ? "on" : ""}`} onClick={() => setMessage(p)}>
              {p}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Message</span>
          <textarea className="input" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} />
        </label>
        <div className="field">
          <label className="check">
            <input type="checkbox" checked={withWord} onChange={(e) => setWithWord(e.target.checked)} /> Add a verse or quote for strength
          </label>
          {withWord && (
            <div className="word-pick">
              <blockquote className="verse-quote" style={{ margin: 0 }}>
                {word.text}
              </blockquote>
              <div className="row">
                <span className="muted small grow">
                  — {word.who}
                  {word.source && ` · ${word.source}`}
                </span>
                <button className="link small" onClick={() => setWord(pickOther(word))}>
                  ↻ Another
                </button>
              </div>
              <select className="input" value={FITNESS_WORDS.indexOf(word)} onChange={(e) => setWord(FITNESS_WORDS[+e.target.value])} aria-label="Choose a verse or quote">
                {FITNESS_WORDS.map((w, i) => (
                  <option key={i} value={i}>
                    {w.ref ?? w.who.replace(" (in our words)", "")} — {w.text.slice(0, 50)}
                    {w.text.length > 50 ? "…" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {err && <p className="error-text">{err}</p>}
        <div className="row end">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy || !to.length || !message.trim()}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                await sendEncouragement(to, full, null, "fitness");
                onSent(to.length);
              } catch (e) {
                setErr((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Send
          </button>
        </div>
      </div>
    </Modal>
  );
}
