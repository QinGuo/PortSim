import { freshHref, newGameHref, promotionHref } from "./tutorial.ts";
import { renderLangButton } from "./i18n.ts";
import {
  isDemoEdition,
  renderDemoHomeBanner,
  renderDemoLockedModesCard,
} from "./demo.ts";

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
  promotionReady: boolean;
}

const LAST_MODE_KEY = "portsim-last-mode";

const BASE_META: Omit<VoyageInfo, "badge" | "hasSave" | "active">[] = [
  {
    mode: -1,
    name: "临湾港的六周",
    tag: "新手推荐 · 5 分钟",
    scale: "单港区 12 格",
    summary: "12 格海湾手把手引导，零门槛学会选址与取舍",
  },
  {
    mode: 0,
    name: "二十周标准局",
    tag: "完整主线 · 20 周",
    scale: "四港区 48 格",
    summary: "四港区建设、三户命运与第 20 周《摇篮协议》公投",
  },
  {
    mode: 1,
    name: "云端断供",
    tag: "专题挑战 · 8 周",
    scale: "四港区 48 格",
    summary: "已签外城公共云合约，在第 5 周停云前守住医院接诊",
  },
  {
    mode: 2,
    name: "就业转型",
    tag: "专题挑战 · 8 周",
    scale: "四港区 48 格",
    summary: "自动化升级浪潮下兼顾居民收入 ≥85 与保住 4 家老店",
  },
  {
    mode: 3,
    name: "四城战役",
    tag: "长线战役 · 40 周",
    scale: "4 章 × 10 周",
    summary: "临湾市 → 北辰城 → 星河洲 → 晴沙港连续远航委托",
  },
  {
    mode: 4,
    name: "自由沙盒",
    tag: "无限周数",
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
        badge = `已通关 · ${total} 箱`;
        hasSave = true;
        active = false;
      } else if (day > 1 || action >= 0 || histLen > 0) {
        badge = `进行中 · 第 ${day} / 6 周`;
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
          badge = `进行中 · 第 ${Math.min(day, 20)} / 20 周`;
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
          badge = `进行中 · 第 ${Math.min(day, 8)} / 8 周`;
          hasSave = true;
          active = true;
        } else {
          badge = "8 周专题";
        }
      } else if (meta.mode === 3) {
        if (started || chapter > 0) {
          badge = `第 ${chapter + 1}/4 章 · 第 ${Math.min(day, 10)}/10 周`;
          hasSave = true;
          active = finalOpt < 0;
        } else {
          badge = "4 章连续委托";
        }
      } else {
        if (day > 1 || logLen > 0 || used >= 0) {
          badge = `建造中 · 第 ${day} 周`;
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

  const prologue = items.find((v) => v.mode === -1);
  const standard = items.find((v) => v.mode === 0);
  const otherActive = items.some((v) => v.mode !== -1 && v.active);
  const promotionReady = Boolean(
    prologue && prologue.hasSave && !prologue.active && standard && !standard.hasSave && !otherActive,
  );

  return {
    items,
    continueVoyage: fromLast ?? fromActive ?? null,
    promotionReady,
  };
}

export function renderHomeHeader(muted: boolean, musicMuted = false): string {
  const demo = isDemoEdition();
  return (
    `<div class="row">` +
    `<svg width="38" height="37" viewBox="0 0 46 44" aria-hidden="true">` +
    `<circle cx="23" cy="20" r="17" fill="#ffb447"/>` +
    `<path d="M2 25h42M6 32h34M13 39h20" stroke="#19647a" stroke-width="4" stroke-linecap="round"/>` +
    `</svg>` +
    `<div class="homeBrand"><h1>潮汐：临湾港${demo ? ' <span class="demo-pill">DEMO</span>' : ""}</h1><small>${demo ? "免费试玩序章 · 临湾旧港六周切片" : "AI 托管前夜 · 近未来海港城市策略"}</small></div>` +
    `<div class="home-header-actions">` +
    renderLangButton("data-id") +
    `<button type="button" data-id="music" aria-label="${musicMuted ? "开启配乐" : "关闭配乐"}">${musicMuted ? "配乐关" : "配乐"}</button>` +
    `<button type="button" data-id="sound" aria-label="${muted ? "开启音效" : "关闭音效"}">${muted ? "静音" : "音效"}</button>` +
    `</div>` +
    `</div>`
  );
}

export function renderHomeScreen(
  storage: Storage | null | undefined =
    typeof localStorage !== "undefined" ? localStorage : null,
  _activeVoiceId = -1,
  _voiceProgress = 0,
): string {
  const demo = isDemoEdition();
  const { items, continueVoyage, promotionReady } = inspectVoyages(storage);
  const prologue = items.find((v) => v.mode === -1);
  const hasAnySave = demo ? Boolean(prologue?.hasSave) : items.some((v) => v.hasSave);

  const showPromoCta =
    !demo &&
    promotionReady &&
    (!continueVoyage || (continueVoyage.mode === -1 && !continueVoyage.active));
  const activeContinue = demo ? (prologue?.hasSave ? prologue : null) : continueVoyage;
  const continueHtml = showPromoCta
    ? `<a class="home-menu-btn primary" data-home-continue data-home-promote="1" href="${promotionHref()}">` +
      `<span class="home-menu-main"><b>▶ 进入二十周主线</b><small>承接序章成绩 · 正式接管全城四港区</small></span>` +
      `<em class="home-menu-arrow">›</em>` +
      `</a>`
    : activeContinue
      ? `<a class="home-menu-btn primary" data-home-continue href="${modeHref(activeContinue.mode)}">` +
        `<span class="home-menu-main"><b>${demo ? "▶ 继续序章试玩" : "▶ 继续旅程"}</b><small>${activeContinue.name} · ${activeContinue.badge}</small></span>` +
        `<em class="home-menu-arrow">›</em>` +
        `</a>`
      : "";

  const newGameHtml = !hasAnySave
    ? `<a class="home-menu-btn primary" data-home-new data-home-tutorial="1" href="${newGameHref(-1)}">` +
      `<span class="home-menu-main"><b>${demo ? "▶ 开始免费六周序章" : "▶ 新游戏"}</b><small>故事背景与 5 分钟序章引导</small></span>` +
      `<em class="home-menu-arrow">›</em>` +
      `</a>`
    : demo
      ? `<a class="home-menu-btn${!continueHtml ? " primary" : ""}" data-home-new data-home-tutorial="1" href="${freshHref(-1)}">` +
        `<span class="home-menu-main"><b>✦ 重开六周序章</b><small>重置序章进度 · 重新挑战 72 箱与 3 家老店</small></span>` +
        `<em class="home-menu-arrow">›</em>` +
        `</a>`
      : `<button type="button" class="home-menu-btn${!continueHtml ? " primary" : ""}" data-id="newGame" data-home-new data-home-tutorial="1">` +
        `<span class="home-menu-main"><b>${!continueHtml ? "▶ 新游戏" : "✦ 新游戏"}</b><small>故事背景 · 重新开始序章或主线</small></span>` +
        `<em class="home-menu-arrow">›</em>` +
        `</button>`;

  return (
    `<div class="home-hub">` +
    `<div class="home-hero">` +
    `<small class="home-kicker">${demo ? "免费试玩序章 · 临湾市旧港试运行" : "《摇篮协议》公投前夜 · 临湾市市长委任"}</small>` +
    `<h2>超级 AI 接管前夜，掌舵最后一座人类海港</h2>` +
    `<p>复兴远洋海港，守住老街灯火——在终局公投前交出人类自治的答卷。</p>` +
    `</div>` +
    `<nav class="home-menu" aria-label="主菜单">` +
    continueHtml +
    newGameHtml +
    `<button type="button" class="home-menu-btn" data-id="modes">` +
    `<span class="home-menu-main"><b>${demo ? "🧭 完整版模式一览" : "🧭 选择模式"}</b><small>${demo ? "序章免费可玩 · 预览二十周主线 / 四城战役 / 沙盒" : "标准局 · 序章 · 四城战役 · 专题 · 沙盒"}</small></span>` +
    `<em class="home-menu-arrow">›</em>` +
    `</button>` +
    `<button type="button" class="home-menu-btn" data-home-act="guide">` +
    `<span class="home-menu-main"><b>📖 玩法指南</b><small>世界观 · 规则图解 · 街坊原声</small></span>` +
    `<em class="home-menu-arrow">›</em>` +
    `</button>` +
    `</nav>` +
    (demo ? renderDemoHomeBanner() : "") +
    `<div class="home-tools">` +
    `<button type="button" data-home-act="morning" title="老周下夜班那天 · 15 秒实机短片">▶ 阿棠早点</button>` +
    `<button type="button" data-home-act="tour">海湾漫游</button>` +
    `<button type="button" data-home-act="light">昼夜与画质</button>` +
    `</div>` +
    `</div>`
  );
}

export function renderNewGameModal(
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
): string {
  if (isDemoEdition(search)) {
    return (
      `<small>潮汐：临湾港　/　免费试玩序章</small><h2>开始六周序章</h2>` +
      `<p>试玩版包含完整旧港六周序幕、实机短片与海湾漫游。</p>` +
      `<a class="sail" data-new-mode="-1" href="${freshHref(-1, search, pathname)}">🎓 开始临湾港的六周（免费试玩）<small>旧港六周试运行 · 12 格手把手引导</small></a>` +
      renderDemoLockedModesCard()
    );
  }
  return (
    `<small>潮汐：临湾港　/　新游戏</small><h2>开始新游戏</h2>` +
    `<p>选择起点开启全新第 1 周（仅重置所选模式进度，其他模式存档不受影响）。</p>` +
    `<a class="sail" data-new-mode="-1" href="${freshHref(-1, search, pathname)}">🎓 从五分钟序幕开始（新手推荐）<small>旧港六周试运行 · 12 格手把手引导，直通主线</small></a>` +
    `<a class="sail" data-new-mode="0" href="${freshHref(0, search, pathname)}">🏛 直接出任二十周主线市长<small>二十周标准局 · 四港区三幕建设与《摇篮协议》公投</small></a>`
  );
}

export function renderModeMenu(
  storage: Storage | null | undefined =
    typeof localStorage !== "undefined" ? localStorage : null,
): string {
  const demo = isDemoEdition();
  const { items } = inspectVoyages(storage);
  if (demo) {
    return (
      `<small>PORTSIM　/　免费试玩序章 DEMO</small><h2>模式一览</h2><p>当前为免费试玩序章，可完整游玩《临湾港的六周》；其余模式在完整版中解锁。</p>` +
      items
        .map((v) =>
          v.mode === -1
            ? `<a class="sail" href="${modeHref(v.mode)}">▶ ${v.name}<small>${v.tag} · ${v.scale} · ${v.badge}</small></a>`
            : `<div class="sail sail-locked" data-demo-locked="1">🔒 ${v.name}<span>完整版</span><small>${v.tag} · ${v.scale} · ${v.summary}</small></div>`,
        )
        .join("") +
      renderDemoLockedModesCard() +
      `<a class="home-return" data-home-return href="${modeHref(null)}">⌂ 返回主菜单</a>`
    );
  }
  // Keep exact 6 <a class="sail"> elements in order [-1, 0, 1, 2, 3, 4] for E2E compatibility.
  return (
    `<small>PORTSIM　/　临湾市</small><h2>选择模式</h2><p>各模式独立存档，点击即可出发或续玩。</p>` +
    items
      .map(
        (v) =>
          `<a class="sail" href="${modeHref(v.mode)}">${v.name}<small>${v.tag} · ${v.scale} · ${v.badge}</small></a>`,
      )
      .join("") +
    `<button type="button" class="save-transfer-entry" data-id="saveTransfer" data-cmd="saveTransfer">💾 存档备份与跨端续玩</button>` +
    `<a class="home-return" data-home-return href="${modeHref(null)}">⌂ 返回主菜单</a>`
  );
}
