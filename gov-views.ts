import {
  economy,
  factions,
  offers,
  technologies,
  type City,
} from "./society.ts";
import { getActiveHazardCalendar } from "./tide.ts";
import { forecast, upcoming } from "./hazards.ts";
import { legacySummaryLine } from "./legacy.ts";
import {
  FACTION_VOTE_DRIVERS,
  renderSocialCompassInline,
  renderSocialDiagnosisCard,
} from "./sociology.ts";
import { familyCards } from "./family-view.ts";
import type { Account } from "./families.ts";

const button = (key: string, text: string, cls = "", disabled = false) =>
  `<button data-cmd="${key}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const row = (a: string, b: string) =>
  `<div class="row"><span>${a}</span>${b}</div>`;
const line = (name: string, text: string) =>
  `<blockquote><strong>${name}</strong>${text}</blockquote>`;
const signed = (n: number) => (n > 0 ? "+" + n : String(n));

export function renderWeatherModal(
  c: City,
  title: (str: string) => string,
  warning: string,
  alert: ReturnType<typeof upcoming>,
): string {
  return (
    title("港湾气象台") +
    (c.tide?.dynamic
      ? line("🌊 动态潮汐日程", `本局启用种子化灾害与随机船期池（种子 #${c.seed}）。`)
      : "") +
    "<p>按当前布局估算直接损失。每次持续一周，下周恢复。停机设施不提供保护。</p>" +
    (alert
      ? button("layer7", "查看" + alert.name + "风险地图", "primary")
      : "<p>本局预警已解除。</p>") +
    getActiveHazardCalendar(c)
      .map((e) => {
        const past = c.log.find((l) => l.day === e.day);
        if (e.day < c.day)
          return past?.weather
            ? line("第 " + e.day + " 周 · 已结束", past.weather)
            : "";
        const f = forecast(c, e.day);
        return line(
          (c.day === e.day ? "本周" : "第 " + e.day + " 周") + " · " + e.name,
          "<b>" + f.summary + "</b><br>" + e.tip,
        );
      })
      .join("") +
    (warning ? "" : "") +
    button("dispatch", "调整配额") +
    button("facilities", "管理设施")
  );
}

export function renderLayersModal(
  layer: number,
  alert: ReturnType<typeof upcoming>,
  title: (str: string) => string,
): string {
  return (
    title("观察城市") +
    "<p>切换港区可以继续查看同一图层。连线表示本区设施之间的关系，资源数字按全城统计。</p>" +
    [
      "返回建设地图",
      "算力 · 青色",
      "财富 · 金色",
      "电网 · 橙红",
      "保障 · 白色",
      "人物 · 街坊",
      "地形 · 选址收益",
      ...(alert ? ["风险 · " + alert.name] : []),
    ]
      .map((a, i) => button("layer" + i, a, layer === i ? "dark" : ""))
      .join("")
  );
}

export function renderLedgerModal(
  c: City,
  r: ReturnType<typeof economy>,
  mode: number,
  protests: string[],
  warning: string,
  title: (str: string) => string,
): string {
  return (
    title("一箱货的钱去了哪里") +
    (protests.length ? line("本周集体行动", protests.join("<br>")) : "") +
    (r.hazard.event ? line(warning, r.hazard.summary) : "") +
    line(
      "全城地形贡献",
      `河岸省 ${r.terrain.power} 电 · 山海民意 +${r.terrain.mood} · 沙湾消费 +${r.terrain.spending} · 桥头装运 +${r.terrain.cargo} 箱`,
    ) +
    [
      ["本周货运吞吐", r.cargo + " 箱（每箱基础产值 10）"],
      ["生产总值", r.output],
      ["工资与接单", r.wages],
      ["企业利润", r.profit],
      ["居民持股及合作社分配", r.shared],
      ["企业税收", r.tax],
      ["居民可支配收入", r.income],
      ["街区消费", r.spending],
      ["营业店铺", r.stores],
      ["就业岗位", r.jobs],
      ["公共医疗", r.care],
      ["自主权", r.rights],
      ["本周科研产出", r.science],
      ["财政净收入", signed(r.budget)],
    ]
      .map(([k, v]) => row(String(k), "<b>" + v + "</b>"))
      .join("") +
    "<p>每运 1 箱货产生 10 基础产值；税后留存利润的 15% 再投资，每累计 150 增加 1 箱运力，最多增加 6 箱。工资、分红和平台订单形成居民收入与消费，夜班裁撤直接冲击早餐街客流。</p>" +
    (mode === 0 && c.inheritance
      ? line("跨季传承账目", legacySummaryLine(c))
      : "") +
    (mode === 0 ? button("foundry", "查看算力配额与试船账本") : "") +
    button("laws", "调整收益分配")
  );
}

export function renderPeopleModal(
  c: City,
  r: ReturnType<typeof economy>,
  tVotes: number[],
  mode: number,
  done: boolean,
  cases: number,
  protests: string[],
  families: Account[] | undefined,
  citizenFn: (c: City, id: number) => string,
  title: (str: string) => string,
): string {
  return (
    title("沿街走访") +
    (mode === 0
      ? button(
          "council",
          done
            ? "听证回顾与信任"
            : cases || protests.length
              ? "参加听证 · " +
                [
                  cases ? cases + " 份请愿" : "",
                  protests.length ? protests.length + " 项行动" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "市民听证与信任",
          cases || protests.length ? "primary" : "dark",
        )
      : "") +
    (families
      ? familyCards(families, !done)
      : ["老周 · 码头", "阿棠 · 早餐街", "林岚 · 电站"]
          .map((n, i) => line(n, citizenFn(c, i)))
          .join("")) +
    (mode === 0
      ? renderSocialCompassInline(c) +
        (!done ? renderSocialDiagnosisCard(c, "people") : "")
      : "") +
    (done
      ? "<p>各群体历周托管支持率</p>"
      : "<p>本周愿意接受永久托管的比例</p>") +
    factions
      .map((n, i) =>
        row(
          n +
            (mode === 0
              ? ` <small class="stat-sub">· ${FACTION_VOTE_DRIVERS[i]}</small>`
              : ""),
          "<b>" + (done ? tVotes : r.votes)[i] + "%</b>",
        ),
      )
      .join("") +
    (done ? "" : button("ledger", "查看家庭与企业账本"))
  );
}

export function renderTechModal(
  c: City,
  r: ReturnType<typeof economy>,
  title: (str: string) => string,
): string {
  return (
    title("技术突破 · 三选一") +
    `<p>第 3、7、11、15 周固定解锁，本局永久生效。已建建筑会定向刷出对应科技；平时产出的「科研」（当前 ${r.science}/周）每 3 点转化为 +1 周财政，并降低技术人员托管倾向。</p>` +
    offers(c)
      .map((i) =>
        button(
          "tech" + i,
          technologies[i][0] + "<small>" + technologies[i][1] + "</small>",
        ),
      )
      .join("")
  );
}
