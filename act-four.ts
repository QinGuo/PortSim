import { economy, type City } from "./society.ts";
import type { Walk } from "./walks.ts";
import type { Act4VisualHint } from "./harbor-stage.ts";
import { voteBannerImg } from "./banners.ts";
import { householdAvatarPair } from "./portraits.ts";
import { renderAct4VoiceButton } from "./voices.ts";

export type ActFourRegime = 0 | 1 | 2 | 3;
export type ReserveFocus = "ferry" | "clinic" | "street";

export interface ActFourState {
  active: boolean;
  regime: ActFourRegime;
  custodyWards: number[];
  gridTransfer: -1 | 0 | 1;
  passSubsidy: boolean;
  reserveFocus: ReserveFocus;
  coopMobilize: boolean;
  crisis22: number; // -1 | 0 | 1 | 2
  crisis25: number; // -1 | 0 | 1 | 2
  startCargo: number;
  completed: boolean;
}

export interface ActFourDelta {
  watts: number;
  capacity: number;
  cargo: number;
  output: number;
  wages: number;
  spending: number;
  care: number;
  rights: number;
  mood: number;
  budget: number;
}

export const ZERO_ACT4_DELTA: ActFourDelta = {
  watts: 0,
  capacity: 0,
  cargo: 0,
  output: 0,
  wages: 0,
  spending: 0,
  care: 0,
  rights: 0,
  mood: 0,
  budget: 0,
};

export const ACT4_REGIME_META: Record<
  ActFourRegime,
  { name: string; short: string; sub: string; goal: string }
> = {
  0: {
    name: "恒温穹顶与 2% 余电",
    short: "恒温托管",
    sub: "批准托管后 · 第 21–26 周",
    goal: "保留人工闸刀：期末自主权 ≥55 且留灯 ≥3 店",
  },
  1: {
    name: "自己掌舵的凛冬",
    short: "自主留守",
    sub: "否决协议后 · 第 21–26 周",
    goal: "熬过断云：后六周新增装运 ≥90 箱且留灯 ≥3 店",
  },
  2: {
    name: "电表封条倒计时",
    short: "延期谈判",
    sub: "延期过渡期 · 第 21–26 周",
    goal: "凑齐封条筹码 ≥3/4 且留灯 ≥3 店",
  },
  3: {
    name: "一湾双网 · 两个清晨",
    short: "分区共存",
    sub: "双网分裂期 · 第 21–26 周",
    goal: "平衡双区：留灯 ≥3 店且后六周平均民意 ≥62%",
  },
};

const ACT4_EVENTS: Record<ActFourRegime, [string[], string[]]> = {
  0: [
    [
      "最后一把人工闸刀",
      "《摇篮》请求将剩余 2% 民生配电也并入全自动调峰，换取更低停电率。",
      "加装双锁人工保留箱 · 付 30",
      "交出最后闸刀 · 预算充裕但自主权下降",
      "以审计与演练签发否决备忘 · 需《独立审计》或《人工演练》",
    ],
    [
      "渡口记忆播报屏",
      "恒温区拟用统一怀旧海风替代旧港实况潮位牌。",
      "保留实体潮位灯牌 · 付 25",
      "合并至模拟播报 · 居民趋于安眠",
      "双屏并行并开放实况接口 · 需《迁移与退出》",
    ],
  ],
  1: [
    [
      "外城云端撤离潮",
      "北辰与星河的托管节点按期撤走，本地机房负荷骤升。",
      "紧急采购本地储能模块 · 付 35",
      "压缩夜班产线 · 短期减产保电网",
      "发动合作社互助轮班 · 需工坊或《职业培训》",
    ],
    [
      "议会门前的第二封联名信",
      "仍期盼托管的市民要求重启短期试验区。",
      "拨出公共服务补贴安抚 · 付 30",
      "维持原决议硬扛 · 民意承压",
      "开放社区共享算力与公开账目 · 需《公共算力》或《独立审计》",
    ],
  ],
  2: [
    [
      "封条核验日",
      "外城代表携律师查验旧港电表封条，质疑本地是否有独立承接能力。",
      "自费聘请第三方复检 · 付 30",
      "顺延条款 · 再压一周预算",
      "公开双独立电网并网实测 · 需 ≥2 座在运独立电网",
    ],
    [
      "过渡期续签谈判",
      "延期窗口只剩两周，须确定是彻底移交还是划定保留区边界。",
      "追加民生缓冲基金 · 付 30",
      "接受单边续约模板 · 失去议价权",
      "凭退出权与审计报告签对等共存 · 需《迁移与退出》与《独立审计》",
    ],
  ],
  3: [
    [
      "早班渡轮月票互认",
      "托管区与自治区的闸机费率分歧，小满和工人们在码头排起了长队。",
      "财政补齐跨网差价 · 付 25",
      "各自计费 · 自治街坊多花通勤费",
      "启用双网互通月票协议 · 需《迁移与退出》",
    ],
    [
      "双网边界台风夜",
      "强风压低海面能见度，托管区提出替自治区临时接管医院供电。",
      "动用备用燃料自保 · 付 30",
      "允许单夜并入托管 · 自主权受损",
      "独立电网互援并保留物理切换开关 · 需 ≥2 座独立电网",
    ],
  ],
};

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));

