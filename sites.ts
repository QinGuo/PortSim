// Local indices follow the four columns of the playable map, west to east.
const zones = [
  {
    lots: [0, 4],
    name: "山坡",
    rule: "护坡费 20，公园免收且民意 +2",
  },
  {
    lots: [0, 4],
    name: "河岸",
    rule: "算力站、研究院省 2 电，高峰省 3",
  },
  { lots: [7, 11], name: "沙湾", rule: "住宅、公园民意 +4，消费 +6" },
  { lots: [7, 11], name: "桥头", rule: "工坊、工厂、供销社日运 +2" },
];
export function site(id: number) {
  const zone = zones[Math.floor(id / 12)];
  return zone?.lots.includes(id % 12) ? zone : undefined;
}
export const terrainGuide = (area: number) => {
  const z = zones[area];
  return z.name + " " + z.lots.map((i) => i + 1).join("、") + " 号 · " + z.rule;
};
export function slopeCost(id: number, k: number, previous: number) {
  return site(id) === zones[0] && previous === -1 && k !== 7 ? 20 : 0;
}
export function benefit(id: number, k: number, heat: boolean) {
  const zone = site(id);
  const power = zone === zones[1] && (k === 0 || k === 10) ? (heat ? 3 : 2) : 0;
  const mood =
    zone === zones[2] && (k === 7 || k === 8)
      ? 4
      : zone === zones[0] && k === 7
        ? 2
        : 0;
  const cargo = zone === zones[3] && [6, 11, 13].includes(k) ? 2 : 0;
  const label = power
    ? "省 " + power + " 电"
    : mood
      ? "民意 +" + mood
      : cargo
        ? "装运 +" + cargo
        : "";
  const spending = zone === zones[2] && mood > 0 ? 6 : 0;
  return { power, mood, cargo, spending, label };
}
