import "./breakfast.css";
import { orderTicket } from "./breakfast.ts";
import { invitation, report } from "./challenge";
import {
  start,
  cargoGoal,
  commissionMet,
  breakfastStreet,
  dispatchOptions,
  supplyShortage,
  success,
  build,
  read,
  advance,
  techs,
  tiles,
  cost,
  names,
  near,
  port,
  home,
  power,
  shops,
  type State,
} from "./game.ts";
import { modes, surface } from "./society.ts";
import {
  parseBayHash,
  renderVisitorRoamChrome,
  snapshotToReadOnlyCity,
  visitorTangVariant,
} from "./bay-share.ts";
import { parseTangHash, resolveTangFilmVariant } from "./tang-variants.ts";
import {
  modeHref,
  recordLastMode,
  renderHomeHeader,
  renderHomeScreen,
  renderModeMenu as modeMenu,
  renderNewGameModal,
} from "./home.ts";
import { isDemoEdition, renderDemoResultWishlistCard } from "./demo.ts";
import {
  computePrologueCoachStep,
  isTutorialSkipped,
  recordPrologueGraduation,
  promotionHref,
  renderCoachCard,
  renderPrologueIntroBriefing,
  renderWorldGuideModal,
  setTutorialSkipped,
} from "./tutorial.ts";
import {
  analyzePrologueBuildChoice,
  analyzePrologueTechChoice,
  closeBuildAnalysisDialog,
  isBuildCoachMuted,
  openBuildAnalysisDialog,
  setBuildCoachMuted,
} from "./build-coach.ts";
import {
  formatPrologueBuildToast,
  renderWeekSailStrip,
  spawnBuildToast,
  spawnWeekSailBanner,
} from "./fx.ts";
import { renderPrologueStatModal } from "./inspector.ts";
import { renderBlockIcon, renderResIcon } from "./lot-icons.ts";
import { renderPrologueEraQuestionCard } from "./sociology.ts";
import { replay, quotation } from "./replay";
import { voice as prologueVoice } from "./stories.ts";
import { harbor } from "./harbor";
import { createAudio } from "./audio";
import { paint } from "./map.ts";
import { attachPrologueHints } from "./placement.ts";
import {
  CAST_VOICE_CLIPS,
  WELCOME_VOICE_CLIP,
  WELCOME_VOICE_ID,
} from "./voices.ts";
import {
  copySaveCodeToClipboard,
  exportSaveBundle,
  importSaveBundle,
  renderSaveTransferModal,
  triggerSaveJsonDownload,
} from "./save-transfer.ts";
import { resolveHarborKeyCommand } from "./shortcuts.ts";
let canvas = document.querySelector("canvas")!;
const modal = document.querySelector("dialog")!;
const el = (q: string) => document.querySelector<HTMLElement>(q)!;
const params = new URLSearchParams(location.search);
const demoEdition = isDemoEdition(location.search);
const hasModeParam = params.has("mode");
const mode = hasModeParam ? Number(params.get("mode")) : -1;
const requestedGovMode = Number.isInteger(mode) && mode >= 0 && mode <= 4;
const isGovMode = requestedGovMode && !demoEdition;
const wantGuide = params.get("guide") === "1";
const wantFresh = params.get("fresh") === "1";
const wantIntro = params.get("intro") === "1";
const wantPromo = params.get("promo") === "1";
if (wantGuide) {
  setTutorialSkipped(isGovMode ? "standard" : "prologue", false);
}
if (
  (wantGuide || wantFresh || wantIntro || wantPromo) &&
  typeof globalThis.history !== "undefined" &&
  globalThis.history.replaceState
) {
  const clean = new URLSearchParams(location.search);
  clean.delete("guide");
  clean.delete("fresh");
  clean.delete("intro");
  clean.delete("promo");
  const qs = clean.toString();
  globalThis.history.replaceState(
    null,
    "",
    qs ? "?" + qs : location.pathname.split("/").pop() || "./",
  );
}
const key = "portsim-v1";
let target = cargoGoal,
  snapshot: State | null = null;
let s = start(),
  history: State[] = [],
  mute = false,
  saved = true;
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    const save = JSON.parse(raw);
    if (wantFresh && !isGovMode && hasModeParam) {
      mute = Boolean(save.mute);
    } else {
      ({ s, history, mute } = save);
      if (
        (save.target === 72 || save.target === undefined) &&
        (s.day > 1 || s.action >= 0)
      )
        target = 72;
    }
  }
} catch {
  saved = false;
}
const rival = invitation(location.hash);
const visitorSnap = !hasModeParam && !rival ? parseBayHash(location.hash) : null;
let visitorArea = 0;
const visitorCity = visitorSnap ? snapshotToReadOnlyCity(visitorSnap) : null;
const isHome =
  (!isGovMode && !hasModeParam && !rival && !visitorSnap) ||
  (demoEdition && requestedGovMode);
document.title = isHome
  ? demoEdition
    ? "潮汐：临湾港 · 免费试玩序章 Demo"
    : "潮汐：临湾港"
  : isGovMode
    ? "潮汐：临湾港 · " + modes[mode]
    : "潮汐：临湾港 · 临湾港的六周";
let previous = "";
let erected = -1000;
let erectedTile = -1;
let sailStart = -10000;
let sel = -1,
  kind = 0,
  saveMsg = "",
  saveErr = false,
  menu =
    demoEdition && requestedGovMode
      ? "modes"
      : !isHome && !isGovMode && !rival && (wantIntro || wantFresh)
        ? "intro"
        : "";
const sound = createAudio();
sound.setMuted(mute);
function beep(
  effect:
    | "click"
    | "build"
    | "undo"
    | "tech"
    | "day"
    | "win"
    | "warn"
    | "stamp"
    | "toggle" = "click",
) {
  sound.play(effect);
}
const btn = (id: string, label: string, cls = "", disabled = false) =>
  `<button data-id="${id}" class="${cls}" ${disabled ? "disabled" : ""}>${label}</button>`;
