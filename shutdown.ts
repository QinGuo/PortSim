import type { City } from "./society.ts";

export type ShutdownProtocol = "default" | "cosign" | "override";

export type ShutdownDossier = {
  day8RosterChecked: boolean;
  day9Visited: boolean;
  day14MeterChecked: boolean;
  day14KeeperAsked: boolean;
  day15Visited: boolean;
  protocol: ShutdownProtocol;
};

export type FerryEvidence = {
  kind: "ferry";
  choice: number;
  ferryKept: boolean;
  summary: string;
};

export type RosterEvidence = {
  kind: "roster";
  checked: boolean;
  ai: number;
  choice: number;
  localSwitch: boolean;
  clinicMinutes: number;
  craneMinutes: number;
  islandGrids: number;
  blankReclose: boolean;
  sharedAreas: string[];
  localAreas: string[];
  ferryStatus: "kept" | "cut" | "auto" | "unverified";
};

export type MeterEvidence = {
  kind: "meter";
  meterChecked: boolean;
  keeperAsked: boolean;
  protocol: ShutdownProtocol;
  ai: number;
  choice: number;
  islandGrids: number;
  hasAudit: boolean;
  hasDrill: boolean;
  cloudLocked: boolean;
  forcedLoad: boolean;
  takeoverBasis:
    | "dual"
    | "audit_only"
    | "drill_only"
    | "manual_patch"
    | "continued"
    | "blocked";
  receiver: string;
  payer: string;
};

export type DayEvidence = FerryEvidence | RosterEvidence | MeterEvidence;

export type ShutdownVisualState = {
  stage:
    | "idle"
    | "blank_roster"
    | "local_roster"
    | "desync_alert"
    | "isolated_safe"
    | "patched"
    | "continued";
  sealKind: "none" | "audit" | "drill" | "dual";
  rosterPosted: boolean;
  sharedWarning: boolean;
  label: string;
};

const AREA_NAMES = ["旧港", "学园湾", "南岸", "东堤"];
const NEIGHBORS: number[][] = Array.from({ length: 12 }, (_, i) => {
  const a = i % 4;
  const b = Math.floor(i / 4);
  return Array.from({ length: 12 }, (_, k) => k).filter(
    (k) => Math.abs((k % 4) - a) + Math.abs(Math.floor(k / 4) - b) === 1,
  );
});

export function defaultDossier(): ShutdownDossier {
  return {
    day8RosterChecked: false,
    day9Visited: false,
    day14MeterChecked: false,
    day14KeeperAsked: false,
    day15Visited: false,
    protocol: "default",
  };
}

function getDossier(c: City): ShutdownDossier {
  return c.dossier ?? defaultDossier();
}

function liveGrid(c: City): number[] {
  return c.grid.map((k, i) => (c.off[i] ? -1 : k));
}

function countIslandGrids(c: City): number {
  const g = liveGrid(c);
  return g.filter((k) => k === 3).length;
}

function analyzeFeeders(c: City) {
  const g = liveGrid(c);
  const sharedAreas: string[] = [];
  const localAreas: string[] = [];
  let hasActiveHospital = false;
  let hasLocalHospital = false;
  let hasActivePort = false;

  for (let area = 0; area < 4; area++) {
    const base = area * 12;
    const island = g[base + 3] === 3;
    let hospitalInArea = false;
    let hospitalLocalInArea = false;
    const portActive = g[base + 10] === 2 && (c.lost[area] || c.levels[0] >= 8 || c.ai >= 3);
    if (portActive) hasActivePort = true;

    for (let i = 0; i < 12; i++) {
      if (g[base + i] === 5) {
        hasActiveHospital = true;
        hospitalInArea = true;
        const adjCompute = NEIGHBORS[i].some((nb) => g[base + nb] === 0);
        if (adjCompute || c.tech.includes(5)) {
          hasLocalHospital = true;
          hospitalLocalInArea = true;
        }
      }
    }
    if (hospitalLocalInArea) localAreas.push(AREA_NAMES[area]);
    if (!island && (hospitalInArea || portActive)) {
      sharedAreas.push(AREA_NAMES[area]);
    }
  }
  const islandGrids = countIslandGrids(c);
  const localSwitch = hasLocalHospital || c.tech.includes(5);
  return {
    islandGrids,
    localSwitch,
    hasActiveHospital,
    hasActivePort,
    sharedAreas,
    localAreas,
  };
}

