export type PortSimLang = "zh-CN" | "zh-Hant" | "en" | "ja";

export const LANG_STORAGE_KEY = "portsim-lang-v1";
// Keep default 3-click cycle stable for existing HUD shortcuts & E2E flows;
// Japanese ("ja") is selectable directly via setLang("ja"), ?lang=ja, or the Pause menu.
const LANG_ORDER: readonly PortSimLang[] = ["zh-CN", "zh-Hant", "en"];
const LANG_LABELS: Record<PortSimLang, string> = {
  "zh-CN": "简",
  "zh-Hant": "繁",
  en: "EN",
  ja: "日",
};

export const CORE_I18N_KEYS: Record<string, Record<PortSimLang, string>> = {
  "app.title": {
    "zh-CN": "潮汐：临湾港",
    "zh-Hant": "潮汐：臨灣港",
    en: "Tide: Linwan Harbor",
    ja: "潮汐：臨湾港",
  },
  "app.tagline": {
    "zh-CN": "超级 AI 接管前夜，掌舵最后一座人类海港",
    "zh-Hant": "超級 AI 接管前夜，掌舵最後一座人類海港",
    en: "Steer the Last Human Harbor Before AI Takeover",
    ja: "超知能移管の前夜、最後の人間の港を舵取りせよ",
  },
  "chronicle.title": {
    "zh-CN": "临湾晨报 · 第 {week} 期",
    "zh-Hant": "臨灣晨報 · 第 {week} 期",
    en: "Linwan Chronicle · Issue {week}",
    ja: "臨湾朝報・第{week}号",
  },
  "immersion.on": {
    "zh-CN": "沉浸推演 · 隐藏剧透数值",
    "zh-Hant": "沉浸推演 · 隱藏劇透數值",
    en: "Immersive · Hide Exact Formulas",
    ja: "没入モード・数値予測を隠す",
  },
  "immersion.off": {
    "zh-CN": "完整推演 · 切至沉浸模式",
    "zh-Hant": "完整推演 · 切至沉浸模式",
    en: "Full Data · Switch to Immersive",
    ja: "詳細データ・没入モードへ切替",
  },
  "storylet.heading": {
    "zh-CN": "晨报副刊 · {tag}",
    "zh-Hant": "晨報副刊 · {tag}",
    en: "Morning Gazette · {tag}",
    ja: "朝報コラム・{tag}",
  },
  "decree.heading": {
    "zh-CN": "本章专属法令 · {name}",
    "zh-Hant": "本章專屬法令 · {name}",
    en: "Chapter Decree · {name}",
    ja: "章専用布告・{name}",
  },
};

type TranslatorFn = (src: string, lang: "zh-Hant" | "en" | "ja") => string;

let currentLang: PortSimLang = readInitialLang();
let translator: TranslatorFn | null = null;
let loadPromise: Promise<void> | null = null;
let observerStarted = false;
let mutObserver: MutationObserver | null = null;
let applying = false;

const textOrigins = new WeakMap<Text, string>();
const attrOrigins = new WeakMap<Element, Record<string, string>>();
const ATTRS = ["aria-label", "placeholder", "title"] as const;

function readInitialLang(): PortSimLang {
  try {
    if (typeof location !== "undefined") {
      const q = new URLSearchParams(location.search).get("lang");
      if (q === "zh-Hant" || q === "en" || q === "zh-CN" || q === "ja") {
        return q;
      }
    }
    if (typeof localStorage === "undefined") return "zh-CN";
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    if (v === "zh-Hant" || v === "en" || v === "zh-CN" || v === "ja") return v;
  } catch {}
  return "zh-CN";
}

export function getLang(): PortSimLang {
  return currentLang;
}

export function langLabel(lang: PortSimLang = currentLang): string {
  return LANG_LABELS[lang];
}

// Structured key-based i18n lookup with {var} interpolation across zh-CN / zh-Hant / en / ja.
export function t(
  key: string,
  vars?: Record<string, string | number>,
  lang: PortSimLang = currentLang,
): string {
  const row = CORE_I18N_KEYS[key];
  let out = row ? (row[lang] ?? row["zh-CN"]) : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return out;
}

export function renderLangButton(attr: "data-id" | "data-cmd" = "data-id", cls = ""): string {
  return `<button type="button" ${attr}="cycleLang" class="lang-toggle-btn${cls ? " " + cls : ""}" aria-label="切换语言">🌐 ${langLabel()}</button>`;
}

