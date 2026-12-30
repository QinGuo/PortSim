// Editorial print framing & zero-spoiler Immersive Narrative Mode ("portsim-immersion-v1").
import { renderUiIcon } from "./lot-icons.ts";
import { economy, incident, type City } from "./society.ts";
import { evaluateCrisisDilemma } from "./sociology.ts";

export const IMMERSION_STORAGE_KEY = "portsim-immersion-v1";

function safeStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function isImmersionMode(storage?: Storage | null): boolean {
  try {
    return safeStorage(storage)?.getItem(IMMERSION_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setImmersionMode(on: boolean, storage?: Storage | null): void {
  try {
    safeStorage(storage)?.setItem(IMMERSION_STORAGE_KEY, on ? "1" : "0");
  } catch {
    // Ignore privacy-mode storage restrictions.
  }
}

export function toggleImmersionMode(storage?: Storage | null): boolean {
  const next = !isImmersionMode(storage);
  setImmersionMode(next, storage);
  return next;
}

export function renderImmersionTogglePill(
  immersed: boolean,
  cmd = "toggleImmersion",
): string {
  return (
    `<button type="button" data-cmd="${cmd}" class="immersion-pill${immersed ? " is-on" : ""}" aria-pressed="${immersed}">` +
    renderUiIcon(immersed ? "seal" : "scales", "ui-ico") +
    `<span>${immersed ? "沉浸推演 · 隐藏剧透数值" : "完整推演 · 切至沉浸模式"}</span>` +
    `</button>`
  );
}

export function renderChronicleMasthead(
  week: number,
  editionLabel: string,
): string {
  return (
    `<div class="chronicle-masthead" aria-hidden="true">` +
    `<span class="cm-title">${renderUiIcon("chronicle", "ui-ico")}临湾晨报</span>` +
    `<span class="cm-meta">LINWAN CHRONICLE · 第 ${week} 期 · ${editionLabel}</span>` +
    `</div>`
  );
}

export function renderDispatchRibbon(tag: string, code: string): string {
  return (
    `<div class="dispatch-ribbon">` +
    `<span class="dr-badge">${renderUiIcon("dispatch", "ui-ico")}${tag}</span>` +
    `<span class="dr-code">${code}</span>` +
    `</div>`
  );
}

export function renderBallotSealBanner(splitReady: boolean): string {
  return (
    `<div class="ballot-seal">` +
    `<div class="bs-left">${renderUiIcon("ballot", "ui-ico")}<div><b>临湾市公投选票</b><small>海港印刷局印制 · 六群体等权封存</small></div></div>` +
    `<span class="bs-stamp${splitReady ? " ok" : ""}">${splitReady ? "双网方案就绪" : "常规表决"}</span>` +
    `</div>`
  );
}

function qualitativeShiftTone(voteDelta: number): string {
  if (voteDelta >= 3) return "可能显著推高托管倾向";
  if (voteDelta > 0) return "略微推高托管倾向";
  if (voteDelta <= -3) return "有望明显稳住自治民心";
  if (voteDelta < 0) return "缓和街坊对托管的动摇";
  return "六阶层托管风向大体平稳";
}

export function renderImmersiveCrisisDispatch(
  c: City,
  eventIdx = incident(c),
): string {
  const ev = evaluateCrisisDilemma(c, eventIdx);
  if (!ev) return "";
  const audited = Boolean(c.laws[7]);
  const cards = ev.options
    .map((opt) => {
      const qualNote = audited
        ? `审计初判：${qualitativeShiftTone(opt.voteDelta)}`
        : opt.index === 2
          ? "需满足结构性前置条件方可执行"
          : "具体民意与票面变动将于周结后显现";
      return (
        `<div class="cd-opt tone-${opt.statusTone} is-immersive">` +
        `<div class="cd-opt-top">` +
        `<b>方案 ${opt.code} · ${opt.label}</b>` +
        `<span class="cd-state">${opt.statusText}</span>` +
        `</div>` +
        `<div class="cd-meta"><span>获益侧：${opt.beneficiaries}</span><span>承压侧：${opt.bearers}</span></div>` +
        `<div class="cd-impact cd-qual">${qualNote}</div>` +
        `</div>`
      );
    })
    .join("");
  const auditBar = audited
    ? `<p class="cd-unlock ok">${renderUiIcon("seal", "ui-ico")} <b>《独立审计》已就位：</b>已披露各方案的定性风向（隐去精确票率剧透）。</p>`
    : `<p class="cd-unlock">${renderUiIcon("scales", "ui-ico")} <b>沉浸推演模式：</b>已隐去精确数值公式；颁布《独立审计》可解锁定性民意初判。</p>`;
  const unlockCue = !ev.optionCAvailable
    ? `<p class="cd-unlock"><b>破局线索（方案 C）：</b>${ev.unlockHint}。</p>`
    : `<p class="cd-unlock ok"><b>破局方案 C 已具备条件：</b>可在下方直接采纳。</p>`;
  return (
    `<section class="crisis-dilemma immersive-dispatch" role="region" aria-label="市议会现场卷宗">` +
    `<div class="cd-head"><b>${renderUiIcon("scales", "ui-ico")} 时代两难</b><span>${ev.themeTag}</span></div>` +
    `<p class="cd-dilemma">${ev.dilemma}</p>` +
    `<div class="cd-list">${cards}</div>` +
    auditBar +
    unlockCue +
    `</section>`
  );
}

export function renderImmersiveLawsBriefing(c: City): string {
  const r = economy(c);
  const audited = Boolean(c.laws[7]);
  const cues: string[] = [];
  if (r.jobs <= 68) cues.push("码头与老街对自动化撤岗的议论正在升温");
  if (r.stores <= 3) cues.push("早餐街清晨客流吃紧，商户普遍担心下月房租");
  if (r.rights <= 52) cues.push("市民对算力透明与退出通道的追问增多");
  if (r.budget < 0) cues.push("市政金库每周入不敷出，需谨慎权衡常设补贴");
  if (!cues.length) cues.push("各港区运转尚称平稳，可从长远制度方向布局法典");
  const auditHint = audited
    ? `独立审计已生效：本周总体公投倾向偏${r.votes.reduce((a, b) => a + b, 0) / 6 >= 50 ? "向托管" : "向自治"}。`
    : "未颁布《独立审计》前，具体处方建议与票面精算已隐藏。";
  return (
    `<section class="immersive-laws-note" role="region" aria-label="沉浸民情手札">` +
    `<div class="iln-head">${renderUiIcon("seal", "ui-ico")}<b>临湾市议会 · 民情手札</b><span>${c.laws.filter(Boolean).length}/10 法典在行</span></div>` +
    `<ul class="iln-list">${cues.map((x) => `<li>${x}</li>`).join("")}</ul>` +
    `<p class="iln-foot">${auditHint}</p>` +
    `</section>`
  );
}