function getFerryEvidence(c: City): FerryEvidence | undefined {
  const e = c.log.find((row) => row.day === 4)?.evidence;
  return e && e.kind === "ferry" ? e : undefined;
}

function getRosterEvidence(c: City): RosterEvidence | undefined {
  const e = c.log.find((row) => row.day === 8)?.evidence;
  return e && e.kind === "roster" ? e : undefined;
}

function getMeterEvidence(c: City): MeterEvidence | undefined {
  const e = c.log.find((row) => row.day === 14)?.evidence;
  return e && e.kind === "meter" ? e : undefined;
}

function resolveReceiverAndPayer(
  protocol: ShutdownProtocol,
  choice: number,
  localAreas: string[],
  hasAudit: boolean,
): { receiver: string; payer: string } {
  if (choice === 0) {
    return {
      receiver:
        localAreas.length > 0
          ? `${localAreas[0]}医院本地节点临时接诊`
          : "市政机动发电机与公共急诊临时兜底",
      payer: "市政公共财政承担 30 人工转接费",
    };
  }
  if (protocol === "override") {
    return {
      receiver:
        localAreas.length > 0
          ? `${localAreas[0]}医院本地节点接诊（值班工程师可单方拉闸）`
          : "本区备用医院与独立电网接诊（值班工程师可单方拉闸）",
      payer: hasAudit
        ? "市政应急预算与独立审计专项赔付"
        : "市政应急预算承担误停赔付",
    };
  }
  if (protocol === "cosign") {
    return {
      receiver: "三家联网医院维持原线接诊（未获会签不断电）",
      payer: "市政公共预算兜底赔付误停损失",
    };
  }
  if (choice === 2) {
    return {
      receiver:
        localAreas.length > 0
          ? `${localAreas[0]}独立电网与本地节点接诊`
          : "独立电网隔离支路接诊（未单独修订会签条款）",
      payer: hasAudit ? "按审计留痕责任归属核定" : "按现行演练规程分担",
    };
  }
  return {
    receiver: "原并网医院与外城医疗云继续接诊",
    payer: "未修订（沿用跨城免责旧约）",
  };
}

export function inspectDay8Roster(c: City): RosterEvidence {
  const d = getDossier(c);
  const f = analyzeFeeders(c);
  const choice = c.decisions[1];
  const ferry = getFerryEvidence(c);
  const ferryStatus: RosterEvidence["ferryStatus"] = ferry
    ? ferry.choice === 0
      ? "kept"
      : ferry.choice === 1
        ? "cut"
        : "auto"
    : "unverified";
  const clinicMinutes = f.localSwitch ? 3 : choice === 0 ? 12 : 40;
  const craneMinutes = f.localSwitch
    ? 6
    : choice === 0
      ? 18
      : choice === 1
        ? 0
        : 40;
  return {
    kind: "roster",
    checked: d.day8RosterChecked,
    ai: c.ai,
    choice,
    localSwitch: f.localSwitch,
    clinicMinutes,
    craneMinutes,
    islandGrids: f.islandGrids,
    blankReclose: f.islandGrids === 0,
    sharedAreas: f.sharedAreas,
    localAreas: f.localAreas,
    ferryStatus,
  };
}

export function inspectDay14Meter(c: City): MeterEvidence {
  const d = getDossier(c);
  const f = analyzeFeeders(c);
  const choice = c.decisions[3];
  const hasAudit = c.laws[7];
  const hasDrill = c.tech.includes(11);
  const cloudLocked = c.contracts[1] > 0 || c.contracts[0] === 1;
  const forcedLoad = f.islandGrids === 0 && (f.hasActivePort || cloudLocked);
  const canSafe = f.islandGrids > 0 && (hasAudit || hasDrill) && (d.day14MeterChecked || c.investigated);

  let takeoverBasis: MeterEvidence["takeoverBasis"] = "blocked";
  if (choice === 2 && f.islandGrids > 0 && (hasAudit || hasDrill)) {
    takeoverBasis =
      hasAudit && hasDrill
        ? "dual"
        : hasAudit
          ? "audit_only"
          : "drill_only";
  } else if (choice === 0) {
    takeoverBasis = "manual_patch";
  } else if (choice === 1) {
    takeoverBasis = "continued";
  } else if (canSafe) {
    takeoverBasis =
      hasAudit && hasDrill
        ? "dual"
        : hasAudit
          ? "audit_only"
          : "drill_only";
  }

  const { receiver, payer } = resolveReceiverAndPayer(
    d.protocol,
    choice,
    f.localAreas,
    hasAudit,
  );

  return {
    kind: "meter",
    meterChecked: d.day14MeterChecked || c.investigated,
    keeperAsked: d.day14KeeperAsked,
    protocol: d.protocol,
    ai: c.ai,
    choice,
    islandGrids: f.islandGrids,
    hasAudit,
    hasDrill,
    cloudLocked,
    forcedLoad,
    takeoverBasis,
    receiver,
    payer,
  };
}

