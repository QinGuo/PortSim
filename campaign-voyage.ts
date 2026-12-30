import type { City } from "./society.ts";
import { avatarImg, type PortraitId } from "./portraits.ts";
import { renderUiIcon } from "./lot-icons.ts";

export type ConvoyPerkId =
  | "flagship_freighter"
  | "polar_heat_pump"
  | "mobius_mesh"
  | "coop_charter";

export interface ChapterDecreeSpec {
  chapter: number;
  id: string;
  name: string;
  cost: number;
  effectText: string;
  flavor: string;
}

export const CHAPTER_DECREES: readonly ChapterDecreeSpec[] = [
  {
    chapter: 0,
    id: "linwan_tide_berth",
    name: "潮汐抢泊令",
    cost: 15,
    effectText: "本周装运 +4 箱 · 产值 +25",
    flavor: "借母港高潮窗口双班引航，冲刺首批远洋交付。",
  },
  {
    chapter: 1,
    id: "beichen_waste_heat",
    name: "极夜余热并网",
    cost: 15,
    effectText: "本周供电 +6 电 · 科研 +5",
    flavor: "将冷却塔回热导入研究院与诊室，抵御北辰寒潮。",
  },
  {
    chapter: 2,
    id: "xinghe_open_shield",
    name: "开源主权护盾",
    cost: 15,
    effectText: "本周算力 +6 · 自主权 +8",
    flavor: "启用星河群岛去中心化镜像节点，反制竞价抽成。",
  },
  {
    chapter: 3,
    id: "qingsha_night_school",
    name: "暖瀑错峰夜校",
    cost: 15,
    effectText: "本周居民收入 +10 · 消费 +12",
    flavor: "错开文娱观影奖励时段，把补贴导回实操技工与老街。",
  },
];

export interface CampaignCarryover {
  completedChapters: number[];
  totalCargo: number;
  unlockedPerks: ConvoyPerkId[];
  activePerk: ConvoyPerkId | null;
  decreeWeek?: number;
}

export interface SandboxLabState {
  freeBuild: boolean;
  weatherOverride: "none" | "storm" | "flood" | "dry" | "hot";
  strikeTest: boolean;
}

export interface CampaignChapterMeta {
  chapter: number;
  cityName: string;
  subtitle: string;
  envoy: string;
  avatar: PortraitId;
  brief: string;
  seaTintHex: number;
  mistHex: number;
  perkId: ConvoyPerkId;
  perkName: string;
  perkDesc: string;
}

export const CAMPAIGN_STORAGE_KEY = "portsim-campaign-fleet-v1";

export const CAMPAIGN_CHAPTER_META: readonly CampaignChapterMeta[] = [
  {
    chapter: 0,
    cityName: "临湾市",
    subtitle: "第一章 · 母港大潮",
    envoy: "老周 · 临湾港务代表",
    avatar: "zhou",
    brief: "守住母港第一条航线，10 周内累计装运 130 箱，为跨海远航备好船队。",
    seaTintHex: 0xffffff,
    mistHex: 0xd9e8f0,
    perkId: "flagship_freighter",
    perkName: "临湾旗舰货轮",
    perkDesc: "后续章节每周货运 +2 箱，产值 +10",
  },
  {
    chapter: 1,
    cityName: "北辰城",
    subtitle: "第二章 · 极夜余热",
    envoy: "林岚 · 北辰值班理事",
    avatar: "lin",
    brief: "极夜寒潮压缩供电。把研究院与独立电网的余热串起来，10 周内累计科研 45。",
    seaTintHex: 0x9ec9ee,
    mistHex: 0xbdd6ec,
    perkId: "polar_heat_pump",
    perkName: "极夜余热泵组",
    perkDesc: "后续章节每周供电 +4 · 科研 +2",
  },
  {
    chapter: 2,
    cityName: "星河洲",
    subtitle: "第三章 · 莫比乌斯竞价",
    envoy: "小满 · 开源合作社",
    avatar: "xiaoman",
    brief: "群岛算力平台轮番抽成。以《数据授权》与本地备份护住主权，期末自主权 ≥80。",
    seaTintHex: 0x8be2d8,
    mistHex: 0xbde8e4,
    perkId: "mobius_mesh",
    perkName: "星河网状算力",
    perkDesc: "后续章节每周算力 +6 · 自主权 +4",
  },
  {
    chapter: 3,
    cityName: "晴沙港",
    subtitle: "第四章 · 暖瀑与时间",
    envoy: "阿棠 · 晴沙早市联盟",
    avatar: "tang",
    brief: "暖色海岸补贴保住了租金，却抽空了维修实操班。期末居民收入 ≥90，完成四城通航。",
    seaTintHex: 0xf7cfa0,
    mistHex: 0xf3dcc2,
    perkId: "coop_charter",
    perkName: "晴沙共富宪章",
    perkDesc: "后续章节每周消费 +8 · 收入/工资 +5",
  },
];

