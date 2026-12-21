import { renderHomeBriefing, tutorialHref } from "./tutorial.ts";

export interface VoyageInfo {
  mode: number;
  name: string;
  tag: string;
  scale: string;
  summary: string;
  badge: string;
  hasSave: boolean;
  active: boolean;
}

export interface VoyageReport {
  items: VoyageInfo[];
  continueVoyage: VoyageInfo | null;
}

const LAST_MODE_KEY = "portsim-last-mode";

const BASE_META: Omit<VoyageInfo, "badge" | "hasSave" | "active">[] = [
  {
    mode: -1,
    name: "临湾港的六天",
    tag: "新手推荐 · 5 分钟",
    scale: "单港区 12 格",
    summary: "12 格海湾手把手引导，零门槛学会选址与取舍",
  },
  {
    mode: 0,
    name: "二十日标准局",
    tag: "完整主线 · 20 天",
    scale: "四港区 48 格",
    summary: "四港区建设、三户命运与第 20 天《摇篮协议》公投",
  },
  {
    mode: 1,
    name: "云端断供",
    tag: "专题挑战 · 8 天",
    scale: "四港区 48 格",
    summary: "已签外城公共云合约，在第 5 天停云前守住医院接诊",
  },
  {
    mode: 2,
    name: "就业转型",
    tag: "专题挑战 · 8 天",
    scale: "四港区 48 格",
    summary: "自动化升级浪潮下兼顾居民收入 ≥85 与保住 4 家老店",
  },
  {
    mode: 3,
    name: "四城战役",
    tag: "长线战役 · 40 天",
    scale: "4 章 × 10 天",
    summary: "临湾市 → 北辰城 → 星河洲 → 晴沙港连续远航委托",
  },
  {
    mode: 4,
    name: "自由沙盒",
    tag: "无限天数",
    scale: "四港区 48 格",
    summary: "1800 初始资金，可无限补款与自由开关全部科技，无强制公投",
  },
];

