import { advance, parallel, read, success, type State } from "./game.ts";
import {
  acts,
  duration,
  economy,
  events,
  factions,
  finalOptions,
  incident,
  issue,
  morning,
  paths,
  schedule,
  tally,
  type City,
} from "./society.ts";

export interface SocialModelMeta {
  index: number;
  name: string;
  tag: string;
  desc: string;
}

export const SOCIAL_MODELS: readonly SocialModelMeta[] = [
  {
    index: 0,
    name: "超级企业",
    tag: "效率寡头型",
    desc: "无人港与自动工厂推高产值与企业利润；若缺分红或转岗，失业工人与小商户易倒向永久托管。",
  },
  {
    index: 1,
    name: "共享繁荣",
    tag: "红利普惠型",
    desc: "通过分红、持股与公共服务把机器红利分给街坊；需留意财政平衡，避免养出脱离实操的补贴依赖。",
  },
  {
    index: 2,
    name: "超级个体",
    tag: "开源创客型",
    desc: "大学创企与社区算力让普通人借 AI 接单立业；需防外城平台普通合约锁死客户关系。",
  },
  {
    index: 3,
    name: "自主共同体",
    tag: "独立主权型",
    desc: "本地医疗算力、独立电网与退出法典筑起物理刹车；虽承担维护成本，却握紧人类去留底牌。",
  },
  {
    index: 4,
    name: "科研加速",
    tag: "技术突破型",
    desc: "提高科研产出可增加财政收入、降低技术人员托管意愿，需兼顾电网余量与街头生计。",
  },
  {
    index: 5,
    name: "智能托管",
    tag: "算法代管型",
    desc: "高阶 AI 委托省心高效，但市民自主意愿持续流失，正滑向《摇篮协议》全面移交。",
  },
];

export const FACTION_VOTE_DRIVERS = [
  "看在岗与收入",
  "看老街店数",
  "看科研活力",
  "看大学与创企",
  "看公共医疗",
  "看企业利润",
] as const;

export interface LawSchool {
  icon: string;
  title: string;
  subtitle: string;
  lawIds: readonly number[];
}

export const LAW_SCHOOLS: readonly LawSchool[] = [
  {
    icon: "💰",
    title: "机器红利再分配",
    subtitle:
      "不阻挡机器替人干苦活，用税收与分红保住街坊收入；代价是财政支出或放缓再投资。",
    lawIds: [0, 1, 3, 2],
  },
  {
    icon: "🛠",
    title: "岗位护航与技能转型",
    subtitle:
      "为劳动者匀出工时并打通维修/科研转岗阶梯；代价是牺牲部分吞吐或长期培训投入。",
    lawIds: [4, 9],
  },
  {
    icon: "🔍",
    title: "算法透明与个体赋能",
    subtitle:
      "保障社区公共算力、锁住数据隐私并审计机房代理；代价是减少外包算力与行政核验费。",
    lawIds: [5, 6, 7],
  },
  {
    icon: "🔌",
    title: "物理兜底与退出主权",
    subtitle:
      "豁免跨城退约惩罚，配合 2 座在运独立电网解锁终局「双电网 · 分区共存」。",
    lawIds: [8],
  },
];

export interface SocialCompassBar {
  index: number;
  name: string;
  score: number;
  pct: number;
  active: boolean;
}

export interface SocialCompass {
  scores: number[];
  liveScores: number[];
  primaryIdx: number;
  primaryName: string;
  primaryTag: string;
  primaryDesc: string;
  runnerUpIdx: number;
  runnerUpName: string;
  liveLeaderIdx: number;
  liveLeaderName: string;
  shiftingThisWeek: boolean;
  bars: SocialCompassBar[];
}

function argmax(arr: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > arr[best]) best = i;
  }
  return best;
}

export function evaluateSocialCompass(c: City): SocialCompass {
  const r = economy(c);
  const liveScores = r.route.slice();
  const n = c.log.length;
  let scores: number[];
  if (c.day > duration(c) && n > 0) {
    scores = paths.map(
      (_, i) => c.log.reduce((acc, row) => acc + (row.route[i] ?? 0), 0) / n,
    );
  } else if (n > 0) {
    scores = paths.map(
      (_, i) =>
        (c.log.reduce((acc, row) => acc + (row.route[i] ?? 0), 0) +
          (liveScores[i] ?? 0)) /
        (n + 1),
    );
  } else {
    scores = liveScores.slice();
  }

  const primaryIdx = argmax(scores);
  const liveLeaderIdx = argmax(liveScores);
  let runnerUpIdx = -1;
  let runnerUpScore = -Infinity;
  for (let i = 0; i < scores.length; i++) {
    if (i === primaryIdx) continue;
    if (scores[i] >= 3 && scores[i] > runnerUpScore) {
      runnerUpScore = scores[i];
      runnerUpIdx = i;
    }
  }

  const maxScore = Math.max(1, ...scores);
  const meta = SOCIAL_MODELS[primaryIdx] ?? SOCIAL_MODELS[0];
  const shiftingThisWeek =
    n > 0 &&
    c.day <= duration(c) &&
    liveLeaderIdx !== primaryIdx &&
    liveScores[liveLeaderIdx] > liveScores[primaryIdx] + 1;

  return {
    scores,
    liveScores,
    primaryIdx,
    primaryName: paths[primaryIdx] ?? meta.name,
    primaryTag: meta.tag,
    primaryDesc: meta.desc,
    runnerUpIdx,
    runnerUpName: runnerUpIdx >= 0 ? (paths[runnerUpIdx] ?? "") : "",
    liveLeaderIdx,
    liveLeaderName: paths[liveLeaderIdx] ?? meta.name,
    shiftingThisWeek,
    bars: paths.map((name, i) => ({
      index: i,
      name,
      score: Number(scores[i].toFixed(1)),
      pct: Math.max(6, Math.round((scores[i] / maxScore) * 100)),
      active: i === primaryIdx,
    })),
  };
}

export function renderSocialCompassCard(c: City, compact = false): string {
  const comp = evaluateSocialCompass(c);
  const shiftBadge = comp.shiftingThisWeek
    ? `<em class="sc-shift">本周转向 → ${comp.liveLeaderName}</em>`
    : "";
  const gridHtml = comp.bars
    .map(
      (b) =>
        `<div class="sc-item${b.active ? " active" : ""}">` +
        `<div class="sc-item-top"><span>${b.name}</span><b>${b.score.toFixed(1)}</b></div>` +
        `<div class="sc-track"><i style="width:${b.pct}%"></i></div>` +
        `</div>`,
    )
    .join("");
  return (
    `<section class="social-compass${compact ? " compact" : ""}" role="region" aria-label="城市社会形态罗盘">` +
    `<div class="sc-top">` +
    `<b>🧭 城市社会形态罗盘</b>` +
    `<span class="sc-leader">当前走向：${comp.primaryName}（${comp.primaryTag}）</span>` +
    shiftBadge +
    `</div>` +
    (compact ? "" : `<p class="sc-desc">${comp.primaryDesc}</p>`) +
    `<div class="sc-grid">${gridHtml}</div>` +
    `</section>`
  );
}

