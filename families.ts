import type { City, economy } from "./society.ts";
import { leaseLockedHouseholds } from "./foundry.ts";
export const households = [
  { name: "老周", kin: "和女儿小满", address: "旧港 · 灯塔巷", initial: 24 },
  { name: "阿棠", kin: "和母亲唐姨", address: "南岸 · 榕树里", initial: 18 },
  { name: "林岚", kin: "和父亲林伯", address: "东堤 · 风车路", initial: 22 },
];
export type Account = {
  day: number;
  job: string;
  address: string;
  wage: number;
  dividend: number;
  share: number;
  rent: number;
  living: number;
  extra: number;
  opening: number;
  balance: number;
  note: string;
  change: string;
  trained: boolean;
};
type Economy = ReturnType<typeof economy>;
export const net = (a: Account) => a.balance - a.opening;
export const temporary = "旧港 · 渡口合租房";
// These three sample households trace the effects of city decisions. They are
// not additional transactions in the city ledger. Read only settled history.
export function projectFamilies(c: City, r: Economy): Account[] {
  const previous = c.log.at(-1)?.families;
  const homes = c.grid.filter((k, i) => k === 8 && !c.off[i]).length;
  return households.map(({ address: home, initial }, i) => {
    const prev = previous?.[i];
    const opening = prev?.balance ?? initial;
    const trained =
      i === 0 &&
      !!(
        prev?.trained ||
        c.inheritance?.kind === "apprentice" ||
        (r.absent[0] && r.trained > 0)
      );
    let job = "",
      note = "",
      wage = 0,
      extra = 0;
    if (i === 0) {
      if (!r.absent[0]) {
        job = "码头夜班";
        wage = c.laws[4] ? 14 : 13;
        note = c.laws[4]
          ? "四天工作制腾出一天，老周答应陪小满去赶海。"
          : "老周交班后把兔子包塞进女儿的书包。";
      } else if (trained) {
        job = "设备维修员";
        wage = 15;
        note = prev?.trained
          ? "老周修好传送带，赶在放学前到了校门口。"
          : "转岗培训结束。老周领到蓝工装，第一次上白班。";
      } else if (r.startups) {
        job = "测绘零工";
        wage = 8;
        note = "夜班撤了，老周接了学生公司的船舶测绘订单。";
      } else {
        job = "待业";
        wage = 0;
        note = !c.lost[0]
          ? "旧港无人港开工。老周交回夜班工牌，带女儿走了很远才回家。"
          : "招工栏还没有新岗位。老周在家帮小满修好了书包拉链。";
      }
      if (r.hazard.port && job === "码头夜班") {
        wage -= r.hazard.port;
        note =
          "台风压缩装船班次，老周少领了 " + r.hazard.port + " 份计件工资。";
      }
    } else if (i === 1) {
      job =
        r.stores < 4
          ? "早餐铺半日营业"
          : r.stores > 4
            ? "早餐铺带徒"
            : "早餐铺老板";
      wage = Math.max(
        2,
        12 + (r.stores - 4) * 3 + Math.floor((r.spending - 48) / 12),
      );
      note =
        r.stores < 4
          ? "客流少了，阿棠和母亲收起长桌，只蒸一笼包子。"
          : r.stores > 4
            ? "街上又多了排队的人，阿棠请学徒给母亲搭把手。"
            : "阿棠守着窗口，母亲在后厨给第一笼包子捏出兔耳朵。";
      if (r.hazard.flooded.includes(31)) {
        extra = 5;
        note = "南岸八号地进水，母女俩补买面粉，花了 5。相邻公园能挡住积水。";
      } else if (r.hazard.protectedLots.includes(31))
        note = "隔壁公园蓄住了雨水。唐姨踩着干地，把面粉搬进铺子。";
    } else {
      const field = r.hazard.storm && r.hazard.grid > 0;
      job = field ? "应急抢修" : r.local ? "本地运维工程师" : "电网工程师";
      wage = field ? 17 : r.local ? 15 : 13;
      note = field
        ? "台风里林岚多跑了一班抢修，父亲把晚饭留在锅里。"
        : r.local
          ? "林岚拔掉外网测试线，本地调度屏还亮着。"
          : "林岚在电表旁留了一把手电，父亲每天替她检查电池。";
      if (r.hazard.event?.kind === "hot" && r.hazard.capacity)
        note = "机房过热，林岚把降频记录带回家，陪父亲吃了一顿迟到的晚饭。";
      if (c.decisions[0] === 1) {
        extra += 2;
        note += " 早班船停了，父亲转车复诊多花 2。";
      }
      if (r.offline && !r.local && c.decisions[1] !== 0) {
        extra += 5;
        note += " 云端中断，父亲转诊多花 5。";
      }
      if (c.mode === 0 && c.day === 9) {
        const e8 = c.log.find((row) => row.day === 8)?.evidence;
        if (e8 && e8.kind === "roster") {
          note += e8.checked
            ? e8.blankReclose
              ? " 她把复电时间空白的值班表贴在了变电站门上。"
              : " 她把独立电网的应急切换窗口留进了值班表。"
            : " 昨晚停云后的值班表还没来得及核对。";
        }
      } else if (c.mode === 0 && c.day === 15) {
        const e14 = c.log.find((row) => row.day === 14)?.evidence;
        if (e14 && e14.kind === "meter") {
          if (e14.takeoverBasis === "dual")
            note += " 配电室门上同时挂着审计封条与人工复位扳手。";
          else if (e14.takeoverBasis === "audit_only")
            note += " 配电室贴了审计封条，仍缺现场演练扳手。";
          else if (e14.takeoverBasis === "drill_only")
            note += " 刀闸旁挂着演练扳手，账面尚无审计封条。";
          else if (e14.choice === 1)
            note += " 配电室仍维持并网运行。";
        }
      }
    }
    if (c.log.at(-1)?.voices?.[i].strike) {
      note = [
        "老周和工友举起旧工牌，在码头等一份转岗名单。本周少运了 3 箱货。",
        "阿棠把蒸笼收进店里，和街坊一起罢市。本周只付房租和生活费。",
        "林岚把复核申请递到市政厅。工程师暂停科研，电网照常值守。",
      ][i];
      if (i === 1) {
        wage = 0;
        job = "早餐铺罢市";
      }
      if (i === 0 && job === "码头夜班") wage = 0;
    }
    if (
      c.mode === 0 &&
      c.foundry &&
      (c.foundry.route !== "balanced" || c.foundry.coopGrants > 0)
    ) {
      const f = c.foundry;
      const locked = f.route === "quota" ? leaseLockedHouseholds(c) : [];
      if (i === 0) {
        if (f.route === "quota") {
          if (locked.includes(households[0].name)) {
            note += ` 暂住${temporary}，本地节点随租约走，本周暂失社区算力配额。`;
          } else {
            wage += 2;
            note += " 申领到社区算力配额，额外接了 2 份本地测绘小单。";
          }
        } else if (f.route === "apprentice") {
          wage += 2;
          note += " 带学徒在旧港船坞试制船体，下周去船坞验收。";
        } else if (f.coopGrants > 0) {
          wage += f.coopGrants;
          note += " 船体图纸交由合作社共有，本地修船分成入账。";
        }
      } else if (i === 1 && f.route === "quota") {
        wage += 1;
        note += " 早市贴出了社区配额公告，排队客流多留了片刻。";
      } else if (i === 2 && f.route === "central") {
        note += " 机房优先保集中科研赶单，林岚盯紧负荷表。";
      }
    }
    if (c.day === 1 && c.inheritance) {
      if (i === 0 && c.inheritance.kind === "apprentice") {
        note += " 小满把旧月票收进书包，老周带着上一季的维修班底直接上白班。";
      } else if (i === 1 && c.inheritance.kind === "blueprint") {
        note += " 公开船体总图挂上了旧港工坊墙面，合作社街坊早起前来对图。";
      } else if (i === 2 && c.inheritance.kind === "treaty") {
        note += " 林岚把上一季续签的跨城长约备忘录压在调度台玻璃下，盯紧第 7 周锁定期。";
      }
    }
    const activeChains = c.bay?.activeChains;
    if (activeChains && activeChains.length > 0) {
      if (
        activeChains.includes("heavy_slipway") &&
        i === 0 &&
        (job === "设备维修员" || job === "测绘零工")
      ) {
        wage += 2;
        note += " 搭跨河轻轨去学园湾联调船体构件。";
      }
      if (activeChains.includes("ferry_fresh") && i === 1) {
        wage += 2;
        note += " 早班渡轮送来对岸鲜货，蒸笼多开一摞。";
      }
      if (activeChains.includes("campus_fab") && i === 2) {
        wage += 2;
        note += " 跨海大桥走廊并网，东堤巡检顺畅许多。";
      }
    }
    const dividend = c.laws[1] ? 6 : 0,
      share = Math.floor(r.shared / 6);
    const living = [7, 8, 8][i] - (c.laws[2] ? 2 : 0);
    const old = prev?.address ?? home;
    const rent = (old === temporary ? 2 : 4) - (homes ? 1 : 0);
    const balance = opening + wage + share + dividend - living - rent - extra;
    const address =
      balance < 0
        ? temporary
        : old === temporary && balance >= 12 && homes
          ? home
          : old;
    const changes = [];
    if (prev && prev.job !== job) changes.push(prev.job + " → " + job);
    if (old !== address) changes.push("搬至" + address);
    if (dividend !== (prev?.dividend ?? 0))
      changes.push(dividend ? "全民分红开始" : "全民分红暂停");
    if (prev && prev.share !== share)
      changes.push("持股分配 " + prev.share + " → " + share);
    if (old !== address)
      note +=
        address === temporary
          ? " 现钱不够，一家人搬去渡口合租。"
          : " 有了新房源和租金储备，一家人搬回了熟悉的街区。";
    return {
      day: c.day,
      job,
      address,
      wage,
      dividend,
      share,
      living,
      rent,
      extra,
      opening,
      balance,
      note,
      change: changes.join(" · "),
      trained,
    };
  });
}
