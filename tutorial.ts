import { BANNERS } from "./banners.ts";
import { home, near, port, read, type State } from "./game.ts";
import { modeHref } from "./home.ts";
import { PORTRAITS, householdAvatarPair } from "./portraits.ts";
import type { City } from "./society.ts";
import {
  WELCOME_VOICE_CLIP,
  WELCOME_VOICE_ID,
  oralStoryCueAt,
  renderCastVoiceButton,
  renderWelcomeVoiceButton,
} from "./voices.ts";

export const TUTORIAL_STORAGE_KEY = "portsim-tutorial-v1";

export type TutorialScope = "prologue" | "standard";

export interface TutorialPrefs {
  skipPrologue?: boolean;
  skipStandard?: boolean;
}

export interface CoachStep {
  badge: string;
  title: string;
  body: string;
  targetId?: string;
  tile?: number;
}

function defaultStorage(): Storage | null {
  return typeof localStorage !== "undefined" ? localStorage : null;
}

function readPrefs(storage: Storage | null | undefined = defaultStorage()): TutorialPrefs {
  try {
    const raw = storage?.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as TutorialPrefs;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function isTutorialSkipped(
  scope: TutorialScope,
  storage: Storage | null | undefined = defaultStorage(),
): boolean {
  const prefs = readPrefs(storage);
  return scope === "prologue" ? !!prefs.skipPrologue : !!prefs.skipStandard;
}

export function setTutorialSkipped(
  scope: TutorialScope,
  skipped: boolean,
  storage: Storage | null | undefined = defaultStorage(),
): void {
  try {
    const next = readPrefs(storage);
    if (scope === "prologue") next.skipPrologue = skipped;
    else next.skipStandard = skipped;
    storage?.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function tutorialHref(
  targetMode: number,
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
): string {
  const q = new URLSearchParams(search);
  q.set("mode", String(targetMode));
  q.set("guide", "1");
  const qs = q.toString();
  if (qs) return "?" + qs;
  const leaf = pathname.split("/").pop();
  return leaf || "./";
}

function renderOralLiveStrip(
  active: boolean,
  voiceProgress: number,
  includeTranscriptDetails: boolean,
): string {
  const pct = Math.round(Math.max(4, Math.min(100, voiceProgress * 100)));
  const liveHtml = active
    ? `<div class="oral-live"><div class="oral-bar"><i data-oral-bar style="width:${pct}%"></i></div><p class="oral-story-sub" data-oral-sub>${oralStoryCueAt(voiceProgress)}</p></div>`
    : "";
  const transcriptHtml = includeTranscriptDetails
    ? `<details class="oral-transcript"><summary>📄 静音或不方便听？展开口述文字稿</summary><p>${WELCOME_VOICE_CLIP.transcript}</p></details>`
    : "";
  return liveHtml + transcriptHtml;
}

export function renderHomeBriefing(
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
  activeVoiceId = -1,
  voiceProgress = 0,
): string {
  const active = activeVoiceId === WELCOME_VOICE_ID;
  return (
    `<div class="home-brief">` +
    `<div class="home-brief-head">` +
    `<span class="home-role-pill">你的身份 · 临湾市执政官</span>` +
    `<button type="button" class="home-guide-btn" data-home-act="guide">📖 图解指南</button>` +
    `</div>` +
    `<div class="home-oral-row">` +
    `<img class="oral-avatar" src="${PORTRAITS.lin}" alt="林岚" decoding="async">` +
    `<button type="button" class="home-oral-btn${active ? " dark" : ""}" data-home-act="storyVoice">` +
    `<b>${active ? "⏹ 停止背景口述" : "🔊 听林岚口述故事背景"}（${WELCOME_VOICE_CLIP.durationSec.toFixed(0)}s）</b>` +
    `<small>${active ? "正在口述临湾港背景 · 再点一下停止" : "不用读长文 · 点一下边看海港边听故事"}</small>` +
    `</button>` +
    `</div>` +
    renderOralLiveStrip(active, voiceProgress, false) +
    `<div class="home-mandate-line"><span>📦 达成海运装运指标</span><b>＋</b><span>🏮 留住至少 3 家亮灯的早餐铺</span></div>` +
    `<div class="home-steps">` +
    `<span><b>① 选地</b>点 ＋ 空地日建 1 次</span>` +
    `<span><b>② 调配</b>保余电与算力够用</span>` +
    `<span><b>③ 日结</b>结束今天看街坊变化</span>` +
    `</div>` +
    `<a class="home-tutorial-cta" data-home-tutorial="1" href="${tutorialHref(-1, search, pathname)}">` +
    `<span>🎓 <b>第一次玩？进入 5 分钟手把手教学序章</b><small>单港区 12 格 · 全程高亮指引选址、调度与双路线取舍</small></span>` +
    `<em>开始教学 ›</em>` +
    `</a>` +
    `</div>`
  );
}

export function renderStandardIntroBriefing(
  activeVoiceId = -1,
  voiceProgress = 0,
): string {
  const active = activeVoiceId === WELCOME_VOICE_ID;
  return (
    `<img class="story-banner" src="${BANNERS.event0_ferry}" alt="临湾港清晨渡口与码头" decoding="async">` +
    `<div class="oral-story-card">` +
    renderWelcomeVoiceButton("cmd", activeVoiceId) +
    renderOralLiveStrip(active, voiceProgress, true) +
    `</div>` +
    `<div class="intro-mandate">` +
    `<div><b>📦 二十日委托</b><span>累计装运 ≥ 320 批，且期末保住 ≥ 3 家早餐铺</span></div>` +
    `<div><b>⚡ 四区日建</b><span>四区共享资金电算、同区算邻接 · 点空地「＋」日建 1 次</span></div>` +
    `<div><b>🗳 终局考验</b><span>第 20 天六类市民按历日意愿票决《摇篮协议》</span></div>` +
    `</div>`
  );
}

function renderGuideModesDetails(): string {
  const rows = [
    ["临湾港的六天", "新手首选 · 5 分钟", "12 格海湾带教，快速体验选址邻接、热浪调度与夜班取舍", tutorialHref(-1)],
    ["二十日标准局", "完整主线 · 20 天", "四区 48 格建设、法典、灾害预警、三户账本、危机取证与公投", tutorialHref(0)],
    ["云端断供", "专题挑战 · 8 天", "外城公共云第 5 天中断前，建成医院独立算力或取得离线模型", modeHref(1)],
    ["就业转型", "专题挑战 · 8 天", "自动化升级浪潮下同时守住居民收入 ≥ 85 与 4 家营业老店", modeHref(2)],
    ["四城战役", "长线远航 · 4 章", "临湾市 → 北辰城 → 星河洲 → 晴沙港连续四章 × 10 天委托", modeHref(3)],
    ["自由沙盒", "无限天数 · 造城", "1800 初始资金、可无限补款与开关全部科技，无强制公投", modeHref(4)],
  ];
  return (
    `<details class="guide-modes">` +
    `<summary class="guide-modes-summary"><span>🧭 六种航程怎么选？</span><small>模式对比</small></summary>` +
    `<div class="guide-modes-list">` +
    rows
      .map(
        ([name, tag, desc, href]) =>
          `<a class="guide-mode-item" href="${href}">` +
          `<div class="guide-mode-top"><b>${name}</b><span>${tag}</span></div>` +
          `<p>${desc}</p>` +
          `</a>`,
      )
      .join("") +
    `</div>` +
    `</details>`
  );
}

export function renderWorldGuideModal(
  context: "home" | "prologue" | "standard",
  storage: Storage | null | undefined = defaultStorage(),
  activeVoiceId = -1,
  voiceProgress = 0,
): string {
  const skipped =
    context === "prologue"
      ? isTutorialSkipped("prologue", storage)
      : context === "standard"
        ? isTutorialSkipped("standard", storage)
        : false;
  const attr: "id" | "cmd" = context === "standard" ? "cmd" : "id";
  const welcomeActive = activeVoiceId === WELCOME_VOICE_ID;

  const cast = [
    ["老周与女儿小满", "旧港 · 码头工人", "无人码头会撤掉夜班，决定他能否转岗维修。"],
    ["阿棠与母亲唐姨", "南岸 · 早餐铺老板", "靠早班与住户客流撑起小店，守住 3 家灯火。"],
    ["林岚与父亲林伯", "东堤 · 电力工程师", "守着电网与医疗备份，带你核查云端停机真相。"],
  ];

  const ctaHtml =
    context === "home"
      ? `<a class="home-return primary-return" data-guide-start="-1" href="${tutorialHref(-1)}">🎓 我是新手 · 开始 5 分钟带教序章（推荐） ›</a>` +
        `<a class="home-return" data-guide-start="0" href="${tutorialHref(0)}">🏛 直接进入二十日标准局（含首日执政引导） ›</a>`
      : context === "prologue" && skipped
        ? `<button type="button" data-id="restartTutorial" class="primary">🎓 重新开启底部步骤引导</button>`
        : context === "standard" && skipped
          ? `<button type="button" data-cmd="restartTutorial" class="primary">🎓 重新开启底部执政引导</button>`
          : "";

  return (
    `<div class="world-guide">` +
    `<small>潮汐：临湾港　/　世界观与新手指南</small>` +
    `<h2 class="guide-title" tabindex="-1" autofocus>临湾港：故事背景与执政指南</h2>` +
    `<img class="story-banner" src="${BANNERS.event0_ferry}" alt="临湾港清晨渡口与码头" decoding="async">` +
    `<div class="oral-story-card">` +
    renderWelcomeVoiceButton(attr, activeVoiceId) +
    renderOralLiveStrip(welcomeActive, voiceProgress, true) +
    `</div>` +
    `<h3>一、三句话看懂背景与底线</h3>` +
    `<div class="guide-tldr">` +
    `<div><b>🌊 算力浪潮</b><span>无人码头让货运翻倍，也会撤夜班、冷落早餐街</span></div>` +
    `<div><b>🎯 过关底线</b><span>装运达标（序章 ≥82 / 主线 ≥320 批）＋ 留住 ≥3 家店</span></div>` +
    `<div><b>🗳 终局公投</b><span>第 20 天《摇篮协议》公投：是否交出能源由 AI 托管</span></div>` +
    `</div>` +
    `<h3>二、顶栏四大指标一眼看懂</h3>` +
    `<div class="guide-metrics">` +
    `<div><b>● 资金</b><small>建设与政策支出；日结前撤销全退。</small></div>` +
    `<div><b>ϟ 余电</b><small>设施耗电；负值无法日结，先暂停或升级。</small></div>` +
    `<div><b>▣ 算力</b><small>算力站产出，供无人码头、科技与配额。</small></div>` +
    `<div><b>♥ 民意与早餐铺</b><small>邻住宅 +1 店；无人码头首开 −2 店。</small></div>` +
    `</div>` +
    `<h3>三、每日三步循环怎么玩？</h3>` +
    `<ol class="guide-loop">` +
    `<li><b>选地建设</b>：每天最多 1 座，点 <b>＋</b> 看同区上下左右加成。</li>` +
    `<li><b>调配供给</b>：保证余电与算力不为负，按需调整法典。</li>` +
    `<li><b>结束今天</b>：货轮出港落账，观察清晨街坊与店面变化。</li>` +
    `</ol>` +
    `<h3>四、三户街坊与原声自述</h3>` +
    `<div class="guide-cast">` +
    cast
      .map(
        ([who, job, desc], i) =>
          `<div class="guide-cast-row">${householdAvatarPair(i)}<div><b>${who}</b><small>${job}</small><p>${desc}</p>${renderCastVoiceButton(i, attr, activeVoiceId)}</div></div>`,
      )
      .join("") +
    `</div>` +
    renderGuideModesDetails() +
    ctaHtml +
    `</div>`
  );
}

export function computePrologueCoachStep(
  s: State,
  sel: number,
  kind: number,
  target: number,
): CoachStep | null {
  if (s.day > 6) return null;
  const r = read(s);
  const bad = r.watts < 0 || r.cpu < 0;

  if (s.day === 1) {
    if (s.action < 0 && sel < 0) {
      return {
        badge: "新手引导 1/5",
        title: "先选港边空地，预览首座「边缘算力站」",
        body: `双目标：6 天运满 ${target} 批 + 保住 ≥3 家早餐铺。点下方高亮的「试选港边」（或地图发光的 ＋），看看邻港 +3 批/天的加成。`,
        targetId: "suggest",
        tile: 6,
      };
    }
    if (s.action < 0 && sel >= 0) {
      const both = sel === 9 || (near(sel, port) && near(sel, home));
      const detail = both && kind === 0
        ? "旧码头双邻接可同时 +3 批/天、+1 家店，但需另付 120 加固费（共 220）。"
        : kind === 0 && near(sel, port)
          ? "这里紧邻港口：每日 +3 批（10 → 13 批），余电 20 → 8，并产出 12 算力。"
          : near(sel, home)
            ? "这里紧邻住宅：可多养活 +1 家早餐铺。"
            : "此处无邻接奖励，可换选港口或住宅旁的 ＋。";
      return {
        badge: "新手引导 2/5",
        title: "核对邻接收益与耗电，确认建设",
        body: `${detail} 确认无误后点击「确认建设」。`,
        targetId: "build",
      };
    }
    return {
      badge: "新手引导 3/5",
      title: "每天限建 1 次，点「结束今天」日结",
      body: "今日已安排妥当。日结前随时可点「撤销」全额退款；准备好了就点「结束今天」发船并领取 +40 资金。",
      targetId: "next",
    };
  }

  if (s.day === 2) {
    if (s.action < 0 && sel < 0) {
      return {
        badge: "新手引导 4/5",
        title: "两条路线分岔：保夜班还是建无人码头？",
        body: "第 4 天热浪会扣 12 电。点「电站升级」（+12 电）稳保夜班与 4 家早餐铺（新手首选）；点「无人码头」（占 8 算力、+5 批/天）但首次开机日结将永久撤掉夜班、少 2 家店。",
        targetId: "k3",
      };
    }
    if (s.action < 0 && sel >= 0) {
      return {
        badge: "新手引导 4/5",
        title: "确认今日方案，或改选另一条路线",
        body: "对比上方资金与余电变化，确认后点击「确认建设」锁定今日工程。",
        targetId: "build",
      };
    }
    return {
      badge: "新手引导 4/5",
      title: "第 2 天已安排，结束今天迎接技术突破",
      body:
        s.action === 2 && !s.lost && !s.off[2]
          ? "提醒：无人码头今晚开机结算会永久撤掉夜班（−2 家店）；若想保留夜班，现在仍可「撤销」。"
          : "点「结束今天」推进到第 3 天，你将解锁三选一技术突破。",
      targetId: "next",
    };
  }

  if (s.day === 3) {
    if (s.sites[2] >= 0 && s.sites[1] < 0 && s.action < 0) {
      return {
        badge: "新手引导 5/5",
        title: "无人码头撤了夜班，快在住宅旁建「街区集市」！",
        body:
          sel >= 0
            ? "确认在住宅旁建起集市，把早餐铺从 2 家拉回 3 家保住底线。"
            : "夜班撤掉后早餐铺只剩 2 家。先点「街区集市」，再选住宅旁发光的 ＋（4 号地）补回 1 家店。",
        targetId: sel >= 0 ? "build" : "k1",
        tile: sel >= 0 ? undefined : 4,
      };
    }
    return {
      badge: "新手引导 5/5",
      title: "运力与供电成型，推进日程检验布局",
      body: `留意左上进度：累计 ${s.total}/${target} 批、早餐铺 ${r.stores}/3 家。准备好了就点「结束今天」，明天第 4 天将迎来热浪（−12 电）。`,
      targetId: "next",
    };
  }

  if (s.day === 4) {
    if (bad) {
      return {
        badge: "新手引导 5/5",
        title: "热浪供电 −12！点「⚠ 处理超载」暂停设施",
        body: "余电或算力为负时无法结算。点「⚠ 处理超载」打开运行调度，临时暂停 1 座耗电设施（如街区集市）度过热浪。",
        targetId: "manage",
      };
    }
    return {
      badge: "新手引导 5/5",
      title: "顺利扛过热浪，继续冲刺第 6 天！",
      body: "当前电力与算力均为正。点击「结束今天」，明天第 5 天供电就会恢复。",
      targetId: "next",
    };
  }

  if (s.off.some(Boolean)) {
    return {
      badge: "新手引导 5/5",
      title: "供电已恢复，记得重启暂停的设施！",
      body: "热浪期间暂停的设施不会自动重启。点「运行调度 ›」手动恢复运行，才能守住装运和早餐铺。",
      targetId: "manage",
    };
  }

  return {
    badge: "新手引导 5/5",
    title: "最后冲刺：确认累计批数与 3 家早餐铺达标！",
    body: `当前累计 ${s.total}/${target} 批、营业 ${r.stores}/3 家。完成第 6 天结算后，还能体验六日平行回放与战报分享！`,
    targetId: "next",
  };
}

export function computeStandardCoachStep(
  c: City,
  area: number,
  selected: number,
  hasTech: boolean,
  isBlocked: boolean,
): CoachStep | null {
  if (c.day > 4 || c.final >= 0) return null;

  if (c.day === 1) {
    if (c.used === -1) {
      return {
        badge: "执政引导 1/4",
        title: "选空地建首座「算力站」（或看规划建议）",
        body: "四个港区共享资金、电力与算力，邻接仅限本区。点发光的 ＋（6 号地）预览建设，或点「规划建议」一键看推荐选址。",
        targetId: "guide",
        tile: area === 0 && selected < 0 ? 6 : undefined,
      };
    }
    return {
      badge: "执政引导 2/4",
      title: "今日建设已就位，可逛「市民」或点「结束今天」",
      body: "结算前可点「撤销建设」全额退款。也可以点「市民」认识老周、阿棠和林岚三户账本，再点「结束今天」进入第 2 天。",
      targetId: "next",
    };
  }

  if (c.day === 2) {
    if (c.used === -1) {
      return {
        badge: "执政引导 3/4",
        title: "切换四港区查地形加成，备战第 4 天用电高峰（−12 电）",
        body: "点「图层」切换「地形」可查看河岸省电、沙湾加消费、桥头加装运的特殊地块，选一处合适空地继续建设。",
        targetId: "layers",
      };
    }
    return {
      badge: "执政引导 3/4",
      title: "点「预警」可看台风洪水损失预测，结束第 2 天",
      body: "港湾气象台会提前预告台风、洪水、干旱与过热损失。安排妥当后点「结束今天」推进日程。",
      targetId: "next",
    };
  }

  if (hasTech) {
    return {
      badge: "执政引导 4/4",
      title: "科研已满！点击右下「技术突破」三选一",
      body: "永久科技能明显缓解供电或算力瓶颈，点右下角高亮按钮挑选本局首项技术。",
      targetId: "next",
    };
  }
  if (isBlocked) {
    return {
      badge: "执政引导 4/4",
      title: "供电或算力超载！点「调整供给」暂停部分设施",
      body: "余电、算力或日终资金不足时无法结算，点「调整供给」进入调度或法典平衡收支。",
      targetId: "next",
    };
  }
  return {
    badge: "执政引导 4/4",
    title: "善用「调度 / 法典 / 外交」，冲刺 20 日 320 批与公投",
    body: "第 8、11、14、17 天将触发危机取证与听证请愿，第 20 天迎来《摇篮协议》公投。祝你执政顺利！",
    targetId: "next",
  };
}

export function renderCoachCard(
  step: CoachStep,
  attr: "id" | "cmd",
  activeVoiceId = -1,
  voiceProgress = 0,
): string {
  const active = activeVoiceId === WELCOME_VOICE_ID;
  return (
    `<div class="tutorial-coach" role="region" aria-label="新手教学引导">` +
    `<div class="tutorial-coach-top">` +
    `<span class="tutorial-badge">${step.badge}</span>` +
    `<div class="tutorial-coach-btns">` +
    `<button type="button" data-${attr}="coachStory" class="${active ? "coach-voice-on" : ""}">${active ? "⏹ 停止" : "🔊 听背景"}</button>` +
    `<button type="button" data-${attr}="worldGuide">？指南</button>` +
    `<button type="button" data-${attr}="skipTutorial" aria-label="收起教学引导">收起 ×</button>` +
    `</div>` +
    `</div>` +
    `<strong>${step.title}</strong>` +
    `<p>${step.body}</p>` +
    (active
      ? `<p class="oral-story-sub coach-oral-sub" data-oral-sub>${oralStoryCueAt(voiceProgress)}</p>`
      : "") +
    `</div>`
  );
}