export function renderSocialCompassInline(c: City): string {
  const comp = evaluateSocialCompass(c);
  const tail = comp.shiftingThisWeek
    ? ` · <em>本周转向 → ${comp.liveLeaderName}</em>`
    : comp.runnerUpName
      ? ` · 次选 ${comp.runnerUpName}`
      : "";
  return `<div class="sc-inline">🧭 社会演化走向：<b>${comp.primaryName}</b>（${comp.primaryTag}）${tail}</div>`;
}

export interface PrescriptionAction {
  cmd: string;
  label: string;
  tradeoff: string;
}

export interface AutomationSyndrome {
  id: string;
  severity: "warn" | "alert";
  title: string;
  detail: string;
  prescriptions: PrescriptionAction[];
}

export function diagnoseAutomationSyndromes(c: City): AutomationSyndrome[] {
  const r = economy(c);
  const liveGrids = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
  const factories = c.grid.filter((k, i) => k === 11 && !c.off[i]).length;
  const all: AutomationSyndrome[] = [];

  if (
    (r.absent.some(Boolean) || factories > 0) &&
    (r.jobs < 78 || !c.laws[9]) &&
    !(c.laws[9] && c.laws[4])
  ) {
    const prescriptions: PrescriptionAction[] = [];
    if (!c.laws[9]) {
      prescriptions.push({
        cmd: "prescribe9",
        label: "🛠 颁布《职业培训》",
        tradeoff: "失业者转岗维修科研 · 周支 8",
      });
    }
    if (!c.laws[1]) {
      prescriptions.push({
        cmd: "prescribe1",
        label: "💰 颁布《全民分红》",
        tradeoff: "居民收入 +18 · 周支 18",
      });
    }
    if (!c.laws[4]) {
      prescriptions.push({
        cmd: "prescribe4",
        label: "⏱ 颁布《四天工作制》",
        tradeoff: "匀出岗位 · 每港 −1 箱",
      });
    }
    all.push({
      id: "job_displacement",
      severity: r.jobs < 70 ? "alert" : "warn",
      title: `机器替代与夜班撤岗（在岗 ${r.jobs} / 80 人）`,
      detail:
        "自动化挤占人工岗位；若不打通转岗阶梯或现金兜底，失业家庭将耗尽储蓄并投票支持 AI 永久托管。",
      prescriptions,
    });
  }

  if (r.stores < 4 || (r.profit >= 50 && r.shared < 8 && !c.laws[1])) {
    const prescriptions: PrescriptionAction[] = [];
    if (!c.laws[3]) {
      prescriptions.push({
        cmd: "prescribe3",
        label: "🤝 颁布《居民持股》",
        tradeoff: "分 25% 利润 · 0 财政支出，减再投资",
      });
    }
    if (!c.laws[1]) {
      prescriptions.push({
        cmd: "prescribe1",
        label: "💰 颁布《全民分红》",
        tradeoff: "直接补购买力 · 周支 18",
      });
    }
    if (!c.laws[0]) {
      prescriptions.push({
        cmd: "prescribe0",
        label: "🏛 颁布《自动化税》",
        tradeoff: "征 20% 机器利润补市库",
      });
    }
    all.push({
      id: "profit_decoupling",
      severity: r.stores < 3 ? "alert" : "warn",
      title: `产值与民生脱节（产值 ${r.output} / 利润 ${r.profit} vs 老店 ${r.stores} 家）`,
      detail:
        "港口产出流向企业利润，街坊消费不足以撑起老街灯火；需用再分配把机器红利转成居民购买力。",
      prescriptions,
    });
  }

  if ((c.ai >= 3 && !c.laws[7]) || r.rights < 58 || (c.tech.includes(10) && !c.laws[6])) {
    const prescriptions: PrescriptionAction[] = [];
    if (!c.laws[7]) {
      prescriptions.push({
        cmd: "prescribe7",
        label: "🔍 颁布《独立审计》",
        tradeoff: "核验真伪+支持接管 · 周支 6",
      });
    }
    if (!c.laws[6]) {
      prescriptions.push({
        cmd: "prescribe6",
        label: "🛡 颁布《数据授权》",
        tradeoff: "护隐私+12 自主权 · 外包云 −4 算",
      });
    }
    if (c.ai >= 3) {
      prescriptions.push({
        cmd: "dispatch",
        label: "⚙ 回调 AI 委托等级",
        tradeoff: "每降 1 级全城托管意愿 −5%",
      });
    }
    all.push({
      id: "algorithmic_blackbox",
      severity: r.rights < 48 || (c.ai >= 4 && !c.laws[7]) ? "alert" : "warn",
      title: `算法越权与黑箱隐患（AI 委托 L${c.ai} · 自主权 ${r.rights}）`,
      detail:
        "高阶委托与未受保护的数据会稀释市民自主权，且在第 11/14 周面临机房假民意与停机迟滞风险。",
      prescriptions,
    });
  }

  if (
    (c.day >= 5 || c.contracts.some((x) => x === 1)) &&
    (!c.laws[8] || liveGrids < 2)
  ) {
    const prescriptions: PrescriptionAction[] = [];
    if (!c.laws[8]) {
      prescriptions.push({
        cmd: "prescribe8",
        label: "🔌 颁布《迁移与退出》",
        tradeoff: "免 25 退约费+分区钥匙 · 周支 5",
      });
    }
    all.push({
      id: "exit_vulnerability",
      severity: c.day >= 12 ? "alert" : "warn",
      title: `云端依附与退出短板（独立电网 ${liveGrids}/2 · 退出权 ${c.laws[8] ? "✓" : "○"}）`,
      detail:
        "依赖外城普通合约在断云周将停摆；备齐《迁移与退出》与 2 座独立电网才能解锁终局「双电网 · 分区共存」。",
      prescriptions,
    });
  }

  const actionable = all.filter((s) => s.prescriptions.length > 0);
  return (actionable.length ? actionable : all).slice(0, 2);
}