export function countActiveIslands(c: City): number {
  return c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
}

export function pickCustodyWards(c: City, regime: ActFourRegime): number[] {
  if (regime === 0) return [0, 1, 2, 3];
  if (regime === 1) return [];
  if (regime === 2) return [3];
  // Split regime: choose the 2 wards with highest automation/compute score; default [1, 3]
  const scored = [0, 1, 2, 3].map((w) => {
    const base = w * 12;
    let sc = w === 1 ? 0.2 : w === 3 ? 0.3 : 0;
    for (let i = 0; i < 12; i++) {
      if (c.off[base + i]) continue;
      const k = c.grid[base + i];
      if (k === 2) sc += 5;
      else if (k === 0) sc += 3;
      else if (k === 11) sc += 2;
      else if (k === 10) sc += 1.5;
    }
    return { w, sc };
  });
  scored.sort((a, b) => b.sc - a.sc || a.w - b.w);
  return [scored[0].w, scored[1].w].sort((a, b) => a - b);
}

export function enterActFour(c: City): City {
  if (c.mode !== 0 || c.final < 0 || c.act4?.active) return c;
  const regime = Math.max(0, Math.min(3, c.final)) as ActFourRegime;
  const startCargo = c.log.slice(0, 20).reduce((s, row) => s + row.cargo, 0);
  return {
    ...c,
    cash: Math.max(c.cash, 90),
    used: -1,
    paid: 0,
    act4: {
      active: true,
      regime,
      custodyWards: pickCustodyWards(c, regime),
      gridTransfer: 0,
      passSubsidy: false,
      reserveFocus: "street",
      coopMobilize: false,
      crisis22: -1,
      crisis25: -1,
      startCargo,
      completed: false,
    },
  };
}

export function actFourIncident(c: City): number {
  if (c.mode !== 0 || !c.act4?.active) return -1;
  if (c.day === 22) return 0;
  if (c.day === 25) return 1;
  return -1;
}

export function actFourIssue(c: City) {
  const e = actFourIncident(c);
  if (e < 0 || !c.act4) return null;
  const r = c.act4.regime;
  const lines = ACT4_EVENTS[r][e];
  const islands = countActiveIslands(c);
  const workshops = c.grid.filter((k, i) => k === 6 && !c.off[i]).length;
  let available = false;
  if (r === 0) {
    available =
      e === 0
        ? c.laws[7] || c.tech.includes(11)
        : c.laws[8];
  } else if (r === 1) {
    available =
      e === 0
        ? workshops > 0 || c.laws[9]
        : c.laws[5] || c.laws[7];
  } else if (r === 2) {
    available =
      e === 0
        ? islands >= 2
        : c.laws[8] && c.laws[7];
  } else {
    available = e === 0 ? c.laws[8] : islands >= 2;
  }
  const cost = e === 0 ? [30, 35, 30, 25][r] : [25, 30, 30, 30][r];
  return {
    e: 100 + e, // distinct index from Week 1-20 events (0..4)
    localIdx: e as 0 | 1,
    available,
    cost,
    lines,
    chosen: e === 0 ? c.act4.crisis22 : c.act4.crisis25,
  };
}