export function captureDayEvidence(c: City): DayEvidence | undefined {
  if (c.mode !== 0) return undefined;
  if (c.day === 4) {
    const ch = c.decisions[0];
    const ferryKept = ch === 0 || ch === 2;
    return {
      kind: "ferry",
      choice: ch,
      ferryKept,
      summary:
        ch === 0
          ? "已补贴首班渡轮，两名赴院复诊常客准点抵港。"
          : ch === 2
            ? "已启用无人接驳维持渡轮班次，两名赴院乘客可到达。"
            : "首班渡轮停航，两名赴院复诊常客需改乘绕行车。",
    };
  }
  if (c.day === 8) return inspectDay8Roster(c);
  if (c.day === 14) return inspectDay14Meter(c);
  return undefined;
}

const protocolLabel = (p: ShutdownProtocol) =>
  p === "override"
    ? "已修订本地停机权（值班工程师可单方拉闸）"
    : p === "cosign"
      ? "维持三院会签（市政兜底误停赔付）"
      : "未修订（沿用三院会签旧规）";

const basisLabel = (b: MeterEvidence["takeoverBasis"]) =>
  ({
    dual: "独立审计封条 + 人工演练扳手（双轨接管）",
    audit_only: "仅独立审计封条（依赖书面复核留痕）",
    drill_only: "仅人工演练扳手（依赖退休师傅实操接线）",
    manual_patch: "临时人工转接（未建立制度化停机权）",
    continued: "继续并网运行（保留旧有远程负载依赖）",
    blocked: "缺少独立电网或接管条件（无法安全停机）",
  })[b];

const ferryLine = (s: RosterEvidence["ferryStatus"]) =>
  ({
    kept: "第 4 天早班船补贴留存，两名复诊常客可按时到达夜诊。",
    auto: "第 4 天启用无人接驳，两名复诊常客依赖交通算力准点抵院。",
    cut: "第 4 天早班船已停航，即使夜诊在线，两名复诊常客仍需绕行延误。",
    unverified: "第 4 天渡轮乘客记录缺失（待核实）。",
  })[s];

export function renderDay8IssuePanel(c: City): string {
  const d = getDossier(c);
  if (!d.day8RosterChecked) {
    return (
      `<p>可先调阅当晚的值班表，核对哪些医院仍与港口共用一条线。</p>` +
      `<button data-cmd="roster" class="dark">调阅夜诊与吊机值班表</button>`
    );
  }
  const r = inspectDay8Roster(c);
  const sharedText = r.sharedAreas.length
    ? `共用主馈线（无独立电网）：<b>${r.sharedAreas.join("、")}</b>`
    : "各关键港区均已配备独立电网隔离开关。";
  const blankText = r.blankReclose
    ? "林岚在值班表末尾圈出：<strong>「复电时间」栏仍是空白</strong>——没有独立电网时，本地无法单独合闸。"
    : `已建 ${r.islandGrids} 座独立电网，本地值班表已填明应急切换窗口。`;
  return (
    `<blockquote><strong>值班表 · 云端静默夜诊与吊机记录</strong>` +
    `委托等级 L${r.ai} · 诊室预计恢复 <b>${r.clinicMinutes} 分钟</b> · 吊机停顿 <b>${r.craneMinutes} 分钟</b><br>` +
    `${sharedText}<br>` +
    `${ferryLine(r.ferryStatus)}<br>` +
    `${blankText}</blockquote>`
  );
}

