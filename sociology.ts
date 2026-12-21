import { duration, economy, paths, type City } from "./society.ts";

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
    desc: "高强度科研驱动芯片与演练突破；需同步兼顾电网余量与街头生计。",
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

export function renderSocialCompassCard(c: City): string {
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
    `<section class="social-compass" role="region" aria-label="城市社会形态罗盘">` +
    `<div class="sc-top">` +
    `<b>🧭 城市社会形态罗盘</b>` +
    `<span class="sc-leader">当前走向：${comp.primaryName}（${comp.primaryTag}）</span>` +
    shiftBadge +
    `</div>` +
    `<p class="sc-desc">${comp.primaryDesc}</p>` +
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
      `<p class="sd-calm-copy">当无人港与自动工厂落地，失业、分配失衡与算法越权将接踵而至。下方四大法典流派各有代价，可随时组合或撤销。</p>` +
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
