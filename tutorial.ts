import { INTRO_HERO_BANNER } from "./banners.ts";
import {
  build, commissionMet, dispatchOptions, home, names, near, port, read,
  supplyShortage, tiles, type State,
} from "./game.ts";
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
export const PROLOGUE_GRAD_KEY = "portsim-prologue-grad-v1";

export type PrologueRoute = "night_shift" | "unmanned_port";

export interface PrologueGradRecord {
  won: boolean;
  route: PrologueRoute;
  cargo: number;
  stores: number;
  tech: number;
  mood: number;
}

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

export function newGameHref(
  targetMode: number,
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
): string {
  const q = new URLSearchParams(search);
  q.set("mode", String(targetMode));
  q.set("guide", "1");
  q.set("intro", "1");
  const qs = q.toString();
  if (qs) return "?" + qs;
  const leaf = pathname.split("/").pop();
  return leaf || "./";
}

export function freshHref(
  targetMode: number,
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
): string {
  const q = new URLSearchParams(search);
  q.set("mode", String(targetMode));
  q.set("guide", "1");
  q.set("fresh", "1");
  const qs = q.toString();
  if (qs) return "?" + qs;
  const leaf = pathname.split("/").pop();
  return leaf || "./";
}

export function promotionHref(
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "",
): string {
  const q = new URLSearchParams(search);
  q.delete("fresh");
  q.delete("intro");
  q.set("mode", "0");
  q.set("guide", "1");
  q.set("promo", "1");
  const qs = q.toString();
  if (qs) return "?" + qs;
  const leaf = pathname.split("/").pop();
  return leaf || "./";
}

