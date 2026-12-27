import { cost, names, read, techs, type State } from "./game.ts";
import { evaluateFoundryDelta } from "./foundry.ts";
import { evaluateLegacyDelta } from "./legacy.ts";
import { benefit, site } from "./sites.ts";
import {
  acts,
  areas,
  blocks,
  cities,
  economy,
  incident,
  sectors,
  type City,
} from "./society.ts";
import { voices } from "./council.ts";

const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const row = (a: string, b: string) =>
  `<div class="row"><span>${a}</span><b>${b}</b></div>`;

const powerDeltaForBlock = (k: number, hasEffChip: boolean): number => {
  if (k === 3) return 14;
  if (k === 0) return -(6 - (hasEffChip ? 2 : 0));
  if (k === 1 || k === 4 || k === 12) return -2;
  if (k === 5) return -3;
  if (k === 6 || k === 13) return -1;
  if (k === 10 || k === 11) return -4;
  return 0;
};

const blockCostBadge = (k: number, c: City): string => {
  const eff = c.tech.includes(2);
  const wind = c.tech.includes(8);
  if (k === 3) return `+${14 + (wind ? 8 : 0)}电`;
  if (k === 0) return `−${6 - (eff ? 2 : 0)}电 +12算`;
  if (k === 2) return "耗8算力";
  if (k === 10 || k === 11) return "−4电";
  if (k === 5) return "−3电";
  if (k === 1 || k === 4 || k === 12) return "−2电";
  if (k === 6 || k === 13) return "−1电";
  return "无耗电";
};

export interface FacilityMatrixOptions {
  compact?: boolean;
  offCmdPrefix?: string;
  resumeCmd?: string;
  showJump?: boolean;
}

export function renderAllWardsFacilityMatrix(
  c: City,
  opts: FacilityMatrixOptions = {},
): string {
  const r = economy(c);
  const offCmd = opts.offCmdPrefix ?? "off";
  const resumeCmd = opts.resumeCmd ?? "resumeAll";
  const showJump = opts.showJump !== false;
  const pausedCount = c.grid.filter((k, i) => k >= 0 && c.off[i]).length;

  const summary =
    `<div class="facility-summary-bar">` +
    `<span>余电 <b class="${r.watts < 0 ? "warn" : ""}">${r.watts}</b></span>` +
    `<span>算力 <b class="${r.remaining < 0 ? "warn" : ""}">${r.remaining}</b></span>` +
    `<span>装运 <b>${r.cargo}箱</b></span>` +
    `<span>留灯 <b>${r.stores}店</b></span>` +
    `</div>` +
    (pausedCount > 0
      ? `<button type="button" class="primary facility-resume-all" data-cmd="${resumeCmd}">↺ 一键恢复全部停机 (${pausedCount})</button>`
      : "");

  const wardGroups = areas
    .map((areaName, aIdx) => {
      const items: string[] = [];
      for (let local = 0; local < 12; local++) {
        const i = aIdx * 12 + local;
        const k = c.grid[i];
        if (k < 0) continue;
        const paused = c.off[i];
        const z = site(i);
        const extra = paused ? null : benefit(i, k, r.heat);
        const tag = z && extra?.label ? ` · ${extra.label}` : "";
        const statusChip =
          k === 2 && !paused
            ? r.active[i]
              ? `<em class="fac-chip ok">在运</em>`
              : `<em class="fac-chip warn">待机</em>`
            : paused
              ? `<em class="fac-chip paused">已停</em>`
              : "";
        items.push(
          `<div class="facility-row${paused ? " is-paused" : ""}">` +
            `<div class="facility-meta">` +
            `<b>#${local + 1} ${blocks[k]}</b>` +
            `<small>${blockCostBadge(k, c)}${tag}</small>` +
            statusChip +
            `</div>` +
            `<div class="facility-actions">` +
            (showJump
              ? `<button type="button" class="fac-jump" data-cmd="jumpLot${i}" aria-label="跳转至${areaName} ${local + 1} 号地">⌖</button>`
              : "") +
            `<button type="button" class="fac-toggle${paused ? " primary" : ""}" data-cmd="${offCmd}${i}">${paused ? "恢复" : "暂停"}</button>` +
            `</div>` +
            `</div>`,
        );
      }
      if (!items.length) return "";
      const nightBadge = c.lost[aIdx]
        ? `<small class="ward-night off">已撤夜班</small>`
        : `<small class="ward-night on">夜班在岗</small>`;
      return (
        `<div class="ward-group${opts.compact ? " compact" : ""}">` +
        `<div class="ward-group-head"><span>${areaName}（${items.length} 座）</span>${nightBadge}</div>` +
        items.join("") +
        `</div>`
      );
    })
    .filter(Boolean)
    .join("");

  return (
    `<div class="ward-matrix${opts.compact ? " is-compact" : ""}">` +
    summary +
    (wardGroups ||
      `<p class="facility-empty">尚未建成可调度设施。先在地图空地建设算力站或独立电网。</p>`) +
    `</div>`
  );
}

