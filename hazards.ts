import { tiles } from "./game.ts";
import { benefit, site } from "./sites.ts";
import type { City } from "./society.ts";

export const calendar = [
  {
    day: 6,
    kind: "storm",
    name: "台风封桥",
    tip: "东堤桥头停运一周。每座独立电网抵消 4 电、1 批港口损失，最多两座。",
  },
  {
    day: 10,
    kind: "flood",
    name: "河湾洪水",
    tip: "河岸、沙湾每处在运设施损失 8 消费、3 民意。公园不受灾，并保护共享街边的地块。",
  },
  {
    day: 12,
    kind: "dry",
    name: "河道干旱",
    tip: "河岸冷却暂停。高效芯片可让每座河岸算力站和研究院保留 1 电冷却。",
  },
  {
    day: 16,
    kind: "hot",
    name: "算力过热",
    tip: "每座内陆算力站少供 4 算力。河岸站免损，高效芯片使其他站损失减半。可调整配额或采购云算力。",
  },
  {
    day: 19,
    kind: "storm",
    name: "强台风封桥",
    tip: "东堤桥头停运一周。每座独立电网抵消 4 电、1 批港口损失，最多三座。",
  },
] as const;
export function forecast(c: City, day = c.day) {
  const event = c.mode === 0 ? calendar.find((e) => e.day === day) : undefined;
  const marks: Record<number, string> = {};
  const flooded: number[] = [],
    protectedLots: number[] = [];
  let grid = 0,
    port = 0,
    bridge = 0,
    cooling = 0,
    capacity = 0,
    spending = 0,
    mood = 0;
  const storm = event?.kind === "storm",
    flood = event?.kind === "flood";
  const chips = c.tech.includes(2);
  if (event) {
    const live = c.grid.map((k, i) => (c.off[i] ? -1 : k));
    if (storm) {
      const gap = Math.max(
        0,
        (day === 6 ? 2 : 3) - live.filter((k) => k === 3).length,
      );
      grid = 4 * gap;
      port = gap;
    }
    for (const [i, k] of live.entries()) {
      const area = Math.floor(i / 12),
        zone = site(i);
      const perk = benefit(i, k, false);
      if (storm) {
        if (i % 12 === 3) marks[i] = k === 3 ? "独立供电" : "可加固";
        if (area === 3 && zone) {
          bridge += perk.cargo;
          marks[i] = perk.cargo ? "封桥 −2" : "封桥";
        }
      }
      if (flood && zone && (area === 1 || area === 2)) {
        const safe = tiles[i % 12].neighbors.some(
          (j) => live[area * 12 + j] === 7,
        );
        if (k === 7) marks[i] = "蓄洪";
        else if (safe) {
          protectedLots.push(i);
          marks[i] = "公园保护";
        } else if (k < 0) marks[i] = "低洼";
        else {
          flooded.push(i);
          spending += 8;
          mood += 3;
          marks[i] = "消费 −8";
        }
      }
      if (event.kind === "dry" && perk.power) {
        cooling += chips ? 1 : 2;
        marks[i] = chips ? "省 1 电" : "冷却暂停";
      }
      if (event.kind === "hot" && k === 0) {
        const loss = perk.power ? 0 : chips ? 2 : 4;
        capacity += loss;
        marks[i] = loss ? "算力 −" + loss : "水冷保护";
      }
    }
  }
  const losses = [
    [grid, "供电"],
    [port, "港运"],
    [bridge, "桥运"],
    [cooling, "冷却节电"],
    [capacity, "算力"],
    [spending, "消费"],
    [mood, "民意"],
  ] as const;
  const summary =
    losses
      .filter(([n]) => n)
      .map(([n, label]) => label + " −" + n)
      .join(" · ") || "无直接损失";
  return {
    event,
    storm,
    flood,
    marks,
    flooded,
    protectedLots,
    grid,
    port,
    bridge,
    cooling,
    capacity,
    spending,
    mood,
    summary,
  };
}
export const upcoming = (c: City) =>
  c.mode === 0 ? calendar.find((e) => e.day >= c.day) : undefined;