export function recordPrologueGraduation(
  s: State,
  target = 82,
  storage: Storage | null | undefined = defaultStorage(),
): PrologueGradRecord {
  const r = read(s);
  const rec: PrologueGradRecord = {
    won: s.total >= target && r.stores >= 3,
    route: r.lost ? "unmanned_port" : "night_shift",
    cargo: s.total,
    stores: r.stores,
    tech: s.tech,
    mood: r.mood,
  };
  try {
    storage?.setItem(PROLOGUE_GRAD_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
  return rec;
}

export function loadPrologueGraduation(
  storage: Storage | null | undefined = defaultStorage(),
): PrologueGradRecord | null {
  try {
    const raw = storage?.getItem(PROLOGUE_GRAD_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<PrologueGradRecord>;
    if (
      !p ||
      (p.route !== "night_shift" && p.route !== "unmanned_port") ||
      typeof p.cargo !== "number" ||
      typeof p.stores !== "number"
    )
      return null;
    return {
      won: Boolean(p.won),
      route: p.route,
      cargo: p.cargo,
      stores: p.stores,
      tech: typeof p.tech === "number" ? p.tech : -1,
      mood: typeof p.mood === "number" ? p.mood : 60,
    };
  } catch {
    return null;
  }
}

export function renderStandardPromotionBriefing(
  grad: PrologueGradRecord,
  _activeVoiceId = -1,
  _voiceProgress = 0,
): string {
  const unmanned = grad.route === "unmanned_port";
  const routeLabel = unmanned ? "无人码头高产线" : "有人夜班烟火线";
  const ribbonHead = grad.won ? "🎖 六周试用期圆满达成" : "📋 六周试运行结项";
  const echoes: [string, string, string, string][] = unmanned
    ? [
        [
          PORTRAITS.zhou,
          "老周",
          "旧港 · 码头工人",
          `试运行时你在旧港上了无人码头，运出 ${grad.cargo} 箱货。正式排班表上，我又回到夜班。下回机器来之前，能先教我修它吗？`,
        ],
        [
          PORTRAITS.tang,
          "阿棠",
          "南岸 · 早餐铺老板",
          grad.stores < 3
            ? `试运行最后一天，街上只剩 ${grad.stores} 家店。小满在我的卷帘门上画了只兔子。这次，我想让她吃到热的。`
            : `试运行最后一天，街上还有 ${grad.stores} 家店。我的第三扇门开着，老周那桌却空了。今早，我又在那儿摆了两碗咸豆浆。`,
        ],
        [
          PORTRAITS.lin,
          "林岚",
          "东堤 · 电力工程师",
          "四个港区现在共用电网。等台风上岸，港口和街坊抢电的时候，记得来调度室找我。",
        ],
      ]
    : [
        [
          PORTRAITS.zhou,
          "老周",
          "旧港 · 码头工人",
          `这六周你没撤掉夜班，我每天下班还能顺路买一只兔子包。全城四区扩建后，如果机器迟早要来，记得先给我们铺条路。`,
        ],
        [
          PORTRAITS.tang,
          "阿棠",
          "南岸 · 早餐铺老板",
          `旧港 ${grad.stores} 家铺子的灯一直亮着，街坊们都听说新市长肯先看人再看账。这二十周，我们也会站在街口陪你算账。`,
        ],
        [
          PORTRAITS.lin,
          "林岚",
          "东堤 · 电力工程师",
          `六周稳住了 ${grad.cargo} 箱货运，但更大负荷就在前面。接下来四港区共享电网、算力与《摇篮协议》公投，随时点顶栏数字查明细。`,
        ],
      ];
  return (
    `<div class="promo-ribbon">` +
    `<b>${ribbonHead}</b>` +
    `<span>旧港实绩：${grad.cargo} 箱 · ${grad.stores} 家店 · ${routeLabel}</span>` +
    `<span>标准局独立开局。保留试运行成绩，设施与排班重新安排。</span>` +
    `</div>` +
    `<div class="promo-echoes">` +
    echoes
      .map(
        ([src, name, role, quote]) =>
          `<div class="promo-echo-row">` +
          `<img class="promo-avatar" src="${src}" alt="${name}" decoding="async">` +
          `<div><b>${name}</b><small>${role}</small><p>“${quote}”</p></div>` +
          `</div>`,
      )
      .join("") +
    `</div>` +
    `<div class="intro-mandate promo-delta">` +
    `<div><b>🗺 正式出任临湾市市长 · 四港区统筹</b><span>旧港 · 学园湾 · 南岸 · 东堤共享资金、余电与算力，随时点顶栏数字查明细与一键启停设施</span></div>` +
    `<div><b>🗳 三幕倒计时与第 20 周《摇篮协议》公投</b><span>经历「潮起 · 暗涌 · 终局」三幕危机；备齐双独立电网＋《退出权》法典可解锁「分区共存」</span></div>` +
    `</div>`
  );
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
  _search: string = typeof location !== "undefined" ? location.search : "",
  _pathname: string = typeof location !== "undefined" ? location.pathname : "",
  activeVoiceId = -1,
  voiceProgress = 0,
): string {
  const active = activeVoiceId === WELCOME_VOICE_ID;
  return (
    `<div class="home-brief">` +
    `<div class="home-oral-row">` +
    `<img class="oral-avatar" src="${PORTRAITS.lin}" alt="林岚" decoding="async">` +
    `<button type="button" class="home-oral-btn${active ? " dark" : ""}" data-home-act="storyVoice">` +
    `<b>${active ? "⏹ 停止背景口述" : "🔊 听林岚口述故事背景"}（${WELCOME_VOICE_CLIP.durationSec.toFixed(0)}s）</b>` +
    `</button>` +
    `</div>` +
    renderOralLiveStrip(active, voiceProgress, false) +
    `</div>`
  );
}

function renderIntroStoryLead(): string {
  return (
    `<div class="intro-story">` +
    `<p>二十周后，临湾市将公投表决<b>《摇篮协议》</b>——是否交出全城 98% 能源电网，由超级 AI 永久托管人类生活。清晨五点半，<b>无人码头</b>与外城算力已抵达岸线：货运效率将翻倍，但港工<b>老周</b>上了半辈子的夜班将被撤掉，<b>阿棠</b>那条亮灯的早餐街也可能随之熄灭。</p>` +
    `<p><b>你临危出任临湾港市长</b>：既要装满远洋货轮证明这座城养得活自己，也要守住老街灯火证明发展没有把普通人清出街区。</p>` +
    `</div>`
  );
}

export function renderPrologueIntroBriefing(
  target = 82,
  _activeVoiceId = -1,
  _voiceProgress = 0,
): string {
  return (
    `<small>潮汐：临湾港　/　序幕 · 风暴前夜的旧港试运行</small>` +
    `<h2 class="guide-title" tabindex="-1" autofocus>出任临湾港市长 · 故事背景</h2>` +
    `<img class="story-banner intro-hero" src="${INTRO_HERO_BANNER}" alt="清晨阿棠早餐铺窗口递给下夜班老周热兔子包" decoding="async">` +
    renderIntroStoryLead() +
    `<div class="intro-mandate">` +
    `<div><b>🎯 六周试运行使命（两大底线）</b><span>海港复兴：累计装运 ≥ ${target} 箱（每周固定拨款 +40） ｜ 老街留灯：第 6 周保住 ≥ 3 家早餐铺（就业与民生晴雨表）</span></div>` +
    `<div><b>⏳ 通往二十周终局大考</b><span>每周限建 1 座（周结前可全额撤销）；试运行期满将正式接管全城四港区，迎战《摇篮协议》公投</span></div>` +
    `</div>`
  );
}

export function renderStandardIntroBriefing(
  _activeVoiceId = -1,
  _voiceProgress = 0,
): string {
  return (
    `<img class="story-banner intro-hero" src="${INTRO_HERO_BANNER}" alt="清晨阿棠早餐铺窗口递给下夜班老周热兔子包" decoding="async">` +
    renderIntroStoryLead() +
    `<div class="intro-mandate">` +
    `<div><b>🎯 市长二十周委托（人类自治答卷）</b><span>海港复兴：装运 ≥ 320 箱（1 箱 = 10 产值，转化税收与工资） ｜ 老街留灯：期末保住 ≥ 3 家早餐铺（反映就业与居民收入）</span></div>` +
    `<div><b>🗳 三幕推进与《摇篮协议》终局公投</b><span>经历「潮起 · 暗涌 · 终局」三幕危机；备齐 2 座独立电网＋《退出权》法典可解锁「双电网分区共存」</span></div>` +
    `</div>`
  );
}

function renderGuideModesDetails(): string {
  const rows = [
    ["临湾港的六周", "新手首选 · 5 分钟", "12 格海湾带教，快速体验选址邻接、热浪调度与夜班取舍", tutorialHref(-1)],
    ["二十周标准局", "完整主线 · 20 周", "四区 48 格建设、法典、灾害预警、三户账本、危机取证与公投", tutorialHref(0)],
    ["云端断供", "专题挑战 · 8 周", "外城公共云第 5 周中断前，建成医院独立算力或取得离线模型", modeHref(1)],
    ["就业转型", "专题挑战 · 8 周", "自动化升级浪潮下同时守住居民收入 ≥ 85 与 4 家营业老店", modeHref(2)],
    ["四城战役", "长线远航 · 4 章", "临湾市 → 北辰城 → 星河洲 → 晴沙港连续四章 × 10 周委托", modeHref(3)],
    ["自由沙盒", "无限周数 · 造城", "1800 初始资金、可无限补款与开关全部科技，无强制公投", modeHref(4)],
  ];
  return (
    `<details class="guide-modes">` +
    `<summary class="guide-modes-summary"><span>🧭 六种模式怎么选？</span><small>模式对比</small></summary>` +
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
  _voiceProgress = 0,
): string {
  const skipped =
    context === "prologue"
      ? isTutorialSkipped("prologue", storage)
      : context === "standard"
        ? isTutorialSkipped("standard", storage)
        : false;
  const attr: "id" | "cmd" = context === "standard" ? "cmd" : "id";

  const cast = [
    ["老周与女儿小满", "旧港 · 码头工人", "无人码头会撤掉夜班，决定他能否转岗维修。"],
    ["阿棠与母亲唐姨", "南岸 · 早餐铺老板", "靠早班与住户客流撑起小店，守住 3 家灯火。"],
    ["林岚与父亲林伯", "东堤 · 电力工程师", "守着电网与医疗备份，带你核查云端停机真相。"],
  ];

  const ctaHtml =
    context === "home"
      ? `<a class="home-return primary-return" data-guide-start="-1" href="${tutorialHref(-1)}">🎓 我是新手 · 开始 5 分钟带教序章（推荐） ›</a>` +
        `<a class="home-return" data-guide-start="0" href="${tutorialHref(0)}">🏛 直接进入二十周标准局（含首周市长引导） ›</a>`
      : context === "prologue" && skipped
        ? `<button type="button" data-id="restartTutorial" class="primary">🎓 重新开启底部步骤引导</button>`
        : context === "standard" && skipped
          ? `<button type="button" data-cmd="restartTutorial" class="primary">🎓 重新开启底部市长引导</button>`
          : "";

  return (
    `<div class="world-guide">` +
    `<small>潮汐：临湾港　/　世界观与新手指南</small>` +
    `<h2 class="guide-title" tabindex="-1" autofocus>临湾港：故事背景与市长指南</h2>` +
    `<img class="story-banner intro-hero" src="${INTRO_HERO_BANNER}" alt="清晨阿棠早餐铺窗口递给下夜班老周热兔子包" decoding="async">` +
    `<h3>一、三句话看懂背景与底线</h3>` +
    `<div class="guide-tldr">` +
    `<div><b>🌑 时代大考</b><span>二十周后《摇篮协议》公投：是否交出 98% 电网由 AI 永久托管</span></div>` +
    `<div><b>🎯 市长底线</b><span>海港复兴（序章 ≥82 / 主线 ≥320 箱，创造港务产值）＋ 老街留灯（≥3 家店，就业与民生温度计）</span></div>` +
    `<div><b>⚡ 终局出路</b><span>批准托管、否决留守，或建双独立电网＋退出权开启「分区共存」</span></div>` +
    `</div>` +
    `<h3>二、顶栏四大指标一眼看懂</h3>` +
    `<div class="guide-metrics">` +
    `<div><b>● 资金</b><small>建设与政策支出；周结前撤销全退。</small></div>` +
    `<div><b>ϟ 余电</b><small>设施耗电；负值无法周结，先暂停或升级。</small></div>` +
    `<div><b>▣ 算力</b><small>算力站产出，供无人码头、科技与配额。</small></div>` +
    `<div><b>♥ 民意与老街留灯</b><small>就业与消费晴雨表：撤夜班 −2 店，增收/集市 +1 店。</small></div>` +
    `</div>` +
    `<h3>三、每周三步循环怎么玩？</h3>` +
    `<ol class="guide-loop">` +
    `<li><b>选地建设</b>：每周最多 1 座，点 <b>＋</b> 看同区上下左右加成。</li>` +
    `<li><b>调配供给</b>：保证余电与算力不为负，按需调整法典。</li>` +
    `<li><b>结束本周</b>：货轮出港落账，观察清晨街坊与店面变化。</li>` +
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
    `<h3>五、触控、快捷键与跨端备份</h3>` +
    `<p class="guide-shortcuts">手机端支持双指捏合缩放港湾；桌面端支持 <b>1–4</b> 切港区/设施、<b>R</b> 旋转、<b>H</b> 回全景、<b>+/−</b> 缩放、<b>V</b> 观景、<b>L</b> 切图层、<b>Z</b> 撤销、<b>Space</b> 推进本周。暂停菜单提供语音字幕开关与 <code>PS1:</code> 离线存档备份。</p>` +
    renderGuideModesDetails() +
    ctaHtml +
    `</div>`
  );
}

// Evaluate at most 15 combinations. Stopping a power consumer can also
// remove the port's only CPU supply, so check both balances after each plan.
function dispatchAdvice(s: State, target?: number): string {
  const options = dispatchOptions(s);
  let best: string[] = [];
  for (let mask = 1; mask < 1 << options.length; mask++) {
    const changes = options.filter((_, bit) => mask & (1 << bit));
    if (best.length && changes.length >= best.length) continue;
    const off = s.off.slice();
    for (const { index } of changes) off[index] = !off[index];
    const r = read({ ...s, off });
    if (r.watts < 0 || r.cpu < 0) continue;
    if (target !== undefined && !commissionMet(s.total + r.cargo, r.stores, target)) continue;
    best = changes.map(({ index, name }) => (off[index] ? "暂停" : "恢复") + name);
  }
  return best.join("、");
}

function finalWeekStep(s: State, target: number, r: ReturnType<typeof read>): CoachStep {
  const total = s.total + r.cargo;
  const badge = "新手引导 5/5";
  const forecast = `预计 ${total}/${target} 箱 · ${r.stores}/3 店`;
  if (commissionMet(total, r.stores, target)) {
    return { badge, title: `👉 ${forecast} · 可达成`, body: "两项目标均已达标，可结束本周。", targetId: "next" };
  }
  const gap = [
    total < target ? `${target - total} 箱` : "",
    r.stores < 3 ? `${3 - r.stores} 家店` : "",
  ].filter(Boolean).join("、");
  const title = `👉 ${forecast} · 未达标`;
  const plan = dispatchAdvice(s, target);
  if (plan) {
    return { badge, title, body: `还差 ${gap}。在「运行调度」${plan}即可达标。`, targetId: "manage" };
  }
  if (s.action < 0) {
    for (const kind of [0, 1, 2]) {
      for (const tile of tiles.keys()) {
        const candidate = build(s, kind, tile);
        if (!candidate) continue;
        const next = read(candidate);
        if (next.watts >= 0 && next.cpu >= 0 && commissionMet(s.total + next.cargo, next.stores, target)) {
          const where = kind === 2 ? "港口" : `${tile + 1} 号地`;
          return { badge, title, body: `还差 ${gap}。在${where}建${names[kind]}即可达标。`, targetId: "k" + kind, tile };
        }
      }
    }
  }
  return { badge, title, body: `还差 ${gap}。可在结算后回放六周，比较不同路线。` };
}

export function computePrologueCoachStep(
  s: State,
  sel: number,
  kind: number,
  target: number,
): CoachStep | null {
  if (s.day > 6) return null;
  const r = read(s);
  const shortage = supplyShortage(r);
  if (shortage) {
    const heat = s.day === 4 && r.watts < 0 ? "热浪 · " : "";
    return {
      badge: "新手引导 5/5",
      title: `👉 ${heat}${shortage}，点「⚠ 处理超载」`,
      body: `${dispatchAdvice(s)}，即可平衡供给。`,
      targetId: "manage",
    };
  }
  if (s.day === 6) return finalWeekStep(s, target, r);

  if (s.day === 1) {
    if (s.action < 0 && sel < 0) {
      return {
        badge: "新手引导 1/5",
        title: "👉 第一步：点发光的「+3箱」空地（或「试选港边」）",
        body: "建在港口旁，每周多运 3 箱货。",
        targetId: "suggest",
        tile: 6,
      };
    }
    if (s.action < 0 && sel >= 0) {
      const both = sel === 9 || (near(sel, port) && near(sel, home));
      const detail = both && kind === 0
        ? "双邻接 +3 箱、+1 店，但另付 120 加固费（共 220）。"
        : kind === 0 && near(sel, port)
          ? "邻港加成：每周 10 → 13 箱，产 12 算力。"
          : near(sel, home)
            ? "邻宅加成：多开 +1 家早餐铺。"
            : "无邻接加成，可换选港口或住宅旁。";
      return {
        badge: "新手引导 2/5",
        title: "👉 点下方「确认建设」放下算力站",
        body: detail,
        targetId: "build",
      };
    }
    return {
      badge: "新手引导 3/5",
      title: "👉 每周建 1 次，点「结束本周」发船收钱",
      body: "周结前随时可点「撤销」全额退钱。",
      targetId: "next",
    };
  }

  if (s.day === 2) {
    if (s.action < 0 && sel < 0) {
      return {
        badge: "新手引导 4/5",
        title: "👉 第 2 周选路线：点「电站升级」最稳妥",
        body: "想冲高运量也可点港口建「无人码头」（+5 箱但裁撤夜班少 2 店）。",
        targetId: "k3",
      };
    }
    if (s.action < 0 && sel >= 0) {
      return {
        badge: "新手引导 4/5",
        title: "👉 点「确认建设」锁定本周工程",
        body: "确认余电与资金变化即可落子。",
        targetId: "build",
      };
    }
    return {
      badge: "新手引导 4/5",
      title: "👉 点「结束本周」，下周解锁三选一新科技",
      body:
        s.action === 2 && !s.lost && !s.off[2]
          ? "无人码头本周结算将撤夜班（−2 店），仍可撤销。"
          : "准备迎接第 3 周技术突破。",
      targetId: "next",
    };
  }

  if (s.day === 3) {
    if (r.lost && r.stores < 3 && s.sites[1] < 0 && s.action < 0 && build(s, 1, 4)) {
      return {
        badge: "新手引导 5/5",
        title: "👉 夜班撤了只剩 2 店！建座「街区集市」救客流",
        body:
          kind === 1 && near(sel, home) && build(s, 1, sel)
            ? "点「确认建设」把早餐铺拉回 3 家。"
            : "先点「街区集市」，再点住宅旁发光的「+1店」。",
        targetId: kind === 1 && near(sel, home) && build(s, 1, sel) ? "build" : "k1",
        tile: kind === 1 && near(sel, home) ? undefined : 4,
      };
    }
    return {
      badge: "新手引导 5/5",
      title: `👉 点「结束本周」推进（已运 ${s.total}/${target} 箱 · ${r.stores}/3 店）`,
      body: "留意下周第 4 周热浪（供电 −12）。",
      targetId: "next",
    };
  }

  if (s.day === 5 && !s.lost && s.sites[2] >= 0) {
    return {
      badge: "旧港 · 第五周",
      title: r.lost ? "周结后，老周的夜班将永久撤销" : "无人码头已停机，老周今晚照常上班",
      body: r.lost
        ? "周结前可停机保住夜班。以后街坊能让店重开，夜班不会恢复。"
        : "本周不加运。以后首次运行并结算，夜班仍会撤销。",
      targetId: "manage",
    };
  }
  if (s.day === 5 && s.off.some(Boolean)) {
    return {
      badge: "新手引导 5/5",
      title: "👉 供电恢复，点「运行调度」重启停机设施！",
      body: "停过的设施需手动恢复才能继续产出。",
      targetId: "manage",
    };
  }

  if (s.day === 5 && !s.lost && (sel < 0 || kind === 2)) {
    const dock = build(s, 2, port);
    if (dock) {
      const next = read(dock);
      return {
        badge: "旧港 · 第五周",
        title: "明早，老周还来取那八个肉包吗？",
        body: `本周留夜班 ${r.cargo} 箱 / ${r.stores} 店　开无人码头 ${next.cargo} 箱 / ${next.stores} 店`,
      };
    }
  }
  return {
    badge: "新手引导 5/5",
    title: `👉 点「结束本周」推进（已运 ${s.total}/${target} 箱 · ${r.stores}/3 店）`,
    body: `第 6 周末，累计装运至少 ${target} 箱且保住 3 家早餐铺才能达成委托。`,
    targetId: "next",
  };
}

export function computeStandardCoachStep(
  c: City,
  area: number,
  selected: number,
  hasTech: boolean,
  isBlocked: boolean,
  blockedReason = "",
): CoachStep | null {
  if (c.day > 4 || c.final >= 0) return null;

  if (c.day === 1) {
    if (c.used === -1) {
      return {
        badge: "市长引导 1/4",
        title: "👉 第一步：点港边发光的「＋」（或地图建议气泡）",
        body: "也可直接点下方「规划建议」一键预览首座算力站。",
        targetId: "guide",
        tile: area === 0 && selected < 0 ? 6 : undefined,
      };
    }
    return {
      badge: "市长引导 2/4",
      title: "👉 建好啦！点右下「结束本周 ›」进入第 2 周",
      body: "每周限建 1 座，结算前可随时撤销。",
      targetId: "next",
    };
  }

  if (c.day === 2) {
    if (c.used === -1) {
      return {
        badge: "市长引导 3/4",
        title: "👉 切上方港区或点「图层」看地形加成，再建 1 座",
        body: "河岸省电、沙湾旺店、桥头加运力。",
        targetId: "layers",
      };
    }
    return {
      badge: "市长引导 3/4",
      title: "👉 点「结束本周 ›」，下周解锁首项科技突破",
      body: "随时可点「预警」查看台风与洪水倒计时。",
      targetId: "next",
    };
  }

  if (hasTech) {
    return {
      badge: "市长引导 4/4",
      title: `👉 第 ${c.day} 周已到，点「技术突破」三选一`,
      body: "科技按周解锁，选定后永久生效。科研增加财政收入，降低技术人员托管意愿。",
      targetId: "next",
    };
  }
  if (isBlocked && blockedReason.includes("提案")) {
    return {
      badge: "市长引导 4/4",
      title: "👉 危机提案到案！点右下「本周提案」审阅裁决",
      body: "可先核查现场记录，满足电算或法典条件可解锁第三项破局方案。",
      targetId: "next",
    };
  }
  if (isBlocked && blockedReason.includes("预算")) {
    return {
      badge: "市长引导 4/4",
      title: "👉 预算超支！点「法典」或「外交」缩减周支出",
      body: "预计下周资金为负时无法结算，请先调整高支出项目。",
      targetId: "laws",
    };
  }
  if (isBlocked) {
    return {
      badge: "市长引导 4/4",
      title: "👉 供给不足！点右下「调整供给」平衡电力或算力",
      body: "暂停非急需设施或下调配额即可结算。",
      targetId: "next",
    };
  }
  return {
    badge: "市长引导 4/4",
    title: "👉 引导完成！跟着地图气泡与预警冲刺 320 箱",
    body: "第 20 周将迎来《摇篮协议》终局公投。",
    targetId: "next",
  };
}

export function renderCoachCard(
  step: CoachStep,
  attr: "id" | "cmd",
  _activeVoiceId = -1,
  _voiceProgress = 0,
): string {
  return (
    `<div class="tutorial-coach" role="region" aria-label="新手教学引导">` +
    `<div class="tutorial-coach-top">` +
    `<span class="tutorial-badge">${step.badge}</span>` +
    `<div class="tutorial-coach-btns">` +
    `<button type="button" data-${attr}="worldGuide">？指南</button>` +
    `<button type="button" data-${attr}="skipTutorial" aria-label="收起教学引导">收起 ×</button>` +
    `</div>` +
    `</div>` +
    `<strong>${step.title}</strong>` +
    `<p>${step.body}</p>` +
    `</div>`
  );
}
