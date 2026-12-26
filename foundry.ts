import { areas, type City } from "./society.ts";
import { households, temporary } from "./families.ts";
import { isExclusiveLockedByLegacy } from "./legacy.ts";

export type FoundryRoute = "balanced" | "quota" | "apprentice" | "central";
export type BlueprintChoice = "public" | "license" | "coop";
export type HullTrialOutcome = "hull_ready" | "empty_cradle";

export interface HullTrialRecord {
  day: number;
  route: FoundryRoute;
  outcome: HullTrialOutcome;
  reason: string;
  wattsAfter: number;
  offline: boolean;
  disposition?: BlueprintChoice;
}

export interface FoundryState {
  route: FoundryRoute;
  exclusiveDispatch: boolean;
  quotaClaims: number;
  trials: HullTrialRecord[];
  publicBlueprints: number;
  licensedBlueprints: number;
  coopGrants: number;
  totalDispatched: number;
}

export interface FoundryVisualState {
  visible: boolean;
  stage:
    | "idle"
    | "quota_active"
    | "trial_running"
    | "hull_ready"
    | "empty_cradle"
    | "central_rush";
  exclusive: boolean;
  publicBp: boolean;
  label: string;
}

export interface FoundryBaseSnapshot {
  watts: number;
  offline: boolean;
  local: boolean;
  islands: number;
  workshops: number;
  labs: number;
  stations: number;
  hasDrill: boolean;
  hasExitLaw: boolean;
  hasDataLaw: boolean;
}

export interface FoundryDelta {
  watts: number;
  output: number;
  science: number;
  wages: number;
  budget: number;
  rights: number;
  cargo: number;
}

export const ROUTE_LABELS: Record<FoundryRoute, string> = {
  balanced: "常规均衡",
  quota: "社区算力配额",
  apprentice: "学徒工坊试船",
  central: "集中科研赶单",
};

export const ROUTE_BRIEFS: Record<FoundryRoute, string> = {
  balanced: "维持现行电网与排班，不额外倾斜社区配额或赶单任务。",
  quota: "划出一份当周可用算力作为居民可申领配额；支持本地学徒接单与自主试作。",
  apprentice: "把余电交给工坊试制船体。成功下周船坞停放成品船壳，失败保留空船架记录。",
  central: "集中余电赶制研究院订单，提升科研与产值，但压缩学徒试制窗口。",
};

export const BLUEPRINT_LABELS: Record<BlueprintChoice, string> = {
  public: "公开图纸",
  license: "收授权费",
  coop: "交给合作社",
};

export function defaultFoundry(): FoundryState {
  return {
    route: "balanced",
    exclusiveDispatch: false,
    quotaClaims: 0,
    trials: [],
    publicBlueprints: 0,
    licensedBlueprints: 0,
    coopGrants: 0,
    totalDispatched: 0,
  };
}

export function isFoundryUntouched(f?: FoundryState): boolean {
  if (!f) return true;
  return (
    f.route === "balanced" &&
    !f.exclusiveDispatch &&
    f.publicBlueprints === 0 &&
    f.licensedBlueprints === 0 &&
    f.coopGrants === 0
  );
}

export function pendingHullTrial(c: City): HullTrialRecord | null {
  const trials = c.foundry?.trials;
  if (!trials) return null;
  for (let i = trials.length - 1; i >= 0; i--) {
    const t = trials[i];
    if (t.outcome === "hull_ready" && !t.disposition) return t;
  }
  return null;
}

export function leaseLockedHouseholds(c: City): string[] {
  if (c.mode !== 0) return [];
  if (c.laws[6] || c.laws[8]) return [];
  const prev = c.log.at(-1)?.families;
  if (!prev) return [];
  const locked: string[] = [];
  prev.forEach((acc, i) => {
    if (acc.address === temporary) locked.push(households[i].name);
  });
  return locked;
}

export function hasMakerOrEdgeRetrofit(c: City): boolean {
  const rets = c.evo?.retrofits;
  if (!rets) return false;
  for (const [locStr, rid] of Object.entries(rets)) {
    const loc = Number(locStr);
    if (!Number.isInteger(loc) || c.off[loc] || c.grid[loc] < 0) continue;
    if (rid === "park_maker" || rid === "station_edge") return true;
  }
  return false;
}