export function renderPrologueStatModal(
  s: State,
  statIdx: number,
  target = 82,
): string {
  const r = read(s);
  const on = (k: number) => s.sites[k] >= 0 && !s.off[k];
  const stCost = s.tech === 2 ? 8 : 12;
  const header = `<small>临湾港的六周　/　指标明细</small>`;

  if (statIdx === 0) {
    return (
      `${header}<h2>● 资金与建设预算</h2>` +
      `<div class="stat-breakdown">` +
      row("当前可用资金", String(s.cash)) +
      row("每周固定拨款", "+40") +
      row("货运与拨款关系", "运货冲 82 箱目标；资金每周固定 +40") +
      row("本周已安排建设", s.action >= 0 ? names[s.action] : "尚未施工") +
      row("本周剩余预计", s.action >= 0 ? `${s.cash} → ${s.cash + 40}` : `${s.cash} → ${s.cash + 40}`) +
      `</div>` +
      `<p>设施建价：算力站 ${cost(0, 6)}（双邻接 9 号地 220）、集市 80、无人码头 120、电站升级 100。周结前撤销全额退费。</p>`
    );
  }
  if (statIdx === 1) {
    const controls = [0, 1]
      .filter((k) => s.sites[k] >= 0)
      .map(
        (k) =>
          `<div class="facility-row${s.off[k] ? " is-paused" : ""}">` +
          `<div class="facility-meta"><b>${names[k]}</b><small>${k === 0 ? stCost : 4} 电</small></div>` +
          `<button type="button" class="fac-toggle${s.off[k] ? " primary" : ""}" data-id="o${k}">${s.off[k] ? "恢复" : "暂停"}</button>` +
          `</div>`,
      )
      .join("");
    return (
      `${header}<h2>ϟ 余电供需明细</h2>` +
      `<div class="stat-breakdown">` +
      row("基础电网供电", "+20") +
      (s.sites[3] >= 0 ? row("电站升级", "+12") : "") +
      (s.day === 4 ? row("第 4 周热浪降载", "−12") : "") +
      (on(0) ? row("边缘算力站" + (s.tech === 2 ? "（节能冷却）" : ""), `−${stCost}`) : "") +
      (on(1) ? row("街区集市", "−4") : "") +
      row("当前净余电", r.watts < 0 ? `<span class="warn">${r.watts}</span>` : String(r.watts)) +
      `</div>` +
      (controls ? `<div class="ward-matrix is-compact">${controls}</div>` : `<p>建成算力站或集市后，可直接在此启停调节余电。</p>`) +
      `<p>第 4 周热浪会减少 12 供电；余电为负时须先暂停耗电设施才能周结。</p>`
    );
  }
  if (statIdx === 2) {
    const controls = [0, 2, 3]
      .filter((k) => (k === 3 ? s.tech === 0 || s.tech === 1 : s.sites[k] >= 0))
      .map(
        (k) =>
          `<div class="facility-row${s.off[k] ? " is-paused" : ""}">` +
          `<div class="facility-meta"><b>${k === 3 ? techs[s.tech] : names[k]}</b><small>${k === 0 ? "+12 算力" : k === 2 ? "−8 算力" : "−4 算力"}</small></div>` +
          `<button type="button" class="fac-toggle${s.off[k] ? " primary" : ""}" data-id="o${k}">${s.off[k] ? "恢复" : "暂停"}</button>` +
          `</div>`,
      )
      .join("");
    return (
      `${header}<h2>▣ 算力供需明细</h2>` +
      `<div class="stat-breakdown">` +
      (on(0) ? row("边缘算力站", "+12") : row("算力供给", "0")) +
      (on(2) ? row("无人码头", "−8") : "") +
      (s.tech >= 0 && s.tech < 2 && !s.off[3] ? row(techs[s.tech], "−4") : "") +
      row("当前空闲算力", r.cpu < 0 ? `<span class="warn">${r.cpu}</span>` : String(r.cpu)) +
      `</div>` +
      (controls ? `<div class="ward-matrix is-compact">${controls}</div>` : `<p>先在空地建设边缘算力站（推荐港边 6 号地）即可获得 12 算力。</p>`) +
      `<p>无人码头需 8 空闲算力；智能排泊与社区团购各占 4 算力。</p>`
    );
  }
  return (
    `${header}<h2>♥ 民意与民生留灯（就业晴雨表）</h2>` +
    `<div class="stat-breakdown">` +
    row("当前民意", r.mood + "%") +
    row("营业早餐铺", `${r.stores} / 3 家`) +
    row("累计装运", `${s.total} / ${target} 箱`) +
    row("本周装运速度", `+${r.cargo} 箱/周`) +
    row("旧港夜班就业", s.lost ? "已裁撤夜班（停机也不恢复）" : r.lost ? "周结将撤班（现在可停机）" : "夜班工人在岗（撑起早市客流）") +
    `</div>` +
    `<p>过关底线：第 6 周结项累计运满 ${target} 箱，且保住至少 3 家亮灯老店（无人码头裁撤夜班会关停 2 家店，需靠住宅旁建集市或社区团购托住街坊生计）。</p>`
  );
}

