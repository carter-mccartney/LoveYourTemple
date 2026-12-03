// Ingredient warnings: flag sweeteners, dyes, added sugars, MSG and other ingredients worth
// knowing about, plus how processed the food is (NOVA group from Open Food Facts).
// Matches the ingredient list text and the additive codes (E numbers) Open Food Facts reports.

export type Severity = "avoid" | "caution";

interface Rule {
  id: string;
  label: string;
  why: string;
  severity: Severity;
  /** Words to look for in the ingredient list (matched as whole words, any case). */
  words: string[];
  /** Additive codes, e.g. "e621". */
  codes?: string[];
}

const RULES: Rule[] = [
  {
    id: "artificial-sweetener",
    label: "Artificial sweetener",
    why: "Sucralose, aspartame, acesulfame and similar may affect gut health and cravings.",
    severity: "avoid",
    words: ["sucralose", "aspartame", "acesulfame", "acesulfame k", "acesulfame potassium", "ace-k", "saccharin", "neotame", "advantame", "cyclamate", "splenda"],
    codes: ["e950", "e951", "e952", "e954", "e955", "e961", "e962", "e969"],
  },
  {
    id: "stevia",
    label: "Stevia / sweetener extract",
    why: "A highly processed sweetener extract, often blended with other sweeteners.",
    severity: "caution",
    words: ["stevia", "steviol", "steviol glycosides", "rebaudioside", "reb a", "reb m", "monk fruit", "luo han guo", "mogroside"],
    codes: ["e960", "e960a"],
  },
  {
    id: "sugar-alcohol",
    label: "Sugar alcohol",
    why: "Erythritol, maltitol, sorbitol and xylitol can upset digestion; erythritol has been studied for heart risk.",
    severity: "caution",
    words: ["erythritol", "maltitol", "sorbitol", "xylitol", "mannitol", "isomalt", "lactitol"],
    codes: ["e420", "e421", "e953", "e965", "e966", "e967", "e968"],
  },
  {
    id: "maltodextrin",
    label: "Maltodextrin",
    why: "A highly processed starch that spikes blood sugar faster than table sugar.",
    severity: "avoid",
    words: ["maltodextrin", "maltodextrins"],
  },
  {
    id: "dextrose",
    label: "Dextrose / glucose",
    why: "Pure glucose — a fast blood-sugar spike.",
    severity: "avoid",
    words: ["dextrose", "glucose", "glucose syrup", "glucose-fructose", "glucose-fructose syrup", "corn syrup solids"],
  },
  {
    id: "hfcs",
    label: "Corn syrup / HFCS",
    why: "High-fructose corn syrup and corn syrup are cheap, highly processed added sugars.",
    severity: "avoid",
    words: ["high fructose corn syrup", "high-fructose corn syrup", "hfcs", "corn syrup", "isoglucose", "fructose syrup"],
  },
  {
    id: "caramel-color",
    label: "Caramel color",
    why: "Some kinds (III and IV) can contain 4-MEI, a possible carcinogen.",
    severity: "caution",
    words: ["caramel color", "caramel colour", "caramel coloring"],
    codes: ["e150", "e150a", "e150b", "e150c", "e150d"],
  },
  {
    id: "added-sugar",
    label: "Added sugar",
    why: "Sugar added in processing (not the natural sugar in fruit or milk).",
    severity: "caution",
    words: [
      "sugar", "cane sugar", "brown sugar", "raw sugar", "invert sugar", "beet sugar", "coconut sugar", "powdered sugar", "icing sugar",
      "sucrose", "fructose", "cane syrup", "rice syrup", "brown rice syrup", "malt syrup", "barley malt", "agave", "agave syrup", "molasses",
      "evaporated cane juice", "cane juice", "turbinado", "demerara", "muscovado", "caramel", "honey", "maple syrup", "fruit juice concentrate",
      "juice concentrate", "date syrup", "golden syrup", "treacle", "syrup",
    ],
  },
  {
    id: "artificial-color",
    label: "Artificial dye",
    why: "Petroleum-based dyes (Red 40, Yellow 5 and 6, Blue 1…) linked to hyperactivity in children; some are banned or require warnings in Europe.",
    severity: "avoid",
    words: [
      "red 40", "red no. 40", "red #40", "allura red", "red 3", "red no. 3", "erythrosine", "yellow 5", "yellow no. 5", "yellow #5", "tartrazine",
      "yellow 6", "yellow no. 6", "yellow #6", "sunset yellow", "blue 1", "blue no. 1", "blue #1", "brilliant blue", "blue 2", "blue no. 2",
      "indigotine", "indigo carmine", "green 3", "fast green", "citrus red 2", "orange b", "fd&c", "fd & c", "artificial color", "artificial colors",
      "artificial colour", "artificial colours", "artificial coloring", "color added", "lake",
    ],
    codes: ["e102", "e104", "e110", "e122", "e124", "e127", "e129", "e131", "e132", "e133", "e142", "e143", "e151", "e155"],
  },
  {
    id: "titanium-dioxide",
    label: "Titanium dioxide",
    why: "A whitening agent banned as a food additive in the EU since 2022.",
    severity: "avoid",
    words: ["titanium dioxide"],
    codes: ["e171"],
  },
  {
    id: "natural-color",
    label: "Added coloring",
    why: "Even “natural” colors are added to make food look a certain way — a sign of processing. Carmine is made from insects.",
    severity: "caution",
    words: [
      "natural color", "natural colors", "natural colour", "natural colours", "natural coloring", "colored with", "coloured with", "color",
      "colors", "colour", "colours", "coloring", "colouring", "annatto", "carmine", "cochineal", "beet juice color", "paprika extract",
      "spirulina extract", "turmeric color", "vegetable juice for color", "fruit and vegetable juice for color",
    ],
    codes: ["e100", "e101", "e120", "e140", "e141", "e160a", "e160b", "e160c", "e162", "e163"],
  },
  {
    id: "msg",
    label: "MSG / flavor enhancer",
    why: "Monosodium glutamate and its cousins (inosinate, guanylate) make food hard to stop eating; some people react to them.",
    severity: "avoid",
    words: ["monosodium glutamate", "msg", "disodium inosinate", "disodium guanylate", "disodium ribonucleotides", "glutamate"],
    codes: ["e620", "e621", "e622", "e623", "e624", "e625", "e627", "e631", "e635"],
  },
  {
    id: "hidden-msg",
    label: "Hidden glutamate",
    why: "Yeast extract and hydrolyzed proteins contain free glutamate, like MSG.",
    severity: "caution",
    words: ["yeast extract", "autolyzed yeast", "autolyzed yeast extract", "hydrolyzed protein", "hydrolyzed vegetable protein", "hydrolyzed soy protein", "hydrolysed vegetable protein", "soy protein isolate"],
  },
  {
    id: "trans-fat",
    label: "Hydrogenated oil",
    why: "Partially hydrogenated oils are a source of trans fat.",
    severity: "avoid",
    words: ["hydrogenated", "partially hydrogenated", "interesterified"],
  },
  {
    id: "seed-oil",
    label: "Seed oil",
    why: "Industrially refined seed oils (soybean, canola, corn, cottonseed…) — many people choose to limit them.",
    severity: "caution",
    words: ["soybean oil", "canola oil", "rapeseed oil", "corn oil", "cottonseed oil", "sunflower oil", "safflower oil", "grapeseed oil", "rice bran oil", "vegetable oil", "palm oil"],
  },
  {
    id: "preservative",
    label: "Preservative of concern",
    why: "Nitrites, BHA/BHT/TBHQ, benzoates and similar have raised health questions.",
    severity: "avoid",
    words: [
      "sodium nitrite", "sodium nitrate", "potassium nitrite", "potassium nitrate", "bha", "butylated hydroxyanisole", "bht", "butylated hydroxytoluene",
      "tbhq", "tert-butylhydroquinone", "sodium benzoate", "potassium benzoate", "propyl gallate", "potassium bromate", "azodicarbonamide", "propylparaben",
    ],
    codes: ["e211", "e212", "e249", "e250", "e251", "e252", "e310", "e319", "e320", "e321", "e924", "e927a"],
  },
  {
    id: "emulsifier",
    label: "Emulsifier / gum of concern",
    why: "Carrageenan, polysorbate 80 and cellulose gum may irritate the gut.",
    severity: "caution",
    words: ["carrageenan", "polysorbate 80", "polysorbate", "carboxymethylcellulose", "cellulose gum", "sodium carboxymethylcellulose"],
    codes: ["e407", "e407a", "e433", "e466"],
  },
  {
    id: "artificial-flavor",
    label: "Artificial or “natural” flavors",
    why: "Lab-made flavor blends; the label doesn't say what's in them.",
    severity: "caution",
    words: ["artificial flavor", "artificial flavors", "artificial flavour", "artificial flavours", "artificial flavoring", "natural flavor", "natural flavors", "natural flavour", "natural flavours", "natural flavoring", "flavoring", "flavouring"],
  },
];