export function evaluateFoundryDelta(
  c: City,
  base: FoundryBaseSnapshot,
): FoundryDelta {
  const zero: FoundryDelta = {
    watts: 0,
    output: 0,
    science: 0,
    wages: 0,
    budget: 0,
    rights: 0,
    cargo: 0,
  };
  if (c.mode !== 0 || !c.foundry || isFoundryUntouched(c.foundry)) return zero;

  const f = c.foundry;
  let watts = 0,
    output = 0,
    science = 0,
    wages = 0,
    budget = 0,
    rights = 0,
    cargo = 0;

  if (f.exclusiveDispatch) {
    watts += 2;
    science += 3;
    budget += 4;
    rights -= 4;
    if (base.offline) {
      const mitigated = base.local || base.islands > 0 || base.hasDrill;
      watts += mitigated ? -1 : -4;
      output += mitigated ? -4 : -14;
    }
  }

  if (f.route === "quota") {
    watts -= 2;
    wages += 6;
    rights += 3;
    budget -= 2;
  } else if (f.route === "apprentice") {
    watts -= 4;
    wages += 5;
    science += 2 + (hasMakerOrEdgeRetrofit(c) ? 2 : 0);
    output -= 6;
    budget -= 3;
  } else if (f.route === "central") {
    watts -= 3;
    science += 8;
    output += 12;
    cargo += 1;
    budget += 6;
    rights -= 2;
  }

  if (f.publicBlueprints > 0) {
    science += f.publicBlueprints * 1;
    rights += f.publicBlueprints * 2;
    wages += f.publicBlueprints * 1;
  }
  if (f.licensedBlueprints > 0) {
    budget += f.licensedBlueprints * 4;
  }
  if (f.coopGrants > 0) {
    wages += f.coopGrants * 3;
    output += f.coopGrants * 1;
    rights += f.coopGrants * 1;
  }

  return { watts, output, science, wages, budget, rights, cargo };
}

function getBaseSnapshot(c: City): FoundryBaseSnapshot {
  const g = c.grid.map((k, i) => (c.off[i] ? -1 : k));
  const count = (k: number) => g.filter((x) => x === k).length;
  const offline = c.mode === 0 && c.day === 8;
  const islands = count(3);
  const stations = count(0);
  const workshops = count(6);
  const labs = count(10);
  const heat = c.day === 4 || c.day === 13;
  const adj = (i: number) => {
    const a = i % 4,
      b = Math.floor(i / 4);
    return Array.from({ length: 12 }, (_, k) => k)
      .filter((k) => Math.abs((k % 4) - a) + Math.abs(Math.floor(k / 4) - b) === 1)
      .map((j) => j + i - (i % 12));
  };
  const local =
    g.some((k, i) => k === 5 && adj(i).some((j) => g[j] === 0)) ||
    c.tech.includes(5);
  const roughWatts =
    22 +
    islands * (14 + (c.tech.includes(8) ? 8 : 0)) -
    (heat ? 12 : 0) -
    stations * (c.tech.includes(2) ? 4 : 6) -
    workshops -
    labs * 4;
  return {
    watts: roughWatts,
    offline,
    local,
    islands,
    workshops,
    labs,
    stations,
    hasDrill:
      c.tech.includes(11) ||
      c.laws[9] ||
      Boolean(c.fieldOps?.remedies?.manual_bench),
    hasExitLaw: c.laws[8],
    hasDataLaw: c.laws[6],
  };
}

export interface FoundryPreview {
  route: FoundryRoute;
  exclusive: boolean;
  delta: FoundryDelta;
  delayedOrder: string;
  outageRemedy: string;
  earliestReassignDay: number;
  leaseLockedNames: string[];
  trialRisk: "none" | "ok" | "risk_empty";
  affectedHouseholds: [string, string, string];
}

