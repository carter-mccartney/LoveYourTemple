// Light / dark / match the system. Saved on this device (a phone can stay dark while the
// computer stays light). index.html applies it before the app loads, so there's no flash.
export type Theme = "system" | "light" | "dark";
const KEY = "lyt.theme";

export const getTheme = (): Theme => {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
};

export function applyTheme(t: Theme = getTheme()) {
  const root = document.documentElement;
  if (t === "system") delete root.dataset.theme;
  else root.dataset.theme = t;
}

export function setTheme(t: Theme) {
  try {
    if (t === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
  } catch {
    /* still applies for this visit */
  }
  applyTheme(t);
}