// Exact same 5-slot tuple structure as society.ts `events`, unique to sister cities (ch 1..3).
export const CAMPAIGN_CHAPTER_EVENTS: Record<
  number,
  readonly [string, string, string, string, string][]
> = {
  1: [
    [
      "极夜首班破冰渡轮",
      "北辰港湾结薄冰，夜诊医护与外岛患者挤在甲板上。",
      "加派破冰补贴 · 付 4",
      "削减夜渡 · 医疗可及性下降",
      "交通算力融冰调度 · 需交通算力 4",
    ],
    [
      "跨海余热阀卡死四十分钟",
      "十二座冷却塔同时回冷，诊室和极地机房抢同一股蒸汽。",
      "优先保诊室 · 本周少运 3 箱",
      "优先保机房 · 健康下降",
      "本地热网切换 · 需医院邻站或离线模型",
    ],
    [
      "冰原上的联名信",
      "大量自动值班终端提交同一模板，要求废除人工复核。",
      "逐户暖屋复核 · 付 25",
      "按终端合并 · 丢失居民声音",
      "独立审计核验 · 需审计",
    ],
    [
      "冻裂的急停手柄",
      "极夜大风导致远端停机信号滞后，老工程师坚持现场挂锁。",
      "人工接管手柄 · 付 30，少运 2 箱",
      "维持云端联锁 · 依赖加深",
      "独立电网安全隔离 · 需独立电网与审计/演练",
    ],
    [
      "不愿离开暖气的学徒",
      "余热补贴优厚，年轻技工却从没在寒夜里手动拉过一次闸。",
      "极夜实训补贴 · 付 30，新增岗位",
      "放任线上学习 · 创新微增",
      "工学交替值班 · 需大学和工坊/工厂",
    ],
  ],
  2: [
    [
      "莫比乌斯竞价潮",
      "星河洲主塔凌晨抬高算力拍卖底价，小作坊抢不到入门份额。",
      "补贴本地渡口席位 · 付 4",
      "随行就市 · 医疗与民生受挤压",
      "交通与公共配额错峰 · 需交通算力 4",
    ],
    [
      "主塔切流四十分钟",
      "洲际光缆突发丢包，远程订单和社区门诊同时断连。",
      "优先门诊 · 本周少运 3 箱",
      "优先订单 · 健康下降",
      "本地离线节点接管 · 需医院邻站或离线模型",
    ],
    [
      "十万份竞价授权书",
      "平台默认勾选了“一键代签退出放弃函”，引发街坊争论。",
      "人工复核授权 · 付 25",
      "默认生效 · 自主权受损",
      "独立审计清查 · 需审计",
    ],
    [
      "锁死的导出端口",
      "三名学徒想迁走船体图纸，却发现订单客户关系被锁在云端。",
      "人工转接端口 · 付 30，少运 2 箱",
      "续签独家绑定 · 依赖加深",
      "合规安全迁移 · 需独立电网与审计/演练",
    ],
    [
      "借算力长大的新一代",
      "没有开源母机与本地工位，星河洲青年只能做单页接单员。",
      "建合作实训坞 · 付 30，新增岗位",
      "延续平台接单 · 创新增加",
      "大学工坊联合孵化 · 需大学和工坊/工厂",
    ],
  ],
  3: [
    [
      "暖瀑补贴早班船",
      "观影券双倍发放撞上早班通勤，码头候船厅排起长队。",
      "增开补贴渡班 · 付 4",
      "压缩船次 · 老年复诊不便",
      "交通算力动态分流 · 需交通算力 4",
    ],
    [
      "落日静音四十分钟",
      "晴沙娱乐主网负载过高，沿海诊所与冷链码头同时降频。",
      "优先医院冷链 · 本周少运 3 箱",
      "优先港务订单 · 健康下降",
      "本地微站切换 · 需医院邻站或离线模型",
    ],
    [
      "千篇一律的好评",
      "补贴发放与好评绑定，街区真实的租金投诉被淹没。",
      "逐户匿名核访 · 付 25",
      "采纳好评均值 · 失去监督",
      "独立审计还原 · 需审计",
    ],
    [
      "停不下来的奖励瀑布",
      "暂停券发放通知已下达，消费塔却多派发了十一分钟补贴。",
      "人工切断派发 · 付 30，少运 2 箱",
      "顺延奖励周期 · 依赖加深",
      "独立电网止损切换 · 需独立电网与审计/演练",
    ],
    [
      "不必上班的晴沙港",
      "租金与早饭全有兜底，但再也没人愿意学修那座老水泵。",
      "带薪实操夜校 · 付 30，新增岗位",
      "支持自由文娱 · 社区创新增加",
      "校厂共建轮岗 · 需大学和工坊/工厂",
    ],
  ],
};