const desc = [
  "每周多运 2 箱 · 占用 4 算力",
  "多开 1 家店 · 占用 4 算力",
  "算力站用电降至 8",
];
const close = () => btn("close", "返回港口", "dark");
function render() {
  if (isHome) {
    delete el("main").dataset.coachTile;
    el("main").classList.add("home");
    const homeEl = el("#homeScreen");
    const homeScroll = homeEl.scrollTop;
    homeEl.hidden = false;
    el("header").innerHTML = renderHomeHeader(mute, sound.isMusicMuted());
    homeEl.innerHTML = renderHomeScreen(
      undefined,
      sound.activeVoiceId(),
      sound.voiceProgress(),
    );
    homeEl.scrollTop = homeScroll;
    const html =
      menu === "modes"
        ? modeMenu() + btn("close", "返回主菜单", "dark")
        : menu === "newGame"
          ? renderNewGameModal() + btn("close", "返回主菜单", "dark")
          : menu === "saveTransfer"
            ? renderSaveTransferModal("id", -1, undefined, saveMsg, saveErr) +
              btn("close", "返回主菜单", "dark")
          : menu === "worldGuide"
            ? renderWorldGuideModal(
                "home",
                undefined,
                sound.activeVoiceId(),
                sound.voiceProgress(),
              ) + btn("close", "返回主菜单", "dark")
            : "";
    const wasOpen = modal.open && (menu === "worldGuide" || menu === "intro");
    const openingModal = Boolean(html && !modal.open);
    const prevScroll = modal.scrollTop;
    const modesOpen =
      wasOpen &&
      !!modal.querySelector<HTMLDetailsElement>(".guide-modes")?.open;
    modal.innerHTML = html;
    if (modesOpen)
      modal
        .querySelector<HTMLDetailsElement>(".guide-modes")
        ?.setAttribute("open", "");
    if (html && !modal.open) modal.showModal();
    if (!html) modal.close();
    if (openingModal) sound.syncCaptionLayer();
    closeBuildAnalysisDialog();
    modal.scrollTop = wasOpen ? prevScroll : 0;
    draw();
    return;
  }
  el("main").classList.remove("home");
  el("#homeScreen").hidden = true;
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ s, history, mute, target, map: 1, seed: 43 }),
    );
  } catch {
    saved = false;
  }
  const r = read(s),
    bad = r.watts < 0 || r.cpu < 0,
    done = s.day > 6;
  const preview = build(s, kind, sel);
  const last = history.at(-1);
  const street = breakfastStreet(s);
  const forecast = preview && read(preview);
  const showMarket = s.day === 6 && kind === 1 && forecast && !supplyShortage(forecast);
  const stats = [
    ["●", "资金", s.cash, "#ef9d24"],
    ["ϟ", "余电", r.watts, "#f27b42"],
    ["▣", "算力", r.cpu, "#139f9e"],
    ["♥", "民意", r.mood + "%", "#eb7068"],
  ];
  el("header").innerHTML =
    `<div class="row"><svg width="45" height="44" viewBox="0 0 46 44"><circle cx="23" cy="20" r="17" fill="#ffb447"/><path d="M2 25h42M6 32h34M13 39h20" stroke="#19647a" stroke-width="4" stroke-linecap="round"/></svg><div class="homeBrand"><h1>临湾港</h1><small><button data-id="modes">主菜单 / 模式 ﹀</button></small></div><div class="day">序幕 · 第 <b>${Math.min(s.day, 6)}</b> / 6 周</div>${btn("pause", "Ⅱ")}</div><div class="stats">${stats.map(([a, b, v, col], i) => `<button type="button" class="stat-cell" data-id="stat${i}" aria-label="查看${b}明细"><span><i style="color:${col}">${a}</i>${b}</span><b class="${Number(v) < 0 ? "warn" : ""}">${v}</b></button>`).join("")}</div>`;
  el("#goal").innerHTML =
    `<span>货运 <b>${s.total}</b> / ${target} 箱</span><span>留灯 <b>${r.stores}</b> / 3 家</span>`;
  el("#hint").textContent = !saved
    ? "存档不可用，请保持页面打开"
    : bad
      ? `${supplyShortage(r)} · 请调整调度`
      : s.day === 4
        ? "热浪来袭 · 本周供电 −12"
        : s.day === 2 || s.day === 3
          ? "热浪预警 · 第 4 周供电将减少 12"
          : s.day === 5
            ? s.off.some(Boolean) ? "供电恢复 · 可在调度中重启设施"
              : street.firstShiftLoss ? "周结将撤夜班 · 现在仍可停机"
              : street.lost ? "夜班已撤 · 看看街坊的早饭单"
              : "夜班在岗 · 可点早餐街看取餐单"
            : s.day === 6
              ? "最后一周 · 留意还在营业的早餐铺"
              : "点地图上的 ＋ 预览选址";
  const first = s.day === 1 && sel < 0 && kind === 0 && s.action < 0;
  const projection = s.total + r.cargo;
  if (saved && !bad && !done) {
    if (first)
      el("#hint").textContent =
        rival || previous || "点港口旁的 ＋，预览算力站";
    else if (showMarket && forecast)
      el("#hint").textContent = `建成后 ${s.total + forecast.cargo} 箱 · ${forecast.stores} 家店 · ${commissionMet(s.total + forecast.cargo, forecast.stores, target) ? "可达成" : "未达标"}`;
    else if (s.day === 6)
      el("#hint").textContent =
        "预计 " +
        projection +
        " 箱 · " +
        r.stores +
        " 家店 · " +
        (commissionMet(projection, r.stores, target) ? "可达成" : "未达标");
    else if (s.day === 1 && sel >= 0 && preview)
      el("#hint").textContent =
        "建成后每周 " +
        read(preview).cargo +
        " 箱 · " +
        read(preview).stores +
        " 家店";
  }
  let note = [
    "邻港每周多运 3 箱，邻住宅多开 1 家店。用电 12。",
    "邻住宅多开 1 家店。用电 4。",
    "每周 +5 箱，耗 8 算力。首次运行并周结将永久撤夜班，少开 2 店。",
    "永久增加 12 供电，热浪期间也能使用。",
  ][kind];
  if (kind === 0 && s.tech === 2) note = note.replace("12", "8");
  if (sel >= 0 && kind < 2) {
    const both = near(sel, home) && near(sel, port);
    note =
      (both && kind === 0 ? "旧码头加固 +120 · " : "") +
      (kind === 0 && near(sel, port) ? "每周 +3 箱 " : "") +
      (near(sel, home) ? "营业 +1 家" : "") +
      (!near(sel, home) && (!near(sel, port) || kind === 1)
        ? "无邻接奖励"
        : "") +
      " · 用电 " +
      (kind === 1 ? 4 : s.tech === 2 ? 8 : 12);
  }
  const used = s.action >= 0;
  if (used) note = names[s.action] + "已安排。结算前可以撤销本周的建设。";
  else if (s.sites[kind] >= 0) note = "该设施已建成，每种设施限建一次。";
  else if (kind === 2 && r.cpu < 8)
    note = "需要 8 空闲算力。先建站或在调度中恢复供给。";
  else if (s.cash < cost(kind, sel)) note += " 资金不足。";
  if (first)
    note = `六周运满 ${target} 箱货（每周固定拨款 +40），保住 3 家亮灯老店。港边建站每周 +3 箱。`;
  if (street.firstShiftLoss)
    note = used && s.action === 2
      ? "周结将永久撤掉夜班。现在还可撤销建设或暂停码头。"
      : "周结将永久撤掉夜班。现在还可在调度中暂停码头。";
  if (kind === 2 && preview && forecast && !s.lost)
    note = `本周 ${r.cargo} → ${forecast.cargo} 箱，${r.stores} → ${forecast.stores} 店。运行并周结后，夜班永久撤销。`;
  if (showMarket && forecast && r.stores < 3 && forecast.stores >= 3)
    note = `住宅旁 · 用电 4，余 ${forecast.watts}。街坊接单，第三扇门能重开。`;
  const coach =
    !done && !snapshot && !isTutorialSkipped("prologue")
      ? computePrologueCoachStep(s, sel, kind, target)
      : null;
  const quickMarket = s.day === 6 && coach?.targetId === "k1" && coach.tile !== undefined && sel < 0;
  if (coach && showMarket && forecast && r.stores < 3) {
    coach.title = near(sel, home) ? "住宅旁的集市，能给阿棠带来新客" : "这里离住宅太远，带不来新客";
    coach.body = `确认后 ${s.total + forecast.cargo}/${target} 箱 · ${forecast.stores}/3 店。${near(sel, home) ? "老周的夜班不会恢复。" : "换到住宅旁试试。"}`;
    coach.targetId = near(sel, home) ? "build" : "cancel";
  }
  if (coach?.tile !== undefined && !el("main").classList.contains("photo"))
    el("main").dataset.coachTile = String(coach.tile);
  else delete el("main").dataset.coachTile;
  const cCls = (id: string, base = "") =>
    coach?.targetId === id ? (base ? base + " coach-pulse" : "coach-pulse") : base;
  const footerHead =
    coach && sel < 0 && !used
      ? `<div class="row compact-head">${quickMarket ? btn("log", "查看周报 ›", "link") : '<span class="compact-title">选择要建的设施</span>'}${btn("manage", bad ? "⚠ 处理超载" : "运行调度 ›", cCls("manage", "link"))}</div>`
      : `<div class="row"><h2>${first ? "港务委托" : used ? "本周建设完成" : sel >= 0 ? names[kind] : "建设计划"}</h2>${btn("manage", bad ? "⚠ 处理超载" : "运行调度 ›", cCls("manage", "link"))}</div><p>${note}</p>`;
  el("footer").innerHTML =
    `${coach ? renderCoachCard(coach, "id", sound.activeVoiceId(), sound.voiceProgress()) : ""}${footerHead}<div class="cards">${names.map((n, k) => {
      const pRes = [s.tech === 2 ? "耗8电" : "耗12电", "耗4电", "耗8算", "+12电"][k];
      return btn(
        "k" + k,
        `<span class="p-card-top"><span class="p-card-ico-wrap">${renderBlockIcon(k, "b-ico b-ico-xs")}</span><span>${n}</span></span><em>${s.sites[k] >= 0 ? "已建成" : `${renderResIcon("cash")}${cost(k, sel)}<span class="p-card-res"> · ${pRes}</span>`}</em>`,
        cCls("k" + k, kind === k ? "selected" : ""),
        used || s.sites[k] >= 0,
      );
    }).join("")}</div><div class="actions">${used ? btn("undo", "撤销") : sel >= 0 ? btn("cancel", "取消") : first ? btn("suggest", "试选港边", cCls("suggest")) : quickMarket ? btn("marketPreview", "试选集市", "coach-pulse") : btn("log", "周报")}${sel >= 0 && !used ? btn("build", `${renderResIcon("cash")}确认建设 · ${cost(kind, sel)}`, cCls("build", "primary"), !preview) : btn("next", bad ? "调度供给" : "结束本周 · +" + r.cargo + "箱 · 拨款+40", cCls("next", "primary"))}</div>`;
  if (done && menu !== "modes" && menu !== "card") menu = "result";
  else if (s.day === 3 && s.tech < 0) menu = "tech";
  let html = "";
  if (menu === "modes") html = modeMenu() + close();
  if (menu === "saveTransfer")
    html =
      renderSaveTransferModal("id", -1, undefined, saveMsg, saveErr) + close();
  if (menu === "intro")
    html =
      renderPrologueIntroBriefing(
        target,
        sound.activeVoiceId(),
        sound.voiceProgress(),
      ) + btn("close", "开始第 1 周 ›", "primary");
  if (menu === "worldGuide")
    html =
      renderWorldGuideModal(
        "prologue",
        undefined,
        sound.activeVoiceId(),
        sound.voiceProgress(),
      ) + close();
  if (menu === "tech")
    html =
      "<h2>第 3 周 · 技术突破</h2><p>上周装运 " +
      (last ? read(last).cargo : 0) +
      " 箱，拨款 +40。</p><p>选择一项持续到终局。下周热浪会让供电减少 12，算力不足时可以暂停技术。</p>" +
      (!isTutorialSkipped("prologue")
        ? '<p class="coach-tip">💡 教学提示：上周若升级了电站，推荐选「智能排泊（+2 箱）」；若建了无人码头，推荐选「节能冷却（省 4 电）」并在住宅旁补建「街区集市」。</p>'
        : "") +
      (last ? quotation(last, sound.activeVoiceId()) : "") +
      techs.map((n, i) => btn("t" + i, n + "<br>" + desc[i])).join("");
  if (menu === "manage") {
    const options = dispatchOptions(s);
    html =
      "<h2>运行调度</h2><p>剩余电力 " +
      r.watts +
      "　空闲算力 " +
      r.cpu +
      "<br>本周装运 " +
      r.cargo +
      " 箱，营业 " +
      r.stores +
      " 家（" +
      (s.lost ? "夜班已撤，停机不恢复" : street.firstShiftLoss ? "周结将撤班，仍可暂停" : "夜班在岗") +
      "）。停机后需手动恢复。</p>" +
      options
        .map(({ name, index: i }) =>
          `<div class="row">${name} · ${[s.tech === 2 ? "8 电" : "12 电", "4 电", "8 算力", "4 算力"][i]}${btn("o" + i, s.off[i] ? "恢复" : "暂停", s.off[i] ? "primary" : "")}</div>`,
        )
        .join("") +
      (!options.length
        ? "<p>建成设施后可以在这里暂停运行。</p>"
        : "") +
      (bad
        ? '<p class="warn">暂停耗能设施或恢复算力站，供给恢复后才能结算。</p>'
        : "") +
      close();
  }
  if (menu === "pause")
    html =
      "<h2>临湾港的六周</h2><p>六周内装运至少 " +
      target +
      " 箱货，最后一周保住至少 3 家早餐铺（民生与就业晴雨表）。每周可建一次，或直接结束本周，固定获得 40 拨款。点港口和电站可升级。</p><p>" +
      (saved ? "进度已保存在当前浏览器。" : "当前无法保存。") +
      "</p>" +
      close() +
      btn("intro", "📖 重看故事背景") +
      btn("worldGuide", "🧭 玩法与指标指南") +
      (isTutorialSkipped("prologue")
        ? btn("restartTutorial", "🎓 重新开启步骤引导")
        : "") +
      `<a class="home-return" href="${modeHref(null)}">⌂ 返回主菜单</a>` +
      btn("modes", "切换其他模式") +
      btn("music", sound.isMusicMuted() ? "开启海港配乐" : "关闭海港配乐") +
      btn("autovoice", sound.isAutoVoiceEnabled() ? "关闭自动语音对白" : "开启自动语音对白") +
      btn("cc", sound.isCaptionsEnabled() ? "关闭语音字幕" : "开启语音字幕") +
      btn("sound", mute ? "开启音效" : "关闭音效") +
      btn("saveTransfer", "💾 存档备份与跨端续玩") +
      btn("restart", "重新开始");
  if (menu.startsWith("stat"))
    html = renderPrologueStatModal(s, Number(menu.slice(4)) || 0, target) + close();
  if (menu === "restart")
    html =
      "<h2>放弃本局进度？</h2>" +
      btn("reset", "从第一周开始", "primary") +
      close();
  if (menu === "log")
    html =
      "<h2>港务周报</h2><p>科技 · " +
      (techs[s.tech] || "第 3 周解锁") +
      "</p>" +
      history
        .map(
          (d) =>
            `<p>第 ${d.day} 周　${names[d.action] || "未建设"}　${read(d).cargo} 箱 / ${read(d).stores} 家</p>${quotation(d, sound.activeVoiceId())}`,
        )
        .join("") +
      "<p>本周预计装运 " +
      r.cargo +
      " 箱，固定拨款 40。</p>" +
      close();
  if (menu === "info")
    html =
      "<h2>街区走访</h2><p>" +
      (sel === home
        ? "住宅旁的算力站和集市各能多养活一家早餐铺。"
        : `按当前调度，${r.stores} 家店营业。${s.lost ? "老周的夜班已撤。街坊的订单能让铺子重开。" : street.firstShiftLoss ? "周结将撤掉夜班，现在仍可暂停无人码头。" : "老周下班，常来红顶的第三间带早饭。"}`) +
      "</p>" +
      (sel === shops ? orderTicket(s, true) : "") +
      close();
  if (menu === "summary" && last) {
    const settled = breakfastStreet(last);
    const message = [
      "", "第一批远洋货船已经驶离海湾。", "气象台预警，第四周供电将减少 12。",
      "热浪到了。本周供电减少 12，请检查运行调度。", "供电已经恢复。记得重启暂停的设施。",
      settled.lost
        ? settled.tangOpen ? "老周的夜班已撤。街坊接下了早饭单。" : "夜班已撤，阿棠落了闸。最后一周，谁来接这张单？"
        : "老周的夜班还在。明早，他要给小满带一只兔子包。",
    ][last.day];
    const ticket = last.day === 1 || last.day === 5 || settled.firstShiftLoss ? orderTicket(last) : "";
    html = `<h2>第 ${last.day} 周 · 港务简报</h2>
      ${renderWeekSailStrip(last.day, read(last).cargo, "拨款 +40")}
      <div class="number">+${read(last).cargo} 箱　+40 资金</div>
      <p>已运 ${s.total} / ${target} 箱 · ${settled.stores} 家早餐铺营业 · 民意 ${read(last).mood}%</p>
      ${ticket}${quotation(last, sound.activeVoiceId())}<p>${message}</p>
      ${btn("close", "进入第 " + s.day + " 周", "primary")}`;
  }
  if (menu === "result") {
    const win = success(s, target);
    const tips = [
      s.total < target
        ? `还差 ${target - s.total} 箱。试试邻港建站、升级电站，再选智能排泊。`
        : "",
      r.stores < 3
        ? "早餐铺不足 3 家。在住宅旁建集市，记得在热浪后恢复营业。"
        : "",
    ].join("");
    html = `<small>潮汐　/　临湾港的六周</small>
      <h2>${win ? "委托达成" : "委托未达成"} · ${r.lost ? "无人码头" : "夜班仍在"}</h2>
      <div class="number">${s.total} 箱 · ${r.stores} 家店</div>
      ${last ? orderTicket(last) + quotation(last, sound.activeVoiceId()) : ""}
      ${tips ? "<p>" + tips + "</p>" : ""}
      ${rival || previous ? "<p>" + (rival || previous) + "</p>" : ""}
      <p>${techs[s.tech]}　·　民意 ${r.mood}%　·　目标 ${target} 箱 / 3 家</p>
      ${history.length === 6 ? `<div class="tang-choices">${btn("morning", "回看第三扇门", "dark")}${btn("replay", "六周平行回放")} </div>` : ""}
      <div class="tang-choices">${btn("tangOutcome", "▶ 近看今早阿棠窗口")}</div>
      ${demoEdition ? renderDemoResultWishlistCard(s.total, r.stores, win) : `<a class="home-return primary-return" data-prologue-promote="1" href="${promotionHref()}">进入主线 · 二十周标准局（独立存档） ›</a>`}
      <div class="tang-choices">${btn("reset", "同图再试一次")}${btn("card", "保存战报")}</div>
      ${renderPrologueEraQuestionCard(s, history, target)}${btn("modes", "选择其他模式")}`;
  }
  if (menu === "card") {
    if (view) view.capture();
    else draw();
    html = `<img class="harborCard" alt="临湾港六周战报" src="${report(canvas, s, target)}"><p>长按图片保存，或点下方下载。</p><div class="row">${btn("download", "下载战报", "primary")}${location.protocol.startsWith("http") && !("tap" in window) ? btn("invite", "复制挑战链接", "dark") : ""}</div><input aria-label="挑战链接" readonly hidden>${btn("close", "返回结局")}`;
  }
  const wasOpen = modal.open && (menu === "worldGuide" || menu === "intro");
  const openingModal = Boolean(html && !modal.open);
  const prevScroll = modal.scrollTop;
  const modesOpen =
    wasOpen &&
    !!modal.querySelector<HTMLDetailsElement>(".guide-modes")?.open;
  modal.innerHTML = html;
  if (modesOpen)
    modal
      .querySelector<HTMLDetailsElement>(".guide-modes")
      ?.setAttribute("open", "");
  if (html && !modal.open) modal.showModal();
  if (!html) modal.close();
  if (openingModal) sound.syncCaptionLayer();
  if (html || snapshot) closeBuildAnalysisDialog();
  modal.scrollTop = wasOpen ? prevScroll : 0;
  el("main").dataset.buildFocus = !isHome && sel >= 0 ? "1" : "";
  draw();
}
function autoPlayWelcome() {
  if (mute || !sound.isAutoVoiceEnabled() || sound.activeVoiceId() === WELCOME_VOICE_ID) return;
  sound.playVoice(WELCOME_VOICE_ID, WELCOME_VOICE_CLIP.dataUri);
}
function autoPlayPrologueBeat(day: State | undefined) {
  if (!day || mute || !sound.isAutoVoiceEnabled()) return;
  sound.playVoiceById(prologueVoice(day).voiceId, () => render());
}
function playWelcomeNarration() {
  sound.unlock();
  sound.playVoice(WELCOME_VOICE_ID, WELCOME_VOICE_CLIP.dataUri, () => render());
  render();
}
function choose(k: number) {
  kind = k;
  sel = k === 2 ? port : k === 3 ? power : -1;
}
function auto() {
  const k = s.sites.indexOf(-1);
  kind = k < 0 ? 0 : k;
  sel = -1;
}
document.onclick = (e) => {
  if ((e.target as HTMLElement).closest("a[href]")) sound.stopVoice();
  const homeAct = (e.target as HTMLElement).closest<HTMLElement>(
    "[data-home-act]",
  )?.dataset.homeAct;
  if (homeAct) {
    if (homeAct === "morning") {
      sound.stopVoice();
      view?.playMorning(true);
      return;
    }
    if (homeAct === "storyVoice") {
      playWelcomeNarration();
      return;
    }
    sound.unlock();
    beep("click");
    if (homeAct !== "guide") sound.stopVoice();
    if (homeAct === "light") {
      document.querySelector<HTMLButtonElement>('button[aria-label="切换光照"]')?.click();
    } else if (homeAct === "guide") {
      menu = "worldGuide";
      render();
    } else if (homeAct === "tour") {
      if (!el("main").classList.contains("photo")) {
        document.querySelector<HTMLButtonElement>('button[aria-label="观景模式"]')?.click();
      }
      const cinema = document.querySelector<HTMLButtonElement>(".cinema");
      if (cinema && !document.querySelector(".touring")) cinema.click();
    }
    return;
  }
  const id = (e.target as HTMLElement).closest("button")?.dataset.id;
  if (!id) return;
  sound.unlock();
  if (id === "download") {
    const a = document.createElement("a");
    a.href = modal.querySelector("img")!.src;
    a.download = "临湾港-" + s.total + "箱.png";
    a.click();
    return;
  }
  if (id === "invite") {
    const url =
      location.origin +
      location.pathname +
      "#port=" +
      s.total +
      "-" +
      read(s).stores;
    const field = modal.querySelector("input")!;
    field.value = url;
    field.hidden = false;
    field.select();
    const label = modal.querySelector("p")!;
    label.textContent = "长按复制下方挑战链接";
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        label.textContent = "已复制挑战链接，只分享成绩。";
      })
      .catch(() => {});
    return;
  }
  if (id === "suggest") return selectTile(6);
  if (id === "marketPreview") {
    const step = computePrologueCoachStep(s, -1, kind, target);
    if (s.day === 6 && step?.targetId === "k1" && step.tile !== undefined) {
      choose(1);
      return selectTile(step.tile);
    }
    return;
  }
  if (id === "tangOutcome") {
    sound.stopVoice();
    view?.playMorning(true, resolveTangFilmVariant({ lost: read(s).lost, stores: read(s).stores }));
    return;
  }
  if (id === "replay" || id === "morning") {
    sound.stopVoice();
    modal.close();
    replay(
      history,
      target,
      (day) => {
        snapshot = day;
        view?.recall(day);
        if (day) draw();
        else render();
      },
      id === "morning" ? 4 : 0,
      {
        play: (vid, onEnded) => {
          sound.unlock();
          sound.playVoiceById(vid, onEnded);
        },
        stop: () => sound.stopVoice(),
        activeId: () => sound.activeVoiceId(),
        autoVoice: () => !mute && sound.isAutoVoiceEnabled(),
      },
    );
    return;
  }
  if (id.startsWith("playClip")) {
    const clipIdx = Number(id.slice(8));
    sound.unlock();
    sound.playVoiceById(clipIdx, () => render());
    render();
    return;
  }
  if (id.startsWith("playCast")) {
    const clip = CAST_VOICE_CLIPS[Number(id.slice(8))];
    if (clip) {
      sound.unlock();
      sound.playVoice(clip.index, clip.dataUri, () => render());
      render();
    }
    return;
  }
  if (id === "saveTransfer") {
    sound.stopVoice();
    beep("click");
    saveMsg = "";
    saveErr = false;
    menu = "saveTransfer";
    render();
    return;
  }
  if (id === "copySaveCode") {
    const { code } = exportSaveBundle(-1);
    copySaveCodeToClipboard(code, modal).then((ok) => {
      saveMsg = ok
        ? "✓ 已复制 PS1: 存档码，可粘贴到其他设备导入。"
        : "请全选上方文本框手动复制存档码。";
      saveErr = !ok;
      render();
    });
    return;
  }
  if (id === "downloadSaveJson") {
    const { json } = exportSaveBundle(-1);
    triggerSaveJsonDownload(json);
    saveMsg = "✓ 已生成 .json 离线备份文件。";
    saveErr = false;
    render();
    return;
  }
  if (id === "applySaveImport") {
    const raw =
      modal.querySelector<HTMLTextAreaElement>("[data-save-import]")?.value ??
      "";
    const res = importSaveBundle(raw);
    if (!res.ok) {
      beep("warn");
      saveMsg = res.error;
      saveErr = true;
    } else {
      beep("stamp");
      if (!isHome && !isGovMode) {
        try {
          const loaded = JSON.parse(localStorage.getItem(key) || "null");
          if (loaded?.s && Array.isArray(loaded.history)) {
            s = loaded.s;
            history = loaded.history;
            mute = Boolean(loaded.mute);
            sound.setMuted(mute);
            if (loaded.target === 72 || loaded.target === cargoGoal) {
              target = loaded.target;
            }
            auto();
          }
        } catch {}
      }
      saveMsg = `✓ 已导入 ${res.slotCount} 个存档槽位（${res.summary}）。`;
      saveErr = false;
    }
    render();
    return;
  }
  if (id === "autovoice") {
    sound.setAutoVoiceEnabled(!sound.isAutoVoiceEnabled());
    if (!mute) beep("click");
    render();
    return;
  }
  if (id === "cc") {
    sound.setCaptionsEnabled(!sound.isCaptionsEnabled());
    if (!mute) beep("click");
    render();
    return;
  }
  if (["card", "pause", "manage", "log", "restart", "modes", "worldGuide", "newGame", "intro", "stat0", "stat1", "stat2", "stat3"].includes(id)) {
    sound.stopVoice();
    beep("click");
    menu = id;
    if (id === "intro") autoPlayWelcome();
  } else if (id === "music") {
    sound.setMusicMuted(!sound.isMusicMuted());
    if (!mute) beep("click");
  } else if (id === "skipTutorial") {
    beep("click");
    setTutorialSkipped("prologue", true);
    closeBuildAnalysisDialog();
  } else if (id === "restartTutorial") {
    sound.stopVoice();
    beep("click");
    setTutorialSkipped("prologue", false);
    setBuildCoachMuted("prologue", false);
    menu = "";
  } else if (id === "close") {
    sound.stopVoice();
    beep("click");
    if (menu === "info") auto();
    menu = "";
  } else if (id === "sound") {
    mute = !mute;
    sound.setMuted(mute);
    if (!mute) beep("click");
  } else if (id === "reset") {
    closeBuildAnalysisDialog();
    sound.stopVoice();
    beep("day");
    if (s.day > 6) previous = `上局 · ${s.total} 箱 / ${read(s).stores} 家店`;
    target = cargoGoal;
    s = start();
    history = [];
    menu = "";
    auto();
  } else if (id.startsWith("k")) {
    beep("click");
    choose(+id[1]);
  } else if (id.startsWith("t")) {
    beep("tech");
    const techId = +id[1];
    const beforeTech = { ...s };
    s.tech = techId;
    menu = "";
    if (!isTutorialSkipped("prologue") && !isBuildCoachMuted("prologue")) {
      const analysis = analyzePrologueTechChoice(beforeTech, techId, target);
      render();
      openBuildAnalysisDialog(analysis, {
        onUndo: () => {
          s.tech = -1;
          menu = "tech";
          render();
        },
        onMute: () => setBuildCoachMuted("prologue", true),
      });
      return;
    }
  } else if (id.startsWith("o")) {
    beep("toggle");
    const i = +id[1];
    s.off[i] = !s.off[i];
  } else if (id === "build") {
    const beforeBuild = s;
    const builtLot = sel;
    const builtKind = kind;
    const nextState = build(s, kind, sel);
    if (nextState) {
      beep("build");
      erected = performance.now();
      erectedTile = builtLot;
      s = nextState;
      spawnBuildToast(builtLot, formatPrologueBuildToast(beforeBuild, nextState, builtKind));
      if (!isTutorialSkipped("prologue") && !isBuildCoachMuted("prologue")) {
        const analysis = analyzePrologueBuildChoice(
          beforeBuild,
          nextState,
          builtKind,
          builtLot,
          target,
        );
        sel = -1;
        render();
        openBuildAnalysisDialog(analysis, {
          onUndo: () => {
            if (s.action < 0) return;
            beep("undo");
            const k = s.action;
            s.cash += cost(k, s.sites[k]);
            s.sites[k] = -1;
            if (k < 3) s.off[k] = false;
            s.action = -1;
            auto();
            render();
          },
          onMute: () => setBuildCoachMuted("prologue", true),
        });
        return;
      }
    }
    sel = -1;
  } else if (id === "cancel") {
    beep("click");
    auto();
  } else if (id === "undo") {
    closeBuildAnalysisDialog();
    beep("undo");
    const k = s.action;
    s.cash += cost(k, s.sites[k]);
    s.sites[k] = -1;
    if (k < 3) s.off[k] = false;
    s.action = -1;
    auto();
  } else if (id === "next") {
    closeBuildAnalysisDialog();
    if (read(s).watts < 0 || read(s).cpu < 0) {
      beep("warn");
      menu = "manage";
    } else {
      history.push(structuredClone(s));
      const sailedWeek = s.day;
      const sailedCargo = read(s).cargo;
      const sailedStores = read(s).stores;
      s = advance(s);
      sailStart = performance.now();
      view?.triggerCinema?.("sail");
      spawnWeekSailBanner(sailedWeek, sailedCargo, sailedStores);
      if (s.day > 6) recordPrologueGraduation(s, target);
      auto();
      menu = s.day === 3 ? "" : "summary";
      beep(s.day > 6 ? success(s, target) ? "win" : "warn" : "day");
      autoPlayPrologueBeat(history.at(-1));
    }
  }
  render();
};
modal.oncancel = (e) => {
  e.preventDefault();
  sound.stopVoice();
  if (menu === "info") auto();
  menu = "";
  render();
};
function bindCanvasEvents(cEl: HTMLCanvasElement) {
  cEl.onclick = (e) => {
    if (view) return selectTile(view.pick(e.offsetX, e.offsetY));
    const { width: w, height: h } = cEl.getBoundingClientRect(),
      z = Math.min(w / 430, h / 385);
    const i = tiles.findIndex(
      ({ x, y }) =>
        Math.abs((e.offsetX - w / 2) / z + 215 - x) / 50 +
          Math.abs((e.offsetY - h / 2) / z + 192 - y) / 30 <=
        1.01,
    );
    selectTile(i);
  };
}
const resizeObs = new ResizeObserver(draw);
function switchTo2DFallback() {
  if (!view) return;
  view.dispose();
  view = null;
  resizeObs.disconnect();
  const nextCanvas = document.createElement("canvas");
  canvas.replaceWith(nextCanvas);
  canvas = nextCanvas;
  canvas.parentElement!.classList.remove("three");
  const wGuard = (
    window as Window & {
      __PORTSIM_WEBGL_GUARD__?: { fallback2d: boolean };
    }
  ).__PORTSIM_WEBGL_GUARD__;
  if (wGuard) wGuard.fallback2d = true;
  bindCanvasEvents(canvas);
  resizeObs.observe(canvas);
  draw();
}
let view = canvas.getContext("webgl2", { antialias: true })
  ? harbor(canvas, switchTo2DFallback, sound)
  : null;
