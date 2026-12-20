import type { City } from "./society.ts";
import { renderVoiceButton } from "./voices.ts";

export type ShutdownProtocol = "default" | "cosign" | "override";
export type ElevatorPolicy = "default" | "recheck_window" | "platform_auto";
export type TrainingPolicy = "default" | "stagger_subsidy" | "keep_overlap";

export type ShutdownDossier = {
  day8RosterChecked: boolean;
  day9Visited: boolean;
  day11OpinionsChecked?: boolean;
  day11ElevatorChecked?: boolean;
  elevatorPolicy?: ElevatorPolicy;
  day14MeterChecked: boolean;
  day14KeeperAsked: boolean;
  day15Visited: boolean;
  day17TrainingChecked?: boolean;
  trainingPolicy?: TrainingPolicy;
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

export type OpinionsEvidence = {
  kind: "opinions";
  opinionsChecked: boolean;
  elevatorChecked: boolean;
  elevatorPolicy: ElevatorPolicy;
  ai: number;
  choice: number;
  batchRoomCount: number;
  voiceProxyElderCount: number;
  unverifiedWithdrawalCount: number;
  verifiablePct: number;
  voiceAgentPreserved: boolean;
  jiaStreetMeterKwh: number;
  yiStreetMeterKwh: number;
};

export type GenerationEvidence = {
  kind: "generation";
  trainingChecked: boolean;
  trainingPolicy: TrainingPolicy;
  ai: number;
  choice: number;
  coursePassPct: number;
  manualResetPassPct: number;
  rewardOverlap: boolean;
  canSoloShift: boolean;
};

export type DayEvidence =
  | FerryEvidence
  | RosterEvidence
  | OpinionsEvidence
  | MeterEvidence
  | GenerationEvidence;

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
    day11OpinionsChecked: false,
    day11ElevatorChecked: false,
    elevatorPolicy: "default",
    day14MeterChecked: false,
    day14KeeperAsked: false,
    day15Visited: false,
    day17TrainingChecked: false,
    trainingPolicy: "default",
    protocol: "default",
  };
}

