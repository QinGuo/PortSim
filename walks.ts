import type { City } from "./society.ts";
import { households, temporary, type Account } from "./families.ts";
import { cycle, ease } from "./motion.ts";

type Point = [number, number];
export type Walk = {
  who: number;
  day: number;
  name: string;
  address: string;
  job: string;
  area: number;
  mode: "strike" | "move" | "work" | "search";
  destination: string;
  points: Point[];
  length: number;
  start: number;
  end: number;
  kit: number;
  returnLabel?: string;
  subLabel?: string;
  isXiaoManReturn?: boolean;
  initialPhase?: number;
};
export function itinerary(
  c: City,
  a: Account,
  who: number,
  relocate = false,
): Walk {
  const previous = c.log[a.day - 2];
  const strike = !relocate && !!previous?.voices?.[who]?.strike;
  const shared = a.address === temporary;
  const moving =
    !!previous?.families && previous.families[who].address !== a.address;
  const area = shared ? 0 : [0, 2, 3][who];
  const home: Point = [
    shared ? [-7.1, -6.45, -5.84][who] : [-5.47, -5.97, -6.37][who],
    5.61,
  ];
  const job = a.job,
    search = job === "待业",
    night = job === "码头夜班";
  const kit = who === 0 ? (search ? 3 : job === "设备维修员" ? 4 : 0) : who;
  let destination =
    who === 0
      ? search
        ? "招工栏"
        : job === "测绘零工"
          ? "测绘站"
          : job === "设备维修员"
            ? "维修栈桥"
            : "码头夜班"
      : who === 1
        ? "早餐街"
        : job === "应急抢修"
          ? "抢修现场"
          : (() => {
              if (c.mode === 0 && a.day === 9) {
                const e8 = c.log.find((row) => row.day === 8)?.evidence;
                if (e8 && e8.kind === "roster" && e8.checked)
                  return "变电站 · 复核值班表";
              }
              if (c.mode === 0 && a.day === 15) {
                const e14 = c.log.find((row) => row.day === 14)?.evidence;
                if (
                  e14 &&
                  e14.kind === "meter" &&
                  (e14.meterChecked || e14.choice === 2)
                )
                  return "配电室 · 停机封条巡检";
              }
              return "变电站";
            })();
  const activeChains = c.bay?.activeChains;
  if (!strike && !moving && !search && activeChains && activeChains.length > 0) {
    if (
      who === 0 &&
      activeChains.includes("heavy_slipway") &&
      (kit === 4 || job === "测绘零工")
    ) {
      destination = "学园湾轻轨站 · 重工联调";
    } else if (who === 1 && activeChains.includes("ferry_fresh")) {
      destination = "早餐街 · 环湾鲜食接货";
    } else if (who === 2 && activeChains.includes("campus_fab")) {
      destination = "变电站 · 跨海走廊联调";
    }
  }
  let points: Point[] = [home];
  let start = night ? 21 : who === 1 ? 5.5 : 7.5,
    end = night ? 30 : who === 1 ? (job.includes("半日") ? 11 : 15) : 18;
  if (strike) {
    start = 9;
    end = 15;
    destination = ["码头工人集会", "商户罢市游行", "技术人员集会"][who];
    points.push([2.84, 5.61]);
  } else if (moving) {
    start = 10;
    end = 16;
    destination = shared ? "搬进渡口合租房" : "搬回原街区";
    // A move across districts starts at the arrival pier of the new district.
    points = [who === 0 ? [shared ? -5.47 : -7.1, 5.61] : [-0.57, 5.61], home];
  } else if (who === 0) {
    points.push([
      search ? -1.43 : kit === 4 ? 2.9 : job === "测绘零工" ? 0.82 : 2.27,
      5.61,
    ]);
  } else if (who === 1) {
    points.push([-3.62, 5.61], [-3.62, -2.37], [-2.53, -2.37]);
  } else {
    points.push([7.62, 5.61], [7.62, -3.24]);
  }
  const length = points
    .slice(1)
    .reduce(
      (n, [x, z], i) => n + Math.hypot(x - points[i][0], z - points[i][1]),
      0,
    );
  return {
    name: households[who].name,
    who,
    day: a.day,
    job,
    area,
    address: a.address,
    points,
    length,
    start,
    end,
    kit,
    destination,
    mode: strike ? "strike" : moving ? "move" : search ? "search" : "work",
  };
}
export function dailyPhase(w: Walk, hour: number) {
  const h = cycle(hour - w.start, 24),
    shift = w.end - w.start;
  if (w.mode === "move")
    return hour < w.start ? 0 : Math.min(0.5, (hour - w.start) * 0.5);
  if (h > shift + 1) return 0;
  if (h < 1) return 0.46 * h;
  if (h <= shift) return 0.5;
  return 0.54 + 0.46 * (h - shift);
}
export function walkPose(w: Walk, phase: number, lag = 0) {
  const oneWay = w.mode === "move";
  const returning = !oneWay && phase > 0.54;
  const u = oneWay
    ? Math.min(1, phase / 0.46)
    : Math.min(1, (returning ? 1 - phase : phase) / 0.46);
  const d = Math.max(0, Math.min(w.length, w.length * u - lag));
  let rest = d;
  for (let i = 1; i < w.points.length; i++) {
    const [x, z] = w.points[i - 1],
      [nx, nz] = w.points[i],
      l = Math.hypot(nx - x, nz - z);
    if (rest <= l || i === w.points.length - 1) {
      const straight = Math.atan2(nz - z, nx - x);
      const turn = (direction: number) =>
        Math.atan2(
          Math.sin(direction - straight),
          Math.cos(direction - straight),
        );
      let angle = straight + (returning ? Math.PI : 0);
      if (i > 1) {
        const [px, pz] = w.points[i - 2];
        angle +=
          turn(Math.atan2(z - pz, x - px)) * 0.5 * (1 - ease(rest, 0, 0.15));
      }
      if (i < w.points.length - 1) {
        const [qx, qz] = w.points[i + 1];
        angle +=
          turn(Math.atan2(qz - nz, qx - nx)) *
          0.5 *
          (1 - ease(l - rest, 0, 0.15));
      }
      const moving = u > 0 && u < 1;
      return {
        x: x + ((nx - x) * rest) / l,
        z: z + ((nz - z) * rest) / l,
        angle: moving ? angle : 1.16,
        dist: returning ? 2 * w.length - d : d,
        returning,
        moving,
        stage:
          u === 0
            ? oneWay
              ? "搬家出发"
              : "家门口"
            : u === 1
              ? w.destination
              : returning
                ? "回家路上"
                : w.mode === "strike"
                  ? "沿街游行"
                  : oneWay
                    ? "搬家途中"
                    : w.mode === "search"
                      ? "找工作"
                      : "上班路上",
      };
    }
    rest -= l;
  }
  throw Error("Empty walk");
}
