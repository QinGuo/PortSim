import {
  cost,
  home,
  names,
  near,
  port,
  power,
  read,
  tiles,
  type State,
} from "./game.ts";
import { evaluateStandardLotOption } from "./placement.ts";
import { benefit, site, slopeCost } from "./sites.ts";
import { areas, blocks, economy, type City } from "./society.ts";

export type BuildCoachScope = "prologue" | "standard";
export type BuildVerdictTone = "optimal" | "balanced" | "tradeoff" | "caution";

export const BUILD_COACH_STORAGE_KEY = "portsim-build-coach-v1";

export interface BuildChoiceAnalysis {
  scope: BuildCoachScope;
  title: string;
  lotLabel: string;
  paid: number;
  tone: BuildVerdictTone;
  badge: string;
  pros: string[];
  cons: string[];
  mechanism: string;
  recommendUndo: boolean;
}

interface BuildCoachPrefs {
  mutePrologue?: boolean;
  muteStandard?: boolean;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function readPrefs(storage: Storage | null | undefined): BuildCoachPrefs {
  const s = storage === undefined ? defaultStorage() : storage;
  if (!s) return {};
  try {
    const raw = s.getItem(BUILD_COACH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BuildCoachPrefs) : {};
  } catch {
    return {};
  }
}

export function isBuildCoachMuted(
  scope: BuildCoachScope,
  storage?: Storage | null,
): boolean {
  const p = readPrefs(storage);
  return scope === "prologue" ? !!p.mutePrologue : !!p.muteStandard;
}

export function setBuildCoachMuted(
  scope: BuildCoachScope,
  muted: boolean,
  storage?: Storage | null,
): void {
  const s = storage === undefined ? defaultStorage() : storage;
  if (!s) return;
  const p = readPrefs(s);
  if (scope === "prologue") p.mutePrologue = muted;
  else p.muteStandard = muted;
  try {
    s.setItem(BUILD_COACH_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota/private mode errors
  }
}

export function analyzePrologueBuildChoice(
  before: State,
  after: State,
  kind: number,
  lot: number,
  target = 82,
): BuildChoiceAnalysis {
  const r0 = read(before);
  const r1 = read(after);
  const paid = cost(kind, lot);
  const adjPort = near(lot, port);
  const adjHome = near(lot, home);
  const dCargo = r1.cargo - r0.cargo;
  const dStores = r1.stores - r0.stores;
  const dWatts = r1.watts - r0.watts;
  const dCpu = r1.cpu - r0.cpu;
  const lotLabel =
    lot === port
      ? "旧港码头"
      : lot === power
        ? "东堤电站"
        : `${lot + 1} 号空地`;

  const pros: string[] = [];
  const cons: string[] = [];
  let tone: BuildVerdictTone = "balanced";
  let badge = "⚖️ 权衡之选";
  let mechanism =
    "每周限建 1 座设施；只要还没点「结束本周」，你都可以全额撤销重选。";
  let recommendUndo = false;

  if (kind === 0) {
    pros.push(`每周算力 +${dCpu}（可供无人码头或第 3 周科技使用）`);
    if (adjPort && adjHome) {
      tone = "tradeoff";
      badge = "⚖️ 双邻接高价位";
      pros.push(`邻港装运 +${dCargo} 批/周，且邻宅早餐铺 +${dStores} 家`);
      cons.push(`一次性耗资 ${paid}（含旧码头加固费 +120），前期现金偏紧`);
      cons.push(`常驻耗电 ${-dWatts}；第 4 周热浪供电 −12 时需提前防超载`);
      mechanism =
        "紧贴港口与住宅虽能同时吃满双邻接，但会触发 +120 加固费；若只想保货运目标，优先单贴港口（100）更划算。";
    } else if (adjPort) {
      tone = "optimal";
      badge = "🌟 黄金选址";
      pros.push(`邻港加成：每周装运 +${dCargo} 批（距 ${target} 批目标更近）`);
      pros.push(`仅耗资 ${paid}，无加固溢价，留足资金应对第 2–3 周`);
      cons.push(`常驻耗电 ${-dWatts}；第 4 周热浪供电将骤降 12，建议提前升电站或选节能冷却`);
      mechanism =
        "边缘算力站只需与港口「上下左右」相邻即可白嫖 +3 批/周运力，斜角不计入邻接。";
    } else if (adjHome) {
      tone = "balanced";
      badge = "🏮 民生偏向位";
      pros.push(`邻宅加成：早餐铺 +${dStores} 家（帮老街多留一盏灯）`);
      cons.push("未贴近港口，错失核心的 +3 批/周装运加成");
      cons.push(`常驻耗电 ${-dWatts}，第 4 周热浪需留意供电余量`);
      mechanism =
        "算力站贴住宅只加店铺、不加运力；若想冲刺运量达标，可考虑撤销改放港口旁，第 3 周再用集市补店。";
    } else {
      tone = "caution";
      badge = "⚠️ 零邻接空地（建议重选）";
      cons.push("既不邻港也不邻宅，完全没有 +3 批/周 或 +1 家店的邻接加成");
      cons.push(`同样花费 ${paid} 资金与 ${-dWatts} 电力，收益远低于紧邻港口的格子`);
      mechanism =
        "本作核心是「正交邻接（上下左右）」：把算力站挪到发光的港口旁格子，同样造价立刻多赚 +3 批/周！";
      recommendUndo = true;
    }
  } else if (kind === 1) {
    if (adjHome) {
      tone = "optimal";
      badge = "🏮 旺铺选址";
      pros.push(`邻宅加成：立即多开 +${dStores} 家早餐铺（抵消夜班冲击）`);
      pros.push(`仅耗资 ${paid}，用电仅 ${-dWatts}（低功耗稳老街）`);
      cons.push("不直接增加货运批数；若热浪缺电，可在「运行调度」临时暂停 1 周");
      mechanism =
        "街区集市是保护「老街留灯」的柔性开关：热浪缺电时可暂停过关，次周记得手动恢复营业。";
    } else {
      tone = "caution";
      badge = "⚠️ 远离住户（建议重选）";
      cons.push("未紧邻住宅，无法带来任何早餐铺增量（+0 家店）");
      cons.push(`白白支出 ${paid} 资金与 ${-dWatts} 电力`);
      mechanism =
        "街区集市只有放在住宅的上下左右四格内才能带动早餐街客流；点下方撤销可全额退回资金。";
      recommendUndo = true;
    }
  } else if (kind === 2) {
    tone = "tradeoff";
    badge = "⚖️ 高产但有不可逆代价";
    pros.push(`货运跃升：每周装运 +${dCargo} 批（轻松突破 ${target} 批门槛）`);
    cons.push("永久撤掉旧港夜班，一旦「结束本周」将永久失去 2 家早餐铺");
    cons.push(`耗资 ${paid}，且永久占用 8 点空闲算力（剩余算力 ${r1.cpu}）`);
    mechanism =
      "这是全游戏最重要的价值取舍：确认前可全额撤销反悔；若决定保留，务必在住宅旁补建「街区集市」救回老街灯火。";
  } else {
    tone = "optimal";
    badge = "🛡️ 抗灾底座";
    pros.push(`永久增加 +${dWatts} 供电（当前余电 ${r1.watts}）`);
    pros.push("即使第 4 周热浪骤降 12 电，全港设施也能满负荷不停机");
    cons.push(`耗资 ${paid}，本周不直接增加装运批数`);
    mechanism =
      "稳健发电是保住「有人夜班线」的关键：提前升电站后，第 3 周可放心选「智能排泊（+2 批）」而不怕热浪断电。";
  }

  if (r1.watts < 0) {
    tone = "caution";
    badge = "⚠️ 余电为负（无法周结）";
    cons.unshift(`当前余电 ${r1.watts}：必须先在「运行调度」暂停设施或撤销重选`);
    recommendUndo = true;
  } else if (r1.cpu < 0) {
    tone = "caution";
    badge = "⚠️ 算力为负（无法周结）";
    cons.unshift(`当前算力 ${r1.cpu}：需先恢复算力站或暂停耗算设施`);
    recommendUndo = true;
  }

  return {
    scope: "prologue",
    title: `${names[kind]} · ${lotLabel}`,
    lotLabel,
    paid,
    tone,
    badge,
    pros,
    cons,
    mechanism,
    recommendUndo,
  };
}

export function analyzeStandardBuildChoice(
  before: City,
  after: City,
  kind: number,
  lot: number,
): BuildChoiceAnalysis {
  const r0 = economy(before);
  const r1 = economy(after);
  const paid = Math.max(0, before.cash - after.cash);
  const area = Math.floor(lot / 12);
  const local = lot % 12;
  const lotLabel = `${areas[area]} ${local + 1} 号地`;
  const zone = site(lot);
  const extra = benefit(lot, kind, r0.heat);
  const slope = slopeCost(lot, kind, before.grid[lot]);
  const opt = evaluateStandardLotOption(before, lot, kind);

  const dCargo = r1.cargo - r0.cargo;
  const dWatts = r1.watts - r0.watts;
  const dCap = r1.capacity - r0.capacity;
  const dStores = r1.stores - r0.stores;
  const dIncome = r1.income - r0.income;
  const dSci = r1.science - r0.science;
  const dMood = r1.mood - r0.mood;
  const liveGridsAfter = after.grid.filter((k, i) => k === 3 && !after.off[i]).length;

  const pros: string[] = [];
  const cons: string[] = [];

  if (dCargo > 0) pros.push(`每周装运 +${dCargo} 批（推进「海港复兴」320 批目标）`);
  if (dCap > 0) pros.push(`全城算力上限 +${dCap}（可供给无人港、科技与各部门配额）`);
  if (dWatts > 0) pros.push(`永久供电 +${dWatts}（当前余电 ${r1.watts}）`);
  if (dStores > 0) pros.push(`老街早餐铺 +${dStores} 家（巩固「老街留灯」底线）`);
  if (dIncome > 0) pros.push(`居民收入 +${dIncome}，提升街区消费与民意`);
  if (dSci > 0) pros.push(`科研产出 +${dSci}/周，加速第 3/7/11/15 周科技突破`);
  if (dMood > 0) pros.push(`全城民意 +${dMood}%`);
  if (zone && extra.label) {
    pros.push(`地形加成：${zone.name} · ${extra.label}${extra.spending ? `（消费 +${extra.spending}）` : ""}`);
  }
  if (kind === 3 && liveGridsAfter >= 2) {
    pros.push(`已建成 ${liveGridsAfter}/2 座在运独立电网，满足「分区共存」硬件条件`);
  }
  if (kind === 5) {
    const adjStation = tiles[local].neighbors.some(
      (n) => before.grid[area * 12 + n] === 0 && !before.off[area * 12 + n],
    );
    if (adjStation) {
      pros.push("紧邻在运算力站：医院可离线接诊，抵御第 8 周云端断供");
    } else {
      cons.push("尚未紧邻算力站，医院断网时无法切换本地算力接诊");
    }
  }
  if (kind === 7) {
    pros.push("公园可为同街边建筑提供洪水防护，并与大学/住宅组成创意社区");
  }
  if (!pros.length) {
    pros.push(`完成 ${blocks[kind]} 部署，扩展本区基础功能`);
  }

  if (paid > 0) {
    cons.push(`花费资金 ${paid}${slope ? `（含坡地一次性护坡费 +${slope}）` : ""}`);
  }
  if (dWatts < 0) cons.push(`设施常驻耗电 ${-dWatts}（当前余电 ${r1.watts}）`);
  if (dCargo < 0) cons.push(`每周装运 ${dCargo} 批`);
  if (dStores < 0) cons.push(`老街早餐铺 ${dStores} 家`);
  if (dIncome < 0) cons.push(`居民收入 ${dIncome}`);

  let tone: BuildVerdictTone = "balanced";
  let badge = "⚖️ 稳健布局";
  let recommendUndo = false;
  const hasPositiveHint = !!opt.hint && opt.hint.tone !== "cost";

  if (kind === 2) {
    tone = "tradeoff";
    badge = "⚖️ 高产但有不可逆代价";
    if (!before.lost[area]) {
      cons.push(`首次运行将永久撤掉${areas[area]}夜班工人，削弱街坊生计与老店客流`);
    }
    if (!r1.active[lot]) {
      cons.push("⚠ 当前处于待机状态：需在「算力调度」为工业分配满 8 算力才真正运转");
    } else {
      cons.push("永久占用 8 点工业算力（剩余可用算力 " + r1.remaining + "）");
    }
  } else if (kind === 11) {
    tone = "tradeoff";
    badge = "⚖️ 工业增产 · 岗位收缩";
    cons.push("工厂邻接算力站产量翻倍，但会减少人工岗位、抬高托管支持意愿");
  } else if (
    (kind === 0 || kind === 1) &&
    !hasPositiveHint &&
    !extra.label &&
    dCargo === 0 &&
    dStores === 0 &&
    dIncome <= 0
  ) {
    tone = "caution";
    badge = "⚠️ 零邻接空地（建议重选）";
    cons.push("此格未吃到任何邻接或地形加成，同样造价收益偏低");
    recommendUndo = true;
  } else if (kind === 3) {
    tone = "optimal";
    badge = liveGridsAfter >= 2 ? "🛡️ 双电网战略达成" : "🛡️ 抗灾电力底座";
  } else if (hasPositiveHint || extra.label || dCargo >= 3 || dStores >= 1) {
    tone = "optimal";
    badge = "🌟 黄金选址";
  }

  if (r1.watts < 0) {
    tone = "caution";
    badge = "⚠️ 余电为负（无法周结）";
    cons.unshift(`余电跌至 ${r1.watts}：必须先暂停高耗电设施、建独立电网或撤销`);
    recommendUndo = true;
  } else if (r1.remaining < 0) {
    tone = "caution";
    badge = "⚠️ 算力超配（无法周结）";
    cons.unshift(`可用算力跌至 ${r1.remaining}：请下调配额或撤销重选`);
    recommendUndo = true;
  }

  const mechMap: Record<number, string> = {
    0: "三座算力站互相相邻会形成「算力集群」，与港口、工厂、医院、研究院均可联动叠加。",
    1: "集市必须紧邻住宅才能最大化消费与老街留灯；本区沙湾地形还可额外叠加消费奖励。",
    2: "无人港按港区顺序消耗 8 工业算力，首次周结运转会永久撤掉本区夜班；周结前仍可全额撤销。",
    3: "独立电网独立供电且不受热浪削弱；备齐 2 座在运独立电网＋《退出权》法典可解锁「分区共存」结局。",
    4: "大学邻算力站可孵化企业，邻公园与住宅可激活创意社区并提升长期创新。",
    5: "医院邻接在运算力站即可离线接诊，在第 8 周云端断供危机中提供本地安全切换。",
    6: "工坊造价低廉，后续可就地免护坡费改建为工厂、创意楼或供销社。",
    7: "公园不仅提升生活品质，还能直接保护同一街边相邻地块免受第 10 周洪水损失。",
    8: "住宅会随收入与营业情况扩展人口，紧邻集市或合作社能同时拉动消费与民意。",
    9: "合作社让居民共享企业收益，紧邻住宅增加客流，有助于稳住第 20 周自主留守意愿。",
    10: "研究院加快科研突破节奏；紧邻算力集群可获得额外突破加成。",
    11: "工厂由工坊改建免护坡费，邻接算力站产值翻倍，但需留意岗位减少引发的听证请愿。",
    12: "创意楼兼具创业收入与科研进度，适合平衡民生与技术路线。",
    13: "供销社分享利润并增加街区客流，是保住老街烟火与降低托管依赖的稳健选择。",
  };

  return {
    scope: "standard",
    title: `${blocks[kind]} · ${lotLabel}`,
    lotLabel,
    paid,
    tone,
    badge,
    pros,
    cons,
    mechanism:
      mechMap[kind] ?? "各港区共享资金、余电与算力，邻接加成仅在同区内计算。",
    recommendUndo,
  };
}

export function renderPreviewProsConsCard(a: BuildChoiceAnalysis): string {
  const prosHtml = a.pros.slice(0, 2).map((p) => `<li>${p}</li>`).join("");
  const consHtml = a.cons.slice(0, 2).map((c) => `<li>${c}</li>`).join("");
  return (
    `<div class="preview-pros-cons tone-${a.tone}" role="region" aria-label="参谋利弊速判">` +
    `<div class="ba-head"><b>🎓 参谋利弊速判</b><span class="ba-badge tone-${a.tone}">${a.badge}</span></div>` +
    `<div class="ba-grid">` +
    `<div class="ba-col ba-pros"><strong>✅ 利</strong><ul>${prosHtml}</ul></div>` +
    `<div class="ba-col ba-cons"><strong>⚠ 弊</strong><ul>${consHtml}</ul></div>` +
    `</div>` +
    `<p class="ba-mech"><b>💡 机制：</b>${a.mechanism}</p>` +
    `</div>`
  );
}

export function renderBuildAnalysisDialogHtml(a: BuildChoiceAnalysis): string {
  const prosHtml = a.pros.map((p) => `<li>${p}</li>`).join("");
  const consHtml = a.cons.map((c) => `<li>${c}</li>`).join("");
  return (
    `<div class="ba-head">` +
    `<div class="ba-title-wrap"><span class="ba-badge tone-${a.tone}">${a.badge}</span><strong>${a.title}</strong></div>` +
    `<button type="button" class="ba-close" data-coach-act="ok" aria-label="关闭分析框">×</button>` +
    `</div>` +
    `<div class="ba-grid">` +
    `<div class="ba-col ba-pros"><strong>✅ 利（本次收益）</strong><ul>${prosHtml}</ul></div>` +
    `<div class="ba-col ba-cons"><strong>⚠ 弊（代价与风险）</strong><ul>${consHtml}</ul></div>` +
    `</div>` +
    `<p class="ba-mech"><b>💡 机制点拨：</b>${a.mechanism}</p>` +
    `<div class="ba-actions">` +
    `<button type="button" data-coach-act="undo" class="${a.recommendUndo ? "ba-btn primary" : "ba-btn"}">↩ 撤销重选（退 ${a.paid}）</button>` +
    `<button type="button" data-coach-act="ok" class="${a.recommendUndo ? "ba-btn" : "ba-btn primary"}">明白了，保留建设</button>` +
    `</div>` +
    `<div class="ba-foot"><button type="button" class="ba-mute" data-coach-act="mute">教学期不再自动弹出（可在暂停菜单重置引导）</button></div>`
  );
}

let activeHandlers: {
  onUndo: () => void;
  onMute: () => void;
  onClose?: () => void;
} | null = null;
let listenersBound = false;

function getDialogEl(): HTMLElement | null {
  return typeof document !== "undefined"
    ? document.getElementById("buildAnalysisDialog")
    : null;
}

export function closeBuildAnalysisDialog(): void {
  const el = getDialogEl();
  if (el && !el.hidden) {
    el.hidden = true;
    el.innerHTML = "";
  }
  activeHandlers = null;
}

function ensureGlobalListeners(): void {
  if (listenersBound || typeof document === "undefined") return;
  listenersBound = true;
  document.addEventListener(
    "pointerdown",
    (e) => {
      const el = getDialogEl();
      if (!el || el.hidden) return;
      const target = e.target as Node | null;
      if (target && el.contains(target)) return;
      closeBuildAnalysisDialog();
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector("dialog");
    if (modal?.open) return;
    const el = getDialogEl();
    if (!el || el.hidden) return;
    closeBuildAnalysisDialog();
  });
}

export function openBuildAnalysisDialog(
  a: BuildChoiceAnalysis,
  handlers: { onUndo: () => void; onMute: () => void; onClose?: () => void },
): void {
  const el = getDialogEl();
  if (!el) return;
  ensureGlobalListeners();
  activeHandlers = handlers;
  el.className = `build-analysis-dialog tone-${a.tone}`;
  el.innerHTML = renderBuildAnalysisDialogHtml(a);
  el.hidden = false;
  el.scrollTop = 0;
  el.onclick = (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-coach-act]",
    )?.dataset.coachAct;
    if (!act) return;
    e.stopPropagation();
    const h = activeHandlers;
    closeBuildAnalysisDialog();
    if (act === "undo") h?.onUndo();
    else if (act === "mute") h?.onMute();
    else h?.onClose?.();
  };
}