export function previewFoundrySwitch(
  c: City,
  targetRoute: FoundryRoute,
  exclusive = !!c.foundry?.exclusiveDispatch,
): FoundryPreview {
  const base = getBaseSnapshot(c);
  const sim: City = {
    ...c,
    foundry: {
      ...(c.foundry ?? defaultFoundry()),
      route: targetRoute,
      exclusiveDispatch: exclusive,
    },
  };
  const delta = evaluateFoundryDelta(sim, base);
  const leaseLockedNames = targetRoute === "quota" ? leaseLockedHouseholds(c) : [];
  const hasLocalMitigation = base.local || base.islands > 0 || base.hasDrill;

  const delayedOrder =
    targetRoute === "quota"
      ? "集中赶单推迟 1 周（财政预计 −2），释放社区算力配额"
      : targetRoute === "apprentice"
        ? "研究院与外贸赶单暂缓 1 周（产值预计 −6），余电优先供给船坞试船"
        : targetRoute === "central"
          ? "学徒试船与社区配额顺延至下周，优先保研究院赶单"
          : "无新增倾斜；现行订单按标准排班执行";

  const outageRemedy =
    targetRoute === "central" || exclusive
      ? hasLocalMitigation
        ? "集中路线补救：已备独立电网/本地切换或人工演练，外城断供可缩小停产范围"
        : "集中路线风险：缺备用接口与值班演练，断供时影响面扩大，建议配独立电网或人工演练"
      : targetRoute === "quota" || targetRoute === "apprentice"
        ? hasLocalMitigation
          ? "分散路线补救：本地节点与工坊可凭离线切换保住当期试作与配额"
          : "分散路线补救：断供时可切回「常规均衡」或启用离线模型保住船图与配额记录"
        : "两路均可按本周电网与演练条件切换";

  const projectedWatts = base.watts + delta.watts;
  const trialRisk: "none" | "ok" | "risk_empty" =
    targetRoute !== "apprentice"
      ? "none"
      : projectedWatts < 0 || base.offline
        ? "risk_empty"
        : "ok";

  const affectedHouseholds: [string, string, string] = [
    targetRoute === "quota"
      ? "老周：可用社区配额接零星测绘单"
      : targetRoute === "apprentice"
        ? "老周：带徒参与船体放样，下周去船坞验船壳"
        : targetRoute === "central"
          ? "老周：夜班与集中订单节奏加快，工坊排期后移"
          : "老周：按现行港口与维修班表结算",
    targetRoute === "quota"
      ? "阿棠：社区算力吸引街坊早市交流与小单客流"
      : targetRoute === "apprentice"
        ? "阿棠：试船周船坞来往增加，早市顺路补给"
        : targetRoute === "central"
          ? "阿棠：赶单收益流向财政与科研，街头客流不变"
          : "阿棠：按现行客流与消费结算",
    exclusive
      ? "林岚：签独家调度后单位耗电降 2，须盯紧外城断供时的备用切换"
      : targetRoute === "apprentice"
        ? "林岚：为试船预留 4 电余量，电网紧张时可能导致空船架"
        : targetRoute === "central"
          ? "林岚：集中科研高负荷运行，留意第 4/13 周用电高峰"
          : "林岚：维持现行变电与巡检排班",
  ];
  if (leaseLockedNames.length > 0) {
    const msg = `（提示：${leaseLockedNames.join("、")}现住${temporary}，缺数据授权与退出权，搬家期间暂失节点配额）`;
    affectedHouseholds[0] += msg;
  }

  return {
    route: targetRoute,
    exclusive,
    delta,
    delayedOrder,
    outageRemedy,
    earliestReassignDay: c.day + 1,
    leaseLockedNames,
    trialRisk,
    affectedHouseholds,
  };
}

export function settleFoundryDay(
  c: City,
  settledWatts: number,
  offline: boolean,
  hotCapLoss: boolean,
): FoundryState | undefined {
  if (c.mode !== 0) return c.foundry;
  const f: FoundryState = c.foundry
    ? structuredClone(c.foundry)
    : defaultFoundry();

  if (f.route === "quota") {
    f.quotaClaims += 1;
    f.totalDispatched += 1;
  } else if (f.route === "central") {
    f.totalDispatched += 1;
  } else if (f.route === "apprentice") {
    f.totalDispatched += 1;
    const effWatts = settledWatts + (hasMakerOrEdgeRetrofit(c) ? 2 : 0);
    const ok = effWatts >= 0 && !offline && !hotCapLoss;
    const reason = ok
      ? "余电充足，学徒与老师傅在旧港船坞完成首艘原型船壳"
      : offline
        ? "云端中断，设计稿未传回工坊，本周只留下空船架"
        : hotCapLoss
          ? "机房过热降频，工坊被迫让电给医院，试船延期为空船架"
          : "当周电力余量不足，试船中断并保留试验记录";
    f.trials.push({
      day: c.day,
      route: "apprentice",
      outcome: ok ? "hull_ready" : "empty_cradle",
      reason,
      wattsAfter: settledWatts,
      offline,
    });
    // Reset next morning so player explicitly chooses the next swap after visiting the dockyard.
    f.route = "balanced";
  }

  return f;
}