function safeGet(storage: Storage | null | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function modeHref(
  targetMode: number | null,
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
): string {
  const q = new URLSearchParams(search);
  if (targetMode === null) q.delete("mode");
  else q.set("mode", String(targetMode));
  const qs = q.toString();
  if (qs) return "?" + qs;
  const leaf = pathname.split("/").pop();
  return leaf || "./";
}

export function recordLastMode(
  mode: number,
  storage: Storage | null | undefined =
    typeof localStorage !== "undefined" ? localStorage : null,
): void {
  try {
    storage?.setItem(LAST_MODE_KEY, String(mode));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function inspectVoyages(
  storage: Storage | null | undefined =
    typeof localStorage !== "undefined" ? localStorage : null,
): VoyageReport {
  const items: VoyageInfo[] = BASE_META.map((meta) => {
    let badge = "";
    let hasSave = false;
    let active = false;

    if (meta.mode === -1) {
      const save = safeParse<{
        s?: { day?: number; action?: number; total?: number };
        history?: unknown[];
      }>(safeGet(storage, "portsim-v1"));
      const day = save?.s?.day ?? 1;
      const action = save?.s?.action ?? -1;
      const total = save?.s?.total ?? 0;
      const histLen = Array.isArray(save?.history) ? save.history.length : 0;
      if (day > 6) {
        badge = `已通关 · ${total} 批`;
        hasSave = true;
        active = false;
      } else if (day > 1 || action >= 0 || histLen > 0) {
        badge = `进行中 · 第 ${day} / 6 天`;
        hasSave = true;
        active = true;
      } else {
        badge = "新航程 · 入门切片";
      }
    } else {
      const save = safeParse<{
        c?: {
          day?: number;
          used?: number;
          final?: number;
          chapter?: number;
          log?: unknown[];
        };
      }>(safeGet(storage, "portsim-city-1-" + meta.mode));
      const c = save?.c;
      const day = c?.day ?? 1;
      const used = c?.used ?? -1;
      const finalOpt = c?.final ?? -1;
      const chapter = c?.chapter ?? 0;
      const logLen = Array.isArray(c?.log) ? c.log.length : 0;
      const started = day > 1 || used >= 0 || logLen > 0 || finalOpt >= 0;

      if (meta.mode === 0) {
        if (finalOpt >= 0) {
          badge = "已结项 · 可重返街头";
          hasSave = true;
        } else if (started) {
          badge = `进行中 · 第 ${Math.min(day, 20)} / 20 天`;
          hasSave = true;
          active = true;
        } else {
          badge = "新航程 · 完整主线";
        }
      } else if (meta.mode === 1 || meta.mode === 2) {
        if (finalOpt >= 0 || day > 8) {
          badge = "已结项 · 可重玩";
          hasSave = true;
        } else if (started) {
          badge = `进行中 · 第 ${Math.min(day, 8)} / 8 天`;
          hasSave = true;
          active = true;
        } else {
          badge = "8 天专题";
        }
      } else if (meta.mode === 3) {
        if (started || chapter > 0) {
          badge = `第 ${chapter + 1}/4 章 · 第 ${Math.min(day, 10)}/10 天`;
          hasSave = true;
          active = finalOpt < 0;
        } else {
          badge = "4 章连续委托";
        }
      } else {
        if (day > 1 || logLen > 0 || used >= 0) {
          badge = `建造中 · 第 ${day} 天`;
          hasSave = true;
          active = true;
        } else {
          badge = "不限期自由建造";
        }
      }
    }

    return { ...meta, badge, hasSave, active };
  });

  const lastRaw = safeGet(storage, LAST_MODE_KEY);
  const lastMode = lastRaw !== null && lastRaw !== "" ? Number(lastRaw) : NaN;
  const fromLast = Number.isInteger(lastMode)
    ? items.find((v) => v.mode === lastMode && v.hasSave)
    : undefined;
  const priority = [0, 3, 1, 2, 4, -1];
  const fromActive = priority
    .map((m) => items.find((v) => v.mode === m && v.active))
    .find(Boolean);

  return {
    items,
    continueVoyage: fromLast ?? fromActive ?? null,
  };
}

export function renderHomeHeader(muted: boolean): string {
  return (
    `<div class="row">` +
    `<svg width="38" height="37" viewBox="0 0 46 44" aria-hidden="true">` +
    `<circle cx="23" cy="20" r="17" fill="#ffb447"/>` +
    `<path d="M2 25h42M6 32h34M13 39h20" stroke="#19647a" stroke-width="4" stroke-linecap="round"/>` +
    `</svg>` +
    `<div class="homeBrand"><h1>潮汐：临湾港</h1><small>近未来海港建设与社会模拟</small></div>` +
    `<div class="home-header-actions">` +
    `<button type="button" data-id="modes" class="switch">航程目录 ﹀</button>` +
    `<button type="button" data-id="sound" aria-label="${muted ? "开启音效" : "关闭音效"}">${muted ? "静音" : "音效"}</button>` +
    `</div>` +
    `</div>`
  );
}

export function renderHomeScreen(
  storage: Storage | null | undefined =
    typeof localStorage !== "undefined" ? localStorage : null,
  activeVoiceId = -1,
  voiceProgress = 0,
): string {
  const { items, continueVoyage } = inspectVoyages(storage);
  const byMode = (m: number) => items.find((v) => v.mode === m)!;
  const std = byMode(0);
  const prol = byMode(-1);
  const more = [byMode(3), byMode(1), byMode(2), byMode(4)];

  const continueHtml = continueVoyage
    ? `<a class="home-continue" data-home-continue href="${modeHref(continueVoyage.mode)}">` +
      `<div><b>继续上次航程 · ${continueVoyage.name}</b><small>${continueVoyage.badge} · ${continueVoyage.scale}</small></div>` +
      `<span>续玩 ›</span>` +
      `</a>`
    : "";

  const featuredCard = (
    v: VoyageInfo,
    cls: string,
    isPrimaryStart = false,
  ) => {
    const isProl = v.mode === -1;
    const href = isProl && !v.hasSave ? tutorialHref(-1) : modeHref(v.mode);
    const title = isPrimaryStart
      ? `🎓 开始游戏 · ${v.name}`
      : v.name;
    const cta = isPrimaryStart ? "开始 ›" : "出发 ›";
    return (
      `<a class="home-card ${cls}${isPrimaryStart ? " primary-start" : ""}" data-home-mode="${v.mode}"${isProl ? ' data-home-tutorial="1"' : ""} href="${href}">` +
      `<div class="home-card-top"><span class="home-tag">${v.tag}</span><span class="home-badge${v.active ? " live" : ""}">${v.badge}</span></div>` +
      `<h3>${title}</h3>` +
      `<p>${v.summary}</p>` +
      `<div class="home-card-foot"><span>${v.scale}</span><b>${cta}</b></div>` +
      `</a>`
    );
  };

  const moreCard = (v: VoyageInfo) =>
    `<a class="home-mini-card" data-home-mode="${v.mode}" href="${modeHref(v.mode)}">` +
    `<div class="home-card-top"><span class="home-tag">${v.tag}</span></div>` +
    `<h4>${v.name}</h4>` +
    `<small class="home-badge${v.active ? " live" : ""}">${v.badge}</small>` +
    `</a>`;

  const moreOpen = more.some((v) => v.active);

  return (
    `<div class="home-hub">` +
    `<div class="home-hero">` +
    `<h2>把城市交给机器之前，先去街上看一眼</h2>` +
    `</div>` +
    renderHomeBriefing(undefined, undefined, activeVoiceId, voiceProgress) +
    `<div class="home-cta">` +
    continueHtml +
    `<div class="home-featured">` +
    (!continueVoyage
      ? featuredCard(prol, "featured-prologue", !prol.hasSave) +
        featuredCard(std, "featured-main")
      : featuredCard(std, "featured-main") +
        featuredCard(prol, "featured-prologue")) +
    `</div>` +
    `</div>` +
    `<details class="home-more-fold"${moreOpen ? " open" : ""}>` +
    `<summary class="home-more-summary"><span>更多模式（四城战役 · 专题挑战 · 自由沙盒）</span><small>展开 ▾</small></summary>` +
    `<div class="home-more-grid">${more.map(moreCard).join("")}</div>` +
    `</details>` +
    `<div class="home-tools">` +
    `<button type="button" data-home-act="tour">海湾巡礼漫游</button>` +
    `<button type="button" data-home-act="light">昼夜与画质</button>` +
    `</div>` +
    `</div>`
  );
}

export function renderModeMenu(
  storage: Storage | null | undefined =
    typeof localStorage !== "undefined" ? localStorage : null,
): string {
  const { items } = inspectVoyages(storage);
  // Keep exact 6 <a class="sail"> elements in order [-1, 0, 1, 2, 3, 4] for E2E compatibility.
  return (
    `<small>PORTSIM　/　临湾市</small><h2>选择航程</h2><p>各模式独立存档，点击即可出发或续玩。</p>` +
    items
      .map(
        (v) =>
          `<a class="sail" href="${modeHref(v.mode)}">${v.name}<small>${v.tag} · ${v.scale} · ${v.badge}</small></a>`,
      )
      .join("") +
    `<a class="home-return" data-home-return href="${modeHref(null)}">⌂ 返回游戏首页 · 航程大厅</a>`
  );
}
