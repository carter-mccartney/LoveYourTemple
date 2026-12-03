import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { enableNotifications } from "../lib/crew";
import { syncPhoneAlerts } from "../lib/timer";

// Notifications on this device: turn them on, see whether closed-app alerts are set up, and test.
// Shown in Settings (always) and on Home (only until they're on).

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export type NotifState =
  | "needs-home-screen" // iPhone in a Safari tab: web notifications only work in the Home Screen app
  | "unsupported"
  | "off" // never asked
  | "blocked" // said no (or turned off in system settings)
  | "on-open-only" // allowed, but this device isn't registered for closed-app pushes
  | "on";

export function useNotifState(userId: string | null) {
  const [state, setState] = useState<NotifState | null>(null);
  const check = useCallback(async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return setState(isIos() && !isInstalled() ? "needs-home-screen" : "unsupported");
    if (Notification.permission === "denied") return setState("blocked");
    if (Notification.permission !== "granted") return setState("off");
    // Allowed — is this device's push address saved, so alerts arrive with the app closed?
    let saved = false;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      if (sub && supabase && userId) {
        const { data } = await supabase.from("push_subscriptions").select("endpoint").eq("endpoint", sub.endpoint).maybeSingle();
        saved = !!data;
      }
    } catch {
      /* treat as not saved */
    }
    setState(saved || !userId ? "on" : "on-open-only");
  }, [userId]);
  useEffect(() => {
    check();
  }, [check]);
  return { state, check };
}

async function testNotification() {
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body: "Notifications work on this device. 🙌", icon: "icon.svg", tag: "lyt-test" };
  if (reg) await reg.showNotification("LoveYourTemple", opts);
  else new Notification("LoveYourTemple", opts);
}

/** The full card for Settings. */
export function NotificationsCard() {
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
  }, []);
  const { state, check } = useNotifState(userId);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function turnOn() {
    setBusy(true);
    setMsg(null);
    try {
      if (userId) {
        const r = await enableNotifications(userId);
        if (r === "push") await syncPhoneAlerts(); // keep this device's timer-notification choices
        setMsg(r === "push" ? "On — including when the app is closed." : r === "open-only" ? "On while the app is open." : "Not allowed. See below to turn them on.");
      } else {
        const p = await Notification.requestPermission();
        setMsg(p === "granted" ? "On while the app is open (sign in for closed-app alerts)." : "Not allowed.");
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
      check();
    }
  }

  return (
    <section className="card">
      <h2>Notifications</h2>
      {state === null && <p className="muted">Checking…</p>}
      {state === "needs-home-screen" && (
        <>
          <p style={{ marginTop: 0 }}>
            <strong>On iPhone, notifications only work in the Home Screen app</strong>, not in a Safari tab.
          </p>
          <ol className="hint">
            <li>In Safari, tap the Share button (□↑) → <strong>Add to Home Screen</strong>.</li>
            <li>Open LoveYourTemple from that new icon and sign in.</li>
            <li>Come back here and tap <strong>Turn on notifications</strong>.</li>
          </ol>
        </>
      )}
      {state === "unsupported" && <p className="muted">This browser can't show notifications. Try Chrome, Edge or Safari (iPhone: the Home Screen app).</p>}
      {state === "off" && (
        <>
          <p style={{ marginTop: 0 }}>Get your rest-timer alerts, notes from your crew, and answers to your questions — even with the app closed.</p>
          <button className="btn primary" disabled={busy} onClick={turnOn}>
            🔔 Turn on notifications
          </button>
        </>
      )}
      {state === "blocked" && (
        <>
          <p style={{ marginTop: 0 }}>
            <strong>Notifications are blocked for this app.</strong> Turn them back on, then reopen the app:
          </p>
          <ul className="hint">
            <li>
              <strong>iPhone:</strong> Settings app → Notifications → LoveYourTemple → Allow Notifications.
            </li>
            <li>
              <strong>Computer:</strong> click the icon left of the address bar → Notifications → Allow.
            </li>
          </ul>
        </>
      )}
      {state === "on-open-only" && (
        <>
          <p style={{ marginTop: 0 }}>
            Allowed, but this device isn't set up for alerts while the app is closed yet.
          </p>
          <button className="btn primary" disabled={busy} onClick={turnOn}>
            Finish setup
          </button>
        </>
      )}
      {state === "on" && (
        <div className="row wrap">
          <p className="grow" style={{ margin: 0 }}>
            ✅ On for this device{userId ? ", including when the app is closed" : ""}.
          </p>
          <button className="btn" onClick={() => testNotification().then(() => setMsg("Sent a test — did it show up?"))}>
            Send a test
          </button>
          <button className="btn" disabled={busy} onClick={turnOn} title="Re-register this device if alerts stopped arriving">
            Re-connect
          </button>
        </div>
      )}
      {msg && <p className="hint">{msg}</p>}
      <p className="hint">Each phone and computer is set up separately — do this on every device you want alerts on.</p>
    </section>
  );
}

/** A small nudge on Home until notifications are on (hidden once they are, or if dismissed). */
export function NotificationsNudge({ userId }: { userId: string | null }) {
  const { state } = useNotifState(userId);
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem("lyt.notifNudge") === "hide";
    } catch {
      return false;
    }
  });
  if (hidden || !state || state === "on" || state === "unsupported") return null;
  return (
    <section className="card notif-nudge">
      <div className="grow">
        <strong>🔔 Turn on notifications</strong>
        <div className="muted small">
          {state === "needs-home-screen"
            ? "On iPhone: add this app to your Home Screen first (Share → Add to Home Screen)."
            : state === "blocked"
              ? "They're blocked for this app — see Settings → Notifications to fix it."
              : "So you hear from your crew and your rest timer, even with the app closed."}
        </div>
      </div>
      <a className="btn primary" href="#/settings">
        Set up
      </a>
      <button
        className="link small"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem("lyt.notifNudge", "hide");
          } catch {
            /* ignore */
          }
        }}
      >
        Not now
      </button>
    </section>
  );
}