export function renderSocialDiagnosisCard(
  c: City,
  context: "laws" | "people" | "council" = "laws",
): string {
  const list = diagnoseAutomationSyndromes(c);
  if (!list.length) {
    return (
      `<section class="social-diagnosis calm" role="region" aria-label="AI 社会症候诊断">` +
      `<div class="sd-head"><b>🌱 自动化前夜 · 四大治港工具箱</b><span>当前暂无失衡</span></div>` +
      `<p class="sd-calm-copy">无人港与自动工厂落地后将触发岗位与分配诊断；下方四大法典流派可随时开启或关闭。</p>` +
      `</section>`
    );
  }

  const hint =
    context === "people"
      ? "点击处方直达市政法典"
      : context === "council"
        ? "先对症施策再回听证"
        : "点击即颁布并弹利弊分析";

  const itemsHtml = list
    .map((s) => {
      const rxHtml = s.prescriptions.length
        ? `<div class="sd-rx-list">` +
          s.prescriptions
            .map(
              (rx) =>
                `<button type="button" class="sd-rx-btn" data-cmd="${rx.cmd}">` +
                `<b>${rx.label}</b><small>${rx.tradeoff}</small></button>`,
            )
            .join("") +
          `</div>`
        : `<p class="sd-done">✓ 已颁布对应法典，请在地图补齐独立电网或调整委托。</p>`;
      return (
        `<div class="sd-item sev-${s.severity}">` +
        `<div class="sd-title"><span>${s.severity === "alert" ? "🚨" : "⚠"}</span><strong>${s.title}</strong></div>` +
        `<p>${s.detail}</p>` +
        rxHtml +
        `</div>`
      );
    })
    .join("");

  return (
    `<section class="social-diagnosis" role="region" aria-label="AI 社会症候诊断">` +
    `<div class="sd-head"><b>🩺 AI 社会症候诊断与处方</b><span>${hint}</span></div>` +
    itemsHtml +
    `</section>`
  );
}

export function renderGroupedLaws(
  c: City,
  renderPolicyBtn: (k: number) => string,
): string {
  return LAW_SCHOOLS.map((school) => {
    const activeCount = school.lawIds.filter((id) => !!c.laws[id]).length;
    return (
      `<section class="law-school" aria-label="${school.title}">` +
      `<div class="law-school-head">` +
      `<b>${school.icon} ${school.title}</b>` +
      `<span class="law-school-count">已施政 ${activeCount}/${school.lawIds.length}</span>` +
      `</div>` +
      `<p class="law-school-sub">${school.subtitle}</p>` +
      `<div class="law-school-list">${school.lawIds.map((id) => renderPolicyBtn(id)).join("")}</div>` +
      `</section>`
    );
  }).join("");
}

/* ---------- 1.8.0-x1.37: Crisis Dilemma & 6-Class Impact Preview ---------- */

interface CrisisDilemmaMeta {
  themeTag: string;
  dilemma: string;
  unlockHint: string;
  options: readonly [
    { label: string; beneficiaries: string; bearers: string },
    { label: string; beneficiaries: string; bearers: string },
    { label: string; beneficiaries: string; bearers: string },
  ];
}

const CRISIS_DILEMMA_META: readonly CrisisDilemmaMeta[] = [
  {
    themeTag: "算法效率 vs 公共出行兜底",
    dilemma:
      "算法按客流盈亏建议砍掉只剩七名常客的早班渡船——公共交通该向效率低头，还是用财政或算力为少数就医长者留住航线？",
    unlockHint: "在「调度」将交通算力调至 ≥4（且电算平衡）即可解锁",
    options: [
      {
        label: "财政补贴早班",
        beneficiaries: "老年居民 · 就医街坊",
        bearers: "市政财政（周支 4）",
      },
      {
        label: "按盈亏砍航线",
        beneficiaries: "市政预算（省周支 4）",
        bearers: "老年居民 · 东堤病患",
      },
      {
        label: "公共算力接驳",
        beneficiaries: "老年居民 · 市政预算",
        bearers: "占用 4 点交通算力",
      },
    ],
  },
  {
    themeTag: "跨城断云 vs 本地医疗主权",
    dilemma:
      "外城云服务骤然中断，医院诊断与码头装卸争抢残存算力——缺乏本地离线节点时，先保急诊生命线还是先保港口订单？",
    unlockHint: "在医院相邻地块建算力站（或持有《离线模型》科技）即可解锁",
    options: [
      {
        label: "急诊优先征用",
        beneficiaries: "老年居民 · 急诊病患",
        bearers: "企业经营者（少运 3 箱）",
      },
      {
        label: "港口订单优先",
        beneficiaries: "企业经营者（保吞吐）",
        bearers: "老年居民 · 急诊家庭",
      },
      {
        label: "本地边缘脱云",
        beneficiaries: "急诊病患 · 港航企业",
        bearers: "医院邻站或离线研发投入",
      },
    ],
  },
  {
    themeTag: "机房伪造民意 vs 弱势语音代理",
    dilemma:
      "同一间机房批量刷出海量请愿与撤单，但独居长者也靠合法语音助手发声——一刀切合并会静音弱势群体，放任黑箱则淹没真人诉求。",
    unlockHint: "在「法典」颁布《独立审计》（周支 6，电算平衡）即可解锁",
    options: [
      {
        label: "人工逐户复核",
        beneficiaries: "老年居民 · 市民发言权",
        bearers: "市政金库（付 25）",
      },
      {
        label: "按机房合并",
        beneficiaries: "市政金库（省 25）",
        bearers: "六大阶层自主权",
      },
      {
        label: "制度独立核验",
        beneficiaries: "全体市民 · 免临时费",
        bearers: "《独立审计》周支 6",
      },
    ],
  },
  {
    themeTag: "共线负载绑架 vs 物理停机主权",
    dilemma:
      "暂停通知发出后负载仍未断开，医院与港口共线绑架了拉闸权——若无独立电网与免责规程，纸面上的否决键只是虚焊踏板。",
    unlockHint: "需在运独立电网 +《独立审计》或《人工演练》，并先比对调度日志与电表",
    options: [
      {
        label: "临时人工转接",
        beneficiaries: "技术人员 · 自主底线",
        bearers: "市库付 30 · 少运 2 箱",
      },
      {
        label: "默认并网续跑",
        beneficiaries: "当周吞吐与市库",
        bearers: "技术人员 · 全城自主权",
      },
      {
        label: "物理安全停机",
        beneficiaries: "技术人员 · 自主共同体",
        bearers: "独立电网与审计/演练成本",
      },
    ],
  },
  {
    themeTag: "娱乐补贴安抚 vs 动手接管能力",
    dilemma:
      "高度自动化解放了工时，年轻一代却没练过陌生故障手动复位——机器代劳后，人类是退化为旁观者，还是保留亲手修好城市的手艺？",
    unlockHint: "需同时拥有在运「大学」与在运「工坊或工厂」（电算平衡）即可解锁",
    options: [
      {
        label: "市政实践学校",
        beneficiaries: "产业工人 · 学徒转岗",
        bearers: "市政金库（付 30）",
      },
      {
        label: "社区自由探索",
        beneficiaries: "青年学生 · 个体创客",
        bearers: "无新增手动复位岗",
      },
      {
        label: "产学工学轮换",
        beneficiaries: "产业工人 · 青年学生",
        bearers: "大学与工坊/工厂协同供电",
      },
    ],
  },
];

