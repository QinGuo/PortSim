export const port = 10,
  home = 8,
  power = 3,
  shops = 1;
export const tiles = Array.from({ length: 12 }, (_, i) => {
  const a = i % 4,
    b = Math.floor(i / 4);
  return {
    x: 215 + (a - b - 0.5) * 50,
    y: 196 + (a + b - 2.5) * 30,
    neighbors: Array.from({ length: 12 }, (_, k) => k).filter(
      (k) => Math.abs((k % 4) - a) + Math.abs(Math.floor(k / 4) - b) === 1,
    ),
  };
});
export const near = (i: number, k: number) =>
  tiles[i]?.neighbors.includes(k) ?? false;
export const techs = ["智能排泊", "社区团购", "节能冷却"];
export const names = ["边缘算力站", "街区集市", "无人码头", "电站升级"];
export const cost = (kind: number, id: number) =>
  [100 + (near(id, port) && near(id, home) ? 120 : 0), 80, 120, 100][kind];
export function start() {
  return {
    city: undefined as
      | undefined
      | {
          walkers?: import("./walks.ts").Walk[];
          follow?: import("./walks.ts").Walk;
          rain: boolean;
          hot: boolean;
          closed: boolean;
          grid: number[];
          paused: boolean[];
          stores: number;
          area: number;
          active: boolean;
          growth: number;
          demand: number;
          layer: number;
          links: [number, number, number][];
          marks: string[];
          shutdown?: import("./shutdown.ts").ShutdownVisualState;
          epilogue?: import("./epilogues.ts").EpilogueVisualState;
          foundry?: import("./foundry.ts").FoundryVisualState;
          treaty?: import("./treaties.ts").TreatyVisualState;
          lookCity?: number;
          fullGrid?: number[];
          fullPaused?: boolean[];
          fullGrowth?: [number, number, number, number];
          fullPortAuto?: [boolean, boolean, boolean, boolean];
          fullPowerUpg?: [boolean, boolean, boolean, boolean];
          arteries?: import("./apex.ts").ApexArteriesVisual;
          comboAnchors?: import("./apex.ts").ComboAnchorVisual[];
          charterActive?: boolean;
          apexCue?: boolean;
          wardShops?: [number, number, number, number];
          supplyChains?: { bridge: boolean; ferry: boolean; rail: boolean; severed: boolean };
          retrofits?: Record<number, import("./evolution.ts").RetrofitId>;
          cradleVisual?: { droneCount: number; driftAlert: boolean; audited: boolean };
          campaignChapter?: number;
          aiLevel?: number;
          workerStrike?: boolean;
          fieldSpots?: import("./field-ops.ts").FieldSpot[];
          fieldRemedies?: Partial<Record<import("./field-ops.ts").LongTermEvidenceId, boolean>>;
          hasDriftOrMultiContract?: boolean;
          act4Visual?: import("./harbor-stage.ts").Act4VisualHint;
          weeklyCargo?: number;
        },
    day: 1,
    cash: 320,
    total: 0,
    sites: [-1, -1, -1, -1],
    off: [false, false, false, false],
    tech: -1,
    lost: false,
    action: -1,
  };
}
export type State = ReturnType<typeof start> & {
  pinHints?: Record<number, import("./placement.ts").TilePlacementHint>;
  hintLinks?: [number, number, number][];
  hoverLinks?: Record<number, [number, number, number][]>;
  bubbles?: import("./bubbles.ts").HarborBubble[];
  erectedTile?: number;
  ghostTile?: number;
  ghostKind?: number;
  sailSurge?: number;
};
export function read(s: State) {
  const on = (k: number) => s.sites[k] >= 0 && !s.off[k];
  const supply = 20 + (s.sites[3] >= 0 ? 12 : 0) - (s.day === 4 ? 12 : 0);
  const watts =
    supply - (on(0) ? (s.tech === 2 ? 8 : 12) : 0) - (on(1) ? 4 : 0);
  const cpu =
    (on(0) ? 12 : 0) -
    (on(2) ? 8 : 0) -
    (s.tech >= 0 && s.tech < 2 && !s.off[3] ? 4 : 0);
  const lost = s.lost || on(2);
  const stores =
    s.city?.stores ??
    4 -
      (lost ? 2 : 0) +
      Number(on(0) && near(s.sites[0], home)) +
      Number(on(1) && near(s.sites[1], home)) +
      Number(s.tech === 1 && !s.off[3]);
  const cargo =
    10 +
    (on(0) && near(s.sites[0], port) ? 3 : 0) +
    (on(2) ? 5 : 0) +
    (s.tech === 0 && !s.off[3] ? 2 : 0);
  const queue = s.city
    ? Math.max(0, Math.min(6, stores + (lost ? -2 : 1)))
    : lost
      ? 2 * (stores - 2)
      : Math.min(6, stores + 1);
  return {
    watts,
    cpu,
    lost,
    stores,
    cargo,
    queue,
    mood: 72 + (stores - 4) * 5,
  };
}
// Four street fronts are visible. Extra stores still count towards the goal.
// The third shutter is Tang's. Use the same projection for the map and the receipt.
export function breakfastStreet(s: State) {
  const { stores, lost } = read(s);
  const dockRunning = s.city ? s.city.active : s.sites[2] >= 0 && !s.off[2];
  const market = s.city
    ? s.city.grid.some((k, i) => [1, 9, 13].includes(k) && !s.city!.paused[i])
    : !s.off[1] && near(s.sites[1], home);
  const group = !s.city && s.tech === 1 && !s.off[3];
  const open = [0, 1, 2, 3].map((i) => i < stores);
  const crowd: "workers" | "market" | "group" | "residents" | "quiet" =
    !lost ? "workers" : !open[2] ? "quiet" : market ? "market" : group ? "group" : "residents";
  return {
    stores, open, tangOpen: open[2], lost, dockRunning, crowd,
    firstShiftLoss: !s.city && !s.lost && dockRunning,
  };
}

