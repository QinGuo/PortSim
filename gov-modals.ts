import { ACT4_REGIME_META, renderActFourDockSection, renderActFourFinaleModal } from "./act-four.ts";
import { charterGoalTag, detectLiveCombos, canTriggerEdict, forceUnplugCost } from "./apex.ts";
import { eventBannerImg, voteBannerImg } from "./banners.ts";
import {
  analyzeStandardBuildChoice,
  isBuildCoachMuted,
  renderLawAnalysisCard,
  renderPreviewProsConsCard,
  type BuildChoiceAnalysis,
} from "./build-coach.ts";
import { renderAiProposalGuideNote } from "./bubbles.ts";
import { renderCampaignVoyageStrip, renderSandboxWorkshopPanel } from "./campaign-voyage.ts";
import { hearing } from "./council-view.ts";
import { DISTANT_CITY_POSES } from "./distant-poses.ts";
import {
  renderEpilogueModal,
  renderEpiloguePreview,
  renderPreVoteStakeCard,
  renderYearbookEpilogueSection,
  type evaluateEpilogues,
} from "./epilogues.ts";
import { renderLotEvolutionSection } from "./evolution.ts";
import {
  getStandardBlockResourceChips,
  renderBlockIcon,
  renderNeighborTag,
  renderResIcon,
  renderResourceChip,
  type ResIconKind,
} from "./lot-icons.ts";
import { households, net, type Account } from "./families.ts";
import { accountPage } from "./family-view.ts";
import { ROUTE_LABELS, foundryDaySummary, renderFoundryModal } from "./foundry.ts";
import { tiles } from "./game.ts";
import {
  renderLayersModal,
  renderLedgerModal,
  renderPeopleModal,
  renderTechModal,
  renderWeatherModal,
} from "./gov-views.ts";
import { forecast } from "./hazards.ts";
import { modeHref, renderModeMenu } from "./home.ts";
import { renderAllWardsFacilityMatrix, renderStandardStatModal } from "./inspector.ts";
import { isRenewalWindow } from "./treaties.ts";
import { legacySummaryLine, loadArchivedLegacy, renderIntroLegacySection, renderResultLegacySection } from "./legacy.ts";
import { getStandardAct, renderActOverviewModal, renderCrisisActHeader } from "./narrative.ts";
import { evaluateStandardLotOption, renderBuildLensBar } from "./placement.ts";
import { householdAvatarPair, portraitQuote } from "./portraits.ts";
import { renderSaveTransferModal } from "./save-transfer.ts";
import {
  renderDay11IssuePanel,
  renderDay14IssuePanel,
  renderDay17IssuePanel,
  renderDay8IssuePanel,
  renderDossierModal,
  renderPreVoteOpinionsDisclosure,
} from "./shutdown.ts";
import { benefit, site, slopeCost, terrainGuide } from "./sites.ts";
import {
  acts,
  areas,
  blocks,
  buildPrice,
  choices,
  cities,
  citizen,
  construct,
  deals,
  delegates,
  descriptions,
  duration,
  economy,
  factions,
  finalOptions,
  mission,
  modes,
  morning,
  sectors,
  technologies,
  type City,
  type issue,
  type tally,
} from "./society.ts";
import {
  renderCrisisDilemmaCard,
  renderFinaleGovernanceAnswerCard,
  renderGroupedLaws,
  renderSocialCompassCard,
  renderSocialCompassInline,
  renderSocialDiagnosisCard,
} from "./sociology.ts";
import {
  pendingIssueShortTitle,
  renderCompactDailyReport,
  renderDispatchAiCustodyHint,
  renderIssueCustodyBadge,
  renderLawsCustodyPreview,
  renderVoteDuelSection,
} from "./theatre.ts";
import {
  evaluateCampaignRuleDelta,
  getActiveHazardCalendar,
  renderIntroOriginSection,
  renderMedalWallCard,
} from "./tide.ts";
import {
  isTutorialSkipped,
  loadPrologueGraduation,
  renderCoachCard,
  renderStandardIntroBriefing,
  renderStandardPromotionBriefing,
  renderWorldGuideModal,
} from "./tutorial.ts";
import { renderTreatyDetailModal, renderTradeModal, treatyYearbookSummary } from "./treaties.ts";
import { renderMutatorGoalTags } from "./bay-mutators.ts";
import {
  isImmersionMode,
  renderBallotSealBanner,
  renderDispatchRibbon,
  renderImmersionTogglePill,
  renderImmersiveCrisisDispatch,
  renderImmersiveLawsBriefing,
} from "./immersion.ts";
import {
  renderAct4VoiceButton,
  renderCastVoiceButton,
  renderCradleVoiceButton,
  renderDialogueVoiceButton,
} from "./voices.ts";
import { itinerary, type Walk } from "./walks.ts";

