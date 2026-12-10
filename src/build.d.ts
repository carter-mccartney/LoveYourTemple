/** When this version of the app was built (ISO time). Set in vite.config.ts. */
declare const __BUILD_TIME__: string;

/** The Christmas easter egg (public/xmas.js). Only there from Dec 1 to Jan 6 (or with localStorage.xmasEgg = "on"). */
interface Window {
  __xmasEgg?: { names: string[]; setOn(on: boolean): void; play(name: string): void };
}