export function renderDay14IssuePanel(c: City): string {
  const d = getDossier(c);
  const m = inspectDay14Meter(c);
  const r8 = getRosterEvidence(c);
  let html = "";

  if (!m.meterChecked) {
    html += `<button data-cmd="check" class="dark">比对调度日志与电表</button>`;
  } else {
    const day8Ref =
      r8 && r8.checked
        ? `对照第 8 天值班表：当时${r8.blankReclose ? "「复电时间」栏空白" : `已有 ${r8.islandGrids} 座独立电网`}（共用主线：${r8.sharedAreas.join("、") || "无"}）。`
        : `对照第 8 天值班表：当日未调阅或记录缺失（<b>待核实</b>）。`;
    const aiNote =
      m.ai <= 1 && m.forcedLoad
        ? `尽管当前仅为 L${m.ai} 低委托，但在运无人港或普通云合约仍锁定主馈线负载，单靠降低 AI 等级无法自动卸载。`
        : `当前委托等级 L${m.ai}，${m.cloudLocked ? "仍受跨城云端合约负载牵制。" : "无普通云合约强绑定。"}`;
    const basisNote =
      m.hasAudit && m.hasDrill
        ? "具备<b>独立审计 + 人工演练</b>双轨接管条件。"
        : m.hasAudit
          ? "当前仅靠<b>独立审计</b>留痕（尚缺现场人工演练）。"
          : m.hasDrill
            ? "当前仅靠<b>人工演练</b>接线（尚缺独立审计封条）。"
            : "当前既无独立审计也无人工演练，仅能人工转接或继续运行。";
    html +=
      `<blockquote><strong>变电站电表与调度日志</strong>` +
      `暂停通知发出后，<b>电表比通知晚十一分钟才开始降载</b>。<br>` +
      `${aiNote}<br>${day8Ref}<br>${basisNote}</blockquote>`;
  }

  if (!d.day14KeeperAsked) {
    html += `<button data-cmd="keeper" class="dark">询问守站人与备用站手册</button>`;
  } else {
    const curProt = protocolLabel(d.protocol);
    html +=
      `<blockquote><strong>备用站手册 · 三家医院会签条款</strong>` +
      `守站人翻开旧册：拉闸停机前另须三家医院会签。未写明误停接诊与赔付归属时，值班室没人敢第一个动刀闸。<br>` +
      `当前条款：<b>${curProt}</b><br>` +
      `误停接诊方：${m.receiver}<br>赔付承担方：${m.payer}</blockquote>` +
      `<div class="wards">` +
      `<button data-cmd="protocol1" class="${d.protocol === "cosign" ? "dark" : ""}">维持三院会签<small>市政兜底误停赔付</small></button>` +
      `<button data-cmd="protocol2" class="${d.protocol === "override" ? "dark" : ""}">修订本地停机权<small>值班工程师单方拉闸</small></button>` +
      `</div>`;
  }
  return html;
}

export function renderFollowupCard(c: City): string {
  if (c.mode !== 0) return "";
  if (c.day === 9) {
    const r8 = getRosterEvidence(c);
    if (!r8) return "";
    const body = r8.checked
      ? r8.blankReclose
        ? `今早林岚回到变电站，把昨天「复电时间」空白的值班表贴在了配电柜门上（涉及共用线路：${r8.sharedAreas.join("、") || "旧港主线"}）。${ferryLine(r8.ferryStatus)}`
        : `今早林岚复核了变电站值班表：${r8.islandGrids} 座独立电网的应急切换窗口已留档。${ferryLine(r8.ferryStatus)}`
      : `昨日未调阅夜诊与吊机值班表，哪些医院与港口共用线路仍<b>待核实</b>。`;
    return `<blockquote><strong>次日回访 · 变电站值班表</strong>${body}</blockquote>`;
  }
  if (c.day === 15) {
    const m14 = getMeterEvidence(c);
    if (!m14) return "";
    if (!m14.meterChecked) {
      return (
        `<blockquote><strong>次日回访 · 配电室</strong>` +
        `昨日未比对调度日志与电表，真实降载过程<b>待核实</b>；当前决策为「${["人工转接", "继续运行", "安全停机"][m14.choice] ?? "未记录"}」。` +
        `</blockquote>`
      );
    }
    const sealText =
      m14.takeoverBasis === "dual"
        ? "林岚在配电室门上同时挂起了<b>独立审计封条</b>与<b>人工复位绝缘扳手</b>。"
        : m14.takeoverBasis === "audit_only"
          ? "配电室门上贴着<b>独立审计封条</b>，但现场仍缺人工演练扳手。"
          : m14.takeoverBasis === "drill_only"
            ? "林岚在刀闸旁挂起<b>人工复位绝缘扳手</b>，但账面尚无独立审计封条。"
            : m14.takeoverBasis === "manual_patch"
              ? "现场完成了临时人工转接，配电柜仍留着等待正式制度化的白条。"
              : "配电室保持原状继续并网运行，没有挂上本地隔离刀闸封条。";
    return (
      `<blockquote><strong>次日回访 · 配电室封条与刀闸</strong>` +
      `${sealText}<br>` +
      `接管依据：${basisLabel(m14.takeoverBasis)}<br>` +
      `停机条款：${protocolLabel(m14.protocol)}（接诊：${m14.receiver}）</blockquote>`
    );
  }
  return "";
}