export interface Warning {
  id: string;
  label: string;
  why: string;
  severity: Severity;
  /** What matched, as written on the label. */
  found: string[];
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\#&]/g, "\\$&");
const compiled = RULES.map((r) => ({
  r,
  re: new RegExp(`(?<![a-z])(${[...r.words].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![a-z])`, "gi"),
}));

/** Warnings for a food, most serious first. `additives` are Open Food Facts tags like "en:e621". */
export function ingredientWarnings(ingredients: string | null | undefined, additives: string[] | null | undefined = []): Warning[] {
  const text = (ingredients ?? "").replace(/\s+/g, " ");
  const codes = new Set((additives ?? []).map((a) => a.replace(/^[a-z]{2}:/, "").toLowerCase()));
  const out: Warning[] = [];
  // Words already counted under a more specific rule (e.g. "corn syrup" isn't also plain "syrup").
  const taken: [number, number][] = [];
  for (const { r, re } of compiled) {
    const found = new Set<string>();
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const [s, e] = [m.index, m.index + m[0].length];
      if (taken.some(([a, b]) => s >= a && e <= b)) continue;
      // "No artificial colors", "sugar-free": not an ingredient.
      taken.push([s, e]); // claimed either way, so "no artificial colors" doesn't flag "colors" next
      if (/\b(no|free of|without)\s+$/i.test(text.slice(Math.max(0, s - 12), s)) || /^[- ]free/i.test(text.slice(e, e + 6))) continue;
      found.add(m[0].trim());
    }
    // Codes only when the names weren't on the label (no need to list "Red 40" and "E129").
    if (!found.size) for (const c of r.codes ?? []) if (codes.has(c)) found.add(c.toUpperCase());
    if (found.size) out.push({ id: r.id, label: r.label, why: r.why, severity: r.severity, found: [...found] });
  }
  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "avoid" ? -1 : 1));
}

/** NOVA food-processing groups (Open Food Facts). */
export const NOVA: Record<number, { label: string; why: string; severity: Severity | "ok" }> = {
  1: { label: "Unprocessed or minimally processed", why: "Whole food.", severity: "ok" },
  2: { label: "Processed culinary ingredient", why: "Oils, butter, sugar, salt and the like.", severity: "ok" },
  3: { label: "Processed food", why: "Whole foods with salt, sugar or oil added.", severity: "caution" },
  4: { label: "Ultra-processed food", why: "Made mostly from industrial ingredients and additives — the kind most worth limiting.", severity: "avoid" },
};