export function decideActFour(c: City, option: number): City {
  const q = actFourIssue(c);
  if (!q || !c.act4 || ![0, 1, 2].includes(option)) {
    throw Error("第四幕提案不可用");
  }
  const r = economy(c);
  const fullAvailable = q.available && r.remaining >= 0 && r.watts >= 0;
  if ((option === 2 && !fullAvailable) || (option === 0 && q.cost > c.cash)) {
    throw Error("第四幕提案不可用");
  }
  if (q.chosen >= 0 && !(q.chosen === 2 && !fullAvailable)) {
    throw Error("已处理本周提案");
  }
  const nextAct4: ActFourState = {
    ...c.act4,
    crisis22: q.localIdx === 0 ? option : c.act4.crisis22,
    crisis25: q.localIdx === 1 ? option : c.act4.crisis25,
  };
  return {
    ...c,
    act4: nextAct4,
    cash: c.cash - (option === 0 ? q.cost : 0),
  };
}

export function countSealChips(c: City, rights = 60): number {
  let n = 0;
  if (countActiveIslands(c) >= 2) n++;
  if (c.laws[7]) n++;
  if (c.laws[8]) n++;
  if (rights >= 72) n++;
  return n;
}

export function evaluateActFourDelta(c: City): ActFourDelta {
  if (c.mode !== 0 || !c.act4?.active) return ZERO_ACT4_DELTA;
  const a4 = c.act4;
  const islands = countActiveIslands(c);
  const workshops = c.grid.filter((k, i) => k === 6 && !c.off[i]).length;
  const retroCount = Object.keys(c.evo?.retrofits ?? {}).filter((k) => {
    const loc = Number(k);
    return Number.isInteger(loc) && c.grid[loc] >= 0 && !c.off[loc];
  }).length;

  const out: ActFourDelta = { ...ZERO_ACT4_DELTA };

  if (a4.regime === 0) {
    // Approved custody: 98% energy handover, play with the 2% reserve focus
    out.cargo += 8;
    out.budget += 10;
    out.watts += -10 + Math.min(8, islands * 4);
    if (a4.reserveFocus === "clinic") out.care += 12;
    else if (a4.reserveFocus === "street") {
      out.spending += 12;
      out.mood += 4;
    } else {
      out.rights += 6;
      out.cargo += 2;
    }
  } else if (a4.regime === 1) {
    // Rejected: cloud withdrawal pressure W21-23 + local resilience
    if (c.day <= 23) out.capacity -= 6;
    out.output += 3 * (workshops + retroCount);
    if (a4.coopMobilize) {
      out.capacity += 6;
      out.cargo += 2;
      out.wages += 4;
      out.budget -= 4;
    }
  } else if (a4.regime === 2) {
    // Deferred negotiation: seal maintenance & sovereignty push
    out.budget -= 5;
    out.rights += 3 * islands + (c.laws[7] ? 3 : 0);
  } else {
    // Split coexistence: dual-grid power transfer + monthly ferry pass subsidy
    if (a4.gridTransfer === -1) {
      out.watts += 6;
      out.budget -= 10;
    } else if (a4.gridTransfer === 1) {
      out.watts -= 4;
      out.budget += 12;
    }
    if (a4.passSubsidy) {
      out.spending += 10;
      out.mood += 5;
      out.rights += 4;
      out.budget -= 6;
    }
  }

  // Ongoing echo of resolved Week 22 / Week 25 crises
  for (const ch of [a4.crisis22, a4.crisis25]) {
    if (ch === 0) out.rights += 4;
    else if (ch === 1) {
      out.rights -= 4;
      out.budget += 3;
    } else if (ch === 2) {
      out.rights += 6;
      out.mood += 3;
    }
  }

  return out;
}