export function renderDossierModal(c: City, currentArea: number): string {
  const r8 = getRosterEvidence(c);
  const m14 = getMeterEvidence(c);
  const f4 = getFerryEvidence(c);
  const vis = computeShutdownVisual(c, currentArea);

  const sec1 =
    !r8
      ? c.day <= 8
        ? `<p>第 8 天事件尚未发生，待「云端静默四十分钟」触发后可调阅值班表。</p>`
        : `<p>第 8 天值班表记录缺失（旧档或跳过），状态：<b>待核实</b>。</p>`
      : !r8.checked
        ? `<blockquote><strong>卷一 · 第 8 天夜诊与吊机值班表（待核实）</strong>` +
          `当日未调阅值班表。委托等级 L${r8.ai}，${r8.islandGrids > 0 ? `记录独立电网 ${r8.islandGrids} 座` : "未记录独立电网"}。` +
          `${f4 ? `<br>第 4 天渡轮：${f4.summary}` : "<br>第 4 天渡轮记录：<b>待核实</b>"}</blockquote>`
        : `<blockquote><strong>卷一 · 第 8 天夜诊与吊机值班表</strong>` +
          `委托等级 L${r8.ai} · 诊室恢复 <b>${r8.clinicMinutes} 分钟</b> · 吊机停顿 <b>${r8.craneMinutes} 分钟</b><br>` +
          `共用主线港区：${r8.sharedAreas.join("、") || "无（已隔离）"}<br>` +
          `${r8.blankReclose ? "值班表备注：<b>「复电时间」栏空白</b>。" : `值班表备注：已记录 ${r8.islandGrids} 座独立电网应急切换。`}<br>` +
          `${ferryLine(r8.ferryStatus)}</blockquote>`;

  const sec2 =
    !m14
      ? c.day <= 14
        ? `<p>第 14 天电表与备用站手册尚未触发，待「虚焊的刹车踏板」事件开放后核验。</p>`
        : `<p>第 14 天电表核验记录缺失（旧档或跳过），状态：<b>待核实</b>。</p>`
      : !m14.meterChecked
        ? `<blockquote><strong>卷二 · 第 14 天变电站电表与会签手册（待核实）</strong>` +
          `当日未比对调度日志与电表，降载延迟情况<b>待核实</b>。<br>` +
          `委托等级 L${m14.ai} · 当日决策：${["人工转接", "继续运行", "安全停机"][m14.choice] ?? "未记录"}<br>` +
          `备用站条款：${m14.keeperAsked ? protocolLabel(m14.protocol) : "未询问守站人（待核实）"}</blockquote>`
        : `<blockquote><strong>卷二 · 第 14 天变电站电表与会签手册</strong>` +
          `核验结论：<b>电表比暂停通知晚十一分钟才开始降载</b>（委托 L${m14.ai}${m14.forcedLoad ? " · 低委托下仍存并网/港口强制负载" : ""}）。<br>` +
          `接管依据：<b>${basisLabel(m14.takeoverBasis)}</b><br>` +
          `停机条款：${m14.keeperAsked ? protocolLabel(m14.protocol) : "未询问守站人（沿用旧规）"}<br>` +
          `误停接诊方：${m14.receiver}<br>赔付承担方：${m14.payer}</blockquote>`;

  const sec3 =
    `<blockquote><strong>卷三 · 当前配电室三维现场（${AREA_NAMES[currentArea]}）</strong>` +
    `现场状态：<b>${vis?.label ?? "未激活"}</b><br>` +
    `本卷宗只作事实留痕与回放核验，不直接更改经济结算或六群体公投计票。</blockquote>` +
    `<button data-cmd="inspectGrid" class="primary">查看本区配电室三维现场</button>`;

  return (
    `<small>二十日标准局　/　调查卷宗</small><h2>谁能停机</h2>` +
    `<p>汇总第 4、8、14 天及次日回访的可查证材料。缺失或未核验的记录一律标为「待核实」，不作事后补造。</p>` +
    sec1 +
    sec2 +
    sec3
  );
}