export function applyBlueprintChoice(
  c: City,
  choice: BlueprintChoice,
): { foundry: FoundryState; cashDelta: number; applied: boolean } {
  const f: FoundryState = c.foundry
    ? structuredClone(c.foundry)
    : defaultFoundry();
  let cashDelta = 0;
  let applied = false;
  for (let i = f.trials.length - 1; i >= 0; i--) {
    const t = f.trials[i];
    if (t.outcome === "hull_ready" && !t.disposition) {
      t.disposition = choice;
      if (choice === "public") f.publicBlueprints += 1;
      else if (choice === "license") {
        f.licensedBlueprints += 1;
        cashDelta = 24;
      } else if (choice === "coop") f.coopGrants += 1;
      applied = true;
      break;
    }
  }
  return { foundry: f, cashDelta, applied };
}

export function computeFoundryVisual(
  c: City,
  area: number,
): FoundryVisualState | undefined {
  if (c.mode !== 0 || area !== 0 || !c.foundry) return undefined;
  const f = c.foundry;
  const latest = f.trials.at(-1);
  if (
    f.route === "balanced" &&
    !f.exclusiveDispatch &&
    f.trials.length === 0
  ) {
    return undefined;
  }
  let stage: FoundryVisualState["stage"] = "idle";
  let label = "船坞待机";
  if (f.route === "apprentice") {
    stage = "trial_running";
    label = "学徒试船进行中";
  } else if (f.route === "quota") {
    stage = "quota_active";
    label = "社区算力配额运行中";
  } else if (f.route === "central") {
    stage = "central_rush";
    label = "集中科研赶单";
  } else if (latest?.outcome === "hull_ready") {
    stage = "hull_ready";
    label = latest.disposition
      ? "原型船壳已处置 · " + BLUEPRINT_LABELS[latest.disposition]
      : "船坞成品船壳待处置";
  } else if (latest?.outcome === "empty_cradle") {
    stage = "empty_cradle";
    label = "空船架 · " + latest.reason;
  } else if (f.exclusiveDispatch) {
    stage = "central_rush";
    label = "独家调度运行中";
  }
  return {
    visible: true,
    stage,
    exclusive: f.exclusiveDispatch,
    publicBp: f.publicBlueprints > 0,
    label,
  };
}

export function foundryDaySummary(c: City): string {
  const f = c.foundry;
  if (!f) return "待核实";
  const parts: string[] = [ROUTE_LABELS[f.route]];
  if (f.exclusiveDispatch) parts.push("独家调度");
  if (f.quotaClaims > 0) parts.push(`配额 ${f.quotaClaims} 周`);
  if (f.trials.length > 0) {
    const ok = f.trials.filter((t) => t.outcome === "hull_ready").length;
    const fail = f.trials.length - ok;
    parts.push(`试船 ${ok} 成 / ${fail} 空架`);
  }
  if (f.publicBlueprints) parts.push(`公开图纸 ${f.publicBlueprints}`);
  if (f.licensedBlueprints) parts.push(`授权 ${f.licensedBlueprints}`);
  if (f.coopGrants) parts.push(`合作社 ${f.coopGrants}`);
  return parts.join(" · ");
}

