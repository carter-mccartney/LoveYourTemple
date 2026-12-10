// api.bible: licensed versions (NIV, NKJV, CSB, NASB, …) with your own free keys. The free
// Starter plan gives each key up to 3 copyrighted Bibles for personal, non-commercial use, so
// several keys can be added. Keys and choices follow you between devices (keyvault.ts), privately.
// api.bible asks web apps to report which passages are shown ("FUMS"): see reportFums.
import { book, type Ref } from "./canon";
import { keysChanged } from "../keyvault";

const BASE = "https://rest.api.bible/v1";
const KEY = "lyt.apibible";

export interface AbKey {
  id: string;
  label: string;
  key: string;
}
/** A Bible from one of your keys, used in the app as a version ("NIV"). */
export interface AbBible {
  version: string;
  name: string;
  keyId: string;
  bibleId: string;
}
interface Store {
  keys: AbKey[];
  bibles: AbBible[];
}

export function loadAb(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Store | null;
    return { keys: s?.keys ?? [], bibles: s?.bibles ?? [] };
  } catch {
    return { keys: [], bibles: [] };
  }
}
export function saveAb(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  keysChanged();
}

// Lookups this month, per key, counted on this device (the free plan allows 5,000 a month per key;
// past that, api.bible stops answering until the month resets — it never bills a Starter plan).
const USE = "lyt.apibible.usage";
const month = () => new Date().toISOString().slice(0, 7);
export function abUsage(keyId: string): number {
  try {
    const u = JSON.parse(localStorage.getItem(USE) ?? "{}");
    return u.month === month() ? (u.counts?.[keyId] ?? 0) : 0;
  } catch {
    return 0;
  }
}
function countUse(keyId: string) {
  try {
    const u = JSON.parse(localStorage.getItem(USE) ?? "{}");
    const counts = u.month === month() ? (u.counts ?? {}) : {};
    counts[keyId] = (counts[keyId] ?? 0) + 1;
    localStorage.setItem(USE, JSON.stringify({ month: month(), counts }));
  } catch {
    /* ignore */
  }
}
export const abBible = (version: string) => loadAb().bibles.find((b) => b.version === version) ?? null;

/** "NIV", "NKJV", "CSB" — a short id from api.bible's abbreviation. */
export const versionId = (abbr: string) => abbr.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(\d{2,4})$/, "") || abbr.toUpperCase();

async function call<T>(key: string, path: string): Promise<{ data: T; meta?: { fumsToken?: string } }> {
  const res = await fetch(`${BASE}${path}`, { headers: { "api-key": key } }).catch(() => null);
  if (!res) throw new Error("Couldn't reach api.bible — check your connection.");
  if (res.status === 401 || res.status === 403) throw new Error("api.bible didn't accept that key (or this Bible isn't one of its licensed Bibles).");
  if (res.status === 404) throw new Error("api.bible doesn't have that passage in this Bible.");
  if (res.status === 429) throw new Error("This key reached api.bible's free limit (5,000 lookups a month). It works again next month — nothing is charged. Built-in versions still work.");
  if (!res.ok) throw new Error(`api.bible error ${res.status}.`);
  return res.json();
}

export interface AbListing {
  id: string;
  abbreviation: string;
  abbreviationLocal?: string;
  name: string;
  description?: string;
}

/** The English Bibles this key can use. */
export async function listBibles(key: string): Promise<AbListing[]> {
  const r = await call<AbListing[]>(key, "/bibles?language=eng");
  return [...r.data].sort((a, b) => a.name.localeCompare(b.name));
}

// USFM book codes, in canonical order (1 = Genesis … 66 = Revelation).
const USFM = (
  "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL " +
  "MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV"
).split(" ");

/** Plain text of a passage (up to 200 verses — api.bible's limit). */
export async function abPassageText(b: AbBible, ref: Ref): Promise<string> {
  const k = loadAb().keys.find((x) => x.id === b.keyId);
  if (!k) throw new Error(`The api.bible key for ${b.version} was removed — choose ${b.version} again under Versions.`);
  const code = USFM[ref.book - 1];
  const endVerse = ref.endVerse ?? book(ref.book).verses[ref.endChapter - 1];
  const id = `${code}.${ref.chapter}.${ref.verse ?? 1}-${code}.${ref.endChapter}.${endVerse}`;
  const q = "content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=false";
  countUse(k.id);
  const r = await call<{ content: string }>(k.key, `/bibles/${encodeURIComponent(b.bibleId)}/passages/${id}?${q}`);
  if (r.meta?.fumsToken) reportFums(r.meta.fumsToken);
  const text = (r.data.content ?? "").replace(/¶/g, "").replace(/\s+/g, " ").trim();
  if (!text) throw new Error(`api.bible returned no text for that passage in ${b.version}.`);
  return text;
}

// ---------- Fair-use reporting (required by api.bible for web apps) ----------
// Their small script records which passages were shown (no personal information; we don't send
// a user id). Loaded only the first time an api.bible passage is shown.
type Fums = ((...args: unknown[]) => void) & { q?: unknown };
let fumsLoaded = false;
function reportFums(token: string) {
  const w = window as unknown as { fums?: Fums; fumsData?: unknown[][] };
  if (!fumsLoaded) {
    fumsLoaded = true;
    w.fumsData = w.fumsData || [];
    w.fums = w.fums || ((...args: unknown[]) => w.fumsData!.push(args));
    const s = document.createElement("script");
    s.src = "https://pkg.api.bible/fumsV3.min.js";
    s.async = true;
    document.head.appendChild(s);
  }
  try {
    w.fums?.("trackView", token);
  } catch {
    /* reporting is best-effort */
  }
}