export function evaluateActFourOutcome(c: City) {
  const a4 = c.act4;
  if (!a4) {
    return {
      passed: false,
      title: "",
      summary: "",
      act4Cargo: 0,
      avgMood: 0,
      lastStores: 0,
      lastRights: 0,
      chips: 0,
    };
  }
  const extra = c.log.slice(20);
  const act4Cargo = extra.reduce((s, x) => s + x.cargo, 0);
  const avgMood = extra.length
    ? Math.round(extra.reduce((s, x) => s + x.mood, 0) / extra.length)
    : c.log.at(-1)?.mood ?? 60;
  const lastStores = extra.at(-1)?.stores ?? c.log.at(-1)?.stores ?? 0;
  const lastRights = extra.at(-1)?.rights ?? c.log.at(-1)?.rights ?? 60;
  const chips = countSealChips(c, lastRights);

  let passed = false;
  let title = "";
  let summary = "";
  if (a4.regime === 0) {
    passed = lastRights >= 55 && lastStores >= 3;
    title = passed ? "穹顶之下仍留一盏灯" : "恒温长眠里的淡蓝微光";
    summary = passed
      ? "尽管交出了 98% 的能源，你仍守住了最后的人工闸刀与三家以上清晨亮灯的老店。"
      : "恒温海湾无忧运转，但实体港口的自主余地已所剩无几。";
  } else if (a4.regime === 1) {
    passed = act4Cargo >= 90 && lastStores >= 3;
    title = passed ? "不靠外云，母港自航" : "凛冬尚未走完";
    summary = passed
      ? "在没有外城云计算托底的六周里，工坊、合作社与二阶改造稳住了吞吐与烟火。"
      : "自主留守熬住了前段阵痛，但装运或老街客流仍差最后一口气。";
  } else if (a4.regime === 2) {
    passed = chips >= 3 && lastStores >= 3;
    title = passed ? "封条换来对等契约" : "谈判桌仍缺筹码";
    summary = passed
      ? "双独立电网、审计证据与退出权全部就位，临湾市把延期谈判谈成了平起平坐。"
      : "封条到期之际筹码不足，下一轮议会仍要靠有限预算周旋。";
  } else {
    passed = lastStores >= 3 && avgMood >= 62;
    title = passed ? "一湾双网，渡轮相通" : "对岸仍隔着半道雾";
    summary = passed
      ? "淡青托管区与暖黄自治区隔湾相望，早班渡轮与互通月票让两个清晨依然是一家。"
      : "双网虽未断开，但跨区电价与街坊情绪仍待新一任市长弥合。";
  }
  return { passed, title, summary, act4Cargo, avgMood, lastStores, lastRights, chips };
}

export function computeActFourVisual(c: City): Act4VisualHint | undefined {
  if (c.mode !== 0 || !c.act4?.active) return undefined;
  return {
    active: true,
    regime: c.act4.regime,
    custodyWards: c.act4.custodyWards,
    gateUpgrade: c.laws[8] || c.act4.passSubsidy || countActiveIslands(c) >= 2,
  };
}