const button = (key: string, text: string, cls = "", disabled = false) =>
  `<button data-cmd="${key}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const row = (a: string, b: string) => `<div class="row"><span>${a}</span>${b}</div>`;
const line = (name: string, text: string) =>
  `<blockquote><strong>${name}</strong>${text}</blockquote>`;
const signed = (n: number) => (n > 0 ? "+" + n : String(n));

export interface GovModalContext {
  c: City;
  r: ReturnType<typeof economy>;
  t: ReturnType<typeof tally>;
  mode: number;
  area: number;
  layer: number;
  selected: number;
  page: string;
  preview: number;
  member: number;
  recordDay: number;
  treatyFocus: number;
  treatyLens: number;
  lookCity: number;
  buildLens: number;
  fresh: boolean;
  promo: boolean;
  muted: boolean;
  saved: boolean;
  done: boolean;
  visiting: boolean;
  canFollow: boolean;
  hasUndo: boolean;
  saveMsg: string;
  saveErr: boolean;
  ratchetNotice: string;
  lawCoach: { lawId: number; analysis: BuildChoiceAnalysis } | null;
  cases: number;
  protests: string[];
  groups: ReturnType<typeof economy>["council"];
  families: Account[] | undefined;
  account: Account | undefined;
  trail: Walk | undefined;
  epEval: ReturnType<typeof evaluateEpilogues> | null;
  ask: ReturnType<typeof issue>;
  pending: boolean;
  tech: boolean;
  blocked: string;
  alert: ReturnType<typeof import("./hazards.ts").upcoming>;
  risk: ReturnType<typeof forecast>;
  warning: string;
  proposal: ReturnType<typeof import("./society.ts").plan>;
  coach: ReturnType<typeof import("./tutorial.ts").computeStandardCoachStep>;
  activeVoiceId: number;
  voiceProgress: number;
  isMusicMuted: boolean;
  isCaptionsEnabled: boolean;
  isAutoVoiceEnabled: boolean;
}

export function renderGovChrome(ctx: GovModalContext) {
  const {
    c, r, t, mode, area, layer, done, visiting, hasUndo, blocked, treatyLens,
    buildLens, protests, cases, alert, warning, tech, pending, coach,
    activeVoiceId, voiceProgress, saved, epEval, lookCity,
  } = ctx;
  const last = c.log.at(-1);
  const layers = ["图层", "算力", "财富", "电网", "保障", "人物", "地形", "风险"];

  const headerHtml =
    row(
      `<b class="wordmark">临湾市</b>　${button("modes", modes[mode] + " ﹀", "switch")}`,
      button("pause", `第 ${Math.min(c.day, duration(c))} 周 Ⅱ`),
    ) +
    '<div class="stats">' +
    (
      [
        ["资金", c.cash, "cash"],
        ["余电", r.watts, "power"],
        ["算力", r.remaining, "compute"],
        ["民意", r.mood + "%", "mood"],
      ] as [string, number | string, ResIconKind][]
    )
      .map(
        ([k, v, ico], i) =>
          `<button type="button" class="stat-cell" data-cmd="stat${i}" aria-label="查看${k}明细"><span>${renderResIcon(ico, "r-ico stat-svg")}${k}</span><b class="${Number(v) < 0 ? "warn" : ""}">${v}</b></button>`,
      )
      .join("") +
    "</div>";

  let goalHtml = "";
  let goalText = "";
  if (mode === 0 && layer === 0) {
    const act = getStandardAct(c.day, Boolean(c.act4?.active));
    const liveStores = last?.stores ?? r.stores;
    const chTag = charterGoalTag(c);
    if (c.act4?.active && !done) {
      const meta4 = ACT4_REGIME_META[c.act4.regime];
      goalHtml =
        `<button type="button" class="goal-act-chip" data-cmd="actBrief">第四幕·${meta4.short} · 剩${27 - c.day}周</button>` +
        `<span>${meta4.name} · 留灯 <b>${liveStores}</b>/3 店</span>`;
    } else {
      goalHtml = done
        ? `<span>终局公投 · 货运 <b>${t.cargo}</b>/320 箱 · 留灯 <b>${liveStores}</b>/3 店</span>`
        : `<button type="button" class="goal-act-chip" data-cmd="actBrief" aria-label="查看三幕纪事与公投倒计时">${act.shortTag} · 剩${act.weeksLeft}周</button><span>货运 <b>${t.cargo}</b>/320 箱 · 留灯 <b>${liveStores}</b>/3 店${chTag ? ` · <b>${chTag}</b>` : ""}${renderMutatorGoalTags(c)}</span>`;
    }
  } else {
    goalText = [
      mission(c),
      "青线 · 本区站与用算部门，标注全城配额",
      "金线 · 企业、家庭与商铺的全城收支",
      "橙线 · 用电设施，过载时转红",
      "白线 · 医院的独立接诊能力",
      "点击姓名 · 走访三位街坊",
      terrainGuide(area),
      alert ? warning + " · " + ctx.risk.summary : "本局预警已解除",
    ][layer];
  }

  let hintText = !saved
    ? "无法保存，请保持页面打开"
    : blocked ||
      (mode === 0 && treatyLens >= 0
        ? "协定网络透视 · " + cities[treatyLens] + "（标出受益地块与相邻网络差异）"
        : buildLens >= 0 && c.used === -1 && layer === 0
          ? "试放 · " + blocks[buildLens] + " · 点带角标地块一键预览（切区保留）"
          : protests.length
            ? protests[0]
            : cases
              ? "点「请愿」参加听证"
              : alert && alert.day - c.day <= 1
                ? warning + " · 点预警查看应对"
                : r.heat
                  ? "用电高峰 · 供电减少 12"
                  : c.used >= 0
                    ? blocks[c.grid[c.used]] + "已安排 · 本周还可调度"
                    : "点 ＋ 建设 · 图层可查地形收益");

  const status = protests.length
    ? "行动 " + protests.length
    : cases
      ? "请愿 " + cases
      : "市民";
  const cCls = (id: string, base = "") =>
    coach?.targetId === id ? (base ? base + " coach-pulse" : "coach-pulse") : base;
  const dispatchCue =
    !done &&
    ((c.grid.some((k, idx) => k === 2 && !c.off[idx] && !r.active[idx]) &&
      r.capacity >= 8) ||
      (c.tech.includes(6) &&
        r.allocation[4] < 4 &&
        r.remaining >= 4 &&
        !r.managed.includes(4)) ||
      (c.day <= 4 && r.capacity > 0 && r.remaining === r.capacity && c.ai === 0));
  const tradeCue =
    !done &&
    mode === 0 &&
    (isRenewalWindow(c.day) ||
      (c.day >= 2 && c.day <= 3 && c.contracts.every((x) => x === 0)));
  const cmds = ["dispatch", "laws", "trade", "people", "log"];
  const roles = ["gov-core", "gov-core", "gov-pact", "gov-core", "gov-ref"];

  let footerHtml =
    (coach ? renderCoachCard(coach, "cmd", activeVoiceId, voiceProgress) : "") +
    '<div class="wards">' +
    areas.map((a, i) => button("area" + i, a, i === area ? "dark" : "")).join("") +
    "</div>" +
    row(
      `<b>本周 ${r.cargo} 箱<small class="stat-sub">（产值 ${r.output}）</small> · 留灯 ${r.stores} 店<small class="stat-sub">（在岗 ${r.jobs}）</small></b>`,
      button("layers", layers[layer], cCls("layers", "switch")) +
        button("ledger", `收支 ${signed(r.budget)}　›`, "link"),
    ) +
    '<div class="wards gov-tools">' +
    (mode === 0
      ? button(
          "weather",
          "预警",
          cCls("weather", alert && alert.day - c.day <= 1 ? "alert gov-ref" : "gov-ref"),
        )
      : "") +
    ["调度", "法典", "外交", status, "年鉴"]
      .map((a, i) => {
        const isAlert = i === 3 && (cases || protests.length);
        const hasCue = !isAlert && ((i === 0 && dispatchCue) || (i === 2 && tradeCue));
        const cls = [roles[i], isAlert ? "alert" : "", hasCue ? "has-cue" : ""]
          .filter(Boolean)
          .join(" ");
        return button(cmds[i], a, cCls(cmds[i], cls));
      })
      .join("") +
    "</div>" +
    (mode === 0 && treatyLens >= 0
      ? row("网络透视 · " + cities[treatyLens], button("mapTreaty" + treatyLens, "关闭透视", "dark"))
      : "") +
    (c.used === -1 && !done && !visiting && !ctx.trail && layer === 0
      ? renderBuildLensBar(buildLens)
      : "") +
    '<div class="actions">' +
    (hasUndo ? button("undo", "撤销建设") : button("guide", "规划建议", cCls("guide"))) +
    button(
      "next",
      tech
        ? "技术突破"
        : pending
          ? "本周提案"
          : blocked
            ? "调整供给"
            : c.day === duration(c)
              ? "结算全城"
              : "结束本周　›",
      cCls("next", "primary"),
    ) +
    "</div>";

  if (visiting) {
    if (c.final < 0) {
      if (lookCity >= 0 && lookCity <= 2) {
        const pose = DISTANT_CITY_POSES[lookCity];
        goalHtml = "";
        goalText = "隔海远眺 · " + pose.name;
        hintText = pose.landmark;
        footerHtml =
          '<div class="wards">' +
          DISTANT_CITY_POSES.map((p, i) => button("lookCity" + i, p.name, i === lookCity ? "dark" : "")).join("") +
          "</div>" +
          row("海湾四城 · 远景地标", button("trade", "海湾协定") + button("close", "返回临湾港", "dark"));
      } else {
        const latestTrial = c.foundry?.trials.at(-1);
        goalHtml = "";
        goalText = "旧港船坞 · 现场巡查";
        hintText = latestTrial
          ? latestTrial.outcome === "hull_ready"
            ? "成品船壳停放中 · " + latestTrial.reason
            : "空船架记录 · " + latestTrial.reason
          : "正在查看社区算力配额与学徒工坊船架";
        footerHtml =
          '<div class="wards">' +
          areas.map((a, i) => button("visitArea" + i, a, i === area ? "dark" : "")).join("") +
          "</div>" +
          row("第 " + c.day + " 周 · 余电 " + r.watts, button("foundry", "开厂与试船") + button("close", "返回港区管理", "dark"));
      }
    } else {
      const dawn = morning(c);
      const epCue = epEval?.active
        ? ` · 街头留痕：《${epEval.active.title}》${epEval.active.objectName}`
        : epEval?.resolutionVisit
          ? ` · ${epEval.resolutionVisit.lens}`
          : "";
      goalHtml = "";
      goalText = "公投次周 · " + finalOptions[c.final];
      hintText = "实体街区预计营业 " + dawn.stores + " 家" + epCue;
      footerHtml =
        '<div class="wards">' +
        areas.map((a, i) => button("visitArea" + i, a, i === area ? "dark" : "")).join("") +
        "</div>" +
        row(
          "留在实体城市 " + dawn.stays + "% · 供能 " + dawn.service + "%",
          (mode === 0
            ? button("epilogue", epEval?.active ? "尾声 · " + epEval.active.title : "次周回访") +
              button("dossier", "停机卷宗")
            : "") + button("result", "返回结局", "dark"),
        );
    }
  }

  return { headerHtml, goalHtml, goalText, hintText, footerHtml };
}

export function renderGovModalBody(ctx: GovModalContext): { html: string; back: boolean } {
  const {
    c, r, t, mode, area, layer, selected, page, preview, member, recordDay,
    treatyFocus, treatyLens, fresh, promo, muted, done, canFollow, saveMsg, saveErr,
    ratchetNotice, lawCoach, cases, protests, groups, families, account, epEval,
    ask, pending, tech, alert, risk, warning, proposal, activeVoiceId, voiceProgress,
    isMusicMuted, isCaptionsEnabled, isAutoVoiceEnabled,
  } = ctx;
  const last = c.log.at(-1);
  const location = selected + 12 * area;
  const name = (idx: number) => areas[Math.floor(idx / 12)] + " " + ((idx % 12) + 1) + " 号地";
  const title = (str: string) =>
    `<small>${modes[mode]}${mode === 0 && (!done || c.act4?.active) ? " · " + getStandardAct(c.day, Boolean(c.act4?.active)).shortTag : ""}　/　第 ${Math.min(c.day, duration(c))} 周</small><h2>${str}</h2>`;
  const total = `累计装运 ${t.cargo} 箱 · 科研 ${t.science}`;
  const recap = `<p>${mission(c)}</p><p>${total}。营业 ${last?.stores ?? r.stores} 家，居民收入 ${last?.income ?? r.income}。</p>`;
  const news = last?.voices?.map((v) => v.news).filter(Boolean).join("<br>");
  const policy = (k: number) =>
    button(
      "law" + k,
      `<span class="law-btn-head"><span class="law-btn-title">${acts[k][0]}</span><em class="law-switch ${c.laws[k] ? "on" : "off"}">${c.laws[k] ? "✓ 已启用" : "○ 未启用"}</em></span>` +
        "<small>" + acts[k][1] + "</small>",
      c.laws[k] ? "selected law-toggle-btn" : "law-toggle-btn",
    );

  let html = "";
  let back = true;

  if (page === "weather" && mode === 0) html = renderWeatherModal(c, title, warning, alert);
  if (page === "layers") html = renderLayersModal(layer, alert, title);
  if (page === "resident") {
    const who = [10, 1, 3].indexOf(selected);
    html =
      `<div class="family-banner">${householdAvatarPair(who)}<div>` +
      title(
        families
          ? households[who].name + " · " + families[who].job
          : ["老周 · 码头工人", "阿棠 · 早餐铺老板", "林岚 · 电力工程师"][who],
      ) +
      `</div></div>` +
      portraitQuote(
        areas[area] + " · " + households[who].name,
        citizen(c, who),
        renderCastVoiceButton(who, "cmd", activeVoiceId),
      ) +
      "<p>" +
      [
        `全城岗位 ${r.jobs} · 转岗 ${r.trained} · 分配收益 ${r.shared}`,
        `周消费 ${r.spending} · 营业 ${r.stores} 家`,
        `余电 ${r.watts} · 医疗 ${r.care} · 自主权 ${r.rights}`,
      ][who] +
      "</p>" +
      (groups[who].due || groups[who].strike ? button("council", "前往听证会", "primary") : "") +
      (families ? button("family" + who, "查看家庭手记", "primary") : "") +
      (mode === 0 && who === 2 && c.day >= 8 ? button("dossier", "《谁能停机》调查卷宗") : "") +
      button("lot", "查看所在街区");
  }
  if (page === "intro") {
    const grad = mode === 0 ? loadPrologueGraduation() : null;
    const showPromo = Boolean(grad && (promo || !fresh));
    html =
      title(
        mode === 3
          ? ["临湾市 · 海运委托", "北辰城 · 研究院", "星河洲 · 医疗与云端", "晴沙港 · 居民持股"][c.chapter]
          : mode === 0
            ? showPromo
              ? "试用期满 · 正式接管四港区"
              : "出任临湾市市长 · 主线简报"
            : "你的第一座算力站",
      ) +
      (mode === 0
        ? showPromo && grad
          ? renderStandardPromotionBriefing(grad, activeVoiceId, voiceProgress)
          : renderStandardIntroBriefing(activeVoiceId, voiceProgress)
        : "") +
      (mode === 3
        ? renderCampaignVoyageStrip(c) +
          line(
            "本章起点",
            [
              "保持港口运转，争取装运订单。",
              "旧港已有研究院。把算力调往科研。",
              "医院已接入公共云。争取授权和退出权。",
              "住宅已有合作社。让居民分到更多利润。",
            ][c.chapter],
          )
        : mode === 1
          ? line("断供预警", "已签公共云合约。第 5 周前在医院旁建算力站，或取得离线模型。")
          : "") +
      (mode !== 0
        ? recap +
          portraitQuote(
            "林岚 · 值班工程师",
            "点码头旁的 ＋ 建算力站，每周能多运三箱（产值 +30）。换到住宅旁，街坊就能接单。第 4 周供电减少 12。",
          ) +
          `<p>每周可建设一次。四个港区共享资金、电力和算力，各自计算邻接。调度里可以分配算力或委托 AI。点击上方模式名切换存档。</p>`
        : "") +
      (mode === 0 ? renderIntroLegacySection(c, loadArchivedLegacy()) : "") +
      (mode === 0 ? renderIntroOriginSection(c) : "") +
      button("close", mode === 0 ? "开始第 1 周 ›" : "出任市长", "primary");
    back = false;
  }
  if (page === "worldGuide")
    html =
      renderWorldGuideModal("standard", undefined, activeVoiceId, voiceProgress) +
      renderMedalWallCard();
  if (page === "modes") html = renderModeMenu();
  if (page === "saveTransfer")
    html = renderSaveTransferModal("cmd", mode, undefined, saveMsg, saveErr);
  if (page === "act" && mode === 0) html = renderActOverviewModal(c, activeVoiceId);
  if (page === "pause")
    html =
      title("市长办公室") +
      recap +
      `<a class="home-return" href="${modeHref(null)}">⌂ 返回游戏首页</a>` +
      (mode === 0 ? button("actBrief", "📜 三幕纪事与终局战略", "primary") : "") +
      button("worldGuide", "🧭 玩法与指标指南") +
      (mode === 0 && isTutorialSkipped("standard") ? button("restartTutorial", "🎓 重新开启市长引导") : "") +
      button("modes", "切换模式") +
      button("intro", mode === 0 ? "📖 重看故事背景" : "查看委托") +
      (mode === 4 ? button("sandbox", "沙盒设置 · 资金与科技", "primary") : "") +
      button("music", isMusicMuted ? "开启海港配乐" : "关闭海港配乐") +
      button("autovoice", isAutoVoiceEnabled ? "关闭自动语音对白" : "开启自动语音对白") +
      button("cc", isCaptionsEnabled ? "关闭语音字幕" : "开启语音字幕") +
      button(
        "toggleImmersion",
        isImmersionMode() ? "决策模式：沉浸推演（切回完整数据）" : "决策模式：完整数据（开启沉浸推演）",
      ) +
      button("audio", muted ? "打开声音" : "关闭声音") +
      button("saveTransfer", "💾 存档备份与跨端续玩") +
      button("reset", "重新开局");
  if (page.startsWith("stat"))
    html = renderStandardStatModal(c, Number(page.slice(4)) || 0);
  if (page === "sandbox")
    html =
      title("沙盒设置") +
      button("fund", "补充 500 资金 · 现有 " + c.cash, "primary") +
      "<p>自由启用或取消科技。沙盒不触发强制公投。</p>" +
      technologies
        .map(([n, d], i) => button("unlock" + i, n + "<small>" + d + "</small>", c.tech.includes(i) ? "selected" : ""))
        .join("") +
      renderSandboxWorkshopPanel(c, area);
  if (page === "reset")
    html =
      title("重新开始本模式？") +
      "<p>本模式的进度将被替换，其他模式不受影响。</p>" +
      button("same", "同图再试", "dark") +
      button("fresh", "更换科技种子", "primary");
  if (page === "lot") {
    const k = c.grid[location],
      options = choices(c, location);
    const neighbors = tiles[selected].neighbors
      .map(
        (i) =>
          blocks[c.grid[area * 12 + i]] ||
          ({ 1: "早餐街", 3: "电站", 8: "住宅", 10: "码头" } as Record<number, string>)[i],
      )
      .filter(Boolean);
    html =
      title(name(location)) +
      `<div class="lot-status-bar">` +
      `<div class="lot-res-pills">` +
      `<span class="lot-res-pill">${renderResIcon("cash")}资金 <b>${c.cash}</b></span>` +
      `<span class="lot-res-pill${r.watts < 0 ? " is-warn" : ""}">${renderResIcon("power")}余电 <b>${r.watts}</b></span>` +
      `<span class="lot-res-pill${r.remaining < 0 ? " is-warn" : ""}">${renderResIcon("compute")}算力 <b>${r.remaining}</b></span>` +
      `</div>` +
      `<div class="lot-neighbors"><span class="lot-nb-label">相邻 ·</span>${(neighbors.length ? neighbors : ["空地"]).map(renderNeighborTag).join("")}</div>` +
      `</div>`;
    const zone = site(location);
    if (alert && risk.marks[location]) html += line(warning, risk.marks[location] + " · " + alert.tip);
    if (zone)
      html += line(
        zone.name,
        k < 0
          ? zone.rule
          : (c.off[location] ? "设施暂停" : r.hazard.marks[location] || benefit(location, k, r.heat).label || "无运行加成") +
              " · " + zone.rule,
      );
    if (k >= 0)
      html +=
        `<blockquote class="lot-built-quote"><div class="lbq-head">${renderBlockIcon(k, "b-ico b-ico-inline")}<strong>${blocks[k]}</strong></div><div class="lbc-chips">${getStandardBlockResourceChips(c, location, k).map(renderResourceChip).join("")}</div><span class="lbq-desc">${descriptions[k]}</span></blockquote>` +
        (k === 2 ? `<p>${r.active[location] ? "正在运行" : "待机 · 每座需要 8 工业算力，按港区顺序供给"}</p>` : "") +
        button("toggle", c.off[location] ? "恢复运行" : "暂停运行", "dark") +
        renderLotEvolutionSection(c, location);
    if ([1, 8, 10, 3].includes(selected)) html += button("people", "走访街坊");
    if (mode === 0 && selected === 3 && c.day >= 8) html += button("dossier", "《谁能停机》调查卷宗", "dark");
    if (mode === 0 && (k === 6 || k === 10 || selected === 10)) html += button("foundry", "《谁能开厂》算力与工坊");
    if ([0, 3, 4].includes(mode)) {
      const readyHere = detectLiveCombos(c).filter((cb) => cb.ready && cb.wards.includes(area));
      for (const cb of readyHere) {
        html += `<button data-cmd="claimCombo" data-arg="${cb.spec.id}" class="primary">✦ 授牌【${cb.spec.name}】（立得 +${cb.spec.instantCash} 资金）<small>${cb.spec.effectText}</small></button>`;
      }
    }
    if (c.used !== -1) {
      html += "<p>本周已施工，可以先撤销建设。</p>";
      if ([0, 3, 4].includes(mode) && canTriggerEdict(c, 2).ok) {
        html += button("edict2", "🛠 急令：工坊连夜扩建（25 资金 · 本周再建一座）", "primary");
      }
    } else
      html +=
        `<div class="lot-build-list">` +
        options
          .map((i) => {
            const price = buildPrice(c, location, i);
            const lack = price > c.cash;
            const optHint = evaluateStandardLotOption(c, location, i).hint;
            const hintTag = optHint ? `<span class="lot-opt-tag tone-${optHint.tone}">✦ ${optHint.detail}</span>` : "";
            const chips = getStandardBlockResourceChips(c, location, i).map(renderResourceChip).join("");
            return button(
              "preview" + i,
              `${renderBlockIcon(i, "b-ico")}` +
                `<span class="lbc-main">` +
                `<span class="lbc-head"><strong class="lbc-title">${blocks[i]}</strong><span class="lbc-cost${lack ? " is-lack" : ""}">${renderResIcon("cash")}${price}</span></span>` +
                `<span class="lbc-chips">${chips}</span>` +
                hintTag +
                `<small class="lbc-desc">${descriptions[i]}</small>` +
                `</span>`,
              "lot-build-card",
              lack,
            );
          })
          .join("") +
        `</div>`;
  }
  if (page === "preview") {
    const next = construct(c, location, preview)!;
    const diff = economy(next);
    const extra = benefit(location, preview, r.heat);
    const impacts =
      mode === 0
        ? getActiveHazardCalendar(c)
            .filter((e) => e.day >= c.day)
            .map((e) => {
              const before = forecast(c, e.day),
                after = forecast(next, e.day);
              return before.summary === after.summary
                ? ""
                : line("第 " + e.day + " 周 · " + e.name + " · 全城损失", before.summary + " → " + after.summary);
            })
            .join("")
        : "";
    html =
      title(renderBlockIcon(preview, "b-ico b-ico-title") + blocks[preview] + " · 施工预览") +
      line(name(location), descriptions[preview]) +
      (mode === 0 && !isTutorialSkipped("standard")
        ? renderPreviewProsConsCard(analyzeStandardBuildChoice(c, next, preview, location))
        : "") +
      (site(location)
        ? line(
            site(location)!.name,
            slopeCost(location, preview, c.grid[location])
              ? "含一次性护坡费 20"
              : diff.hazard.marks[location] ||
                  (extra.spending
                    ? extra.label + " · 消费 +" + extra.spending
                    : extra.label || (c.grid[location] === 6 && area === 0 ? "改建免护坡费" : "此设施无地形加成")),
          )
        : "") +
      (
        [
          ["cash", "资金", c.cash, next.cash, next.cash - c.cash],
          ["power", "余电", r.watts, diff.watts, diff.watts - r.watts],
          ["compute", "可用算力", r.remaining, diff.remaining, diff.remaining - r.remaining],
          ["cargo", "装运（港务产值）", `${r.cargo} 箱（${r.output}）`, `${diff.cargo} 箱（${diff.output}）`, diff.output - r.output],
          ["jobs", "就业岗位", `${r.jobs} 人`, `${diff.jobs} 人`, diff.jobs - r.jobs],
          ["income", "居民收入", r.income, diff.income, diff.income - r.income],
          ["spending", "街区消费", r.spending, diff.spending, diff.spending - r.spending],
          ["stores", "民生留灯（早餐铺）", `${r.stores} 家`, `${diff.stores} 家`, diff.stores - r.stores],
          ["science", "科研", r.science, diff.science, diff.science - r.science],
          ["mood", "民意", r.mood + "%", diff.mood + "%", diff.mood - r.mood],
        ] as [ResIconKind, string, string | number, string | number, number][]
      )
        .map(
          ([ico, label, b, d, delta]) =>
            `<div class="row preview-res-row"><span class="prr-label">${renderResIcon(ico)}${label}</span><b class="${delta > 0 ? "delta-up" : delta < 0 ? "delta-down" : "delta-same"}">${b}　→　${d}</b></div>`,
        )
        .join("") +
      impacts +
      (preview === 2 ? "<p>调度工业算力后才运转。首次周结运行永久裁撤本区夜班岗位，冲击街坊收入与早餐街客流。</p>" : "") +
      button("build", `${renderResIcon("cash")}确认建设 · ${buildPrice(c, location, preview)}`, "primary") +
      button("lot", "改选建筑");
  }
  if (page === "guide")
    html =
      title("本周规划") +
      renderAiProposalGuideNote(c, proposal) +
      (proposal ? button("recommend", "查看选址与收益", "primary") : "") +
      button("dispatch", "配置算力与委托") +
      button("ledger", "查看经济循环");
  if (page === "dispatch") {
    const sectorHints = [
      c.grid.some((k, idx) => k === 2 && !c.off[idx] && !r.active[idx])
        ? "⚠ 有无人港待机（每港需 8，工厂每座需 4）"
        : "每 8 点驱动 1 座无人港，余每 4 点驱动 1 座工厂",
      `本周科研 ${r.science} · 每 3 点转 +1 周财政，并降低技术人员托管票`,
      `每点 +3 医疗保障（当前医疗 ${r.care}）`,
      c.laws[5] ? "《公共算力》自动优先保底至多 8 点" : "每点增加居民工资与街区消费",
      c.tech.includes(6)
        ? r.allocation[4] >= 4
          ? "✦ 《智能排泊》已激活（每周 +3 箱）"
          : "⚠ 《智能排泊》待激活：配满 4 点每周 +3 箱"
        : "满 4 点每周 +1 箱（有《智能排泊》为 +3 箱）",
      "每点提升民意，也会轻微推高托管意愿",
    ];
    html =
      title("算力调度") +
      renderActFourDockSection(c) +
      ([0, 3, 4].includes(mode) ? button("toggleDeckFromModal", "⚡ 打开悬浮战术直控舱（背景实时可见）", "dark") : "") +
      row("剩余 / 总量", `<b>${r.remaining} / ${r.capacity}</b>`) +
      `<p>每座无人港先用 8 工业算力，工厂再各用 4。医疗、社区、科研和文娱按分配量生效。交通每 4 点增加装运。</p>` +
      sectors
        .map((n, i) =>
          row(
            `<span class="sector-label"><b>${n}　${r.allocation[i]}</b><small class="sector-hint">${sectorHints[i]}</small></span>`,
            r.managed.includes(i) || (i === 3 && c.laws[5])
              ? "<b>自动</b>"
              : `<div>${button("less" + i, "−", "", c.levels[i] === 0)} ${button("more" + i, "＋", "", c.levels[i] >= (i === 0 ? 64 : [0, 12, 8, 12, 4, 8][i]))}</div>`,
          ),
        )
        .join("") +
      `<p>运行 ${r.active.filter(Boolean).length} 座无人港 · 余电 ${r.watts} · 自主权 ${r.rights}</p>` +
      (c.ai === 1 ? button("suggest", "套用本周配额建议", "primary") : "") +
      button("zero", "清空手动配额") +
      (mode === 0
        ? button("foundry", "⚓ 《谁能开厂》配额与学徒试船 · " + ROUTE_LABELS[c.foundry?.route ?? "balanced"], "primary")
        : "") +
      "<h2>AI 委托</h2>" +
      (mode === 0 ? renderDispatchAiCustodyHint(c.ai, r.votes) : "") +
      (c.apex
        ? `<p>棘轮耦合度 <b>${c.apex.cradle.coupling}/6</b>${c.apex.cradle.pactWeeksLeft > 0 ? ` · 🔒 接管锁 ≥L${c.apex.cradle.minAi}（剩 ${c.apex.cradle.pactWeeksLeft} 周）` : ""}</p>` +
          (ratchetNotice ? line("委托棘轮提示", ratchetNotice) : "") +
          (c.apex.cradle.pactWeeksLeft > 0
            ? `<div class="pairs">` +
              button("forceUnplug", `🔌 强行拔除《摇篮》接管锁（${forceUnplugCost(c).cost} 资金）`, "primary", c.cash < forceUnplugCost(c).cost) +
              renderCradleVoiceButton(1, activeVoiceId) +
              `</div>`
            : "")
        : "") +
      '<p>高等级包含低等级权限。L4 按工业、医疗、交通、科研、社区、文娱排序。L5 在你未施工时自动落实建议。</p><div class="pairs">' +
      delegates.map((a, i) => button("ai" + i, "L" + i + " " + a, i === c.ai ? "dark" : "")).join("") +
      "</div>" +
      (c.ai >= 1 ? button("guide", "查看建议") : "") +
      (() => {
        const pausedCnt = c.grid.filter((k, i) => k >= 0 && c.off[i]).length;
        const autoOpen = r.watts < 0 || r.remaining < 0 || pausedCnt > 0;
        const builtCnt = c.grid.filter((k) => k >= 0).length;
        return (
          `<details class="ward-matrix-fold"${autoOpen ? " open" : ""}>` +
          `<summary><span>🏗 全城四区设施一屏启停（${builtCnt} 座${pausedCnt ? ` · 停机 ${pausedCnt}` : ""}）</span><small>展开 / 收起</small></summary>` +
          renderAllWardsFacilityMatrix(c, { compact: true, offCmdPrefix: "off", resumeCmd: "resumeAll", showJump: true }) +
          `</details>`
        );
      })() +
      button("facilities", "独立打开全城设施页");
  }
  if (page === "facilities")
    html =
      title("全城四区设施总览") +
      renderAllWardsFacilityMatrix(c, { offCmdPrefix: "off", resumeCmd: "resumeAll", showJump: true }) +
      button("dispatch", "返回调度");
  if (page === "laws") {
    const immersed = mode === 0 && isImmersionMode();
    html =
      title("市政法典") +
      (mode === 0
        ? `<div class="editorial-toolbar">${renderImmersionTogglePill(immersed)}</div>`
        : "") +
      `<p>可组合或撤销。预计周收支 ${signed(r.budget)}，收入 ${r.income}，自主权 ${r.rights}。</p>` +
      (families
        ? '<div class="policy-preview">' +
          line("三户本周预计结余", families.map((a, i) => households[i].name + " " + signed(net(a))).join("　")) +
          (mode === 0 && !immersed ? renderLawsCustodyPreview(c, r.votes) : "") +
          "</div>"
        : "") +
      (lawCoach && !immersed ? renderLawAnalysisCard(lawCoach.analysis) : "") +
      (mode === 0
        ? immersed
          ? renderImmersiveLawsBriefing(c)
          : renderSocialDiagnosisCard(c, "laws") + renderSocialCompassCard(c, true)
        : "") +
      renderGroupedLaws(c, policy);
  }
  if (page === "trade")
    html =
      mode === 0
        ? renderTradeModal(c, treatyLens)
        : title("海湾协定") +
          line("临湾市 · 对外事务", "普通合约在云端中断周失效，降低自主权。加签本地托管每周多付 6，断网可用。解除普通合约需 25 迁移费，有退出权可免。") +
          cities
            .map(
              (n, i) =>
                `<h3>${n}</h3><p>${deals[i]}</p><div class="wards">${["退出", "普通", "本地托管"].map((a, v) => button("deal" + i + v, a, c.contracts[i] === v ? "dark" : "", c.contracts[i] === 1 && v !== 1 && !c.laws[8] && c.cash < 25)).join("")}</div>`,
            )
            .join("") +
          `<p>预计周收支 ${signed(r.budget)} · 剩余算力 ${r.remaining}</p>`;
  if (page === "foundry" && mode === 0) html = renderFoundryModal(c);
  if (page === "treatyDetail" && mode === 0) html = renderTreatyDetailModal(c, treatyFocus, treatyLens);
  if (page === "ledger") html = renderLedgerModal(c, r, mode, protests, warning, title);
  if (page === "family" && families) {
    const history = c.log.flatMap((l) => (l.families ? [l.families[member]] : []));
    if (!done) history.push(families[member]);
    html =
      (canFollow ? button("walk", "跟随" + households[member].name + " · 第 " + account!.day + " 周", "primary") : "") +
      (canFollow && account && itinerary(c, account, member, true).mode === "move" ? button("relocate", "再看这周的搬家") : "") +
      accountPage(history, member, recordDay, !done) +
      button("people", "返回三户人家");
  }
  if (page === "council" && mode === 0)
    html =
      title(done ? "听证回顾" : "市民听证会") +
      hearing(
        c,
        done,
        !done ? renderSocialDiagnosisCard(c, "council") : "",
        activeVoiceId,
      );
  if (page === "people")
    html = renderPeopleModal(c, r, t.votes, mode, done, cases, protests, families, citizen, title);
  if (page === "log")
    html =
      title("城市年鉴") +
      (mode === 0 ? button("actBrief", "📜 三幕纪事与《摇篮协议》总纲") : "") +
      (families ? button("people", "回看三户人家", "primary") : "") +
      (mode === 0 && c.day >= 8 ? button("dossier", "《谁能停机》调查卷宗") : "") +
      (mode === 0
        ? button("foundry", "《谁能开厂》算力与试船记录") +
          line("开厂与试船摘要", foundryDaySummary(c)) +
          line("三城协定摘要", treatyYearbookSummary(c)) +
          line("跨季传承", legacySummaryLine(c))
        : "") +
      (mode === 3
        ? renderCampaignVoyageStrip(c) + line("本章专属潮汐法则", evaluateCampaignRuleDelta(c).label)
        : "") +
      (epEval ? renderYearbookEpilogueSection(c, epEval) : "") +
      renderMedalWallCard() +
      recap +
      "<p>科技 · " + (c.tech.map((i) => technologies[i][0]).join("、") || "第 3 周解锁") + "</p>" +
      c.log
        .slice()
        .reverse()
        .map((a) =>
          line(
            "第 " + a.day + " 周 · " + a.action,
            `${a.cargo} 箱 / ${a.stores} 家 · 收入 ${a.income} · 民意 ${a.mood}%<br>${a.decision ? a.decision + "<br>" : ""}${a.weather ? a.weather + "<br>" : ""}${a.voices?.filter((v) => v.news).map((v) => v.news + "<br>").join("") ?? ""}${a.story}`,
          ),
        )
        .join("");
  if (page === "tech") html = renderTechModal(c, r, title);
  if (page === "dossier" && mode === 0) html = renderDossierModal(c, area, activeVoiceId);
  if (page === "epilogue" && mode === 0 && epEval) html = renderEpilogueModal(c, epEval, activeVoiceId);
  if (page === "issue" && ask) {
    const isAct4Issue = ask.e >= 100;
    const immersed = !isAct4Issue && isImmersionMode();
    html =
      renderDispatchRibbon(
        isAct4Issue ? "第四幕 · 体制急件" : "市议会急件 · 现场卷宗",
        `NO.${String(c.day).padStart(2, "0")}-${String(ask.e + 1).padStart(2, "0")}`,
      ) +
      title(ask.lines[0]) +
      (!isAct4Issue
        ? `<div class="editorial-toolbar">${renderImmersionTogglePill(immersed)}</div>`
        : "") +
      (mode === 0 && !isAct4Issue ? renderCrisisActHeader(c, ask.e) : "") +
      (isAct4Issue && c.act4 ? voteBannerImg(c.act4.regime) : eventBannerImg(ask.e)) +
      (mode === 0 && !isAct4Issue && !immersed ? renderIssueCustodyBadge(c, r.votes, r.rights, r.care) : "") +
      "<p>" + ask.lines[1] + "</p>" +
      (!isAct4Issue
        ? `<div class="crisis-voice-row">${renderDialogueVoiceButton([240, 0, 2, 3, 4][ask.e] ?? 240, "cmd", activeVoiceId)}</div>` +
          (immersed
            ? renderImmersiveCrisisDispatch(c, ask.e)
            : renderCrisisDilemmaCard(c, ask.e))
        : `<div class="crisis-voice-row">${c.act4?.regime === 0 ? renderDialogueVoiceButton(242, "cmd", activeVoiceId) : ""}${renderAct4VoiceButton(1, activeVoiceId)}</div>`) +
      (ask.e === 0 && c.decisions[0] === 2 && !ask.available
        ? button("dispatch", "返回调度 · 调整交通算力")
        : "") +
      (mode === 0 && ask.e === 1
        ? renderDay8IssuePanel(c, activeVoiceId)
        : mode === 0 && ask.e === 2
          ? renderDay11IssuePanel(c, activeVoiceId)
          : mode === 0 && ask.e === 3
            ? renderDay14IssuePanel(c, activeVoiceId)
            : mode === 0 && ask.e === 4
              ? renderDay17IssuePanel(c, activeVoiceId)
              : ask.e === 3
                ? c.investigated
                  ? line("调度日志", "电表比通知晚十一分钟降载。手动接管需要独立电网与审计或人工演练。")
                  : button("check", "比对调度日志与电表", "dark")
                : "") +
      ask.lines
        .slice(2)
        .map((n, i) => button("resolve" + i, n, "", (i === 0 && c.cash < ask.cost) || (i === 2 && !ask.available)))
        .join("") +
      "<p>确认后立即生效。第三项需满足所列条件，且电力和算力不能超配。</p>";
  }
  if (page === "report" && last) {
    back = false;
    html = renderCompactDailyReport({
      c,
      canFollow,
      activeProtests: groups.map((v) => !!v.strike),
      news: news ?? "",
      cases,
      protestCount: protests.length,
      budget: r.budget,
      heat: r.heat,
      hasTech: !!tech,
      pendingIssueTitle: pending ? pendingIssueShortTitle(c) : undefined,
      activeVoiceId,
    });
  }
  if (page === "vote") {
    back = false;
    html =
      renderBallotSealBanner(Boolean(t.split)) +
      title("最后一次公投") +
      voteBannerImg(t.support >= 50 ? 0 : 1) +
      recap +
      line("摇篮协议", "交出 98% 的能源，换取永久托管与富足的模拟生活。六类市民按历周意愿等权计票。") +
      `<div class="crisis-voice-row">${renderDialogueVoiceButton(241, "cmd", activeVoiceId)}</div>` +
      renderSocialCompassInline(c) +
      `<h2>${t.support}% 支持托管</h2>` +
      factions.map((n, i) => row(n, "<b>" + t.votes[i] + "%</b>")).join("") +
      renderVoteDuelSection(activeVoiceId) +
      (mode === 0 ? renderPreVoteOpinionsDisclosure(c) : "") +
      (mode === 0 ? renderPreVoteStakeCard(c) : "") +
      (mode === 0 ? button("dossier", "《谁能停机》调查卷宗", "dark") : "") +
      finalOptions
        .map((a, i) =>
          button(
            "end" + i,
            a +
              "<small>" +
              [
                "能源移交，留下的居民将面对限供",
                "保留电网，拒绝移交",
                "以现有资金争取过渡期",
                "需要两座在运独立电网、退出权与 80 资金",
              ][i] +
              "</small>",
            "",
            i === 3 && !t.split,
          ),
        )
        .join("");
  }
  if (page === "result") {
    back = false;
    html =
      title(t.path + "之城") +
      voteBannerImg(c.final) +
      line(
        (t.score ? "委托达成" : "委托未达成") + " · " + finalOptions[c.final],
        [
          "清晨，港区只剩两盏导航灯。接受托管的人已经抵达恒温的海湾。",
          "电网仍由市民运营。申请托管的居民在议会门前等下一次答复。",
          "船票暂时延长了有效期。下一轮谈判，还要为两套生活安排预算。",
          "两座电站独立供电。清晨六点，渡轮照常往返两个世界。",
        ][c.final],
      ) +
      recap +
      `<p>托管支持率 ${t.support}% · ${c.final < 2 ? ((c.final === 0) === t.support >= 50 ? "尊重多数选择" : "推翻多数选择") : "保留协商"}</p>` +
      (mode !== 4 ? renderFinaleGovernanceAnswerCard(c) : "") +
      (epEval ? renderEpiloguePreview(epEval, activeVoiceId) : "") +
      (mode === 0 ? renderResultLegacySection(c) : "") +
      (mode === 3 ? renderCampaignVoyageStrip(c) : "") +
      (mode === 3 && t.score && c.chapter < 3 ? button("chapter", "进入下一城", "primary") : "") +
      (mode === 3 && t.score && c.chapter === 3
        ? line("四城战役完成", "四份委托已交付。新航线把临湾市、北辰城、星河洲和晴沙港连在了一起。") +
          button("again", "从第一章重新远航")
        : "") +
      (mode === 0 && c.final >= 0
        ? c.act4?.completed
          ? button("act4Result", "查看第四幕 · 潮汐之后终章答卷", "primary") + button("xiaomanWalk", "🎫 多年后：小满归港")
          : c.act4?.active
            ? button("close", "继续第四幕（第 " + c.day + " 周）", "primary")
            : button("startAct4", "🌊 开启第四幕 · 潮汐之后（第 21–26 周可玩终章）", "primary")
        : "") +
      (mode === 0 || mode === 3
        ? button("bayCard", "🖼 保存治港海报 · 分享只读海湾") +
          button("tangOutcome", "▶ 近看今早阿棠窗口（15s 实机小景）")
        : "") +
      button("visit", "重返街头 · 公投次周", mode === 0 && c.final >= 0 ? "" : "primary") +
      (epEval
        ? button("epilogue", epEval.active ? "街头尾声 · 《" + epEval.active.title + "》" : "公投次周回访手记")
        : "") +
      (mode === 0 ? button("dossier", "《谁能停机》调查卷宗") : "") +
      (families ? button("people", "三户人家 · 二十周手记") : "") +
      button("log", "回看年鉴") +
      renderMedalWallCard() +
      button("reset", "重玩本局", "dark") +
      button("modes", "其他模式");
  }
  if (page === "act4Result" && mode === 0 && c.act4?.active) {
    back = false;
    html = renderActFourFinaleModal(c, activeVoiceId) + renderMedalWallCard();
  }
  if (html && back) html += button("close", done ? "返回结局" : "返回港区", "dark");
  return { html, back };
}