export function renderStandardStatModal(c: City, statIdx: number): string {
  const r = economy(c);
  const t = (i: number) => Number(c.tech.includes(i));
  const d = c.decisions;
  const header = `<small>二十周标准局　/　指标明细</small>`;
  const g = c.grid.map((k, i) => (c.off[i] ? -1 : k));
  const count = (k: number) => g.filter((x) => x === k).length;
  const offline = incident(c) === 1;
  const service = (i: number) =>
    !offline ? Number(c.contracts[i] > 0) : Number(c.contracts[i] === 2);
  const cloud = Math.max(0, service(1) * 16 - (c.laws[6] ? 4 : 0));
  const baseWatts =
    22 -
    r.hazard.grid +
    r.terrain.power +
    count(3) * (14 + 8 * t(8)) -
    (r.heat ? 12 : 0) -
    count(0) * (6 - 2 * t(2)) -
    count(1) * 2 -
    count(4) * 2 -
    count(5) * 3 -
    count(6) -
    count(10) * 4 -
    count(11) * 4 -
    count(12) * 2 -
    count(13) -
    t(4) * 2 -
    (r.allocation[1] >= 12 ? t(3) * 2 : 0);
  const fd = evaluateFoundryDelta(c, {
    watts: baseWatts,
    offline,
    local: r.local,
    islands: count(3),
    workshops: count(6),
    labs: count(10),
    stations: count(0),
    hasDrill: !!t(11) || c.laws[9],
    hasExitLaw: c.laws[8],
    hasDataLaw: c.laws[6],
  });
  const ld = evaluateLegacyDelta(c, count(0));
  const fees = c.contracts.reduce(
    (acc, n, i) => acc + (n ? [6, 6, 4][i] + (n === 2 ? 6 : 0) : 0),
    0,
  );
  const lawFee = c.laws.reduce(
    (acc, x, i) => acc + (x ? [0, 18, 12, 0, 0, 0, 0, 6, 5, 8][i] : 0),
    0,
  );
  const techFee = 4 * t(1) + 4 * t(5) + 3 * t(9) + 5 * t(11);

  if (statIdx === 0) {
    return (
      `${header}<h2>● 资金与周收支明细</h2>` +
      `<div class="stat-breakdown">` +
      row("本周货运 → 港务总产值", `${r.cargo} 箱 → 产值 ${r.output}`) +
      row("产值分配（工资 / 利润）", `工资 ${r.wages} · 企业利润 ${r.profit}`) +
      row("当前资金", String(c.cash)) +
      row("本周财政净额", signed(r.budget)) +
      row("周结基础拨款", "+42") +
      row("企业税收", signed(r.tax)) +
      row("早餐铺商税", signed(r.stores * 2)) +
      row("科研转化", signed(Math.floor(r.science / 3))) +
      (fees ? row("三城协定周费", `−${fees}`) : "") +
      (lawFee ? row("市政法典支出", `−${lawFee}`) : "") +
      (techFee ? row("科技维护费", `−${techFee}`) : "") +
      (d[0] === 0 ? row("早班渡轮补贴", "−4") : "") +
      (fd.budget ? row("工坊与试船调整", signed(fd.budget)) : "") +
      (ld.budget ? row("传承义务", signed(ld.budget)) : "") +
      `</div>` +
      `<div class="pairs">` +
      `<button type="button" data-cmd="ledger">完整经济循环</button>` +
      `<button type="button" data-cmd="laws">调整市政法典</button>` +
      `</div>`
    );
  }

  if (statIdx === 1) {
    const pausedCount = c.grid.filter((k, i) => k >= 0 && c.off[i]).length;
    const consumers: string[] = [];
    for (let i = 0; i < c.grid.length; i++) {
      const k = c.grid[i];
      if (k < 0) continue;
      const dW = powerDeltaForBlock(k, !!t(2));
      if (dW === 0 && k !== 3) continue;
      const paused = c.off[i];
      consumers.push(
        `<div class="facility-row${paused ? " is-paused" : ""}">` +
          `<div class="facility-meta"><b>${areas[Math.floor(i / 12)]} #${(i % 12) + 1} ${blocks[k]}</b><small>${blockCostBadge(k, c)}</small></div>` +
          `<button type="button" class="fac-toggle${paused ? " primary" : ""}" data-cmd="statOff${i}">${paused ? "恢复" : "暂停"}</button>` +
          `</div>`,
      );
    }
    return (
      `${header}<h2>ϟ 余电供需明细与一键启停</h2>` +
      `<div class="stat-breakdown">` +
      row("基础电网供电", "+22") +
      (count(3) ? row(`独立电网（${count(3)} 座）`, `+${count(3) * (14 + 8 * t(8))}`) : "") +
      (r.terrain.power ? row("地形节能与冷却", signed(r.terrain.power)) : "") +
      (r.heat ? row("用电高峰（第4/13周）", "−12") : "") +
      (r.hazard.grid ? row("灾害电网损失", `−${r.hazard.grid}`) : "") +
      (count(0) ? row(`算力站（${count(0)} 座）`, `−${count(0) * (6 - 2 * t(2))}`) : "") +
      (count(1) + count(4) + count(12)
        ? row("集市/大学/创意楼", `−${(count(1) + count(4) + count(12)) * 2}`)
        : "") +
      (count(5) ? row("医院", `−${count(5) * 3}`) : "") +
      (count(10) + count(11)
        ? row("研究院/工厂", `−${(count(10) + count(11)) * 4}`)
        : "") +
      (count(6) + count(13)
        ? row("工坊/供销社", `−${count(6) + count(13)}`)
        : "") +
      (t(4) ? row("认知辅助", "−2") : "") +
      (r.allocation[1] >= 12 && t(3) ? row("自动实验室满载", "−2") : "") +
      (fd.watts ? row("开厂与独家调度", signed(fd.watts)) : "") +
      (ld.watts ? row("跨季传承电网", signed(ld.watts)) : "") +
      row("当前净余电", r.watts < 0 ? `<span class="warn">${r.watts}</span>` : String(r.watts)) +
      `</div>` +
      `<div class="ward-matrix is-compact">` +
      (pausedCount > 0
        ? `<button type="button" class="primary facility-resume-all" data-cmd="statResumeAll">↺ 一键恢复全部停机 (${pausedCount})</button>`
        : "") +
      (consumers.join("") || `<p class="facility-empty">尚未建造耗电或发电设施。</p>`) +
      `</div>`
    );
  }

  if (statIdx === 2) {
    const computeNodes: string[] = [];
    for (let i = 0; i < c.grid.length; i++) {
      const k = c.grid[i];
      if (k !== 0 && k !== 2 && k !== 11) continue;
      const paused = c.off[i];
      computeNodes.push(
        `<div class="facility-row${paused ? " is-paused" : ""}">` +
          `<div class="facility-meta"><b>${areas[Math.floor(i / 12)]} #${(i % 12) + 1} ${blocks[k]}</b><small>${blockCostBadge(k, c)}</small></div>` +
          `<button type="button" class="fac-toggle${paused ? " primary" : ""}" data-cmd="statOff${i}">${paused ? "恢复" : "暂停"}</button>` +
          `</div>`,
      );
    }
    return (
      `${header}<h2>▣ 算力供需明细与配额总览</h2>` +
      `<div class="stat-breakdown">` +
      (count(0) ? row(`算力站（${count(0)} 座）`, `+${count(0) * 12}`) : "") +
      (r.clusters.length ? row("三站集群协同", `+${r.clusters.length * 3}`) : "") +
      (cloud ? row("星河洲公共云", `+${cloud}`) : "") +
      (offline && t(5) ? row("离线模型保底", "+6") : "") +
      (r.hazard.capacity ? row("高温过热折损", `−${r.hazard.capacity}`) : "") +
      row("全城总算力", String(r.capacity)) +
      row(
        "已分配（六领域）",
        sectors.map((n, i) => (r.allocation[i] ? `${n}${r.allocation[i]}` : "")).filter(Boolean).join(" · ") || "0",
      ) +
      row("当前空闲算力", r.remaining < 0 ? `<span class="warn">${r.remaining}</span>` : String(r.remaining)) +
      row("本周科研产出", `${r.science}（每 3 点转 +1 周财政 · 降技术阶层托管票）`) +
      `</div>` +
      (computeNodes.length
        ? `<div class="ward-matrix is-compact">${computeNodes.join("")}</div>`
        : `<p>尚未建造算力站或无人港。</p>`) +
      `<button type="button" class="primary" data-cmd="dispatch">打开算力配额与 AI 委托</button>`
    );
  }

  const actions = voices(c).map((v) => v.strike);
  const retired = r.absent.filter(Boolean).length;
  return (
    `${header}<h2>♥ 民意、就业与老街留灯明细</h2>` +
    `<div class="stat-breakdown">` +
    row("基础民意", "45") +
    row("营业早餐铺", `+${r.stores * 4}（${r.stores} 家）`) +
    row("居民收入影响", signed(Math.round((r.income - 60) * 0.22))) +
    row("公共医疗影响", signed(Math.round((r.care - 48) * 0.3))) +
    (r.terrain.mood ? row("山海地形加成", signed(r.terrain.mood)) : "") +
    (r.hazard.mood ? row("灾害影响", `−${r.hazard.mood}`) : "") +
    (count(7) ? row(`公园（${count(7)} 座）`, `+${count(7) * 3}`) : "") +
    (r.allocation[5] ? row("文娱算力", `+${r.allocation[5] * (1 + t(10))}`) : "") +
    (c.laws[4] ? row("四天工作制", "+5") : "") +
    (d[0] === 1 ? row("取消早班渡轮", "−5") : "") +
    row("当前民意（限 0–100）", r.mood + "%") +
    `</div>` +
    `<div class="stat-breakdown">` +
    row("全城在岗就业", `${r.jobs} 人（基数 80${retired ? ` · 已撤夜班 ${retired} 区` : ""}）`) +
    row("居民收入 → 街区消费", `收入 ${r.income} → 消费 ${r.spending}`) +
    row("早餐铺核算", `4 − 撤班${retired} + 消费阶梯${Math.floor((r.spending - 48) / 12)}${actions[1] ? " − 罢市1" : ""} = ${r.stores} 家`) +
    row("期末民生底线", "≥ 3 家营业（就业与消费温度计）") +
    `</div>` +
    `<div class="pairs">` +
    `<button type="button" data-cmd="people">走访三户街坊</button>` +
    `<button type="button" data-cmd="laws">调整市政法典</button>` +
    `</div>`
  );
}