export interface CrisisOptionPreview {
  index: 0 | 1 | 2;
  code: "A" | "B" | "C";
  label: string;
  rawLine: string;
  available: boolean;
  selected: boolean;
  statusText: string;
  statusTone: "ok" | "selected" | "locked" | "cash";
  beneficiaries: string;
  bearers: string;
  impactSummary: string;
  classShift: string;
  meanVote: number;
  voteDelta: number;
  care: number;
  rights: number;
  cargo: number;
  jobs: number;
  startups: number;
  votes: number[];
}

export interface CrisisDilemmaEval {
  eventIdx: number;
  title: string;
  themeTag: string;
  dilemma: string;
  unlockHint: string;
  cost: number;
  optionCAvailable: boolean;
  options: [CrisisOptionPreview, CrisisOptionPreview, CrisisOptionPreview];
}

const fmtDelta = (n: number, unit = "") =>
  `${n > 0 ? "+" : ""}${n}${unit}`;

function meanRound(arr: readonly number[]): number {
  if (!arr.length) return 0;
  return Math.round(arr.reduce((x, y) => x + y, 0) / arr.length);
}

function clamp100(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

function computeOptionCAvailable(c: City, eventIdx: number): boolean {
  const q = incident(c) === eventIdx ? issue(c) : null;
  if (q) return q.available;
  const r = economy(c);
  const ok = [
    r.allocation[4] >= 4,
    r.local,
    c.laws[7],
    c.grid.some((k, i) => k === 3 && !c.off[i]) &&
      (c.laws[7] || c.tech.includes(11)) &&
      c.investigated,
    c.grid.some((k, i) => k === 4 && !c.off[i]) &&
      c.grid.some((k, i) => (k === 6 || k === 11) && !c.off[i]),
  ][eventIdx];
  return Boolean(ok && r.remaining >= 0 && r.watts >= 0);
}

export function evaluateCrisisDilemma(
  c: City,
  eventIdx = incident(c),
): CrisisDilemmaEval | null {
  if (eventIdx < 0 || eventIdx >= 5) return null;
  const meta = CRISIS_DILEMMA_META[eventIdx];
  const lineRow = events[eventIdx];
  const cost = [0, 0, 25, 30, 30][eventIdx];
  const baseDecisions = c.decisions.slice();
  baseDecisions[eventIdx] = -1;
  const simDay =
    incident(c) === eventIdx ? c.day : (schedule(c)[eventIdx] ?? [4, 8, 11, 14, 17][eventIdx]);
  const simBase: City = { ...c, day: simDay, decisions: baseDecisions };
  const baseEco = economy(simBase);
  const baseMeanVote = meanRound(baseEco.votes);
  // Match the live decision button. The counterfactual baseline is for
  // comparing consequences only, not for validating the current selection.
  const live = incident(c) === eventIdx;
  const optionCAvailable = computeOptionCAvailable(live ? c : simBase, eventIdx);

  const built = ([0, 1, 2] as const).map((opt): CrisisOptionPreview => {
    const optDecisions = simBase.decisions.slice();
    optDecisions[eventIdx] = opt;
    const cashSpent = opt === 0 ? cost : 0;
    const optCity: City = {
      ...simBase,
      decisions: optDecisions,
      cash: simBase.cash - cashSpent,
    };
    const optEco = economy(optCity);

    let simCare = optEco.care;
    const simRights = optEco.rights;
    const simCargo = optEco.cargo;
    const simJobs = optEco.jobs;
    const simStartups = optEco.startups;
    const simMood = optEco.mood;
    const simBudget = optEco.budget;
    const simVotes = optEco.votes.slice();

    // When Day 8 Option C ("本地切换") is still locked, preview its unlocked no-compromise outcome.
    if (eventIdx === 1 && opt === 2 && !baseEco.local) {
      simCare = Math.min(100, optEco.care + 15);
      const careGain = simCare - optEco.care;
      simVotes[4] = clamp100(simVotes[4] - careGain * 0.5);
    }

    const meanVote = meanRound(simVotes);
    const voteDelta = meanVote - baseMeanVote;

    const chips: string[] = [];
    if (cashSpent > 0) chips.push(`资金 -${cashSpent}`);
    const dBudget = simBudget - baseEco.budget;
    if (dBudget !== 0) chips.push(`周收支 ${fmtDelta(dBudget)}`);
    const dCargo = simCargo - baseEco.cargo;
    if (dCargo !== 0) chips.push(`货运 ${fmtDelta(dCargo, " 箱")}（产值 ${fmtDelta(dCargo * 10)}）`);
    const dCare = simCare - baseEco.care;
    if (dCare !== 0) chips.push(`医疗 ${fmtDelta(dCare)}`);
    const dRights = simRights - baseEco.rights;
    if (dRights !== 0) chips.push(`自主权 ${fmtDelta(dRights)}`);
    const dJobs = simJobs - baseEco.jobs;
    if (dJobs !== 0) chips.push(`在岗 ${fmtDelta(dJobs, " 人")}`);
    const dStartups = simStartups - baseEco.startups;
    if (dStartups !== 0) chips.push(`创企 ${fmtDelta(dStartups, " 家")}`);
    const dMood = simMood - baseEco.mood;
    if (dMood !== 0) chips.push(`民意 ${fmtDelta(dMood, "%")}`);
    if (!chips.length) {
      if (eventIdx === 0 && opt === 2) chips.push("保留早班且免周支 4");
      else if (eventIdx === 1 && opt === 0) chips.push("急诊不断供 · 保医疗");
      else if (eventIdx === 1 && opt === 2) chips.push("货运不减 · 医疗不降");
      else if (eventIdx === 2 && opt === 2) chips.push("保留真实语音代理 · 免 25");
      else chips.push("守住当前指标基线");
    }

    const voteDeltas = simVotes.map((v, i) => ({
      name: factions[i] ?? `群体${i}`,
      delta: v - baseEco.votes[i],
    }));
    const nonZero = voteDeltas
      .filter((x) => x.delta !== 0)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    let classShift = "六阶层托管意愿不变";
    if (nonZero.length >= 4 && nonZero.every((x) => Math.sign(x.delta) === Math.sign(nonZero[0].delta))) {
      classShift = `六阶层托管意愿 ${fmtDelta(voteDelta, "%")}`;
    } else if (nonZero.length > 0) {
      const top = nonZero[0];
      classShift = `${top.name}托管意愿 ${fmtDelta(top.delta, "%")}`;
    }

    const available =
      opt === 0
        ? c.cash >= cost
        : opt === 1
          ? true
          : optionCAvailable;
    const wasSelected = c.decisions[eventIdx] === opt;
    const invalidated = wasSelected && opt === 2 && !available;
    const selected = wasSelected && !invalidated;
    const statusTone: CrisisOptionPreview["statusTone"] = selected
      ? "selected"
      : available
        ? "ok"
        : opt === 0
          ? "cash"
          : "locked";
    const statusText = invalidated
      ? "原选项已失效"
      : selected
        ? "✓ 已选"
        : available
          ? "可执行"
          : opt === 0
            ? `⚠ 需资金 ${cost}`
            : "🔒 待解锁";

    return {
      index: opt,
      code: (["A", "B", "C"] as const)[opt],
      label: meta.options[opt].label,
      rawLine: lineRow[2 + opt],
      available,
      selected,
      statusText,
      statusTone,
      beneficiaries: meta.options[opt].beneficiaries,
      bearers: meta.options[opt].bearers,
      impactSummary: chips.join(" · "),
      classShift,
      meanVote,
      voteDelta,
      care: simCare,
      rights: simRights,
      cargo: simCargo,
      jobs: simJobs,
      startups: simStartups,
      votes: simVotes,
    };
  });

  return {
    eventIdx,
    title: lineRow[0],
    themeTag: meta.themeTag,
    dilemma: meta.dilemma,
    unlockHint: eventIdx === 0 && !optionCAvailable
      ? `当前交通算力 ${baseEco.allocation[4]}/4。${meta.unlockHint}`
      : meta.unlockHint,
    cost,
    optionCAvailable,
    options: [built[0], built[1], built[2]],
  };
}

export function renderCrisisDilemmaCard(
  c: City,
  eventIdx = incident(c),
): string {
  const ev = evaluateCrisisDilemma(c, eventIdx);
  if (!ev) return "";
  const cardsHtml = ev.options
    .map(
      (opt) =>
        `<div class="cd-opt tone-${opt.statusTone}">` +
        `<div class="cd-opt-top">` +
        `<b>方案 ${opt.code} · ${opt.label}</b>` +
        `<span class="cd-state">${opt.statusText}</span>` +
        `</div>` +
        `<div class="cd-meta"><span>🟢 受益：${opt.beneficiaries}</span><span>🟠 代价：${opt.bearers}</span></div>` +
        `<div class="cd-impact">${opt.impactSummary} · <b>${opt.classShift}</b>（托管意愿 ${opt.meanVote}%）</div>` +
        `</div>`,
    )
    .join("");
  const unlockHtml = !ev.optionCAvailable
    ? `<p class="cd-unlock">💡 <b>破局提示（方案 C 解锁条件）：</b>${ev.unlockHint}。</p>`
    : `<p class="cd-unlock ok">✓ <b>破局方案 C 已解锁：</b>可点击下方第三项执行结构性解围。</p>`;
  return (
    `<section class="crisis-dilemma" role="region" aria-label="危机时代两难与阶层得失">` +
    `<div class="cd-head"><b>⚖ 时代两难</b><span>${ev.themeTag}</span></div>` +
    `<p class="cd-dilemma">${ev.dilemma}</p>` +
    `<div class="cd-list">${cardsHtml}</div>` +
    unlockHtml +
    `</section>`
  );
}

/* ---------- 1.8.0-x1.37: 6-Week Prologue Era Question & Replay Note ---------- */

export interface PrologueSolutionPillar {
  icon: string;
  title: string;
  summary: string;
}

export interface PrologueEraQuestion {
  route: "night_shift" | "unmanned_port" | "failed";
  badge: string;
  title: string;
  verdictSummary: string;
  eraQuestion: string;
  altCargo: number | null;
  altStores: number | null;
  altLost: boolean | null;
  pillars: readonly PrologueSolutionPillar[];
}

const MAINLINE_SOLUTION_PILLARS: readonly PrologueSolutionPillar[] = [
  {
    icon: "💰",
    title: "机器红利再分配",
    summary: "《全民分红》《居民持股》《自动化税》把港口利润转成居民购买力。",
  },
  {
    icon: "🛠",
    title: "岗位护航与转岗",
    summary: "《职业培训》《四天工作制》与大学创企接住被替代工人。",
  },
  {
    icon: "🔍",
    title: "算法透明与审计",
    summary: "《独立审计》《数据授权》识别机房假民意并守护弱势发声。",
  },
  {
    icon: "🔌",
    title: "物理兜底与退出权",
    summary: "《迁移与退出》配齐双独立电网解锁「分区共存」终局。",
  },
];

export function evaluatePrologueEraQuestion(
  s: State,
  history: readonly State[],
  target: number,
): PrologueEraQuestion {
  const r = read(s);
  const won = success(s, target);
  const route: PrologueEraQuestion["route"] = !won
    ? "failed"
    : r.lost
      ? "unmanned_port"
      : "night_shift";

  let altCargo: number | null = null;
  let altStores: number | null = null;
  let altLost: boolean | null = null;
  let startWeek: number | undefined;
  if (history.length === 6) {
    try {
      const { route: alt, example } = parallel([...history]);
      if (!example && alt.length === 6) {
        const end = advance(alt[5]);
        const endR = read(end);
        altCargo = end.total;
        altStores = endR.stores;
        altLost = endR.lost;
        startWeek = alt.find((d) => read(d).lost)?.day;
      }
    } catch {
      // Keep counterfactual null if partial or non-canonical history is passed.
    }
  }

  const altSnippet =
    altCargo !== null && altStores !== null
      ? altLost
        ? `平行无人线约为 ${altCargo} 箱 / ${altStores} 家店`
        : `平行保留夜班线约为 ${altCargo} 箱 / ${altStores} 家店`
      : "";

  if (route === "night_shift") {
    const gapText =
      altCargo !== null ? `，相比第 ${startWeek} 周启用码头的平行无人线（${altCargo} 箱 / ${altStores} 家店）少运 ${Math.max(0, altCargo - s.total)} 箱` : "";
    return {
      route,
      badge: "第一道时代追问 · 保留夜班",
      title: "温情守住了老街，但能扛住外城算力倾销吗？",
      verdictSummary: `这六周你守住了老周的夜班与 ${r.stores} 家早餐铺灯火（累计 ${s.total} 箱）${gapText}。`,
      eraQuestion:
        "二十周标准局将面对四港区 320 箱目标与跨城断云冲击——只靠人工夜班很快触及上限。既要拥抱自动化效率，又不抛下普通人，你会用哪套制度？",
      altCargo,
      altStores,
      altLost,
      pillars: MAINLINE_SOLUTION_PILLARS,
    };
  }

  if (route === "unmanned_port") {
    const extraText =
      altCargo !== null && s.total > altCargo
        ? `，相比平行保留夜班线（${altCargo} 箱 / ${altStores} 家店）多运 ${s.total - altCargo} 箱`
        : altSnippet
          ? `（${altSnippet}）`
          : "";
    return {
      route,
      badge: "第一道时代追问 · 无人码头",
      title: "效率赢下了吞吐，被省掉的人与利润去哪？",
      verdictSummary: `无人码头每周多运 +5 箱（产值 +50），把总装运推到 ${s.total} 箱${extraText}，代价是永久撤掉了老周的夜班。`,
      eraQuestion:
        "生产力提升了，省下的利润归谁、失去工资的夜班工人去哪？二十周后《摇篮协议》提出接管全城 98% 电网时，谁还能按下物理刹车？",
      altCargo,
      altStores,
      altLost,
      pillars: MAINLINE_SOLUTION_PILLARS,
    };
  }

  return {
    route,
    badge: "第一道时代追问 · 失衡困局",
    title: "效率与民生为何总是顾此失彼？",
    verdictSummary: `本局收于 ${s.total} 箱 / ${r.stores} 家店（目标 ${target} 箱 / 3 家）${altSnippet ? `；${altSnippet}` : ""}。回避自动化易撞上产值瓶颈，仓促无人化又会抽空街区消费。`,
    eraQuestion:
      "光靠一座小港难以兼得高产值与满街灯火。二十周主线开放了四套治理工具，让市长能同时改写效率、分配与退路。",
    altCargo,
    altStores,
    altLost,
    pillars: MAINLINE_SOLUTION_PILLARS,
  };
}

export function renderPrologueEraQuestionCard(
  s: State,
  history: readonly State[],
  target: number,
): string {
  const eq = evaluatePrologueEraQuestion(s, history, target);
  const pillarsHtml = eq.pillars
    .map(
      (p) =>
        `<div class="eq-pillar"><b>${p.icon} ${p.title}</b><span>${p.summary}</span></div>`,
    )
    .join("");
  return (
    `<section class="era-question-card route-${eq.route}" role="region" aria-label="第一道时代追问与主线解法预告">` +
    `<div class="eq-head"><span>${eq.badge}</span></div>` +
    `<h3>${eq.title}</h3>` +
    `<p class="eq-summary">${eq.verdictSummary}</p>` +
    `<p class="eq-ask">${eq.eraQuestion}</p>` +
    `<div class="eq-pillars">${pillarsHtml}</div>` +
    `</section>`
  );
}

export function renderReplayEraComparison(
  days: readonly State[],
  route: readonly State[],
  index: number,
): string {
  const cur = days[index];
  const alt = route[index];
  if (!cur || !alt) return "";
  const curR = read(cur);
  const altR = read(alt);
  const curTotal = cur.total + curR.cargo;
  const altTotal = alt.total + altR.cargo;
  const cargoDiff = curTotal - altTotal;
  const storeDiff = curR.stores - altR.stores;
  const diffText =
    cargoDiff === 0
      ? "两线累计装运持平"
      : cargoDiff > 0
        ? `本局多运 +${cargoDiff} 箱`
        : `平行多运 +${-cargoDiff} 箱`;
  const shopText =
    storeDiff === 0
      ? `同开 ${curR.stores} 家店`
      : storeDiff > 0
        ? `本局多守 ${storeDiff} 家店`
        : `平行多守 ${-storeDiff} 家店`;
  const shiftText =
    curR.lost === altR.lost
      ? curR.lost
        ? "两线皆无人值班"
        : "两线夜班仍在"
      : curR.lost
        ? "代价：老周夜班已撤"
        : "代价：未享无人港增量";
  return `<p class="replay-era-note">⚖ 第 ${index + 1} 周对照：${diffText} · ${shopText} · ${shiftText}</p>`;
}

/* ---------- 1.8.0-x1.38: Finale Governance Answer & Referendum Counterfactual ---------- */

const CRISIS_SHORT_NAMES = [
  "早班渡轮",
  "云端静默",
  "十万意见",
  "刹车踏板",
  "不必上班",
] as const;

export interface CrisisFootprintItem {
  eventIdx: number;
  week: number;
  shortName: string;
  choice: number;
  choiceLabel: string;
  stanceKind: "welfare" | "efficiency" | "structural" | "pending";
  stanceTag: string;
}

export interface LawSchoolSummaryItem {
  icon: string;
  title: string;
  activeCount: number;
  totalCount: number;
  activeNames: string[];
}

export interface ReferendumBranchPreview {
  option: 0 | 1 | 2 | 3;
  name: string;
  chosen: boolean;
  unlocked: boolean;
  stays: number;
  service: number;
  stores: number;
  summary: string;
}

export interface FinaleGovernanceReport {
  compass: SocialCompass;
  earlyLeaderName: string;
  shiftedFromEarly: boolean;
  trajectoryHeadline: string;
  crises: CrisisFootprintItem[];
  stanceCounts: {
    structural: number;
    welfare: number;
    efficiency: number;
    pending: number;
  };
  lawSchools: LawSchoolSummaryItem[];
  totalLawsEnacted: number;
  branches: [
    ReferendumBranchPreview,
    ReferendumBranchPreview,
    ReferendumBranchPreview,
    ReferendumBranchPreview,
  ];
  splitReady: boolean;
  liveGrids: number;
  socialVerdict: string;
  epilogueCounterfactual: string;
}

function branchMorningSummary(
  option: 0 | 1 | 2 | 3,
  stays: number,
  service: number,
  stores: number,
  unlocked: boolean,
): string {
  if (option === 0)
    return `恒温托管吸纳多数；留岸者仅余 ${service}% 实体供能，留灯约 ${stores} 家。`;
  if (option === 1)
    return `全城保留实体电网（供能 ${service}%），留灯约 ${stores} 家，需承接反对派再谈判。`;
  if (option === 2)
    return `动用财政买下过渡窗口，留岸 ${stays}% / 供能 ${service}%，留灯约 ${stores} 家。`;
  return unlocked
    ? `双电网各自运行（留岸 ${stays}% / 供能 ${service}%），渡轮往返两个世界，留灯约 ${stores} 家。`
    : `未满足解锁（需 2 座在运独立电网 +《迁移与退出》+ 80 资金），当前不可选。`;
}

function buildEpilogueCounterfactual(
  activeEpilogueId: string | null,
  branches: readonly ReferendumBranchPreview[],
  splitReady: boolean,
  liveGrids: number,
  hasExitLaw: boolean,
  hasDividend: boolean,
  hasEquity: boolean,
  finalChoice: number,
): string {
  const b0 = branches[0];
  const b1 = branches[1];
  const b3 = branches[3];
  switch (activeEpilogueId) {
    case "costly_freedom": {
      if ((hasDividend || hasEquity) && finalChoice === 3) {
        const redName =
          hasDividend && hasEquity
            ? "《全民分红》与《居民持股》"
            : hasDividend
              ? "《全民分红》"
              : "《居民持股》";
        return `本局已启用${redName}把机器红利导回街坊，并在公投达成「分区共存」（保留区供能 ${b3.service}% · 留灯 ${b3.stores} 家）；阿棠挂出的新价目牌并非民生失守，而是脱离超级 AI 托管后街坊共同分担独立电网与审计的真实自治账单（对照「否决协议」全城供能 ${b1.service}% · 留灯 ${b1.stores} 家，「批准托管」仅余 ${b0.service}% 供能）。`;
      }
      if ((hasDividend || hasEquity) && finalChoice === 1) {
        const redName =
          hasDividend && hasEquity
            ? "《全民分红》与《居民持股》"
            : hasDividend
              ? "《全民分红》"
              : "《居民持股》";
        return `本局已启用${redName}反哺街坊消费，并在公投「否决协议」全城保留实体电网（供能 ${b1.service}% · 留灯 ${b1.stores} 家）；新价目牌记录的是独立供电与审计巡检的日常自治成本（对照「分区共存」供能 ${b3.service}% · 留灯 ${b3.stores} 家，「批准托管」仅余 ${b0.service}% 供能）。`;
      }
      return `独立电网与退出主权守住了自治底线，但日常维护费仍需街坊分担。若早先补足《全民分红》或《居民持股》把机器利润导回街坊消费，并在「否决协议」（留灯 ${b1.stores} 家）与「分区共存」（供能 ${b3.service}%）间权衡，阿棠便不必独自用涨价扛下自治账单。`;
    }
    case "brave_new_zoo":
      return `本局批准托管（留岸 ${b0.stays}% · 供能 ${b0.service}%）却未留物理返航通道（独立电网 ${liveGrids}/2、退出权 ${hasExitLaw ? "已颁" : "未颁"}）。若改选「分区共存」（${splitReady ? `预计供能 ${b3.service}% · 留灯 ${b3.stores} 家` : "补齐双独立电网与退出权后解锁"}），老周与小满仍能凭实体渡轮随时返航。`;
    case "glass_panopticon":
      return `公共感知带来了真实救助，但未闭环删除与复核权。若早先颁布《数据授权》与《独立审计》并在第 11 周坚持本人核验，就能保留照护效益，同时把自主权留给街坊。`;
    case "cyber_kowloon":
      return `开源工具帮小厂接下了远洋单，却未锁住客户迁移权。若提前颁布《迁移与退出》并升级自主算力节点，手艺与客源就能一起搬出外城平台。`;
    case "lotus_in_glass":
      return `补贴稳住了屋檐，却让时间表滑向奖励排期。若错开观影双倍积分并补齐第 17 周产学实训或《职业培训》，年轻一代既能安居，也能保住亲手接管城市的底气。`;
    case "digital_vassal":
      return `普通外城合约与独立电网短缺让本地丧失优先恢复次序。若早先切至本地托管/离线模型并补齐 2 座独立电网（当前 ${liveGrids}/2），断云周就能守住医院与港口的自主次序。`;
    default:
      return `本局未坠入单一极端尾声。对照四路公投：批准托管预计留灯 ${b0.stores} 家（供能 ${b0.service}%），否决协议保留 ${b1.stores} 家，双电网分区共存预计供能 ${b3.service}% · 留灯 ${b3.stores} 家。`;
  }
}

export function evaluateFinaleGovernanceReport(
  c: City,
  activeEpilogueId: string | null = null,
): FinaleGovernanceReport {
  const compass = evaluateSocialCompass(c);
  const t = tally(c);
  const r = economy(c);
  const last = c.log.at(-1);
  const liveGrids = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
  const splitReady = Boolean(t.split);

  // Early-game archetype from the first half of logged weeks
  let earlyLeaderName = compass.primaryName;
  let shiftedFromEarly = false;
  if (c.log.length >= 2) {
    const halfCount = Math.max(1, Math.floor(c.log.length / 2));
    const earlySlice = c.log.slice(0, halfCount);
    const earlyTotals = paths.map((_, i) =>
      earlySlice.reduce((acc, row) => acc + (row.route?.[i] ?? 0), 0),
    );
    let bestIdx = 0;
    for (let i = 1; i < earlyTotals.length; i++) {
      if (earlyTotals[i] > earlyTotals[bestIdx]) bestIdx = i;
    }
    earlyLeaderName = paths[bestIdx] ?? compass.primaryName;
    shiftedFromEarly = earlyLeaderName !== compass.primaryName;
  }

  const trajectoryHeadline = shiftedFromEarly
    ? `前期「${earlyLeaderName}」→ 终局定格「${compass.primaryName}」`
    : `全程定格「${compass.primaryName}」（${compass.primaryTag}）${compass.runnerUpName ? ` · 次选「${compass.runnerUpName}」` : ""}`;

  // 5-crisis dilemma stance footprint
  const sched = schedule(c);
  const stanceCounts = {
    structural: 0,
    welfare: 0,
    efficiency: 0,
    pending: 0,
  };
  const crises: CrisisFootprintItem[] = CRISIS_SHORT_NAMES.map(
    (shortName, eventIdx) => {
      const choice = c.decisions[eventIdx] ?? -1;
      const meta = CRISIS_DILEMMA_META[eventIdx];
      let stanceKind: CrisisFootprintItem["stanceKind"] = "pending";
      let stanceTag = "未触发";
      let choiceLabel = "尚未抉择";
      if (choice === 0) {
        stanceKind = "welfare";
        stanceTag = "A · 民生兜底";
        choiceLabel = meta.options[0].label;
        stanceCounts.welfare++;
      } else if (choice === 1) {
        stanceKind = "efficiency";
        stanceTag = "B · 效率妥协";
        choiceLabel = meta.options[1].label;
        stanceCounts.efficiency++;
      } else if (choice === 2) {
        stanceKind = "structural";
        stanceTag = "C · 制度破局";
        choiceLabel = meta.options[2].label;
        stanceCounts.structural++;
      } else {
        stanceCounts.pending++;
      }
      return {
        eventIdx,
        week: sched[eventIdx] ?? [4, 8, 11, 14, 17][eventIdx],
        shortName,
        choice,
        choiceLabel,
        stanceKind,
        stanceTag,
      };
    },
  );

  // 4 governance law schools summary
  let totalLawsEnacted = 0;
  const lawSchools: LawSchoolSummaryItem[] = LAW_SCHOOLS.map((school) => {
    const activeNames = school.lawIds
      .filter((id) => Boolean(c.laws[id]))
      .map((id) => acts[id]?.[0] ?? `法典${id}`);
    totalLawsEnacted += activeNames.length;
    return {
      icon: school.icon,
      title: school.title,
      activeCount: activeNames.length,
      totalCount: school.lawIds.length,
      activeNames,
    };
  });

  // 4 referendum parallel counterfactual next-week mornings
  const builtBranches = ([0, 1, 2, 3] as const).map(
    (option): ReferendumBranchPreview => {
      const proj =
        c.log.length > 0
          ? morning({ ...c, final: option })
          : {
              stays: option === 0 || option === 3 ? 100 - t.support : 100,
              service:
                option === 0
                  ? 2
                  : option === 3
                    ? Math.min(100, 14 * liveGrids)
                    : 100,
              stores: r.stores,
            };
      const unlocked = option !== 3 || splitReady || c.final === 3;
      return {
        option,
        name: finalOptions[option],
        chosen: c.final === option,
        unlocked,
        stays: proj.stays,
        service: proj.service,
        stores: proj.stores,
        summary: branchMorningSummary(
          option,
          proj.stays,
          proj.service,
          proj.stores,
          unlocked,
        ),
      };
    },
  );
  const branches: FinaleGovernanceReport["branches"] = [
    builtBranches[0],
    builtBranches[1],
    builtBranches[2],
    builtBranches[3],
  ];

  // 1-sentence automation social verdict
  const lastStores = last?.stores ?? r.stores;
  const lastRights = last?.rights ?? r.rights;
  const retiredCount = r.absent.filter(Boolean).length;
  const shiftDesc =
    retiredCount > 0
      ? `${retiredCount} 个港区撤去夜班`
      : "全城未强撤人工夜班";
  const socialVerdict = `累计装运 ${t.cargo} 箱，AI 委托止于 L${c.ai}，${shiftDesc}；期末在岗 ${r.jobs}/80 人、老街留灯 ${lastStores} 家、市民自主权 ${lastRights}。`;

  const epilogueCounterfactual = buildEpilogueCounterfactual(
    activeEpilogueId,
    branches,
    splitReady,
    liveGrids,
    Boolean(c.laws[8]),
    Boolean(c.laws[1]),
    Boolean(c.laws[3]),
    c.final,
  );

  return {
    compass,
    earlyLeaderName,
    shiftedFromEarly,
    trajectoryHeadline,
    crises,
    stanceCounts,
    lawSchools,
    totalLawsEnacted,
    branches,
    splitReady,
    liveGrids,
    socialVerdict,
    epilogueCounterfactual,
  };
}

function renderBranchGrid(
  branches: readonly ReferendumBranchPreview[],
  chosenBadge = "✓ 本局决议",
): string {
  return (
    `<div class="fa-branch-grid">` +
    branches
      .map(
        (b) =>
          `<div class="fa-branch${b.chosen ? " chosen" : ""}${!b.unlocked ? " locked" : ""}">` +
          `<div class="fa-branch-top">` +
          `<b>${b.name}</b>` +
          `<span>${b.chosen ? chosenBadge : b.unlocked ? "平行对比" : "未解锁"}</span>` +
          `</div>` +
          `<div class="fa-branch-metrics">留岸 ${b.stays}% · 供能 ${b.service}% · 留灯 ${b.stores} 家</div>` +
          `<p>${b.summary}</p>` +
          `</div>`,
      )
      .join("") +
    `</div>`
  );
}

export function renderFinaleGovernanceAnswerCard(c: City): string {
  const rep = evaluateFinaleGovernanceReport(c, null);
  const barsHtml = rep.compass.bars
    .map(
      (b) =>
        `<div class="sc-item${b.active ? " active" : ""}">` +
        `<div class="sc-item-top"><span>${b.name}</span><b>${b.score.toFixed(1)}</b></div>` +
        `<div class="sc-track"><i style="width:${b.pct}%"></i></div>` +
        `</div>`,
    )
    .join("");
  const crisisHtml = rep.crises
    .map(
      (cr) =>
        `<div class="fa-crisis-chip kind-${cr.stanceKind}">` +
        `<b>W${cr.week} ${cr.shortName}</b>` +
        `<span>${cr.stanceTag}${cr.choice >= 0 ? ` · ${cr.choiceLabel}` : ""}</span>` +
        `</div>`,
    )
    .join("");
  const schoolHtml = rep.lawSchools
    .map(
      (sc) =>
        `<div class="fa-school-item${sc.activeCount > 0 ? " active" : ""}">` +
        `<div class="fa-school-top"><b>${sc.icon} ${sc.title}</b><span>${sc.activeCount}/${sc.totalCount}</span></div>` +
        `<small>${sc.activeNames.length ? sc.activeNames.join("、") : "未启用该流派法典"}</small>` +
        `</div>`,
    )
    .join("");

  return (
    `<section class="finale-answer-card" role="region" aria-label="二十周社会演化终局答卷">` +
    `<div class="fa-head"><b>📜 社会演化终局答卷</b><span>已施政 ${rep.totalLawsEnacted}/10 法典</span></div>` +
    `<div class="fa-traj">${rep.trajectoryHeadline}</div>` +
    `<div class="sc-grid">${barsHtml}</div>` +
    `<p class="fa-verdict">${rep.socialVerdict}</p>` +
    `<div class="fa-subhead"><b>五次危机两难立场轨迹</b><span>破局 ${rep.stanceCounts.structural} · 兜底 ${rep.stanceCounts.welfare} · 妥协 ${rep.stanceCounts.efficiency}</span></div>` +
    `<div class="fa-crisis-list">${crisisHtml}</div>` +
    `<div class="fa-subhead"><b>四大治港法典流派投入</b><span>独立电网 ${rep.liveGrids}/2</span></div>` +
    `<div class="fa-school-grid">${schoolHtml}</div>` +
    `<div class="fa-subhead"><b>公投四路平行次周回溯对比</b><span>对比不同终局的次周清晨</span></div>` +
    renderBranchGrid(rep.branches, "✓ 本局决议") +
    `</section>`
  );
}

export function renderEpilogueRetrospectiveCard(
  c: City,
  activeEpilogueId: string | null = null,
): string {
  const rep = evaluateFinaleGovernanceReport(c, activeEpilogueId);
  const verdictTag = `${rep.compass.primaryName} · ${c.final >= 0 ? finalOptions[c.final] : "待表决"}`;
  return (
    `<section class="epilogue-retro-card" role="region" aria-label="公投后平行回溯与改写路径">` +
    `<div class="fa-head"><b>🔄 公投后回溯对比 · 为什么走向这一幕？</b><span>${verdictTag}</span></div>` +
    `<p class="er-counterfactual">${rep.epilogueCounterfactual}</p>` +
    renderBranchGrid(rep.branches, "✓ 当前决议") +
    `<div class="er-footprint">危机破局 ${rep.stanceCounts.structural}/5 · 民生兜底 ${rep.stanceCounts.welfare}/5 · 效率妥协 ${rep.stanceCounts.efficiency}/5 · 施政法典 ${rep.totalLawsEnacted}/10 · 独立电网 ${rep.liveGrids}/2</div>` +
    `</section>`
  );
}