canvas.parentElement!.classList.toggle("three", !!view);
canvas.parentElement!.addEventListener("click", (e) => {
  const wp = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "[data-ward-pill]",
  );
  if (wp) return selectTile(100 + Number(wp.dataset.wardPill));
  const pin = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "[data-tile]",
  );
  if (pin) selectTile(Number(pin.dataset.tile));
});
bindCanvasEvents(canvas);
function selectTile(i: number) {
  if (isHome || snapshot || i < 0) return;
  if (cityPick) return cityPick(i);
  beep();
  if (i === home || i === shops) {
    sel = i;
    menu = "info";
  } else if (s.sites.includes(i)) menu = "manage";
  else if (s.action >= 0) return;
  else if (i === power || i === port) choose(i === port ? 2 : 3);
  else {
    if (kind > 1 || s.sites[kind] >= 0) kind = s.sites[0] < 0 ? 0 : 1;
    if (s.sites[kind] >= 0) return;
    sel = i;
  }
  render();
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function draw() {
  const baseActive = attachPrologueHints(snapshot ?? s, kind, isHome, !!snapshot);
  const rise = reduced.matches ? 1 : Math.min(1, (performance.now() - erected) / 420);
  const sailSurge = reduced.matches ? 0 : Math.max(0, 1 - (performance.now() - sailStart) / 1500);
  const showPrologueGhost =
    !isGovMode &&
    !isHome &&
    !snapshot &&
    !visitorSnap &&
    sel >= 0 &&
    s.action < 0 &&
    s.sites.indexOf(sel) < 0 &&
    ![home, port, power, shops].includes(sel);
  const active = {
    ...baseActive,
    ...(rise < 1 && erectedTile >= 0 ? { erectedTile } : {}),
    ...(showPrologueGhost ? { ghostTile: sel, ghostKind: kind } : {}),
    ...(sailSurge > 0.01 ? { sailSurge } : {}),
  };
  if (view) {
    view.paint(active, sel, kind, reduced.matches ? 6 : clock, rise);
    sound.setRain(view.isRaining() ? 1 : 0);
    if (view.audioContext) sound.setSceneContext(view.audioContext());
    return;
  }
  const street = breakfastStreet(active);
  const atShop = !!snapshot || sel === shops;
  sound.setSceneContext({
    zone: atShop ? "shops" : sel === port ? "port" : "overview",
    zoom: atShop ? 1.65 : 1,
    stores: street.stores,
    automatedDock: street.dockRunning,
    crowd: street.crowd,
    aiLevel: active.city?.aiLevel ?? 0,
    strike: !!active.city?.workerStrike,
    storm: !!active.city?.closed,
  });
  const w = Math.round(canvas.clientWidth * 2),
    h = Math.round(canvas.clientHeight * 2);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  paint(
    canvas,
    active,
    sel,
    kind,
    reduced.matches ? 6 : performance.now() / 1000,
    rise,
    !!snapshot,
  );
}
resizeObs.observe(canvas);
document.addEventListener("change", (e) => {
  if (isGovMode) return;
  const input = e.target as HTMLInputElement | null;
  if (!input || !input.matches("input[data-save-file]")) return;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  file
    .text()
    .then((text) => {
      const box = modal.querySelector<HTMLTextAreaElement>("[data-save-import]");
      if (box) box.value = text;
      const res = importSaveBundle(text);
      if (!res.ok) {
        beep("warn");
        saveMsg = res.error;
        saveErr = true;
      } else {
        beep("stamp");
        if (!isHome && !isGovMode) {
          try {
            const loaded = JSON.parse(localStorage.getItem(key) || "null");
            if (loaded?.s && Array.isArray(loaded.history)) {
              s = loaded.s;
              history = loaded.history;
              mute = Boolean(loaded.mute);
              sound.setMuted(mute);
              if (loaded.target === 72 || loaded.target === cargoGoal) {
                target = loaded.target;
              }
              auto();
            }
          } catch {}
        }
        saveMsg = `✓ 已从文件导入 ${res.slotCount} 个存档槽位（${res.summary}）。`;
        saveErr = false;
      }
      render();
    })
    .catch(() => {
      saveMsg = "读取备份文件失败。";
      saveErr = true;
      render();
    });
});
if (!isGovMode && !visitorSnap) {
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
    const mainEl = el("main");
    const cmd = resolveHarborKeyCommand({
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      shiftKey: e.shiftKey,
      isHome,
      modalOpen: modal.open,
      isReplaying: mainEl.classList.contains("replaying"),
      isTracking: mainEl.classList.contains("tracking"),
      isInputFocused,
      isInteractiveFocused,
      isGovernor: false,
    });
    if (!cmd) return;
    if (cmd === "rotate") {
      e.preventDefault();
      view?.rotateQuarter();
    } else if (cmd === "homeCam") {
      e.preventDefault();
      view?.resetCamera();
    } else if (cmd === "zoomIn") {
      e.preventDefault();
      view?.zoomBy(1.35);
    } else if (cmd === "zoomOut") {
      e.preventDefault();
      view?.zoomBy(1 / 1.35);
    } else if (cmd === "photo") {
      e.preventDefault();
      view?.togglePhoto();
    } else if (cmd === "worldGuide") {
      e.preventDefault();
      sound.stopVoice();
      beep("click");
      menu = "worldGuide";
      render();
    } else if (cmd.startsWith("card")) {
      const idx = Number(cmd.slice(4));
      if (s.action < 0 && s.sites[idx] < 0) {
        e.preventDefault();
        beep("click");
        choose(idx);
        render();
      }
    } else if (cmd === "undo" && s.action >= 0) {
      e.preventDefault();
      document.querySelector<HTMLButtonElement>('[data-id="undo"]')?.click();
    } else if (cmd === "next" && sel < 0 && s.day <= 6) {
      e.preventDefault();
      document.querySelector<HTMLButtonElement>('[data-id="next"]')?.click();
    }
  });
}
let clock = 4,
  lastFrame = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  if (now - lastFrame < (view?.interval() ?? 32)) return;
  const liveDrawer =
    modal.open &&
    (modal.dataset.page === "lot" ||
      modal.dataset.page === "preview" ||
      modal.dataset.page === "report");
  if (!document.hidden && (!modal.open || liveDrawer) && !reduced.matches && !document.querySelector(".tang-screen[open]")) {
    clock += Math.min(0.1, (now - lastFrame) / 1000);
    draw();
  }
  lastFrame = now;
}
requestAnimationFrame(frame);
let pendingGovPick: number | null = null;
let cityPick: ((i: number) => void) | undefined = isGovMode
  ? (i: number) => {
      pendingGovPick = i;
    }
  : undefined;