export function build(s: State, k: number, id: number) {
  if (
    !tiles[id] ||
    s.action !== -1 ||
    s.sites[k] !== -1 ||
    s.cash < cost(k, id) ||
    s.sites.includes(id) ||
    (k === 2
      ? id !== port || read(s).cpu < 8
      : k === 3
        ? id !== power
        : [home, port, power, shops].includes(id))
  )
    return null;
  const next = {
    ...s,
    sites: [...s.sites],
    action: k,
    cash: s.cash - cost(k, id),
  };
  next.sites[k] = id;
  return next;
}
export function advance(s: State) {
  const r = read(s);
  if (r.watts < 0 || r.cpu < 0 || s.day > 6 || (s.day >= 3 && s.tech < 0))
    throw Error("请先完成调度或选择科技");
  return {
    ...s,
    day: s.day + 1,
    lost: r.lost,
    cash: s.cash + 40,
    total: s.total + r.cargo,
    action: -1,
  };
}

export const cargoGoal = 82;
export const commissionMet = (total: number, stores: number, target: number) =>
  total >= target && stores >= 3;

export function success(s: State, target = cargoGoal) {
  return s.day === 7 && commissionMet(s.total, read(s).stores, target);
}

// The dispatch dialog and coaching must offer the same switches. Slot 3
// controls a running technology, never the permanent power upgrade.
export function dispatchOptions(s: State) {
  return [...names.slice(0, 3), techs[s.tech]]
    .map((name, index) => ({ name, index }))
    .filter(({ index }) =>
      index === 3 ? s.tech === 0 || s.tech === 1 : s.sites[index] >= 0,
    );
}

export function supplyShortage(r: ReturnType<typeof read>) {
  return [
    r.watts < 0 ? `缺电 ${-r.watts}` : "",
    r.cpu < 0 ? `缺算力 ${-r.cpu}` : "",
  ].filter(Boolean).join("、");
}

// Replay a single change, keeping the player's other decisions when affordable.
export function parallel(days: State[]) {
  if (days.length !== 6) throw Error("需要六周的港务记录");
  const automated = read(days[5]).lost;
  const installed = days[5].sites[2] >= 0;
  for (const first of days) {
    if (!automated && !installed && first.action !== -1) continue;
    const route: State[] = [];
    let city = start();
    for (const d of days) {
      city.tech = d.tech;
      city.off = [...d.off];
      if (d.action >= 0) {
        // A dock can be built before the player shuts compute down for the day.
        const ready =
          d.action === 2
            ? { ...city, off: [false, ...city.off.slice(1)] }
            : city;
        const next = build(ready, d.action, d.sites[d.action]);
        if (!next) break;
        city = { ...next, off: [...d.off] };
      }
      if (!automated && !installed && d.day === first.day) {
        const next = build(city, 2, port);
        if (!next) break;
        city = next;
      }
      if (city.sites[2] >= 0) {
        city.off[2] = automated || city.off[0] || d.day < first.day;
      }
      if (read(city).cpu < 0 || read(city).watts < 0) break;
      route.push(city);
      city = advance(city);
    }
    if (route.length === 6 && city.lost !== automated) {
      const change = automated
        ? "无人码头建成后一直停机，保留夜班" +
          (route[5].sites[1] >= 0 ? "，集市照原计划" : "")
        : "第 " +
          route.find((d) => read(d).lost)!.day +
          " 周起随算力站运行无人码头";
      return { route, change, example: false };
    }
  }
  // A port without compute cannot automate by changing only the dock.
  let city = start();
  const route: State[] = [];
  for (let day = 1; day <= 6; day++) {
    if (day === 1) city = build(city, 0, 6)!;
    if (day === 2) city = build(city, 2, port)!;
    if (day === 3) {
      city.tech = 2;
      city = build(city, 1, 4)!;
    }
    city.off = [false, day === 4, false, false];
    route.push(city);
    city = advance(city);
  }
  return {
    route,
    example: true,
    change:
      "原计划无法直接改用无人码头。示例路线依次建邻港站、无人码头和住宅旁集市，选节能冷却，热浪时暂停集市。",
  };
}

// Change only the final week's market. The preceding five snapshots, all
// other switches, and the player's actual result remain untouched.
export function marketAlternative(days: readonly State[]): State | null {
  const d = days[5];
  if (days.length !== 6 || d.day !== 6 || !d.lost || d.city) return null;
  const changedDoor = (candidate: State | null) =>
    candidate && !supplyShortage(read(candidate)) &&
    breakfastStreet(candidate).tangOpen !== breakfastStreet(d).tangOpen;
  if (d.sites[1] >= 0) {
    if (!near(d.sites[1], home)) return null;
    // A market built this week can be omitted. An older one can only be paused.
    const alt = { ...d, sites: [...d.sites], off: [...d.off] };
    if (d.action === 1 && !d.off[1]) {
      alt.cash += cost(1, d.sites[1]);
      alt.sites[1] = -1;
      alt.action = -1;
    } else alt.off[1] = !d.off[1];
    return changedDoor(alt) ? alt : null;
  }
  for (const tile of tiles[home].neighbors) {
    const alt = build(d, 1, tile);
    if (changedDoor(alt)) return alt;
  }
  return null;
}
