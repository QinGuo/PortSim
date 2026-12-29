export type PortSimLang = "zh-CN" | "zh-Hant" | "en";

export const LANG_STORAGE_KEY = "portsim-lang-v1";
const LANG_ORDER: readonly PortSimLang[] = ["zh-CN", "zh-Hant", "en"];
const LANG_LABELS: Record<PortSimLang, string> = {
  "zh-CN": "简",
  "zh-Hant": "繁",
  en: "EN",
};

type TranslatorFn = (src: string, lang: "zh-Hant" | "en") => string;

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
    if (typeof localStorage === "undefined") return "zh-CN";
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    if (v === "zh-Hant" || v === "en" || v === "zh-CN") return v;
  } catch {}
  return "zh-CN";
}

export function getLang(): PortSimLang {
  return currentLang;
}

export function langLabel(lang: PortSimLang = currentLang): string {
  return LANG_LABELS[lang];
}

export function renderLangButton(attr: "data-id" | "data-cmd" = "data-id", cls = ""): string {
  return `<button type="button" ${attr}="cycleLang" class="lang-toggle-btn${cls ? " " + cls : ""}" aria-label="切换语言">🌐 ${langLabel()}</button>`;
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
  const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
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
