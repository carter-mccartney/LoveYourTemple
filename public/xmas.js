/* Christmas easter egg (Dec 1 to Jan 6 only). A little Christmas icon peeks half out from an edge of the page and
   wiggles or glints every 3-5 seconds. A click plays a short surprise, then a different icon peeks out somewhere
   else (16 icons in turn; the next one is remembered in this browser).
   - Plain JS/CSS/SVG, nothing downloaded. Every sound and tune is made here with the Web Audio API, from
     public-domain melodies only, and only after a click.
   - Never in the way: fixed position (no layout shift), the surprise layer ignores the mouse, it sits under
     dialogs and toasts, Esc stops it, and it does not print. The icon stays below the top bar, above the bottom
     tabs and the "?" help button, and off the page column (see layout()). Reduced motion: a still icon and a
     gentle fade instead.
   - Anyone can turn it off (or back on) in Settings > Appearance > "Christmas surprise" (App.tsx calls setOn):
     saved with the person's settings (synced when signed in) and in this browser (localStorage xmasEggOff), so a
     turned-off icon never appears.
   - Same egg as Mack Takeoff (TakeoffSite static/xmas.js, PR 97), with this app's colors and edges.
   - Testing: localStorage.xmasEgg = "on" shows it outside the season; __xmasEgg.play("star") plays one surprise.
     To retire it, remove this file's <script> line from index.html. */