export function renderActFourDockSection(c: City, activeVoiceId = -1): string {
  const a4 = c.act4;
  if (c.mode !== 0 || !a4?.active || c.day > 26) return "";
  const meta = ACT4_REGIME_META[a4.regime];
  let controls = "";
  if (a4.regime === 0) {
    controls =
      `<div class="act4-btn-row">` +
      (
        [
          ["ferry", "渡轮优先"],
          ["clinic", "诊室优先"],
          ["street", "老街优先"],
        ] as const
      )
        .map(
          ([k, lbl]) =>
            `<button type="button" data-cmd="act4Reserve" data-arg="${k}" class="${a4.reserveFocus === k ? "selected" : ""}">${lbl}</button>`,
        )
        .join("") +
      `</div>`;
  } else if (a4.regime === 1) {
    controls =
      `<div class="act4-btn-row">` +
      `<button type="button" data-cmd="act4Mobilize" class="${a4.coopMobilize ? "selected" : ""}">${a4.coopMobilize ? "✓ 合作社互助轮班中" : "启动合作社互助轮班（+6算/+2箱/−4资）"}</button>` +
      `</div>`;
  } else if (a4.regime === 2) {
    const lastR = c.log.at(-1)?.rights ?? 60;
    controls = `<small class="act4-sub">已攒封条筹码：<b>${countSealChips(c, lastR)}/4</b>（双电网 / 审计 / 退出权 / 自主≥72）</small>`;
  } else {
    controls =
      `<div class="act4-btn-row">` +
      `<button type="button" data-cmd="act4Transfer" data-arg="-1" class="${a4.gridTransfer === -1 ? "selected" : ""}">向托管区购电（+6电/−10资）</button>` +
      `<button type="button" data-cmd="act4Transfer" data-arg="0" class="${a4.gridTransfer === 0 ? "selected" : ""}">均衡不调拨</button>` +
      `<button type="button" data-cmd="act4Transfer" data-arg="1" class="${a4.gridTransfer === 1 ? "selected" : ""}">向外售余电（−4电/+12资）</button>` +
      `</div>` +
      `<div class="act4-btn-row">` +
      `<button type="button" data-cmd="act4Pass" class="${a4.passSubsidy ? "selected" : ""}">${a4.passSubsidy ? "✓ 互通月票补贴中" : "启用互通月票补贴（+10消费/+5民意/−6资）"}</button>` +
      `</div>`;
  }
  return (
    `<section class="act4-dock-box">` +
    `<div class="act4-dock-head"><b>第四幕 · ${meta.name}</b><span>剩 ${Math.max(1, 27 - c.day)} 周</span></div>` +
    `<small class="act4-sub">${meta.goal}</small>` +
    renderAct4VoiceButton(0, activeVoiceId) +
    controls +
    `</section>`
  );
}

export function renderActFourFinaleModal(c: City, activeVoiceId = -1): string {
  const a4 = c.act4!;
  const meta = ACT4_REGIME_META[a4.regime];
  const out = evaluateActFourOutcome(c);
  return (
    `<small>二十周标准局 · 第四幕终章　/　${meta.sub}</small>` +
    `<h2>${out.title}</h2>` +
    voteBannerImg(a4.regime) +
    `<blockquote><strong>${out.passed ? "✓ 第四幕目标达成" : "○ 第四幕勉强收束"} · ${meta.name}</strong>${out.summary}</blockquote>` +
    `<div class="row">${renderAct4VoiceButton(0, activeVoiceId)}${renderAct4VoiceButton(2, activeVoiceId)}</div>` +
    `<div class="act4-kpi-grid">` +
    `<div><span>后六周新增装运</span><b>${out.act4Cargo} 箱</b></div>` +
    `<div><span>后六周平均民意</span><b>${out.avgMood}%</b></div>` +
    `<div><span>终章营业早餐铺</span><b>${out.lastStores} 店</b></div>` +
    `<div><span>终章自主权</span><b>${out.lastRights}</b></div>` +
    `</div>` +
    `<button data-cmd="xiaomanWalk" class="primary">🎫 多年后：陪小满带着旧月票走回渡口</button>` +
    `<button data-cmd="tangXiaoman">▶ 近看阿棠递包窗口（15s 实机小景）</button>` +
    `<button data-cmd="bayCard">🖼 保存治港海报 · 分享只读海湾</button>` +
    `<button data-cmd="visit">重返街头 · 终章晨景</button>` +
    `<button data-cmd="epilogue">回看街头尾声</button>` +
    `<button data-cmd="result20" class="dark">回看第 20 周公投档案</button>` +
    `<button data-cmd="log">城市年鉴</button>` +
    `<button data-cmd="reset" class="dark">重玩本局</button>`
  );
}

export function buildXiaoManReturnWalk(c: City): Walk {
  const regime = c.act4?.regime ?? (c.final >= 0 ? c.final : 1);
  return {
    who: 2,
    day: Math.min(26, Math.max(20, c.log.length)),
    name: "小满",
    job:
      regime === 3
        ? "持旧月票穿行双网渡口"
        : regime === 0
          ? "从恒温湾返港看老街"
          : "带父亲的旧月票归港",
    area: 0,
    address: "临湾渡口 · 早班船栈桥",
    destination: "阿棠早点铺 · 旧街窗口",
    mode: "move",
    points: [
      [2.27, 5.61],
      [-0.68, 5.61],
      [-3.62, 5.61],
      [-3.62, -2.37],
      [-2.53, -2.37],
    ],
    length: Math.hypot(-0.68 - 2.27, 0) + Math.hypot(-3.62 + 0.68, 0) + Math.hypot(0, -2.37 - 5.61) + Math.hypot(-2.53 + 3.62, 0),
    start: 6.25,
    end: 8.25,
    kit: 1,
    returnLabel: "返回终章答卷",
    subLabel: "多年后 · 清晨 06:15 · 临湾渡口",
    isXiaoManReturn: true,
    initialPhase: 0.02,
  };
}