function getDossier(c: City): Required<ShutdownDossier> {
  return { ...defaultDossier(), ...(c.dossier ?? {}) } as Required<ShutdownDossier>;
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

function getOpinionsEvidence(c: City): OpinionsEvidence | undefined {
  const e = c.log.find((row) => row.day === 11)?.evidence;
  return e && e.kind === "opinions" ? e : undefined;
}

function getGenerationEvidence(c: City): GenerationEvidence | undefined {
  const e = c.log.find((row) => row.day === 17)?.evidence;
  return e && e.kind === "generation" ? e : undefined;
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

export function inspectDay11Opinions(c: City): OpinionsEvidence {
  const d = getDossier(c);
  const choice = c.decisions[2];
  const hasAudit = c.laws[7];
  const hasData = c.laws[6];
  const batchRoomCount = 68400 + c.ai * 3200;
  const voiceProxyElderCount = 19200 + (c.laws[2] ? 2400 : 0);
  const unverifiedWithdrawalCount =
    choice === 1 ? 14800 : hasAudit ? 1200 : 6400;
  const verifiablePct =
    choice === 1
      ? 34
      : hasAudit && hasData
        ? 94
        : hasAudit
          ? 88
          : 81;
  return {
    kind: "opinions",
    opinionsChecked: d.day11OpinionsChecked,
    elevatorChecked: d.day11ElevatorChecked,
    elevatorPolicy: d.elevatorPolicy,
    ai: c.ai,
    choice,
    batchRoomCount,
    voiceProxyElderCount,
    unverifiedWithdrawalCount,
    verifiablePct,
    voiceAgentPreserved: choice !== 1,
    jiaStreetMeterKwh: 18.4,
    yiStreetMeterKwh: 0.2,
  };
}

export function inspectDay17Generation(c: City): GenerationEvidence {
  const d = getDossier(c);
  const choice = c.decisions[4];
  const artsActive = c.levels[5] >= 4 || c.ai >= 4;
  const coursePassPct = 86 + (c.tech.includes(4) ? 6 : 0);
  const rewardOverlap = c.contracts[2] > 0 || artsActive;
  const rawManual =
    24 +
    (c.tech.includes(11) ? 26 : 0) +
    (c.laws[9] ? 20 : 0) +
    (choice === 2 ? 24 : choice === 0 ? 18 : 0) -
    (rewardOverlap && d.trainingPolicy !== "stagger_subsidy" ? 22 : 0);
  const manualResetPassPct = Math.min(96, Math.max(14, rawManual));
  const canSoloShift =
    (choice === 0 || choice === 2 || c.laws[9] || c.tech.includes(11)) &&
    (!rewardOverlap || d.trainingPolicy === "stagger_subsidy" || c.tech.includes(11));
  return {
    kind: "generation",
    trainingChecked: d.day17TrainingChecked,
    trainingPolicy: d.trainingPolicy,
    ai: c.ai,
    choice,
    coursePassPct,
    manualResetPassPct,
    rewardOverlap,
    canSoloShift,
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
  if (c.day === 11) return inspectDay11Opinions(c);
  if (c.day === 14) return inspectDay14Meter(c);
  if (c.day === 17) return inspectDay17Generation(c);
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

const elevatorPolicyLabel = (p: ElevatorPolicy) =>
  p === "recheck_window"
    ? "要求本人复核并排人工窗口"
    : p === "platform_auto"
      ? "沿用平台自动归档"
      : "未修订（沿用平台默认撤单）";

const trainingPolicyLabel = (p: TrainingPolicy) =>
  p === "stagger_subsidy"
    ? "已错开补贴时段排晚间实操班"
    : p === "keep_overlap"
      ? "维持原观影奖励排期"
      : "未调整（沿用默认课程时段）";

export function renderDay8IssuePanel(c: City, activeVoiceId = -1): string {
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
    ? "林岚在值班表末尾圈出：<b>「复电时间」栏仍是空白</b>——没有独立电网时，本地无法单独合闸。"
    : `已建 ${r.islandGrids} 座独立电网，本地值班表已填明应急切换窗口。`;
  return (
    `<blockquote><strong>值班表 · 云端静默夜诊与吊机记录</strong>` +
    `委托等级 L${r.ai} · 诊室预计恢复 <b>${r.clinicMinutes} 分钟</b> · 吊机停顿 <b>${r.craneMinutes} 分钟</b><br>` +
    `${sharedText}<br>` +
    `${ferryLine(r.ferryStatus)}<br>` +
    `${blankText}</blockquote>` +
    renderVoiceButton(0, activeVoiceId)
  );
}

export function renderDay11IssuePanel(c: City, activeVoiceId = -1): string {
  const d = getDossier(c);
  const o = inspectDay11Opinions(c);
  let html = "";

  if (!d.day11OpinionsChecked) {
    html += `<button data-cmd="opinions" class="dark">抽检机房代理、本人授权与撤回记录</button>`;
  } else {
    html +=
      `<blockquote><strong>抽检记录 · 代理提交与语音授权</strong>` +
      `同一机房批量提交 <b>${o.batchRoomCount.toLocaleString()}</b> 份 · 依赖语音代理表达的长者授权 <b>${o.voiceProxyElderCount.toLocaleString()}</b> 份 · 未经本人确认撤回 <b>${o.unverifiedWithdrawalCount.toLocaleString()}</b> 份<br>` +
      `当前方案预计可复核比例 <b>${o.verifiablePct}%</b>；${o.voiceAgentPreserved ? "保留依靠语音代理表达的市民通道。" : "按机房合并可能误删真实长者意见。"}</blockquote>` +
      renderVoiceButton(1, activeVoiceId);
  }

  if (!d.day11ElevatorChecked) {
    html += `<button data-cmd="elevator" class="dark">核查甲乙街老旧电梯工单与电表（代办反例）</button>`;
  } else {
    html +=
      `<blockquote><strong>代办维修反例 · 甲乙街两栋楼投诉同样归零</strong>` +
      `<b>甲街三号楼</b>（投诉 3→0）：林伯授权语音助手预约，维修员已签收、住户验收结案；曳引电表 <b>${o.jiaStreetMeterKwh.toFixed(1)} kWh/日</b>（正常运行）。<br>` +
      `<b>乙街七号楼</b>（投诉 4→0）：机房坐席 #0419 批量撤单无本人签收；电表连续 72 小时 <b>${o.yiStreetMeterKwh.toFixed(1)} kWh/日</b> 待机，<b>电梯仍停在一楼</b>。<br>` +
      `当前规程：<b>${elevatorPolicyLabel(d.elevatorPolicy)}</b></blockquote>` +
      renderVoiceButton(2, activeVoiceId) +
      `<div class="wards">` +
      `<button data-cmd="elevPolicy1" class="${d.elevatorPolicy === "recheck_window" ? "dark" : ""}">要求本人复核并排人工窗口<small>保留语音代报修，撤单须本人确认</small></button>` +
      `<button data-cmd="elevPolicy2" class="${d.elevatorPolicy === "platform_auto" ? "dark" : ""}">沿用平台自动归档<small>清零更快，无审计难拦静默撤单</small></button>` +
      `</div>`;
  }
  return html;
}

export function renderDay14IssuePanel(c: City, activeVoiceId = -1): string {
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
  if (m.meterChecked || d.day14KeeperAsked) {
    html += renderVoiceButton(3, activeVoiceId);
  }
  return html;
}

export function renderDay17IssuePanel(c: City, activeVoiceId = -1): string {
  const d = getDossier(c);
  const g = inspectDay17Generation(c);
  if (!d.day17TrainingChecked) {
    return (
      `<p>可先核查实训班课程通过率与晚间观影奖励时段是否撞期。</p>` +
      `<button data-cmd="training" class="dark">比对培训通过率、观影奖励时段与现场复位</button>`
    );
  }
  const clashText = g.rewardOverlap
    ? "<b>撞期提醒：</b><b>19:30–21:00 观影双倍奖励时段</b>恰好撞上晚间手动复位课，教室空了半间。"
    : "当前晚间未开启高强度观影双倍奖励，实操课出勤基本稳定。";
  return (
    `<blockquote><strong>实训台账 · 线上通过率与现场手动复位</strong>` +
    `线上/模拟课程通过率 <b>${g.coursePassPct}%</b> · 陌生故障现场手动复位通过率 <b>${g.manualResetPassPct}%</b><br>` +
    `${clashText}<br>` +
    `当前排期：<b>${trainingPolicyLabel(d.trainingPolicy)}</b></blockquote>` +
    renderVoiceButton(4, activeVoiceId) +
    `<div class="wards">` +
    `<button data-cmd="trainPolicy1" class="${d.trainingPolicy === "stagger_subsidy" ? "dark" : ""}">错开补贴时段排实操班<small>优先保障晚间手动复位出勤</small></button>` +
    `<button data-cmd="trainPolicy2" class="${d.trainingPolicy === "keep_overlap" ? "dark" : ""}">维持原观影奖励排期<small>保留晚间双倍积分时段</small></button>` +
    `</div>`
  );
}

export function renderFollowupCard(c: City, activeVoiceId = -1): string {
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
  if (c.day === 12) {
    const o11 = getOpinionsEvidence(c);
    if (!o11) return "";
    if (!o11.opinionsChecked && !o11.elevatorChecked) {
      return (
        `<blockquote><strong>次日回访 · 请愿与维修窗口</strong>` +
        `昨日未抽检机房代理与甲乙街电梯工单，真实授权率与电梯运行状态<b>待核实</b>。</blockquote>`
      );
    }
    const parts: string[] = [];
    if (o11.opinionsChecked) {
      parts.push(
        `代理抽检：预计可复核 <b>${o11.verifiablePct}%</b>（${o11.voiceAgentPreserved ? "保留语音代理长者通道" : "合并机房可能淹没真实意见"}）。`,
      );
    }
    if (o11.elevatorChecked) {
      parts.push(
        `甲乙街电梯回访：甲街正常运行，乙街已按「${elevatorPolicyLabel(o11.elevatorPolicy)}」处置。`,
      );
    }
    return `<blockquote><strong>次日回访 · 意见复核与电梯窗口</strong>${parts.join("<br>")}</blockquote>`;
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
  if (c.day === 18) {
    const g17 = getGenerationEvidence(c);
    if (!g17) return "";
    if (!g17.trainingChecked) {
      return (
        `<blockquote><strong>次日回访 · 维修栈桥</strong>` +
        `昨日未核查实训通过率与观影奖励撞期情况，年轻学徒能否独立复位<b>待核实</b>。</blockquote>`
      );
    }
    const readyText = g17.canSoloShift
      ? `实操摸底通过率 <b>${g17.manualResetPassPct}%</b>，学徒已能在老周旁独立完成陌生故障手动复位。`
      : `实操摸底通过率仅 <b>${g17.manualResetPassPct}%</b>，${g17.rewardOverlap ? "晚间观影奖励仍分流了练习时间，" : ""}老周暂时不敢把独班钥匙交出去。`;
    return (
      `<blockquote><strong>次日回访 · 维修栈桥实操</strong>${readyText}</blockquote>` +
      renderVoiceButton(5, activeVoiceId)
    );
  }
  return "";
}

export function renderPreVoteOpinionsDisclosure(c: City): string {
  if (c.mode !== 0) return "";
  const o11 = getOpinionsEvidence(c);
  if (!o11 || (!o11.opinionsChecked && !o11.elevatorChecked)) {
    return `<blockquote><strong>公投前核验披露 · 十万份意见</strong>第 11 天未抽检机房代理与本人授权记录，可复核意见占比<b>待核实</b>。</blockquote>`;
  }
  return (
    `<blockquote><strong>公投前核验披露 · 十万份意见</strong>` +
    (o11.opinionsChecked
      ? `抽检估算 <b>${o11.verifiablePct}%</b> 意见可追溯复核（${o11.voiceAgentPreserved ? "已保留依靠语音代理表达的长者意见" : "机房合并曾压低部分代理发言权"}）。`
      : "代理抽检记录：<b>待核实</b>。") +
    (o11.elevatorChecked
      ? `<br>甲乙街代办规程：<b>${elevatorPolicyLabel(o11.elevatorPolicy)}</b>。`
      : "") +
    `</blockquote>`
  );
}

export function renderPostVoteTrestleNote(c: City, activeVoiceId = -1): string {
  if (c.mode !== 0 || c.final < 0) return "";
  const g17 = getGenerationEvidence(c);
  if (!g17 || !g17.trainingChecked) {
    return `<blockquote><strong>公投次日回访 · 维修栈桥值班</strong>第 17 天未核查培训与奖励撞期，年轻技工能否独立值班<b>待核实</b>。</blockquote>`;
  }
  const msg = g17.canSoloShift
    ? `实训班陌生故障手动复位通过率 <b>${g17.manualResetPassPct}%</b>，公投次日两名年轻技工在老周交接后独立站上了维修栈桥早班。`
    : `实训班陌生故障手动复位通过率 <b>${g17.manualResetPassPct}%</b>，公投次日维修栈桥仍需退休师傅返岗压阵（排期：${trainingPolicyLabel(g17.trainingPolicy)}）。`;
  return (
    `<blockquote><strong>公投次日回访 · 维修栈桥值班</strong>${msg}</blockquote>` +
    renderVoiceButton(5, activeVoiceId)
  );
}

export function renderDossierModal(
  c: City,
  currentArea: number,
  activeVoiceId = -1,
): string {
  const r8 = getRosterEvidence(c);
  const o11 = getOpinionsEvidence(c);
  const m14 = getMeterEvidence(c);
  const g17 = getGenerationEvidence(c);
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
          `${ferryLine(r8.ferryStatus)}</blockquote>` +
          renderVoiceButton(0, activeVoiceId);

  const sec11 =
    !o11
      ? c.day <= 11
        ? `<p>第 11 天「十万份意见」尚未发生，待事件触发后可抽检代理与电梯工单。</p>`
        : `<p>第 11 天代理与电梯核查记录缺失（旧档或跳过），状态：<b>待核实</b>。</p>`
      : !o11.opinionsChecked && !o11.elevatorChecked
        ? `<blockquote><strong>卷二 · 第 11 天代理意见与甲乙街电梯（待核实）</strong>` +
          `当日未抽检机房代理授权与电梯工单电表，真实可复核比例与撤单情况<b>待核实</b>。</blockquote>`
        : `<blockquote><strong>卷二 · 第 11 天代理意见与甲乙街电梯</strong>` +
          (o11.opinionsChecked
            ? `机房批量提交 ${o11.batchRoomCount.toLocaleString()} · 语音代理长者 ${o11.voiceProxyElderCount.toLocaleString()} · 未确认撤回 ${o11.unverifiedWithdrawalCount.toLocaleString()}（可复核 <b>${o11.verifiablePct}%</b>）。<br>`
            : `代理意见抽检：<b>待核实</b>。<br>`) +
          (o11.elevatorChecked
            ? `甲街电表 <b>${o11.jiaStreetMeterKwh.toFixed(1)} kWh/日</b>（本人验收结案） vs 乙街 <b>${o11.yiStreetMeterKwh.toFixed(1)} kWh/日</b>（平台批量撤单、<b>电梯仍停在一楼</b>）；规程：${elevatorPolicyLabel(o11.elevatorPolicy)}。`
            : `甲乙街电梯电表对照：<b>待核实</b>。`) +
          `</blockquote>` +
          (o11.opinionsChecked ? renderVoiceButton(1, activeVoiceId) : "") +
          (o11.elevatorChecked ? renderVoiceButton(2, activeVoiceId) : "");

  const sec2 =
    !m14
      ? c.day <= 14
        ? `<p>第 14 天电表与备用站手册尚未触发，待「虚焊的刹车踏板」事件开放后核验。</p>`
        : `<p>第 14 天电表核验记录缺失（旧档或跳过），状态：<b>待核实</b>。</p>`
      : !m14.meterChecked
        ? `<blockquote><strong>卷三 · 第 14 天变电站电表与会签手册（待核实）</strong>` +
          `当日未比对调度日志与电表，降载延迟情况<b>待核实</b>。<br>` +
          `委托等级 L${m14.ai} · 当日决策：${["人工转接", "继续运行", "安全停机"][m14.choice] ?? "未记录"}<br>` +
          `备用站条款：${m14.keeperAsked ? protocolLabel(m14.protocol) : "未询问守站人（待核实）"}</blockquote>`
        : `<blockquote><strong>卷三 · 第 14 天变电站电表与会签手册</strong>` +
          `核验结论：<b>电表比暂停通知晚十一分钟才开始降载</b>（委托 L${m14.ai}${m14.forcedLoad ? " · 低委托下仍存并网/港口强制负载" : ""}）。<br>` +
          `接管依据：<b>${basisLabel(m14.takeoverBasis)}</b><br>` +
          `停机条款：${m14.keeperAsked ? protocolLabel(m14.protocol) : "未询问守站人（沿用旧规）"}<br>` +
          `误停接诊方：${m14.receiver}<br>赔付承担方：${m14.payer}</blockquote>` +
          renderVoiceButton(3, activeVoiceId);

  const sec17 =
    !g17
      ? c.day <= 17
        ? `<p>第 17 天「不必上班的一代」尚未触发，待事件开放后核查实训与观影奖励撞期。</p>`
        : `<p>第 17 天实训与现场复位记录缺失（旧档或跳过），状态：<b>待核实</b>。</p>`
      : !g17.trainingChecked
        ? `<blockquote><strong>卷四 · 第 17 天培训复位与维修栈桥（待核实）</strong>` +
          `当日未比对课程通过率与观影奖励撞期，现场独立复位能力<b>待核实</b>。</blockquote>`
        : `<blockquote><strong>卷四 · 第 17 天培训复位与维修栈桥</strong>` +
          `线上通过率 <b>${g17.coursePassPct}%</b> · 陌生故障手动复位 <b>${g17.manualResetPassPct}%</b> · ${g17.rewardOverlap ? "晚间观影奖励与复位课撞期" : "未发生时段撞期"}<br>` +
          `排期调整：${trainingPolicyLabel(g17.trainingPolicy)} · 结论：${g17.canSoloShift ? "年轻技工可独立值班" : "仍需退休师傅压阵"}</blockquote>` +
          renderVoiceButton(4, activeVoiceId) +
          renderVoiceButton(5, activeVoiceId);

  const sec3 =
    `<blockquote><strong>卷五 · 当前配电室三维现场（${AREA_NAMES[currentArea]}）</strong>` +
    `现场状态：<b>${vis?.label ?? "未激活"}</b><br>` +
    `本卷宗只作事实留痕、原声核验与回放查证，不直接更改经济结算或六群体公投计票。</blockquote>` +
    `<button data-cmd="inspectGrid" class="primary">查看本区配电室三维现场</button>`;

  return (
    `<small>二十日标准局　/　调查卷宗</small><h2>谁能停机</h2>` +
    `<p>汇总第 4、8、11、14、17 天及次日回访的可查证材料与离线原声证词。缺失或未核验的记录一律标为「待核实」，不作事后补造。</p>` +
    sec1 +
    sec11 +
    sec2 +
    sec17 +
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
