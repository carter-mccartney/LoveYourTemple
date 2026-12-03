import { useCallback, useEffect, useMemo, useState } from "react";
import type { Toast } from "../../App";
import type { Data } from "../../lib/useData";
import type { BibleRead, NewBibleRead } from "../../lib/types";
import { TOTAL_VERSES, fmtRef, parseRef } from "../../lib/bible/canon";
import { chapterEquivalents, coverage, readRef } from "../../lib/bible/progress";
import { BUNDLED, passage } from "../../lib/bible/text";
import { ALL_CATEGORIES, isPractice } from "../../lib/bible/questions";
import { dayKey, startOfDay, startOfWeek } from "../../lib/dates";
import { COMPOSE_KEY, PRESETS, bibleCrew, inbox, loadBibleStats, markRead, sendEncouragement, setShareBible, type BibleStats, type Encouragement, type Mate } from "../../lib/together";
import { go } from "../../lib/router";
import { Modal } from "../../components/Modal";
import { fmtChapters } from "./shared";

type Period = "day" | "week" | "month" | "year" | "all";
const PERIODS: [Period, string][] = [
  ["day", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["year", "This year"],
  ["all", "All time"],
];
function periodStart(p: Period, now = new Date()): number {
  if (p === "day") return startOfDay(now).getTime();
  if (p === "week") return startOfWeek(now).getTime();
  if (p === "month") return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  if (p === "year") return new Date(now.getFullYear(), 0, 1).getTime();
  return -Infinity;
}
const MASTERED = 5; // same as Memorize


export function BibleTogether({ data, userId, toast }: { data: Data; userId?: string; toast: (t: Toast) => void }) {
  const [people, setPeople] = useState<Mate[] | null>(null);
  const [inCrew, setInCrew] = useState(false);
  const [stats, setStats] = useState<BibleStats | null>(null);
  const [notes, setNotes] = useState<Encouragement[]>([]);
  const [period, setPeriod] = useState<Period>("week");
  const [raceAll, setRaceAll] = useState(false);
  const [compose, setCompose] = useState<{ to?: string[]; ref?: string | null; message?: string } | null>(null);
  const [reading, setReading] = useState<Encouragement | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const crew = await bibleCrew(userId);
      setPeople(crew.people);
      setInCrew(crew.inCrew);
      const ids = crew.people.filter((p) => p.me || p.shares).map((p) => p.id);
      if (!ids.includes(userId)) ids.push(userId);
      const [s, n] = await Promise.all([loadBibleStats(ids), inbox(userId, "bible")]);
      setStats(s);
      setNotes(n);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);

  // Arrived from "Encourage your crew" after logging a reading.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(COMPOSE_KEY);
      if (!raw) return;
      sessionStorage.removeItem(COMPOSE_KEY);
      setCompose(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  if (!userId)
    return (
      <section className="card">
        <h2>Together</h2>
        <p>Sign in (Settings → Account & sync) to share your time in the Word with friends and encourage each other.</p>
      </section>
    );
  if (err) return <p className="banner error">{err}</p>;
  if (!people) return <p className="muted center">Loading…</p>;

  const me = people.find((p) => p.me);
  const mates = people.filter((p) => !p.me);
  const shown = people.filter((p) => p.me || p.shares);
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "A friend";
  const unread = notes.filter((n) => !n.read_at).length;

  return (
    <div className="stack">
      <div className="row wrap">
        <h1 className="grow">Together</h1>
        <button className="btn primary" disabled={!mates.length} onClick={() => setCompose({})} title={mates.length ? "" : "Join a crew first"}>
          💌 Encourage a friend
        </button>
      </div>

      <section className="card note-card">
        <strong>This isn't a competition.</strong> Time with God isn't a race to win. This is here so you can check in on each other, pray for each
        other, and spur one another on. <span className="muted">“Let us consider one another to provoke unto love and to good works.” — Hebrews 10:24 (KJV)</span>
      </section>

      {!inCrew && (
        <section className="card">
          <h2>Start with a crew</h2>
          <p>Create or join a crew (the people icon at the top), then everyone who turns on sharing shows up here.</p>
          <button className="btn" onClick={() => go("crew")}>
            Open Crew
          </button>
        </section>
      )}

      {me && (
        <section className="card">
          <label className="check block">
            <input
              type="checkbox"
              checked={me.shares}
              onChange={async (e) => {
                try {
                  await setShareBible(userId, e.target.checked);
                  toast({ msg: e.target.checked ? "Your crew can now see your Bible time" : "Your Bible time is private again" });
                  load();
                } catch (x) {
                  toast({ msg: (x as Error).message });
                }
              }}
            />{" "}
            Share my Bible reading, Challenge answers and memory verses with my crew
          </label>
          {mates.some((m) => !m.shares) && (
            <p className="hint">
              Not sharing yet: {mates.filter((m) => !m.shares).map((m) => m.name).join(", ")}. They'll show up here once they turn this on.
            </p>
          )}
        </section>
      )}

      {notes.length > 0 && (
        <section className="card">
          <h2>
            Notes for you {unread > 0 && <span className="pill">{unread} new</span>}
          </h2>
          <div className="stack tight">
            {notes.slice(0, 6).map((n) => (
              <div key={n.id} className={`note-row ${n.read_at ? "" : "unread"}`}>
                <div className="grow">
                  <strong>{name(n.from_user)}</strong> <span className="muted small">{new Date(n.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  <div>{n.message}</div>
                </div>
                <div className="row wrap end">
                  {n.ref && (
                    <button className="btn" onClick={() => setReading(n)}>
                      Read {n.ref}
                    </button>
                  )}
                  <button className="btn" onClick={() => setCompose({ to: [n.from_user], message: "" })}>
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
        </section>
      )}

      {stats && (
        <>
          <Scoreboard people={shown} stats={stats} period={period} setPeriod={setPeriod} />
          <Race people={shown} stats={stats} all={raceAll} setAll={setRaceAll} onEncourage={(id) => setCompose({ to: [id] })} />
          <section className="card">
            <h2>Check in</h2>
            <p className="hint" style={{ marginTop: 0 }}>
              Tap a name to see their recent reading, Challenge answers and memory verses.
            </p>
            {shown.map((p) => (
              <PersonDetail key={p.id} person={p} stats={stats} onEncourage={p.me ? undefined : () => setCompose({ to: [p.id] })} />
            ))}
          </section>
        </>
      )}

      {compose && (
        <Composer
          mates={mates}
          initial={compose}
          onClose={() => setCompose(null)}
          onSent={(n) => {
            setCompose(null);
            toast({ msg: `Sent to ${n} ${n === 1 ? "friend" : "friends"} 💌` });
          }}
        />
      )}
      {reading && (
        <PassageModal
          data={data}
          refText={reading.ref!}
          onClose={() => setReading(null)}
          onLogged={async () => {
            if (!reading.read_at) await markRead(reading.id);
            setReading(null);
            toast({ msg: `Logged ${reading.ref}`, action: { label: `Tell ${name(reading.from_user)}`, run: () => setCompose({ to: [reading.from_user], ref: reading.ref, message: `I read ${reading.ref} — thank you!` }) } });
            load();
          }}
        />
      )}
    </div>
  );
}

// ---------- Scoreboard ----------

interface Row {
  p: Mate;
  chapters: number;
  minutes: number;
  days: number;
  right: number;
  answered: number;
  /** Memorize: reciting memory verses and Name that verse. */
  pRight: number;
  pAnswered: number;
  added: number;
  memorized: number;
}

function rowsFor(people: Mate[], stats: BibleStats, from: number): Row[] {
  return people.map((p) => {
    const reads = stats.reads.filter((r) => r.user_id === p.id && Date.parse(r.read_at) >= from);
    const answers = stats.answers.filter((a) => a.user_id === p.id && Date.parse(a.answered_at) >= from);
    const verses = stats.verses.filter((v) => v.user_id === p.id);
    return {
      p,
      chapters: reads.reduce((a, r) => a + chapterEquivalents(r), 0),
      minutes: reads.reduce((a, r) => a + (r.minutes ?? 0), 0),
      days: new Set(reads.map((r) => dayKey(new Date(r.read_at)))).size,
      right: answers.filter((a) => !isPractice(a.cat) && a.grade === "right").length,
      answered: answers.filter((a) => !isPractice(a.cat)).length,
      pRight: answers.filter((a) => isPractice(a.cat) && a.grade === "right").length,
      pAnswered: answers.filter((a) => isPractice(a.cat)).length,
      added: verses.filter((v) => Date.parse(v.added_at) >= from).length,
      memorized: verses.filter((v) => v.box >= MASTERED).length,
    };
  });
}

const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

function Scoreboard({ people, stats, period, setPeriod }: { people: Mate[]; stats: BibleStats; period: Period; setPeriod: (p: Period) => void }) {
  const rows = useMemo(() => rowsFor(people, stats, periodStart(period)), [people, stats, period]);
  const max = (k: keyof Omit<Row, "p">) => Math.max(1, ...rows.map((r) => r[k] as number));
  // Green: leading that column (ties all get it; only with 2+ people). Red: none yet, for reading and time.
  const cell = (r: Row, k: keyof Omit<Row, "p">, text: string, zeroIsRed = false) => {
    const v = r[k] as number;
    const tone = v === 0 && zeroIsRed ? "zero" : rows.length > 1 && v > 0 && v === max(k) ? "lead" : "";
    return (
      <td className={`num ${tone}`} title={tone === "lead" ? "Leading" : tone === "zero" ? "None yet" : undefined}>
        <div>{text}</div>
        <span className="mini-bar">
          <span style={{ width: `${(v / max(k)) * 100}%` }} />
        </span>
      </td>
    );
  };
  return (
    <section className="card">
      <div className="row wrap">
        <h2 className="grow">Encouragement board</h2>
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map(([id, label]) => (
            <button key={id} className={period === id ? "on" : ""} onClick={() => setPeriod(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="hint">
        Cheering each other on — every chapter counts, whoever reads it. <span className="lead-key">Green</span> is leading that column;{" "}
        <span className="zero-key">red</span> means no reading or time yet.
      </p>
      <div className="table-scroll">
        <table className="table board">
          <thead>
            <tr>
              <th></th>
              <th className="num">Scripture read</th>
              <th className="num">Time in the Word</th>
              <th className="num">Questions right</th>
              <th className="num">Memory practice</th>
              <th className="num">Memory verses</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.p.id}>
                <td>
                  <strong>{r.p.name}</strong>
                  {r.p.me && <span className="muted"> (you)</span>}
                  <div className="muted small">
                    {r.days} day{r.days === 1 ? "" : "s"} in the Word
                  </div>
                </td>
                {cell(r, "chapters", `${fmtChapters(r.chapters)} ch`, true)}
                {cell(r, "minutes", fmtMin(r.minutes), true)}
                {cell(r, "right", r.answered ? `${r.right} of ${r.answered}` : "—")}
                {cell(r, "pRight", r.pAnswered ? `${r.pRight} of ${r.pAnswered}` : "—")}
                {/* All time: most verses known by heart; otherwise most verses taken on in that period. */}
                {cell(r, period === "all" ? "memorized" : "added", `${r.added} added · ${r.memorized} known`)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------- Through the Bible together ----------

function Race({ people, stats, all, setAll, onEncourage }: { people: Mate[]; stats: BibleStats; all: boolean; setAll: (b: boolean) => void; onEncourage: (id: string) => void }) {
  const now = new Date();
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const rows = useMemo(
    () =>
      people.map((p) => {
        const reads = stats.reads.filter((r) => r.user_id === p.id) as BibleRead[];
        const counts = coverage(reads, all ? null : jan1);
        let read = 0;
        for (let i = 0; i < counts.length; i++) if (counts[i]) read++;
        const pct = read / TOTAL_VERSES;
        const days = (now.getTime() - jan1.getTime()) / 86400000;
        const finish = !all && pct > 0.005 ? new Date(jan1.getTime() + (days / pct) * 86400000) : null;
        return { p, pct, finish };
      }),
    [people, stats, all], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <section className="card">
      <div className="row wrap">
        <h2 className="grow">Through the Bible together</h2>
        <div className="seg">
          <button className={!all ? "on" : ""} onClick={() => setAll(false)}>
            {now.getFullYear()}
          </button>
          <button className={all ? "on" : ""} onClick={() => setAll(true)}>
            All time
          </button>
        </div>
      </div>
      <div className="stack tight" style={{ marginTop: 8 }}>
        {rows.map(({ p, pct, finish }) => (
          <div key={p.id} className="race-row">
            <div className="row">
              <strong className="grow">
                {p.name}
                {p.me && <span className="muted"> (you)</span>}
              </strong>
              <span className="num">{pct > 0 && pct < 0.01 ? "<1" : Math.floor(pct * 100)}%</span>
              {!p.me && (
                <button className="link small" onClick={() => onEncourage(p.id)}>
                  Encourage
                </button>
              )}
            </div>
            <div className="bar thin">
              <div style={{ width: `${pct * 100}%` }} />
            </div>
            {finish && (
              <div className="muted small">
                {finish.getFullYear() <= now.getFullYear() + 5
                  ? `At this pace: the whole Bible by ${finish.toLocaleDateString([], { month: "short", year: "numeric" })}`
                  : "Every chapter is a step — keep going"}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- One person ----------

function PersonDetail({ person, stats, onEncourage }: { person: Mate; stats: BibleStats; onEncourage?: () => void }) {
  const reads = stats.reads.filter((r) => r.user_id === person.id).slice(0, 6);
  const answers = stats.answers.filter((a) => a.user_id === person.id);
  const verses = stats.verses.filter((v) => v.user_id === person.id);
  const byCat = ALL_CATEGORIES.map((c) => {
    const rows = answers.filter((a) => a.cat === c.id);
    return { label: c.label, n: rows.length, right: rows.filter((a) => a.grade === "right").length };
  }).filter((c) => c.n);
  return (
    <details className="person">
      <summary>
        <strong>{person.name}</strong>
        {person.me && <span className="muted"> (you)</span>}
        <span className="muted small"> · {reads[0] ? `last read ${fmtRef(readRef(reads[0]))}, ${new Date(reads[0].read_at).toLocaleDateString([], { month: "short", day: "numeric" })}` : "no readings yet"}</span>
      </summary>
      <div className="stack tight" style={{ padding: "8px 0 12px" }}>
        <div>
          <h3>Recent reading</h3>
          {reads.length ? (
            <ul className="plain-list">
              {reads.map((r) => (
                <li key={r.id}>
                  {new Date(r.read_at).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} · <strong>{fmtRef(readRef(r))}</strong>
                  {r.version ? ` (${r.version})` : ""}
                  {r.minutes ? ` · ${r.minutes} min` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">Nothing logged yet.</p>
          )}
        </div>
        {byCat.length > 0 && (
          <div>
            <h3>Bible Challenge</h3>
            <p className="small" style={{ margin: 0 }}>
              {byCat.map((c) => `${c.label} ${c.right}/${c.n}`).join(" · ")}
            </p>
          </div>
        )}
        {verses.length > 0 && (
          <div>
            <h3>Memory verses</h3>
            <p className="small" style={{ margin: 0 }}>
              {verses
                .slice(0, 12)
                .map((v) => `${fmtRef({ book: v.book, chapter: v.chapter, verse: v.verse, endChapter: v.chapter, endVerse: v.end_verse ?? v.verse })}${v.box >= MASTERED ? " ✓" : ""}`)
                .join(" · ")}
              {verses.length > 12 ? ` · +${verses.length - 12} more` : ""}
            </p>
          </div>
        )}
        {onEncourage && (
          <div>
            <button className="btn" onClick={onEncourage}>
              💌 Encourage {person.name}
            </button>
          </div>
        )}
      </div>
    </details>
  );
}

// ---------- Sending a note ----------

function Composer({ mates, initial, onClose, onSent }: { mates: Mate[]; initial: { to?: string[]; ref?: string | null; message?: string }; onClose: () => void; onSent: (n: number) => void }) {
  const [to, setTo] = useState<string[]>(initial.to ?? mates.map((m) => m.id));
  const [message, setMessage] = useState(initial.message ?? PRESETS[0]);
  const [refText, setRefText] = useState(initial.ref ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const parsed = refText.trim() ? parseRef(refText) : null;
  const refBad = !!refText.trim() && !parsed;
  return (
    <Modal title="Encourage a friend" onClose={onClose}>
      <div className="stack tight">
        <div className="field">
          <span>To</span>
          <div className="chips">
            {mates.map((m) => {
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
        <div className="chips">
          {PRESETS.map((p) => (
            <button key={p} className={`chip ${message === p ? "on" : ""}`} onClick={() => setMessage(p)}>
              {p}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Message</span>
          <textarea className="input" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} />
        </label>
        <label className="field">
          <span>A passage to read (optional) — “Psalm 23”, “John 15:1-11”</span>
          <input className="input" value={refText} onChange={(e) => setRefText(e.target.value)} aria-invalid={refBad} />
          {refBad && <span className="error-text small">Couldn't read that reference.</span>}
          {parsed && <span className="muted small">{fmtRef(parsed)}</span>}
        </label>
        {err && <p className="error-text">{err}</p>}
        <div className="row end">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy || !to.length || !message.trim() || refBad}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                await sendEncouragement(to, message.trim(), parsed ? fmtRef(parsed) : null);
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

// ---------- Reading a passage someone sent ----------

export function PassageModal({ data, refText, onClose, onLogged }: { data: Data; refText: string; onClose: () => void; onLogged: () => void }) {
  const ref = parseRef(refText);
  const pref = data.settings.bible.version;
  const version = BUNDLED.includes(pref) ? pref : "KJV";
  const [text, setText] = useState<{ chapter: number; verses: [number, string][] }[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (ref) passage(version, ref).then(setText, (e) => setErr((e as Error).message));
  }, [refText, version]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ref) return null;
  return (
    <Modal title={`${fmtRef(ref)} (${version})`} onClose={onClose}>
      <div className="stack tight">
        {err && <p className="error-text">{err}</p>}
        {!text && !err && <p className="muted">Loading…</p>}
        <div className="passage-text">
          {text?.map((c) => (
            <p key={c.chapter}>
              {text.length > 1 && <strong>Chapter {c.chapter} </strong>}
              {c.verses.map(([n, t]) => (
                <span key={n}>
                  <sup>{n}</sup>
                  {t}{" "}
                </span>
              ))}
            </p>
          ))}
        </div>
        <div className="row end">
          <button className="btn" onClick={onClose}>
            Close
          </button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const row: NewBibleRead = {
                read_at: new Date().toISOString(),
                book: ref.book,
                chapter: ref.chapter,
                verse: ref.verse,
                end_chapter: ref.endChapter,
                end_verse: ref.endVerse,
                minutes: null,
                kind: "read",
                track: null,
                notes: "",
                version,
              };
              const ok = await data.insert("bible_reads", [row]);
              setBusy(false);
              if (ok) onLogged();
            }}
          >
            I read it — log it
          </button>
        </div>
      </div>
    </Modal>
  );
}