export function renderXiaoManMemoryOverlay(c: City, phase: number, activeVoiceId = -1): string {
  const u = Math.max(0, Math.min(1, phase / 0.46));
  const regime = c.act4?.regime ?? (c.final >= 0 ? c.final : 1);
  const lastLog = c.log.at(-1);
  const lastZhou = lastLog?.families?.[0];
  const lastStores = lastLog?.stores ?? 3;
  const hasPass = Boolean(c.act4?.passSubsidy || c.laws[8]);
  const hasRetrofit = Object.keys(c.evo?.retrofits ?? {}).length > 0;
  const hasPublicBp = (c.foundry?.publicBlueprints ?? 0) > 0;

  let step = 1;
  let loc = "临湾渡口 · 闸机前";
  let text = "";
  if (u < 0.25) {
    step = 1;
    loc = "① 临湾渡口 · 早班闸机";
    text = hasPass
      ? "“滴——”父亲那张磨毛的旧月票仍能刷开早班闸机，绿灯亮起，船班没有推迟。"
      : regime === 0
        ? "旧月票在蓝白闸机上停了两秒，屏幕闪出“纪念通票 · 人工通道”，守门员朝她点了点头。"
        : "铁皮闸机换过两轮漆，人工验票窗口还开着，检票员一眼认出老周的工号。";
  } else if (u < 0.55) {
    step = 2;
    loc = "② 旧港船坞 · 双网航标";
    text = hasPublicBp
      ? "船坞架上挂着当年的公开船体总图，几个年轻人正绕着新船壳对尺寸。"
      : hasRetrofit
        ? "当年加装二阶改造的站房与湿地上，海风吹过铭牌，旧港和东堤隔水对亮。"
        : "吊机还在清晨缓缓横移，海面上的反光把当年每一次取舍都留在岸边。";
  } else if (u < 0.8) {
    step = 3;
    loc = "③ 灯塔巷 · 老周的去向";
    text = lastZhou?.trained
      ? "转过灯塔巷，维修栈桥的工具箱还擦得发亮——老周当年领到的蓝工装，教会了下一代怎么手动复位。"
      : regime === 0
        ? "父亲留在恒温海湾睡到自然醒，小满替他拍下了旧港灯塔真正吹过来的咸海风。"
        : "灯塔巷的窗台上仍摆着一只纸袋折的兔子，墙上贴着老周当年留下的潮汐排班表。";
  } else {
    step = 4;
    loc = "④ 阿棠早点铺 · 旧街窗口";
    text =
      lastStores >= 3
        ? `蒸笼一掀，热气扑到镜片上。早餐街还亮着 ${lastStores} 盏灯，阿棠笑着把最后两只温热的兔子包递出窗口。`
        : "街口只剩几盏清晨的暖灯，小满买下热豆浆，站在旧招牌下等今天的第一班船靠岸。";
  }

  return (
    `<div id="xiaomanMemoryCard" class="xiaoman-memory-card" data-step="${step}">` +
    `<div class="xm-head">${householdAvatarPair(0)}<div><small>${loc} · 进度 ${Math.round(u * 100)}%</small><strong>多年后 · 小满归港</strong></div></div>` +
    `<p>${text}</p>` +
    `<div class="xm-actions">${renderAct4VoiceButton(2, activeVoiceId)}${step === 4 ? `<button type="button" data-cmd="tangXiaoman" class="voice-chip voice-chip-sm">▶ 阿棠窗口</button>` : ""}</div>` +
    `</div>`
  );
}