if (isGovMode) {
  el("#homeScreen").hidden = true;
  import("./governor.ts").then(({ governor }) => {
    const realPick = governor(
      mode,
      (next, pick, builtTile) => {
        if (builtTile !== undefined && builtTile >= 0) {
          erected = performance.now();
          erectedTile = builtTile;
        } else if (builtTile === -2) {
          sailStart = performance.now();
          view?.triggerCinema?.("sail");
        }
        s = next;
        sel = pick;
        kind = 4;
        draw();
      },
      sound,
      wantFresh,
      wantPromo,
      {
        zoomBy: (f) => view?.zoomBy(f),
        rotateQuarter: () => view?.rotateQuarter(),
        resetCamera: () => view?.resetCamera(),
        togglePhoto: () => view?.togglePhoto(),
        toggleBirdseye: () => view?.toggleBirdseye(),
        focusArea: (a) => view?.focusArea(a),
        focusLocal: (lx, lz, tz) => view?.focusLocal(lx, lz, tz),
        captureCanvas: () => {
          view?.capture();
          return canvas;
        },
        playMorning: (fromGesture, variant) => view?.playMorning(fromGesture, variant),
        triggerCinema: (kind) => view?.triggerCinema?.(kind),
      },
    );
    cityPick = realPick;
    if (pendingGovPick !== null) {
      const queued = pendingGovPick;
      pendingGovPick = null;
      realPick(queued);
    }
  });
} else if (visitorSnap && visitorCity) {
  el("#homeScreen").hidden = true;
  el("main").classList.add("governor", "visitor-roam");
  const drawVisitor = () => {
    const ch = renderVisitorRoamChrome(visitorSnap, visitorArea);
    el("header").innerHTML = ch.header;
    el("#goal").textContent = ch.goal;
    el("#hint").textContent = ch.hint;
    el("footer").innerHTML = ch.footer;
    const sv = surface(visitorCity, visitorArea, 0, -1, -1);
    s = sv;
    sel = -1;
    kind = 4;
    draw();
  };
  document.addEventListener("click", (e) => {
    const targetEl = e.target as HTMLElement;
    const areaBtn = targetEl.closest<HTMLButtonElement>("[data-visitor-area]");
    if (areaBtn) {
      visitorArea = Math.max(0, Math.min(3, Number(areaBtn.dataset.visitorArea)));
      drawVisitor();
      view?.focusArea(visitorArea);
      return;
    }
    if (targetEl.closest("[data-visitor-birdseye]")) {
      view?.toggleBirdseye();
      return;
    }
    if (targetEl.closest("[data-visitor-tang]")) {
      sound.stopVoice();
      view?.playMorning(true, visitorTangVariant(visitorSnap));
    }
  });
  drawVisitor();
} else {
  if (!isHome) recordLastMode(-1);
  auto();
  render();
  if (menu === "intro") autoPlayWelcome();
  const tangInit = isHome ? parseTangHash(location.hash) : null;
  if (tangInit) view?.playMorning(false, tangInit);
}
window.addEventListener("keydown", (e) => {
  if (e.key === "Alt") el("main").dataset.inspectPins = "1";
});
window.addEventListener("keyup", (e) => {
  if (e.key === "Alt") delete el("main").dataset.inspectPins;
});
window.addEventListener("blur", () => {
  delete el("main").dataset.inspectPins;
});