export function campaignEventsFor(c: City) {
  return c.mode === 3 && CAMPAIGN_CHAPTER_EVENTS[c.chapter]
    ? CAMPAIGN_CHAPTER_EVENTS[c.chapter]
    : null;
}

export function defaultSandboxLab(): SandboxLabState {
  return {
    freeBuild: false,
    weatherOverride: "none",
    strikeTest: false,
  };
}

export function isSandboxLabUntouched(lab?: SandboxLabState): boolean {
  if (!lab) return true;
  return !lab.freeBuild && lab.weatherOverride === "none" && !lab.strikeTest;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadCampaignCarryover(
  storage: Storage | null = defaultStorage(),
): CampaignCarryover | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || !Array.isArray(p.completedChapters)) return null;
    return {
      completedChapters: p.completedChapters,
      totalCargo: Number(p.totalCargo) || 0,
      unlockedPerks: Array.isArray(p.unlockedPerks) ? p.unlockedPerks : [],
      activePerk: p.activePerk ?? null,
    };
  } catch {
    return null;
  }
}

export function recordCampaignChapterWin(
  c: City,
  storage: Storage | null = defaultStorage(),
): CampaignCarryover {
  const prev = c.campaign ?? loadCampaignCarryover(storage) ?? {
    completedChapters: [],
    totalCargo: 0,
    unlockedPerks: [],
    activePerk: null,
  };
  const chMeta = CAMPAIGN_CHAPTER_META[c.chapter];
  const chapterCargo = c.log.reduce((sum, row) => sum + row.cargo, 0);
  const completedChapters = Array.from(
    new Set([...prev.completedChapters, c.chapter]),
  ).sort((a, b) => a - b);
  const unlockedPerks = chMeta
    ? Array.from(new Set([...prev.unlockedPerks, chMeta.perkId]))
    : prev.unlockedPerks;
  const next: CampaignCarryover = {
    completedChapters,
    totalCargo: prev.totalCargo + chapterCargo,
    unlockedPerks,
    activePerk: chMeta?.perkId ?? prev.activePerk,
  };
  if (storage) {
    try {
      storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function clearCampaignCarryover(
  storage: Storage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(CAMPAIGN_STORAGE_KEY);
  } catch {}
}

export function chapterDecreeFor(c: City): ChapterDecreeSpec | null {
  if (c.mode !== 3) return null;
  return CHAPTER_DECREES[c.chapter] ?? CHAPTER_DECREES[0];
}

export function triggerChapterDecree(c: City): City {
  const spec = chapterDecreeFor(c);
  if (!spec || c.cash < spec.cost) return c;
  if (c.campaign?.decreeWeek === c.day) return c;
  const prev: CampaignCarryover = c.campaign ?? {
    completedChapters: [],
    totalCargo: 0,
    unlockedPerks: [],
    activePerk: null,
  };
  return {
    ...c,
    cash: c.cash - spec.cost,
    campaign: { ...prev, decreeWeek: c.day },
  };
}

export function renderChapterDecreeCard(c: City): string {
  const spec = chapterDecreeFor(c);
  if (!spec) return "";
  const active = c.campaign?.decreeWeek === c.day;
  const cantAfford = !active && c.cash < spec.cost;
  return (
    `<div class="chapter-decree-card${active ? " is-active" : ""}">` +
    `<div class="cdc-head">${renderUiIcon("decree", "ui-ico")}<b>本章专属法令 · ${spec.name}</b><em>${spec.cost} 资</em></div>` +
    `<small>${spec.flavor}</small>` +
    `<div class="cdc-foot"><span>${spec.effectText}</span>` +
    `<button type="button" data-cmd="chapterDecree" class="${active ? "dark" : "primary"}" ${active || cantAfford ? "disabled" : ""}>${active ? "✓ 本周已签发" : cantAfford ? "资金不足" : "签发本章法令"}</button>` +
    `</div></div>`
  );
}

export function evaluateCampaignCarryoverDelta(c: City): {
  cargo: number;
  output: number;
  watts: number;
  science: number;
  capacity: number;
  rights: number;
  spending: number;
  wages: number;
} {
  const res = {
    cargo: 0,
    output: 0,
    watts: 0,
    science: 0,
    capacity: 0,
    rights: 0,
    spending: 0,
    wages: 0,
  };
  if (c.mode !== 3) return res;
  switch (c.campaign?.activePerk) {
    case "flagship_freighter":
      res.cargo += 2;
      res.output += 10;
      break;
    case "polar_heat_pump":
      res.watts += 4;
      res.science += 2;
      break;
    case "mobius_mesh":
      res.capacity += 6;
      res.rights += 4;
      break;
    case "coop_charter":
      res.spending += 8;
      res.wages += 5;
      break;
  }
  if (c.campaign?.decreeWeek === c.day) {
    if (c.chapter === 0) {
      res.cargo += 4;
      res.output += 25;
    } else if (c.chapter === 1) {
      res.watts += 6;
      res.science += 5;
    } else if (c.chapter === 2) {
      res.capacity += 6;
      res.rights += 8;
    } else if (c.chapter === 3) {
      res.wages += 10;
      res.spending += 12;
    }
  }
  return res;
}

export function renderCampaignVoyageStrip(c: City): string {
  if (c.mode !== 3) return "";
  const doneSet = new Set(c.campaign?.completedChapters ?? []);
  const activePerk = c.campaign?.activePerk ?? null;
  const unlocked = c.campaign?.unlockedPerks ?? [];
  const meta = CAMPAIGN_CHAPTER_META[c.chapter] ?? CAMPAIGN_CHAPTER_META[0];
  return (
    `<div class="campaign-voyage">` +
    `<div class="cv-head"><strong>🧭 四城远航航线</strong><span>累计远航 ${c.campaign?.totalCargo ?? 0} 箱</span></div>` +
    `<div class="cv-steps">` +
    CAMPAIGN_CHAPTER_META.map((ch) => {
      const cls =
        ch.chapter === c.chapter
          ? " active"
          : doneSet.has(ch.chapter)
            ? " done"
            : "";
      return `<span class="cv-node${cls}">${doneSet.has(ch.chapter) ? "✓ " : ""}${ch.cityName}</span>`;
    }).join('<i class="cv-arrow">→</i>') +
    `</div>` +
    `<div class="cv-envoy">${avatarImg(meta.avatar, "avatar avatar-sm")}<div><b>${meta.envoy}</b><small>${meta.brief}</small></div></div>` +
    (unlocked.length > 0 && c.day === 1
      ? `<div class="cv-perks"><small>选择随船舰队传承（每章可启 1 项）：</small><div class="cv-perk-row">` +
        unlocked
          .map((pid) => {
            const pm = CAMPAIGN_CHAPTER_META.find((m) => m.perkId === pid);
            if (!pm) return "";
            const on = activePerk === pid;
            return `<button type="button" data-cmd="pickConvoy" data-arg="${pid}" class="${on ? "dark" : ""}">${on ? "✓ " : ""}${pm.perkName}<small>${pm.perkDesc}</small></button>`;
          })
          .join("") +
        `</div></div>`
      : "") +
    `</div>`
  );
}

export function applySandboxPreset(
  c: City,
  preset: "garden_commons" | "blacklight_megaport" | "clear_ward",
  area: number,
): City {
  if (c.mode !== 4) return c;
  const grid = c.grid.slice();
  const off = c.off.slice();
  const base = area * 12;
  const buildable = [0, 2, 4, 5, 6, 7, 9, 11];
  const retrofits = { ...(c.evo?.retrofits ?? {}) };

  if (preset === "clear_ward") {
    for (let i = 0; i < 12; i++) {
      grid[base + i] = -1;
      off[base + i] = false;
      delete retrofits[base + i];
    }
    grid[base + 1] = -1;
    grid[base + 3] = -1;
    grid[base + 8] = -1;
    grid[base + 10] = -1;
  } else if (preset === "garden_commons") {
    const map: Record<number, number> = {
      0: 4, // 大学
      2: 7, // 公园
      3: 3, // 独立电网
      4: 8, // 住宅
      5: 5, // 医院
      6: 9, // 合作社
      7: 13, // 供销社
      9: 1, // 集市
      11: 12, // 创意楼
    };
    for (const [local, kind] of Object.entries(map)) {
      const idx = base + Number(local);
      grid[idx] = kind;
      off[idx] = false;
    }
    retrofits[base + 2] = "park_wetland";
    retrofits[base + 4] = "home_arcade";
  } else {
    // blacklight_megaport
    const map: Record<number, number> = {
      0: 0,
      2: 10,
      3: 3,
      4: 0,
      5: 0,
      6: 0,
      7: 11,
      9: 6,
      10: 2,
      11: 11,
    };
    for (const [local, kind] of Object.entries(map)) {
      const idx = base + Number(local);
      grid[idx] = kind;
      off[idx] = false;
    }
    retrofits[base + 6] = "station_liquid";
    retrofits[base + 3] = "grid_micro";
  }
  void buildable;
  return {
    ...c,
    grid,
    off,
    evo: {
      retrofits,
      lastRetrofitDay: 0,
      relocations: c.evo?.relocations ?? 0,
      lastRedevelopDay: 0,
    },
    cash: Math.max(c.cash, 2400),
    used: -1,
  };
}

export function renderSandboxWorkshopPanel(c: City, area: number): string {
  if (c.mode !== 4) return "";
  const lab = c.sandboxLab ?? defaultSandboxLab();
  const weatherBtns: [SandboxLabState["weatherOverride"], string][] = [
    ["none", "晴朗"],
    ["storm", "台风"],
    ["flood", "洪水"],
    ["dry", "干旱"],
    ["hot", "过热"],
  ];
  return (
    `<div class="sandbox-lab">` +
    `<div class="dock-subhead">🧪 沙盒造景与压力测试工坊</div>` +
    `<div class="sl-row">` +
    `<button type="button" data-cmd="sbFreeBuild" class="${lab.freeBuild ? "dark" : "primary"}">${lab.freeBuild ? "✓ 无限同周建造：开" : "○ 无限同周建造：关"}</button>` +
    `<button type="button" data-cmd="sbAllLaws">一键全法典</button>` +
    `</div>` +
    `<div class="dock-subhead">手动天气演练（实时联动 3D 与数值）</div>` +
    `<div class="sl-weather">` +
    weatherBtns
      .map(
        ([val, label]) =>
          `<button type="button" data-cmd="sbWeather" data-arg="${val}" class="${lab.weatherOverride === val ? "dark" : ""}">${label}</button>`,
      )
      .join("") +
    `</div>` +
    `<div class="dock-subhead">本区一键造景模板（当前：${["旧港", "学园湾", "南岸", "东堤"][area] ?? "旧港"}）</div>` +
    `<div class="sl-presets">` +
    `<button type="button" data-cmd="sbPreset" data-arg="garden_commons">🌿 烟火花园社区</button>` +
    `<button type="button" data-cmd="sbPreset" data-arg="blacklight_megaport">🤖 智算黑灯巨港</button>` +
    `<button type="button" data-cmd="sbClearWard" class="deny">🧹 清空当前港区</button>` +
    `</div></div>`
  );
}