export function computeShutdownVisual(
  c: City,
  _area: number,
): ShutdownVisualState | undefined {
  if (c.mode !== 0) return undefined;
  const d = getDossier(c);
  const f = analyzeFeeders(c);
  const r8 = getRosterEvidence(c);
  const m14 = getMeterEvidence(c);
  const hasAudit = c.laws[7];
  const hasDrill = c.tech.includes(11);
  const sealKind: ShutdownVisualState["sealKind"] =
    hasAudit && hasDrill
      ? "dual"
      : hasAudit
        ? "audit"
        : hasDrill
          ? "drill"
          : "none";

  // Day 14 active crisis state (before or during investigation)
  if (c.day === 14 && c.decisions[3] < 0) {
    return {
      stage: "desync_alert",
      sealKind,
      rosterPosted: !!(r8?.checked || d.day8RosterChecked),
      sharedWarning: f.islandGrids === 0,
      label: d.day14MeterChecked || c.investigated
        ? "电表比通知晚 11 分钟降载 · 待决定停机方式"
        : "暂停通知已发 · 电表仍在走字",
    };
  }

  // Post Day 14 settled state (or Day 14 after deciding)
  const effChoice = c.day === 14 ? c.decisions[3] : m14?.choice ?? -1;
  if (effChoice === 2 && (c.day > 14 || f.islandGrids > 0)) {
    const effSeal: ShutdownVisualState["sealKind"] = m14
      ? m14.takeoverBasis === "dual"
        ? "dual"
        : m14.takeoverBasis === "audit_only"
          ? "audit"
          : m14.takeoverBasis === "drill_only"
            ? "drill"
            : sealKind
      : sealKind;
    return {
      stage: "isolated_safe",
      sealKind: effSeal,
      rosterPosted: !!(r8?.checked || d.day8RosterChecked),
      sharedWarning: false,
      label:
        effSeal === "dual"
          ? "本地刀闸已隔离 · 审计封条与演练扳手双轨在位"
          : effSeal === "audit"
            ? "本地刀闸已隔离 · 独立审计封条在位"
            : "本地刀闸已隔离 · 人工演练扳手在位",
    };
  }
  if (effChoice === 0 && c.day >= 14) {
    return {
      stage: "patched",
      sealKind,
      rosterPosted: !!(r8?.checked || d.day8RosterChecked),
      sharedWarning: f.islandGrids === 0,
      label: "已完成临时人工转接",
    };
  }
  if (effChoice === 1 && c.day >= 14) {
    return {
      stage: "continued",
      sealKind,
      rosterPosted: !!(r8?.checked || d.day8RosterChecked),
      sharedWarning: f.islandGrids === 0,
      label: "维持并网继续运行",
    };
  }

  // Day 8–13 roster stage
  if (c.day >= 8 && (r8?.checked || d.day8RosterChecked)) {
    const blank = r8 ? r8.blankReclose : f.islandGrids === 0;
    return {
      stage: blank ? "blank_roster" : "local_roster",
      sealKind,
      rosterPosted: true,
      sharedWarning: blank,
      label: blank
        ? "配电柜已张贴值班表（「复电时间」空白）"
        : "配电柜已张贴值班表（含独立电网窗口）",
    };
  }

  return {
    stage: "idle",
    sealKind,
    rosterPosted: false,
    sharedWarning: false,
    label: "配电室常规值守",
  };
}
