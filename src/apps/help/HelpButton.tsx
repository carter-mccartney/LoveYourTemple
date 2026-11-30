import { useRef, useState } from "react";
import type { Toast } from "../../App";
import { KINDS, captureScreen, submitFeedback, type FeedbackKind } from "../../lib/feedback";
import { go } from "../../lib/router";
import { Modal } from "../../components/Modal";
import { Annotator, type AnnotatorHandle } from "./Annotator";
import { VoiceNote } from "./VoiceNote";

const PLACEHOLDER: Record<FeedbackKind, string> = {
  idea: "What would you like the app to do? How would it help you?",
  question: "What would you like to know?",
  problem: "What happened? What did you expect instead? Any steps to make it happen again?",
};

/** The floating “?” button: take a picture of the screen, mark it up, and send it with a note or voice message. */
export function HelpButton({ toast }: { toast: (t: Toast) => void }) {
  const [shot, setShot] = useState<HTMLCanvasElement | null | undefined>(undefined); // undefined = closed
  const [busy, setBusy] = useState(false);

  return (
    <>
      <button
        className="help-fab"
        data-no-capture
        aria-label="Ask a question, suggest an idea, or report a problem"
        title="Questions, ideas & problems"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setShot(await captureScreen()); // before the window opens, so it shows the screen you were on
          setBusy(false);
        }}
      >
        {busy ? "…" : "?"}
      </button>
      {shot !== undefined && <HelpWindow shot={shot} toast={toast} onClose={() => setShot(undefined)} />}
    </>
  );
}

function HelpWindow({ shot: first, toast, onClose }: { shot: HTMLCanvasElement | null; toast: (t: Toast) => void; onClose: () => void }) {
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [shot, setShot] = useState(first);
  const [useShot, setUseShot] = useState(true);
  const [message, setMessage] = useState("");
  const [voice, setVoice] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const marks = useRef<AnnotatorHandle>(null);

  async function pickImage(file: File) {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    setShot(c);
    setUseShot(true);
  }

  if (!kind)
    return (
      <Modal title="Questions, ideas & problems" onClose={onClose}>
        <div className="stack tight">
          <p style={{ marginTop: 0 }}>
            This goes straight to the person who builds LoveYourTemple. Use it to suggest something new, ask how something works, or say what isn't
            working.
          </p>
          <p className="hint" style={{ marginTop: 0 }}>
            {first ? "We took a picture of the screen you were on. " : ""}Next you can draw on it and highlight things, write a note, and record a voice
            message — whatever makes it easiest to explain. You'll see the answer under “My requests”.
          </p>
          {KINDS.map((k) => (
            <button key={k.id} className="btn kind-btn" onClick={() => setKind(k.id)}>
              <span className="kind-icon" aria-hidden="true">
                {k.icon}
              </span>
              <span className="grow">
                <strong>{k.label}</strong>
                <span className="muted small block">{k.hint}</span>
              </span>
            </button>
          ))}
          <div className="row">
            <button
              className="link"
              onClick={() => {
                onClose();
                go("requests");
              }}
            >
              My requests
            </button>
            <span className="grow" />
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    );

  const k = KINDS.find((x) => x.id === kind)!;
  return (
    <Modal title={`${k.icon} ${k.label}`} onClose={() => (message || voice ? confirm("Discard this request?") && onClose() : onClose())} wide>
      <div className="stack tight">
        <div className="seg" role="group" aria-label="Kind of request">
          {KINDS.map((x) => (
            <button key={x.id} className={kind === x.id ? "on" : ""} onClick={() => setKind(x.id)}>
              {x.label}
            </button>
          ))}
        </div>

        {shot && useShot ? (
          <>
            <p className="hint" style={{ margin: 0 }}>
              Draw, highlight, point with an arrow, box something in, or add text — right on the picture.
            </p>
            <Annotator image={shot} handle={marks} />
            <div className="row wrap">
              <button className="link small" onClick={() => setUseShot(false)}>
                Don't include the picture
              </button>
              <label className="link small">
                Use a different picture
                <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pickImage(e.target.files[0])} />
              </label>
            </div>
          </>
        ) : (
          <div className="row wrap">
            {shot && (
              <button className="btn" onClick={() => setUseShot(true)}>
                Include the screenshot
              </button>
            )}
            <label className="btn">
              🖼️ Add a picture
              <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pickImage(e.target.files[0])} />
            </label>
            {!first && <span className="muted small">The screen couldn't be captured on this device — add a screenshot from your photos instead.</span>}
          </div>
        )}

        <label className="field">
          <span>Notes</span>
          <textarea className="input" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={PLACEHOLDER[kind]} />
        </label>
        <div className="field">
          <span>Voice message (optional)</span>
          <VoiceNote value={voice} onChange={setVoice} />
        </div>
        {err && <p className="error-text">{err}</p>}
        <div className="row end">
          <button className="btn" onClick={() => setKind(null)}>
            Back
          </button>
          <button
            className="btn primary"
            disabled={busy || (!message.trim() && !voice)}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                const screenshot = shot && useShot ? await marks.current!.toBlob() : null;
                const r = await submitFeedback({ kind, message: message.trim(), screenshot, audio: voice });
                onClose();
                toast({ msg: r.warning ?? "Sent — thank you! You'll find the answer under My requests.", action: { label: "My requests", run: () => go("requests") } });
              } catch (e) {
                setErr((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
