import {
  ACT4_REGIME_META,
  actFourIssue,
  buildXiaoManReturnWalk,
  enterActFour,
  renderActFourDockSection,
  renderActFourFinaleModal,
  renderXiaoManMemoryOverlay,
  type ReserveFocus,
} from "./act-four.ts";
import {
  applyFieldRemedy,
  computeFieldSpots,
  renderFieldHudCard,
  type LongTermEvidenceId,
} from "./field-ops.ts";
import {
  renderLayersModal,
  renderLedgerModal,
  renderPeopleModal,
  renderTechModal,
  renderWeatherModal,
} from "./gov-views.ts";
import {
  toggleSupplyChain,
  type SupplyChainId,
} from "./bay-life.ts";
import {
  applyRetrofit,
  redevelopLot,
  renderLotEvolutionSection,
  renderTileHudCard,
  type RetrofitId,
} from "./evolution.ts";
import {
  acceptSituationalOffer,
  vetoCradleDrift,
  type CradleOfferId,
} from "./cradle-ai.ts";
import { resolveClash } from "./civic-clash.ts";
import {
  applySandboxPreset,
  defaultSandboxLab,
  recordCampaignChapterWin,
  renderCampaignVoyageStrip,
  renderSandboxWorkshopPanel,
  type ConvoyPerkId,
  type SandboxLabState,
} from "./campaign-voyage.ts";
import {
  acceptCharter,
  acceptCradlePact,
  canTriggerEdict,
  changeAiWithRatchet,
  charterGoalTag,
  charterWard,
  claimCombo,
  detectLiveCombos,
  forceUnplugCost,
  forceUnplugCradle,
  renderSandboxDock,
  triggerEdict,
  type PactId,
} from "./apex.ts";
import {
  ORIGIN_ORDER,
  applyOrigin,
  evaluateCampaignRuleDelta,
  getActiveHazardCalendar,
  recordUnlockedMedals,
  renderIntroOriginSection,
  renderMedalWallCard,
} from "./tide.ts";
import { itinerary } from "./walks.ts";
import {
  defaultDossier,
  renderDay8IssuePanel,
  renderDay11IssuePanel,
  renderDay14IssuePanel,
  renderDay17IssuePanel,
  renderDossierModal,
  renderFollowupCard,
  renderPreVoteOpinionsDisclosure,
} from "./shutdown.ts";
import {
  ACT_VOICE_CLIPS,
  CAST_VOICE_CLIPS,
  CRADLE_VOICE_CLIPS,
  VOICE_CLIPS,
  VOTE_VOICE_CLIPS,
  WELCOME_VOICE_CLIP,
  WELCOME_VOICE_ID,
  renderCradleVoiceButton,
} from "./voices.ts";
import {
  copySaveCodeToClipboard,
  exportSaveBundle,
  importSaveBundle,
  renderSaveTransferModal,
  triggerSaveJsonDownload,
} from "./save-transfer.ts";
import { resolveHarborKeyCommand } from "./shortcuts.ts";
import {
  analyzeStandardBuildChoice,
  analyzeStandardLawChoice,
  analyzeStandardTechChoice,
  closeBuildAnalysisDialog,
  isBuildCoachMuted,
  openBuildAnalysisDialog,
  renderLawAnalysisCard,
  renderPreviewProsConsCard,
  setBuildCoachMuted,
  type BuildChoiceAnalysis,
} from "./build-coach.ts";
import {
  getStandardAct,
  renderActOverviewModal,
  renderCrisisActHeader,
} from "./narrative.ts";
import {
  FACTION_VOTE_DRIVERS,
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
import { modeHref, recordLastMode, renderModeMenu } from "./home.ts";
import {
  computeStandardCoachStep,
  isTutorialSkipped,
  loadPrologueGraduation,
  renderCoachCard,
  renderStandardIntroBriefing,
  renderStandardPromotionBriefing,
  renderWorldGuideModal,
  setTutorialSkipped,
} from "./tutorial.ts";
import { formatStandardBuildToast, spawnBuildToast } from "./fx.ts";
import {
  renderAllWardsFacilityMatrix,
  renderStandardStatModal,
} from "./inspector.ts";
import {
  evaluateEpilogues,
  renderEpilogueModal,
  renderEpiloguePreview,
  renderPreVoteStakeCard,
  renderYearbookEpilogueSection,
} from "./epilogues.ts";
import {
  ROUTE_LABELS,
  applyBlueprintChoice,
  defaultFoundry,
  foundryDaySummary,
  renderDockyardFollowupCard,
  renderFoundryModal,
  type BlueprintChoice,
  type FoundryRoute,
} from "./foundry.ts";
import { householdAvatarPair, portraitQuote } from "./portraits.ts";
import { eventBannerImg, voteBannerImg } from "./banners.ts";
import {
  INHERITANCE_ORDER,
  applyInheritance,
  clearArchivedLegacy,
  legacySummaryLine,
  loadArchivedLegacy,
  renderIntroLegacySection,
  renderResultLegacySection,
  saveArchivedLegacy,
} from "./legacy.ts";
import { DISTANT_CITY_POSES } from "./distant-poses.ts";
import {
  isRenewalWindow,
  recordTreatyChange,
  recordTreatyRenewal,
  renderTradeModal,
  renderTreatyDetailModal,
  treatyExitFee,
  treatyYearbookSummary,
  type TreatyTier,
} from "./treaties.ts";
import { voices, petitions, respond } from "./council.ts";
import { hearing } from "./council-view.ts";
import { projectFamilies, households, net } from "./families.ts";
import { familyCards, accountPage } from "./family-view.ts";
import { calendar, forecast, upcoming } from "./hazards.ts";
import { site, terrainGuide, benefit, slopeCost } from "./sites.ts";
import {
  evaluateStandardLotOption,
  evaluateStandardPlacement,
  renderBuildLensBar,
} from "./placement.ts";
import {
  computeHarborBubbles,
  renderAiProposalGuideNote,
  type HarborBubble,
} from "./bubbles.ts";
import {
  areas,
  decide,
  ratify,
  morning,
  blocks,
  prices,
  buildPrice,
  descriptions,
  technologies,
  acts,
  sectors,
  delegates,
  cities,
  deals,
  modes,
  factions,
  finalOptions,
  newCity,
  duration,
  breakthrough,
  offers,
  choices,
  construct,
  economy,
  issue,
  citizen,
  blocker,
  settle,
  tally,
  mission,
  plan,
  surface,
  type City,
} from "./society.ts";
import { tiles, type State } from "./game.ts";
const get = (q: string) => document.querySelector<HTMLElement>(q)!;
const button = (key: string, text: string, cls = "", disabled = false) =>
  `<button data-cmd="${key}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const row = (a: string, b: string) =>
  `<div class="row"><span>${a}</span>${b}</div>`;
const line = (name: string, text: string) =>
  `<blockquote><strong>${name}</strong>${text}</blockquote>`;
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export const modeMenu = () => renderModeMenu();
const fixedSeed = () => {
  const w =
    typeof window !== "undefined"
      ? (window as { __PORTSIM_SEED__?: number }).__PORTSIM_SEED__
      : undefined;
  if (typeof w === "number" && Number.isInteger(w) && w > 0) return w;
  const q =
    typeof location !== "undefined"
      ? Number(new URLSearchParams(location.search).get("seed"))
      : 0;
  return Number.isInteger(q) && q > 0 ? q : 0;
};
const seed = () => fixedSeed() || Math.floor(Math.random() * 100000) + 1;
export interface CameraControl {
  zoomBy(factor: number): void;
  rotateQuarter(): void;
  resetCamera(): void;
  togglePhoto(): void;
  toggleBirdseye?(): void;
  focusArea?(area: number): void;
  focusLocal?(lx: number, lz: number, targetZoom?: number): void;
}
export function governor(
  mode: number,
  display: (state: State, sel: number, builtTile?: number) => void,
  audio: ReturnType<typeof import("./audio").createAudio>,
  fresh = false,
  promo = false,
  cameraControl?: CameraControl,
) {
  recordLastMode(mode);
  const key = "portsim-city-1-" + mode;
  let c = newCity(mode, seed()),
    area = 0,
    layer = 0,
    selected = -1,
    page = "intro",
    preview = -1,
    member = 0,
    recordDay = 0,
    epiloguePick = -1,
    treatyFocus = 0,
    treatyLens = -1,
    lookCity = -1,
    buildLens = -1,
    pendingBuiltTile = -1,
    lawCoach: { lawId: number; analysis: BuildChoiceAnalysis } | null = null,
    activeBubbles: HarborBubble[] = [],
    walkReturn: "family" | "report" | "map" | "act4" = "family",
    xiaomanPhase = 0.02,
    saveMsg = "",
    saveErr = false,
    muted = false,
    saved = true,
    deckOpen = false,
    deckTab = 0,
    activeFieldSpot = "",
    ratchetNotice = "",
    undo: City | null = null;
  const modal = document.querySelector("dialog")!;
  get("main").classList.add("governor");
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (fresh) {
        muted = Boolean(parsed.muted);
      } else {
        ({ c, area, muted, undo } = parsed);
        page = "";
      }
    }
  } catch {
    saved = false;
  }
  audio.setMuted(muted);
  function autoPlayWelcome() {
    if (mode !== 0 || muted || audio.activeVoiceId() === WELCOME_VOICE_ID)
      return;
    audio.playVoice(WELCOME_VOICE_ID, WELCOME_VOICE_CLIP.dataUri);
  }
  function isIssuePending(
    city: City,
    q: ReturnType<typeof issue>,
  ): boolean {
    if (!q) return false;
    if (q.e >= 100) {
      const q4 = actFourIssue(city);
      return q4 ? q4.chosen < 0 || (q4.chosen === 2 && !q.available) : false;
    }
    return (
      city.decisions[q.e] < 0 || (city.decisions[q.e] === 2 && !q.available)
    );
  }
  function render() {
    try {
      localStorage.setItem(key, JSON.stringify({ c, area, muted, undo }));
    } catch {
      saved = false;
    }
    const r = economy(c),
      t = tally(c),
      last = c.log.at(-1),
      done = c.day > duration(c);
    const groups = voices(c);
    const cases = groups.filter((v) => v.due).length;
    const protests = groups.flatMap((v, i) =>
      v.strike ? [petitions[i].strike] : [],
    );
    const status = protests.length
      ? "行动 " + protests.length
      : cases
        ? "请愿 " + cases
        : "市民";
    const news = last?.voices
      ?.map((v) => v.news)
      .filter(Boolean)
      .join("<br>");
    const families =
      mode === 0 ? (done ? last?.families : projectFamilies(c, r)) : undefined;
    const epEval =
      mode === 0 && c.final >= 0
        ? evaluateEpilogues(c, member, epiloguePick)
        : null;
    const canFollow = !!document.querySelector("section.three");
    const account =
      c.log.find((l) => l.day === recordDay)?.families?.[member] ??
      families?.[member];
    const trail =
      page === "xiaomanWalk" && mode === 0 && c.final >= 0
        ? buildXiaoManReturnWalk(c)
        : (page === "walk" || page === "relocate") && account
          ? itinerary(c, account, member, page === "relocate")
          : undefined;
    if (trail && (walkReturn === "report" || walkReturn === "map")) {
      trail.returnLabel = walkReturn === "map" ? "返回港区" : "返回战报";
      trail.initialPhase =
        typeof matchMedia !== "undefined" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0.23
          : 0.08;
    }
    get("main").classList.toggle("tracking", !!trail);
    const ask = issue(c),
      pending = isIssuePending(c, ask),
      tech = breakthrough(c),
      blocked = blocker(c);
    const alert = upcoming(c);
    const risk = forecast(c, alert?.day);
    const warning = alert
      ? (alert.day === c.day ? "本周" : "第 " + alert.day + " 周") +
        " · " +
        alert.name
      : "";
    const location = selected + 12 * area;
    const proposal = plan(c);
    const name = (idx: number) =>
      areas[Math.floor(idx / 12)] + " " + ((idx % 12) + 1) + " 号地";
    const title = (str: string) =>
      `<small>${modes[mode]}${mode === 0 && !done ? " · " + getStandardAct(c.day).shortTag : ""}　/　第 ${Math.min(c.day, duration(c))} 周</small><h2>${str}</h2>`;
    const total = `累计装运 ${t.cargo} 箱 · 科研 ${t.science}`;
    const recap = `<p>${mission(c)}</p><p>${total}。营业 ${last?.stores ?? r.stores} 家，居民收入 ${last?.income ?? r.income}。</p>`;
    get("header").innerHTML =
      row(
        `<b class="wordmark">临湾市</b>　${button("modes", modes[mode] + " ﹀", "switch")}`,
        button("pause", `第 ${Math.min(c.day, duration(c))} 周 Ⅱ`),
      ) +
      '<div class="stats">' +
      [
        ["资金", c.cash],
        ["余电", r.watts],
        ["算力", r.remaining],
        ["民意", r.mood + "%"],
      ]
        .map(
          ([k, v], i) =>
            `<button type="button" class="stat-cell" data-cmd="stat${i}" aria-label="查看${k}明细"><span>${k}</span><b class="${Number(v) < 0 ? "warn" : ""}">${v}</b></button>`,
        )
        .join("") +
      "</div>";
    const layers = [
      "图层",
      "算力",
      "财富",
      "电网",
      "保障",
      "人物",
      "地形",
      "风险",
    ];
    get("#goal").classList.toggle("terrain", layer === 6 || layer === 7);
    get("main").dataset.area = String(area);
    if (mode === 0 && layer === 0) {
      const act = getStandardAct(c.day);
      const liveStores = last?.stores ?? r.stores;
      const chTag = charterGoalTag(c);
      if (c.act4?.active && !done) {
        const meta4 = ACT4_REGIME_META[c.act4.regime];
        get("#goal").innerHTML =
          `<button type="button" class="goal-act-chip" data-cmd="actBrief">第四幕·${meta4.short} · 剩${27 - c.day}周</button>` +
          `<span>${meta4.name} · 留灯 <b>${liveStores}</b>/3 店</span>`;
      } else {
        get("#goal").innerHTML = done
          ? `<span>终局公投 · 货运 <b>${t.cargo}</b>/320 箱 · 留灯 <b>${liveStores}</b>/3 店</span>`
          : `<button type="button" class="goal-act-chip" data-cmd="actBrief" aria-label="查看三幕纪事与公投倒计时">${act.shortTag} · 剩${act.weeksLeft}周</button><span>货运 <b>${t.cargo}</b>/320 箱 · 留灯 <b>${liveStores}</b>/3 店${chTag ? ` · <b>${chTag}</b>` : ""}</span>`;
      }
    } else {
      get("#goal").textContent = [
        mission(c),
        "青线 · 本区站与用算部门，标注全城配额",
        "金线 · 企业、家庭与商铺的全城收支",
        "橙线 · 用电设施，过载时转红",
        "白线 · 医院的独立接诊能力",
        "点击姓名 · 走访三位街坊",
        terrainGuide(area),
        alert ? warning + " · " + risk.summary : "本局预警已解除",
      ][layer];
    }
    get("#hint").textContent = !saved
      ? "无法保存，请保持页面打开"
      : blocked ||
        (mode === 0 && treatyLens >= 0
          ? "协定网络透视 · " +
            cities[treatyLens] +
            "（标出受益地块与相邻网络差异）"
          : buildLens >= 0 && c.used === -1 && layer === 0
            ? "试放 · " +
              blocks[buildLens] +
              " · 点带角标地块一键预览（切区保留）"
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
    const visiting = page === "visit";
    const coach =
      mode === 0 &&
      !visiting &&
      !trail &&
      !done &&
      !isTutorialSkipped("standard")
        ? computeStandardCoachStep(c, area, selected, !!tech, !!blocked, blocked)
        : null;
    if (
      coach?.tile !== undefined &&
      page === "" &&
      layer === 0 &&
      !get("main").classList.contains("photo")
    )
      get("main").dataset.coachTile = String(coach.tile);
    else delete get("main").dataset.coachTile;
    if (
      coach &&
      c.day <= 2 &&
      !cases &&
      !protests.length &&
      !blocked &&
      buildLens < 0
    )
      get("main").dataset.calmHud = "1";
    else delete get("main").dataset.calmHud;
    const cCls = (id: string, base = "") =>
      coach?.targetId === id ? (base ? base + " coach-pulse" : "coach-pulse") : base;
    get("footer").innerHTML =
      (coach
        ? renderCoachCard(
            coach,
            "cmd",
            audio.activeVoiceId(),
            audio.voiceProgress(),
          )
        : "") +
      '<div class="wards">' +
      areas
        .map((a, i) => button("area" + i, a, i === area ? "dark" : ""))
        .join("") +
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
            cCls(
              "weather",
              alert && alert.day - c.day <= 1 ? "alert gov-ref" : "gov-ref",
            ),
          )
        : "") +
      (() => {
        const dispatchCue =
          !done &&
          ((c.grid.some((k, idx) => k === 2 && !c.off[idx] && !r.active[idx]) &&
            r.capacity >= 8) ||
            (c.tech.includes(6) &&
              r.allocation[4] < 4 &&
              r.remaining >= 4 &&
              !r.managed.includes(4)) ||
            (c.day <= 4 &&
              r.capacity > 0 &&
              r.remaining === r.capacity &&
              c.ai === 0));
        const tradeCue =
          !done &&
          mode === 0 &&
          (isRenewalWindow(c.day) ||
            (c.day >= 2 &&
              c.day <= 3 &&
              c.contracts.every((x) => x === 0)));
        const cmds = ["dispatch", "laws", "trade", "people", "log"];
        const roles = [
          "gov-core",
          "gov-core",
          "gov-pact",
          "gov-core",
          "gov-ref",
        ];
        return ["调度", "法典", "外交", status, "年鉴"]
          .map((a, i) => {
            const isAlert = i === 3 && (cases || protests.length);
            const hasCue =
              !isAlert && ((i === 0 && dispatchCue) || (i === 2 && tradeCue));
            const cls = [
              roles[i],
              isAlert ? "alert" : "",
              hasCue ? "has-cue" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return button(cmds[i], a, cCls(cmds[i], cls));
          })
          .join("");
      })() +
      "</div>" +
      (mode === 0 && treatyLens >= 0
        ? row(
            "网络透视 · " + cities[treatyLens],
            button("mapTreaty" + treatyLens, "关闭透视", "dark"),
          )
        : "") +
      (c.used === -1 && !done && !visiting && !trail && layer === 0
        ? renderBuildLensBar(buildLens)
        : "") +
      '<div class="actions">' +
      (undo
        ? button("undo", "撤销建设")
        : button("guide", "规划建议", cCls("guide"))) +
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
    get("main").classList.toggle("visiting", visiting);
    if (visiting) {
      if (c.final < 0) {
        if (lookCity >= 0 && lookCity <= 2) {
          const pose = DISTANT_CITY_POSES[lookCity];
          get("#goal").textContent = "隔海远眺 · " + pose.name;
          get("#hint").textContent = pose.landmark;
          get("footer").innerHTML =
            '<div class="wards">' +
            DISTANT_CITY_POSES.map((p, i) =>
              button("lookCity" + i, p.name, i === lookCity ? "dark" : ""),
            ).join("") +
            "</div>" +
            row(
              "海湾四城 · 远景地标",
              button("trade", "海湾协定") +
                button("close", "返回临湾港", "dark"),
            );
        } else {
          const latestTrial = c.foundry?.trials.at(-1);
          get("#goal").textContent = "旧港船坞 · 现场巡查";
          get("#hint").textContent = latestTrial
            ? latestTrial.outcome === "hull_ready"
              ? "成品船壳停放中 · " + latestTrial.reason
              : "空船架记录 · " + latestTrial.reason
            : "正在查看社区算力配额与学徒工坊船架";
          get("footer").innerHTML =
            '<div class="wards">' +
            areas
              .map((a, i) => button("visitArea" + i, a, i === area ? "dark" : ""))
              .join("") +
            "</div>" +
            row(
              "第 " + c.day + " 周 · 余电 " + r.watts,
              button("foundry", "开厂与试船") +
                button("close", "返回港区管理", "dark"),
            );
        }
      } else {
        const dawn = morning(c);
        const epCue = epEval?.active
          ? ` · 街头留痕：《${epEval.active.title}》${epEval.active.objectName}`
          : epEval?.resolutionVisit
            ? ` · ${epEval.resolutionVisit.lens}`
            : "";
        get("#goal").textContent = "公投次周 · " + finalOptions[c.final];
        get("#hint").textContent = "实体街区预计营业 " + dawn.stores + " 家" + epCue;
        get("footer").innerHTML =
          '<div class="wards">' +
          areas
            .map((a, i) => button("visitArea" + i, a, i === area ? "dark" : ""))
            .join("") +
          "</div>" +
          row(
            "留在实体城市 " + dawn.stays + "% · 供能 " + dawn.service + "%",
            (mode === 0
              ? button(
                  "epilogue",
                  epEval?.active ? "尾声 · " + epEval.active.title : "次周回访",
                ) + button("dossier", "停机卷宗")
              : "") + button("result", "返回结局", "dark"),
          );
      }
    }
    const policy = (k: number) =>
      button(
        "law" + k,
        `<span class="law-btn-head"><span class="law-btn-title">${acts[k][0]}</span><em class="law-switch ${c.laws[k] ? "on" : "off"}">${c.laws[k] ? "✓ 已启用" : "○ 未启用"}</em></span>` +
          "<small>" +
          acts[k][1] +
          "</small>",
        c.laws[k] ? "selected law-toggle-btn" : "law-toggle-btn",
      );
    let html = "",
      back = true;
    if (done && page === "")
      page = c.act4?.active ? "act4Result" : c.final < 0 ? "vote" : "result";
    if (page === "weather" && mode === 0)
      html = renderWeatherModal(c, title, warning, alert);
    if (page === "layers")
      html = renderLayersModal(layer, alert, title);
    if (page === "resident") {
      const who = [10, 1, 3].indexOf(selected);
      html =
        `<div class="family-banner">${householdAvatarPair(who)}<div>` +
        title(
          families
            ? households[who].name + " · " + families[who].job
            : ["老周 · 码头工人", "阿棠 · 早餐铺老板", "林岚 · 电力工程师"][
                who
              ],
        ) +
        `</div></div>` +
        portraitQuote(
          areas[area] + " · " + households[who].name,
          citizen(c, who),
        ) +
        "<p>" +
        [
          `全城岗位 ${r.jobs} · 转岗 ${r.trained} · 分配收益 ${r.shared}`,
          `周消费 ${r.spending} · 营业 ${r.stores} 家`,
          `余电 ${r.watts} · 医疗 ${r.care} · 自主权 ${r.rights}`,
        ][who] +
        "</p>" +
        (groups[who].due || groups[who].strike
          ? button("council", "前往听证会", "primary")
          : "") +
        (families ? button("family" + who, "查看家庭手记", "primary") : "") +
        (mode === 0 && who === 2 && c.day >= 8
          ? button("dossier", "《谁能停机》调查卷宗")
          : "") +
        button("lot", "查看所在街区");
    }
    if (page === "intro") {
      const grad = mode === 0 ? loadPrologueGraduation() : null;
      const showPromo = Boolean(grad && (promo || !fresh));
      html =
        title(
          mode === 3
            ? [
                "临湾市 · 海运委托",
                "北辰城 · 研究院",
                "星河洲 · 医疗与云端",
                "晴沙港 · 居民持股",
              ][c.chapter]
            : mode === 0
              ? showPromo
                ? "试用期满 · 正式接管四港区"
                : "出任临湾市市长 · 主线简报"
              : "你的第一座算力站",
        ) +
        (mode === 0
          ? showPromo && grad
            ? renderStandardPromotionBriefing(
                grad,
                audio.activeVoiceId(),
                audio.voiceProgress(),
              )
            : renderStandardIntroBriefing(
                audio.activeVoiceId(),
                audio.voiceProgress(),
              )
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
            ? line(
                "断供预警",
                "已签公共云合约。第 5 周前在医院旁建算力站，或取得离线模型。",
              )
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
        button(
          "close",
          mode === 0 ? "开始第 1 周 ›" : "出任市长",
          "primary",
        );
      back = false;
    }
    if (page === "worldGuide")
      html =
        renderWorldGuideModal(
          "standard",
          undefined,
          audio.activeVoiceId(),
          audio.voiceProgress(),
        ) + renderMedalWallCard();
    if (page === "modes") html = modeMenu();
    if (page === "saveTransfer")
      html = renderSaveTransferModal("cmd", mode, undefined, saveMsg, saveErr);
    if (page !== "laws" && lawCoach) lawCoach = null;
    if (page === "act" && mode === 0)
      html = renderActOverviewModal(c, audio.activeVoiceId());
    if (page === "pause")
      html =
        title("市长办公室") +
        recap +
        `<a class="home-return" href="${modeHref(null)}">⌂ 返回游戏首页</a>` +
        (mode === 0
          ? button("actBrief", "📜 三幕纪事与终局战略", "primary")
          : "") +
        button("worldGuide", "🧭 玩法与指标指南") +
        (mode === 0 && isTutorialSkipped("standard")
          ? button("restartTutorial", "🎓 重新开启市长引导")
          : "") +
        button("modes", "切换模式") +
        button("intro", mode === 0 ? "📖 重看故事背景" : "查看委托") +
        (mode === 4
          ? button("sandbox", "沙盒设置 · 资金与科技", "primary")
          : "") +
        button("music", audio.isMusicMuted() ? "开启海港配乐" : "关闭海港配乐") +
        button("cc", audio.isCaptionsEnabled() ? "关闭语音字幕" : "开启语音字幕") +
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
          .map(([n, d], i) =>
            button(
              "unlock" + i,
              n + "<small>" + d + "</small>",
              c.tech.includes(i) ? "selected" : "",
            ),
          )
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
            (
              { 1: "早餐街", 3: "电站", 8: "住宅", 10: "码头" } as Record<
                number,
                string
              >
            )[i],
        )
        .filter(Boolean);
      html =
        title(name(location)) +
        `<p>相邻 · ${neighbors.join("、") || "空地"}　资金 ${c.cash}</p>`;
      const zone = site(location);
      if (alert && risk.marks[location])
        html += line(warning, risk.marks[location] + " · " + alert.tip);
      if (zone)
        html += line(
          zone.name,
          k < 0
            ? zone.rule
            : (c.off[location]
                ? "设施暂停"
                : r.hazard.marks[location] ||
                  benefit(location, k, r.heat).label ||
                  "无运行加成") +
                " · " +
                zone.rule,
        );
      if (k >= 0)
        html +=
          line(blocks[k], descriptions[k]) +
          (k === 2
            ? `<p>${r.active[location] ? "正在运行" : "待机 · 每座需要 8 工业算力，按港区顺序供给"}</p>`
            : "") +
          button("toggle", c.off[location] ? "恢复运行" : "暂停运行", "dark") +
          renderLotEvolutionSection(c, location);
      if ([1, 8, 10, 3].includes(selected))
        html += button("people", "走访街坊");
      if (mode === 0 && selected === 3 && c.day >= 8)
        html += button("dossier", "《谁能停机》调查卷宗", "dark");
      if (mode === 0 && (k === 6 || k === 10 || selected === 10))
        html += button("foundry", "《谁能开厂》算力与工坊");
      if ([0, 3, 4].includes(mode)) {
        const readyHere = detectLiveCombos(c).filter(
          (cb) => cb.ready && cb.wards.includes(area),
        );
        for (const cb of readyHere) {
          html += `<button data-cmd="claimCombo" data-arg="${cb.spec.id}" class="primary">✦ 授牌【${cb.spec.name}】（立得 +${cb.spec.instantCash} 资金）<small>${cb.spec.effectText}</small></button>`;
        }
      }
      if (c.used !== -1) {
        html += "<p>本周已施工，可以先撤销建设。</p>";
        if ([0, 3, 4].includes(mode) && canTriggerEdict(c, 2).ok) {
          html += button(
            "edict2",
            "🛠 急令：工坊连夜扩建（25 资金 · 本周再建一座）",
            "primary",
          );
        }
      } else
        html += options
          .map((i) => {
            const optHint = evaluateStandardLotOption(c, location, i).hint;
            const hintTag = optHint
              ? `<span class="lot-opt-tag tone-${optHint.tone}">✦ ${optHint.detail}</span>`
              : "";
            return button(
              "preview" + i,
              blocks[i] +
                "　● " +
                buildPrice(c, location, i) +
                hintTag +
                "<small>" +
                descriptions[i] +
                "</small>",
              "",
              buildPrice(c, location, i) > c.cash,
            );
          })
          .join("");
    }
    if (page === "preview") {
      const next = construct(c, location, preview)!;
      const diff = economy(next);
      const extra = benefit(location, preview, r.heat);
      const impacts =
        mode === 0
          ? calendar
              .filter((e) => e.day >= c.day)
              .map((e) => {
                const before = forecast(c, e.day),
                  after = forecast(next, e.day);
                return before.summary === after.summary
                  ? ""
                  : line(
                      "第 " + e.day + " 周 · " + e.name + " · 全城损失",
                      before.summary + " → " + after.summary,
                    );
              })
              .join("")
          : "";
      html =
        title(blocks[preview] + " · 施工预览") +
        line(name(location), descriptions[preview]) +
        (mode === 0 && !isTutorialSkipped("standard")
          ? renderPreviewProsConsCard(
              analyzeStandardBuildChoice(c, next, preview, location),
            )
          : "") +
        (site(location)
          ? line(
              site(location)!.name,
              slopeCost(location, preview, c.grid[location])
                ? "含一次性护坡费 20"
                : diff.hazard.marks[location] ||
                    (extra.spending
                      ? extra.label + " · 消费 +" + extra.spending
                      : extra.label ||
                        (c.grid[location] === 6 && area === 0
                          ? "改建免护坡费"
                          : "此设施无地形加成")),
            )
          : "") +
        [
          ["资金", c.cash, next.cash],
          ["余电", r.watts, diff.watts],
          ["可用算力", r.remaining, diff.remaining],
          [
            "装运（港务产值）",
            `${r.cargo} 箱（${r.output}）`,
            `${diff.cargo} 箱（${diff.output}）`,
          ],
          ["就业岗位", `${r.jobs} 人`, `${diff.jobs} 人`],
          ["居民收入", r.income, diff.income],
          ["街区消费", r.spending, diff.spending],
          ["民生留灯（早餐铺）", `${r.stores} 家`, `${diff.stores} 家`],
          ["科研", r.science, diff.science],
          ["民意", r.mood + "%", diff.mood + "%"],
        ]
          .map(([a, b, d]) => row(String(a), `<b>${b}　→　${d}</b>`))
          .join("") +
        impacts +
        (preview === 2
          ? "<p>调度工业算力后才运转。首次周结运行永久裁撤本区夜班岗位，冲击街坊收入与早餐街客流。</p>"
          : "") +
        button(
          "build",
          "确认建设 · " + buildPrice(c, location, preview),
          "primary",
        ) +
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
        c.laws[5]
          ? "《公共算力》自动优先保底至多 8 点"
          : "每点增加居民工资与街区消费",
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
        ([0, 3, 4].includes(mode)
          ? button("toggleDeckFromModal", "⚡ 打开悬浮战术直控舱（背景实时可见）", "dark")
          : "") +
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
          ? button(
              "foundry",
              "⚓ 《谁能开厂》配额与学徒试船 · " +
                ROUTE_LABELS[c.foundry?.route ?? "balanced"],
              "primary",
            )
          : "") +
        '<h2>AI 委托</h2>' +
        (mode === 0 ? renderDispatchAiCustodyHint(c.ai, r.votes) : "") +
        (c.apex
          ? `<p>棘轮耦合度 <b>${c.apex.cradle.coupling}/6</b>${c.apex.cradle.pactWeeksLeft > 0 ? ` · 🔒 接管锁 ≥L${c.apex.cradle.minAi}（剩 ${c.apex.cradle.pactWeeksLeft} 周）` : ""}</p>` +
            (ratchetNotice ? line("委托棘轮提示", ratchetNotice) : "") +
            (c.apex.cradle.pactWeeksLeft > 0
              ? `<div class="pairs">` +
                button(
                  "forceUnplug",
                  `🔌 强行拔除《摇篮》接管锁（${forceUnplugCost(c).cost} 资金）`,
                  "primary",
                  c.cash < forceUnplugCost(c).cost,
                ) +
                renderCradleVoiceButton(1, audio.activeVoiceId()) +
                `</div>`
              : "")
          : "") +
        '<p>高等级包含低等级权限。L4 按工业、医疗、交通、科研、社区、文娱排序。L5 在你未施工时自动落实建议。</p><div class="pairs">' +
        delegates
          .map((a, i) =>
            button("ai" + i, "L" + i + " " + a, i === c.ai ? "dark" : ""),
          )
          .join("") +
        "</div>" +
        (c.ai >= 1 ? button("guide", "查看建议") : "") +
        (() => {
          const pausedCnt = c.grid.filter((k, i) => k >= 0 && c.off[i]).length;
          const autoOpen = r.watts < 0 || r.remaining < 0 || pausedCnt > 0;
          const builtCnt = c.grid.filter((k) => k >= 0).length;
          return (
            `<details class="ward-matrix-fold"${autoOpen ? " open" : ""}>` +
            `<summary><span>🏗 全城四区设施一屏启停（${builtCnt} 座${pausedCnt ? ` · 停机 ${pausedCnt}` : ""}）</span><small>展开 / 收起</small></summary>` +
            renderAllWardsFacilityMatrix(c, {
              compact: true,
              offCmdPrefix: "off",
              resumeCmd: "resumeAll",
              showJump: true,
            }) +
            `</details>`
          );
        })() +
        button("facilities", "独立打开全城设施页");
    }
    if (page === "facilities")
      html =
        title("全城四区设施总览") +
        renderAllWardsFacilityMatrix(c, {
          offCmdPrefix: "off",
          resumeCmd: "resumeAll",
          showJump: true,
        }) +
        button("dispatch", "返回调度");
    if (page === "laws")
      html =
        title("市政法典") +
        `<p>可组合或撤销。预计周收支 ${signed(r.budget)}，收入 ${r.income}，自主权 ${r.rights}。</p>` +
        (families
          ? '<div class="policy-preview">' +
            line(
              "三户本周预计结余",
              families
                .map((a, i) => households[i].name + " " + signed(net(a)))
                .join("　"),
            ) +
            (mode === 0 ? renderLawsCustodyPreview(c, r.votes) : "") +
            "</div>"
          : "") +
        (lawCoach ? renderLawAnalysisCard(lawCoach.analysis) : "") +
        (mode === 0
          ? renderSocialDiagnosisCard(c, "laws") +
            renderSocialCompassCard(c, true)
          : "") +
        renderGroupedLaws(c, policy);
    if (page === "trade")
      html =
        mode === 0
          ? renderTradeModal(c, treatyLens)
          : title("海湾协定") +
            line(
              "临湾市 · 对外事务",
              "普通合约在云端中断周失效，降低自主权。加签本地托管每周多付 6，断网可用。解除普通合约需 25 迁移费，有退出权可免。",
            ) +
            cities
              .map(
                (n, i) =>
                  `<h3>${n}</h3><p>${deals[i]}</p><div class="wards">${["退出", "普通", "本地托管"].map((a, v) => button("deal" + i + v, a, c.contracts[i] === v ? "dark" : "", c.contracts[i] === 1 && v !== 1 && !c.laws[8] && c.cash < 25)).join("")}</div>`,
              )
              .join("") +
            `<p>预计周收支 ${signed(r.budget)} · 剩余算力 ${r.remaining}</p>`;
    if (page === "foundry" && mode === 0) html = renderFoundryModal(c);
    if (page === "treatyDetail" && mode === 0)
      html = renderTreatyDetailModal(c, treatyFocus, treatyLens);
    if (page === "ledger")
      html = renderLedgerModal(c, r, mode, protests, warning, title);
    if (page === "family" && families) {
      const history = c.log.flatMap((l) =>
        l.families ? [l.families[member]] : [],
      );
      if (!done) history.push(families[member]);
      html =
        (canFollow
          ? button(
              "walk",
              "跟随" +
                households[member].name +
                " · 第 " + account!.day + " 周",
              "primary",
            )
          : "") +
        (canFollow &&
        account &&
        c.log[account.day - 2]?.voices?.[member]?.strike &&
        itinerary(c, account, member, true).mode === "move"
          ? button("relocate", "再看这周的搬家")
          : "") +
        accountPage(history, member, recordDay, !done) +
        button("people", "返回三户人家");
    }
    if (page === "council" && mode === 0)
      html =
        title(done ? "听证回顾" : "市民听证会") +
        hearing(c, done, !done ? renderSocialDiagnosisCard(c, "council") : "");
    if (page === "people")
      html = renderPeopleModal(
        c,
        r,
        t.votes,
        mode,
        done,
        cases,
        protests,
        families,
        citizen,
        title,
      );
    if (page === "log")
      html =
        title("城市年鉴") +
        (mode === 0
          ? button("actBrief", "📜 三幕纪事与《摇篮协议》总纲")
          : "") +
        (families ? button("people", "回看三户人家", "primary") : "") +
        (mode === 0 && c.day >= 8
          ? button("dossier", "《谁能停机》调查卷宗")
          : "") +
        (mode === 0
          ? button("foundry", "《谁能开厂》算力与试船记录") +
            line("开厂与试船摘要", foundryDaySummary(c)) +
            line("三城协定摘要", treatyYearbookSummary(c)) +
            line("跨季传承", legacySummaryLine(c))
          : "") +
        (mode === 3
          ? renderCampaignVoyageStrip(c) +
            line("本章专属潮汐法则", evaluateCampaignRuleDelta(c).label)
          : "") +
        (epEval ? renderYearbookEpilogueSection(c, epEval) : "") +
        renderMedalWallCard() +
        recap +
        "<p>科技 · " +
        (c.tech.map((i) => technologies[i][0]).join("、") || "第 3 周解锁") +
        "</p>" +
        c.log
          .slice()
          .reverse()
          .map((a) =>
            line(
              "第 " + a.day + " 周 · " + a.action,
              `${a.cargo} 箱 / ${a.stores} 家 · 收入 ${a.income} · 民意 ${a.mood}%<br>${a.decision ? a.decision + "<br>" : ""}${a.weather ? a.weather + "<br>" : ""}${
                a.voices
                  ?.filter((v) => v.news)
                  .map((v) => v.news + "<br>")
                  .join("") ?? ""
              }${a.story}`,
            ),
          )
          .join("");
    if (page === "tech") html = renderTechModal(c, r, title);
    if (page === "dossier" && mode === 0)
      html = renderDossierModal(c, area, audio.activeVoiceId());
    if (page === "epilogue" && mode === 0 && epEval)
      html = renderEpilogueModal(c, epEval, audio.activeVoiceId());
    if (page === "issue" && ask) {
      const isAct4Issue = ask.e >= 100;
      html =
        title(ask.lines[0]) +
        (mode === 0 && !isAct4Issue ? renderCrisisActHeader(c, ask.e) : "") +
        (isAct4Issue && c.act4
          ? voteBannerImg(c.act4.regime)
          : eventBannerImg(ask.e)) +
        (mode === 0 && !isAct4Issue
          ? renderIssueCustodyBadge(c, r.votes, r.rights, r.care)
          : "") +
        "<p>" +
        ask.lines[1] +
        "</p>" +
        (!isAct4Issue ? renderCrisisDilemmaCard(c, ask.e) : "") +
        (mode === 0 && ask.e === 1
          ? renderDay8IssuePanel(c, audio.activeVoiceId())
          : mode === 0 && ask.e === 2
            ? renderDay11IssuePanel(c, audio.activeVoiceId())
            : mode === 0 && ask.e === 3
              ? renderDay14IssuePanel(c, audio.activeVoiceId())
              : mode === 0 && ask.e === 4
                ? renderDay17IssuePanel(c, audio.activeVoiceId())
                : ask.e === 3
                  ? c.investigated
                    ? line(
                        "调度日志",
                        "电表比通知晚十一分钟降载。手动接管需要独立电网与审计或人工演练。",
                      )
                    : button("check", "比对调度日志与电表", "dark")
                  : "") +
        ask.lines
          .slice(2)
          .map((n, i) =>
            button(
              "resolve" + i,
              n,
              "",
              (i === 0 && c.cash < ask.cost) || (i === 2 && !ask.available),
            ),
          )
          .join("") +
        "<p>确认后立即生效。第三项需满足所列条件，且电力和算力不能超配。</p>";
    }
    if (page === "report" && last)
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
        activeVoiceId: audio.activeVoiceId(),
      });
    if (page === "report") back = false;
    if (page === "vote") {
      back = false;
      html =
        title("最后一次公投") +
        voteBannerImg(t.support >= 50 ? 0 : 1) +
        recap +
        line(
          "摇篮协议",
          "交出 98% 的能源，换取永久托管与富足的模拟生活。六类市民按历周意愿等权计票。",
        ) +
        renderSocialCompassInline(c) +
        `<h2>${t.support}% 支持托管</h2>` +
        factions.map((n, i) => row(n, "<b>" + t.votes[i] + "%</b>")).join("") +
        renderVoteDuelSection(audio.activeVoiceId()) +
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
      if (mode === 0 && c.final >= 0) saveArchivedLegacy(c);
      recordUnlockedMedals(c, t.score);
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
        (epEval ? renderEpiloguePreview(epEval) : "") +
        (mode === 0 ? renderResultLegacySection(c) : "") +
        (mode === 3 ? renderCampaignVoyageStrip(c) : "") +
        (mode === 3 && t.score && c.chapter < 3
          ? button("chapter", "进入下一城", "primary")
          : "") +
        (mode === 3 && t.score && c.chapter === 3
          ? line(
              "四城战役完成",
              "四份委托已交付。新航线把临湾市、北辰城、星河洲和晴沙港连在了一起。",
            ) + button("again", "从第一章重新远航")
          : "") +
        (mode === 0 && c.final >= 0
          ? c.act4?.completed
            ? button("act4Result", "查看第四幕 · 潮汐之后终章答卷", "primary") +
              button("xiaomanWalk", "🎫 多年后：小满归港")
            : c.act4?.active
              ? button("close", "继续第四幕（第 " + c.day + " 周）", "primary")
              : button(
                  "startAct4",
                  "🌊 开启第四幕 · 潮汐之后（第 21–26 周可玩终章）",
                  "primary",
                )
          : "") +
        button("visit", "重返街头 · 公投次周", mode === 0 && c.final >= 0 ? "" : "primary") +
        (epEval
          ? button(
              "epilogue",
              epEval.active
                ? "街头尾声 · 《" + epEval.active.title + "》"
                : "公投次周回访手记",
            )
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
      html = renderActFourFinaleModal(c);
    }
    if (html && back)
      html += button("close", done ? "返回结局" : "返回港区", "dark");
    const scroll = modal.scrollTop;
    const openingModal = Boolean(html && !modal.open);
    const modesOpen =
      modal.dataset.page === page &&
      !!modal.querySelector<HTMLDetailsElement>(".guide-modes")?.open;
    modal.innerHTML = html;
    if (modesOpen)
      modal
        .querySelector<HTMLDetailsElement>(".guide-modes")
        ?.setAttribute("open", "");
    if (html && !modal.open) modal.showModal();
    if (!html) modal.close();
    if (openingModal) audio.syncCaptionLayer();
    if (html) closeBuildAnalysisDialog();
    if (html)
      modal.scrollTop =
        modal.dataset.page === page && page !== "family" ? scroll : 0;
    modal.dataset.page = page;
    const hostParent = document.querySelector("section.three") ?? document.querySelector("section");
    let deckHost = document.getElementById("sandboxDeckHost");
    if (!deckHost && hostParent) {
      deckHost = document.createElement("div");
      deckHost.id = "sandboxDeckHost";
      hostParent.append(deckHost);
    }
    const showDeck =
      deckOpen &&
      !html &&
      !visiting &&
      !trail &&
      !done &&
      [0, 3, 4].includes(mode) &&
      !get("main").classList.contains("photo");
    if (showDeck && deckHost) {
      get("main").dataset.deckOpen = "1";
      deckHost.hidden = false;
      deckHost.innerHTML = renderSandboxDock(
        c,
        area,
        deckTab,
        r,
        ratchetNotice,
        audio.activeVoiceId(),
        {
          storm: r.hazard.storm,
          workerStrike: Boolean(groups[0]?.strike),
          hasPendingPetition: cases > 0,
        },
      );
    } else if (deckHost) {
      delete get("main").dataset.deckOpen;
      deckHost.hidden = true;
      deckHost.innerHTML = "";
    }
    let tileHudHost = document.getElementById("tileHudCardHost");
    if (!tileHudHost && hostParent) {
      tileHudHost = document.createElement("div");
      tileHudHost.id = "tileHudCardHost";
      hostParent.append(tileHudHost);
    }
    const selLoc = selected >= 0 ? area * 12 + selected : -1;
    const showTileHud =
      !html &&
      !showDeck &&
      !visiting &&
      !trail &&
      !done &&
      layer === 0 &&
      selected >= 0 &&
      selLoc >= 0 &&
      c.grid[selLoc] >= 0 &&
      c.grid[selLoc] !== 6 &&
      !get("main").classList.contains("photo");
    if (showTileHud && tileHudHost) {
      tileHudHost.hidden = false;
      tileHudHost.innerHTML = renderTileHudCard(c, area, selected, r);
    } else if (tileHudHost) {
      tileHudHost.hidden = true;
      tileHudHost.innerHTML = "";
    }
    let fieldHudHost = document.getElementById("fieldHudCardHost");
    if (!fieldHudHost && hostParent) {
      fieldHudHost = document.createElement("div");
      fieldHudHost.id = "fieldHudCardHost";
      hostParent.append(fieldHudHost);
    }
    if (activeFieldSpot) get("main").dataset.fieldSpot = activeFieldSpot;
    else delete get("main").dataset.fieldSpot;
    const showFieldHud =
      Boolean(activeFieldSpot) &&
      !html &&
      !showDeck &&
      !showTileHud &&
      !visiting &&
      !trail &&
      !done &&
      layer === 0 &&
      !get("main").classList.contains("photo");
    if (showFieldHud && fieldHudHost) {
      const fHtml = renderFieldHudCard(c, area, activeFieldSpot, audio.activeVoiceId());
      if (fHtml) {
        fieldHudHost.hidden = false;
        fieldHudHost.innerHTML = fHtml;
      } else {
        activeFieldSpot = "";
        delete get("main").dataset.fieldSpot;
        fieldHudHost.hidden = true;
        fieldHudHost.innerHTML = "";
      }
    } else if (fieldHudHost) {
      fieldHudHost.hidden = true;
      fieldHudHost.innerHTML = "";
    }
    let xmHost = document.getElementById("xiaomanMemoryHost");
    if (!xmHost && hostParent) {
      xmHost = document.createElement("div");
      xmHost.id = "xiaomanMemoryHost";
      hostParent.append(xmHost);
    }
    if (page === "xiaomanWalk" && mode === 0 && c.final >= 0 && xmHost) {
      xmHost.hidden = false;
      xmHost.innerHTML = renderXiaoManMemoryOverlay(c, xiaomanPhase);
    } else if (xmHost) {
      xmHost.hidden = true;
      xmHost.innerHTML = "";
    }
    const surfaceView = surface(
      c,
      trail?.area ?? area,
      trail ? 0 : layer,
      trail ? -1 : treatyLens,
      trail ? -1 : lookCity,
    );
    if (trail && surfaceView.city) {
      surfaceView.city.follow = trail;
      surfaceView.city.walkers = [trail];
      const past = c.log[trail.day - 1];
      if (past) {
        surfaceView.city.stores = past.stores;
        const event = forecast(c, trail.day);
        surfaceView.city.rain = event.storm || event.flood;
        surfaceView.city.closed = event.storm;
        surfaceView.city.hot =
          event.event?.kind === "dry" || event.event?.kind === "hot";
        surfaceView.day = [4, 13].includes(trail.day) ? 4 : 1;
      }
    }
    if (!trail && surfaceView.city) {
      if (page === "preview" && selected >= 0 && preview >= 0) {
        const previewLinks = evaluateStandardLotOption(
          c,
          area * 12 + selected,
          preview,
        ).links;
        if (previewLinks.length) surfaceView.hintLinks = previewLinks;
      } else if (
        buildLens >= 0 &&
        c.used === -1 &&
        layer === 0 &&
        !done &&
        !visiting
      ) {
        const overlay = evaluateStandardPlacement(c, area, buildLens);
        if (Object.keys(overlay.hints).length)
          surfaceView.pinHints = overlay.hints;
        if (Object.keys(overlay.hoverLinks).length)
          surfaceView.hoverLinks = overlay.hoverLinks;
      }
      if (
        layer === 0 &&
        buildLens < 0 &&
        treatyLens < 0 &&
        !done &&
        !visiting
      ) {
        activeBubbles = computeHarborBubbles(c, area);
        if (activeBubbles.length) surfaceView.bubbles = activeBubbles;
      } else {
        activeBubbles = [];
      }
    } else {
      activeBubbles = [];
    }
    const builtTile = pendingBuiltTile;
    pendingBuiltTile = -1;
    display(surfaceView, trail ? -1 : selected, builtTile >= 0 ? builtTile : undefined);
  }
  function act(key: string, arg = "") {
    const id = Number(key.match(/\d+$/)?.[0] ?? 0),
      cmd = key.replace(/\d+$/, "");
    const idx = selected + area * 12;
    audio.unlock();
    if (cmd === "toggleDeck") {
      deckOpen = !deckOpen;
      if (deckOpen) {
        page = "";
        activeFieldSpot = "";
      }
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "fieldSpot") {
      const spots = computeFieldSpots(c, area);
      const sp = spots.find((x) => x.id === arg);
      if (activeFieldSpot === arg) {
        activeFieldSpot = "";
      } else {
        activeFieldSpot = arg;
        selected = -1;
        deckOpen = false;
        page = "";
        if (sp) cameraControl?.focusLocal?.(sp.localX, sp.localZ, 1.55);
      }
      audio.play("click");
      render();
      return;
    } else if (cmd === "closeFieldHud") {
      activeFieldSpot = "";
      audio.play("click");
      render();
      return;
    } else if (cmd === "fieldFoundryRoute" && mode === 0) {
      const routes: FoundryRoute[] = ["balanced", "quota", "apprentice", "central"];
      c.foundry ??= defaultFoundry();
      c.foundry.route = routes[Number(arg)] ?? "balanced";
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "fieldFoundryEx" && mode === 0) {
      c.foundry ??= defaultFoundry();
      c.foundry.exclusiveDispatch = !c.foundry.exclusiveDispatch;
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "fieldBlueprint" && mode === 0) {
      const choicesBP: BlueprintChoice[] = ["public", "license", "coop"];
      const res = applyBlueprintChoice(c, choicesBP[Number(arg)] ?? "public");
      c.foundry = res.foundry;
      c.cash += res.cashDelta;
      audio.play("stamp");
      render();
      return;
    } else if (cmd === "fieldKioskAct" && mode === 0) {
      c.dossier ??= defaultDossier();
      if (arg === "roster") c.dossier.day8RosterChecked = true;
      else if (arg === "check") {
        c.investigated = true;
        c.dossier.day14MeterChecked = true;
      } else if (arg === "keeper") c.dossier.day14KeeperAsked = true;
      else if (arg === "override") c.dossier.protocol = "override";
      else if (arg === "cosign") c.dossier.protocol = "cosign";
      audio.play("stamp");
      render();
      return;
    } else if (cmd === "fieldClash") {
      const res = resolveClash(c, id as 0 | 1 | 2);
      if (res.ok) {
        c = res.city;
        activeFieldSpot = "";
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "applyRemedy" && mode === 0) {
      const res = applyFieldRemedy(c, arg as LongTermEvidenceId);
      if (res.ok) {
        c = res.city;
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (key === "startAct4" && mode === 0 && c.final >= 0) {
      c = enterActFour(c);
      activeFieldSpot = "";
      selected = -1;
      page = "";
      audio.play("day");
      render();
      return;
    } else if (cmd === "act4Result" && mode === 0 && c.act4?.active) {
      page = "act4Result";
      audio.play("click");
      render();
      return;
    } else if (key === "result20" && mode === 0 && c.final >= 0) {
      page = "result";
      audio.play("click");
      render();
      return;
    } else if (cmd === "xiaomanWalk" && mode === 0 && c.final >= 0) {
      area = 0;
      layer = 0;
      selected = -1;
      deckOpen = false;
      activeFieldSpot = "";
      xiaomanPhase = 0.02;
      walkReturn = c.act4?.completed ? "act4" : "family";
      page = "xiaomanWalk";
      audio.play("click");
      render();
      return;
    } else if (cmd === "act4Reserve" && c.act4?.active) {
      c = { ...c, act4: { ...c.act4, reserveFocus: arg as ReserveFocus } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "act4Mobilize" && c.act4?.active) {
      c = { ...c, act4: { ...c.act4, coopMobilize: !c.act4.coopMobilize } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "act4Transfer" && c.act4?.active) {
      const val = Math.max(-1, Math.min(1, Number(arg))) as -1 | 0 | 1;
      c = { ...c, act4: { ...c.act4, gridTransfer: val } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "act4Pass" && c.act4?.active) {
      c = { ...c, act4: { ...c.act4, passSubsidy: !c.act4.passSubsidy } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "toggleDeckFromModal") {
      page = "";
      deckOpen = true;
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "deckTab") {
      const maxTab = mode === 4 ? 3 : 2;
      deckTab = Math.max(0, Math.min(maxTab, id));
      deckOpen = true;
      audio.play("click");
      render();
      return;
    } else if (cmd === "toggleChain") {
      const res = toggleSupplyChain(c, arg as SupplyChainId);
      if (res.ok) {
        c = res.city;
        audio.play(res.active ? "tech" : "toggle");
      }
      render();
      return;
    } else if (cmd === "retrofitLot") {
      const [locStr, rid] = arg.split(":");
      const res = applyRetrofit(c, Number(locStr), rid as RetrofitId);
      if (res.ok) {
        c = res.city;
        audio.play("build");
        spawnBuildToast(Number(locStr) % 12, {
          title: "二阶改造完成",
          chips: ["★ 已升级"],
          tone: "good",
        });
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "redevelopLot") {
      const loc = Number(arg);
      const res = redevelopLot(c, loc);
      if (res.ok) {
        c = res.city;
        selected = -1;
        page = "";
        audio.play("undo");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "openLotModal") {
      page = "lot";
      audio.play("click");
      render();
      return;
    } else if (cmd === "closeTileHud") {
      selected = -1;
      page = "";
      audio.play("click");
      render();
      return;
    } else if (cmd === "acceptCradleOffer") {
      const res = acceptSituationalOffer(c, arg as CradleOfferId);
      if (res.ok) {
        c = res.city;
        ratchetNotice = res.notice;
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "vetoDrift") {
      const res = vetoCradleDrift(c);
      if (res.ok) {
        c = res.city;
        audio.play("win");
      } else {
        audio.play("warn");
      }
      ratchetNotice = res.notice;
      render();
      return;
    } else if (cmd === "resolveClash") {
      const res = resolveClash(c, id as 0 | 1 | 2);
      if (res.ok) {
        c = res.city;
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      page = "council";
      render();
      return;
    } else if (cmd === "pickConvoy" && mode === 3 && c.campaign) {
      if (c.campaign.unlockedPerks.includes(arg as ConvoyPerkId)) {
        c = {
          ...c,
          campaign: { ...c.campaign, activePerk: arg as ConvoyPerkId },
        };
        audio.play("toggle");
      }
      render();
      return;
    } else if (cmd === "sbFreeBuild" && mode === 4) {
      const lab = c.sandboxLab ?? defaultSandboxLab();
      c = { ...c, sandboxLab: { ...lab, freeBuild: !lab.freeBuild }, used: -1 };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "sbWeather" && mode === 4) {
      const lab = c.sandboxLab ?? defaultSandboxLab();
      c = {
        ...c,
        sandboxLab: {
          ...lab,
          weatherOverride: arg as SandboxLabState["weatherOverride"],
        },
      };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "sbPreset" && mode === 4) {
      c = applySandboxPreset(
        c,
        arg === "blacklight_megaport" ? "blacklight_megaport" : "garden_commons",
        area,
      );
      audio.play("build");
      render();
      return;
    } else if (cmd === "sbClearWard" && mode === 4) {
      c = applySandboxPreset(c, "clear_ward", area);
      selected = -1;
      audio.play("undo");
      render();
      return;
    } else if (cmd === "sbAllLaws" && mode === 4) {
      c = { ...c, laws: c.laws.map(() => true) };
      audio.play("stamp");
      render();
      return;
    } else if (cmd === "claimCombo") {
      const res = claimCombo(c, arg);
      if (res.claimed) {
        c = res.city;
        audio.play("win");
        if (selected >= 0) {
          spawnBuildToast(selected, {
            title: "阵型授牌",
            chips: [`+${res.cashDelta} 资金`],
            tone: "good",
          });
        }
      }
      render();
      return;
    } else if (cmd === "charterWard") {
      const res = charterWard(c, id);
      if (res.ok) {
        c = res.city;
        audio.play("win");
        if (id >= 0 && id <= 3) cameraControl?.focusArea?.(id);
      }
      render();
      return;
    } else if (cmd === "acceptCharter") {
      const res = acceptCharter(c, arg);
      if (res.ok) {
        c = res.city;
        audio.play("stamp");
      }
      render();
      return;
    } else if (cmd === "edict") {
      const res = triggerEdict(c, id);
      if (res.ok) {
        c = res.city;
        if (id === 2) {
          undo = null;
          page = "";
        }
        audio.play("tech");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "acceptPact") {
      const res = acceptCradlePact(c, arg as PactId);
      if (res.ok) {
        c = res.city;
        ratchetNotice = "已签署《摇篮》接管契约（可在第三页签或调度页拔除）。";
        audio.play("stamp");
        const offerClip = CRADLE_VOICE_CLIPS[0];
        if (offerClip && !muted) {
          audio.playVoice(offerClip.index, offerClip.dataUri, () => render());
        }
      }
      render();
      return;
    } else if (cmd === "forceUnplug") {
      const res = forceUnplugCradle(c);
      if (res.ok) c = res.city;
      ratchetNotice = res.notice;
      audio.play(res.ok ? "toggle" : "warn");
      if (res.ok && !muted) {
        const warnClip = CRADLE_VOICE_CLIPS[1];
        if (warnClip) {
          audio.playVoice(warnClip.index, warnClip.dataUri, () => render());
        }
      }
      render();
      return;
    } else if (cmd === "origin" && mode === 0 && c.day === 1 && c.used === -1) {
      const kind = ORIGIN_ORDER[id] ?? "standard";
      const dyn = Boolean(c.tide?.dynamic);
      c = applyOrigin(newCity(0, c.seed), kind, dyn);
      undo = null;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
      audio.play("click");
      render();
      return;
    } else if (cmd === "toggleDynamic" && mode === 0 && c.day === 1) {
      c = {
        ...c,
        tide: {
          origin: c.tide?.origin ?? "standard",
          dynamic: !c.tide?.dynamic,
        },
      };
      page = "intro";
      audio.play("toggle");
      render();
      return;
    }
    if (
      cmd !== "playVoice" &&
      cmd !== "playCast" &&
      cmd !== "playVote" &&
      cmd !== "playAct" &&
      cmd !== "playCradle" &&
      cmd !== "toggle" &&
      cmd !== "off" &&
      cmd !== "statOff" &&
      cmd !== "resumeAll" &&
      cmd !== "statResumeAll" &&
      cmd !== "law" &&
      cmd !== "prescribe" &&
      cmd !== "deal" &&
      cmd !== "resolve"
    )
      audio.play("click");
    if (
      [
        "close",
        "resolve",
        "next",
        "end",
        "inspectGrid",
        "visit",
        "epilogue",
        "dossier",
        "log",
        "people",
        "trade",
        "foundry",
        "chapter",
        "again",
        "same",
        "fresh",
        "reset",
        "modes",
        "saveTransfer",
        "intro",
        "pause",
        "worldGuide",
        "restartTutorial",
        "witness",
        "witnessMove",
        "witnessToday",
        "bubble",
      ].includes(cmd)
    ) {
      audio.stopVoice();
    }
    if (cmd === "playCast") {
      const clip = CAST_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playVote") {
      const clip = VOTE_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playAct") {
      const clip = ACT_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playCradle") {
      const clip = CRADLE_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playVoice") {
      const clip = VOICE_CLIPS[id];
      if (clip) audio.playVoice(id, clip.dataUri, () => render());
    } else if ((cmd === "walk" || cmd === "relocate") && mode === 0) {
      buildLens = -1;
      walkReturn = "family";
      page = cmd;
    } else if (
      (cmd === "witness" ||
        cmd === "witnessMove" ||
        cmd === "witnessToday") &&
      mode === 0
    ) {
      buildLens = -1;
      member = Math.max(0, Math.min(2, id));
      recordDay = cmd === "witnessToday" ? 0 : (c.log.at(-1)?.day ?? 0);
      walkReturn = "report";
      page = cmd === "witnessMove" ? "relocate" : "walk";
    } else if (cmd === "bubble") {
      const bb = activeBubbles[id];
      if (!bb) return;
      const a = bb.action;
      if (a.type === "preview") {
        area = a.area;
        selected = a.tile;
        preview = a.block;
        layer = 0;
        buildLens = -1;
        page = "preview";
      } else if (a.type === "modal") {
        if (a.page === "dossier" && mode === 0) {
          if (c.day === 9) {
            c.dossier ??= defaultDossier();
            c.dossier.day9Visited = true;
          }
          if (c.day >= 15) {
            c.dossier ??= defaultDossier();
            c.dossier.day15Visited = true;
          }
        }
        page = a.page;
      } else if (a.type === "resident") {
        area = a.area;
        selected = a.tile;
        layer = 5;
        page = "resident";
      } else if (a.type === "family") {
        member = a.member;
        recordDay = 0;
        epiloguePick = -1;
        page = "family";
      } else if (a.type === "witness" && mode === 0) {
        buildLens = -1;
        member = Math.max(0, Math.min(2, a.member));
        recordDay = c.log.at(-1)?.day ?? 0;
        walkReturn = "map";
        page = a.relocate ? "relocate" : "walk";
      }
    } else if (cmd === "returnFamily") {
      if (walkReturn === "act4") {
        walkReturn = "family";
        page = c.act4?.completed ? "act4Result" : "result";
      } else if (walkReturn === "report") {
        walkReturn = "family";
        page = "report";
      } else if (walkReturn === "map") {
        walkReturn = "family";
        page = "";
        selected = -1;
      } else if (page === "xiaomanWalk") {
        page = c.act4?.completed ? "act4Result" : "result";
      } else {
        page = "family";
      }
    }
    else if (cmd === "respond") {
      c = respond(c, id);
      page = "council";
    } else if (cmd === "family" || cmd === "switchFamily") {
      member = id;
      epiloguePick = -1;
      if (cmd === "family") recordDay = 0;
      page = "family";
    } else if (cmd === "record") {
      recordDay = id;
    } else if (cmd === "fund" && mode === 4) c.cash += 500;
    else if (cmd === "unlock" && mode === 4)
      c.tech = c.tech.includes(id)
        ? c.tech.filter((k) => k !== id)
        : [...c.tech, id];
    else if (cmd === "visitArea") {
      area = id;
      lookCity = -1;
    } else if (cmd === "visit") {
      buildLens = -1;
      layer = 0;
      lookCity = -1;
      page = "visit";
      selected = -1;
    } else if (cmd === "layer") {
      if (id > 0) buildLens = -1;
      layer = id;
      lookCity = -1;
      page = "";
      selected = -1;
    } else if (cmd === "lens") {
      buildLens = buildLens === id ? -1 : id;
      layer = 0;
      lookCity = -1;
      page = "";
      selected = -1;
    } else if (cmd === "lensOff") {
      buildLens = -1;
    } else if (cmd === "area") {
      area = id;
      lookCity = -1;
      activeFieldSpot = "";
      page = "";
      selected = -1;
    } else if (cmd === "close") {
      page = "";
      lookCity = -1;
      selected = -1;
      walkReturn = "family";
    } else if (cmd === "audio") {
      muted = !muted;
      audio.setMuted(muted);
    } else if (cmd === "music") {
      audio.setMusicMuted(!audio.isMusicMuted());
    } else if (cmd === "cc") {
      audio.setCaptionsEnabled(!audio.isCaptionsEnabled());
    } else if (cmd === "saveTransfer") {
      saveMsg = "";
      saveErr = false;
      page = "saveTransfer";
    } else if (cmd === "copySaveCode") {
      const { code } = exportSaveBundle(mode);
      copySaveCodeToClipboard(code, modal).then((ok) => {
        saveMsg = ok
          ? "✓ 已复制 PS1: 存档码，可粘贴到其他设备导入。"
          : "请全选上方文本框手动复制存档码。";
        saveErr = !ok;
        render();
      });
      return;
    } else if (cmd === "downloadSaveJson") {
      const { json } = exportSaveBundle(mode);
      triggerSaveJsonDownload(json);
      saveMsg = "✓ 已生成 .json 离线备份文件。";
      saveErr = false;
    } else if (cmd === "applySaveImport") {
      const raw =
        modal.querySelector<HTMLTextAreaElement>("[data-save-import]")?.value ??
        "";
      const res = importSaveBundle(raw);
      if (!res.ok) {
        audio.play("warn");
        saveMsg = res.error;
        saveErr = true;
      } else {
        audio.play("stamp");
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || "null");
          if (parsed?.c) {
            ({ c, area, muted, undo } = parsed);
            audio.setMuted(Boolean(muted));
            selected = -1;
            buildLens = -1;
            lawCoach = null;
          }
        } catch {}
        saveMsg = `✓ 已导入 ${res.slotCount} 个存档槽位（${res.summary}）。`;
        saveErr = false;
      }
      page = "saveTransfer";
    } else if (cmd === "stat") {
      page = "stat" + Math.max(0, Math.min(3, id));
    } else if (cmd === "statOff") {
      c.off[id] = !c.off[id];
      audio.play("toggle");
    } else if (cmd === "statResumeAll" || cmd === "resumeAll") {
      c.off.fill(false);
      audio.play("toggle");
    } else if (cmd === "jumpLot") {
      area = Math.floor(id / 12);
      selected = id % 12;
      layer = 0;
      lookCity = -1;
      page = "";
    } else if (["chapter", "again", "same", "fresh"].includes(cmd)) {
      const nextCarry =
        mode === 3 && cmd === "chapter"
          ? recordCampaignChapterWin(c)
          : mode === 3 && cmd === "same"
            ? c.campaign
            : undefined;
      c = newCity(
        mode,
        cmd === "same"
          ? c.seed
          : fixedSeed()
            ? (c.seed % 100000) + 1
            : seed(),
        mode === 3 && cmd !== "again"
          ? c.chapter + Number(cmd === "chapter")
          : 0,
      );
      if (nextCarry) c.campaign = nextCarry;
      undo = null;
      area = 0;
      layer = 0;
      selected = -1;
      epiloguePick = -1;
      treatyFocus = 0;
      treatyLens = -1;
      lookCity = -1;
      buildLens = -1;
      walkReturn = "family";
      lawCoach = null;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
      autoPlayWelcome();
    } else if (cmd === "preview") {
      preview = id;
      page = "preview";
    } else if (cmd === "recommend") {
      const next = plan(c);
      if (next) {
        area = Math.floor(next.used / 12);
        selected = next.used % 12;
        preview = next.grid[next.used];
        page = "preview";
      }
    } else if (cmd === "build") {
      const before = c;
      const builtLocal = selected;
      const builtLoc = idx;
      const builtKind = preview;
      const next = construct(c, idx, preview);
      if (next) {
        undo = structuredClone(c);
        c = next;
        buildLens = -1;
        pendingBuiltTile = builtLocal;
        page = "";
        selected = -1;
        audio.play("build");
        spawnBuildToast(builtLocal, formatStandardBuildToast(before, next, builtKind));
        if (
          mode === 0 &&
          !isTutorialSkipped("standard") &&
          !isBuildCoachMuted("standard")
        ) {
          const analysis = analyzeStandardBuildChoice(
            before,
            c,
            builtKind,
            builtLoc,
          );
          render();
          openBuildAnalysisDialog(analysis, {
            onUndo: () => act("undo"),
            onMute: () => setBuildCoachMuted("standard", true),
          });
          return;
        }
      }
    } else if (cmd === "undo" && undo && c.used >= 0) {
      closeBuildAnalysisDialog();
      // Pre-1.3 saves paid the base price, including on slopes.
      c.cash += c.paid ?? prices[c.grid[c.used]];
      c.paid = 0;
      c.grid[c.used] = undo.grid[c.used];
      c.off[c.used] = undo.off[c.used];
      c.used = -1;
      undo = null;
      audio.play("undo");
    } else if (cmd === "toggle" || cmd === "off") {
      const i = cmd === "off" ? id : idx;
      c.off[i] = !c.off[i];
      audio.play("toggle");
    } else if (cmd === "law") {
      const before = structuredClone(c);
      c.laws[id] = !c.laws[id];
      audio.play("stamp");
      if (
        mode === 0 &&
        !isTutorialSkipped("standard") &&
        !isBuildCoachMuted("standard")
      ) {
        lawCoach = {
          lawId: id,
          analysis: analyzeStandardLawChoice(before, c, id),
        };
        render();
        modal.scrollTop = 0;
        return;
      } else {
        lawCoach = null;
      }
    } else if (cmd === "prescribe") {
      const before = structuredClone(c);
      if (!c.laws[id]) c.laws[id] = true;
      audio.play("stamp");
      page = "laws";
      if (
        mode === 0 &&
        !isTutorialSkipped("standard") &&
        !isBuildCoachMuted("standard")
      ) {
        lawCoach = {
          lawId: id,
          analysis: analyzeStandardLawChoice(before, c, id),
        };
      } else {
        lawCoach = null;
      }
      render();
      modal.scrollTop = 0;
      return;
    } else if (cmd === "undoLaw" && lawCoach) {
      c.laws[lawCoach.lawId] = !c.laws[lawCoach.lawId];
      lawCoach = null;
      audio.play("undo");
      page = "laws";
    } else if (cmd === "okLaw") {
      lawCoach = null;
      page = "laws";
    } else if (cmd === "muteCoach") {
      setBuildCoachMuted("standard", true);
      lawCoach = null;
      page = "laws";
    } else if (cmd === "deal") {
      const i = Math.floor(id / 10),
        v = id % 10;
      const fee = c.contracts[i] === 1 && v !== 1 ? treatyExitFee(c, c.contracts[i]) : 0;
      if (fee) c.cash -= fee;
      c.contracts[i] = v;
      if (mode === 0) {
        c.treaties = recordTreatyChange(c, i, v as TreatyTier, fee);
      }
      audio.play("stamp");
    } else if (cmd === "foundry" && mode === 0) {
      page = "foundry";
    } else if (cmd === "foundryRoute" && mode === 0) {
      const routes: FoundryRoute[] = ["balanced", "quota", "apprentice", "central"];
      c.foundry ??= defaultFoundry();
      c.foundry.route = routes[id] ?? "balanced";
      page = "foundry";
    } else if (cmd === "foundryExclusive" && mode === 0) {
      c.foundry ??= defaultFoundry();
      c.foundry.exclusiveDispatch = !c.foundry.exclusiveDispatch;
      page = "foundry";
    } else if (cmd === "blueprint" && mode === 0) {
      const choicesBP: BlueprintChoice[] = ["public", "license", "coop"];
      const res = applyBlueprintChoice(c, choicesBP[id] ?? "public");
      c.foundry = res.foundry;
      c.cash += res.cashDelta;
      page = "foundry";
    } else if (cmd === "inspectFoundry" && mode === 0) {
      area = 0;
      layer = 0;
      lookCity = -1;
      selected = -1;
      page = "visit";
    } else if (cmd === "lookCity" && mode === 0) {
      lookCity = Math.max(0, Math.min(2, id));
      selected = -1;
      layer = 0;
      page = "visit";
    } else if (cmd === "applyHeir" && mode === 0 && c.day === 1 && c.used === -1) {
      const archived = loadArchivedLegacy();
      const kind = INHERITANCE_ORDER[id] ?? "blueprint";
      c = applyInheritance(newCity(0, c.seed), kind, archived);
      undo = null;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
    } else if (cmd === "clearHeir" && mode === 0 && c.day === 1 && c.used === -1) {
      c = newCity(0, c.seed);
      undo = null;
      page = "intro";
    } else if (cmd === "launchHeir" && mode === 0) {
      const archived = saveArchivedLegacy(c);
      const kind = INHERITANCE_ORDER[id] ?? "blueprint";
      c = applyInheritance(newCity(0, seed()), kind, archived);
      undo = null;
      area = 0;
      layer = 0;
      selected = -1;
      epiloguePick = -1;
      treatyFocus = 0;
      treatyLens = -1;
      lookCity = -1;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
    } else if (cmd === "exitPreview" && mode === 0) {
      lookCity = -1;
      treatyFocus = Math.max(0, Math.min(2, id));
      page = "treatyDetail";
    } else if (cmd === "trade") {
      lookCity = -1;
      page = "trade";
    } else if (cmd === "renewTreaty" && mode === 0) {
      const ci = Math.max(0, Math.min(2, id));
      c.treaties = recordTreatyRenewal(c, ci, "renew");
      treatyFocus = ci;
      page = "treatyDetail";
    } else if (cmd === "rejectTreaty" && mode === 0) {
      const ci = Math.max(0, Math.min(2, id));
      c.treaties = recordTreatyRenewal(c, ci, "reject");
      treatyFocus = ci;
      page = "treatyDetail";
    } else if (cmd === "mapTreaty" && mode === 0) {
      const ci = Math.max(0, Math.min(2, id));
      treatyLens = treatyLens === ci ? -1 : ci;
      lookCity = -1;
      layer = 0;
      selected = -1;
      page = "";
    } else if (cmd === "more" || cmd === "less")
      c.levels[id] += cmd === "more" ? 4 : -4;
    else if (cmd === "suggest")
      c.levels = economy({ ...c, ai: 4 }).allocation.map(
        (n) => Math.floor(n / 4) * 4,
      );
    else if (cmd === "zero") c.levels.fill(0);
    else if (cmd === "ai") {
      const res = changeAiWithRatchet(c, id);
      c = res.city;
      ratchetNotice = res.notice;
      audio.play(res.blocked ? "warn" : "toggle");
      if (res.blocked && !muted) {
        const warnClip = CRADLE_VOICE_CLIPS[1];
        if (warnClip) {
          audio.playVoice(warnClip.index, warnClip.dataUri, () => render());
        }
      }
    }
    else if (cmd === "tech") {
      const before = structuredClone(c);
      c.tech.push(id);
      page = "";
      audio.play("tech");
      if (
        mode === 0 &&
        !isTutorialSkipped("standard") &&
        !isBuildCoachMuted("standard")
      ) {
        const analysis = analyzeStandardTechChoice(before, c, id);
        render();
        openBuildAnalysisDialog(analysis, {
          onUndo: () => {
            c.tech = c.tech.filter((k) => k !== id);
            page = "tech";
            render();
          },
          onMute: () => setBuildCoachMuted("standard", true),
        });
        return;
      }
    } else if (cmd === "check") {
      c.investigated = true;
      if (mode === 0) {
        c.dossier ??= defaultDossier();
        c.dossier.day14MeterChecked = true;
      }
    } else if (cmd === "roster" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day8RosterChecked = true;
    } else if (cmd === "opinions" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day11OpinionsChecked = true;
    } else if (cmd === "elevator" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day11ElevatorChecked = true;
    } else if (cmd === "elevPolicy" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.elevatorPolicy = id === 2 ? "platform_auto" : "recheck_window";
    } else if (cmd === "training" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day17TrainingChecked = true;
    } else if (cmd === "trainPolicy" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.trainingPolicy = id === 2 ? "keep_overlap" : "stagger_subsidy";
    } else if (cmd === "keeper" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day14KeeperAsked = true;
    } else if (cmd === "protocol" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.protocol = id === 2 ? "override" : "cosign";
    } else if (cmd === "dossier" && mode === 0) {
      if (c.day === 9) {
        c.dossier ??= defaultDossier();
        c.dossier.day9Visited = true;
      }
      if (c.day >= 15) {
        c.dossier ??= defaultDossier();
        c.dossier.day15Visited = true;
      }
      page = "dossier";
    } else if (cmd === "inspectGrid" && mode === 0) {
      layer = 3;
      selected = 3;
      page = "";
    } else if (cmd === "resolve") {
      c = decide(c, id);
      page = "";
      undo = null;
      audio.play("stamp");
    } else if (cmd === "epilogue" && mode === 0) {
      page = "epilogue";
    } else if ((cmd === "pickEpilogue" || cmd === "openEpilogue") && mode === 0) {
      epiloguePick = id;
      page = "epilogue";
    } else if (cmd === "visitObject" && mode === 0) {
      const target = evaluateEpilogues(c, member, epiloguePick).active;
      if (target) {
        area = target.area;
        selected = target.lot;
      }
      layer = 0;
      page = "visit";
    } else if (cmd === "end") {
      c = ratify(c, id);
      epiloguePick = -1;
      page = "result";
      audio.play("win");
    } else if (cmd === "next") {
      closeBuildAnalysisDialog();
      const q = issue(c);
      if (breakthrough(c)) page = "tech";
      else if (isIssuePending(c, q))
        page = "issue";
      else if (blocker(c))
        page = c.cash + economy(c).budget < 0 ? "laws" : "dispatch";
      else {
        const proposed = c.ai === 5 ? plan(c) : null;
        if (proposed && !blocker(proposed)) c = proposed;
        c = settle(c);
        undo = null;
        buildLens = -1;
        selected = -1;
        audio.play("day");
        page =
          c.day > duration(c)
            ? c.act4?.active
              ? "act4Result"
              : "vote"
            : "report";
        if (mode === 0 && (c.day === 7 || c.day === 14)) {
          const actClip = ACT_VOICE_CLIPS[c.day === 7 ? 0 : 1];
          if (actClip && !muted) {
            audio.playVoice(actClip.index, actClip.dataUri, () => render());
          }
        }
      }
    } else if (cmd === "skipTutorial") {
      setTutorialSkipped("standard", true);
      lawCoach = null;
      closeBuildAnalysisDialog();
    } else if (cmd === "restartTutorial") {
      setTutorialSkipped("standard", false);
      setBuildCoachMuted("standard", false);
      page = "";
    } else if (cmd === "worldGuide") {
      page = "worldGuide";
    } else if (cmd === "actBrief" && mode === 0) {
      page = "act";
    } else {
      page = cmd;
      if (page === "intro") autoPlayWelcome();
    }
    render();
  }
  document.onclick = (e) => {
    if ((e.target as HTMLElement).closest("a[href]")) audio.stopVoice();
    const btnEl = (e.target as HTMLElement).closest("button");
    const cmd = btnEl?.dataset.cmd;
    if (cmd) act(cmd, btnEl?.dataset.arg ?? "");
  };
  modal.oncancel = (e) => {
    e.preventDefault();
    act("close");
  };
  document.addEventListener("change", (e) => {
    const input = e.target as HTMLInputElement | null;
    if (!input || !input.matches("input[data-save-file]")) return;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    file
      .text()
      .then((text) => {
        const box =
          modal.querySelector<HTMLTextAreaElement>("[data-save-import]");
        if (box) box.value = text;
        const res = importSaveBundle(text);
        if (!res.ok) {
          audio.play("warn");
          saveMsg = res.error;
          saveErr = true;
        } else {
          audio.play("stamp");
          try {
            const parsed = JSON.parse(localStorage.getItem(key) || "null");
            if (parsed?.c) {
              ({ c, area, muted, undo } = parsed);
              audio.setMuted(Boolean(muted));
              selected = -1;
              buildLens = -1;
              lawCoach = null;
            }
          } catch {}
          saveMsg = `✓ 已从文件导入 ${res.slotCount} 个存档槽位（${res.summary}）。`;
          saveErr = false;
        }
        page = "saveTransfer";
        render();
      })
      .catch(() => {
        saveMsg = "读取备份文件失败。";
        saveErr = true;
        page = "saveTransfer";
        render();
      });
  });
  window.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    const isInputFocused =
      active instanceof HTMLElement &&
      (active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.tagName === "SELECT" ||
        active.isContentEditable);
    const isInteractiveFocused =
      active instanceof HTMLElement &&
      !!active.closest("button, a[href], summary, [role='button']");
    const mainEl = get("main");
    const cmd = resolveHarborKeyCommand({
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      shiftKey: e.shiftKey,
      isHome: false,
      modalOpen: modal.open,
      isReplaying: mainEl.classList.contains("replaying"),
      isTracking: mainEl.classList.contains("tracking"),
      isInputFocused,
      isInteractiveFocused,
      isGovernor: true,
    });
    if (!cmd) return;
    if (cmd === "rotate") {
      e.preventDefault();
      cameraControl?.rotateQuarter();
    } else if (cmd === "homeCam") {
      e.preventDefault();
      cameraControl?.resetCamera();
    } else if (cmd === "zoomIn") {
      e.preventDefault();
      cameraControl?.zoomBy(1.35);
    } else if (cmd === "zoomOut") {
      e.preventDefault();
      cameraControl?.zoomBy(1 / 1.35);
    } else if (cmd === "photo") {
      e.preventDefault();
      cameraControl?.togglePhoto();
    } else if (cmd === "birdseye") {
      e.preventDefault();
      cameraControl?.toggleBirdseye?.();
    } else if (cmd === "tacticalDock" && [0, 3, 4].includes(mode)) {
      e.preventDefault();
      act("toggleDeck");
    } else if (cmd === "worldGuide") {
      e.preventDefault();
      act("worldGuide");
    } else if (cmd.startsWith("slot")) {
      const idx = Number(cmd.slice(4));
      e.preventDefault();
      if (page === "visit") {
        if (lookCity >= 0 && idx <= 2) act("lookCity" + idx);
        else act("visitArea" + idx);
      } else {
        act("area" + idx);
      }
    } else if (cmd === "cycleLayer" && page === "") {
      e.preventDefault();
      const maxLayer = upcoming(c) ? 7 : 6;
      act("layer" + ((layer + 1) % (maxLayer + 1)));
    } else if (cmd === "undo" && undo && c.used >= 0) {
      e.preventDefault();
      act("undo");
    } else if (cmd === "next" && c.day <= duration(c) && page === "") {
      e.preventDefault();
      act("next");
    }
  });
  window.addEventListener("portsim:xiaoman-phase", (ev) => {
    const ph = Number((ev as CustomEvent<number>).detail ?? 0);
    if (!Number.isFinite(ph) || page !== "xiaomanWalk") return;
    if (Math.abs(ph - xiaomanPhase) < 0.005) return;
    xiaomanPhase = ph;
    const xmHost = document.getElementById("xiaomanMemoryHost");
    if (xmHost && mode === 0 && c.final >= 0) {
      xmHost.hidden = false;
      xmHost.innerHTML = renderXiaoManMemoryOverlay(c, xiaomanPhase);
    }
  });
  render();
  if (page === "intro") autoPlayWelcome();
  return (i: number) => {
    if (i >= 100 && i <= 103) {
      if (page === "walk" || page === "relocate") return;
      const target = i - 100;
      act(page === "visit" ? "visitArea" + target : "area" + target);
      cameraControl?.focusArea?.(target);
      return;
    }
    if (i < 0 || page === "walk" || page === "relocate" || c.day > duration(c))
      return;
    activeFieldSpot = "";
    selected = i;
    const loc = area * 12 + i;
    if (
      buildLens >= 0 &&
      c.used === -1 &&
      layer === 0 &&
      choices(c, loc).includes(buildLens) &&
      buildPrice(c, loc, buildLens) <= c.cash
    ) {
      preview = buildLens;
      page = "preview";
    } else if (layer === 5 && [10, 1, 3].includes(i)) {
      page = "resident";
    } else if (
      layer === 0 &&
      c.grid[loc] >= 0 &&
      c.grid[loc] !== 6
    ) {
      deckOpen = false;
      page = "";
    } else {
      page = "lot";
    }
    render();
  };
}
