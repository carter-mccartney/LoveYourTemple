import { useState } from "react";
import type { Data } from "../../lib/useData";
import { clearWatch, elapsed, fmtElapsed, pauseWatch, resumeWatch, startWatch, useWatch } from "../../lib/bible/watch";
import { useNow } from "../pushups/Today";
import { ReadEditor } from "./ReadEditor";

/**
 * The reading stopwatch. Running: a banner on every Bible screen. Stopped: a "Start" button
 * (only where `idle` is set — Today and Log).
 */
export function ReadingWatch({ data, idle }: { data: Data; idle?: boolean }) {
  const w = useWatch();
  const now = useNow(1000);
  const [logging, setLogging] = useState<{ read_at: string; minutes: number } | null>(null);

  if (!w)
    return idle ? (
      <section className="card watch-card idle">
        <div className="grow">
          <strong>Reading timer</strong>
          <div className="muted small">Start it, set the phone down and read. Come back when you're done to log it with the time.</div>
        </div>
        <button className="btn primary" onClick={startWatch}>
          ▶ Start
        </button>
      </section>
    ) : null;

  const ms = elapsed(w, now.getTime());
  return (
    <section className={`card watch-card ${w.pausedAt ? "paused" : ""}`} aria-live="off">
      <div className="grow">
        <div className="eyebrow">{w.pausedAt ? "Reading timer · paused" : "Reading with God"}</div>
        <div className="watch-clock">{fmtElapsed(ms)}</div>
        <div className="muted small">Started {new Date(w.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</div>
      </div>
      <div className="row wrap end">
        {w.pausedAt ? (
          <button className="btn" onClick={resumeWatch}>
            Resume
          </button>
        ) : (
          <button className="btn" onClick={pauseWatch}>
            Pause
          </button>
        )}
        <button className="btn" onClick={() => confirm("Throw away this reading timer?") && clearWatch()}>
          Discard
        </button>
        <button
          className="btn primary"
          onClick={() => {
            pauseWatch();
            setLogging({ read_at: new Date(w.startedAt).toISOString(), minutes: Math.max(1, Math.round(ms / 60000)) });
          }}
        >
          Done — log it
        </button>
      </div>
      {logging && (
        <ReadEditor
          data={data}
          initial={logging}
          onSaved={clearWatch}
          onClose={() => {
            setLogging(null);
            resumeWatch(); // closed without saving: keep timing
          }}
        />
      )}
    </section>
  );
}