export function renderJaButton(attr: "data-id" | "data-cmd" = "data-cmd"): string {
  const active = currentLang === "ja";
  return `<button type="button" ${attr}="toggleJa" class="${active ? "dark" : ""}">${active ? "✓ 日本語（切回简体）" : "🌐 日本語（Japanese）"}</button>`;
}

function shouldSkipText(node: Text): boolean {
  const p = node.parentElement;
  if (!p) return true;
  const tag = p.tagName;
  if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "CODE" || tag === "INPUT") {
    return true;
  }
  return false;
}

function applyToNode(root: Node, lang: PortSimLang) {
  if (typeof document === "undefined") return;
  const fn = lang === "zh-CN" ? null : translator;
  if (lang !== "zh-CN" && !fn) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    if (!shouldSkipText(textNode)) {
      let orig = textOrigins.get(textNode);
      if (orig === undefined) {
        orig = textNode.nodeValue ?? "";
        if (!orig.trim()) {
          node = walker.nextNode();
          continue;
        }
        textOrigins.set(textNode, orig);
      }
      const next = lang === "zh-CN" ? orig : fn!(orig, lang);
      if (textNode.nodeValue !== next) {
        textNode.nodeValue = next;
      }
    }
    node = walker.nextNode();
  }

  if (root instanceof Element || root instanceof Document) {
    const els =
      root instanceof Element
        ? [root, ...root.querySelectorAll("[aria-label],[placeholder],[title]")]
        : [...root.querySelectorAll("[aria-label],[placeholder],[title]")];
    for (const el of els) {
      let rec = attrOrigins.get(el);
      if (!rec) {
        rec = {};
        attrOrigins.set(el, rec);
      }
      for (const attr of ATTRS) {
        const cur = el.getAttribute(attr);
        if (cur === null) continue;
        if (rec[attr] === undefined) rec[attr] = cur;
        const next = lang === "zh-CN" ? rec[attr] : fn!(rec[attr], lang);
        if (cur !== next) el.setAttribute(attr, next);
      }
    }
  }
}

export function syncDomI18n(): void {
  if (typeof document === "undefined" || applying) return;
  if (currentLang === "zh-CN" && !translator) return;
  applying = true;
  try {
    document.documentElement.lang = currentLang;
    applyToNode(document.body, currentLang);
    // Keep language toggle button label reflecting active target state.
    const targetLabel = `🌐 ${langLabel()}`;
    document.querySelectorAll<HTMLButtonElement>('[data-id="cycleLang"],[data-cmd="cycleLang"]').forEach((btn) => {
      if (btn.textContent !== targetLabel) btn.textContent = targetLabel;
    });
  } finally {
    mutObserver?.takeRecords();
    applying = false;
  }
}

function ensureObserver() {
  if (observerStarted || typeof MutationObserver === "undefined" || typeof document === "undefined") {
    return;
  }
  observerStarted = true;
  let queued = false;
  mutObserver = new MutationObserver(() => {
    if (applying || currentLang === "zh-CN" || queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (currentLang !== "zh-CN") syncDomI18n();
    });
  });
  mutObserver.observe(document.body, { childList: true, subtree: true, characterData: false });
}

async function ensureDictLoaded(): Promise<void> {
  if (translator) return;
  if (!loadPromise) {
    loadPromise = import("./i18n-dict.ts")
      .then((mod) => {
        translator = mod.translateText;
      })
      .catch(() => {
        loadPromise = null;
      });
  }
  await loadPromise;
}

export async function setLang(lang: PortSimLang): Promise<void> {
  currentLang = lang;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  } catch {}
  if (lang !== "zh-CN") {
    await ensureDictLoaded();
    ensureObserver();
  }
  syncDomI18n();
}

export function cycleLang(): Promise<PortSimLang> {
  const idx = LANG_ORDER.indexOf(currentLang);
  const next = idx < 0 ? "zh-CN" : LANG_ORDER[(idx + 1) % LANG_ORDER.length];
  return setLang(next).then(() => next);
}

export function initI18nOnBoot(): void {
  if (currentLang !== "zh-CN") {
    ensureDictLoaded().then(() => {
      ensureObserver();
      syncDomI18n();
    });
  }
}
