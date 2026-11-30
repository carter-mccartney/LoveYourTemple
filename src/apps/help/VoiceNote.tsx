import { useEffect, useRef, useState } from "react";

const MAX_SECONDS = 180;
const pickType = () => ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => window.MediaRecorder?.isTypeSupported?.(t));

/** Record a short voice message (up to 3 minutes), listen back, re-record or remove it. */
export function VoiceNote({ value, onChange }: { value: Blob | null; onChange: (b: Blob | null) => void }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const chunks = useRef<Blob[]>([]);
  const url = useRef<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = value ? URL.createObjectURL(value) : null;
    setSrc(url.current);
  }, [value]);
  useEffect(() => () => rec?.stream.getTracks().forEach((t) => t.stop()), [rec]);
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec]);
  useEffect(() => {
    if (rec && secs >= MAX_SECONDS && rec.state === "recording") rec.stop();
  }, [rec, secs]);

  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return <p className="muted small">Voice notes aren't supported in this browser.</p>;

  async function start() {
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = pickType();
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        onChange(new Blob(chunks.current, { type: r.mimeType || type || "audio/webm" }));
        setRec(null);
      };
      r.start();
      setSecs(0);
      setRec(r);
    } catch {
      setErr("Couldn't use the microphone — allow it for this site and try again.");
    }
  }

  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="voice-note">
      {rec ? (
        <div className="row">
          <span className="rec-dot" aria-hidden="true" /> Recording {clock}
          <span className="grow" />
          <button className="btn primary" onClick={() => rec.stop()}>
            ■ Stop
          </button>
        </div>
      ) : value && src ? (
        <div className="row wrap">
          <audio controls src={src} className="grow" />
          <button className="btn" onClick={start}>
            Re-record
          </button>
          <button className="btn" onClick={() => onChange(null)}>
            Remove
          </button>
        </div>
      ) : (
        <button className="btn" onClick={start}>
          🎙️ Record a voice note
        </button>
      )}
      {err && <p className="error-text small">{err}</p>}
    </div>
  );
}