const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const btn = (key: string, text: string, cls = "", disabled = false) =>
  `<button data-cmd="${key}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const line = (name: string, text: string) =>
  `<blockquote><strong>${name}</strong>${text}</blockquote>`;
const row = (a: string, b: string) =>
  `<div class="row"><span>${a}</span><b>${b}</b></div>`;

export function renderDockyardFollowupCard(c: City): string {
  if (c.mode !== 0 || !c.foundry) return "";
  const latest = c.foundry.trials.at(-1);
  if (!latest || latest.day !== c.day - 1) return "";
  const isReady = latest.outcome === "hull_ready";
  return (
    line(
      isReady ? "船坞回访 · 成品船壳已落架" : "船坞回访 · 空船架记录",
      `${latest.reason}（结算余电 ${latest.wattsAfter}）${latest.disposition ? "<br>图纸处置：" + BLUEPRINT_LABELS[latest.disposition] : ""}`,
    ) + btn("inspectFoundry", "去旧港船坞看船架")
  );
}

export function renderFoundryModal(c: City): string {
  const f = c.foundry ?? defaultFoundry();
  const activePreview = previewFoundrySwitch(c, f.route, f.exclusiveDispatch);
  const pending = pendingHullTrial(c);
  const d = activePreview.delta;
  const routes: FoundryRoute[] = ["balanced", "quota", "apprentice", "central"];
  const routeIndex = (r: FoundryRoute) => routes.indexOf(r);

  const builtWorkshops = c.grid.filter((k, i) => k === 6 && !c.off[i]).length;
  const builtLabs = c.grid.filter((k, i) => k === 10 && !c.off[i]).length;
  const builtLocations = c.grid
    .map((k, i) =>
      k === 6 || k === 10
        ? areas[Math.floor(i / 12)] + " #" + ((i % 12) + 1) + (k === 6 ? " 工坊" : " 研究院")
        : "",
    )
    .filter(Boolean);

  return (
    `<h1>谁能开厂 · 算力与工坊分配</h1>` +
    `<p>在同一张电网上调配余电：分散社区配额、学徒工坊试船，与集中科研赶单可随时切换并混用。</p>` +
    row("当前方向", ROUTE_LABELS[f.route]) +
    row("独家调度", f.exclusiveDispatch ? "已签（省 2 电 / 自主 −4）" : "未签") +
    row("最早重分配周", "第 " + activePreview.earliestReassignDay + " 周") +
    row(
      "已建工坊 / 研究院",
      `${builtWorkshops} 座 / ${builtLabs} 座`,
    ) +
    (builtLocations.length
      ? `<p>在运设施位置：${builtLocations.join("、")}</p>`
      : `<p>提示：未建工坊也可在旧港船坞发起基础试船，建工坊或研究院后协同收益更完整。</p>`) +
    `<h2>切换投入方向</h2><div class="pairs">` +
    routes
      .map((r) =>
        btn(
          "foundryRoute" + routeIndex(r),
          ROUTE_LABELS[r],
          f.route === r ? "dark" : "",
        ),
      )
      .join("") +
    `</div>` +
    line(ROUTE_LABELS[f.route], ROUTE_BRIEFS[f.route]) +
    (isExclusiveLockedByLegacy(c)
      ? btn(
          "foundryExclusive",
          "公开船图传承期：不可签独家调度",
          "",
          true,
        )
      : btn(
          "foundryExclusive",
          f.exclusiveDispatch
            ? "解除集中独家调度（恢复自主权 +4）"
            : "签署集中独家调度（余电 +2 / 科研 +3 / 财政 +4 / 断供放大）",
          f.exclusiveDispatch ? "dark" : "",
        )) +
    `<h2>结算前交换预览</h2>` +
    row(
      "余电 / 产值 / 科研",
      `${signed(d.watts)} / ${signed(d.output)} / ${signed(d.science)}`,
    ) +
    row(
      "工资 / 财政 / 自主 / 运量",
      `${signed(d.wages)} / ${signed(d.budget)} / ${signed(d.rights)} / ${signed(d.cargo)}`,
    ) +
    line("将要延迟的订单与科研", activePreview.delayedOrder) +
    line("断供补救手段", activePreview.outageRemedy) +
    line(
      "受影响的三户人家",
      activePreview.affectedHouseholds.map((x) => "• " + x).join("<br>"),
    ) +
    (activePreview.trialRisk === "risk_empty"
      ? line("试船风险警告", "当前余电不足或处于断供周，结算后可能形成空船架记录。")
      : "") +
    (pending
      ? `<h2>待处置成品船壳（第 ${pending.day} 周）</h2>` +
        `<p>试船成功！请选择图纸与船体归属：</p><div class="wards">` +
        btn("blueprint0", "公开图纸<small>科研+1 自主+2</small>", "primary") +
        btn("blueprint1", "收授权费<small>立即 +24 / 周+4</small>") +
        btn("blueprint2", "交给合作社<small>工资+3 自主+1</small>") +
        `</div>`
      : "") +
    (f.trials.length > 0
      ? `<h2>试验记录（${f.trials.length} 次）</h2>` +
        f.trials
          .slice()
          .reverse()
          .map((t) =>
            line(
              `第 ${t.day} 周 · ${t.outcome === "hull_ready" ? "成品船壳" : "空船架"}`,
              `${t.reason}（余电 ${t.wattsAfter}）${t.disposition ? " · 已选：" + BLUEPRINT_LABELS[t.disposition] : ""}`,
            ),
          )
          .join("")
      : "") +
    btn("inspectFoundry", "在三维港区查看旧港船坞")
  );
}
