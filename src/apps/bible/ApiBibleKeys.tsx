import { useState } from "react";
import type { Toast } from "../../App";
import { useEffect } from "react";
import { abUsage, listBibles, loadAb, saveAb, versionId, type AbListing } from "../../lib/bible/apibible";
import { BUNDLED } from "../../lib/bible/text";

/**
 * api.bible keys (as many as you like) and which of their Bibles the app uses. Each free key
 * covers up to 3 licensed Bibles, plus every public-domain one. Saved on this device only.
 */
export function ApiBibleKeys({ toast }: { toast: (t: Toast) => void }) {
  const [store, setStore] = useState(loadAb);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [lists, setLists] = useState<Record<string, AbListing[]>>({});
  const [filter, setFilter] = useState("");
  const [err, setErr] = useState<string | null>(null);
  // Keys arriving from your account (signed in on another device).
  useEffect(() => {
    const on = () => setStore(loadAb());
    window.addEventListener("lyt:keys-synced", on);
    return () => window.removeEventListener("lyt:keys-synced", on);
  }, []);

  const save = (next: typeof store) => {
    saveAb(next);
    setStore(next);
  };

  async function addKey() {
    setErr(null);
    setBusy("new");
    try {
      const bibles = await listBibles(key.trim()); // checks the key works
      const id = crypto.randomUUID();
      save({ ...store, keys: [...store.keys, { id, label: label.trim() || `Key ${store.keys.length + 1}`, key: key.trim() }] });
      setLists({ ...lists, [id]: bibles });
      setKey("");
      setLabel("");
      toast({ msg: "Key added — now choose its Bibles" });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function show(keyId: string) {
    const k = store.keys.find((x) => x.id === keyId)!;
    setErr(null);
    setBusy(keyId);
    try {
      setLists({ ...lists, [keyId]: await listBibles(k.key) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function use(keyId: string, b: AbListing) {
    const suggested = versionId(b.abbreviationLocal || b.abbreviation);
    const v = (prompt(`Short name to show in the app for “${b.name}”`, suggested) ?? "").trim().toUpperCase();
    if (!v) return;
    if (BUNDLED.includes(v)) return toast({ msg: `${v} is already built in — pick another short name` });
    const others = store.bibles.filter((x) => x.version !== v);
    save({ ...store, bibles: [...others, { version: v, name: b.name, keyId, bibleId: b.id }] });
    toast({ msg: `${v} added — use it in Memorize, the Challenge (Question settings) and your reading log` });
  }

  return (
    <div className="ab-box">
      <h3>api.bible — NIV, NKJV and more</h3>
      <p className="hint" style={{ marginTop: 0 }}>
        Free, about 5 minutes:{" "}
        <a className="btn" href="https://api.bible/sign-up" target="_blank" rel="noreferrer">
          Get a free api.bible key ↗
        </a>
      </p>
      <details className="q-settings" open={!store.keys.length}>
        <summary>Step-by-step: getting your key</summary>
        <ol className="hint">
          <li>
            Open{" "}
            <a href="https://api.bible/sign-up" target="_blank" rel="noreferrer">
              api.bible/sign-up
            </a>{" "}
            and choose the free <strong>Starter</strong> plan.
          </li>
          <li>
            Create your account (name, email, password). When it asks about your project, say it's a <strong>personal, non-commercial</strong> Bible
            study app — that's what the free plan covers. Confirm your email if it asks.
          </li>
          <li>
            In your api.bible <strong>dashboard</strong>, pick your free licensed Bibles (up to 3 — for example <strong>NIV</strong>,{" "}
            <strong>NKJV</strong>, and <strong>The Message</strong> or CSB). Public-domain Bibles come free on top of those.
          </li>
          <li>
            Find your <strong>API key</strong> in the dashboard (a long string of letters and numbers) and copy it.
          </li>
          <li>
            Back here: paste it in the box below, give it a label if you like (“My key”), and tap <strong>Add key</strong>.
          </li>
          <li>
            Tap <strong>Choose Bibles</strong> under your key, then <strong>Use</strong> next to each Bible you want. Keep the short name it suggests
            (like “NIV”).
          </li>
          <li>
            Done — those versions now fill in memory verses, can be turned on in the Challenge's Question settings, and show in your reading log's Version
            list. Want more Bibles? Make another free account and add its key too.
          </li>
        </ol>
        <p className="hint" style={{ margin: 0 }}>
          Each person should use their own key — the free plan is for your own personal use. ESV and NLT aren't on api.bible; they have their own free
          keys above.
        </p>
      </details>
      <p className="hint">
        Signed in, your keys and choices are saved to your account privately (crewmates can't see them), so they're on all your devices. The free plan
        allows 5,000 lookups a month per key; past that it simply stops until next month — nothing is charged.
      </p>

      {store.bibles.length > 0 && (
        <div className="chips" style={{ marginBottom: 8 }}>
          {store.bibles.map((b) => (
            <span key={b.version} className="chip on" title={b.name}>
              {b.version}
              <button
                className="link small"
                aria-label={`Stop using ${b.version}`}
                onClick={() => save({ ...store, bibles: store.bibles.filter((x) => x.version !== b.version) })}
                style={{ marginLeft: 6 }}
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

      {store.keys.map((k) => {
        const list = lists[k.id];
        const shown = list?.filter((b) => !filter || `${b.name} ${b.abbreviation} ${b.abbreviationLocal ?? ""}`.toLowerCase().includes(filter.toLowerCase()));
        return (
          <div key={k.id} className="ab-key">
            <div className="row wrap">
              <strong className="grow">
                {k.label} <span className="muted small">…{k.key.slice(-4)}</span>
                <span className="muted small block">≈ {abUsage(k.id).toLocaleString()} of 5,000 lookups this month (on this device)</span>
              </strong>
              <button className="btn" disabled={busy === k.id} onClick={() => (list ? setLists({ ...lists, [k.id]: undefined as unknown as AbListing[] }) : show(k.id))}>
                {busy === k.id ? "Loading…" : list ? "Hide Bibles" : "Choose Bibles"}
              </button>
              <button
                className="link small danger-text"
                onClick={() => {
                  if (!confirm(`Remove ${k.label}? Bibles from it stop working on this device.`)) return;
                  save({ keys: store.keys.filter((x) => x.id !== k.id), bibles: store.bibles.filter((b) => b.keyId !== k.id) });
                }}
              >
                Remove
              </button>
            </div>
            {list && (
              <div className="stack tight" style={{ marginTop: 6 }}>
                <input className="input" placeholder="Filter, e.g. NIV or New King James" value={filter} onChange={(e) => setFilter(e.target.value)} />
                <div className="ab-list">
                  {shown!.map((b) => {
                    const inUse = store.bibles.find((x) => x.bibleId === b.id && x.keyId === k.id);
                    return (
                      <div key={b.id} className="row">
                        <span className="grow small">
                          <strong>{b.abbreviationLocal || b.abbreviation}</strong> {b.name}
                        </span>
                        {inUse ? (
                          <span className="pill">Using as {inUse.version}</span>
                        ) : (
                          <button className="btn" onClick={() => use(k.id, b)}>
                            Use
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {!shown!.length && <p className="muted small">No match.</p>}
                </div>
                <p className="hint" style={{ margin: 0 }}>
                  Your 3 licensed Bibles and the public-domain ones are listed. A licensed Bible you didn't pick in your api.bible dashboard will say the key
                  isn't accepted.
                </p>
              </div>
            )}
          </div>
        );
      })}

      <div className="row wrap" style={{ marginTop: 8 }}>
        <input className="input" style={{ width: 140 }} placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <input className="input grow" placeholder="api.bible key" value={key} onChange={(e) => setKey(e.target.value.trim())} autoComplete="off" spellCheck={false} />
        <button className="btn primary" disabled={!key || busy === "new"} onClick={addKey}>
          {busy === "new" ? "Checking…" : "Add key"}
        </button>
      </div>
      {err && <p className="error-text small">{err}</p>}
    </div>
  );
}