"use strict";
(() => {
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  const forced = store.get("xmasEgg", "");
  const today = new Date(), mon = today.getMonth(), day = today.getDate();
  const inSeason = mon === 11 || (mon === 0 && day <= 6);
  if (!inSeason && forced !== "on") return;
  let enabled = store.get("xmasEggOff", "") !== "1";

  // Kind phrases (approved by Carter 2026-12-09). The gift shows one at random.
  const PHRASES = [
    "May you be blessed, joyful, and warm this Christmas!",
    "Wishing you peace, joy and a warm Christmas with the people you love.",
    "Thank you for all you do. Merry Christmas!",
    "May your home be filled with light and laughter this season.",
    "Wishing you a merry Christmas and a bright New Year.",
    "May the peace of Christmas stay with you all year.",
    "Joy to you and yours this Christmas!",
  ];
  const COCOA_PHRASE = "Here's to good friends, warm cocoa and a merry Christmas.";
  const CANDLE_PHRASE = "Let your light shine this Christmas.";

  // Tunes for the snowflake and the star (Jingle Bell Rock is under copyright, so it is not used;
  // Deck the Halls is the wreath's).
  const SNOW_TUNE = "wish";     // We Wish You a Merry Christmas; or "jingle" (Jingle Bells)
  const STAR_TUNE = "kings";    // We Three Kings; or "noel" (The First Noel)

  const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ pictures (64 x 64 unless noted)
  const SPARK = `<svg viewBox="0 0 20 20"><path d="M10 0l2.2 7.8L20 10l-7.8 2.2L10 20l-2.2-7.8L0 10l7.8-2.2z" fill="#fff6c8" stroke="#e0a800" stroke-width=".8"/></svg>`;
  const COOKIE_INNER = `<circle cx="32" cy="32" r="27" fill="#d9a35b" stroke="#b9823e" stroke-width="3"/>
    <g fill="#5a3825"><circle cx="22" cy="22" r="3.5"/><circle cx="38" cy="17" r="3"/><circle cx="43" cy="34" r="3.5"/>
    <circle cx="26" cy="41" r="3"/><circle cx="35" cy="49" r="3"/><circle cx="17" cy="33" r="2.5"/><circle cx="31" cy="30" r="2.2"/></g>`;
  const WREATH_BERRIES = [30, 75, 150, 200, 255, 320].map((a) => {
    const r = a * Math.PI / 180;
    return `<circle cx="${(32 + 20 * Math.cos(r)).toFixed(1)}" cy="${(32 + 20 * Math.sin(r)).toFixed(1)}" r="2.6" fill="#d32f2f"/>`;
  }).join("");
  const ICONS = {
    snowflake: () => `<svg viewBox="0 0 64 64"><g stroke="#5aa7e0" stroke-width="4" stroke-linecap="round" fill="none">${
      [0, 60, 120].map((a) => `<g transform="rotate(${a} 32 32)"><path d="M32 5v54"/><path d="M24 11l8 8 8-8M24 53l8-8 8 8"/></g>`).join("")
    }</g><circle cx="32" cy="32" r="4.5" fill="#5aa7e0"/></svg>`,
    gift: () => `<svg viewBox="0 0 64 64"><rect x="10" y="28" width="44" height="31" rx="3" fill="#c62828"/>
      <rect x="28" y="28" width="8" height="31" fill="#f2c14e"/>
      <g class="xg-lid"><rect x="6" y="18" width="52" height="12" rx="3" fill="#d84343"/><rect x="28" y="18" width="8" height="12" fill="#f2c14e"/>
      <path d="M32 18c-6-10-18-10-14-2 2 3 8 3 14 2zM32 18c6-10 18-10 14-2-2 3-8 3-14 2z" fill="#f2c14e" stroke="#d9a21b" stroke-width="1"/></g></svg>`,
    angel: () => `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="7" rx="9" ry="3" fill="none" stroke="#f2c14e" stroke-width="3"/>
      <path d="M30 27C18 14 5 20 8 36c8-2 16-5 22-9zM34 27c12-13 25-7 22 9-8-2-16-5-22-9z" fill="#e3edf7" stroke="#a9bdd2" stroke-width="1.5"/>
      <path d="M32 21L17 60h30z" fill="#fff" stroke="#b9c8d8" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="32" cy="18" r="7.5" fill="#f3d2ae"/></svg>`,
    tree: () => `<svg viewBox="0 0 64 64"><rect x="28" y="52" width="8" height="10" fill="#7a4a24"/>
      <path d="M32 8L15 28h7L10 42h9L6 54h52L45 42h9L42 28h7z" fill="#2e7d32"/>
      <path class="xg-tstar" d="M32 1l2.4 5 5.4.6-4 3.6 1.2 5.3L32 12.8l-5 2.7 1.2-5.3-4-3.6 5.4-.6z" fill="#f2c14e"/>
      <circle cx="26" cy="32" r="2.6" fill="#e53935"/><circle cx="38" cy="38" r="2.6" fill="#f2c14e"/><circle cx="21" cy="47" r="2.6" fill="#42a5f5"/>
      <circle cx="43" cy="49" r="2.6" fill="#e53935"/><circle cx="34" cy="22" r="2.2" fill="#42a5f5"/><circle cx="30" cy="46" r="2.4" fill="#f2c14e"/></svg>`,
    reindeer: () => `<svg viewBox="0 0 64 64">
      <g stroke="#6d4c33" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M47 15L44 4M45.6 9.5L40 6.5M44.6 6L42 2M51 15L55 4M53 10L59 7.5M54.3 6.5L57.5 3"/></g>
      <ellipse cx="11" cy="32" rx="3" ry="2.4" fill="#f3ece2"/>
      <rect class="xg-la" x="16" y="40" width="3.6" height="18" rx="1.6" fill="#6d4c33"/>
      <rect class="xg-lb" x="22" y="40" width="3.6" height="18" rx="1.6" fill="#7d5a40"/>
      <rect class="xg-lb" x="34" y="40" width="3.6" height="18" rx="1.6" fill="#6d4c33"/>
      <rect class="xg-la" x="39.5" y="40" width="3.6" height="18" rx="1.6" fill="#7d5a40"/>
      <ellipse cx="28" cy="36" rx="16" ry="9" fill="#8d6748"/><ellipse cx="28" cy="40" rx="10" ry="4" fill="#b08866"/>
      <path d="M37 33l7-13 7 3-6 13z" fill="#8d6748"/><ellipse cx="50" cy="19" rx="7" ry="5" fill="#8d6748"/>
      <ellipse cx="56.5" cy="21" rx="3.6" ry="3" fill="#7a573c"/><circle cx="59.4" cy="20.6" r="1.5" fill="#3b2a1e"/>
      <circle cx="50.5" cy="17.4" r="1.2" fill="#1d1d1d"/><path d="M45 16l-6-3 4 6z" fill="#7a573c"/></svg>`,
    cookie: () => `<svg viewBox="0 0 64 64">${COOKIE_INNER}</svg>`,
    boots: () => `<svg viewBox="0 0 64 64"><path d="M16 10h22v26l12 5c5 2 8 5 8 10v3H16z" fill="#8b5a2b"/>
      <rect x="14" y="52" width="46" height="7" rx="3" fill="#3e2a1c"/><rect x="13" y="5" width="27" height="10" rx="4" fill="#efe6d6"/>
      <path d="M38 22l-6 2M38 28l-6 2M38 34l-6 2" stroke="#efe6d6" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    star: () => `<svg viewBox="0 0 64 64"><path d="M32 4l8.2 17.6 19.3 2.3-14.3 13.2 3.8 19L32 46.6 15 56.1l3.8-19L4.5 23.9l19.3-2.3z" fill="#f2c14e" stroke="#d9a21b" stroke-width="2" stroke-linejoin="round"/>
      <path d="M32 14l4.6 10 10.4 1.4" fill="none" stroke="#fff3c4" stroke-width="2" stroke-linecap="round"/></svg>`,
    bell: () => `<svg viewBox="0 0 64 64"><path d="M32 12c-11 0-16 9-16 20v9l-6 8h44l-6-8v-9c0-11-5-20-16-20z" fill="#f2c14e" stroke="#d9a21b" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="32" cy="53" r="5" fill="#d9a21b"/><path d="M22 30c1-6 4-10 8-11" stroke="#fff3c4" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M32 11c-4-6-12-7-12-2s8 3 12 2zm0 0c4-6 12-7 12-2s-8 3-12 2z" fill="#c62828"/></svg>`,
    ornament: () => `<svg viewBox="0 0 64 64"><path d="M32 9V3" stroke="#9aa5b1" stroke-width="2"/><rect x="26" y="8" width="12" height="7" rx="2" fill="#c9a227"/>
      <circle cx="32" cy="38" r="22" fill="#c62828"/><path d="M11 33q21 9 42 0M11 43q21 9 42 0" stroke="#f2c14e" stroke-width="3" fill="none"/>
      <ellipse cx="23" cy="29" rx="4.5" ry="8" fill="#fff" opacity=".35" transform="rotate(30 23 29)"/></svg>`,
    candycane: () => `<svg viewBox="0 0 64 64"><g fill="none" stroke-linecap="round"><path d="M26 60V22a11 11 0 0 1 22 0v5" stroke="#b9c3cf" stroke-width="12"/>
      <path d="M26 60V22a11 11 0 0 1 22 0v5" stroke="#fff" stroke-width="9"/>
      <path d="M26 60V22a11 11 0 0 1 22 0v5" stroke="#d32f2f" stroke-width="9" stroke-dasharray="6 6" stroke-linecap="butt"/></g></svg>`,
    cocoa: () => `<svg viewBox="0 0 64 64"><path class="xg-steam" d="M24 15c-3-4 3-6 0-10M32 15c-3-4 3-6 0-10M40 15c-3-4 3-6 0-10" stroke="#a7b4c2" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M46 28h4a7 7 0 0 1 0 14h-4" fill="none" stroke="#b71c1c" stroke-width="4"/>
      <path d="M13 22h34v24a10 10 0 0 1-10 10H23a10 10 0 0 1-10-10z" fill="#c62828"/><path d="M13 34h34" stroke="#fff" stroke-width="3" opacity=".85"/>
      <ellipse cx="30" cy="22" rx="17" ry="3.6" fill="#6b3f26"/><rect class="xg-mm" x="21" y="18" width="6" height="5" rx="1.5" fill="#fff"/><rect class="xg-mm" x="31" y="19" width="6" height="5" rx="1.5" fill="#f5f0e6"/></svg>`,
    snowman: () => `<svg viewBox="0 0 64 64"><circle cx="32" cy="48" r="14" fill="#fff" stroke="#a9bdd2" stroke-width="2"/>
      <circle cx="32" cy="26" r="10" fill="#fff" stroke="#a9bdd2" stroke-width="2"/><rect x="22" y="15" width="20" height="3" fill="#263238"/><rect x="25" y="4" width="14" height="12" fill="#263238"/>
      <circle cx="28.5" cy="24" r="1.5" fill="#263238"/><circle cx="35.5" cy="24" r="1.5" fill="#263238"/><path d="M32 27l9 2-9 1.2z" fill="#f57c00"/>
      <path d="M24 35h16" stroke="#c62828" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="44" r="1.5" fill="#263238"/><circle cx="32" cy="51" r="1.5" fill="#263238"/></svg>`,
    wreath: (lights) => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="none" stroke="#2e7d32" stroke-width="12"/>
      <circle cx="32" cy="32" r="20" fill="none" stroke="#43a047" stroke-width="4" stroke-dasharray="3 5"/>${WREATH_BERRIES}${
      lights ? [10, 55, 100, 125, 175, 230, 280, 340].map((a, i) => {
        const r = a * Math.PI / 180;
        return `<circle class="xg-light" style="animation-delay:${(i * 0.15).toFixed(2)}s" cx="${(32 + 25 * Math.cos(r)).toFixed(1)}" cy="${(32 + 25 * Math.sin(r)).toFixed(1)}" r="1.8" fill="${["#fff3c4", "#ffd54f", "#81d4fa", "#ff8a80"][i % 4]}"/>`;
      }).join("") : ""}
      <g class="xg-bow"><path d="M32 52c-7-7-15-6-13 0s9 2 13 0zm0 0c7-7 15-6 13 0s-9 2-13 0z" fill="#d32f2f"/><path d="M30 53l-4 9M34 53l4 9" stroke="#d32f2f" stroke-width="3"/><circle cx="32" cy="52" r="2.6" fill="#b71c1c"/></g></svg>`,
    candle: (unlit) => `<svg viewBox="0 0 64 64"><path d="M32 22v-5" stroke="#3b3b3b" stroke-width="1.6"/>
      <g class="xg-flame"${unlit ? ' style="opacity:0"' : ""}><path d="M32 2c5 6 6 10 3 13a4 4 0 0 1-6 0c-3-3-2-7 3-13z" fill="#ffb300"/><path d="M32 8c2 3 2 5 1 6a1.6 1.6 0 0 1-2 0c-1-1-1-3 1-6z" fill="#fff3c4"/></g>
      <rect x="24" y="22" width="16" height="34" rx="2" fill="#c62828"/><path d="M24 25q4 4 6 0t5 5 5-5" stroke="#e57373" stroke-width="2" fill="none"/>
      <path d="M14 60c4-6 10-6 14-2-5 4-10 4-14 2zM50 60c-4-6-10-6-14-2 5 4 10 4 14 2z" fill="#2e7d32"/><circle cx="30" cy="58" r="2.5" fill="#d32f2f"/><circle cx="34.5" cy="59" r="2.5" fill="#d32f2f"/></svg>`,
    mittens: () => `<svg viewBox="0 0 64 64"><path d="M18 44V21a12 12 0 0 1 24 0v8l5-5a5.5 5.5 0 0 1 8 7.6L42 46z" fill="#c62828"/>
      <rect x="15" y="44" width="30" height="13" rx="3.5" fill="#f5f0e6"/><path d="M30 22v10M25 27h10M26.5 23.5l7 7M33.5 23.5l-7 7" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".9"/></svg>`,
  };
  const STICK = `<svg viewBox="0 0 60 110" class="xg-stick"><g stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <circle cx="30" cy="14" r="9"/><path d="M30 23v39"/><path class="xg-leg1" d="M30 62l-8 42"/><path class="xg-leg2" d="M30 62l8 42"/>
    <path class="xg-carry" d="M30 33l-7 10-4-16M30 33l3 12-11-17"/><path class="xg-cheer" d="M30 33L15 9M30 33l15-24"/></g></svg>`;
  const BOOTPRINT = `<svg viewBox="0 0 24 44"><path d="M12 1c6 0 9 5 9 12 0 6-2 10-3 13H6C5 23 3 19 3 13 3 6 6 1 12 1z" fill="currentColor"/><rect x="5" y="30" width="14" height="13" rx="5" fill="currentColor"/></svg>`;
  const HOOFPRINT = `<svg viewBox="0 0 12 12"><ellipse cx="3.4" cy="6" rx="2.3" ry="4.2" fill="currentColor"/><ellipse cx="8.6" cy="6" rx="2.3" ry="4.2" fill="currentColor"/></svg>`;
  const HEART = `<svg viewBox="0 0 40 36"><path d="M20 33C7 24 2 17 2 11a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-5 13-18 22z" fill="none" stroke="#b7c3d0" stroke-width="3" stroke-linecap="round"/></svg>`;

  // ------------------------------------------------------------------ styles (kept here so the egg is one file)
  const css = `
.xg-peek { position: fixed; z-index: 14; width: 46px; height: 46px; padding: 0; margin: 0; border: 0; background: transparent; cursor: pointer;
  opacity: 0; transition: opacity .7s; -webkit-tap-highlight-color: transparent; --ox: 0px; --oy: 0px; }
.xg-peek.on { opacity: 1; }
.xg-peek[data-edge="left"] { --ox: 7px; } .xg-peek[data-edge="right"] { --ox: -7px; } .xg-peek[data-edge="bottom"] { --oy: -7px; }
.xg-peek .xg-in { position: relative; display: block; width: 100%; height: 100%; filter: drop-shadow(0 1px 2px rgba(16,24,40,.35)); transition: transform .2s; }
.xg-peek:hover .xg-in { transform: translate(var(--ox), var(--oy)) scale(1.1); }
.xg-peek svg { display: block; width: 100%; height: 100%; pointer-events: none; }
.xg-peek .xg-spark { position: absolute; width: 18px; height: 18px; top: -3px; opacity: 0; pointer-events: none; }
.xg-peek[data-edge="left"] .xg-spark { right: -1px; } .xg-peek[data-edge="right"] .xg-spark { left: -1px; } .xg-peek[data-edge="bottom"] .xg-spark { top: -7px; left: 16px; }
.xg-wiggle { animation: xg-wiggle .8s ease-in-out; }
.xg-glint { animation: xg-shine 1.1s ease-in-out; } .xg-glint .xg-spark { animation: xg-sparkle 1.1s ease-in-out; }
@keyframes xg-wiggle { 0%, 100% { transform: none; } 15% { transform: translate(var(--ox), var(--oy)) rotate(-15deg); } 30% { transform: translate(var(--ox), var(--oy)) rotate(12deg); }
  45% { transform: translate(var(--ox), var(--oy)) rotate(-8deg); } 60% { transform: translate(calc(var(--ox) / 2), calc(var(--oy) / 2)) rotate(5deg); } 78% { transform: rotate(-2deg); } }
@keyframes xg-shine { 0%, 100% { filter: drop-shadow(0 1px 2px rgba(16,24,40,.35)); } 50% { filter: drop-shadow(0 0 8px rgba(255,230,140,.95)) brightness(1.25); } }
@keyframes xg-sparkle { 0% { opacity: 0; transform: scale(.2) rotate(0); } 45% { opacity: 1; transform: scale(1.15) rotate(45deg); } 100% { opacity: 0; transform: scale(.2) rotate(90deg); } }
.xg-layer { position: fixed; inset: 0; z-index: 13; pointer-events: none; overflow: hidden; contain: layout paint; transition: opacity .55s; }
.xg-layer.out { opacity: 0; }
.xg-abs { position: absolute; left: 0; top: 0; }
.xg-abs > svg, .xg-fill > svg { display: block; width: 100%; height: 100%; overflow: visible; }
.xg-fill { width: 100%; height: 100%; }
.xg-dot { border-radius: 50%; background: #fff; box-shadow: 0 0 0 1.5px rgba(110,155,200,.7), 0 0 7px rgba(90,150,210,.6); }
.xg-rays { border-radius: 50%; background: repeating-conic-gradient(rgba(255,222,110,.8) 0 7deg, rgba(255,255,255,0) 7deg 18deg);
  -webkit-mask: radial-gradient(closest-side, #000 22%, transparent); mask: radial-gradient(closest-side, #000 22%, transparent); animation: xg-spin 10s linear infinite; }
.xg-glow { border-radius: 50%; background: radial-gradient(closest-side, rgba(255,253,235,.97), rgba(255,226,130,.6) 45%, rgba(255,226,130,0)); }
.xg-halo { border-radius: 50%; background: radial-gradient(closest-side, rgba(255,246,200,.85), rgba(255,236,160,0)); }
.xg-warm { background: radial-gradient(circle at 50% 50%, rgba(255,190,90,.38), rgba(255,170,60,.14) 40%, rgba(255,170,60,0) 72%); }
.xg-snowband { background: linear-gradient(#fff, #e9f1fa); border-radius: 40px 40px 0 0 / 14px 14px 0 0; box-shadow: 0 -2px 10px rgba(110,155,200,.35); }
.xg-phrasebox { position: absolute; left: 0; right: 0; text-align: center; padding: 0 16px; }
.xg-phrase { display: inline-block; max-width: 560px; font-size: 21px; font-weight: 600; line-height: 1.35; color: var(--text, #0b0b0b); background: var(--surface, #fcfcfb);
  border: 1px solid var(--border, #e2e1dc); border-radius: 14px; padding: 12px 20px; box-shadow: 0 8px 30px rgba(16,24,40,.18); }
.xg-stick { color: var(--text, #0b0b0b); }
.xg-stick .xg-leg1, .xg-stick .xg-leg2 { transform-box: view-box; transform-origin: 30px 62px; }
.xg-walking .xg-leg1 { animation: xg-step .4s ease-in-out infinite alternate; } .xg-walking .xg-leg2 { animation: xg-step .4s ease-in-out infinite alternate-reverse; }
.xg-stick .xg-cheer { opacity: 0; } .xg-cheering .xg-cheer { opacity: 1; } .xg-cheering .xg-carry { opacity: 0; }
.xg-deer .xg-la, .xg-deer .xg-lb { transform-box: fill-box; transform-origin: 50% 0; }
.xg-deer.xg-walking .xg-la { animation: xg-step .36s ease-in-out infinite alternate; } .xg-deer.xg-walking .xg-lb { animation: xg-step .36s ease-in-out infinite alternate-reverse; }
.xg-print { color: var(--muted, #7a7974); } .xg-hoof { color: #7d93aa; }
.xg-lid, .xg-bow, .xg-flame, .xg-tstar, .xg-mm { transform-box: fill-box; transform-origin: 50% 100%; }
.xg-flame { animation: xg-flicker .2s ease-in-out infinite alternate; }
.xg-light { animation: xg-blink 1.1s ease-in-out infinite alternate; }
.xg-bob { animation: xg-bob 1.3s ease-in-out infinite alternate; }
@keyframes xg-spin { to { transform: rotate(360deg); } }
@keyframes xg-step { from { transform: rotate(-22deg); } to { transform: rotate(22deg); } }
@keyframes xg-flicker { from { transform: scale(1, 1) rotate(-2deg); } to { transform: scale(.92, 1.08) rotate(2deg); } }
@keyframes xg-blink { from { opacity: .25; } to { opacity: 1; } }
@keyframes xg-bob { to { transform: translateY(-10px); } }
@media (prefers-reduced-motion: reduce) {
  .xg-wiggle, .xg-glint, .xg-glint .xg-spark, .xg-rays, .xg-flame, .xg-light, .xg-bob { animation: none !important; }
  .xg-peek:hover .xg-in { transform: none; }
}
@media print { .xg-peek, .xg-layer { display: none !important; } }`;
  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ------------------------------------------------------------------ sound: Web Audio only, made on the spot
  let ac = null, master = null;
  let A = null;                 // where sounds go now: { ac, dest, wet, t0 }
  const noiseBufs = new WeakMap();
  function audioCtx() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
        master = ac.createGain(); master.gain.value = 0.2;
        const comp = ac.createDynamicsCompressor();
        master.connect(comp); comp.connect(ac.destination);
      }
      if (ac.state === "suspended") ac.resume();
      return ac;
    } catch (e) { return null; }
  }
  function newBus() {
    const a = audioCtx();
    if (!a) return null;
    const dest = a.createGain(), dl = a.createDelay(1), fb = a.createGain(), wet = a.createGain();
    dl.delayTime.value = 0.23; fb.gain.value = 0.28; wet.gain.value = 0.22;   // a little echo, like a room
    dest.connect(master); dest.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
    return { ac: a, dest, wet, t0: a.currentTime + 0.05 };
  }
  function stopBus(b) {
    if (!b) return;
    const t = b.ac.currentTime;
    [b.dest, b.wet].forEach((n) => { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + 0.3); });
    setTimeout(() => { try { b.dest.disconnect(); b.wet.disconnect(); } catch (e) { /* gone */ } }, 700);
  }
  const at = (sec) => (A ? A.t0 + sec : 0);
  function osc(type, f, t, end, dest) {
    const o = A.ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(end);
    return o;
  }
  function gainNode(dest, v = 1) { const g = A.ac.createGain(); g.gain.value = v; g.connect(dest); return g; }
  function noise(t, dur) {
    const a = A.ac;
    let buf = noiseBufs.get(a);
    if (!buf) {
      buf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseBufs.set(a, buf);
    }
    const s = a.createBufferSource();
    s.buffer = buf; s.loop = true; s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    return s;
  }
  function burst(t, dur, type, freq, q, vol, attack = 0.002) {
    if (!A) return null;
    const f = A.ac.createBiquadFilter(), g = gainNode(A.dest, 0);
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    noise(t, dur).connect(f); f.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return { f, g };
  }
  function sweep(type, f0, f1, t, dur, vol) {
    if (!A) return;
    const g = gainNode(A.dest, 0), o = osc(type, f0, t, t + dur + 0.05, g);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function hz(name) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(name);
    const n = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12 * (Number(m[3]) + 1);
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  // Instruments: music box, bell, choir ("ah"), soft flute.
  function note(inst, f, t, dur, vol = 1) {
    if (!A) return;
    const a = A.ac, g = gainNode(A.dest, 0);
    if (inst === "bell") {
      g.gain.value = 1;
      [[1, 1, 1.8], [2, 0.45, 1.2], [2.76, 0.3, 0.8], [5.4, 0.14, 0.4]].forEach(([m, amp, d]) => {
        const p = gainNode(g, 0), end = t + d + dur * 0.5;
        p.gain.setValueAtTime(0, t); p.gain.linearRampToValueAtTime(amp * 0.42 * vol, t + 0.004); p.gain.exponentialRampToValueAtTime(0.0001, end);
        osc("sine", f * m, t, end + 0.05, p);
      });
    } else if (inst === "choir") {
      const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600; lp.connect(g);
      const f1 = a.createBiquadFilter(); f1.type = "bandpass"; f1.frequency.value = 760; f1.Q.value = 4; f1.connect(lp);
      const f2 = a.createBiquadFilter(); f2.type = "bandpass"; f2.frequency.value = 1150; f2.Q.value = 6; f2.connect(gainNode(lp, 0.55));
      const mix = a.createGain(); mix.connect(f1); mix.connect(f2); mix.connect(gainNode(lp, 0.06));
      const lfo = a.createOscillator(), depth = a.createGain();
      lfo.frequency.value = 5.2; depth.gain.value = f * 0.007; lfo.connect(depth); lfo.start(t); lfo.stop(t + dur + 0.6);
      [[1, 1], [1.005, 1], [0.995, 1], [0.5, 0.6]].forEach(([m, v]) => {
        const o = osc("sawtooth", f * m, t, t + dur + 0.6, gainNode(mix, v));
        depth.connect(o.frequency);
      });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.65 * vol, t + 0.12);
      g.gain.setValueAtTime(0.65 * vol, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    } else if (inst === "flute") {
      osc("sine", f, t, t + dur + 0.4, g);
      osc("triangle", f * 2, t, t + dur + 0.4, gainNode(g, 0.12));
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.34 * vol, t + 0.07);
      g.gain.setValueAtTime(0.34 * vol, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
    } else {          // music box
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
      osc("sine", f, t, t + dur + 1, g);
      osc("sine", f * 2, t, t + dur + 1, gainNode(g, 0.25));
      osc("triangle", f * 3, t, t + 0.3, gainNode(g, 0.1));
    }
  }

  // Public-domain melodies (first lines only). Each note is name:beats.
  const TUNES = {
    hark: { bpm: 138, notes: "C4:1 F4:1 F4:1.5 E4:.5 F4:1 A4:1 A4:1 G4:1 C5:1 C5:1 C5:1.5 Bb4:.5 A4:1 G4:1 A4:2" },   // Hark! The Herald Angels Sing (Mendelssohn)
    wish: { bpm: 190, notes: "D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3" }, // We Wish You a Merry Christmas (English traditional)
    jingle: { bpm: 200, notes: "E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4" },                          // Jingle Bells (Pierpont)
    deck: { bpm: 160, notes: "D5:1.5 C5:.5 B4:1 A4:1 G4:1 A4:1 B4:1 G4:1 A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 G4:1 F#4:1 G4:2" }, // Deck the Halls (Welsh)
    kings: { bpm: 260, notes: "B4:2 A4:1 G4:2 E4:1 F#4:1 G4:1 F#4:1 E4:3 B4:2 A4:1 G4:2 E4:1 F#4:1 G4:1 F#4:1 E4:3" },  // We Three Kings (Hopkins), in eighths
    noel: { bpm: 140, notes: "E4:1 D4:1 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2" },               // The First Noel (traditional)
    joy: { bpm: 92, notes: "C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 E4:1 D4:1 C4:2" },                                          // Joy to the World (Mason)
  };
  function playTune(key, inst, start = 0, oct = 0, vol = 1) {
    const T = TUNES[key], beat = 60 / T.bpm;
    let t = start;
    T.notes.trim().split(/\s+/).forEach((tok) => {
      const [n, b] = tok.split(":"), d = parseFloat(b) * beat;
      if (n !== "r") note(inst, hz(n) * Math.pow(2, oct), at(t), d * 0.92, vol);
      t += d;
    });
    return t - start;    // seconds
  }

  // Sound effects, all synthesized.
  const SFX = {
    crunch(t) { for (let i = 0; i < 8; i++) burst(t + i * rnd(0.01, 0.028), rnd(0.03, 0.08), "bandpass", rnd(1700, 4300), 1.1, rnd(0.6, 1.1)); burst(t, 0.12, "lowpass", 500, 0.7, 0.7); },
    step(t) { burst(t, 0.17, "bandpass", rnd(1100, 1800), 0.8, 0.85, 0.012); for (let i = 0; i < 3; i++) burst(t + 0.02 + i * 0.026, 0.035, "highpass", 3200, 0.7, 0.4); },
    grunt(t) {
      if (!A) return;
      const a = A.ac, g = gainNode(A.dest, 0), lp = a.createBiquadFilter(), bp = a.createBiquadFilter(), p = rnd(105, 128);
      lp.type = "lowpass"; lp.frequency.value = 650; bp.type = "bandpass"; bp.frequency.value = 520; bp.Q.value = 1.4;
      const o = osc("sawtooth", p, t, t + 0.34, lp); o.frequency.exponentialRampToValueAtTime(p * 0.7, t + 0.3);
      lp.connect(bp); bp.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.6, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      burst(t, 0.26, "bandpass", 700, 1, 0.12, 0.03);
    },
    drag(t, dur) {
      if (!A) return;
      const n = burst(t, dur, "lowpass", 420, 0.8, 0.0001);
      n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(0, t);
      for (let s = 0; s < dur; s += 0.45) { n.g.gain.linearRampToValueAtTime(0.9, t + s + 0.2); n.g.gain.linearRampToValueAtTime(0.3, t + s + 0.45); }
      n.g.gain.linearRampToValueAtTime(0, t + dur);
    },
    thump(t) { sweep("sine", 110, 38, t, 0.3, 1); burst(t, 0.22, "lowpass", 260, 0.8, 0.8); },
    pomf(t) { sweep("sine", 90, 45, t, 0.22, 0.7); burst(t, 0.3, "lowpass", 700, 0.6, 0.6, 0.01); },
    twinkle(t) { ["C6", "E6", "G6", "C7", "E7"].forEach((n, i) => note("box", hz(n), t + i * 0.07, 0.12, 0.55)); },
    shimmer(t) {
      ["C5", "E5", "G5", "C6", "E6", "G6", "C7"].forEach((n, i) => note("box", hz(n), t + i * 0.06, 0.3, 0.5));
      const n = burst(t, 1.4, "highpass", 6500, 0.7, 0.0001);
      if (n) { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(0, t); n.g.gain.linearRampToValueAtTime(0.18, t + 0.5); n.g.gain.linearRampToValueAtTime(0, t + 1.4); }
    },
    rustle(t) { for (let i = 0; i < 6; i++) burst(t + i * 0.07, 0.06, "bandpass", rnd(2500, 5000), 0.9, 0.7); },
    pop(t) { sweep("sine", 380, 900, t, 0.07, 0.7); burst(t, 0.03, "highpass", 2000, 0.7, 0.4); },
    plop(t) { sweep("sine", 720, 170, t, 0.12, 0.8); },
    clap(t) { burst(t, 0.09, "bandpass", 1300, 0.9, 1.1); burst(t + 0.012, 0.07, "bandpass", 1900, 0.9, 0.6); },
    jingle(t) { for (let i = 0; i < 5; i++) { const tt = t + i * 0.018; note("bell", rnd(2400, 3600), tt, 0.05, 0.22); } burst(t, 0.14, "highpass", 7000, 0.7, 0.3); },
    strike(t) { burst(t, 0.28, "bandpass", 2600, 0.6, 0.6, 0.015); burst(t + 0.15, 0.5, "lowpass", 900, 0.6, 0.35, 0.05); },
    ting(t, n = "E6") { note("bell", hz(n), t, 0.3, 0.6); },
  };

  // ------------------------------------------------------------------ helpers for the surprises
  function el(parent, cls, html, box) {
    const e = document.createElement("div");
    e.className = "xg-abs" + (cls ? " " + cls : "");
    if (html) e.innerHTML = html;
    if (box) {
      const [l, t, w, h] = box;
      Object.assign(e.style, { left: l + "px", top: t + "px", width: w + "px", height: (h === undefined ? w : h) + "px" });
    }
    parent.appendChild(e);
    return e;
  }
  const ani = (e, frames, o) => e.animate(frames, Object.assign({ fill: "both", easing: "ease-in-out" }, typeof o === "number" ? { duration: o } : o));
  const centered = (c, size, dy = 0) => [c.cx - size / 2, c.cy - size / 2 + dy, size];
  const fromClick = (c, size, dy = 0) => `translate(${c.x - c.cx}px, ${c.y - c.cy - dy}px) scale(${(46 / size).toFixed(3)})`;
  function sparkles(c, x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const s = rnd(10, 22) * (o.scale || 1), ang = rnd(0, Math.PI * 2), d = rnd(o.r0 || 60, o.r1 || 180);
      const e = el(c.layer, "", SPARK, [x - s / 2, y - s / 2, s]);
      ani(e, [{ transform: "translate(0,0) scale(.2)", opacity: 1 },
        { transform: `translate(${(Math.cos(ang) * d).toFixed(1)}px, ${(Math.sin(ang) * d + (o.fall || 0)).toFixed(1)}px) rotate(${rnd(90, 270).toFixed(0)}deg) scale(1)`, opacity: 0 }],
      { duration: rnd(700, 1300), delay: (o.delay || 0) + rnd(0, o.spread || 0), easing: "cubic-bezier(.2,.7,.4,1)" });
    }
  }
  function puff(c, x, y, n, delay = 0) {
    for (let i = 0; i < n; i++) {
      const s = rnd(5, 11), ang = rnd(Math.PI, Math.PI * 2), d = rnd(25, 70);
      const e = el(c.layer, "xg-dot", "", [x - s / 2, y - s / 2, s]);
      ani(e, [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${(Math.cos(ang) * d).toFixed(1)}px, ${(Math.sin(ang) * d * 0.6 + 20).toFixed(1)}px)`, opacity: 0 }],
        { duration: rnd(600, 1000), delay, easing: "ease-out" });
    }
  }
  function phrase(c, text, top, delay) {
    const box = el(c.layer, "xg-phrasebox");
    box.style.top = Math.min(top, c.H - 90) + "px";
    box.style.left = box.style.right = "0";
    const p = document.createElement("div");
    p.className = "xg-phrase"; p.textContent = text;
    box.appendChild(p);
    ani(p, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 600, delay, easing: "ease-out" });
  }
  function glowRays(c, x, y, size, delay) {
    const glow = el(c.layer, "xg-glow", "", [x - size * 0.4, y - size * 0.4, size * 0.8]);
    const rays = el(c.layer, "xg-rays", "", [x - size / 2, y - size / 2, size]);
    [glow, rays].forEach((e) => ani(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay }));
    return [glow, rays];
  }

  // ------------------------------------------------------------------ the surprises (each returns its length in ms)
  const EFFECTS = {
    snowflake(c) {
      const first = store.get("xmasEggHeard", "") !== "1";
      store.set("xmasEggHeard", "1");
      const len = playTune(first ? "hark" : SNOW_TUNE, "box", 0, first || SNOW_TUNE === "wish" ? 1 : 0) * 1000;
      const n = Math.round(clamp(c.W / 20, 30, 90));
      for (let i = 0; i < n; i++) {
        const s = i % 3 ? rnd(6, 13) : rnd(14, 26), fall = rnd(3200, 5600), sway = rnd(20, 60) * (Math.random() < 0.5 ? -1 : 1);
        const f = el(c.layer, i % 3 ? "xg-dot" : "", i % 3 ? "" : ICONS.snowflake(), [rnd(-10, c.W), -30, s]);
        ani(f, [{ transform: "translate(0,0) rotate(0)" }, { transform: `translate(${sway}px, ${c.H * 0.35}px) rotate(120deg)`, offset: 0.33 },
          { transform: `translate(${-sway}px, ${c.H * 0.7}px) rotate(240deg)`, offset: 0.66 }, { transform: `translate(${sway / 2}px, ${c.H + 60}px) rotate(360deg)` }],
        { duration: fall, delay: rnd(0, Math.max(600, len - 2800)), easing: "linear" });
      }
      return Math.max(len, 4200) + 1200;
    },

    gift(c) {
      const size = 170 * c.S;
      const g = el(c.layer, "", "", centered(c, size));
      const inner = el(g, "xg-fill", ICONS.gift());
      inner.style.position = "relative";
      ani(g, [{ transform: fromClick(c, size), opacity: 0.6 }, { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: 700, easing: "cubic-bezier(.2,.9,.3,1.25)" });
      ani(inner, [{ transform: "rotate(0)" }, { transform: "rotate(-7deg)" }, { transform: "rotate(7deg)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(4deg)" }, { transform: "rotate(0)" }],
        { duration: 550, delay: 750, fill: "none" });
      SFX.rustle(at(0.75));
      const lid = inner.querySelector(".xg-lid");
      ani(lid, [{ transform: "translate(0,0) rotate(0)" }, { transform: "translate(-12px,-30px) rotate(-32deg)" }], { duration: 520, delay: 1350, easing: "cubic-bezier(.2,.8,.3,1)" });
      SFX.pop(at(1.35)); SFX.shimmer(at(1.4));
      const top = c.cy - size * 0.08;
      const [glow, rays] = glowRays(c, c.cx, top, Math.min(560 * c.S, c.W * 0.9), 1350);
      c.layer.insertBefore(rays, g); c.layer.insertBefore(glow, g);
      sparkles(c, c.cx, top, 18, { delay: 1450, spread: 1500, r0: 80, r1: 230 });
      SFX.twinkle(at(2.1));
      phrase(c, pick(PHRASES), c.cy + size * 0.6, 1800);
      return 6600;
    },

    angel(c) {
      const len = playTune("hark", "choir", 0, 0, 0.9) * 1000;
      const size = 110 * c.S;
      [[0.24, 0.32], [0.5, 0.24], [0.76, 0.32]].forEach(([fx, fy], i) => {
        const x = c.W * fx, y = c.H * fy;
        const wrap = el(c.layer, "", "", [x - size / 2, y - size / 2, size]);
        el(wrap, "xg-halo", "", [-size * 0.35, -size * 0.35, size * 1.7]);
        const bob = el(wrap, "xg-bob", ICONS.angel(), [0, 0, size]);
        bob.style.animationDelay = (-i * 0.4) + "s";
        ani(wrap, [{ transform: `translateY(${-c.H * 0.6}px)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 1400, delay: i * 250, easing: "cubic-bezier(.2,.8,.3,1)" });
        ani(wrap, [{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${-c.H * 0.6}px)`, opacity: 0 }], { duration: 1100, delay: len - 300 + i * 150, easing: "ease-in", fill: "forwards" });
        sparkles(c, x, y, 6, { delay: 1200, spread: len - 1800, r0: 40, r1: 120, scale: 0.8 });
      });
      return len + 1500;
    },

    tree(c) {
      const S = c.S, dir = c.edge === "right" ? -1 : 1, gy = c.H * 0.8;
      const walker = el(c.layer, "", "", [0, gy - 150 * S, 220 * S, 150 * S]);
      const inner = el(walker, "", "", [0, 0, 220, 150]);
      inner.style.transformOrigin = "0 0";
      inner.style.transform = dir > 0 ? `scale(${S})` : `translateX(${220 * S}px) scale(${-S}, ${S})`;
      const tree = el(inner, "", ICONS.tree(), [85, -37.5, 110]);
      tree.style.transformOrigin = "50% 95%";
      const fig = el(inner, "xg-walking", STICK, [120, 40, 60, 110]);
      const x0 = dir > 0 ? -240 * S : c.W + 20 * S, x1 = dir > 0 ? c.cx - 140 * S : c.cx - 80 * S;
      ani(walker, [{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x1}px)` }], { duration: 2800, easing: "linear" });
      ani(fig, [{ transform: "rotate(9deg) translateY(0)" }, { transform: "rotate(9deg) translateY(-3px)" }], { duration: 400, iterations: 7, direction: "alternate" });
      SFX.drag(at(0.1), 2.7);
      [0.4, 1.3, 2.2].forEach((s) => SFX.grunt(at(s)));
      c.later(2800, () => {
        fig.classList.remove("xg-walking");
        ani(fig, [{ transform: "rotate(9deg)" }, { transform: "rotate(0)" }], 300);
      });
      ani(tree, [{ transform: "translate(0,0) rotate(-134deg)" }, { transform: "translate(-30px,40px) rotate(-60deg)", offset: 0.6 }, { transform: "translate(-60px,83px) rotate(0)" }],
        { duration: 450, delay: 2850, easing: "ease-in" });
      SFX.thump(at(3.3));
      puff(c, (dir > 0 ? x1 + 80 * S : x1 + 140 * S), gy, 10, 3300);
      c.later(3500, () => {
        fig.classList.add("xg-cheering");
        ani(fig, [{ transform: "translateY(0)" }, { transform: "translateY(-14px)" }, { transform: "translateY(0)" }], { duration: 380, iterations: 2, easing: "ease-out", fill: "none" });
      });
      SFX.twinkle(at(3.55));
      const starX = dir > 0 ? x1 + 80 * S : x1 + 140 * S;
      sparkles(c, starX, gy - 110 * S, 12, { delay: 3500, spread: 500, r0: 30, r1: 110 });
      return 5800;
    },

    reindeer(c) {
      const S = c.S, size = 120 * S;
      const dir = c.edge === "right" ? -1 : c.edge === "left" ? 1 : (c.x < c.cx ? 1 : -1);
      const gy = c.edge === "bottom" ? c.H - 34 : clamp(c.y + size * 0.4, 150, c.H - 30);
      const x = clamp(c.x, size / 2, c.W - size / 2);
      const band = el(c.layer, "xg-snowband", "", [-20, gy - 12, c.W + 40, 34]);
      ani(band, [{ opacity: 0 }, { opacity: 1 }], 400);
      const dist = dir > 0 ? c.W - x + size : x + size, speed = Math.max(300 * S, dist / 4.6), walk = dist / speed * 1000;
      const deer = el(c.layer, "", "", [x - size / 2, gy - size * 0.92, size]);
      const body = el(deer, "xg-deer xg-walking", ICONS.reindeer(), [0, 0, size]);
      if (dir < 0) body.style.transform = "scaleX(-1)";
      ani(deer, [{ transform: "translateX(0) scale(.2)", opacity: 0 }, { transform: "translateX(0) scale(1)", opacity: 1 }], { duration: 400, easing: "cubic-bezier(.2,.9,.3,1.3)", fill: "none" });
      ani(deer, [{ transform: "translateX(0)" }, { transform: `translateX(${dir * dist}px)` }], { duration: walk, delay: 450, easing: "linear", fill: "forwards" });
      SFX.jingle(at(0.3));
      const stepMs = 300, n = Math.floor(walk / stepMs);
      for (let i = 0; i < n; i++) {
        const t = i * stepMs, px = x + dir * (speed * t / 1000 - size * 0.25), s = 12 * S;
        const p = el(c.layer, "xg-hoof", HOOFPRINT, [px - s / 2, gy - 2 + (i % 2 ? 6 : -2), s]);
        p.style.transform = "rotate(90deg)";
        ani(p, [{ opacity: 0 }, { opacity: 0.6, offset: 0.08 }, { opacity: 0.6, offset: 0.75 }, { opacity: 0 }], { duration: 3200, delay: 450 + t + 200 });
        SFX.step(at((450 + t) / 1000));
        if (i % 4 === 3) SFX.jingle(at((450 + t) / 1000));
      }
      return 450 + walk + 1200;
    },

    cookie(c) {
      const size = 160 * c.S, id = "xgm" + Date.now();
      const box = centered(c, size);
      const ck = el(c.layer, "", `<svg viewBox="0 0 64 64"><defs><mask id="${id}"><rect x="-20" y="-20" width="104" height="104" fill="#fff"/><g class="xg-bites"></g></mask></defs><g mask="url(#${id})">${COOKIE_INNER}</g></svg>`, box);
      ani(ck, [{ transform: fromClick(c, size) }, { transform: "scale(1.12)", offset: 0.7 }, { transform: "scale(1)" }], { duration: 650, easing: "ease-out" });
      SFX.pop(at(0.1));
      const bites = ck.querySelector(".xg-bites");
      const spots = [[62, 24], [54, 54], [22, 58], [6, 28], [32, 32]];
      spots.forEach(([bx, by], i) => {
        const t = 950 + i * 620;
        c.later(t, () => {
          const r = i === spots.length - 1 ? 46 : 13, vx = bx - 32, vy = by - 32, l = Math.hypot(vx, vy) || 1, ux = -vy / l * 9, uy = vx / l * 9;
          [[bx, by, r], [bx + ux, by + uy, 8], [bx - ux, by - uy, 8]].forEach(([cx, cy, rr]) => {
            const ci = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            ci.setAttribute("cx", cx.toFixed(1)); ci.setAttribute("cy", cy.toFixed(1)); ci.setAttribute("r", rr); ci.setAttribute("fill", "#000");
            bites.appendChild(ci);
          });
          const px = box[0] + bx / 64 * size, py = box[1] + by / 64 * size;
          for (let k = 0; k < 7; k++) {
            const s = rnd(3, 7), crumb = el(c.layer, "", "", [px - s / 2, py - s / 2, s]);
            crumb.style.background = pick(["#d9a35b", "#b9823e", "#5a3825"]); crumb.style.borderRadius = "2px";
            ani(crumb, [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${rnd(-50, 50).toFixed(0)}px, ${rnd(120, 260).toFixed(0)}px) rotate(${rnd(-200, 200).toFixed(0)}deg)`, opacity: 0 }],
              { duration: rnd(700, 1100), easing: "cubic-bezier(.4,0,.9,.6)" });
          }
          ani(ck, [{ transform: "scale(1)" }, { transform: "scale(.96) rotate(-3deg)" }, { transform: "scale(1)" }], { duration: 160, fill: "none" });
        });
        SFX.crunch(at(t / 1000));
      });
      SFX.twinkle(at((950 + spots.length * 620) / 1000));
      return 950 + spots.length * 620 + 1100;
    },

    boots(c) {
      const S = c.S;
      let dx = c.edge === "right" ? -1 : c.edge === "left" ? 1 : rnd(-0.4, 0.4), dy = c.edge === "bottom" ? -1 : rnd(-0.15, 0.15);
      const l0 = Math.hypot(dx, dy); dx /= l0; dy /= l0;
      let x = c.x + dx * 30, y = c.y + dy * 30;
      const gap = 62 * S, side = 13 * S, w = 20 * S, h = 37 * S, every = 290;
      let i = 0;
      for (; i < 26; i++) {
        if (x < -40 || x > c.W + 40 || y < -40 || y > c.H + 40) break;
        const turn = Math.sin(i / 3) * 0.06;                // a gentle wander
        const ndx = dx * Math.cos(turn) - dy * Math.sin(turn), ndy = dx * Math.sin(turn) + dy * Math.cos(turn); dx = ndx; dy = ndy;
        const sgn = i % 2 ? 1 : -1, px = x - dy * side * sgn, py = y + dx * side * sgn;
        const ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
        const p = el(c.layer, "xg-print", BOOTPRINT, [px - w / 2, py - h / 2, w, h]);
        p.style.transform = `rotate(${ang.toFixed(1)}deg) scaleX(${sgn})`;
        ani(p, [{ opacity: 0 }, { opacity: 0.55, offset: 0.06 }, { opacity: 0.55, offset: 0.7 }, { opacity: 0 }], { duration: 3000, delay: i * every });
        SFX.step(at(i * every / 1000));
        x += dx * gap; y += dy * gap;
      }
      return i * every + 3000;
    },

    star(c) {
      const len = playTune(STAR_TUNE, "box", 0.3, 1) * 1000 + 300;
      const size = 160 * c.S;
      glowRays(c, c.cx, c.cy, Math.min(600 * c.S, c.W * 0.95), 500);
      const st = el(c.layer, "", "", centered(c, size));
      const spin = el(st, "xg-fill", ICONS.star());
      spin.style.position = "relative";
      ani(st, [{ transform: fromClick(c, size) }, { transform: "scale(1)" }], { duration: 900, easing: "cubic-bezier(.2,.8,.3,1.1)" });
      ani(spin, [{ transform: "rotate(0) scale(1)" }, { transform: "rotate(540deg) scale(1.3)", offset: 0.45 }, { transform: "rotate(720deg) scale(1)" }], { duration: 2600, delay: 300, easing: "ease-in-out" });
      ani(spin, [{ filter: "drop-shadow(0 0 4px #ffe08a)" }, { filter: "drop-shadow(0 0 22px #ffe08a)" }], { duration: 700, delay: 2900, iterations: Math.max(1, Math.round((len - 3400) / 700)), direction: "alternate", fill: "none" });
      sparkles(c, c.cx, c.cy, 26, { delay: 600, spread: len - 1200, r0: 90, r1: 280 });
      ani(st, [{ transform: "scale(1) rotate(0)", opacity: 1 }, { transform: "scale(.1) rotate(180deg)", opacity: 0 }], { duration: 500, delay: len, fill: "forwards", easing: "ease-in" });
      SFX.twinkle(at(len / 1000));
      return len + 1100;
    },

    bell(c) {
      const len = playTune("joy", "bell", 0.4) * 1000 + 400;
      const size = 150 * c.S;
      const b = el(c.layer, "", "", centered(c, size));
      const sw = el(b, "xg-fill", ICONS.bell());
      sw.style.position = "relative"; sw.style.transformOrigin = "50% 12%";
      ani(b, [{ transform: fromClick(c, size) }, { transform: "scale(1)" }], { duration: 500, easing: "ease-out" });
      const beat = 60 / TUNES.joy.bpm * 1000;
      ani(sw, [{ transform: "rotate(-18deg)" }, { transform: "rotate(18deg)" }], { duration: beat, delay: 400, iterations: Math.round((len - 400) / beat), direction: "alternate", easing: "ease-in-out", fill: "none" });
      for (let i = 0; i < 6; i++) {
        [-1, 1].forEach((s) => {
          const r = 40 * c.S, ring = el(c.layer, "", "", [c.cx + s * size * 0.55 - r, c.cy + size * 0.1 - r, r * 2]);
          ring.style.borderRadius = "50%"; ring.style.border = "3px solid transparent";
          ring.style[s < 0 ? "borderLeftColor" : "borderRightColor"] = "#e0a800";
          ani(ring, [{ transform: "scale(.4)", opacity: 0.9 }, { transform: "scale(1.6)", opacity: 0 }], { duration: 900, delay: 500 + i * beat });
        });
      }
      ani(b, [{ opacity: 1 }, { opacity: 0, transform: "scale(.6)" }], { duration: 500, delay: len + 200, fill: "forwards" });
      return len + 900;
    },

    ornament(c) {
      const size = 140 * c.S, [l, t] = centered(c, size);
      const string = el(c.layer, "", "", [c.cx - 1, -10, 2, t + 12]);
      string.style.background = "#9aa5b1";
      const o = el(c.layer, "", "", [l, t, size]);
      const turn = el(o, "xg-fill", ICONS.ornament());
      [string, o].forEach((e) => ani(e, [{ transform: `translateY(${-(t + size)}px)` }, { transform: "translateY(0)", offset: 0.7 }, { transform: "translateY(-14px)", offset: 0.85 }, { transform: "translateY(0)" }],
        { duration: 1000, easing: "ease-out" }));
      SFX.ting(at(0.7), "E6");
      ani(turn, [{ transform: "perspective(400px) rotateY(0)" }, { transform: "perspective(400px) rotateY(360deg)" }], { duration: 900, delay: 1100, iterations: 2, easing: "ease-in-out", fill: "none" });
      SFX.shimmer(at(1.9)); SFX.ting(at(2.0), "G6"); SFX.ting(at(2.15), "C7");
      sparkles(c, c.cx, c.cy + size * 0.06, 30, { delay: 1900, spread: 300, r0: 120, r1: 300 });
      [string, o].forEach((e) => ani(e, [{ transform: "translateY(0)" }, { transform: `translateY(${-(t + size + 20)}px)` }], { duration: 700, delay: 3500, easing: "ease-in", fill: "forwards" }));
      return 4500;
    },

    candycane(c) {
      const n = Math.round(clamp(c.W / 80, 12, 24));
      for (let i = 0; i < n; i++) {
        const s = rnd(34, 60) * c.S, e = el(c.layer, "", ICONS.candycane(), [rnd(0, c.W - s), -s - 10, s]);
        const spin = rnd(-540, 540);
        ani(e, [{ transform: `translateY(0) rotate(${rnd(-40, 40).toFixed(0)}deg)` }, { transform: `translateY(${c.H + s * 2}px) rotate(${spin.toFixed(0)}deg)` }],
          { duration: rnd(1800, 3000), delay: rnd(0, 1800), easing: "cubic-bezier(.45,0,.9,.6)" });
      }
      for (let s = 0; s < 2.8; s += 0.25) SFX.jingle(at(s));
      SFX.twinkle(at(3.0));
      return 5200;
    },

    cocoa(c) {
      const size = 160 * c.S, box = centered(c, size);
      const m = el(c.layer, "", ICONS.cocoa(), box);
      const mm = [...m.querySelectorAll(".xg-mm")];
      mm.forEach((e) => (e.style.opacity = "0"));
      ani(m, [{ transform: fromClick(c, size) }, { transform: "scale(1)" }], { duration: 700, easing: "cubic-bezier(.2,.8,.3,1.1)" });
      const steam = m.querySelector(".xg-steam");
      ani(steam, [{ opacity: 0.2, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(-3px)" }], { duration: 900, iterations: 6, direction: "alternate", fill: "none" });
      mm.forEach((e, i) => {
        ani(e, [{ transform: "translateY(-40px)", opacity: 1 }, { transform: "translateY(0)", opacity: 1 }], { duration: 300, delay: 900 + i * 320, easing: "ease-in" });
        SFX.plop(at((1200 + i * 320) / 1000));
      });
      const hs = 70 * c.S, heart = el(c.layer, "", HEART, [c.cx - hs / 2, box[1] - hs * 0.6, hs, hs * 0.9]);
      ani(heart, [{ transform: "translateY(0) scale(.4)", opacity: 0 }, { transform: "translateY(-30px) scale(1)", opacity: 0.9, offset: 0.4 }, { transform: "translateY(-90px) scale(1.2)", opacity: 0 }],
        { duration: 2200, delay: 1900 });
      ["C5", "E5", "G5"].forEach((n2, i) => note("flute", hz(n2), at(1.9 + i * 0.25), 1.4 - i * 0.25, 0.55));
      phrase(c, COCOA_PHRASE, c.cy + size * 0.6, 2200);
      return 6000;
    },

    snowman(c) {
      const S = c.S, w = 130 * S, h = w * 1.5;
      const sm = el(c.layer, "", `<svg viewBox="0 0 120 180"><g class="xg-b1"><circle cx="60" cy="140" r="36" fill="#fff" stroke="#a9bdd2" stroke-width="2.5"/><circle cx="60" cy="128" r="2.6" fill="#263238"/><circle cx="60" cy="145" r="2.6" fill="#263238"/></g>
        <g class="xg-arm1"><path d="M38 88L8 70M18 76l-6-10M14 73l-10 2" stroke="#6d4c33" stroke-width="3" stroke-linecap="round" fill="none"/></g>
        <g class="xg-arm2"><path d="M82 88l30-18M102 76l6-10M106 73l10 2" stroke="#6d4c33" stroke-width="3" stroke-linecap="round" fill="none"/></g>
        <g class="xg-b2"><circle cx="60" cy="90" r="26" fill="#fff" stroke="#a9bdd2" stroke-width="2.5"/><circle cx="60" cy="84" r="2.4" fill="#263238"/><circle cx="60" cy="97" r="2.4" fill="#263238"/></g>
        <g class="xg-b3"><circle cx="60" cy="50" r="18" fill="#fff" stroke="#a9bdd2" stroke-width="2.5"/></g>
        <g class="xg-face"><circle cx="53" cy="46" r="2.4" fill="#263238"/><circle cx="67" cy="46" r="2.4" fill="#263238"/><path d="M60 51l14 3-14 2z" fill="#f57c00"/>
          <path d="M53 58q7 4 14 0" stroke="#263238" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M43 66h34" stroke="#c62828" stroke-width="6" stroke-linecap="round"/><path d="M70 66l5 14" stroke="#c62828" stroke-width="6" stroke-linecap="round"/></g>
        <g class="xg-hat"><rect x="40" y="30" width="40" height="5" rx="1" fill="#263238"/><rect x="47" y="6" width="26" height="26" rx="1" fill="#263238"/><rect x="47" y="25" width="26" height="4" fill="#c62828"/></g></svg>`,
      [c.cx - w / 2, c.cy - h / 2, w, h]);
      const drop = (sel, delay, sound) => {
        const g = sm.querySelector(sel);
        ani(g, [{ transform: "translateY(-700px)" }, { transform: "translateY(0)", offset: 0.75 }, { transform: "translateY(-8px)", offset: 0.87 }, { transform: "translateY(0)" }], { duration: 520, delay, easing: "ease-in" });
        sound(at((delay + 390) / 1000));
      };
      drop(".xg-b1", 0, SFX.pomf); drop(".xg-b2", 450, SFX.pomf); drop(".xg-b3", 900, SFX.pomf);
      [[".xg-b1", 140], [".xg-b2", 90], [".xg-b3", 50]].forEach(([, cy], i) => puff(c, c.cx, c.cy - h / 2 + (cy + 30) / 180 * h, 6, 390 + i * 450));
      const face = sm.querySelector(".xg-face"), arms = [sm.querySelector(".xg-arm1"), sm.querySelector(".xg-arm2")];
      [face, ...arms].forEach((g) => ani(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: 1450 }));
      drop(".xg-hat", 1650, SFX.pop);
      const wave = arms[1];
      wave.style.transformBox = "view-box"; wave.style.transformOrigin = "82px 88px";
      ani(wave, [{ transform: "rotate(0)" }, { transform: "rotate(-28deg)" }], { duration: 300, delay: 2300, iterations: 6, direction: "alternate", fill: "none" });
      SFX.twinkle(at(2.3));
      sparkles(c, c.cx, c.cy - h * 0.3, 10, { delay: 2300, spread: 600, r0: 50, r1: 140 });
      return 4700;
    },

    wreath(c) {
      const len = playTune("deck", "box", 0.5) * 1000 + 500;
      const size = 200 * c.S;
      const wr = el(c.layer, "", ICONS.wreath(true), centered(c, size));
      ani(wr, [{ transform: fromClick(c, size) + " rotate(-120deg)" }, { transform: "scale(1) rotate(0)" }], { duration: 800, easing: "cubic-bezier(.2,.8,.3,1.1)" });
      const bow = wr.querySelector(".xg-bow");
      ani(bow, [{ transform: "translateY(-60px) scale(.3)", opacity: 0 }, { transform: "translateY(0) scale(1)", opacity: 1 }], { duration: 450, delay: 850, easing: "cubic-bezier(.2,.9,.3,1.4)" });
      SFX.pop(at(1.0));
      sparkles(c, c.cx, c.cy, 16, { delay: 1000, spread: len - 1500, r0: 100, r1: 200, scale: 0.8 });
      ani(wr, [{ opacity: 1 }, { opacity: 0, transform: "scale(.7)" }], { duration: 500, delay: len, fill: "forwards" });
      return len + 1000;
    },

    candle(c) {
      const size = 160 * c.S;
      const warm = el(c.layer, "xg-warm", "", [0, 0, c.W, c.H]);
      const cd = el(c.layer, "", ICONS.candle(true), centered(c, size));
      ani(cd, [{ transform: fromClick(c, size), opacity: 0.5 }, { transform: "scale(1)", opacity: 1 }], { duration: 650, easing: "ease-out" });
      SFX.strike(at(0.75));
      const flame = cd.querySelector(".xg-flame");
      ani(flame, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 850 });
      ani(warm, [{ opacity: 0 }, { opacity: 1 }], { duration: 1200, delay: 900 });
      const len = playTune("noel", "flute", 1.2, 1, 0.9) * 1000 + 1200;
      phrase(c, CANDLE_PHRASE, c.cy + size * 0.6, 1700);
      return len + 1300;
    },

    mittens(c) {
      const size = 110 * c.S, dur = 2600;
      const ks = [[0, "off"], [0.25, "open"], [0.32, "touch"], [0.41, "open"], [0.5, "touch"], [0.59, "open"], [0.68, "touch"], [0.8, "open"], [1, "open"]];
      const pos = { off: c.cx + size, open: size * 0.8, touch: size * 0.4 };
      [-1, 1].forEach((s) => {
        const m = el(c.layer, "", "", centered(c, size));
        const face = el(m, "xg-fill", ICONS.mittens());
        face.style.transform = `${s > 0 ? "scaleX(-1) " : ""}rotate(15deg)`;
        ani(m, ks.map(([offset, k]) => ({ offset, transform: `translateX(${s * pos[k]}px)` })), { duration: dur, easing: "ease-in-out" });
        ani(m, [{ transform: `translateX(${s * pos.open}px) translateY(0)`, opacity: 1 }, { transform: `translateX(${s * pos.open * 1.6}px) translateY(${-c.H * 0.6}px)`, opacity: 0 }],
          { duration: 800, delay: dur + 200, easing: "ease-in", fill: "forwards" });
      });
      [0.32, 0.5, 0.68].forEach((f) => {
        SFX.clap(at(f * dur / 1000));
        puff(c, c.cx, c.cy - size * 0.1, 10, f * dur);
        sparkles(c, c.cx, c.cy - size * 0.1, 4, { delay: f * dur, r0: 50, r1: 120, scale: 0.7 });
      });
      SFX.twinkle(at((dur + 200) / 1000));
      return dur + 1500;
    },
  };

  // Reduced motion: the icon fades in, still, with its sound or tune; no flying, spinning or falling.
  const SOFT_TUNES = { angel: ["hark", "choir", 0], star: [STAR_TUNE, "box", 1], bell: ["joy", "bell", 0], wreath: ["deck", "box", 0], candle: ["noel", "flute", 1] };
  function soft(name, c) {
    const size = 150 * c.S;
    let len = 2600;
    if (name === "snowflake") {
      const first = store.get("xmasEggHeard", "") !== "1";
      store.set("xmasEggHeard", "1");
      len = Math.max(len, playTune(first ? "hark" : SNOW_TUNE, "box", 0, first || SNOW_TUNE === "wish" ? 1 : 0) * 1000);
    } else if (SOFT_TUNES[name]) {
      const [k, inst, oct] = SOFT_TUNES[name];
      len = Math.max(len, playTune(k, inst, 0, oct) * 1000);
    } else SFX.twinkle(at(0.2));
    if (name === "gift" || name === "star") {
      const g = el(c.layer, "xg-glow", "", [c.cx - size, c.cy - size, size * 2]);
      ani(g, [{ opacity: 0 }, { opacity: 0.8 }], 900);
    }
    const e = el(c.layer, "", ICONS[name](), centered(c, size));
    ani(e, [{ opacity: 0 }, { opacity: 1 }], 700);
    const words = { gift: pick(PHRASES), cocoa: COCOA_PHRASE, candle: CANDLE_PHRASE }[name];
    if (words) { phrase(c, words, c.cy + size * 0.6, 500); len = Math.max(len, 4500); }
    return len + 800;
  }

  // ------------------------------------------------------------------ the peeking icon
  const ORDER = ["snowflake", "gift", "tree", "cookie", "star", "reindeer", "angel", "bell", "boots", "cocoa", "snowman", "ornament", "wreath", "candle", "mittens", "candycane"];
  let idx = parseInt(store.get("xmasEggNext", "0"), 10);
  if (!(idx >= 0 && idx < ORDER.length)) idx = 0;
  let peek = null, place = null, lastEdge = "", busy = false, wiggleTimer = 0, cur = null;

  // Where the icon may sit in this app (measured each time, so phone and desktop layouts both work):
  //  - sides: below the sticky top bar; above the bottom tabs (phones) and the "?" help button, which is fixed
  //    72px over the tabs on phones and 24px from the bottom on wide screens (styles.css .help-fab), and the save bar.
  //  - bottom: wide screens only (phones have the tabs there), in the margins beside the 760px page column, so
  //    it never covers the toast or the save bar, and left of the help button.
  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const box = (sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return r.width && r.height ? r : null;
    };
    const bar = box(".topbar"), tabs = box(".tabs-bottom"), main = box(".content");
    const top = Math.round((bar ? bar.bottom : 64) + 14);
    const low = Math.round(tabs ? tabs.top - 78 : H - 80) - 46;          // highest "top" value that still clears them
    const spans = [];
    if (!tabs && W >= 720) {
      const colL = main ? main.left : (W - 760) / 2, colR = main ? main.right : (W + 760) / 2;
      [[12, colL - 58], [colR + 12, W - 24 - 44 - 12 - 46]].forEach(([a, b]) => { if (b >= a) spans.push([a, b]); });
    }
    return { W, H, top, low, spans };
  }
  function choosePlace() {
    const L = layout();
    const edges = ["left", "right"].concat(L.spans.length ? ["bottom"] : []);
    const edge = pick(edges.filter((e) => e !== lastEdge));
    lastEdge = edge;
    return { edge, f: Math.random(), tilt: rnd(10, 24) };
  }
  function position() {
    if (!peek) return;
    const L = layout(), st = peek.style;
    if (place.edge === "bottom" && !L.spans.length) place.edge = lastEdge = place.f < 0.5 ? "left" : "right";  // e.g. turned to a phone
    st.left = st.right = st.top = st.bottom = "";
    peek.dataset.edge = place.edge;
    if (place.edge === "bottom") {
      const total = L.spans.reduce((s, [a, b]) => s + (b - a), 0);
      let d = place.f * total, x = L.spans[L.spans.length - 1][1];
      for (const [a, b] of L.spans) { if (d <= b - a) { x = a + d; break; } d -= b - a; }
      st.left = Math.round(x) + "px";
      st.bottom = "-23px";
      st.transform = `rotate(${(place.f < 0.5 ? 1 : -1) * place.tilt * 0.6}deg)`;
    } else {
      st.top = Math.round(L.top + place.f * Math.max(0, L.low - L.top)) + "px";
      st[place.edge] = "-23px";
      st.transform = `rotate(${place.edge === "left" ? place.tilt : -place.tilt}deg)`;
    }
  }
  function showPeek() {
    if (peek || !enabled || !document.body) return;
    const name = ORDER[idx];
    const b = document.createElement("button");
    b.type = "button"; b.className = "xg-peek"; b.tabIndex = -1;
    b.setAttribute("aria-label", "A little Christmas surprise"); b.title = "Merry Christmas! Click me";
    b.innerHTML = `<span class="xg-in">${ICONS[name]()}<span class="xg-spark">${SPARK}</span></span>`;
    b.addEventListener("click", onClick);
    peek = b; place = choosePlace(); position();
    document.body.appendChild(b);
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add("on")));
    scheduleWiggle();
  }
  function scheduleWiggle() {
    clearTimeout(wiggleTimer);
    wiggleTimer = setTimeout(() => {
      if (peek && !busy && !document.hidden && !calm()) {
        const inner = peek.querySelector(".xg-in"), cls = Math.random() < 0.5 ? "xg-wiggle" : "xg-glint";
        inner.classList.remove("xg-wiggle", "xg-glint");
        void inner.offsetWidth;                      // restart the animation
        inner.classList.add(cls);
      }
      if (peek) scheduleWiggle();
    }, rnd(3000, 5000));
  }
  function onClick() {
    if (busy || !peek) return;
    const r = peek.getBoundingClientRect();
    const x = clamp(r.left + r.width / 2, 0, window.innerWidth), y = clamp(r.top + r.height / 2, 0, window.innerHeight);
    const name = ORDER[idx], edge = place.edge;
    idx = (idx + 1) % ORDER.length;
    store.set("xmasEggNext", String(idx));
    surprise(name, x, y, edge);
  }
  function surprise(name, x, y, edge) {
    if (busy) return;
    busy = true;
    clearTimeout(wiggleTimer);
    if (peek) { peek.remove(); peek = null; }
    const layer = document.createElement("div");
    layer.className = "xg-layer"; layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
    const timers = [];
    cur = { layer, timers, bus: newBus() };
    A = cur.bus;
    const W = window.innerWidth, H = window.innerHeight;
    const c = { layer, x, y, edge, W, H, cx: W / 2, cy: H / 2, S: clamp(Math.min(W, H) / 760, 0.6, 1.25), later: (ms, fn) => timers.push(setTimeout(fn, ms)) };
    let ms = 4000;
    try { ms = calm() ? soft(name, c) : EFFECTS[name](c); } catch (e) { ms = 300; }
    timers.push(setTimeout(() => endSurprise(false), ms));
  }
  function endSurprise(fast) {
    if (!cur) return;
    const done = cur;
    cur = null;
    done.timers.forEach(clearTimeout);
    stopBus(done.bus);
    if (A === done.bus) A = null;
    done.layer.classList.add("out");
    setTimeout(() => done.layer.remove(), fast ? 300 : 650);
    setTimeout(() => { busy = false; showPeek(); }, fast ? 500 : 1500);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cur) endSurprise(true); });
  window.addEventListener("resize", position);

  // The on/off switch in Settings > Appearance (App.tsx). Off stops a surprise that is playing and hides the icon.
  function setOn(on) {
    enabled = !!on;
    store.set("xmasEggOff", enabled ? "" : "1");
    if (enabled) { if (!peek && !busy) showPeek(); return; }
    if (cur) endSurprise(true);
    clearTimeout(wiggleTimer);
    if (peek) { peek.remove(); peek = null; }
  }
  // Testing aid: __xmasEgg.play("star") plays one surprise from the middle of the left edge.
  window.__xmasEgg = { names: ORDER.slice(), setOn, play: (name) => enabled && ICONS[name] && surprise(name, 0, window.innerHeight / 2, "left") };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(showPeek, 1500));
  else setTimeout(showPeek, 1500);
})();
