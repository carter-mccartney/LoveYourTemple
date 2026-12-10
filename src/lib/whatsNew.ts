// "What's new" — shown in the notification center, and as a one-time message after an update.
// Newest first. Add an entry whenever something new is worth trying.
export interface WhatsNew {
  /** Unique and sortable: YYYY-MM-DD plus a letter if there's more than one that day. */
  id: string;
  title: string;
  body: string;
  /** Where to try it. */
  url?: string;
}

export const WHATS_NEW: WhatsNew[] = [
  {
    id: "2026-12-10",
    title: "NIV, NKJV and more with api.bible",
    body: "Add your free api.bible key (as many as you like, step-by-step in the app) under Bible → Memorize → Versions. Your keys now follow you to all your devices.",
    url: "#/bible/memorize",
  },
  {
    id: "2026-12-09",
    title: "Look for a little surprise this season 🎄",
    body: "Something small is hiding around the edges of the app this Christmas season. If you spot it, give it a tap. Prefer a quiet screen? Settings → Appearance → Christmas surprise: Off (you can turn it back on there anytime). Merry Christmas!",
    url: "#/settings",
  },
  {
    id: "2026-12-03c",
    title: "Ingredient warnings, Memorize scores, ESV questions",
    body: "Scanned foods now flag dyes, sweeteners, added sugars, MSG and more, and show if they're ultra-processed. Memorize keeps your practice scores and history (and they're on the Together board). Add an ESV key and Bible questions can use the ESV.",
    url: "#/food/add/scan",
  },
  {
    id: "2026-12-03b",
    title: "Notification center",
    body: "Tap the bell at the top to see notes from your crew, replies to your requests, and what's new in the app.",
    url: "#/notifications",
  },
  {
    id: "2026-12-03a",
    title: "Notifications in Settings, alarm fix, progress by version",
    body: "Settings → Notifications turns them on and sends a test. The timer alarm now plays on iPhone even with the silent switch on. Bible → Progress shows your progress in each version.",
    url: "#/settings",
  },
  {
    id: "2026-11-30",
    title: "Cheer your crew on 💪",
    body: "Send a workout note with a Bible verse for strength from the Crew screen, and see a new verse or quote each day on Push-ups.",
    url: "#/crew",
  },
  {
    id: "2026-11-29",
    title: "Bible together, reading timer, difficulty levels",
    body: "Share your Bible time with your crew, time your reading, pick the version you read, choose Easy to Expert in the Challenge, and use the ? button to ask or suggest anything.",
    url: "#/bible/together",
  },
];

const SEEN = "lyt.whatsNewSeen";
export const lastSeenUpdate = () => {
  try {
    return localStorage.getItem(SEEN) ?? "";
  } catch {
    return "";
  }
};
export const markUpdatesSeen = () => {
  try {
    localStorage.setItem(SEEN, WHATS_NEW[0]?.id ?? "");
  } catch {
    /* ignore */
  }
};
/** Updates you haven't seen on this device. A brand-new device starts with only the latest one. */
export function unseenUpdates(): WhatsNew[] {
  const seen = lastSeenUpdate();
  if (!seen) return WHATS_NEW.slice(0, 1);
  return WHATS_NEW.filter((w) => w.id > seen);
}
